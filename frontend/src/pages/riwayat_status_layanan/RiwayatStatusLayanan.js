import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../utils/api';

/**
 * Halaman Riwayat Status Layanan (State Machine & Audit Trail)
 * Menampilkan:
 * 1. Visualisasi grafis 6 alur status siklus hidup kacamata.
 * 2. Tabel audit trail kronologis riwayat perubahan status pengerjaan kacamata.
 * 3. Detail kurir dan teknisi optik yang menangani pesanan.
 */
const RiwayatStatusLayanan = () => {
  const { id } = useParams();
  const [layanan, setLayanan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/layanan/${id}`);
      setLayanan(res.data?.data || res.data);
    } catch (err) {
      setError('Gagal memuat riwayat status layanan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const steps = [
    { key: 'pengajuan', label: '1. Pengajuan', desc: 'Permintaan diterima sistem' },
    { key: 'dijadwalkan', label: '2. Dijadwalkan', desc: 'Jadwal penjemputan dikonfirmasi' },
    { key: 'diambil', label: '3. Dijemput Kurir', desc: 'Kurir mengambil kacamata' },
    { key: 'diproses', label: '4. Pengerjaan Lab', desc: 'Teknisi optik bekerja' },
    { key: 'diantar', label: '5. Diantar Kurir', desc: 'Kacamata diantar ke pelanggan' },
    { key: 'selesai', label: '6. Selesai', desc: 'Layanan tuntas diterima' }
  ];

  const getCurrentStepIndex = (status) => {
    const s = (status || '').toLowerCase();
    if (s === 'selesai') return 5;
    if (s === 'diantar') return 4;
    if (s === 'diproses') return 3;
    if (s === 'diambil') return 2;
    if (s === 'dijadwalkan') return 1;
    return 0;
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
        Memuat linimasa riwayat status...
      </div>
    );
  }

  if (error || !layanan) {
    return (
      <div style={{ maxWidth: '800px', margin: '2rem auto' }}>
        <div className="alert alert-danger">{error || 'Pesanan tidak ditemukan.'}</div>
        <Link to="/dashboard" className="btn btn-outline">Kembali ke Dashboard</Link>
      </div>
    );
  }

  const currentStep = getCurrentStepIndex(layanan.status);

  const auditLogs = layanan.riwayat_status || [];

  const formatWaktu = (waktu) => {
    if (!waktu) return '-';
    const date = new Date(waktu);
    return Number.isNaN(date.getTime())
      ? waktu
      : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  };

  return (
    <div style={{ maxWidth: '1060px', margin: '0 auto', paddingBottom: '3rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
            <Link to={`/layanan/${id}`} className="btn btn-outline btn-sm">Kembali ke Pesanan</Link>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--dark)' }}>
              Riwayat Status Layanan #{layanan.nomor_pesanan || id}
            </h1>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Audit trail status operasional kacamata dari pengajuan hingga selesai
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to={`/kurir/tracking/${id}`} className="btn btn-outline btn-sm">
            Lacak Posisi Kurir
          </Link>
          <Link to={`/pembayaran/${id}`} className="btn btn-primary btn-sm">
            Informasi Pembayaran
          </Link>
        </div>
      </div>

      {/* Visualisasi Linimasa Progres */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 className="card-title" style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
          Visualisasi State Machine Operasional
        </h3>
        <div className="timeline-container">
          <div className="timeline">
            {steps.map((step, idx) => (
              <div
                key={step.key}
                className={`timeline-step ${idx < currentStep ? 'completed' : idx === currentStep ? 'active' : ''}`}
              >
                <div className="timeline-icon">
                  {idx < currentStep ? 'V' : idx + 1}
                </div>
                <div className="timeline-title">{step.label}</div>
                <div className="timeline-desc">{step.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabel Audit Trail Riwayat Status */}
      <div className="card">
        <h3 className="card-title" style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
          Catatan Jejak Audit Riwayat Status (Audit Trail)
        </h3>
        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ width: '100%', marginBottom: 0 }}>
            <thead>
              <tr>
                <th style={{ width: '180px' }}>Tahapan</th>
                <th style={{ width: '140px' }}>Status</th>
                <th>Keterangan Aktivitas</th>
                <th style={{ width: '160px' }}>Eksekutor</th>
                <th style={{ width: '160px' }}>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    Belum ada catatan riwayat status.
                  </td>
                </tr>
              ) : auditLogs.map((log) => (
                <tr key={log.id || `${log.status_baru}-${log.created_at}`}>
                  <td>
                    <strong>{log.status_sebelumnya ? `${log.status_sebelumnya} → ` : 'Pengajuan → '}{log.status_baru}</strong>
                  </td>
                  <td>
                    <span className="badge" style={{ backgroundColor: '#e0f2fe', color: '#0369a1', textTransform: 'uppercase', fontWeight: 700 }}>
                      {log.status_baru}
                    </span>
                  </td>
                  <td>{log.catatan || '-'}</td>
                  <td style={{ fontWeight: 600, color: '#475569' }}>{log.diperbarui_oleh || 'Sistem'}</td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{formatWaktu(log.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default RiwayatStatusLayanan;
