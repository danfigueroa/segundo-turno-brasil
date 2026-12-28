import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as Picture from './picture';
import type * as ShareFile from './share-file';
import ShareDialog from './ShareDialog';
import { testPicture } from './test-picture';

vi.mock('./picture', async (importOriginal) => ({
  ...(await importOriginal<typeof Picture>()),
  renderPicture: () => document.createElement('canvas'),
}));

vi.mock('./share-file', async (importOriginal) => ({
  ...(await importOriginal<typeof ShareFile>()),
  canvasToFile: async () => new File(['png'], 'x.png', { type: 'image/png' }),
  canShareFile: () => true,
  shareFile: async () => {
    throw new DOMException('denied', 'NotAllowedError');
  },
}));

vi.mock('./encode-share-video', () => ({
  canMakeVideo: () => false,
  makeShareVideo: vi.fn(),
}));

const picture = testPicture();

beforeAll(() => {
  URL.createObjectURL ??= () => 'blob:share';
  URL.revokeObjectURL ??= () => undefined;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});

describe('ShareDialog', () => {
  it('points to the download when the share sheet fails', async () => {
    render(<ShareDialog picture={picture} onClose={() => undefined} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Compartilhar' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Não foi possível abrir o compartilhamento. Use Baixar.',
    );
  });
});
