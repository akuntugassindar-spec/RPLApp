import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../../utils/api';
import PembayaranPage from './PembayaranPage';

jest.mock('../../utils/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('PembayaranPage', () => {
  let container;
  let root;
  let configuredPaymentMode;
  let paymentConfigAvailable;

  beforeEach(() => {
    configuredPaymentMode = 'demo';
    paymentConfigAvailable = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    api.get.mockImplementation((path) => {
      if (path === '/payments/config') {
        return paymentConfigAvailable
          ? Promise.resolve({ data: { data: { mode: configuredPaymentMode } } })
          : Promise.reject(new Error('Payment config unavailable'));
      }
      return Promise.resolve({
        data: {
          data: {
            id: 90002,
            nomor_pesanan: 1,
            total_biaya: 150000,
            status_pembayaran: 'belum_bayar',
            nama_pelanggan: 'Pelanggan Demo',
          },
        },
      });
    });
    api.post.mockResolvedValue({
      data: {
        data: {
          transaction_id: 'DEMO-ORDER-1',
          payment_detail: { demo_reference: 'QR-DEMO-ORDER-1' },
        },
      },
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    jest.clearAllMocks();
  });

  it('menampilkan kartu Demo QRIS dan gambar non-pembayaran tanpa label simulasi', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/pembayaran/90002']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/pembayaran/:id" element={<PembayaranPage />} />
          </Routes>
        </MemoryRouter>
      );
    });

    expect(container.textContent).toContain('DEMO QRIS - BUKAN QRIS PEMBAYARAN');
    expect(container.textContent).toContain('Gambar ini hanya untuk alur demo');
    expect(container.textContent).not.toMatch(/simulasi/i);
    expect(container.querySelector('img[alt*="Demo QRIS"]').getAttribute('src')).toBe('/images/qris-demo.svg');
    expect(api.get).toHaveBeenCalledWith('/layanan/90002');
  });

  it('menampilkan alur QRIS dinamis Midtrans produksi tanpa konfirmasi manual', async () => {
    configuredPaymentMode = 'midtrans-production';

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/pembayaran/90002']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/pembayaran/:id" element={<PembayaranPage />} />
          </Routes>
        </MemoryRouter>
      );
    });

    expect(container.textContent).toContain('Midtrans akan membuat QRIS dinamis');
    expect(container.textContent).toContain('Buat QRIS & Bayar');
    expect(container.textContent).not.toContain('Demo: Catat Pembayaran LUNAS');
  });

  it('tidak menampilkan alur demo jika konfigurasi pembayaran gagal dimuat', async () => {
    paymentConfigAvailable = false;

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/pembayaran/90002']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/pembayaran/:id" element={<PembayaranPage />} />
          </Routes>
        </MemoryRouter>
      );
    });

    expect(container.textContent).toContain('Mode pembayaran tidak tersedia');
    expect(container.textContent).not.toContain('Demo: Catat Pembayaran LUNAS');
  });
});
