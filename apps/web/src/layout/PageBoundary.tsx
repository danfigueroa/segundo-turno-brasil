import { Component, type ReactNode } from 'react';
import styles from '../App.module.css';
import { useI18n } from '../i18n/i18n-context';
import { reloadIfOutdated } from '../lib/new-version';
import { Header } from './Header';
import { LoadingScreen } from './LoadingScreen';

interface Props {
  readonly children: ReactNode;
}

interface State {
  readonly status: 'ok' | 'checking' | 'failed';
}

/**
 * Keeps the screen from going blank when a part of the site fails to load. A tab left open
 * across a release reloads itself in the same place; otherwise a notice offers to reload.
 */
export class PageBoundary extends Component<Props, State> {
  override state: State = { status: 'ok' };

  static getDerivedStateFromError(): State {
    return { status: 'checking' };
  }

  override componentDidCatch() {
    void reloadIfOutdated().then((reloading) => {
      if (!reloading) this.setState({ status: 'failed' });
    });
  }

  override render() {
    if (this.state.status === 'ok') return this.props.children;
    return this.state.status === 'checking' ? <LoadingScreen /> : <FailedScreen />;
  }
}

function FailedScreen() {
  const { m } = useI18n();
  return (
    <>
      <Header />
      <main className={styles.message} role="alert">
        <p>{m.site.partFailed}</p>
        <button type="button" className={styles.retry} onClick={() => window.location.reload()}>
          {m.site.reload}
        </button>
      </main>
    </>
  );
}
