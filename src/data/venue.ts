import { buildArena } from './arena';
import { buildStadium } from './stadium';
import { EYE_HEIGHT, weighted, type Level, type Metrics, type Obstacle, type Seat, type SectionInfo, type Tier, type V3, type VenueDef, type VenueId } from './common';

export { EYE_HEIGHT } from './common';
export type { Level, Seat, SectionInfo, Tier, VenueDef, VenueId } from './common';

/**
 * Procedural concert hall with an end stage.
 * Coordinates are meters. The stage front edge sits on z = 0 and the stage extends toward -z.
 * The audience sits at +z, in arcs centered on the stage front. Angle theta is measured
 * from +z toward +x, so +x is the audience's right when facing the stage.
 */
export const STAGE = {
  width: 16,
  depth: 9,
  height: 1.2,
  focus: { x: 0, y: 2.6, z: -3.5 }, // where performers stand
  screen: { x: 0, y: 7.6, z: -8.6, w: 9, h: 5.06 },
};

export const BALCONY = { rInner: 19, rOuter: 30, underside: 5.6, top: 6.4, thetaMax: (52 * Math.PI) / 180 };

export const SPEAKERS = [-7.7, 7.7].map((x) => ({ x, yMin: STAGE.height, yMax: 5.4, z: 0.3, w: 1.3, d: 1.1 }));

const DEG = Math.PI / 180;
const SPLITS = [-48, -24, 0, 24, 48].map((d) => d * DEG);

interface LevelSpec {
  level: Level;
  firstSection: number;
  rows: number;
  r0: number;
  rowDepth: number;
  y0: number;
  rise: number;
  spacing: number;
}

const LEVELS: LevelSpec[] = [
  { level: 'Orchestra', firstSection: 101, rows: 20, r0: 5.5, rowDepth: 0.9, y0: 0, rise: 0.12, spacing: 0.5 },
  { level: 'Mezzanine', firstSection: 201, rows: 14, r0: 23.5, rowDepth: 0.9, y0: 2.2, rise: 0.15, spacing: 0.5 },
  { level: 'Balcony', firstSection: 301, rows: 10, r0: 20, rowDepth: 0.85, y0: BALCONY.top, rise: 0.4, spacing: 0.5 },
];

function tierFor(level: Level, sectionIdx: number, row: number): Tier {
  const inner = sectionIdx === 1 || sectionIdx === 2;
  if (level === 'Orchestra') return inner && row <= 10 ? 'premium' : 'standard';
  if (level === 'Balcony') return inner && row <= 3 ? 'standard' : 'value';
  return inner && row <= 4 ? 'standard' : 'value';
}

function buildHallSeats() {
  const seats: Seat[] = [];
  const sections: SectionInfo[] = [];
  for (const spec of LEVELS) {
    for (let s = 0; s < 4; s++) {
      const name = String(spec.firstSection + s);
      const t0 = SPLITS[s];
      const t1 = SPLITS[s + 1];
      sections.push({ name, level: spec.level });
      for (let row = 1; row <= spec.rows; row++) {
        const r = spec.r0 + (row - 1) * spec.rowDepth;
        // leave a small aisle at each section edge
        const aisle = 0.6 / r;
        const span = t1 - t0 - 2 * aisle;
        const count = Math.max(2, Math.floor((span * r) / spec.spacing));
        const step = span / count;
        for (let n = 0; n < count; n++) {
          const theta = t0 + aisle + step * (n + 0.5);
          const x = r * Math.sin(theta);
          const z = r * Math.cos(theta);
          const y = spec.y0 + (row - 1) * spec.rise;
          const dx = STAGE.focus.x - x;
          const dz = STAGE.focus.z - z;
          seats.push({
            id: `${name}-${row}-${n + 1}`,
            index: seats.length,
            section: name,
            level: spec.level,
            row,
            number: n + 1,
            x,
            y,
            z,
            theta,
            yaw: Math.atan2(-dx, -dz),
            tier: tierFor(spec.level, s, row),
          });
        }
      }
    }
  }
  return { seats, sections };
}

export const RAIL_HEIGHT = 0.75;

/** What solid thing, if any, occupies a point in the hall. */
function hallSolidAt(p: V3): Obstacle | null {
  for (const sp of SPEAKERS) {
    if (Math.abs(p.x - sp.x) < sp.w / 2 && Math.abs(p.z - sp.z) < sp.d / 2 && p.y > sp.yMin && p.y < sp.yMax) return 'speaker';
  }
  const r = Math.hypot(p.x, p.z);
  const theta = Math.atan2(p.x, p.z);
  if (p.z > 0 && Math.abs(theta) < BALCONY.thetaMax) {
    if (r > BALCONY.rInner && r < BALCONY.rOuter && p.y > BALCONY.underside && p.y < BALCONY.top) return 'overhang';
    if (r > BALCONY.rInner - 0.15 && r < BALCONY.rInner + 0.05 && p.y >= BALCONY.top && p.y < BALCONY.top + RAIL_HEIGHT) return 'rail';
  }
  return null;
}

