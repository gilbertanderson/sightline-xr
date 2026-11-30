import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { XR, createXRStore } from '@react-three/xr';
import { World } from './scene/World';
import { Panel, BroadcastBar, CheckoutDialog, HoverTip, ShowUIButton } from './ui/Panel';
import { useStore } from './store';
import { VENUE } from './data/venue';

// Controller and hand models are served from this site (see scripts/copy-xr-profiles.mjs), not a CDN.
const baseAssetPath = new URL(`${import.meta.env.BASE_URL}xr-profiles/`, location.href).href;

const xrStore = createXRStore({
  frameRate: 'high',
  offerSession: false,
  baseAssetPath,
  emulate: import.meta.env.DEV ? { type: 'metaQuest3', syntheticEnvironment: false } : false,
});

type Support = 'checking' | 'vr' | 'none' | 'no-webxr';

function useVRSupport(): Support {
  const [s, setS] = useState<Support>('checking');
  useEffect(() => {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr) return setS('no-webxr');
    xr.isSessionSupported('immersive-vr').then((ok) => setS(ok ? 'vr' : 'none')).catch(() => setS('none'));
  }, []);
  return s;
}

const NOTES: Record<Support, string> = {
  checking: 'Checking for a headset…',
  vr: 'Headset ready. In VR, point and pull the trigger to pick seats.',
  none: 'No headset found. For PC VR, open this page in Chrome or Edge with SteamVR, Quest Link or Virtual Desktop running.',
  'no-webxr': 'This browser has no WebXR, so this is the desktop view. For PC VR, use Chrome or Edge.',
};

/** H hides or shows the panels; Escape brings them back. Focus follows the toggle. */
function useHideUI() {
  const hidden = useStore((s) => s.uiHidden);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const st = useStore.getState();
      if (st.checkout !== 'none') return;
      if (e.key === 'h' || e.key === 'H') st.setUiHidden(!st.uiHidden);
      else if (e.key === 'Escape' && st.uiHidden) st.setUiHidden(false);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const first = useRef(true);
  useEffect(() => {
    document.documentElement.classList.toggle('ui-hidden', hidden);
    if (first.current) {
      first.current = false;
      return;
    }
    // The control that was focused just disappeared, so hand focus to its counterpart.
    document.getElementById(hidden ? 'show-ui' : 'hide-ui')?.focus({ preventScroll: true });
  }, [hidden]);
}

export default function App() {
  const support = useVRSupport();
  const quality = useStore((s) => s.quality);
  const [error, setError] = useState<string | null>(null);
  useHideUI();

  useEffect(() => {
    if (!/[?&]test\b/.test(location.search)) return;
    const st = () => useStore.getState();
    (window as unknown as { __sightline: unknown }).__sightline = {
      seats: VENUE.seats.length,
      venue: () => VENUE,
      state: st,
      pick: (id: string) => st().pick(VENUE.seats.findIndex((s) => s.id === id)),
      best: (n: number) => {
        st().setGroupSize(n);
        st().pickBest();
      },
      stepIn: (index?: number) => st().stepIn(index),
      back: () => st().backToMap(),
      setFeed: st().setFeed,
      hideUI: (on = true) => st().setUiHidden(on),
      enterVR: () => xrStore.enterVR(),
    };
  }, []);

  return (
    <>
      <div id="stage">
        <Canvas dpr={quality === 'high' ? [1, 2] : 1} camera={{ fov: 50, near: 0.05, far: 400, position: [0, 24, 46] }} gl={{ antialias: true }}>
          <XR store={xrStore}>
            <World />
          </XR>
        </Canvas>
      </div>
      <header>
        <h1>Bucket<b>Seat</b></h1>
        <p>Step into any seat before you book it. A WebXR prototype for PC VR and the browser.</p>
      </header>
      <div id="xr">
        <button className="primary" disabled={support !== 'vr'} onClick={() => xrStore.enterVR().catch((e: Error) => setError(e.message))}>Enter VR</button>
        <span className="xrnote">{error ? `Could not start VR: ${error}` : NOTES[support]}</span>
      </div>
      <Panel />
      <BroadcastBar />
      <ShowUIButton />
      <CheckoutDialog />
      <HoverTip />
      <footer>Fictional venue and events. No real tickets or payments. <a href="https://github.com/gilbertanderson/sightline-xr">Source on GitHub</a></footer>
    </>
  );
}
