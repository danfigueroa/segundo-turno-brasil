import { readFileSync } from 'node:fs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Site } from '../../Site';

beforeEach(() => {
  vi.stubGlobal('fetch', (url: string) =>
    Promise.resolve(new Response(readFileSync(`public${url}`, 'utf8'))),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = '';
});

async function open(hash: string, title: string) {
  window.location.hash = hash;
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <Site />
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: title });
  const card = () => screen.getByRole('region', { name: title });
  await waitFor(() => expect(within(card()).getByText('Abstenção')).toBeInTheDocument());
  return { container, card };
}

describe('ElectionsPage', () => {
  it('shows governors by party, by state and under the mouse', async () => {
    const { container, card } = await open('#/2026/governador', 'Brasil');
    expect(card()).toHaveTextContent('PL6 eleitos');
    const row = screen.getByRole('link', { name: /^São Paulo.*Tarcísio/ });
    expect(row).toHaveTextContent('62,65% 14.491.874 votos');
    expect(row).toHaveAttribute('href', '#/2026/governador/sp');

    const bahia = container.querySelector('[data-place="BA"]') as Element;
    fireEvent.pointerMove(bahia, { pointerType: 'mouse' });
    // Next to the pointer, besides the state's row in the list.
    expect(screen.getAllByText(/4\.626\.509 votos/, { selector: 'span' }).length).toBe(2);
  });

  it('opens a state on the runoff and goes back to the first round', async () => {
    const { card } = await open('#/2026/governador/am', 'Amazonas');
    expect(card()).toHaveTextContent('Venceu');
    await userEvent.click(within(card()).getByRole('button', { name: '1º turno' }));
    expect(card()).not.toHaveTextContent('Venceu');
    expect(within(card()).getAllByText('Foi ao 2º turno')).toHaveLength(2);
  });

  it('names the deputies a state elected', async () => {
    const { card } = await open('#/2026/deputado-federal/ac', 'Acre');
    expect(card()).toHaveTextContent('Socorro Neri');
  });

  it('sums up a council by party in the list, and names it on its page', async () => {
    const { card } = await open('#/2024/vereador/ac/1200013', 'Acrelândia');
    expect(within(card()).getByText('Quem foi eleito')).toBeInTheDocument();
    expect(card()).toHaveTextContent('Dr Vitor Martineli');
    await userEvent.type(screen.getByRole('searchbox'), 'acrel');
    const row = await screen.findByRole('link', { name: /^Acrelândia/ });
    expect(row).toHaveTextContent('REPUBLICANOS 3 eleitos');
    expect(row).not.toHaveTextContent('Dr Vitor');
  });

  it('crowns nobody when the most voted was annulled', async () => {
    const { card } = await open('#/2024/prefeito/sp/3506805', 'Bocaina');
    expect(card()).toHaveTextContent('não apontam ninguém eleito');
    expect(card()).toHaveTextContent('Votos anulados');
    expect(card()).not.toHaveTextContent('Venceu');
  });

  it('fills the states of two parties with a color the browser can find', async () => {
    const { container } = await open('#/2026/senador', 'Brasil');
    const ids = [...container.querySelectorAll('linearGradient')].map((g) => g.id);
    expect(ids.length).toBeGreaterThan(5);
    for (const id of ids) expect(id).toMatch(/^[\w-]+$/);
  });

  it('offers to share the place on screen', async () => {
    const { card } = await open('#/2026/governador/am', 'Amazonas');
    expect(within(card()).getByRole('button', { name: 'Compartilhar Amazonas' })).toBeEnabled();
  });

  it('isolates one party on the map', async () => {
    const { container } = await open('#/2026/governador', 'Brasil');
    const legend = screen.getByRole('group', { name: /Escolha um partido/ });
    await userEvent.click(within(legend).getByRole('button', { name: /^PT/ }));
    expect(container.querySelectorAll('[data-place]:not([data-dimmed])')).toHaveLength(4);
  });
});
