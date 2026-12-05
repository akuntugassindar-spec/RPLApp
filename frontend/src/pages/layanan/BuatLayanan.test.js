import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import api from '../../utils/api';
import BuatLayanan from './BuatLayanan';

jest.mock('../../utils/api', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('BuatLayanan', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    api.post.mockReset();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('menampilkan pesan dan detail server saat pengajuan gagal serta mengaktifkan tombol kembali', async () => {
    api.post.mockRejectedValue({
      response: {
        status: 500,
        data: {
          message: 'Terjadi kesalahan saat membuat pengajuan layanan.',
          error: "Table 'db_kacamata.riwayat_status_layanan' doesn't exist",
        },
      },
    });

    await act(async () => {
      root.render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <BuatLayanan />
        </MemoryRouter>
      );
    });

    const form = container.querySelector('form');
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await act(async () => {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
    } finally {
      errorSpy.mockRestore();
    }

    expect(api.post).toHaveBeenCalledWith('/layanan', expect.objectContaining({
      jenis_layanan: 'perbaikan',
    }));
    expect(container.textContent).toContain('Terjadi kesalahan saat membuat pengajuan layanan.');
    expect(container.textContent).toContain('Detail teknis untuk membantu perbaikan');
    expect(container.querySelector('details code').textContent).toContain('riwayat_status_layanan');
    expect(container.querySelector('button[type="submit"]').disabled).toBe(false);
  });
});
