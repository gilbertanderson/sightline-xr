import { type Level, type Seat, type SectionInfo, type Tier } from './common';

/**
 * Seating bowls around a rectangular playing surface. Each row follows a
 * rounded rectangle offset outward from the bowl's inner edge, so rows stay
 * parallel to the sidelines and curve around the corners like a real arena.
 * The long axis runs along x; sidelines are at ±z.
 */
export interface RoundedRect {
  halfX: number;
  halfZ: number;
  r: number;
}

type Pt = { x: number; z: number };

/** Point at arc length s around the loop, starting mid-way along the -x end and running counterclockwise (seen from above). */
export function loopPoint(rr: RoundedRect, s: number): Pt {
  const { halfX: a, halfZ: b, r } = rr;
  const sx = 2 * (a - r);
  const sz = 2 * (b - r);
  const arc = (Math.PI / 2) * r;
  const P = 2 * sx + 2 * sz + 4 * arc;
  let t = ((s % P) + P) % P;
  const seg = (len: number) => {
    if (t <= len) return true;
    t -= len;
    return false;
  };
  const corner = (cx: number, cz: number, a0: number): Pt => ({ x: cx + r * Math.cos(a0 + t / r), z: cz + r * Math.sin(a0 + t / r) });
  // -x end, lower half: from (-a, 0) toward -z
  if (seg(sz / 2)) return { x: -a, z: -t };
  if (seg(arc)) return corner(-a + r, -(b - r), Math.PI);
  if (seg(sx)) return { x: -(a - r) + t, z: -b };
  if (seg(arc)) return corner(a - r, -(b - r), -Math.PI / 2);
  if (seg(sz)) return { x: a, z: -(b - r) + t };
  if (seg(arc)) return corner(a - r, b - r, 0);
  if (seg(sx)) return { x: a - r - t, z: b };
  if (seg(arc)) return corner(-(a - r), b - r, Math.PI / 2);
  return { x: -a, z: b - r - Math.min(t, sz / 2) };
}

export const perimeter = ({ halfX, halfZ, r }: RoundedRect) => 4 * (halfX - r) + 4 * (halfZ - r) + 2 * Math.PI * r;
export const grow = (rr: RoundedRect, d: number): RoundedRect => ({ halfX: rr.halfX + d, halfZ: rr.halfZ + d, r: rr.r + d });

export interface BowlSpec {
  level: Level;
  base: RoundedRect; // inner edge of row 1
  firstSection: number;
  sectionCount: number;
  rows: number;
  rowDepth: number;
  y0: number;
  rise: number;
  spacing: number;
  /** Seats face the nearest point on the segment x ∈ [-aim, aim] of the center line. */
  aim: number;
  include?: (p: Pt) => boolean;
  tier: (p: Pt, row: number) => Tier;
}

/** Angle around the center, 0 facing +z (a sideline), growing toward +x. */
export const thetaOf = (x: number, z: number) => Math.atan2(x, z);

export function buildBowl(spec: BowlSpec, seats: Seat[], sections: SectionInfo[]) {
  type Draft = Omit<Seat, 'index' | 'number' | 'id'> & { sec: number; s: number };
  const drafts: Draft[] = [];
  for (let row = 1; row <= spec.rows; row++) {
    const rr = grow(spec.base, (row - 0.5) * spec.rowDepth);
    const P = perimeter(rr);
    const secLen = P / spec.sectionCount;
    const count = Math.floor(P / spec.spacing);
    for (let i = 0; i < count; i++) {
      const s = (i + 0.5) * (P / count);
      const sec = Math.min(spec.sectionCount - 1, Math.floor(s / secLen));
      const intoSec = s - sec * secLen;
      if (intoSec < 0.45 || secLen - intoSec < 0.45) continue; // aisles between sections
      const p = loopPoint(rr, s);
      if (spec.include && !spec.include(p)) continue;
      const ax = Math.max(-spec.aim, Math.min(spec.aim, p.x));
      const dx = ax - p.x;
      const dz = 0 - p.z;
      drafts.push({
        sec, s, section: String(spec.firstSection + sec), level: spec.level, row,
        x: p.x, y: spec.y0 + (row - 1) * spec.rise, z: p.z,
        theta: thetaOf(p.x, p.z), yaw: Math.atan2(-dx, -dz), tier: spec.tier(p, row),
      });
    }
  }
  drafts.sort((a, b) => a.sec - b.sec || a.row - b.row || a.s - b.s);
  let last = '';
  let n = 0;
  const seen = new Set<string>();
  for (const d of drafts) {
    const key = `${d.section}-${d.row}`;
    n = key === last ? n + 1 : 1;
    last = key;
    if (!seen.has(d.section)) {
      seen.add(d.section);
      sections.push({ name: d.section, level: d.level });
    }
    const { sec: _sec, s: _s, ...rest } = d;
    seats.push({ ...rest, id: `${d.section}-${d.row}-${n}`, index: seats.length, number: n });
  }
}
