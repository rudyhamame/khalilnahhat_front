import { Box, History, UserRound } from 'lucide-react';
import AdminWorkspace from './AdminWorkspace';
import './clientWorkspace.css';

// Each booking view has its own workspace destination.
const GROUPS = [
  { name: 'Your event', items: [
    ['profile', 'Personal info', '/dashboard/profile', UserRound],
    ['bookings', 'Booking history', '/dashboard/bookings', History],
    ['room', '3D Room', '/dashboard/room', Box],
  ] },
];

export default function ClientWorkspace({ activeKey, user, onLogout, children,ar=false }) {
  return <AdminWorkspace ar={ar} activeKey={activeKey} username={user?.email || user?.username}
    onLogout={onLogout} groups={GROUPS} workspaceLabel="Client Workspace"
    storagePrefix="khalil-client" variant="client">{children}</AdminWorkspace>;
}
