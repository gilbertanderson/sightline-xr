import { VENUE } from '../data/venue';
import { useStore } from '../store';
import { Arena } from './Arena';
import { Hall, type SceneProps } from './Hall';
import { Stadium } from './Stadium';

/** The building for the current event. The store swaps VENUE before this re-renders. */
export function VenueScene(props: SceneProps) {
  useStore((s) => s.eventId);
  const id = VENUE.id;
  if (id === 'arena') return <Arena key="arena" {...props} />;
  if (id === 'stadium') return <Stadium key="stadium" {...props} />;
  return <Hall key="hall" {...props} />;
}
