import {selectedServiceOfferings} from './eventOrderCore.mjs';
// Services and equipment are separate quote lines; neither replaces the other.
export function buildQuoteItems(cart, services, serviceNames, fallbackName, order) {
  // An item saved by an older version can lack a name or category; the server needs both as text (it takes the real ones from the catalogue).
  const lines = Object.values(cart).map(({ id, name, category, quantity }) => ({ serviceId: id, name: name || String(id).replaceAll('-', ' '), category: category || 'equipment', quantity }));
  lines.push(...[...new Set([...services.filter(s=>['dj','mc','rental'].includes(s)),...selectedServiceOfferings(order)])].map((s) => ({ serviceId: `svc-${s}`, name: s === 'rental' ? 'Equipment Rental' : serviceNames[s] || order?.music?.serviceChoices?.[s]?.name || s.replaceAll('-', ' '), category: 'service', quantity: 1 })));
  // Equipment groups stay out; explicit catalogue-service selections get their own service lines.
  return lines.length ? lines : [{ serviceId: 'svc-general', name: fallbackName, category: 'service', quantity: 1 }];
}
