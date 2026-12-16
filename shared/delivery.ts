/**
 * Delivery promises and tracking helpers shared by checkout, the order
 * tracking card and the server, so every screen quotes the same window.
 */
import type { DeliveryOption, Order, OrderStatus } from './types';

/** Business days (Mon to Sat) from dispatch-ready to doorstep, per delivery option. */
export const DELIVERY_WINDOWS: Record<DeliveryOption, [number, number]> = {
  standard: [2, 5],
  express: [1, 3],
};

/** Adds business days, skipping Sundays. */
export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) added++;
  }
  return d;
}

/** The estimated delivery window for an order, counted from when it was placed. */
export function estimatedWindow(order: Pick<Order, 'delivery' | 'createdAt' | 'timeline'>): { from: Date; to: Date } {
  const placed = order.timeline.find((t) => t.status === 'Order Placed')?.at ?? order.createdAt;
  const [a, b] = DELIVERY_WINDOWS[order.delivery];
  return { from: addBusinessDays(new Date(placed), a), to: addBusinessDays(new Date(placed), b) };
}

export interface TrackingUpdate {
  at: string;
  status?: OrderStatus;
  location?: string;
  note?: string;
}

/** Every status change and carrier scan, newest first. */
export function trackingUpdates(order: Pick<Order, 'timeline' | 'trackingScans'>): TrackingUpdate[] {
  const events: TrackingUpdate[] = order.timeline.map((t) => ({ at: t.at, status: t.status, location: t.location, note: t.note }));
  const scans: TrackingUpdate[] = (order.trackingScans ?? []).map((s) => ({ at: s.at, location: s.location, note: s.note }));
  return [...events, ...scans].sort((x, y) => y.at.localeCompare(x.at));
}

/** The most recent update that carries a location, if any. */
export function currentLocation(order: Pick<Order, 'timeline' | 'trackingScans'>): TrackingUpdate | null {
  return trackingUpdates(order).find((u) => !!u.location) ?? null;
}
