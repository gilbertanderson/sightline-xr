import { buildBowl } from './bowl';
import { DEG, weighted, type Metrics, type Obstacle, type Seat, type SectionInfo, type V3, type VenueDef } from './common';

/** Pecan Grove Stadium: a fictional football stadium. Field (with end zones) centered on the origin, long axis along x. */
export const FIELD = { halfL: 54.86, halfW: 24.38, endZone: 9.14 };
export const STADIUM_BOWL = {
  lower: { base: { halfX: 60, halfZ: 30, r: 12 }, rows: 16, rowDepth: 0.9, y0: 1.5, rise: 0.42 },
  upper: { inset: 11.5, rows: 12, rowDepth: 0.9, rise: 0.62, underside: 15.4 },
};
const U = STADIUM_BOWL.upper;
const L = STADIUM_BOWL.lower;
export const UPPER_BASE = { halfX: L.base.halfX + U.inset, halfZ: L.base.halfZ + U.inset, r: L.base.r + U.inset };
export const UPPER_Y0 = U.underside + 1.8;
/** Upper decks run along both sidelines only, cantilevered over the back of the lower bowl. */
export const UPPER_HALF_X = L.base.halfX - L.base.r;
export const BOARDS = [-1, 1].map((side) => ({ side, x: side * (L.base.halfX + L.rows * L.rowDepth + 4), y0: 20, y1: 32, halfZ: 20 }));

const sideline = (x: number, z: number) => Math.atan2(Math.abs(x), Math.abs(z)) < 40 * DEG;

function build() {
  const seats: Seat[] = [];
  const sections: SectionInfo[] = [];
  buildBowl({
    level: 'Lower bowl', base: L.base, firstSection: 101, sectionCount: 28, rows: L.rows, rowDepth: L.rowDepth, y0: L.y0, rise: L.rise, spacing: 0.55, aim: 30,
    tier: (p, row) => (sideline(p.x, p.z) ? (row >= 4 ? 'premium' : 'standard') : Math.abs(p.x) > 62 && row <= 8 ? 'value' : 'standard'),
  }, seats, sections);
  buildBowl({
    level: 'Upper deck', base: UPPER_BASE, firstSection: 301, sectionCount: 28, rows: U.rows, rowDepth: U.rowDepth, y0: UPPER_Y0, rise: U.rise, spacing: 0.55, aim: 30,
    include: (p) => Math.abs(p.x) <= UPPER_HALF_X,
    tier: (p, row) => (sideline(p.x, p.z) && row <= 5 ? 'standard' : 'value'),
  }, seats, sections);
  return { seats, sections };
}

function solidAt(p: V3): Obstacle | null {
  // The underside of the upper deck, above the back rows of the lower bowl.
  if (Math.abs(p.x) <= UPPER_HALF_X && Math.abs(p.z) > UPPER_BASE.halfZ && Math.abs(p.z) < UPPER_BASE.halfZ + U.rows * U.rowDepth && p.y > U.underside && p.y < UPPER_Y0) return 'overhang';
  return null;
}

function rate(s: Seat, m: Metrics) {
  const d = 1 - (m.distance - 28) / 95;
  const a = 1 - (m.angleDeg - 15) / 58;
  const down = -m.tiltDeg;
  // Football reads best from a little height: low rows lose depth, the top rows get far.
  const t = down < 10 ? 0.45 + (0.55 * Math.max(0, down)) / 10 : down > 40 ? 1 - (down - 40) / 20 : 1;
  const o = 1 - (m.blockedStage * 0.7 + m.blockedScreen * 0.3) * 1.6;
  const score = weighted(d, a, t, o);

  const yard = Math.round(50 - Math.min(50, (Math.abs(s.x) / (FIELD.halfL - FIELD.endZone)) * 50));
  const end = m.angleDeg > 58;
  const where = end ? 'In the end zone seats' : yard >= 45 ? 'On the 50-yard line' : yard > 0 ? `Near the ${Math.max(10, Math.round(yard / 5) * 5)}-yard line` : 'Near the goal line';
  const height = s.level === 'Upper deck' ? ', up in the upper deck' : s.row <= 3 ? ', down at field level' : '';
  const issues: string[] = [];
  if (m.blockedScreen > 0.3) issues.push('the upper deck hides the video boards');
  if (s.level === 'Lower bowl' && s.row <= 3) issues.push('players on the near sideline can block the far side');
  if (m.tiltDeg < -42) issues.push("it's a steep look down");
  if (!issues.length) return { score, reason: `${where}${height}, with a clear view of the field and both video boards.` };
  return { score, reason: `${where}${height}, but ${issues.join(' and ')}.` };
}

export function buildStadium(): VenueDef {
  const { seats, sections } = build();
  const actionTargets: V3[] = [];
  for (const x of [-35, 0, 35]) for (const z of [-15, 15]) actionTargets.push({ x, y: 1.2, z });
  const screenTargets: V3[] = BOARDS.map((b) => ({ x: b.x, y: (b.y0 + b.y1) / 2, z: 0 }));
  return {
    id: 'stadium', name: 'Pecan Grove Stadium', actionName: 'the field', seats, sections,
    focus: { x: 0, y: 1.5, z: 0 }, actionTargets, screenTargets, raySteps: 28, solidAt,
    angleOf: (s) => Math.atan2(Math.abs(s.x), Math.abs(s.z)) / DEG,
    rate, tiers: ['premium', 'standard', 'value'],
    feeds: {
      wide: { pos: [0, 42, 92], look: [0, 0, 0], fov: 40 },
      close: { pos: [18, 4, 30], look: [8, 1, 2], fov: 30 },
      crowd: { pos: [0, 3, 10], look: [0, 18, 60], fov: 70 },
    },
    defaultFeedSeat: Math.max(0, seats.findIndex((s) => s.section === '108' && s.row === 10)),
    overview: { pos: [0, 92, 128], target: [0, 2, 0], minDistance: 15, maxDistance: 300, panelOffset: 30, fog: [260, 420] },
    mini: { scale: 1 / 230, offset: [0, 0, 0] },
  };
}
