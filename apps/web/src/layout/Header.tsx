import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n-context';
import { LanguagePicker } from '../features/language/LanguagePicker';
import styles from './Layout.module.css';

interface Props {
  /** Status pill and, on wide screens, the round tabs; the language picker comes last. */
  readonly children?: ReactNode;
  /** What is on screen, when it is not the presidential election. */
  readonly subtitle?: string | undefined;
}

/** Brand mark: the flag's yellow rhombus and white globe on a green tile. */
export function Logo({ className }: { readonly className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="9" fill="#00843d" />
      <polygon points="17,5 30,17 17,29 4,17" fill="#ffd60a" />
      <circle cx="17" cy="17" r="6" fill="#ffffff" />
    </svg>
  );
}

export function Header({ children, subtitle }: Props) {
  const { m } = useI18n();
  return (
    <header className={styles.header}>
      <div className="flag-stripe" />
      <div className={styles.headerInner}>
        <div className={styles.brand}>
          <Logo className={styles.logo} />
          <div>
            <div className={styles.title}>{m.site.name}</div>
            <div className={styles.subtitle}>
              {subtitle ?? m.site.subtitle}
              {!subtitle && <span className={styles.subtitleWide}>{m.site.subtitleWide}</span>}
            </div>
          </div>
        </div>
        <div className={styles.headerActions}>
          {children}
          <LanguagePicker />
        </div>
      </div>
    </header>
  );
}
