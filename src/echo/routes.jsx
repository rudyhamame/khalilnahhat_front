import PublicSectionPage from './PublicSectionPage';
import {PUBLIC_PAGE_PATHS,publicPageSection,publicPageForHash} from '../lib/publicPages';
import EchoShell from './EchoShell';
import EchoHome from './EchoHome';
import MeetingPage from './MeetingPage';
import EchoAdmin from './EchoAdmin';
import MusicArchivePage from './MusicArchivePage';
import RecordingPublicPage from './RecordingPublicPage';
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './AccountPages';
import { SERVICE_SLUGS, ServicePage } from './ContentPages';
import PrivacyPage from './PrivacyPage';
import HomepageRedirect from './HomepageRedirect';
import {removedPublicPages} from './removedPublicPages';

// Account and dashboard routes are owned by App; public routes always use Echo.
export default function renderEchoRoute(path, ctx) {
  const { lang, user, token, isSessionReady, onCreateServiceRequest, onLogout, search, liveStream } = ctx;
  const page = (el) => <EchoShell lang={lang} user={user} onLogout={onLogout}>{el}</EchoShell>;
  const legacyPage=path==='/'?publicPageForHash(window.location.hash):null;
  if(legacyPage)return <HomepageRedirect href={legacyPage}/>;
  if(path==='/room')return <HomepageRedirect href={PUBLIC_PAGE_PATHS.room}/>;
  if(path==='/booking/complete')return page(<PublicSectionPage {...ctx} section="completion"/>);
  const section=publicPageSection(path);
  if(section&&section!=='home')return page(<PublicSectionPage {...ctx} section={section}/>);
  if(removedPublicPages[path])return <HomepageRedirect href={removedPublicPages[path]}/>;
  const slug = path.replace(/^\//, '');
  const recordingRoute = path.match(/^\/music-archive\/recordings\/([^/]+)$/);
  if (recordingRoute) return page(<RecordingPublicPage lang={lang} recordingId={decodeURIComponent(recordingRoute[1])} />);
  const collectionRoute = path.match(/^\/music-archive\/collections\/([^/]+)$/);
  if (collectionRoute) return page(<MusicArchivePage lang={lang} collectionId={collectionRoute[1]} />);
  if (SERVICE_SLUGS.includes(slug)) return page(<ServicePage lang={lang} slug={slug} />);
  switch (path) {
    case '/privacy':
    case '/privacy-policy': return page(<PrivacyPage lang={lang} />);
    case '/draft-review': return <HomepageRedirect href="/#event-order"/>;
    case '/': return page(<EchoHome lang={lang} user={user} token={token} onCreateServiceRequest={onCreateServiceRequest} liveStream={liveStream} isSessionReady={isSessionReady} auth={ctx.auth} />);
    case '/dates':
      return page(<MeetingPage lang={lang} user={user} token={token} isSessionReady={isSessionReady} />);
    case '/verify-email': return page(<VerifyEmailPage lang={lang} />);
    case '/forgot-password': return page(<ForgotPasswordPage lang={lang} />);
    case '/reset-password': return page(<ResetPasswordPage lang={lang} />);
    case '/admin/archive': return <EchoAdmin user={user} token={token} isSessionReady={isSessionReady} onLogout={onLogout} search="?tab=music-archive" />;
    case '/admin/echo': return <EchoAdmin user={user} token={token} isSessionReady={isSessionReady} onLogout={onLogout} search={search} />;
    default:
      if (/^\/(?:login|admin|dashboard)(?:\/|$)/.test(path)) return null;
      return page(<section className="echo-section"><p className="echo-eyebrow">404 / ECHO</p><h1>{lang.lang==='ar'?'الصفحة غير موجودة':'Page not found'}</h1><a className="echo-btn" href="/">{lang.lang==='ar'?'العودة للرئيسية':'Back to home'}</a></section>);
  }
}
