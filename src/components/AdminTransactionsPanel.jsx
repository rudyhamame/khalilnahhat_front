import {bookingPayments} from '../lib/bookingPayments';
import { useMemo, useState } from 'react';
import './adminTransactions.css';

const money = (value, currency = 'CAD') => new Intl.NumberFormat('en-CA', { style: 'currency', currency }).format(Number(value || 0));
const day = (value) => {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium' }).format(date);
};

// One row per confirmed booking: what it earns (the quote without tax), what has been received and what is still owed, with the totals below.
// Taxes are collected for the state, so they are not earnings. Received is the recorded payments net of refunds (voided entries ignored).
export function bookingEarnings(requests) {
  return (requests || []).filter((request) => request.journey?.isBooked || request.journey?.canRecordDeposit).map((request) => {
    const total = Number(request.total || 0), tax = Number(request.tax || 0), received = bookingPayments(request).received;
    return {
      id: request.id, code: request.confirmationCode || request.requestNumber || request.id, customer: request.customerName || request.customerEmail || '—',
      email: request.customerEmail || '', date: request.event?.eventDate || request.eventDate || '', currency: request.currency || 'CAD',
      total, tax, earning: total - tax, received, outstanding: Math.max(0, total - received),
      payments: (request.payments || []).filter((payment) => !payment.voided).length,
      // Awaiting the deposit (accepted, not yet booked), Booked (deposit in, balance owed) or Paid in full (the final status).
      stage: request.journey?.isBooked ? (total > 0 && received >= total ? 'paid_in_full' : 'booked') : 'awaiting_deposit',
      depositDue: Math.max(0, Number(request.deposit || 0) - received), canDeposit: Boolean(request.journey?.canRecordDeposit),
    };
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function sumBookings(rows) {
  return rows.reduce((sum, row) => ({ total: sum.total + row.total, tax: sum.tax + row.tax, earning: sum.earning + row.earning, received: sum.received + row.received, outstanding: sum.outstanding + row.outstanding }), { total: 0, tax: 0, earning: 0, received: 0, outstanding: 0 });
}

const STAGE = { awaiting_deposit: 'Awaiting deposit', booked: 'Booked', paid_in_full: 'Paid in full' };
const METHODS = [['etransfer', 'E-transfer'], ['cheque', 'Cheque'], ['bank_transfer', 'Bank transfer'], ['other', 'Other']];

// The payment of one booking row: the deposit for a booking that just became Booked, then its remaining amount (which ends in Paid in full).
function RecordPayment({ row, onRecord, onDone }) {
  const [method, setMethod] = useState('etransfer'), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (row.stage === 'paid_in_full') return <span className="at-paid">Paid in full</span>;
  const deposit = row.canDeposit, amount = deposit ? row.depositDue : row.outstanding;
  if (!(amount > 0) || (!deposit && row.stage !== 'booked')) return <span className="at-muted">—</span>;
  const record = async () => {
    if (busy || !window.confirm(`Record ${money(amount, row.currency)} ${deposit ? 'deposit' : 'remaining amount'} for ${row.code}?`)) return;
    setBusy(true); setError('');
    try { await onRecord(row.id, { kind: deposit ? 'deposit' : 'balance', amount, method, reference: '' }); await onDone?.(); } catch (failure) { setError(failure.message || 'Could not record the payment.'); } finally { setBusy(false); }
  };
  return <div className="at-record"><span>{deposit ? 'Deposit' : 'Remaining'} <b>{money(amount, row.currency)}</b></span><select value={method} onChange={(event) => setMethod(event.target.value)} aria-label="Payment method">{METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><button type="button" className="secondary-button" disabled={busy} onClick={record}>{busy ? 'Recording…' : deposit ? 'Record deposit' : 'Record remaining'}</button>{error && <small role="alert">{error}</small>}</div>;
}

function AdminTransactionsPanel({ requests = [], onRefresh, onRecord }) {
  const [busy, setBusy] = useState(false), [status, setStatus] = useState('');
  const focusId = new URLSearchParams(window.location.search).get('booking');
  const focusRow = (node) => node?.scrollIntoView({ block: 'center' });
  const rows = useMemo(() => bookingEarnings(requests), [requests]);
  const totals = useMemo(() => sumBookings(rows), [rows]);
  const currency = rows[0]?.currency || 'CAD';
  const refresh = async () => {
    setBusy(true); setStatus('');
    try { await onRefresh?.(); setStatus('Refreshed.'); } catch (error) { setStatus(error.message || 'Could not refresh.'); } finally { setBusy(false); }
  };
  return <section id="admin-transactions" className="at-panel" aria-label="Transactions">
    <header className="at-head">
      <div><h2>Transactions</h2><p>Each booking from the moment it is booked: record its deposit here, then its remaining amount, which makes it Paid in full. Earning is the quote without tax; received is the payments recorded against it.</p></div>
      <button type="button" className="secondary-button" onClick={refresh} disabled={busy}>{busy ? 'Refreshing…' : 'Refresh'}</button>
    </header>
    <div className="at-cards">
      <div><span>Bookings</span><strong>{rows.length}</strong></div>
      <div className="is-main"><span>Total earning</span><strong>{money(totals.earning, currency)}</strong></div>
      <div><span>Received</span><strong>{money(totals.received, currency)}</strong></div>
      <div><span>Outstanding</span><strong>{money(totals.outstanding, currency)}</strong></div>
    </div>
    <div className="at-table-wrap">
      <table className="at-table">
        <thead><tr><th scope="col">Booking</th><th scope="col">Event date</th><th scope="col">Quote total</th><th scope="col">Tax</th><th scope="col">Earning</th><th scope="col">Received</th><th scope="col">Outstanding</th><th scope="col">Status</th><th scope="col">Payment</th></tr></thead>
        <tbody>
          {rows.map((row) => <tr key={row.id} ref={row.id===focusId?focusRow:undefined} className={row.id===focusId?'at-attention':undefined}>
            <th scope="row"><strong>{row.code}</strong><small>{row.customer}{row.email && row.email !== row.customer ? ` · ${row.email}` : ''}</small></th>
            <td>{day(row.date)}</td>
            <td>{money(row.total, row.currency)}</td>
            <td>{money(row.tax, row.currency)}</td>
            <td className="at-earning">{money(row.earning, row.currency)}</td>
            <td>{money(row.received, row.currency)}<small>{row.payments} payment{row.payments === 1 ? '' : 's'}</small></td>
            <td className={row.outstanding ? 'is-owed' : undefined}>{money(row.outstanding, row.currency)}</td>
            <td><span className={`at-stage is-${row.stage}`}>{STAGE[row.stage]}</span></td>
            <td>{onRecord ? <RecordPayment row={row} onRecord={onRecord} onDone={onRefresh} /> : null}</td>
          </tr>)}
          {!rows.length && <tr><td colSpan="9" className="at-empty">No booked bookings yet.</td></tr>}
        </tbody>
        {rows.length > 0 && <tfoot><tr><th scope="row">Total · {rows.length} booking{rows.length === 1 ? '' : 's'}</th><td /><td>{money(totals.total, currency)}</td><td>{money(totals.tax, currency)}</td><td className="at-earning">{money(totals.earning, currency)}</td><td>{money(totals.received, currency)}</td><td className={totals.outstanding ? 'is-owed' : undefined}>{money(totals.outstanding, currency)}</td></tr></tfoot>}
      </table>
    </div>
    {status && <p className="at-status" role="status">{status}</p>}
  </section>;
}

export default AdminTransactionsPanel;
