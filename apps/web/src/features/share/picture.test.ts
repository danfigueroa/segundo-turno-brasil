import { describe, expect, it } from 'vitest';
import { fileSlug } from './picture';

describe('fileSlug', () => {
  it('writes places without accents or spaces', () => {
    expect(fileSlug('Governadores 2026 · 2º turno São Paulo')).toBe(
      'governadores-2026-2o-turno-sao-paulo',
    );
    expect(fileSlug("Pau D'Arco")).toBe('pau-d-arco');
  });

  it('keeps other scripts whole', () => {
    expect(fileSlug('ドイツ')).toBe('ドイツ');
  });
});
