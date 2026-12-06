import AdminsList from '../components/AdminsList';
import ServiceOperationsGuide from './ServiceOperationsGuide';
import AdminMeetings from './AdminMeetings';
import BookingAtomTree from './BookingAtomTree';
import BookingJourneyTree from './BookingJourneyTree';
import SeasonalThemeAdmin from './SeasonalThemeAdmin';
import Testimonials from './TestimonialsAdmin';
import EquipmentQuantityField from '../components/EquipmentQuantityField';
import AiConfigurationAdmin from './AiConfigurationAdmin';
import AdminAvailability from './AdminAvailability';
import AdminVouchers from './AdminVouchers';
import AiBillingAdmin from './AiBillingAdmin';
import ConceptMapAdmin from './ConceptMapAdmin';
import AdminSelect from '../components/AdminSelect';
import AdminWorkspace from '../components/AdminWorkspace';
import { useCallback, useEffect, useState } from 'react';
import { apiBaseUrl, apiRequest } from '../lib/api';
import MusicArchiveAdmin from './MusicArchiveAdmin';
import DjWorkTypesAdmin from './DjWorkTypesAdmin';
import WorkElementsAdmin from './WorkElementsAdmin';
import LiveArchiveAdmin from './LiveArchiveAdmin';
import GalleryAdmin from './GalleryAdmin';
import OfferedServicesAdmin from './OfferedServicesAdmin';
import ReelsAdmin from './ReelsAdmin';
import NotificationEmailsAdmin from './NotificationEmailsAdmin';
import AdminEmail from './AdminEmail';
import './live.css';

const TABS = ['admins', 'email', 'service overview operations guide', 'data atom tree', 'booking journey tree', 'notifications', 'vouchers', 'availability', 'seasonal theme', 'ai configuration', 'ai billing', 'concept map', 'music archive', 'live archive', 'offered services', 'gallery', 'reels', 'equipment', 'testimonials', 'meetings', 'work elements', 'dj work type'];

function useAdminList(path, token) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const load = useCallback(() => apiRequest(path, { token }).then((r) => setItems(r.items)).catch((e) => setError(e.message)), [path, token]);
  useEffect(() => { load(); }, [load]);
  return { items, error, load, setError };
}

