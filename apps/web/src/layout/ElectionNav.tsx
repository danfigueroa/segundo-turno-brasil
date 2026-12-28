import { OFFICE_INFO, OFFICES, type Office } from '@stb/domain';
import { useI18n } from '../i18n/i18n-context';
import { electionHash, presidentHash, type ElectionPlace } from '../lib/election-view';
import styles from './ElectionNav.module.css';

type Page = Office | 'presidente';

interface Props extends ElectionPlace {
  readonly office: Page;
}

const PAGES: readonly Page[] = ['presidente', ...OFFICES];
const yearOf = (page: Page) => (page === 'presidente' ? 2026 : OFFICE_INFO[page].year);
const YEARS = [2026, 2024] as const;

/**
 * Goes from one office to another, staying in the same state or city: links by year on wide
 * screens and the phone's own picker on small ones, where seven offices do not fit.
 */
export function ElectionNav({ office, uf, ibge }: Props) {
  const { m } = useI18n();
  const hashOf = (page: Page) =>
    page === 'presidente' ? presidentHash({ uf, ibge }) : electionHash({ office: page, uf, ibge });
  const groups = YEARS.map((year) => ({ year, pages: PAGES.filter((p) => yearOf(p) === year) }));

  return (
    <nav className={styles.nav} aria-label={m.elections.nav}>
      <div className={styles.links}>
        {groups.map(({ year, pages }) => (
          <div key={year} className={styles.group}>
            <span className={styles.year}>{year}</span>
            {pages.map((page) => (
              <a
                key={page}
                href={hashOf(page)}
                className={styles.link}
                aria-current={page === office ? 'page' : undefined}
              >
                {m.elections.offices[page]}
              </a>
            ))}
          </div>
        ))}
      </div>
      <label className={styles.picker}>
        <span className={styles.pickerLabel}>{m.elections.nav}</span>
        <select
          className={styles.select}
          value={office}
          onChange={(event) => {
            const page = PAGES.find((p) => p === event.target.value);
            if (page) window.location.hash = hashOf(page);
          }}
        >
          {groups.map(({ year, pages }) => (
            <optgroup key={year} label={String(year)}>
              {pages.map((page) => (
                <option key={page} value={page}>
                  {m.elections.offices[page]} · {year}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
    </nav>
  );
}
