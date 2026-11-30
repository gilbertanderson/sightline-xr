import { buildBowl } from './bowl';
import { DEG, weighted, type Metrics, type Obstacle, type Seat, type SectionInfo, type V3, type VenueDef } from './common';

/** Caprock Arena: a fictional basketball arena. The court is centered on the origin, long axis along x. */
export const COURT = { halfL: 14.33, halfW: 7.62 };
export const HOOPS = [-1, 1].map((side) => ({ side, x: side * (COURT.halfL - 1.2), board: { y0: 2.9, y1: 3.95, halfZ: 0.9 }, pole: { x: side * (COURT.halfL + 1.1) } }));
export const SCOREBOARD = { y0: 11.5, y1: 15.5, halfX: 3.4, halfZ: 2.6 };
export const ARENA_BOWL = {
  lower: { base: { halfX: 17.6, halfZ: 11.6, r: 5 }, rows: 14, rowDepth: 0.85, y0: 0.9, rise: 0.38 },
  upper: { base: { halfX: 17.6 + 15, halfZ: 11.6 + 15, r: 20 }, rows: 10, rowDepth: 0.85, y0: 11.2, rise: 0.56 },
};

const sideline = (x: number, z: number) => Math.abs(Math.atan2(Math.abs(x), Math.abs(z))) < 48 * DEG;

function build() {
  const seats: Seat[] = [];
  const sections: SectionInfo[] = [];
  // Courtside: two rows on each sideline, right at the court's edge.
  for (const [side, name] of [[1, 'Floor A'], [-1, 'Floor B']] as const) {
    sections.push({ name, level: 'Courtside' });
    for (let row = 1; row <= 2; row++) {
      const z = side * (COURT.halfW + 1.2 + (row - 1) * 0.85);
      let n = 0;
      for (let x = -12; x <= 12.001; x += 0.62) {
        if (Math.abs(x) < 1.6 && side === -1) continue; // scorer's table at midcourt
        n++;
        seats.push({
          id: `${name.replace(' ', '')}-${row}-${n}`, index: seats.length, section: name, level: 'Courtside', row, number: n,
          x: side === 1 ? x : -x, y: (row - 1) * 0.3, z, theta: Math.atan2(side === 1 ? x : -x, z), yaw: side === 1 ? 0 : Math.PI, tier: 'floor',
        });
      }
    }
  }
  const L = ARENA_BOWL.lower;
  buildBowl({
    level: 'Lower bowl', base: L.base, firstSection: 101, sectionCount: 16, rows: L.rows, rowDepth: L.rowDepth, y0: L.y0, rise: L.rise, spacing: 0.55, aim: 8,
    tier: (p, row) => (sideline(p.x, p.z) ? (row <= 7 ? 'premium' : 'standard') : row <= 6 ? 'standard' : 'value'),
  }, seats, sections);
  const U = ARENA_BOWL.upper;
  buildBowl({
    level: 'Upper deck', base: U.base, firstSection: 201, sectionCount: 16, rows: U.rows, rowDepth: U.rowDepth, y0: U.y0, rise: U.rise, spacing: 0.55, aim: 8,
    tier: (p, row) => (sideline(p.x, p.z) && row <= 3 ? 'standard' : 'value'),
  }, seats, sections);
  return { seats, sections };
}

function solidAt(p: V3): Obstacle | null {
  for (const h of HOOPS) {
    if (Math.abs(p.x - h.x) < 0.06 && Math.abs(p.z) < h.board.halfZ && p.y > h.board.y0 && p.y < h.board.y1) return 'hoop';
    // the padded stanchion and its arm, behind the baseline
    if (Math.abs(p.x - h.pole.x) < 0.5 && Math.abs(p.z) < 0.6 && p.y < 3.4) return 'hoop';
  }
  if (Math.abs(p.x) < SCOREBOARD.halfX && Math.abs(p.z) < SCOREBOARD.halfZ && p.y > SCOREBOARD.y0 && p.y < SCOREBOARD.y1) return 'board';
  return null;
}

function rate(s: Seat, m: Metrics) {
  const d = 1 - (m.distance - 10) / 38;
  const a = 1 - (m.angleDeg - 18) / 62;
  const down = -m.tiltDeg;
  const t = down < -6 ? 1 - (-down - 6) / 14 : down > 30 ? 1 - (down - 30) / 22 : 1;
  const o = 1 - (m.blockedStage * 0.8 + m.blockedScreen * 0.2) * 1.6;
  const score = weighted(d, a, t, o);

  const end = m.angleDeg > 55;
  const where = s.level === 'Courtside'
    ? Math.abs(s.x) < 4 ? 'Courtside at midcourt' : 'Courtside toward the baseline'
    : end ? 'Behind the basket' : m.angleDeg < 25 ? 'On the sideline near midcourt' : 'On the sideline toward the corner';
  const height = s.level === 'Courtside' ? ', close enough to hear the sneakers' : s.level === 'Upper deck' ? ', high above the court' : m.distance < 16 ? ', close to the action' : '';
  const issues: string[] = [];
  if (m.blockedStage > 0.15) issues.push('the hoop stanchion blocks part of the court');
  if (m.tiltDeg < -38) issues.push("you'll look steeply down at the play");
  const note = s.level === 'Courtside' ? ' The scoreboard is almost straight overhead.' : '';
  if (!issues.length) return { score, reason: `${where}${height}, with a clear view of the whole court.${note}` };
  return { score, reason: `${where}${height}, but ${issues.join(' and ')}.${note}` };
}

export function buildArena(): VenueDef {
  const { seats, sections } = build();
  const actionTargets: V3[] = [];
  for (const x of [-10, 0, 10]) for (const z of [-4.5, 4.5]) actionTargets.push({ x, y: 1.4, z });
  const screenTargets: V3[] = [{ x: 0, y: 13.5, z: 0 }];
  return {
    id: 'arena', name: 'Caprock Arena', actionName: 'the court', seats, sections,
    focus: { x: 0, y: 1.6, z: 0 }, actionTargets, screenTargets, raySteps: 28, solidAt,
    angleOf: (s) => Math.atan2(Math.abs(s.x), Math.abs(s.z)) / DEG,
    rate, tiers: ['floor', 'premium', 'standard', 'value'],
    feeds: {
      wide: { pos: [0, 15, 30], look: [0, 0.5, 0], fov: 42 },
      close: { pos: [9, 2.6, 9.5], look: [5, 1.3, 0], fov: 34 },
      crowd: { pos: [0, 3, 0], look: [0, 8, 26], fov: 72 },
    },
    defaultFeedSeat: Math.max(0, seats.findIndex((s) => s.section === '105' && s.row === 6)),
    overview: { pos: [0, 34, 50], target: [0, 1, 0], minDistance: 8, maxDistance: 120, panelOffset: 11, fog: [110, 260] },
    mini: { scale: 1 / 70, offset: [0, 0, 0] },
  };
}

