import { describe, expect, it, beforeEach } from 'vitest';
import { useStore } from './store';

describe('hide UI', () => {
  beforeEach(() => useStore.setState({ uiHidden: false, checkout: 'none', hold: null, picked: [] }));

  it('hides and shows the panels', () => {
    useStore.getState().setUiHidden(true);
    expect(useStore.getState().uiHidden).toBe(true);
    useStore.getState().setUiHidden(false);
    expect(useStore.getState().uiHidden).toBe(false);
  });

  it('keeps the panels up during checkout', () => {
    useStore.setState({ checkout: 'review' });
    useStore.getState().setUiHidden(true);
    expect(useStore.getState().uiHidden).toBe(false);
  });

  it('leaves picks and holds alone', () => {
    useStore.setState({ picked: [5, 6], hold: { seats: [5, 6], expiresAt: Date.now() + 60_000 } });
    useStore.getState().setUiHidden(true);
    expect(useStore.getState().picked).toEqual([5, 6]);
    expect(useStore.getState().hold?.seats).toEqual([5, 6]);
  });
});
