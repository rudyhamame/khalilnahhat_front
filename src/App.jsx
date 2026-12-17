import {hasBookingSubmitIntent,clearBookingSubmitIntent} from './lib/bookingSubmitIntent.mjs';
import { trackOnce } from './lib/analytics';
import {startBookingRequestRefresh} from './lib/bookingRequestRefresh';
import {signInDestination,profileCompletionReturn} from './lib/signInDestination.mjs';
import {readPendingGoogleSignup,savePendingGoogleSignup,clearPendingGoogleSignup,readPendingEmailSignup,savePendingEmailSignup,clearPendingEmailSignup} from './lib/pendingSignup';
import {requiresProfileCompletion} from './lib/profileCompletionCore.mjs';
import {administratorDataChanged} from './echo/administratorChanges';
import { lazy, useEffect, useMemo, useState, useRef } from 'react';
import {clientWorkspaceView} from './lib/clientWorkspaceRoutes';
import {
  createServiceRequest as createServiceRequestRequest,
  createArchiveItem as createArchiveItemRequest,
  uploadArchiveAudio,
  uploadArchiveCover,
  uploadLiveStreamPoster as uploadLiveStreamPosterRequest,
  deleteArchiveItem as deleteArchiveItemRequest,
  deleteLiveRequest as deleteLiveRequestRequest,
  convertLiveRequestToWav as convertLiveRequestToWavRequest,
  fetchAdminLiveRequests,
  fetchAdminServiceRequests,
  fetchAdminPrices,
  fetchAdminTransactions,
  fetchBootstrap,
  fetchCurrentUser,
  fetchMyServiceRequests,
  serviceRequestAction,
  login,
  googleLogin,
  reviewLiveRequest as reviewLiveRequestRequest,
  publishServiceQuote as publishServiceQuoteRequest,
  logout,
  updateArchiveItem as updateArchiveItemRequest,
  updateLiveStream as updateLiveStreamRequest,
  updateAdminPrice as updateAdminPriceRequest,
} from './lib/api';
import renderEchoRoute from './echo/routes';
import { useLang } from './echo/i18n';
import './echo/echo.css';
import { archiveAssetMap, siteData } from './data/siteData';

const loadAdmin = () => import('./components/AdminPage');
const loadDashboard = () => import('./components/DashboardPage');
const loadLogin = () => import('./components/LoginPage');
const AdminPage = lazy(loadAdmin);
const DashboardPage = lazy(loadDashboard);
const LoginPage = lazy(loadLogin);
const SignupCompletionPage=lazy(()=>import('./components/SignupCompletionPage'));
// A signed-in user's next page is one of these: fetch them in the browser's idle time so moving between pages never waits on (and blanks the screen for) a chunk download.
const prefetchPages = () => { loadAdmin(); loadDashboard(); loadLogin(); };
const BookingSignupPage = lazy(() => import('./components/BookingSignupPage'));

const AUTH_TOKEN_STORAGE_KEY = 'khalil-auth-token';
const AUTH_RETURN_STORAGE_KEY = 'khalil-auth-return';
const DEFAULT_LIVE_STREAM = {
  isLive: false,
  title: '',
  streamUrl: '',
  posterImage: '',
  statusLabel: 'Offline until Khalil goes live from the studio.',
  broadcastMode: 'youtube',
};

function readStorage(key, fallbackValue) {
  if (typeof window === 'undefined') {
    return fallbackValue;
  }

  try {
    const storedValue = window.localStorage.getItem(key);
    return storedValue ? JSON.parse(storedValue) : fallbackValue;
  } catch {
    return fallbackValue;
  }
}

function resolveArchiveImage(image) {
  return archiveAssetMap[image] || image;
}

function normalizePathname(pathname) {
  const normalized = pathname.replace(/\/+$/, '');
  return normalized || '/';
}

