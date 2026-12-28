import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Optional } from '../components/Optional';
import { I18nProvider } from '../i18n/context';
import { DEFAULT_I18N } from '../i18n/i18n';
import { reloadIfOutdated } from '../lib/new-version';
import { PageBoundary } from './PageBoundary';

vi.mock('../lib/new-version', () => ({ reloadIfOutdated: vi.fn() }));

function Broken(): never {
  throw new TypeError('Failed to fetch dynamically imported module');
}

const show = () =>
  render(
    <I18nProvider initial={DEFAULT_I18N}>
      <PageBoundary>
        <Broken />
      </PageBoundary>
    </I18nProvider>,
  );

describe('PageBoundary', () => {
  // React reports every caught error to the console.
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('offers to reload when a part of the site fails', async () => {
    vi.mocked(reloadIfOutdated).mockResolvedValue(false);
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível abrir');
    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeInTheDocument();
  });

  it('shows the loading screen while a newer version reloads', async () => {
    vi.mocked(reloadIfOutdated).mockResolvedValue(true);
    show();
    await Promise.resolve();
    expect(screen.getByText('Carregando resultados…')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('drops an optional extra without touching the page', () => {
    render(
      <>
        <p>Placar</p>
        <Optional>
          <Broken />
        </Optional>
      </>,
    );
    expect(screen.getByText('Placar')).toBeInTheDocument();
  });
});
