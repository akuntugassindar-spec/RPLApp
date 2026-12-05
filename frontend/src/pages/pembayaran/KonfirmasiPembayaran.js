import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../utils/api';

/**
 * Halaman ringkasan pembayaran demo atau transaksi Midtrans yang terverifikasi.
 * Menampilkan referensi demo, informasi pelanggan, jenis layanan, dan tombol cetak.
 */
const KonfirmasiPembayaran = () => {
  const { id } = useParams();
  const [layanan, setLayanan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paymentMode, setPaymentMode] = useState('unavailable');

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/layanan/${id}`);
      setLayanan(res.data?.data || res.data);
      const configRes = await api.get('/payments/config');
      const mode = configRes.data?.data?.mode;
      if (!['demo', 'midtrans-sandbox', 'midtrans-production'].includes(mode)) {
        throw new Error('Mode pembayaran tidak valid.');
      }
      setPaymentMode(mode);
    } catch (err) {
      setError('Gagal memuat bukti pembayaran.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (!paymentMode.startsWith('midtrans-') || layanan?.status_pembayaran !== 'menunggu_pembayaran') {
      return undefined;
    }

    let attempts = 0;
    const statusInterval = setInterval(async () => {
      attempts += 1;
      if (attempts > 60) {
        clearInterval(statusInterval);
        return;
      }

      try {
        const res = await api.get(`/layanan/${id}`);
        const updatedLayanan = res.data?.data || res.data;
        setLayanan(updatedLayanan);
      } catch (pollError) {
        console.error('Gagal memperbarui status pembayaran Midtrans:', pollError);
      }
    }, 5000);

    return () => clearInterval(statusInterval);
  }, [id, paymentMode, layanan?.status_pembayaran]);

  const handleCetak = () => {
    window.print();
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
        Memuat bukti pembayaran...
      </div>
    );
  }

  if (error || !layanan) {
    return (
      <div style={{ maxWidth: '600px', margin: '2rem auto' }}>
        <div className="alert alert-danger">{error || 'Data tidak ditemukan.'}</div>
        <Link to="/dashboard" className="btn btn-outline">Kembali ke Dashboard</Link>
      </div>
    );
  }

  const totalBiaya = Number(layanan.total_biaya || 150000);
  const isLunas = layanan.status_pembayaran === 'lunas';
  const trxId = layanan.id_transaksi_pembayaran || `DEMO-${id}`;

  return (
    <div style={{ maxWidth: '650px', margin: '0 auto', paddingBottom: '3rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <Link to={`/layanan/${id}`} className="btn btn-outline btn-sm">
          Kembali ke Detail Pesanan
        </Link>
        <button onClick={handleCetak} className="btn btn-primary btn-sm">
          Cetak Invoice
        </button>
      </div>

      <div className="card" style={{ padding: '2rem', border: '2px solid #e2e8f0', background: '#fff' }}>
        {/* Header Struk */}
        <div style={{ textAlign: 'center', borderBottom: '2px dashed #cbd5e1', paddingBottom: '1.5rem', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0284c7', margin: 0 }}>
            OPTIKEXPRESS
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '0.25rem 0' }}>
            Layanan Antar-Jemput Perbaikan Kacamata & Penggantian Lensa
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
            Jl. Pemuda No. 48, Surabaya &bull; Telp: (031) 5678-9012
          </p>

          <div style={{ display: 'inline-block', backgroundColor: isLunas ? '#dcfce7' : '#fef3c7', color: isLunas ? '#15803d' : '#b45309', padding: '0.35rem 1rem', borderRadius: '999px', fontWeight: 800, fontSize: '0.9rem', marginTop: '0.75rem' }}>
            {isLunas
              ? paymentMode === 'midtrans-production'
                ? 'STATUS: LUNAS (MIDTRANS)'
                : paymentMode === 'midtrans-sandbox'
                  ? 'STATUS: LUNAS (SANDBOX, BUKAN PRODUKSI)'
                  : paymentMode === 'demo' ? 'STATUS: LUNAS (DEMO - TIDAK TERVERIFIKASI)' : 'STATUS: LUNAS (MODE TIDAK DIKETAHUI)'
              : paymentMode === 'midtrans-production'
                ? 'STATUS: MENUNGGU PEMBAYARAN'
                : paymentMode === 'midtrans-sandbox'
                  ? 'STATUS: BELUM LUNAS (SANDBOX)'
                  : paymentMode === 'demo' ? 'STATUS: BELUM LUNAS (DEMO)' : 'STATUS: STATUS TIDAK DAPAT DIVERIFIKASI'}
          </div>
        </div>

        {/* Informasi Transaksi */}
        <table style={{ width: '100%', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          <tbody>
            <tr>
              <td style={{ color: 'var(--text-muted)', padding: '0.35rem 0' }}>No. Pesanan:</td>
              <td style={{ fontWeight: 700, textAlign: 'right' }}>#{layanan.nomor_pesanan || layanan.id}</td>
            </tr>
            <tr>
              <td style={{ color: 'var(--text-muted)', padding: '0.35rem 0' }}>ID Transaksi:</td>
              <td style={{ fontFamily: 'monospace', textAlign: 'right' }}>{trxId}</td>
            </tr>
            <tr>
              <td style={{ color: 'var(--text-muted)', padding: '0.35rem 0' }}>Waktu Pembayaran:</td>
              <td style={{ textAlign: 'right' }}>{layanan.waktu_pembayaran || 'Tidak tersedia'}</td>
            </tr>
            <tr>
              <td style={{ color: 'var(--text-muted)', padding: '0.35rem 0' }}>Nama Pelanggan:</td>
              <td style={{ fontWeight: 600, textAlign: 'right' }}>{layanan.nama_pelanggan || layanan.pelanggan?.nama || '-'}</td>
            </tr>
            <tr>
              <td style={{ color: 'var(--text-muted)', padding: '0.35rem 0' }}>
                {paymentMode.startsWith('midtrans-') ? 'Metode Pembayaran:' : paymentMode === 'demo' ? 'Metode Simulasi:' : 'Mode Pembayaran:'}
              </td>
              <td style={{ fontWeight: 700, textAlign: 'right', textTransform: 'uppercase' }}>{layanan.metode_pembayaran || 'Belum dipilih'}</td>
            </tr>
          </tbody>
        </table>

        {/* Rincian Servis */}
        <div style={{ borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0', padding: '1rem 0', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <span style={{ fontWeight: 700 }}>
              {layanan.jenis_layanan ? layanan.jenis_layanan.replace('_', ' ').toUpperCase() : 'SERVIS KACAMATA'}
            </span>
            <span style={{ fontWeight: 700 }}>Rp {totalBiaya.toLocaleString('id-ID')}</span>
          </div>
          <small style={{ color: 'var(--text-muted)', display: 'block' }}>
            Model: {layanan.jenis_kacamata || '-'} &bull; Keluhan: {layanan.keluhan || '-'}
          </small>
        </div>

        {/* Total Akhir */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <span style={{ fontSize: '1.1rem', fontWeight: 800 }}>TOTAL AKHIR</span>
          <span style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f766e' }}>
            Rp {totalBiaya.toLocaleString('id-ID')}
          </span>
        </div>

        {/* Footer Invoice */}
        <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', borderTop: '1px dashed #cbd5e1', paddingTop: '1rem' }}>
          <p style={{ margin: 0 }}>
            {paymentMode === 'midtrans-sandbox'
              ? 'Ini adalah bukti transaksi sandbox untuk pengujian, bukan bukti pembayaran produksi.'
              : paymentMode === 'midtrans-production'
                ? 'Pembayaran dikonfirmasi oleh Midtrans.'
                : paymentMode === 'demo'
                  ? 'Ini adalah invoice demo, bukan bukti pembayaran riil.'
                  : 'Mode pembayaran belum dapat diverifikasi; status ini bukan konfirmasi pembayaran.'}
          </p>
          <p style={{ margin: '0.25rem 0 0 0' }}>Terima kasih atas kepercayaan Anda kepada OptikExpress.</p>
        </div>
      </div>
    </div>
  );
};

export default KonfirmasiPembayaran;
