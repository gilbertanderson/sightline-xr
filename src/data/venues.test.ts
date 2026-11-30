import { describe, expect, it } from 'vitest';
import { VENUES } from './venue';
import { sightline } from './sightline';
import { FIELD } from './stadium';
import type { Seat, VenueDef } from './common';

const avg = (v: VenueDef, seats: Seat[]) => seats.reduce((a, s) => a + sightline(s, v).score, 0) / seats.length;

describe.each(['arena', 'stadium'] as const)('%s', (id) => {
  const v = VENUES[id];
  it('has unique seat ids and every section has seats', () => {
    expect(new Set(v.seats.map((s) => s.id)).size).toBe(v.seats.length);
    for (const sec of v.sections) expect(v.seats.some((s) => s.section === sec.name)).toBe(true);
  });
  it('scores every seat between 0 and 100 with a reason', () => {
    for (const s of v.seats) {
      const r = sightline(s, v);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
      expect(r.reason.length).toBeGreaterThan(5);
    }
  });
  it('points every seat roughly at the field of play', () => {
    for (const s of v.seats) {
      const reach = id === 'arena' ? 10 : 40; // about where each bowl aims along the long axis
      const fx = Math.max(-reach, Math.min(reach, s.x)) - s.x;
      const fz = -s.z;
      const face = { x: -Math.sin(s.yaw), z: -Math.cos(s.yaw) }; // yaw 0 faces -z, like a camera
      const len = Math.hypot(fx, fz) || 1;
      expect((face.x * fx + face.z * fz) / len).toBeGreaterThan(0.3);
    }
  });
});

describe('arena', () => {
  const v = VENUES.arena;
  it('has courtside floor seats', () => {
    const floor = v.seats.filter((s) => s.tier === 'floor');
    expect(floor.length).toBeGreaterThan(20);
    expect(floor.every((s) => s.level === 'Courtside')).toBe(true);
  });
  it('rates midcourt courtside above the upper corners', () => {
    const courtside = v.seats.filter((s) => s.tier === 'floor' && Math.abs(s.x) < 4);
    const upperCorner = v.seats.filter((s) => s.level === 'Upper deck' && Math.abs(s.x) > 25 && Math.abs(s.z) > 18);
    expect(courtside.length).toBeGreaterThan(0);
    expect(upperCorner.length).toBeGreaterThan(0);
    expect(avg(v, courtside)).toBeGreaterThan(avg(v, upperCorner) + 15);
  });
});

describe('stadium', () => {
  const v = VENUES.stadium;
  it('rates the 50-yard line lower bowl above the end zone upper', () => {
    const fifty = v.seats.filter((s) => s.level === 'Lower bowl' && Math.abs(s.x) < 6 && s.row >= 6 && s.row <= 12);
    const endUpper = v.seats.filter((s) => s.level === 'Upper deck').sort((a, b) => Math.abs(b.x) - Math.abs(a.x)).slice(0, 80);
    const endLower = v.seats.filter((s) => s.level === 'Lower bowl' && Math.abs(s.x) > FIELD.halfL);
    expect(avg(v, fifty)).toBeGreaterThan(avg(v, endUpper));
    expect(avg(v, fifty)).toBeGreaterThan(avg(v, endLower) + 10);
  });
  it('keeps the upper deck along the sidelines', () => {
    expect(v.seats.filter((s) => s.level === 'Upper deck').every((s) => Math.abs(s.x) <= 60)).toBe(true);
  });
});
