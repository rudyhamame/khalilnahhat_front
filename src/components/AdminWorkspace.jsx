import {preventWorkspaceHistorySwipe} from '../lib/workspaceNavigationGestures';
import {useAdminAltText} from './useAdminAltText';
import {bookingText} from '../lib/bookingUiText';
import AndroidAppBadge from '../echo/AndroidAppBadge';
import { Fragment,useEffect, useRef, useState } from 'react';
import AdminToasts from './AdminToasts';
import {administratorDataChanged} from '../echo/administratorChanges';
import AiAdministrator from '../echo/AiAdministrator';
import './adminAssistantAside.css';
import './adminAssistantDock.css';
import { GitBranch, DollarSign, Archive, CalendarDays, ClipboardList, ExternalLink, Images, LogOut, Menu, MessageSquare, Moon, PanelLeftClose, PanelLeftOpen, Radio, Receipt, Sun, Tags, X, Bot, TreePine, Ticket, ListMusic, Play, Users, Bell, BookOpen, Mail, Network } from 'lucide-react';

const GROUPS = [
  { name: 'Live', items: [
    ['live-stream', 'Live stream', '/admin/live-stream', Radio],
  ] },
  { name: 'Work', items: [
    ['music-archive', 'Recordings', '/admin/archive', Archive],
    ['work-elements', 'Work Elements', '/admin/echo?tab=work-elements', Tags],
    ['dj-work-type', 'DJ Work Type', '/admin/echo?tab=dj-work-type', Tags],
    ['dj-service-builder', 'Set list builder', '/admin/dj-service-builder?window=1', ListMusic],
  ] },
  { name: 'Clients', items: [
    ['registered-clients', 'Registered Clients', '/admin/clients', Users],
    ['services', 'Booking requests', '/admin/services', ClipboardList],
    ['testimonials', "Clients' Testimonials", '/admin/echo?tab=testimonials', MessageSquare],
    ['meetings', 'Meeting requests', '/admin/echo?tab=meetings', CalendarDays],
  ] },
  { name: 'Social media', items: [
    ['youtube', 'YouTube', '/admin/youtube', Play],
  ] },
  { name: 'Assets', items: [
    ['gallery', 'Gallery', '/admin/echo?tab=gallery', Images],
  ] },
  { name: 'Business', items: [
    ['email', 'Email', '/admin/echo?tab=email', Mail],
    ['events', 'Events', '/admin/events', CalendarDays],
    ['prices', 'Services & Equipments', '/admin/prices', Tags],
    ['pricing', 'Pricing', '/admin/pricing', DollarSign],
    ['transactions', 'Transactions', '/admin/transactions', Receipt],
    ['availability', 'Availability', '/admin/echo?tab=availability', CalendarDays],
    ['vouchers', 'Vouchers', '/admin/echo?tab=vouchers', Ticket],
  ] },
  { name: 'ECHO AI', items: [
    ['ai-administrator', 'Echo AI Administrator', '/admin/echo?tab=ai-administrator', Bot],
    ['ai-configuration', 'ECHO AI Configuration', '/admin/echo?tab=ai-configuration', Bot],
    ['concept-map', 'Concept map', '/admin/echo?tab=concept-map', Network],
  ] },
  { name: 'Echo Docs', items: [
    ['data-atom-tree', 'Data Atoms Booking Tree', '/admin/echo?tab=data-atom-tree', Network],
    ['booking-journey-tree', 'Booking Journey Tree', '/admin/echo?tab=booking-journey-tree', GitBranch],
    ['service-overview-operations-guide', 'Service Overview & Operations Guide', '/admin/echo?tab=service-overview-operations-guide&guide=live-stream', BookOpen],
  ] },
  { name: 'Website', items: [
    ['admins', 'Admins', '/admin/echo?tab=admins', Users],
    ['notifications', 'Notifications', '/admin/echo?tab=notifications', Bell],
    ['seasonal-theme', 'Seasonal theme', '/admin/echo?tab=seasonal-theme', TreePine],
  ] },
];