// Plays the login page's exit scene (see LoginPage) and waits for it before leaving; skipped for reduced motion or off the login page.
const leaveLoginScene = () => (typeof document === 'undefined' || !document.documentElement.classList.contains('echo-access-open') || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  ? Promise.resolve()
  : (window.dispatchEvent(new Event('echo:login-success')), (() => { try { sessionStorage.setItem('echo-fade-in', '1'); } catch { /* private mode: the next page just appears */ } })(), new Promise(resolve => setTimeout(resolve, 1700)));

function App() {
  const [pendingGoogle,setPendingGoogle]=useState(()=>readPendingGoogleSignup());
  const [pendingEmailSignup,setPendingEmailSignup]=useState(()=>readPendingEmailSignup());
  const [routePath, setRoutePath] = useState(() =>
    typeof window === 'undefined' ? '/' : normalizePathname(window.location.pathname),
  );
  const [routeSearch, setRouteSearch] = useState(() => typeof window === 'undefined' ? '' : window.location.search);
  useEffect(() => { window.dispatchEvent(new Event('echo:navigation')); }, [routePath]);
  useEffect(() => {
    const retiredPlaylist = routePath === '/admin/echo' && new URLSearchParams(routeSearch).get('tab')?.replaceAll('-', ' ') === 'player playlist';
    if (routePath !== '/admin/archive' && !retiredPlaylist) return;
    window.history.replaceState({}, '', '/admin/echo?tab=music-archive');
    setRoutePath('/admin/echo');
    setRouteSearch('?tab=music-archive');
  }, [routePath, routeSearch]);
  const echoLang = useLang();
  const [authToken, setAuthToken] = useState(() => readStorage(AUTH_TOKEN_STORAGE_KEY, ''));
  const [authUser, setAuthUser] = useState(null);
  const [loginError, setLoginError] = useState('');
  const [signupError, setSignupError] = useState('');
  const [archiveItems, setArchiveItems] = useState(siteData.archiveItems);
  const [liveStream, setLiveStream] = useState(DEFAULT_LIVE_STREAM);
  const [liveRequests, setLiveRequests] = useState([]);
  const [serviceRequests, setServiceRequests] = useState([]);
  const bookingVersion=useRef(0);
  const [servicePrices, setServicePrices] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [isSessionReady, setIsSessionReady] = useState(false);
  useEffect(() => { const idle = window.requestIdleCallback || (callback => setTimeout(callback, 1500)); const handle = idle(prefetchPages); return () => (window.cancelIdleCallback || clearTimeout)(handle); }, []);

  useEffect(() => {
    document.documentElement.dataset.echoRoute=routePath;
    window.dispatchEvent(new Event('echo:navigation'));
    return () => { if(document.documentElement.dataset.echoRoute===routePath) delete document.documentElement.dataset.echoRoute; };
  },[routePath]);

  useEffect(() => {
    const handlePopState = () => {
      setRoutePath(normalizePathname(window.location.pathname));
      setRouteSearch(window.location.search);
    };

    const handleLocalNavigation = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.hasAttribute('data-document-navigation') || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const next = new URL(link.href, window.location.href);
      if (next.origin !== window.location.origin || !['http:', 'https:'].includes(next.protocol)) return;
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
      if (next.pathname.startsWith('/api/') || /\.[a-z0-9]{2,5}$/i.test(next.pathname)) return;
      event.preventDefault();
      window.history.pushState({}, '', next.pathname + next.search + next.hash);
      handlePopState();
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (next.hash) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(decodeURIComponent(next.hash.slice(1)))?.scrollIntoView()));
    };
    document.addEventListener('click', handleLocalNavigation);
    window.addEventListener('popstate', handlePopState);
    return () => { window.removeEventListener('popstate', handlePopState); document.removeEventListener('click', handleLocalNavigation); };
  }, []);

  useEffect(() => {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, JSON.stringify(authToken));
  }, [authToken]);

  useEffect(() => {
    let isCancelled = false;

    async function bootstrap() {
      setIsSessionReady(false);
      try {
        const [content, me] = await Promise.all([
          fetchBootstrap(),
          authToken ? fetchCurrentUser(authToken).catch(error => { if (error.status === 401) return null; throw error; }) : Promise.resolve(null),
        ]);

        if (isCancelled) {
          return;
        }

        if (!Array.isArray(content.archiveItems) || !content.liveStream) {
          throw new Error('Incomplete page content.');
        }


        if (Array.isArray(content.archiveItems)) {
          setArchiveItems(content.archiveItems);
        }

        if (content.liveStream) {
          setLiveStream((currentValue) => ({
            ...currentValue,
            ...content.liveStream,
          }));
        }

        if (me?.user) {
          setAuthUser(me.user);
          // Identity is verified; secondary dashboard reads must not hold the
          // page/account phase while each section finishes its own loading.
          setIsSessionReady(true);
          if (me.user.isAdmin) {
            const [requestPayload, serviceRequestPayload, pricePayload, transactionPayload] = await Promise.all([
              fetchAdminLiveRequests(authToken).catch(() => ({ items: [] })),
              fetchAdminServiceRequests(authToken).catch(() => ({ items: [] })),
              fetchAdminPrices(authToken).catch(() => ({ items: [] })),
              fetchAdminTransactions(authToken).catch(() => ({ items: [] })),
            ]);
            if (!isCancelled) {
              setLiveRequests(Array.isArray(requestPayload.items) ? requestPayload.items : []);
              setServiceRequests(Array.isArray(serviceRequestPayload.items) ? serviceRequestPayload.items : []);
              setServicePrices(Array.isArray(pricePayload.items) ? pricePayload.items : []);
              setTransactions(Array.isArray(transactionPayload.items) ? transactionPayload.items : []);
            }
          } else {
            setLiveRequests([]);
            const serviceRequestPayload = await fetchMyServiceRequests(authToken).catch(() => ({ items: [] }));
            setServicePrices([]);
            setTransactions([]);
            if (!isCancelled) {
              setServiceRequests(Array.isArray(serviceRequestPayload.items) ? serviceRequestPayload.items : []);
            }
          }
        } else {
          if (authToken) {
            // Remember where to return after signing in again.
            try {
              const here = window.location.pathname + window.location.search + window.location.hash;
              if (!/^\/(login|signup)/.test(window.location.pathname) && !window.localStorage.getItem(AUTH_RETURN_STORAGE_KEY)) window.localStorage.setItem(AUTH_RETURN_STORAGE_KEY, here);
            } catch { /* Sign-in still works without a return path. */ }
          }
          setAuthUser(null);
          setAuthToken('');
          setLiveRequests([]);
          setServiceRequests([]);
          setServicePrices([]);
          setTransactions([]);
        }
      } catch {
        if (!isCancelled) {
          setAuthUser(null);
        }
      } finally {
        if (!isCancelled) {
          setIsSessionReady(true);
        }
      }
    }

    bootstrap();

    return () => {
      isCancelled = true;
    };
  }, [authToken]);

  useEffect(()=>{
    if(!authToken||!authUser?.isAdmin||routePath!=='/admin/services')return;
    return startBookingRequestRefresh({read:()=>fetchAdminServiceRequests(authToken),apply:setServiceRequests,version:()=>bookingVersion.current,period:5000,visible:()=>document.visibilityState!=='hidden'});
  },[authToken,authUser?.isAdmin,routePath]);

  // The client's own bookings stay current while their dashboard is open (the administrator may revive, reply to an offer or publish a quote at any time).
  useEffect(()=>{
    if(!authToken||!authUser||authUser.isAdmin||!routePath.startsWith('/dashboard'))return;
    return startBookingRequestRefresh({read:()=>fetchMyServiceRequests(authToken),apply:setServiceRequests,version:()=>bookingVersion.current,period:5000,visible:()=>document.visibilityState!=='hidden'});
  },[authToken,authUser,routePath]);

  useEffect(()=>{
    if(!authToken||!authUser?.isAdmin)return;
    let cancelled=false,timer;const pending=new Set(),versions=new Map();
    const resources={
      bookings:[()=>fetchAdminServiceRequests(authToken),payload=>setServiceRequests(payload.items)],
      prices:[()=>fetchAdminPrices(authToken),payload=>setServicePrices(payload.items)],
      live:[()=>fetchAdminLiveRequests(authToken),payload=>setLiveRequests(payload.items)],
      bootstrap:[()=>fetchBootstrap(),payload=>{if(Array.isArray(payload.archiveItems))setArchiveItems(payload.archiveItems);if(payload.liveStream)setLiveStream(value=>({...value,...payload.liveStream}));}],
    };
    const refresh=event=>{
      for(const change of event.detail?.changes||[]){
        if(/^(booking_|catalog_|equipment_|price_)/.test(change.name))pending.add('prices');
        if(/^booking_/.test(change.name))pending.add('bookings');
        if(/^events?_/.test(change.name)){pending.add('live');pending.add('bootstrap');}
        if(/^(music_|player_playlist_|media_|theme_)/.test(change.name))pending.add('bootstrap');
      }
      clearTimeout(timer);timer=setTimeout(()=>{
        for(const key of pending){const revision=(versions.get(key)||0)+1;versions.set(key,revision);const [read,apply]=resources[key];read().then(payload=>{if(!cancelled&&versions.get(key)===revision&&(key==='bootstrap'||Array.isArray(payload.items)))apply(payload);}).catch(()=>{});}
        pending.clear();
      },150);
    };
    window.addEventListener(administratorDataChanged,refresh);
    return()=>{cancelled=true;clearTimeout(timer);window.removeEventListener(administratorDataChanged,refresh);};
  },[authToken,authUser?.isAdmin]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      fetchBootstrap()
        .then((content) => {
          if (content.liveStream) {
            setLiveStream((currentValue) => ({
              ...currentValue,
              ...content.liveStream,
            }));
          }
        })
        .catch(() => {});
    }, 20000);

    return () => window.clearInterval(timer);
  }, []);

  const isAuthenticated = Boolean(authUser?.isAdmin);
  // A visitor who is not signed in (a guest) starts on the login page; the rest of the site stays reachable.
  useEffect(() => {
    if (!isSessionReady || authUser || routePath !== '/' || window.sessionStorage.getItem('echo-guest')) return;
    window.history.replaceState({}, '', '/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, [isSessionReady, authUser, routePath]);
  useEffect(()=>{
    if(!isSessionReady||!requiresProfileCompletion(authUser)||routePath==='/complete-profile')return;
    const next=routePath==='/login'?'/':window.location.pathname+window.location.search+window.location.hash;
    window.history.replaceState({},'','/complete-profile?next='+encodeURIComponent(next));
    window.dispatchEvent(new PopStateEvent('popstate'));
  },[authUser,isSessionReady,routePath]);
  const resolvedArchiveItems = useMemo(
    () =>
      archiveItems.map((item) => ({
        ...item,
        image: resolveArchiveImage(item.image),
      })),
    [archiveItems],
  );
  const currentView = useMemo(() => {
    if (routePath === '/login') {
      return 'login';
    }

    if (routePath === '/dashboard' || routePath.startsWith('/dashboard/')) {
      return 'dashboard';
    }

    if (routePath === '/admin' || routePath.startsWith('/admin/')) {
      return 'admin';
    }

    return 'site';
  }, [routePath]);

  // A guest who verified their email with a code is signed in as that (passwordless) account without leaving the page.
  const handleGuestVerified = (result) => {
    setAuthToken(result.token);
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, JSON.stringify(result.token));
    setAuthUser(result.user);
  };

  // Re-reads the signed-in client's profile (Personal info in the dashboard) so a booking shows the latest name, email, phone and company.
  const refreshAccount = async () => {
    const me = await fetchCurrentUser(authToken);
    // Only a real change touches the session state, so the rest of the page is left alone.
    if (me?.user) setAuthUser((current) => (JSON.stringify(current) === JSON.stringify(me.user) ? current : me.user));
    return me?.user;
  };

  const handleProfileSaved=next=>{
    setAuthUser(next);
    if(authToken&&!next?.isAdmin)void fetchMyServiceRequests(authToken).then(payload=>setServiceRequests(payload.items||[])).catch(()=>{});
  };

  const handleLogin = async ({ email, username, password }) => {
    try {
      const result = await login({ ...(email ? {email} : {username}), password });
      setAuthToken(result.token);
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, JSON.stringify(result.token));
      setLoginError('');
      setSignupError('');
      const returnPath = routePath==='/dashboard/room'?routePath:window.localStorage.getItem(AUTH_RETURN_STORAGE_KEY);
      const resumeBooking=new URLSearchParams(window.location.search).get('bookingReturn')==='1'&&hasBookingSubmitIntent({email:result.user?.email});
      if(!resumeBooking)clearBookingSubmitIntent();
      window.localStorage.removeItem(AUTH_RETURN_STORAGE_KEY);
      await leaveLoginScene();
      setAuthUser(result.user);
      window.location.href = signInDestination(result.user,returnPath,{resumeBooking});
    } catch (error) {
      setLoginError(error.status === 429 ? '' : error.message || 'Incorrect email address or password.');
      throw error;
    }
  };

  const handleGoogleLogin = async payload => {
    const result = await googleLogin(payload);
    if(result.pending){
      const returnPath=window.localStorage.getItem(AUTH_RETURN_STORAGE_KEY);
      const resumeBooking=new URLSearchParams(window.location.search).get('bookingReturn')==='1'&&hasBookingSubmitIntent({email:result.profile?.email});
      const next=signInDestination({isAdmin:false},returnPath,{resumeBooking});
      const pending={...result,next};savePendingGoogleSignup(pending);setPendingGoogle(pending);
      window.history.pushState({},'','/complete-profile?next='+encodeURIComponent(next));window.dispatchEvent(new PopStateEvent('popstate'));return;
    }
    setAuthToken(result.token);
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, JSON.stringify(result.token));
    setLoginError('');
    setSignupError('');
    const returnPath = routePath==='/dashboard/room'?routePath:window.localStorage.getItem(AUTH_RETURN_STORAGE_KEY);
      const resumeBooking=new URLSearchParams(window.location.search).get('bookingReturn')==='1'&&hasBookingSubmitIntent({email:result.user?.email});
      if(!resumeBooking)clearBookingSubmitIntent();
    window.localStorage.removeItem(AUTH_RETURN_STORAGE_KEY);
    await leaveLoginScene();
    setAuthUser(result.user);
    window.location.href = signInDestination(result.user,returnPath,{resumeBooking});
  };

  const handleSignup = async ({email}) => {
    const returnPath=window.localStorage.getItem(AUTH_RETURN_STORAGE_KEY);
    const resumeBooking=new URLSearchParams(window.location.search).get('bookingReturn')==='1'&&hasBookingSubmitIntent({email});
    const next=signInDestination({isAdmin:false},returnPath,{resumeBooking});
    const pending={email:email.trim().toLowerCase(),next,expiresAt:Date.now()+30*60*1000};
    savePendingEmailSignup(pending);setPendingEmailSignup(pending);setSignupError('');
    window.history.pushState({},'','/complete-profile?method=email&next='+encodeURIComponent(next));window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const handleSignupBack=()=>{
    clearPendingGoogleSignup();setPendingGoogle(null);clearPendingEmailSignup();setPendingEmailSignup(null);
    window.history.replaceState({},'','/login?mode=signup'+(hasBookingSubmitIntent()?'&bookingReturn=1':''));window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await logout(authToken);
      } catch {
        // Ignore logout request failures and clear the local session anyway.
      }
    }

    clearPendingGoogleSignup();setPendingGoogle(null);clearPendingEmailSignup();setPendingEmailSignup(null);
    clearBookingSubmitIntent();window.localStorage.removeItem(AUTH_RETURN_STORAGE_KEY);
    setAuthToken('');
    setAuthUser(null);
    setLoginError('');
    setSignupError('');
    window.location.href = '/login';
  };

  const uploadLiveStreamPoster = async (file) => {
    return uploadLiveStreamPosterRequest(file, authToken);
  };

  const updateLiveStream = async (nextValues) => {
    const result = await updateLiveStreamRequest(nextValues, authToken);
    setLiveStream((currentValue) => ({
      ...currentValue,
      ...result.item,
    }));
  };

  const reviewLiveRequest = async (requestId, payload) => {
    const result = await reviewLiveRequestRequest(requestId, payload, authToken);
    setLiveRequests((currentRequests) =>
      currentRequests.map((item) => (item.id === requestId ? result.item : item)),
    );


    return result;
  };

  const deleteLiveRequest = async (requestId) => {
    try{await deleteLiveRequestRequest(requestId, authToken);}catch(error){if(error.cancelled)return;throw error;}
    setLiveRequests((currentRequests) => currentRequests.filter((item) => item.id !== requestId));
  };

  const convertLiveRequestToWav = async (requestId) => {
    const result = await convertLiveRequestToWavRequest(requestId, authToken);
    setLiveRequests((currentRequests) =>
      currentRequests.map((item) => (item.id === requestId ? result.item : item)),
    );
    return result;
  };

  const createServiceRequest = async (payload) => {
    const result = await createServiceRequestRequest(payload, authToken);
    if (result?.item?.id) trackOnce('quote_submitted', { eventType: payload?.event?.type || payload?.eventType || '' });
    if (result?.item?.id) setServiceRequests((currentRequests) => [result.item, ...currentRequests.filter(item => item.id !== result.item.id)]);
    return result;
  };

  const quoteAction = async (requestId, action, body, method) => {
    bookingVersion.current++;
    const result = await serviceRequestAction(requestId, action, body, authToken, method);
    bookingVersion.current++;
    if (result.deleted) {
      // A deleted booking is gone for everyone: out of the admin list and out of the client's dashboard.
      setServiceRequests((currentRequests) => currentRequests.filter((item) => item.id !== requestId));
    } else if (result.item) {
      setServiceRequests((currentRequests) =>
        currentRequests.map((item) => (item.id === requestId ? result.item : item)),
      );
    }
    return result;
  };

  const publishServiceQuote = async (requestId, payload) => {
    const result = await publishServiceQuoteRequest(requestId, payload, authToken);
    setServiceRequests((currentRequests) =>
      currentRequests.map((item) => (item.id === requestId ? result.item : item)),
    );
    return result;
  };

  const updateAdminPrice = async (priceId, payload) => {
    const result = await updateAdminPriceRequest(priceId, payload, authToken);
    setServicePrices((currentPrices) =>
      currentPrices.map((price) => (price.id === priceId ? result.item : price)),
    );
    return result;
  };

  const refreshTransactions = async () => {
    const result = await fetchAdminTransactions(authToken);
    setTransactions(Array.isArray(result.items) ? result.items : []);
    return result;
  };

  useEffect(() => {
    if (authUser?.isAdmin && (routePath === '/dashboard' || routePath.startsWith('/dashboard/'))) {
      window.location.replace('/admin/live-stream');
    }
  }, [authUser, routePath]);

  const addArchiveItem = async (item) => {
    if (!item.title.trim()) {
      return;
    }

    const payload = {
      ...item,
      image: item.image.trim() || 'asset:archive-live',
      alt: item.alt.trim() || `${item.title.trim()} archive image`,
    };
    const result = await createArchiveItemRequest(payload, authToken);
    setArchiveItems((currentItems) => [...currentItems, result.item]);
  };

  const updateArchiveItem = async (itemId, nextValues) => {
    const result = await updateArchiveItemRequest(itemId, nextValues, authToken);
    setArchiveItems((currentItems) =>
      currentItems.map((item) => (item.id === itemId ? result.item : item)),
    );
  };

  const deleteArchiveItem = async (itemId) => {
    try{await deleteArchiveItemRequest(itemId, authToken);}catch(error){if(error.cancelled)return;throw error;}
    setArchiveItems((currentItems) => currentItems.filter((item) => item.id !== itemId));
  };

  const echoPage = renderEchoRoute(routePath, {
    lang: echoLang, user: authUser, token: authToken, isSessionReady, liveStream, onCreateServiceRequest: createServiceRequest, onLogout: handleLogout, auth: {onLogin:handleLogin,onSignup:handleSignup,onGuestVerified:handleGuestVerified,onRefreshAccount:refreshAccount,onGoogleLogin:handleGoogleLogin,loginError,signupError}, search: routeSearch,
  });
  useEffect(() => {
    document.documentElement.classList.toggle('echo-studio-window', routePath === '/admin/live-studio');
  }, [routePath, routeSearch]);
  const adminPage = <AdminPage
        lang={echoLang}
        studioWindow={routePath === '/admin/live-studio'}
        user={authUser}
        activePanel={routePath === '/admin/audience-requests'
          ? 'audience-requests'
          
          : routePath === '/admin/clients'
            ? 'registered-clients'
          : routePath === '/admin/youtube'
            ? 'youtube'
          : routePath === '/admin/accounts'
            ? 'accounts'
          : routePath === '/admin/archive'
            ? 'archive'
          : routePath === '/admin/services'
            ? 'services'
          : routePath === '/admin/equipments' || routePath === '/admin/prices'
              ? 'prices'
          : routePath === '/admin/pricing'
              ? 'pricing'
          : routePath === '/admin/events'
              ? 'events'
          : routePath === '/admin/transactions'
                ? 'transactions'
            : 'live-stream'}
        token={authToken}
        onLiveStreamChange={setLiveStream}
        username={authUser?.email || authUser?.username || ''}
        liveStream={liveStream}
        archiveItems={resolvedArchiveItems}
        liveRequests={liveRequests}
        serviceRequests={serviceRequests}
        servicePrices={servicePrices}
        transactions={transactions}
        archiveFilters={siteData.archiveFilters}
        onLogout={handleLogout}
        onUpdateLiveStream={updateLiveStream}
        onUploadArchiveAudio={file=>uploadArchiveAudio(file,authToken)}
        onUploadArchiveCover={file=>uploadArchiveCover(file,authToken)}
        onUploadLiveStreamPoster={uploadLiveStreamPoster}
        onReviewLiveRequest={reviewLiveRequest}
        onDeleteLiveRequest={deleteLiveRequest}
        onConvertLiveRequestToWav={convertLiveRequestToWav}
        onPublishServiceQuote={publishServiceQuote}
        onQuoteAction={quoteAction}
        onUpdateAdminPrice={updateAdminPrice}
        onRefreshTransactions={refreshTransactions}
        onAddArchiveItem={addArchiveItem}
        onUpdateArchiveItem={updateArchiveItem}
        onDeleteArchiveItem={deleteArchiveItem}
      />;
  const keepAdminMounted = currentView === 'admin' || Boolean(authUser?.isAdmin && liveStream?.isLive);
  // Home with a saved sign-in: wait for the session answer, so Home never mounts and then gets replaced by /login (that was the header flicker).
  if (routePath === '/' && authToken && !isSessionReady) return <div style={{position:'fixed',inset:0,background:'#0D1418',pointerEvents:'none'}} aria-busy="true"/>;
  if(routePath==='/complete-profile'&&!authUser&&(new URLSearchParams(routeSearch).get('method')==='email'?pendingEmailSignup:pendingGoogle)){
    const native=new URLSearchParams(routeSearch).get('method')==='email';
    const pending=native?pendingEmailSignup:pendingGoogle;
    return <SignupCompletionPage key={native?'email':'google'} user={native?{email:pending.email,firstName:'',lastName:'',phoneNumber:'',company:'',emailVerified:false}:pending.profile} native={native} signupToken={native?undefined:pending.signupToken} lang={echoLang} onLogout={handleSignupBack} onCompleted={(next,token)=>{clearPendingGoogleSignup();setPendingGoogle(null);clearPendingEmailSignup();setPendingEmailSignup(null);setAuthToken(token);window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY,JSON.stringify(token));setAuthUser(next);window.localStorage.removeItem(AUTH_RETURN_STORAGE_KEY);window.location.replace(profileCompletionReturn(routeSearch));}}/>;
  }
  if(isSessionReady&&authUser&&(requiresProfileCompletion(authUser)||routePath==='/complete-profile')){
    return <SignupCompletionPage key={authUser.id} user={authUser} token={authToken} lang={echoLang} onLogout={handleLogout} onCompleted={next=>{handleProfileSaved(next);window.location.replace(profileCompletionReturn(routeSearch));}}/>;
  }
  if(routePath==='/complete-profile'){
    if(!isSessionReady&&authToken)return <p role="status">Loading your account…</p>;
    return <LoginPage lang={echoLang} isAuthenticated={false} loginError={loginError} signupError={signupError} onLogin={handleLogin} onSignup={handleSignup}
         onGoogleLogin={handleGoogleLogin} onLogout={handleLogout}/>;
  }
  if (echoPage) {
    return <>
      <div>{echoPage}</div>
      {keepAdminMounted && <div hidden>{adminPage}</div>}
    </>;
  }

  if (currentView === 'login') {
    // "Submit booking" as a visitor: the login page shows its special create-account-to-send form.
    if (!authUser && new URLSearchParams(routeSearch).get('booking') === '1') return <BookingSignupPage lang={echoLang} onVerified={handleGuestVerified} />;
    return (
      <LoginPage
        lang={echoLang}
        isAuthenticated={Boolean(authUser)}
        username={authUser?.email || authUser?.username || ''}
        loginError={loginError}
        signupError={signupError}
        onLogin={handleLogin}
        onSignup={handleSignup}
        onGoogleLogin={handleGoogleLogin}
        onLogout={handleLogout}
      />
    );
  }

  if (currentView === 'admin') {
    if (!isSessionReady && authToken) {
      return <p role="status">Loading your account…</p>;
    }

    if (!isAuthenticated) {
      return (
        <LoginPage
        lang={echoLang}
          isAuthenticated={false}
          username=""
          loginError={loginError}
          signupError={signupError}
          onLogin={handleLogin}
          onSignup={handleSignup}
          onGoogleLogin={handleGoogleLogin}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <>
      <div hidden>{echoPage}</div>
      {keepAdminMounted && <div>{adminPage}</div>}
      </>
    );
  }

  if (currentView === 'dashboard') {
    if (!isSessionReady && authToken) {
      return null;
    }

    if (!authUser) {
      return (
        <LoginPage
        lang={echoLang}
          isAuthenticated={false}
          username=""
          loginError="Log in to open your dashboard."
          signupError={signupError}
          onLogin={handleLogin}
          onSignup={handleSignup}
          onGoogleLogin={handleGoogleLogin}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <>
      <DashboardPage
        lang={echoLang}
        user={authUser}
        serviceRequests={serviceRequests}
        onQuoteAction={quoteAction}
        authToken={authToken}
        activeView={clientWorkspaceView(routePath,routeSearch)}
        bookingId={new URLSearchParams(routeSearch).get('booking')||''}
        onLogout={handleLogout}
        onProfileSaved={handleProfileSaved}
      />
      </>
    );
  }

  return null;

}

export default App;
