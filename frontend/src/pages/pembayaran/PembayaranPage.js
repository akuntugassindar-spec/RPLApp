import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import SuccessOverlay from '../../components/SuccessOverlay';

/**
 * Halaman pembayaran demo atau checkout QRIS Midtrans, sesuai konfigurasi server.
 */
const PembayaranPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [layanan, setLayanan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copied, setCopied] = useState('');
  const [paymentMode, setPaymentMode] = useState('unavailable');

  // Pilihan metode pembayaran
  const [metode, setMetode] = useState('qris');
  const [vaBank, setVaBank] = useState('bca_va');
  const [transactionId, setTransactionId] = useState('');
  const [paymentDetail, setPaymentDetail] = useState(null);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/layanan/${id}`);
      const data = res.data?.data || res.data;
      setLayanan(data);
      const configRes = await api.get('/payments/config');
      const mode = configRes.data?.data?.mode;
      if (!['demo', 'midtrans-sandbox', 'midtrans-production'].includes(mode)) {
        throw new Error('Server mengembalikan mode pembayaran yang tidak valid.');
      }
      setPaymentMode(mode);

      if (data) {
        setTransactionId(data.id_transaksi_pembayaran || '');

        let initialMetode = 'qris';
        if (data.metode_pembayaran) {
          if (data.metode_pembayaran.includes('va')) {
            initialMetode = 'va';
            setVaBank(data.metode_pembayaran);
          } else {
            initialMetode = data.metode_pembayaran;
          }
        }
        setMetode(initialMetode);

        if (mode === 'demo' && data.status_pembayaran !== 'lunas') {
          const payRes = await api.post(`/layanan/${id}/pembayaran`, {
            metode_pembayaran: initialMetode === 'va' ? (data.metode_pembayaran || 'bca_va') : initialMetode
          });
          const payData = payRes.data?.data;
          if (payData) {
            setTransactionId(payData.transaction_id || '');
            setPaymentDetail(payData.payment_detail || null);
          }
        } else {
          setPaymentDetail(null);
        }
      }
    } catch (err) {
      setPaymentMode('unavailable');
      setError(err.response?.data?.message || err.message || 'Gagal memuat konfigurasi pembayaran atau tagihan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handlePilihMetode = async (targetMetode, selectedBank = vaBank) => {
    setMetode(targetMetode);
    const metodeApi = targetMetode === 'va' ? selectedBank : targetMetode;
    setError('');
    setProcessing(true);
    try {
      const res = await api.post(`/layanan/${id}/pembayaran`, {
        metode_pembayaran: metodeApi
      });
      const data = res.data?.data;
      if (data) {
        setTransactionId(data.transaction_id || '');
        setPaymentDetail(data.payment_detail || null);
        setLayanan((prev) => ({
          ...prev,
          id_transaksi_pembayaran: data.transaction_id,
          metode_pembayaran: data.metode_pembayaran,
          status_pembayaran: data.status_pembayaran
        }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menyiapkan pembayaran demo.');
    } finally {
      setProcessing(false);
    }
  };

  const handleKonfirmasiLunas = async () => {
    setProcessing(true);
    setError('');
    setSuccess('');
    try {
      await api.post(`/layanan/${id}/pembayaran/konfirmasi`);
      setSuccess('Pembayaran demo berhasil dicatat LUNAS; tidak ada transaksi uang riil.');
      setLayanan((prev) => ({ ...prev, status_pembayaran: 'lunas' }));
      setTimeout(() => {
        navigate(`/pembayaran/${id}/konfirmasi`);
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memproses konfirmasi pelunasan.');
    } finally {
      setProcessing(false);
    }
  };

  const handleStartMidtransCheckout = async () => {
    setProcessing(true);
    setError('');
    try {
      const res = await api.post(`/layanan/${id}/pembayaran`, {});
      const data = res.data?.data;
      if (!data?.redirect_url || data.mode !== paymentMode) {
        throw new Error('Server tidak mengembalikan checkout QRIS Midtrans yang valid.');
      }
      setTransactionId(data.transaction_id);
      window.location.assign(data.redirect_url);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Gagal membuka checkout QRIS Midtrans.');
      setProcessing(false);
    }
  };

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(''), 2500);
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
        <p>Memuat rincian pembayaran...</p>
      </div>
    );
  }

  if (error && !layanan) {
    return (
      <div style={{ maxWidth: '800px', margin: '2rem auto' }}>
        <div className="alert alert-danger">{error}</div>
        <Link to="/dashboard" className="btn btn-outline">Kembali ke Dashboard</Link>
      </div>
    );
  }

  const totalBayar = Number(layanan?.total_biaya || 150000);
  const isLunas = layanan?.status_pembayaran === 'lunas';
  const vaNumber = paymentDetail?.va_number;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', paddingBottom: '3rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
            <Link to={`/layanan/${id}`} className="btn btn-outline btn-sm">← Kembali ke Pesanan</Link>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--dark)' }}>
              Pembayaran Layanan #{layanan?.nomor_pesanan || id}
            </h1>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            {paymentMode === 'midtrans-sandbox'
              ? 'Mode Midtrans Sandbox: checkout uji, tidak menerima uang sungguhan.'
              : paymentMode === 'midtrans-production'
                ? 'Pembayaran produksi Midtrans aktif. Pastikan nominal dan pesanan benar sebelum melanjutkan.'
                : 'Mode demo lokal: metode pembayaran tidak terhubung ke payment gateway.'}
          </p>
        </div>
        <span
          className="badge"
          style={{
            backgroundColor: isLunas ? '#dcfce7' : '#fef3c7',
            color: isLunas ? '#15803d' : '#b45309',
            fontSize: '0.9rem',
            padding: '0.4rem 0.8rem',
            fontWeight: 800
          }}
        >
          {isLunas ? 'STATUS: SUDAH LUNAS' : 'STATUS: MENUNGGU PEMBAYARAN'}
        </span>
      </div>

      <div className="alert alert-warning">
        {paymentMode === 'midtrans-sandbox'
          ? 'Sandbox untuk pengujian teknis. Gunakan hanya kredensial dan metode pembayaran uji dari dashboard Midtrans; tidak ada uang sungguhan yang diproses.'
          : paymentMode === 'midtrans-production'
            ? 'Transaksi ini akan memproses pembayaran sungguhan melalui Midtrans.'
            : 'Mode demo: data transaksi hanya contoh. Kode QR dan nomor VA tidak dapat digunakan untuk membayar; konfirmasi lunas tidak memverifikasi uang riil.'}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}
      {/* Overlay Notifikasi Berhasil saat Mengubah Data Pesanan */}
      <SuccessOverlay
        message={success}
        onClose={() => setSuccess('')}
        title="Pembayaran Berhasil Dikonfirmasi!"
      />

      {/* Ringkasan Tagihan */}
      <div className="card" style={{ marginBottom: '1.5rem', borderLeft: '4px solid #0f766e' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>TOTAL TAGIHAN SERVIS & ONGKIR</span>
            <h2 style={{ fontSize: '2rem', fontWeight: 900, color: '#0f766e', marginTop: '0.25rem' }}>
              Rp {totalBayar.toLocaleString('id-ID')}
            </h2>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginTop: '0.2rem' }}>
              Pelanggan: <strong>{layanan?.nama_pelanggan || layanan?.pelanggan?.nama || 'Pelanggan'}</strong> &bull; Jenis: {layanan?.jenis_layanan ? layanan.jenis_layanan.replace('_', ' ').toUpperCase() : '-'}
            </p>
          </div>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block' }}>ID Transaksi Pembayaran:</span>
            <code style={{ fontSize: '0.9rem', background: '#f1f5f9', padding: '0.3rem 0.6rem', borderRadius: '4px' }}>
              {transactionId}
            </code>
          </div>
        </div>
      </div>

      {isLunas ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem', backgroundColor: '#f0fdf4', border: '2px solid #bbf7d0' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.75rem' }}>
            <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: '#22c55e', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </div>
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#166534', marginBottom: '0.5rem' }}>
            {paymentMode === 'midtrans-production'
              ? 'Pembayaran Midtrans Terkonfirmasi'
              : paymentMode === 'midtrans-sandbox'
                ? 'Pembayaran Sandbox Terkonfirmasi'
                : 'Pembayaran Demo Tercatat LUNAS'}
          </h2>
          <p style={{ color: '#15803d', maxWidth: '500px', margin: '0 auto 1.5rem auto' }}>
            {paymentMode === 'midtrans-sandbox'
              ? <>Midtrans mengonfirmasi pembayaran sandbox untuk pesanan #{layanan?.nomor_pesanan || id} sebesar <strong>Rp {totalBayar.toLocaleString('id-ID')}</strong>. Ini bukan pembayaran produksi.</>
              : paymentMode === 'midtrans-production'
                ? <>Midtrans mengonfirmasi pembayaran untuk pesanan #{layanan?.nomor_pesanan || id} sebesar <strong>Rp {totalBayar.toLocaleString('id-ID')}</strong>.</>
                : <>Skenario demo untuk pesanan #{layanan?.nomor_pesanan || id} sebesar <strong>Rp {totalBayar.toLocaleString('id-ID')}</strong> sudah dicatat. Tidak ada pembayaran riil yang diterima atau diverifikasi.</>}
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={`/pembayaran/${id}/konfirmasi`} className="btn btn-primary">
              Cetak Struk / Bukti Lunas
            </Link>
            <Link to={`/kurir/tracking/${id}`} className="btn btn-outline">
              Pantau Posisi Kurir
            </Link>
          </div>
        </div>
      ) : paymentMode.startsWith('midtrans-') ? (
        <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
          <h3 className="card-title">
            {paymentMode === 'midtrans-production' ? 'Pembayaran QRIS Midtrans' : 'Checkout QRIS Midtrans Sandbox'}
          </h3>
          <p style={{ color: 'var(--text-muted)' }}>
            {paymentMode === 'midtrans-production'
              ? 'Midtrans akan membuat QRIS dinamis sesuai nominal tagihan. Status lunas diperbarui otomatis setelah pembayaran diverifikasi melalui notifikasi Midtrans.'
              : 'Buka checkout Sandbox untuk menguji alur QRIS. Transaksi Sandbox tidak menerima uang sungguhan.'}
          </p>
          <button type="button" onClick={handleStartMidtransCheckout} disabled={processing} className="btn btn-primary">
            {processing
              ? 'Menyiapkan QRIS...'
              : paymentMode === 'midtrans-production' ? 'Buat QRIS & Bayar' : 'Lanjutkan ke Checkout Sandbox'}
          </button>
        </div>
      ) : paymentMode === 'demo' ? (
        <div className="card">
          <h3 className="card-title" style={{ fontSize: '1.2rem', marginBottom: '1.25rem' }}>
            Pilih Metode Pembayaran
          </h3>

          {/* Tab Metode Pembayaran */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
            {[
              { id: 'qris', label: 'Demo QRIS', desc: 'Bukan pembayaran QR' },
              { id: 'va', label: 'Demo VA', desc: 'Nomor contoh, bukan rekening bank' },
              { id: 'gopay', label: 'Demo GoPay', desc: 'Tanpa membuka aplikasi' },
              { id: 'shopeepay', label: 'Demo ShopeePay', desc: 'Tanpa membuka aplikasi' },
              { id: 'cod', label: 'Demo COD', desc: 'Tidak ada uang tunai' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handlePilihMetode(m.id)}
                disabled={processing}
                style={{
                  padding: '0.85rem 0.5rem',
                  borderRadius: 'var(--radius-md)',
                  border: metode === m.id ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  background: metode === m.id ? '#f0f9ff' : '#fff',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.2s'
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '0.95rem', color: metode === m.id ? '#0369a1' : 'var(--dark)' }}>
                  {m.label}
                </div>
                <small style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{m.desc}</small>
              </button>
            ))}
          </div>

          {/* Konten Pilihan Metode */}
          <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
            {metode === 'qris' && (
              <div>
                <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#dc2626', background: '#fee2e2', padding: '3px 10px', borderRadius: '4px', letterSpacing: '1px' }}>
                    DEMO QRIS - BUKAN QRIS PEMBAYARAN
                  </span>
                  <h4 style={{ fontWeight: 800, color: 'var(--dark)', marginTop: '0.5rem', marginBottom: '0.35rem' }}>
                    Kode QR Demo
                  </h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '580px', margin: '0 auto' }}>
                    Gambar ini hanya untuk alur demo dan tidak dapat dipindai sebagai pembayaran oleh aplikasi bank atau e-wallet.
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
                  <div style={{ width: '100%', maxWidth: '620px', padding: '1rem', background: '#fff', borderRadius: '12px', border: '1px dashed #f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '1.25rem' }}>
                    <img
                      src="/images/qris-demo.svg"
                      alt="Ilustrasi Demo QRIS, bukan kode pembayaran dan tidak dapat dipindai"
                      width="180"
                      height="210"
                      style={{ width: '180px', height: '210px', objectFit: 'contain' }}
                    />
                    <div style={{ textAlign: 'center', maxWidth: '300px' }}>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: '#92400e' }}>
                        {paymentDetail?.demo_reference || 'Menyiapkan referensi demo...'}
                      </div>
                      <div style={{ marginTop: '0.5rem', color: '#475569' }}>
                        Nominal demo: <strong>Rp {totalBayar.toLocaleString('id-ID')}</strong>
                      </div>
                      <small style={{ display: 'block', marginTop: '0.5rem', color: '#92400e' }}>
                        Ini gambar demo, bukan QR pembayaran dan tidak memiliki NMID merchant.
                      </small>
                    </div>
                  </div>
                </div>

                <div className="alert alert-info" style={{ marginBottom: 0 }}>
                  Untuk menguji alur, pilih <strong>Demo: Konfirmasi Tagihan LUNAS</strong>. Tidak perlu membuka aplikasi pembayaran.
                </div>
              </div>
            )}

            {metode === 'va' && (
              <div>
                <h4 style={{ fontWeight: 800, color: 'var(--dark)', marginBottom: '0.75rem' }}>
                  Nomor Rekening Virtual Account Bank
                </h4>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                  {['bca_va', 'bni_va', 'bri_va', 'mandiri_va'].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => { setVaBank(b); handlePilihMetode('va', b); }}
                      disabled={processing}
                      className="btn btn-sm"
                      style={{
                        backgroundColor: vaBank === b ? '#0284c7' : '#fff',
                        color: vaBank === b ? '#fff' : '#334155',
                        border: '1px solid #cbd5e1',
                        fontWeight: 700
                      }}
                    >
                      {b.replace('_va', '').toUpperCase()}
                    </button>
                  ))}
                </div>
                <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '8px', border: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <small style={{ color: 'var(--text-muted)', display: 'block' }}>Nomor contoh Virtual Account ({vaBank.replace('_va', '').toUpperCase()}), tidak terdaftar di bank:</small>
                    <span style={{ fontSize: '1.4rem', fontWeight: 900, letterSpacing: '1px', color: '#0369a1' }}>
                      {vaNumber || 'Menyiapkan nomor demo...'}
                    </span>
                    <small style={{ display: 'block', color: '#64748b', marginTop: '0.25rem' }}>
                      Skenario demo: <strong>{layanan?.nama_pelanggan || 'PELANGGAN'}</strong>
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(vaNumber, 'va')}
                    className="btn btn-outline btn-sm"
                    disabled={!vaNumber}
                  >
                    {copied === 'va' ? 'Nomor Tersalin!' : 'Salin Nomor VA'}
                  </button>
                </div>
              </div>
            )}

            {(metode === 'gopay' || metode === 'shopeepay') && (
              <div style={{ textAlign: 'center', padding: '1rem' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
                  {metode === 'gopay' ? '' : ''}
                </div>
                <h4 style={{ fontWeight: 800, color: 'var(--dark)', marginBottom: '0.5rem' }}>
                  Skenario metode {metode === 'gopay' ? 'GoPay' : 'ShopeePay'}
                </h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '480px', margin: '0 auto' }}>
                  Referensi <strong>{paymentDetail?.demo_reference || 'menyiapkan...'}</strong> untuk nominal <strong>Rp {totalBayar.toLocaleString('id-ID')}</strong>. Aplikasi e-wallet tidak dibuka dan tidak ada transaksi yang dikirim.
                </p>
              </div>
            )}

            {metode === 'cod' && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '2rem' }}></span>
                  <div>
                    <h4 style={{ fontWeight: 800, color: 'var(--dark)', margin: 0 }}>
                      Skenario Cash On Delivery
                    </h4>
                    <small style={{ color: 'var(--text-muted)' }}>Tidak ada uang tunai yang diminta atau dibayarkan</small>
                  </div>
                </div>
                <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: '1.6' }}>
                  Skenario demo mencatat nominal <strong>Rp {totalBayar.toLocaleString('id-ID')}</strong> untuk metode COD. Menjalankan konfirmasi hanya mengubah status data demo; kurir <strong>{layanan?.kurir_nama || 'OptikExpress'}</strong> tidak menerima pembayaran.
                </p>
                <div style={{ background: '#fef3c7', padding: '0.75rem 1rem', borderRadius: '8px', borderLeft: '4px solid #f59e0b', fontSize: '0.85rem', color: '#92400e' }}>
                  Tidak ada QRIS sungguhan yang digunakan pada skenario ini.
                </div>
              </div>
            )}
          </div>

          {/* Tombol Konfirmasi Pembayaran */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderTop: '1px solid #e2e8f0', paddingTop: '1.25rem' }}>
            <Link to={`/layanan/${id}`} className="btn btn-outline">
              ← Kembali ke Detail Pesanan
            </Link>
            <button
              type="button"
              onClick={handleKonfirmasiLunas}
              className="btn btn-primary"
              disabled={processing || !transactionId}
              style={{ backgroundColor: '#10b981', borderColor: '#10b981', fontWeight: 800, padding: '0.65rem 1.25rem' }}
            >
              {processing ? 'Memproses...' : 'Demo: Catat Pembayaran LUNAS'}
            </button>
          </div>
        </div>
      ) : (
        <div className="alert alert-danger">
          Mode pembayaran tidak tersedia. Coba muat ulang halaman atau hubungi administrator sebelum membayar.
        </div>
      )}
    </div>
  );
};

export default PembayaranPage;