export default function AdminWorkspace({ activeKey = 'live-stream', username, onLogout, secondary, children, groups = GROUPS, workspaceLabel = 'Admin workspace', storagePrefix = 'khalil-admin', variant = 'admin', token, noAssistant = false,ar=false }) {
  const tr=text=>bookingText(text,ar);
  groups=groups.map(group=>({...group,name:tr(group.name),items:group.items.map(([key,title,...rest])=>[key,tr(title),...rest])}));
  workspaceLabel=tr(workspaceLabel);
  const [light, setLight] = useState(() => { try { return localStorage.getItem(`${storagePrefix}-theme`) === 'light'; } catch { return false; } });
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(`${storagePrefix}-sidebar`) !== 'expanded'; } catch { return true; } }); // closed unless the user pinned it open
  const [menuOpen, setMenuOpen] = useState(false);
  const [assistantOpen,setAssistantOpen]=useState(()=>{try{const saved=localStorage.getItem('echo-admin-assistant-open');return saved?saved==='true':window.innerWidth>1100;}catch{return true;}});
  const showAssistant=assistantOpen;
  // The Echo AI Administrator (its toggle and its sidebar) is not shown on the live studio window.
  const hasAssistant=!noAssistant&&variant==='admin'&&Boolean(token)&&activeKey!=='ai-administrator';
  const toggleAssistant=()=>{setAssistantOpen(open=>{try{localStorage.setItem('echo-admin-assistant-open',String(!open));}catch{}return !open;});};
  const [contentRevision,setContentRevision]=useState(0);
  // The workspace fills the window and scrolls internally; the page behind it must not scroll.
  useEffect(() => { document.documentElement.classList.add('aw-no-page-scroll'); return () => document.documentElement.classList.remove('aw-no-page-scroll'); }, []);
  useEffect(()=>{
    const refresh=event=>{
      // These editors refresh their data in place, preserving filters and selection.
      if(['music-archive','archive','work-elements','ai-administrator'].includes(activeKey))return;
      const current=window.location.pathname+window.location.search;
      if(event.detail?.changes?.some(change=>change.destination===current))setContentRevision(value=>value+1);
    };
    window.addEventListener(administratorDataChanged,refresh);
    return()=>window.removeEventListener(administratorDataChanged,refresh);
  },[activeKey]);
  const workspaceRef=useRef(null);
  useEffect(()=>preventWorkspaceHistorySwipe(workspaceRef.current),[]);
  useAdminAltText(workspaceRef,ar);
  const menuButton = useRef(null);
  useEffect(() => {
    document.documentElement.classList.add('echo-admin-visible');
    return () => document.documentElement.classList.remove('echo-admin-visible');
  }, []);
  const group = groups.find(({ items }) => items.some(([key]) => key === activeKey)) || groups[0];
  const item = group.items.find(([key]) => key === activeKey) || group.items[0];
  const chooseTheme = (value) => { setLight(value); try { localStorage.setItem(`${storagePrefix}-theme`, value ? 'light' : 'dark'); } catch { /* Storage is optional. */ } };
  const toggleSidebar = () => { setCollapsed((value) => { try { localStorage.setItem(`${storagePrefix}-sidebar`, value ? 'expanded' : 'collapsed'); } catch { /* Storage is optional. */ } return !value; }); };
  useEffect(() => {
    const close = (event) => { if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); menuButton.current?.focus(); } };
    window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close);
  }, [menuOpen]);
  return <div ref={workspaceRef} dir={ar?'rtl':'ltr'} lang={ar?'ar':'en'} data-area={activeKey} className={`admin-workspace ${variant}-workspace${secondary ? ' aw-has-secondary' : ''}${light ? ' aw-light' : ''}${collapsed ? ' aw-collapsed' : ''}${menuOpen ? ' aw-menu-open' : ''}${hasAssistant&&showAssistant?' aw-with-ai':''}`}>
    <a className="aw-skip" href="#admin-workspace-main">{tr('Skip to workspace')}</a>
    <header className="aw-topbar">
      <div className="aw-brand"><button ref={menuButton} className="aw-mobile-menu aw-icon-button" type="button" aria-label={menuOpen ? tr("Close workspace navigation") : tr("Open workspace navigation")} aria-expanded={menuOpen} aria-controls="admin-workspace-sidebar" onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? <X size={18} /> : <Menu size={18} />}</button><a className="aw-brand-mark" href="/" aria-label={tr("Echo — return to website")}>KN</a><span>{workspaceLabel}</span></div>
      {variant!=='client'&&<nav className="aw-workspace-tabs" aria-label={tr("Workspace areas")}>{groups.map((section) => <a key={section.name} href={section.items[0][2]} aria-current={group.name === section.name ? 'true' : undefined}>{section.name}</a>)}</nav>}
      {hasAssistant&&<button type="button" className="aw-ai-toggle" role="switch" aria-checked={showAssistant} aria-expanded={showAssistant} aria-controls="admin-ai-aside" onClick={toggleAssistant}><span>Echo AI</span><i className="aw-switch" aria-hidden="true"/></button>}
    </header>
    {menuOpen && <button className="aw-backdrop" type="button" aria-label={tr("Dismiss workspace navigation")} onClick={() => setMenuOpen(false)} />}
    <aside className="aw-sidebar" id="admin-workspace-sidebar" aria-label={`${workspaceLabel} ${ar?'التنقل':'navigation'}`}>
      <div className="aw-sidebar-heading"><span>Echo</span><button className="aw-icon-button aw-collapse" type="button" onClick={toggleSidebar} aria-label={collapsed ? tr("Expand sidebar") : tr("Collapse sidebar")} aria-expanded={!collapsed}>{collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button></div>
      <nav className="aw-tools" aria-label={`${workspaceLabel} ${ar?'الأدوات':'tools'}`}>{groups.map((section) => <section className="aw-nav-group" key={section.name}><h2>{section.name}</h2>{section.items.map(([key, title, href, Icon]) => <a key={key} href={href} {...(key === 'dj-service-builder' ? {target: '_blank', rel: 'noopener'} : {})} aria-current={activeKey === key ? 'page' : undefined} title={collapsed ? title : undefined}><Icon size={15} strokeWidth={1.5} /><span>{title}</span></a>)}</section>)}{variant!=='client'&&<section className="aw-nav-group"><h2>{tr("Links")}</h2><a href="/"><ExternalLink size={15} strokeWidth={1.5} /><span>{tr("View website ↗")}</span></a></section>}{variant==='admin'&&token&&!collapsed&&<section className="aw-nav-group aw-app-badge"><AndroidAppBadge user={{isAdmin:true,email:username}} token={token} tr={en=>en}/></section>}</nav>
      <div className="aw-sidebar-footer"><div className="aw-theme" role="group" aria-label={tr("Dashboard color theme")}><button type="button" aria-pressed={light} onClick={() => chooseTheme(true)} title={tr("Light theme")}><Sun size={16} /><span>{tr("Light")}</span></button><button type="button" aria-pressed={!light} onClick={() => chooseTheme(false)} title={tr("Dark theme")}><Moon size={16} /><span>{tr("Dark")}</span></button></div><div className="aw-account"><span className="aw-avatar" title={username}>{(username||"?").trim().slice(0,2).toUpperCase()}</span><span className="aw-account-name" title={username}>{username}</span><button type="button" className="aw-signout" onClick={onLogout} title={tr("Sign out")}><LogOut size={16} /><span>{tr("Sign out")}</span></button></div></div>
    </aside>
    {secondary ? <aside className="aw-secondary" aria-label="Add music">{secondary}</aside> : null}
    <main className="aw-main" id="admin-workspace-main" tabIndex={-1} data-page={`${group.name} / ${item[1]}`}>{variant==='client'?<div className="aw-client-scroll"><Fragment key={contentRevision}>{children}</Fragment></div>:<div className="aw-content"><Fragment key={contentRevision}>{children}</Fragment></div>}{activeKey!=='pricing'&&<footer className="aw-workspace-footer">Echo · {item[1]}</footer>}</main><AdminToasts />
    {hasAssistant&&showAssistant&&<aside id="admin-ai-aside" className="aw-ai-aside" aria-label="Echo AI Administrator sidebar"><AiAdministrator token={token} docked onClose={toggleAssistant}/></aside>}
  </div>;
}