async function upload(file, url, field, token) {
  const body = new FormData();
  body.append(field, file);
  const r = await fetch(`${apiBaseUrl}${url}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || 'Upload failed.');
  return j;
}

function Equipment({ token }) {
  const { items, error, load, setError } = useAdminList('/equipment/admin', token);
  const [msg, setMsg] = useState('');
  const patch = async (id, body) => { try { await apiRequest(`/equipment/${id}`, { method: 'PATCH', body, token }); setMsg(''); load(); } catch (e) { setMsg(e.message); } };
  const add = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await apiRequest('/equipment', { method: 'POST', token, body: { slug: f.get('slug'), category: f.get('category'), name: f.get('name') } });
      e.target.reset(); load();
    } catch (err) { setMsg(err.message); }
  };
  return (
    <>
      {(error || msg) && <p role="alert" className="echo-error">{error || msg}</p>}
      <div className="echo-admin-table">
        {items.map((i) => (
          <div className="echo-admin-row" key={i.id}>
            <strong>{i.name}</strong>
            <label>Price (CAD)<input type="number" min="0" step="0.01" defaultValue={i.priceCents / 100} onBlur={(e) => patch(i.id, { priceCents: Math.round(Number(e.target.value) * 100) })} /></label>
            <label>Min qty<input type="number" min="1" defaultValue={i.minQuantity} onBlur={(e) => patch(i.id, { minQuantity: Number(e.target.value) })} /></label>
            <div><span>Available quantity</span><EquipmentQuantityField equipmentId={i.id} name={i.name} availableQuantity={i.availableQuantity} token={token} onSaved={load}/></div>
            <label className="echo-check"><input type="checkbox" defaultChecked={i.stockTracked} onChange={(e) => patch(i.id, { stockTracked: e.target.checked })} />Track stock</label>
            <label className="echo-check"><input type="checkbox" defaultChecked={i.isActive} onChange={(e) => patch(i.id, { isActive: e.target.checked })} />Available</label>
            <label>Description<input defaultValue={i.description} onBlur={(e) => patch(i.id, { description: e.target.value })} /></label>
            <label>Photo<input type="file" accept="image/*" onChange={async (e) => { try { await upload(e.target.files[0], `/equipment/${i.id}/photo`, 'photo', token); load(); } catch (err) { setMsg(err.message); } }} /></label>
            <button type="button" className="echo-link" onClick={() => apiRequest(`/equipment/${i.id}`, { method: 'DELETE', token }).then(load).catch(error=>{if(!error.cancelled)setError(error.message);})}>Delete</button>
          </div>
        ))}
      </div>
      <form className="echo-form" onSubmit={add}>
        <fieldset><legend>Add equipment</legend>
          <label>Id (a-z, 0-9, -)<input name="slug" pattern="[a-z0-9-]+" required /></label>
          <label>Category<input name="category" required placeholder="lighting / sound / effects / video" /></label>
          <label>Name<input name="name" required /></label>
        </fieldset>
        <button className="echo-btn">ADD</button>
      </form>
    </>
  );
}


export default function EchoAdmin({ user, token, isSessionReady, onLogout, search = '' }) {
  const requestedTab = new URLSearchParams(search).get('tab')?.replaceAll('-', ' ');
  const tab = requestedTab === 'ai administrator' ? 'ai configuration' : requestedTab === 'emails' ? 'notifications' : TABS.includes(requestedTab) ? requestedTab : 'music archive';
  // Equipment now lives with its services under Business, Events, Services & Equipment.
  useEffect(() => { if (requestedTab === 'equipment') { window.history.replaceState({}, '', '/admin/equipments'); window.dispatchEvent(new PopStateEvent('popstate')); } }, [requestedTab]);
  if (requestedTab === 'equipment') return null;
  if (!isSessionReady) return null;
  if (!user?.isAdmin) return <section className="echo-section"><p>Admin sign-in required. <a href="/login">Sign in</a></p></section>;
  const View = { admins:AdminsList, email: AdminEmail, 'service overview operations guide': ServiceOperationsGuide, 'data atom tree': BookingAtomTree, 'booking journey tree': BookingJourneyTree, notifications: NotificationEmailsAdmin, vouchers: AdminVouchers, availability: AdminAvailability, 'seasonal theme': SeasonalThemeAdmin, 'ai configuration': AiConfigurationAdmin, 'ai billing': AiBillingAdmin, 'concept map': ConceptMapAdmin, 'music archive': MusicArchiveAdmin, 'live archive': LiveArchiveAdmin, 'offered services': OfferedServicesAdmin, gallery: GalleryAdmin, reels: ReelsAdmin, equipment: Equipment, testimonials: Testimonials, meetings: AdminMeetings, 'work elements': WorkElementsAdmin, 'dj work type': DjWorkTypesAdmin }[tab];
  return (
    <AdminWorkspace token={token} activeKey={tab.replaceAll(' ', '-')} username={user.email || user.username} onLogout={onLogout}>
      {['email'].includes(tab) ? <View key={tab} user={user} token={token} fullPage /> : ['admins', 'email', 'service overview operations guide', 'data atom tree', 'booking journey tree', 'notifications', 'project chat', 'vouchers', 'availability', 'seasonal theme', 'testimonials', 'music archive', 'ai configuration', 'ai billing', 'concept map', 'offered services', 'gallery', 'reels', 'work elements', 'dj work type', 'meetings'].includes(tab) ? <View key={tab} token={token} search={search} /> : <section className="admin-panel aw-cms-panel">{!['music archive', 'live archive', 'testimonials'].includes(tab) && <h1>{({ equipment: 'Equipment', testimonials: 'Testimonials', meetings: 'Meetings' })[tab]}</h1>}<View key={tab} token={token} search={search} /></section>}
    </AdminWorkspace>
  );
}
