import { lazy, Suspense, useSyncExternalStore } from 'react';
import { App } from './App';
import { LoadingScreen } from './layout/LoadingScreen';
import { parseElectionHash } from './lib/election-view';
import { getHash, subscribe } from './lib/use-view';

// The other offices are a chunk of their own: the presidential page never downloads it.
const ElectionsPage = lazy(() => import('./features/elections/ElectionsPage'));

/** Picks the page by the address: another office, or the presidential election. */
export function Site() {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  const view = parseElectionHash(hash);
  if (!view) return <App />;
  return (
    <Suspense fallback={<LoadingScreen />}>
      <ElectionsPage view={view} />
    </Suspense>
  );
}
