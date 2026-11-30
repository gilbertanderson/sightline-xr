import { rng, hashString } from './rng';
import { VENUES, type Tier, type VenueId } from './venue';

export interface EventInfo {
  id: string;
  title: string;
  /** Short name for tight spaces like the VR panel's buttons. */
  short: string;
  kind: string;
  venueId: VenueId;
  date: string;
  doors: string;
  soldShare: number;
  prices: Record<Tier, number>;
  hue: number; // lighting hue, 0 to 1
}

/** Fictional events at fictional venues. */
export const EVENTS: EventInfo[] = [
  { id: 'neon-tides', title: 'Neon Tides', short: 'Neon Tides', kind: 'Synthwave live set', venueId: 'hall', date: 'Fri, Jan 15, 2027', doors: '7:30 PM', soldShare: 0.55, prices: { floor: 189, premium: 189, standard: 119, value: 69 }, hue: 0.83 },
  { id: 'midnight-strings', title: 'Midnight Strings', short: 'Strings', kind: 'Chamber quartet', venueId: 'hall', date: 'Sat, Jan 23, 2027', doors: '8:00 PM', soldShare: 0.3, prices: { floor: 129, premium: 129, standard: 89, value: 49 }, hue: 0.1 },
  { id: 'echo-parade', title: 'Echo Parade', short: 'Echo Parade', kind: 'Indie rock double bill', venueId: 'hall', date: 'Fri, Feb 5, 2027', doors: '7:00 PM', soldShare: 0.72, prices: { floor: 149, premium: 149, standard: 99, value: 59 }, hue: 0.55 },
  { id: 'armadillos-suns', title: 'Armadillos vs. Suns', short: 'Basketball', kind: 'Basketball', venueId: 'arena', date: 'Wed, Jan 20, 2027', doors: '6:30 PM', soldShare: 0.6, prices: { floor: 650, premium: 210, standard: 95, value: 45 }, hue: 0.05 },
  { id: 'stallions-mariners', title: 'Stallions vs. Mariners', short: 'Football', kind: 'Football', venueId: 'stadium', date: 'Sun, Jan 31, 2027', doors: '11:00 AM', soldShare: 0.5, prices: { floor: 240, premium: 240, standard: 125, value: 65 }, hue: 0.58 },
];

export const EVENT_BY_ID = new Map(EVENTS.map((e) => [e.id, e]));

/** Seats sold before the visitor arrives. Sales cluster near the best seats, like a real on-sale. */
export function soldSeats(ev: EventInfo): Set<number> {
  const rand = rng(hashString(ev.id));
  const sold = new Set<number>();
  for (const s of VENUES[ev.venueId].seats) {
    const pull = s.tier === 'floor' ? 1.5 : s.tier === 'premium' ? 1.35 : s.tier === 'standard' ? 1 : 0.7;
    if (rand() < ev.soldShare * pull) sold.add(s.index);
  }
  return sold;
}
