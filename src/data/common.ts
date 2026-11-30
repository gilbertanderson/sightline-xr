/**
 * Shared shapes for every venue. Coordinates are meters, +y is up.
 * A seat's yaw turns it so the sitter (facing local -z) looks at the action.
 */
export type VenueId = 'hall' | 'arena' | 'stadium';
export type Level = 'Orchestra' | 'Mezzanine' | 'Balcony' | 'Courtside' | 'Lower bowl' | 'Upper deck';
export type Tier = 'floor' | 'premium' | 'standard' | 'value';
export type Obstacle = 'speaker' | 'overhang' | 'rail' | 'hoop' | 'board';
export type V3 = { x: number; y: number; z: number };
export type Tuple3 = [number, number, number];

export interface Seat {
  id: string;
  index: number;
  section: string;
  level: Level;
  row: number;
  number: number;
  x: number;
  y: number; // seat floor height
  z: number;
  theta: number; // radians around the venue center, 0 = straight out from the action toward +z
  yaw: number; // facing toward the action, radians around +y
  tier: Tier;
}

export interface SectionInfo {
  name: string;
  level: Level;
}

export interface Metrics {
  distance: number;
  angleDeg: number;
  tiltDeg: number;
  blockedStage: number;
  blockedScreen: number;
  kinds: Record<Obstacle, number>;
}

export interface FeedSpec {
  pos: Tuple3;
  look: Tuple3;
  fov: number;
}

export interface VenueDef {
  id: VenueId;
  name: string;
  /** What the action is called in sentences: "the stage", "the court", "the field". */
  actionName: string;
  seats: Seat[];
  sections: SectionInfo[];
  /** Where the eye goes: the performers, center court, midfield. */
  focus: V3;
  actionTargets: V3[];
  screenTargets: V3[];
  raySteps: number;
  solidAt: (p: V3) => Obstacle | null;
  angleOf: (s: Seat) => number;
  rate: (s: Seat, m: Metrics) => { score: number; reason: string };
  tiers: Tier[];
  feeds: Record<'wide' | 'close' | 'crowd', FeedSpec>;
  /** Seat the "Your section" feed uses before anything is picked. */
  defaultFeedSeat: number;
  overview: { pos: Tuple3; target: Tuple3; minDistance: number; maxDistance: number; panelOffset: number; fog: [number, number] };
  /** How the venue sits on the table in the VR lounge. */
  mini: { scale: number; offset: Tuple3 };
}

export const EYE_HEIGHT = 1.15; // seated eye height above the seat floor

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const DEG = Math.PI / 180;

/** Weighted 0 to 100 score; every venue uses the same weights so scores compare. */
export const WEIGHTS = { distance: 0.35, angle: 0.25, tilt: 0.15, obstruction: 0.25 };
export function weighted(d: number, a: number, t: number, o: number) {
  return Math.round(100 * (WEIGHTS.distance * clamp01(d) + WEIGHTS.angle * clamp01(a) + WEIGHTS.tilt * clamp01(t) + WEIGHTS.obstruction * clamp01(o)));
}