function hallRate(s: Seat, m: Metrics) {
  const d = 1 - (m.distance - 9) / 26;
  const a = 1 - (m.angleDeg - 12) / 40;
  const t = m.tiltDeg > 0 ? 1 - (m.tiltDeg - 6) / 18 : 1 - (-m.tiltDeg - 12) / 22;
  const o = 1 - (m.blockedStage * 0.7 + m.blockedScreen * 0.3) * 1.6;
  const score = weighted(d, a, t, o);
  const near = m.distance < 13 ? 'Close' : m.distance < 22 ? 'Mid-hall' : 'Far back';
  const side = s.theta > 0 ? 'right' : 'left';
  const where = m.angleDeg < 14 ? 'centered' : m.angleDeg < 32 ? `a little to the ${side}` : `far to the ${side}`;
  const issues: string[] = [];
  if (m.blockedStage > 0.2) {
    const top = (Object.keys(m.kinds) as Obstacle[]).sort((a, b) => m.kinds[b] - m.kinds[a])[0];
    const big = m.blockedStage > 0.4;
    if (top === 'speaker') issues.push(big ? 'a speaker stack blocks a big part of the stage' : 'a speaker stack clips the edge of the stage');
    else if (top === 'rail') issues.push(big ? 'the balcony rail cuts across the stage' : 'the balcony rail clips the front of the stage');
    else issues.push('the balcony overhang hides part of the stage');
  }
  if (m.blockedScreen > 0.3) issues.push('the balcony cuts off the top of the screen');
  if (m.tiltDeg > 14) issues.push("you'll look up at the stage");
  if (m.tiltDeg < -24) issues.push('a steep view down onto the stage');
  if (!issues.length) return { score, reason: `${near} and ${where}, with a clear view of the stage and screen.` };
  return { score, reason: `${near} and ${where}, but ${issues.join(' and ')}.` };
}

function buildHall(): VenueDef {
  const { seats, sections } = buildHallSeats();
  const actionTargets: V3[] = [];
  for (const fx of [-0.4, 0, 0.4]) for (const fz of [-0.2, -0.55, -0.85]) actionTargets.push({ x: fx * STAGE.width, y: STAGE.height + 0.9, z: fz * STAGE.depth });
  const screenTargets: V3[] = [];
  for (const fx of [-0.45, 0, 0.45]) for (const fy of [-0.4, 0.4]) screenTargets.push({ x: STAGE.screen.x + fx * STAGE.screen.w, y: STAGE.screen.y + fy * STAGE.screen.h, z: STAGE.screen.z });
  return {
    id: 'hall', name: 'Larkspur Hall', actionName: 'the stage', seats, sections,
    focus: STAGE.focus, actionTargets, screenTargets, raySteps: 48, solidAt: hallSolidAt,
    angleOf: (s) => Math.abs((s.theta * 180) / Math.PI),
    rate: hallRate, tiers: ['premium', 'standard', 'value'],
    feeds: {
      wide: { pos: [0, 13, 21], look: [0, 3, -4], fov: 40 },
      close: { pos: [3.4, 3.3, 2.4], look: [0.3, 2.7, -3.8], fov: 32 },
      crowd: { pos: [0, 4.2, -7], look: [0, 4, 20], fov: 62 },
    },
    defaultFeedSeat: seats.findIndex((x) => x.section === '202' && x.row === 6),
    overview: { pos: [0, 21, 33], target: [0, 2.5, 6], minDistance: 6, maxDistance: 75, panelOffset: 5.5, fog: [60, 140] },
    mini: { scale: 1 / 55, offset: [0, 0, -14] },
  };
}

/** Every venue, built once. Each event names the venue it plays. */
export const VENUES: Record<VenueId, VenueDef> = { hall: buildHall(), arena: buildArena(), stadium: buildStadium() };

/** The venue on screen. A live binding: setVenue swaps it, and importers see the new one. */
export let VENUE: VenueDef = VENUES.hall;
export let VENUE_NAME = VENUE.name;
export let SEAT_BY_ID = new Map(VENUE.seats.map((s) => [s.id, s]));
const byId = new Map<VenueId, Map<string, Seat>>();

export function setVenue(id: VenueId) {
  VENUE = VENUES[id];
  VENUE_NAME = VENUE.name;
  if (!byId.has(id)) byId.set(id, new Map(VENUE.seats.map((s) => [s.id, s])));
  SEAT_BY_ID = byId.get(id)!;
}

export const levelTier: Record<Tier, string> = { floor: 'Courtside', premium: 'Premium', standard: 'Standard', value: 'Value' };
