import { EYE_HEIGHT, type Metrics, type Obstacle, type Seat, type V3, type VenueDef } from './common';
import { VENUE } from './venue';

export { WEIGHTS } from './common';
export { RAIL_HEIGHT } from './venue';
export type { Obstacle } from './common';

export interface Sightline {
  score: number; // 0 to 100
  distance: number; // meters from eye to the action
  angleDeg: number; // how far off center, degrees
  tiltDeg: number; // + means looking up
  blockedStage: number; // share of action sample rays blocked, 0 to 1
  blockedScreen: number; // share of screen sample rays blocked, 0 to 1
  reason: string;
}

export function eyeOf(s: Seat): V3 {
  return { x: s.x, y: s.y + EYE_HEIGHT, z: s.z };
}

function blocked(v: VenueDef, eye: V3, targets: V3[]) {
  const kinds: Record<Obstacle, number> = { speaker: 0, overhang: 0, rail: 0, hoop: 0, board: 0 };
  let n = 0;
  for (const t of targets) {
    const steps = v.raySteps;
    for (let i = 2; i < steps; i++) {
      const k = i / steps;
      const hit = v.solidAt({ x: eye.x + (t.x - eye.x) * k, y: eye.y + (t.y - eye.y) * k, z: eye.z + (t.z - eye.z) * k });
      if (hit) {
        n++;
        kinds[hit]++;
        break;
      }
    }
  }
  return { share: n / targets.length, kinds };
}

/** Score a seat 0 to 100 from distance, angle, neck tilt and what blocks the view, with a one-line reason. */
export function sightline(s: Seat, v: VenueDef = VENUE): Sightline {
  const eye = eyeOf(s);
  const f = v.focus;
  const horiz = Math.hypot(f.x - eye.x, f.z - eye.z);
  const distance = Math.hypot(horiz, f.y - eye.y);
  const angleDeg = v.angleOf(s);
  const tiltDeg = (Math.atan2(f.y - eye.y, horiz) * 180) / Math.PI;
  const st = blocked(v, eye, v.actionTargets);
  const sc = blocked(v, eye, v.screenTargets);
  const kinds = { ...st.kinds };
  const m: Metrics = { distance, angleDeg, tiltDeg, blockedStage: st.share, blockedScreen: sc.share, kinds };
  const { score, reason } = v.rate(s, m);
  return { score: Math.max(0, Math.min(100, score)), distance, angleDeg, tiltDeg, blockedStage: st.share, blockedScreen: sc.share, reason };
}
