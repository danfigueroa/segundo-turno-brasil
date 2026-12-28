import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { citiesResponse, resultsResponse } from '../../../test/fixtures';
import { finalistsOf } from '../../lib/finalists';
import { loadStateMap } from './state-maps';
import StateMap from './StateMap';

const data = resultsResponse();
const finalists = finalistsOf(data.country);
const map = {
  viewBox: '0 0 10 10',
  cities: { '2927408': 'M0,0L1,1Z', '2903201': 'M2,2L3,3Z', '2900108': 'M4,4L5,5Z' },
};

describe('StateMap', () => {
  it('colors each municipality by its leader and selects it on tap', async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <StateMap
        data={data}
        uf="BA"
        map={map}
        selection={{ kind: 'city', state: 'BA', ibge: '2927408' }}
        cities={citiesResponse().cities}
        finalists={finalists}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByRole('img', { name: 'Mapa dos municípios de Bahia' })).toBeInTheDocument();
    const paths = [...container.querySelectorAll('path[data-place]')];
    // Shapes keep their order; the selected one is drawn again last, on top of its neighbors.
    expect(
      paths.map((p) => [
        p.getAttribute('data-place'),
        p.getAttribute('data-hue'),
        p.hasAttribute('data-selected'),
      ]),
    ).toEqual([
      ['2900108', 'none', false],
      ['2903201', 'blue', false],
      ['2927408', 'red', false],
      ['2927408', 'red', true],
    ]);

    await userEvent.click(paths[1] as Element);
    expect(onSelect).toHaveBeenCalledWith({ kind: 'city', state: 'BA', ibge: '2903201' });
    // A shape with no results (2900108) is not selectable.
    await userEvent.click(paths[0] as Element);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('shows the result of the city under the mouse, but not on touch', () => {
    const { container } = render(
      <StateMap
        data={data}
        uf="BA"
        map={map}
        selection={{ kind: 'state', code: 'BA' }}
        cities={citiesResponse().cities}
        finalists={finalists}
        onSelect={vi.fn()}
      />,
    );
    const salvador = container.querySelector('[data-place="2927408"]') as Element;
    fireEvent.pointerMove(salvador, { pointerType: 'touch' });
    expect(screen.queryByText('Salvador', { selector: 'div' })).not.toBeInTheDocument();

    fireEvent.pointerMove(salvador, { pointerType: 'mouse' });
    const card = screen.getByText('Salvador', { selector: 'div' }).parentElement;
    expect(card).toHaveTextContent('Lula');
    expect(card).toHaveTextContent('%');
    expect(card).toHaveTextContent('votos');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Salvador', { selector: 'div' })).not.toBeInTheDocument();
  });

  it('names the selected city on the map', () => {
    const { container } = render(
      <StateMap
        data={data}
        uf="BA"
        map={map}
        selection={{ kind: 'city', state: 'BA', ibge: '2927408' }}
        cities={citiesResponse().cities}
        finalists={finalists}
        onSelect={vi.fn()}
      />,
    );
    expect(container.querySelector('text')).toHaveTextContent('Salvador');
  });

  it('jumps to a city, or back to the whole state, from the city select', async () => {
    const onSelect = vi.fn();
    render(
      <StateMap
        data={data}
        uf="BA"
        map={map}
        selection={{ kind: 'city', state: 'BA', ibge: '2927408' }}
        cities={citiesResponse().cities}
        finalists={finalists}
        onSelect={onSelect}
      />,
    );
    const select = screen.getByLabelText('Ou escolha uma cidade');
    expect(select).toHaveValue('2927408');
    await userEvent.selectOptions(select, '2903201');
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'city', state: 'BA', ibge: '2903201' });
    await userEvent.selectOptions(select, '');
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'state', code: 'BA' });
  });

  it('disables the city select while the municipalities load', () => {
    render(
      <StateMap
        data={data}
        uf="BA"
        map={map}
        selection={{ kind: 'state', code: 'BA' }}
        cities={undefined}
        finalists={finalists}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Ou escolha uma cidade')).toBeDisabled();
    expect(screen.queryByText('Salvador')).not.toBeInTheDocument();
  });

  it('ships a municipal map for every state, keyed by IBGE code', async () => {
    const { cities } = await loadStateMap('BA');
    expect(Object.keys(cities)).toHaveLength(417);
    expect(cities['2927408']).toMatch(/^m/);
  });
});
