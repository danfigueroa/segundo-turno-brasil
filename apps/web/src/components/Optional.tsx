import { Component, type ReactNode } from 'react';

/** Renders nothing if its content fails: for extras the page works without. */
export class Optional extends Component<{ readonly children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
