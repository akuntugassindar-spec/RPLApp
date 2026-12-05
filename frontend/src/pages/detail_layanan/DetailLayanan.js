import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../utils/api';
import LiveMapKurir from '../../components/LiveMapKurir';

/**
 * Halaman Detail Permintaan Layanan (Pelanggan)
 * Fitur Lengkap:
 * 1. Timeline Status Pengerjaan Real-time
 * 2. Pelacakan lokasi tersimpan dan simulasi visual perjalanan kurir
 * 3. Informasi Lengkap Kacamata & Alamat Penjemputan
 * 4. Foto Fisik Kerusakan Frame & Resep Dokter (dengan Lightbox Zoom)
 * 5. Ringkasan pembayaran demo dengan tautan ke halaman pembayaran
 */
const DetailLayanan = () => {
  const { id } = useParams();

  const [layanan, setLayanan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [paymentMode, setPaymentMode] = useState('unavailable');
  const [paymentConfigError, setPaymentConfigError] = useState('');

  // Tracking kurir GPS
  const [trackingData, setTrackingData] = useState(null);
  const [simulasiBerjalan, setSimulasiBerjalan] = useState(false);
  const [simulasiPersen, setSimulasiPersen] = useState(null);
  const [simulasiKeterangan, setSimulasiKeterangan] = useState('');
  const timerSimulasiRef = useRef(null);
  const simulasiMulaiRef = useRef(null);
  const durasiSimulasiMs = 20000;
  const [tipePeta, setTipePeta] = useState('osm'); // 'osm' = OpenStreetMap Leaflet, 'svg' = Radar Vector

  // Status & Pilihan Pembayaran Langsung di Halaman
  const [activeMetode, setActiveMetode] = useState('qris');
  const [selectedVaBank, setSelectedVaBank] = useState('bca_va');
  const [processingPay, setProcessingPay] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentDetail, setPaymentDetail] = useState(null);

  // Opsi custom QRIS toko sendiri (jika ingin scan saldo uang riil dengan aplikasi GoPay/BCA di HP)
  const [showCustomQris, setShowCustomQris] = useState(false);
  const [customQrisInput, setCustomQrisInput] = useState('');
  const [isCustomQrisActive, setIsCustomQrisActive] = useState(false);

  // Lightbox preview foto kacamata & resep
  const [selectedLightboxImage, setSelectedLightboxImage] = useState(null);

  const getImageUrl = (imgPath) => {
    if (!imgPath) return '';
    if (imgPath.startsWith('http://') || imgPath.startsWith('https://') || imgPath.startsWith('data:')) return imgPath;
    const host = typeof window !== 'undefined' && window.location ? window.location.hostname : 'localhost';
    return `http://${host}:5000${imgPath.startsWith('/') ? imgPath : '/' + imgPath}`;
  };


  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(`/layanan/${id}`);
      const data = response.data?.data || response.data;
      setLayanan(data);

      if (data) {
        setTransactionId(data.id_transaksi_pembayaran || '');
        setActiveMetode(data.metode_pembayaran || 'qris');
      }
    } catch (err) {
      console.error('Gagal mengambil detail layanan:', err);
      setError('Gagal memuat detail layanan. Pastikan ID pesanan valid dan Anda memiliki akses.');
    }

    try {
      const configResponse = await api.get('/payments/config');
      const mode = configResponse.data?.data?.mode;
      if (!['demo', 'midtrans-sandbox', 'midtrans-production'].includes(mode)) {
        throw new Error('Server mengembalikan mode pembayaran yang tidak valid.');
      }
      setPaymentMode(mode);
      setPaymentConfigError('');
    } catch (configError) {
      console.error('Gagal mengambil konfigurasi pembayaran:', configError);
      setPaymentMode('unavailable');
      setPaymentConfigError('Konfigurasi pembayaran tidak tersedia. Coba lagi atau hubungi administrator.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchTracking = useCallback(async () => {
    try {
      const response = await api.get(`/layanan/${id}/tracking`);
      if (response.data?.data) {
        setTrackingData(response.data.data);
      }
    } catch (err) {
      // Endpoint error / MySQL kolom belum ada: tetap tangani dengan fallback otomatis
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
    fetchTracking();

    // Auto-polling pembaruan tracking setiap 6 detik secara real-time
    const pollInterval = setInterval(() => {
      fetchTracking();
    }, 6000);

    return () => clearInterval(pollInterval);
  }, [fetchDetail, fetchTracking]);

  useEffect(() => () => clearInterval(timerSimulasiRef.current), []);

  const handleMulaiSimulasiKurir = () => {
    if (simulasiBerjalan) {
      clearInterval(timerSimulasiRef.current);
      setSimulasiBerjalan(false);
      return;
    }

    const progressAwal = simulasiPersen === null || simulasiPersen >= 100 ? 0 : simulasiPersen;
    simulasiMulaiRef.current = Date.now() - (progressAwal / 100) * durasiSimulasiMs;
    setSimulasiPersen(progressAwal);
    setTipePeta('svg');
    setSimulasiBerjalan(true);
    const updateSimulation = () => {
      const progress = Math.min(100, Math.floor(((Date.now() - simulasiMulaiRef.current) / durasiSimulasiMs) * 100));
      const message = progress >= 100
        ? 'Simulasi selesai: kurir demo tiba di titik tujuan.'
        : progress < 25
          ? 'Simulasi dimulai: kurir demo berangkat.'
          : progress < 50
            ? 'Kurir demo sedang menempuh rute.'
            : progress < 75
              ? 'Kurir demo melanjutkan perjalanan.'
              : 'Kurir demo mendekati titik tujuan.';
      setSimulasiPersen(progress);
      setSimulasiKeterangan(message);
      if (progress >= 100) {
        clearInterval(timerSimulasiRef.current);
        setSimulasiBerjalan(false);
      }
    };
    updateSimulation();
    timerSimulasiRef.current = setInterval(updateSimulation, 250);
  };

  const handleResetSimulasiKurir = () => {
    clearInterval(timerSimulasiRef.current);
    setSimulasiBerjalan(false);
    setSimulasiPersen(null);
    setSimulasiKeterangan('');
    setTipePeta('osm');
  };

  // Handle Pilih Metode Pembayaran
  const handlePilihMetode = async (metodeBaru) => {
    setActiveMetode(metodeBaru);
    const targetMetode = metodeBaru === 'va' ? selectedVaBank : metodeBaru;
    try {
      const res = await api.post(`/layanan/${id}/pembayaran`, {
        metode_pembayaran: targetMetode,
        custom_qris_image: isCustomQrisActive ? customQrisInput : null
      });
      const data = res.data?.data;
      if (data) {
        if (data.transaction_id) setTransactionId(data.transaction_id);
        if (data.payment_detail) {
          setPaymentDetail(data.payment_detail);
          if (data.payment_detail.qr_image) {
            setQrCodeUrl(data.payment_detail.qr_image);
          }
        }
      }
    } catch (err) {
      console.error('Info payment init:', err);
    }
  };

  const handlePilihVaBank = async (bankKode) => {
    setSelectedVaBank(bankKode);
    try {
      const res = await api.post(`/layanan/${id}/pembayaran`, {
        metode_pembayaran: bankKode
      });
      if (res.data?.data) {
        if (res.data.data.transaction_id) setTransactionId(res.data.data.transaction_id);
        if (res.data.data.payment_detail) setPaymentDetail(res.data.data.payment_detail);
      }
    } catch (err) {
      console.error('Info VA init:', err);
    }
  };

  const handleTerapkanCustomQris = async (e) => {
    e.preventDefault();
    if (!customQrisInput) {
      alert('Masukkan tautan atau file gambar QRIS toko Anda terlebih dahulu.');
      return;
    }
    setIsCustomQrisActive(true);
    setQrCodeUrl(customQrisInput);
    try {
      await api.post(`/layanan/${id}/pembayaran`, {
        metode_pembayaran: 'qris',
        custom_qris_image: customQrisInput
      });
      alert('QRIS Toko Pribadi berhasil dipasang! Pengguna/pelanggan dapat memindai langsung menggunakan GoPay/BCA dengan saldo nyata.');
    } catch (err) {
      console.error('Gagal simpan custom QRIS:', err);
    }
  };

  const handleCustomQrisFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomQrisInput(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Konfirmasi Pembayaran Berhasil (Simulasi Lunas)
  const handleKonfirmasiBayar = async () => {
    setProcessingPay(true);
    setError('');
    try {
      await api.post(`/layanan/${id}/pembayaran/konfirmasi`);
      setSuccess('Simulasi pembayaran berhasil. Tagihan demo ditandai LUNAS; tidak ada transaksi uang riil.');
      fetchDetail();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mengonfirmasi pembayaran.');
    } finally {
      setProcessingPay(false);
    }
  };

  const handleCopyVa = (vaNumber) => {
    navigator.clipboard.writeText(vaNumber);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  // Tahapan alur status
  const steps = [
    { key: 'pengajuan', label: '1. Diajukan', desc: 'Menunggu verifikasi optik' },
    { key: 'dijadwalkan', label: '2. Dijadwalkan', desc: 'Kurir disiapkan' },
    { key: 'diambil', label: '3. Penjemputan', desc: 'Kurir mengambil kacamata' },
    { key: 'diproses', label: '4. Pengerjaan', desc: 'Teknisi optik mengerjakan' },
    { key: 'diantar', label: '5. Pengantaran', desc: 'Kurir mengantar kembali' },
    { key: 'selesai', label: '6. Selesai', desc: 'Kacamata diterima tuntas' },
  ];

  const getCurrentStepIndex = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('selesai')) return 5;
    if (s.includes('antar')) return 4;
    if (s.includes('proses') || s.includes('periksa')) return 3;
    if (s === 'diambil') return 2;
    if (s === 'dijadwalkan') return 1;
    return 0;
  };

  const currentStep = layanan ? getCurrentStepIndex(layanan.status) : 0;
  const isCancelled = layanan?.status?.toLowerCase().includes('batal') || layanan?.status?.toLowerCase().includes('tolak');

  const renderBadge = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('selesai')) return <span className="badge badge-selesai">Selesai</span>;
    if (s.includes('batal') || s.includes('tolak')) return <span className="badge badge-batal">Dibatalkan</span>;
    if (s.includes('antar')) return <span className="badge badge-antar">Sedang Diantar</span>;
    if (s.includes('jemput') || s === 'diambil') return <span className="badge badge-jemput">Kurir Menjemput</span>;
    if (s === 'dijadwalkan') return <span className="badge badge-jemput"> Kurir Ditugaskan</span>;
    if (s.includes('proses')) return <span className="badge badge-proses">Sedang Dikerjakan</span>;
    return <span className="badge badge-pending">Menunggu Verifikasi</span>;
  };

  const isLunas = layanan?.status_pembayaran === 'lunas';
  const totalBiaya = layanan?.total_biaya && layanan.total_biaya > 0 ? layanan.total_biaya : 150000;
  const vaNumber = `8808${String(id).padStart(4, '0')}${String(layanan?.user_id || '101').padStart(4, '0')}`;

  // Smart Fallback untuk Tracking: Menjamin radar kurir SELALU muncul dan dapat dipantau
  const progressMap = {
    pengajuan: 15,
    dijadwalkan: 35,
    diambil: 60,
    diproses: 80,
    diantar: 90,
    selesai: 100
  };
  const etaMap = {
    pengajuan: '1-2 Jam',
    dijadwalkan: '25-35 Menit',
    diambil: '15-20 Menit',
    diproses: 'Dalam Pengerjaan',
    diantar: '10-15 Menit',
    selesai: 'Tiba di Lokasi'
  };
  const descMap = {
    pengajuan: 'Permintaan diterima, sistem sedang menugaskan armada kurir terdekat.',
    dijadwalkan: 'Kurir telah ditugaskan dan bersiap meluncur ke alamat Anda.',
    diambil: 'Kurir sedang dalam perjalanan menuju alamat Anda untuk menjemput kacamata.',
    diproses: 'Kacamata telah sampai di laboratorium optik dan sedang dikerjakan teknisi.',
    diantar: 'Kacamata selesai diperbaiki dan sedang dalam perjalanan diantar kembali ke alamat Anda.',
    selesai: 'Layanan selesai! Kacamata telah diterima dengan baik di tangan pelanggan.'
  };

  const currentStatus = layanan?.status || 'pengajuan';
  const notificationPreview = `Halo ${layanan?.nama_pelanggan || 'Pelanggan'}, ${
    {
      pengajuan: 'Pengajuan layanan telah diterima.',
      dijadwalkan: 'Penjemputan kacamata telah dijadwalkan.',
      diambil: 'Kurir sedang menjemput kacamata.',
      diproses: 'Kacamata sedang dikerjakan teknisi optik.',
      diantar: 'Kacamata sedang diantar kembali.',
      selesai: 'Pengerjaan kacamata telah selesai.'
    }[currentStatus] || 'Status layanan telah diperbarui.'
  } Status saat ini: ${currentStatus.toUpperCase()}.`;
  const displayProgress = simulasiPersen !== null
    ? simulasiPersen
    : (trackingData?.persentase_perjalanan || progressMap[currentStatus] || 20);

  const displayEta = simulasiPersen === 100
    ? 'Tiba di Lokasi'
    : (trackingData?.estimasi_tiba || etaMap[currentStatus] || '20-30 Menit');

  const displayDesc = simulasiKeterangan || trackingData?.status_deskripsi || layanan?.tracking_status || descMap[currentStatus] || 'Kurir dalam perjalanan.';

  const kurirNama = layanan?.kurir_nama || trackingData?.kurir?.nama || 'Kurir demo';
  const kurirTelepon = layanan?.kurir_telepon || trackingData?.kurir?.telepon || '';
  const kurirKendaraan = trackingData?.kurir?.kendaraan || 'Informasi kendaraan tidak tersedia';

  // Koordinat Titik Tujuan Pelanggan (dari geocoding alamat penjemputan Foto 2)
  const destLat = Number(trackingData?.lokasi_tujuan?.lat) || -6.2205;
  const destLng = Number(trackingData?.lokasi_tujuan?.lng) || 106.8270;

  // Koordinat Kurir Terdekat (dialokasikan dekat alamat penjemputan)
  const defaultKurirLat = destLat + 0.003;
  const defaultKurirLng = destLng + 0.003;
  const actualKurirLat = Number(trackingData?.kurir?.posisi_saat_ini?.lat) || (layanan?.kurir_lat ? Number(layanan.kurir_lat) : defaultKurirLat);
  const actualKurirLng = Number(trackingData?.kurir?.posisi_saat_ini?.lng) || (layanan?.kurir_lng ? Number(layanan.kurir_lng) : defaultKurirLng);

  // Posisi Kurir di SVG Map & Simulasi Bergerak
  const ratio = displayProgress / 100;
  const markerX = 30 + 260 * ratio;
  const markerY = 70 + Math.sin(ratio * Math.PI) * -38;
  const currentLat = simulasiPersen !== null
    ? Number((actualKurirLat + (destLat - actualKurirLat) * ratio).toFixed(5))
    : actualKurirLat;
  const currentLng = simulasiPersen !== null
    ? Number((actualKurirLng + (destLng - actualKurirLng) * ratio).toFixed(5))
    : actualKurirLng;

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
        <p>Memuat rincian layanan...</p>
      </div>
    );
  }

  if (error && !layanan) {
    return (
      <div style={{ maxWidth: '800px', margin: '2rem auto' }}>
        <div className="alert alert-danger">{error}</div>
        <Link to="/dashboard" className="btn btn-outline">
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '980px', margin: '0 auto', paddingBottom: '3rem' }}>
      {/* Header Halaman */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <Link to="/dashboard" className="btn btn-outline btn-sm">
            Kembali
          </Link>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--dark)' }}>
            Detail Pesanan #{layanan?.nomor_pesanan || id}
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {renderBadge(layanan?.status)}
          <button onClick={() => { fetchDetail(); fetchTracking(); }} className="btn btn-outline btn-sm">
            Refresh Status
          </button>
        </div>
      </div>

      {success && <div className="alert alert-success" style={{ fontSize: '1rem', fontWeight: 600 }}>{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="alert alert-info">
        <strong>Pratinjau notifikasi demo — tidak dikirim:</strong>
        <div style={{ marginTop: '0.35rem' }}>Email: {notificationPreview}</div>
        <div>WhatsApp: {notificationPreview}</div>
      </div>

      {/* Visualisasi Timeline Status */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 className="card-title" style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>
          Alur Pengerjaan Layanan
        </h2>
        {isCancelled ? (
          <div className="alert alert-danger" style={{ marginTop: '1rem' }}>
            Permintaan layanan ini telah dibatalkan atau ditolak.
          </div>
        ) : (
          <div className="timeline-container">
            <div className="timeline">
              {steps.map((step, idx) => {
                let stepClass = '';
                if (idx < currentStep) stepClass = 'completed';
                else if (idx === currentStep) stepClass = 'active';

                return (
                  <div key={step.key} className={`timeline-step ${stepClass}`}>
                    <div className="timeline-icon">
                      {idx < currentStep ? '' : idx + 1}
                    </div>
                    <div className="timeline-title">{step.label}</div>
                    <div className="timeline-desc">{step.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* FITUR 1: LOKASI TERSIMPAN DAN SIMULASI PERJALANAN KURIR               */}
      {/* ==================================================================== */}
      <div className="card" style={{ border: '2px solid #38bdf8', backgroundColor: '#f0f9ff', marginBottom: '1.5rem', boxShadow: '0 4px 12px rgba(2, 132, 199, 0.08)' }}>
        <div className="card-header" style={{ borderColor: '#bae6fd', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '1.6rem' }}></span>
            <div>
              <h3 className="card-title" style={{ fontSize: '1.2rem', color: '#0369a1', margin: 0 }}>
                Pelacakan Kurir & Simulasi Perjalanan
              </h3>
              <small style={{ color: '#0284c7' }}>
                Lokasi tersimpan bukan GPS langsung. Simulasi hanya berjalan di tampilan demo.
              </small>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#e0f2fe', color: '#0369a1', padding: '0.35rem 0.85rem', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 800 }}>
              Estimasi demo: {displayEta}
            </span>
            <button
              type="button"
              onClick={handleMulaiSimulasiKurir}
              disabled={!simulasiBerjalan && !['diambil', 'diantar'].includes(currentStatus)}
              className="btn btn-sm"
              style={{
                background: simulasiBerjalan ? '#ef4444' : '#0284c7',
                color: '#fff',
                border: 'none',
                fontWeight: 700,
                borderRadius: '6px',
                padding: '0.35rem 0.75rem',
                cursor: simulasiBerjalan || ['diambil', 'diantar'].includes(currentStatus) ? 'pointer' : 'not-allowed',
                opacity: simulasiBerjalan || ['diambil', 'diantar'].includes(currentStatus) ? 1 : 0.55
              }}
              title={simulasiBerjalan || ['diambil', 'diantar'].includes(currentStatus) ? 'Jalankan simulasi visual tanpa mengubah status atau GPS' : 'Simulasi tersedia ketika kurir menjemput atau mengantar'}
            >
              {simulasiBerjalan ? 'Jeda Simulasi' : simulasiPersen === 100 ? 'Ulangi Simulasi' : simulasiPersen > 0 ? 'Lanjutkan Simulasi' : 'Mulai Simulasi Demo'}
            </button>
            {simulasiPersen !== null && !simulasiBerjalan && (
              <button type="button" onClick={handleResetSimulasiKurir} className="btn btn-outline btn-sm">
                Reset Demo
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginTop: '0.75rem' }}>
          {/* Info Driver Kurir */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem', background: '#fff', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e0f2fe', boxShadow: '0 2px 4px rgba(0,0,0,0.03)' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '50%', background: 'linear-gradient(135deg, #0284c7, #0d9488)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              </div>
              <div style={{ flex: 1 }}>
                <h4 style={{ fontWeight: 800, margin: 0, color: 'var(--dark)' }}>{kurirNama}</h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '2px 0' }}>{kurirKendaraan}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.3rem' }}>
                  {kurirTelepon ? (
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Kontak tersimpan: {kurirTelepon}
                    </span>
                  ) : (
                    <small style={{ color: 'var(--text-muted)' }}>Kontak kurir demo tidak tersedia.</small>
                  )}
                </div>
              </div>
            </div>

            {/* Progress Bar Perjalanan */}
            <div style={{ background: '#fff', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e0f2fe', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.4rem', color: '#0369a1' }}>
                <span>Progres Perjalanan Armada</span>
                <span>{displayProgress}%</span>
              </div>
              <div style={{ width: '100%', height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${displayProgress}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7 0%, #10b981 100%)', borderRadius: '999px', transition: 'width 0.6s ease' }} />
              </div>
              <p style={{ fontSize: '0.85rem', color: '#1e293b', marginTop: '0.65rem', marginBottom: '0.25rem', fontWeight: 600 }}>
                 {displayDesc}
              </p>
              <small style={{ color: '#64748b', fontSize: '0.75rem', display: 'block' }}>
                {simulasiPersen !== null ? 'Koordinat DEMO' : 'Koordinat tersimpan (bukan live GPS)'}:
                {' '}<strong>Lat {currentLat}, Lng {currentLng}</strong>
                {' '}&bull; Status: {displayProgress >= 100 ? 'Tiba di Lokasi' : simulasiPersen !== null ? 'Perjalanan simulasi' : 'Posisi terakhir'}
              </small>
            </div>
          </div>

          {/* Peta Rute Interaktif (OpenStreetMap Leaflet & SVG Radar Toggle) */}
          <div style={{ background: '#fff', borderRadius: 'var(--radius-md)', padding: '1rem', border: '1px solid #e0f2fe', minHeight: '270px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.4rem' }}>
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => setTipePeta('osm')}
                  disabled={simulasiPersen !== null}
                  style={{
                    padding: '0.25rem 0.65rem',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    borderRadius: '6px',
                    border: '1px solid #0284c7',
                    background: tipePeta === 'osm' ? '#0284c7' : '#ffffff',
                    color: tipePeta === 'osm' ? '#ffffff' : '#0284c7',
                    cursor: 'pointer'
                  }}
                >
                  Peta Jalan (OSM)
                </button>
                <button
                  type="button"
                  onClick={() => setTipePeta('svg')}
                  disabled={simulasiPersen !== null}
                  style={{
                    padding: '0.25rem 0.65rem',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: tipePeta === 'svg' ? '#0284c7' : '#ffffff',
                    color: tipePeta === 'svg' ? '#ffffff' : '#64748b',
                    cursor: 'pointer'
                  }}
                >
                  Radar Vektor
                </button>
              </div>
              <span style={{ fontSize: '0.75rem', background: '#dcfce7', color: '#15803d', padding: '0.2rem 0.6rem', borderRadius: '999px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#16a34a' }}></span>
                {simulasiPersen !== null ? 'MODE SIMULASI' : 'LOKASI TERSIMPAN'}
              </span>
            </div>

            {tipePeta === 'osm' ? (
              <LiveMapKurir
                kurirLat={currentLat}
                kurirLng={currentLng}
                destLat={destLat}
                destLng={destLng}
                kurirNama={kurirNama}
                alamatTujuan={layanan?.alamat}
                height="210px"
                showGoogleMapsBtn={simulasiPersen === null}
              />
            ) : (
              <div>
                <svg viewBox="0 0 320 140" style={{ width: '100%', height: '140px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  {/* Garis Rute Dasar */}
                  <path d="M 30 70 Q 110 20, 160 70 T 290 70" fill="none" stroke="#cbd5e1" strokeWidth="8" strokeLinecap="round" />
                  {/* Garis Rute Berwarna (Sudah ditempuh) */}
                  <path d="M 30 70 Q 110 20, 160 70 T 290 70" fill="none" stroke="#0284c7" strokeWidth="4" strokeDasharray="6,4" strokeLinecap="round" />

                  {/* Titik Awal: Posisi Kurir Terdekat */}
                  <circle cx="30" cy="70" r="14" fill="#0284c7" />
                  <text x="30" y="74" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">K</text>
                  <text x="30" y="98" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="bold">{kurirNama}</text>

                  {/* Ikon Kurir Bergerak Dinamis dengan Efek Radar Pulsing */}
                  <g transform={`translate(${markerX},${markerY})`}>
                    <circle cx="0" cy="0" r="18" fill="#0284c7" fillOpacity="0.25">
                      <animate attributeName="r" values="14;24;14" dur="1.8s" repeatCount="indefinite" />
                    </circle>
                    <circle cx="0" cy="0" r="12" fill="#0d9488" stroke="#ffffff" strokeWidth="2.5" />
                    <text x="0" y="4" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">K</text>
                  </g>

                  {/* Titik Akhir: Alamat Pelanggan */}
                  <circle cx="290" cy="70" r="14" fill="#10b981" />
                  <text x="290" y="74" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">P</text>
                  <text x="290" y="98" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="bold">Alamat Jemput</text>
                </svg>

                <div style={{ marginTop: '0.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    <span>Kurir Terdekat: {kurirNama}</span> &bull; <span> {layanan?.alamat ? layanan.alamat.slice(0, 20) + '...' : 'Tujuan Jemput'}</span>
                  </div>
                  {simulasiPersen === null && <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${currentLat},${currentLng}&destination=${destLat},${destLng}&travelmode=driving`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                    style={{
                      backgroundColor: '#0284c7',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      padding: '0.25rem 0.6rem',
                      borderRadius: '6px',
                      textDecoration: 'none'
                    }}
                  >
                    Google Maps
                  </a>}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* FITUR 2: PEMBAYARAN JELAS & MUDAH DIPAHAMI (QRIS, VA, E-WALLET, COD) */}
      {/* ==================================================================== */}
      <div className="card" style={{ border: isLunas ? '2px solid #22c55e' : '2px solid #0284c7', backgroundColor: isLunas ? '#f0fdf4' : '#ffffff', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: 'var(--dark)' }}>Pembayaran Layanan #{layanan?.nomor_pesanan || id}</h3>
            <p style={{ margin: '0.4rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {paymentMode === 'midtrans-production'
                ? 'Pembayaran QRIS dinamis diproses dan diverifikasi oleh Midtrans.'
                : paymentMode === 'midtrans-sandbox'
                  ? 'Checkout QRIS Midtrans Sandbox untuk pengujian; tidak ada uang sungguhan yang diproses.'
                  : paymentMode === 'demo'
                    ? 'Pembayaran hanya untuk demo; tidak ada uang riil yang diproses atau diverifikasi.'
                    : paymentConfigError}
            </p>
            {transactionId && (
              <small style={{ display: 'block', marginTop: '0.4rem', color: 'var(--text-muted)' }}>
                {paymentMode === 'demo' ? 'Referensi demo:' : 'ID transaksi:'} <code>{transactionId}</code>
              </small>
            )}
          </div>
          <div style={{ textAlign: 'right' }}>
            <strong style={{ display: 'block', fontSize: '1.5rem', color: isLunas ? '#166534' : '#0284c7' }}>
              Rp {Number(totalBiaya).toLocaleString('id-ID')}
            </strong>
            <span className={`badge ${isLunas ? 'badge-selesai' : 'badge-pending'}`}>
              {isLunas
                ? paymentMode === 'demo' ? 'LUNAS (DEMO)' : paymentMode === 'unavailable' ? 'LUNAS' : 'LUNAS (MIDTRANS)'
                : 'BELUM LUNAS'}
            </span>
          </div>
        </div>
        <div style={{ marginTop: '1rem' }}>
          {paymentMode === 'unavailable' ? (
            <div className="alert alert-danger" role="alert">
              {paymentConfigError || 'Pembayaran tidak dapat disiapkan karena konfigurasi belum tersedia.'}
            </div>
          ) : isLunas ? (
            <Link to={`/pembayaran/${id}/konfirmasi`} className="btn btn-outline">
              {paymentMode === 'demo' ? 'Lihat Ringkasan Pembayaran Demo' : 'Lihat Bukti Pembayaran'}
            </Link>
          ) : (
            <Link to={`/pembayaran/${id}`} className="btn btn-primary">
              {paymentMode === 'midtrans-production'
                ? 'Bayar dengan QRIS Midtrans'
                : paymentMode === 'midtrans-sandbox'
                  ? 'Buka Checkout QRIS Sandbox'
                  : 'Buka Pembayaran Demo'}
            </Link>
          )}
        </div>
      </div>
      {false && (
      <div className="card" style={{ border: isLunas ? '2px solid #22c55e' : '2px solid #0284c7', backgroundColor: isLunas ? '#f0fdf4' : '#ffffff', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', marginBottom: '1.5rem' }}>
        {/* Header Tagihan */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.5rem' }}></span>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--dark)' }}>
                Pembayaran & Tagihan Layanan
              </h3>
            </div>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {isLunas
                ? 'Pembayaran telah sukses diverifikasi oleh sistem OptikExpress.'
                : 'Pilih salah satu metode pembayaran di bawah ini untuk menyelesaikan tagihan.'}
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block' }}>Total Tagihan</span>
            <span style={{ fontSize: '1.8rem', fontWeight: 900, color: isLunas ? '#166534' : '#0284c7' }}>
              Rp {Number(totalBiaya).toLocaleString('id-ID')}
            </span>
            <span className={`badge ${isLunas ? 'badge-selesai' : 'badge-pending'}`} style={{ display: 'inline-block', marginTop: '0.25rem' }}>
              {isLunas ? 'LUNAS' : ' MENUNGGU PEMBAYARAN'}
            </span>
          </div>
        </div>

        {/* JIKA SUDAH LUNAS */}
        {isLunas ? (
          <div style={{ padding: '1.5rem 0 0.5rem 0', textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', background: '#dcfce7', color: '#16a34a', fontSize: '2rem', marginBottom: '0.75rem' }}>
              
            </div>
            <h4 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#15803d', margin: 0 }}>
              Tagihan Berhasil Dibayar Lunas
            </h4>
            <p style={{ color: '#475569', fontSize: '0.9rem', marginTop: '0.4rem' }}>
              Metode: <strong style={{ textTransform: 'uppercase' }}>{layanan?.metode_pembayaran || 'QRIS / Digital'}</strong> &bull; ID Transaksi: <code>{layanan?.id_transaksi_pembayaran || transactionId}</code>
            </p>
            <div style={{ display: 'inline-block', background: '#fff', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.6rem 1.25rem', marginTop: '0.5rem', fontSize: '0.85rem', color: '#166534' }}>
              OptikExpress sedang memproses pengerjaan dan pengantaran kacamata Anda ke alamat tujuan.
            </div>
          </div>
        ) : (
          /* JIKA BELUM LUNAS: METODE INTERAKTIF */
          <div style={{ paddingTop: '1.25rem' }}>
            <p style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155', marginBottom: '0.75rem' }}>
              Pilih Metode Pembayaran:
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
              {/* Tab 1: QRIS */}
              <button
                type="button"
                onClick={() => handlePilihMetode('qris')}
                style={{
                  padding: '0.85rem 0.5rem',
                  borderRadius: '10px',
                  border: activeMetode === 'qris' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  background: activeMetode === 'qris' ? '#f0f9ff' : '#fff',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.2s',
                  boxShadow: activeMetode === 'qris' ? '0 2px 8px rgba(2, 132, 199, 0.15)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.6rem', marginBottom: '0.25rem' }}></div>
                <strong style={{ fontSize: '0.9rem', color: activeMetode === 'qris' ? '#0369a1' : 'var(--dark)', display: 'block' }}>QRIS (Instan)</strong>
                <small style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>GoPay, OVO, Dana, BCA, dll</small>
              </button>

              {/* Tab 2: Virtual Account */}
              <button
                type="button"
                onClick={() => handlePilihMetode('va')}
                style={{
                  padding: '0.85rem 0.5rem',
                  borderRadius: '10px',
                  border: activeMetode === 'va' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  background: activeMetode === 'va' ? '#f0f9ff' : '#fff',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.2s',
                  boxShadow: activeMetode === 'va' ? '0 2px 8px rgba(2, 132, 199, 0.15)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.6rem', marginBottom: '0.25rem' }}></div>
                <strong style={{ fontSize: '0.9rem', color: activeMetode === 'va' ? '#0369a1' : 'var(--dark)', display: 'block' }}>Virtual Account</strong>
                <small style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>BCA, BNI, BRI, Mandiri</small>
              </button>

              {/* Tab 3: e-Wallet Direct */}
              <button
                type="button"
                onClick={() => handlePilihMetode('gopay')}
                style={{
                  padding: '0.85rem 0.5rem',
                  borderRadius: '10px',
                  border: activeMetode === 'gopay' || activeMetode === 'shopeepay' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  background: activeMetode === 'gopay' || activeMetode === 'shopeepay' ? '#f0f9ff' : '#fff',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.2s',
                  boxShadow: activeMetode === 'gopay' ? '0 2px 8px rgba(2, 132, 199, 0.15)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.6rem', marginBottom: '0.25rem' }}></div>
                <strong style={{ fontSize: '0.9rem', color: activeMetode === 'gopay' ? '#0369a1' : 'var(--dark)', display: 'block' }}>e-Wallet Direct</strong>
                <small style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>GoPay / ShopeePay</small>
              </button>

              {/* Tab 4: COD */}
              <button
                type="button"
                onClick={() => handlePilihMetode('cod')}
                style={{
                  padding: '0.85rem 0.5rem',
                  borderRadius: '10px',
                  border: activeMetode === 'cod' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  background: activeMetode === 'cod' ? '#f0f9ff' : '#fff',
                  cursor: 'pointer',
                  textAlign: 'center',
                  transition: 'all 0.2s',
                  boxShadow: activeMetode === 'cod' ? '0 2px 8px rgba(2, 132, 199, 0.15)' : 'none'
                }}
              >
                <div style={{ fontSize: '1.6rem', marginBottom: '0.25rem' }}></div>
                <strong style={{ fontSize: '0.9rem', color: activeMetode === 'cod' ? '#0369a1' : 'var(--dark)', display: 'block' }}>COD (Tunai)</strong>
                <small style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Bayar langsung ke kurir</small>
              </button>
            </div>

            {/* KONTEN METODE: 1. QRIS */}
            {activeMetode === 'qris' && (
              <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem', alignItems: 'center' }}>
                  {/* Gambar Kode QR */}
                  <div style={{ textAlign: 'center', background: '#fff', padding: '1rem', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#dc2626', background: '#fee2e2', padding: '2px 8px', borderRadius: '4px', letterSpacing: '1px' }}>
                      {isCustomQrisActive ? 'QRIS MERCHANT PRIBADI' : 'QRIS RESMI BANK INDONESIA (ASPI)'}
                    </span>
                    <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'center' }}>
                      <img
                        src={qrCodeUrl}
                        alt="QR Code QRIS"
                        style={{ width: '220px', height: '220px', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 2px 6px rgba(0,0,0,0.08)', objectFit: 'contain' }}
                      />
                    </div>
                    <p style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--dark)', marginTop: '0.5rem', marginBottom: '2px' }}>
                      OPTIKEXPRESS STORE & LAB
                    </p>
                    <p style={{ fontSize: '0.8rem', color: '#0369a1', fontWeight: 700, margin: '2px 0' }}>
                      NMID: {paymentDetail?.nmid || 'ID1020304050607'}
                    </p>
                    <small style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      ID Transaksi: <code>{transactionId}</code>
                    </small>

                    {/* Tombol Salin String EMVCo */}
                    {paymentDetail?.qris_payload && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(paymentDetail.qris_payload);
                            setCopiedText('qris_string');
                            setTimeout(() => setCopiedText(''), 2500);
                          }}
                          className="btn btn-outline btn-sm"
                          style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        >
                          {copiedText === 'qris_string' ? 'String QRIS Tersalin!' : 'Salin Kode QRIS'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Panduan & Tombol Konfirmasi */}
                  <div>
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0369a1', marginBottom: '0.5rem' }}>
                      Cara Bayar Pakai QRIS:
                    </h4>
                    <ol style={{ fontSize: '0.85rem', color: '#334155', paddingLeft: '1.2rem', lineHeight: '1.6', margin: '0 0 0.75rem 0' }}>
                      <li>Buka aplikasi e-Wallet (<strong>GoPay, OVO, Dana, ShopeePay</strong>) atau Mobile Banking (<strong>BCA, Livin Mandiri, BRImo, BNI</strong>).</li>
                      <li>Pilih menu <strong>Scan / Bayar QR</strong>.</li>
                      <li>Arahkan kamera ke kode QR di samping.</li>
                      <li>Periksa nominal tagihan (<strong>Rp {Number(totalBiaya).toLocaleString('id-ID')}</strong>) lalu masukkan PIN Anda.</li>
                    </ol>

                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                      <a
                        href="gojek://gopay/pay"
                        className="btn btn-outline btn-sm"
                        style={{ borderColor: '#00aa13', color: '#00aa13', fontWeight: 700, fontSize: '0.75rem' }}
                      >
                        Buka GoPay
                      </a>
                      <a
                        href="shopeeid://shopeepay"
                        className="btn btn-outline btn-sm"
                        style={{ borderColor: '#ee4d2d', color: '#ee4d2d', fontWeight: 700, fontSize: '0.75rem' }}
                      >
                        Buka ShopeePay
                      </a>
                    </div>

                    {/* Informasi Deteksi GoPay & Opsi Custom QRIS */}
                    <div style={{ background: '#e0f2fe', padding: '0.75rem', borderRadius: '8px', marginBottom: '0.75rem', borderLeft: '4px solid #0284c7', fontSize: '0.8rem', color: '#0369a1' }}>
                      <p style={{ margin: '0 0 0.35rem 0' }}>
                        <strong>Info Scan GoPay di HP:</strong> Untuk pembayaran sungguhan, gunakan QRIS resmi milik toko. Tombol demo di halaman ini tidak memproses uang.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowCustomQris(!showCustomQris)}
                        style={{ background: 'none', border: 'none', color: '#0369a1', textDecoration: 'underline', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: '0.8rem' }}
                      >
                        {showCustomQris ? 'Sembunyikan Form QRIS Toko' : 'Pasang Gambar QRIS Toko Anda (Opsional)'}
                      </button>

                      {showCustomQris && (
                        <form onSubmit={handleTerapkanCustomQris} style={{ marginTop: '0.5rem', background: '#fff', padding: '0.75rem', borderRadius: '6px', border: '1px solid #bae6fd' }}>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleCustomQrisFileUpload}
                            style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.75rem' }}
                          />
                          <input
                            type="text"
                            placeholder="Atau tautan gambar QRIS (https://...)"
                            value={customQrisInput}
                            onChange={(e) => setCustomQrisInput(e.target.value)}
                            className="form-control"
                            style={{ fontSize: '0.8rem', marginBottom: '0.4rem', padding: '0.3rem 0.5rem' }}
                          />
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button type="submit" className="btn btn-primary btn-sm" style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}>
                              Pasang QRIS
                            </button>
                            {isCustomQrisActive && (
                              <button
                                type="button"
                                onClick={() => { setIsCustomQrisActive(false); setCustomQrisInput(''); handlePilihMetode('qris'); }}
                                className="btn btn-outline btn-sm"
                                style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}
                              >
                                Reset Standar
                              </button>
                            )}
                          </div>
                        </form>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleKonfirmasiBayar}
                      disabled={processingPay}
                      className="btn btn-primary"
                      style={{ width: '100%', padding: '0.75rem', fontSize: '0.95rem', background: 'linear-gradient(135deg, #16a34a, #15803d)', borderColor: '#16a34a', fontWeight: 700 }}
                    >
                      {processingPay ? 'Memverifikasi...' : 'Demo: Tandai Tagihan QRIS LUNAS'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* KONTEN METODE: 2. VIRTUAL ACCOUNT */}
            {activeMetode === 'va' && (
              <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.5rem' }}>Pilih Bank:</p>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                  {['bca_va', 'bni_va', 'bri_va', 'mandiri_va'].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => handlePilihVaBank(b)}
                      style={{
                        padding: '0.4rem 0.85rem',
                        borderRadius: '6px',
                        border: selectedVaBank === b ? '2px solid #0284c7' : '1px solid #cbd5e1',
                        background: selectedVaBank === b ? '#0284c7' : '#fff',
                        color: selectedVaBank === b ? '#fff' : 'var(--dark)',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      {b.replace('_va', '').toUpperCase()} VA
                    </button>
                  ))}
                </div>

                <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '8px', border: '1px solid #cbd5e1', textAlign: 'center', marginBottom: '1rem' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Nomor Virtual Account {selectedVaBank.replace('_va', '').toUpperCase()}:</span>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', margin: '0.5rem 0' }}>
                    <span style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '2px', color: '#0f172a' }}>
                      {vaNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyVa(vaNumber)}
                      className="btn btn-outline btn-sm"
                      style={{ padding: '0.35rem 0.75rem' }}
                    >
                      {copiedText ? 'Tersalin!' : 'Salin'}
                    </button>
                  </div>
                  <small style={{ color: '#64748b' }}>Atas Nama: <strong>OptikExpress - Layanan #{layanan?.nomor_pesanan || id}</strong></small>
                </div>

                <button
                  type="button"
                  onClick={handleKonfirmasiBayar}
                  disabled={processingPay}
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '0.75rem', fontSize: '0.95rem', background: 'linear-gradient(135deg, #16a34a, #15803d)', borderColor: '#16a34a', fontWeight: 700 }}
                >
                  {processingPay ? 'Memverifikasi...' : ' Simulasi: Saya Sudah Transfer ke Virtual Account'}
                </button>
              </div>
            )}

            {/* KONTEN METODE: 3. E-WALLET */}
            {(activeMetode === 'gopay' || activeMetode === 'shopeepay') && (
              <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <span style={{ fontSize: '2.5rem' }}></span>
                <h4 style={{ fontWeight: 800, margin: '0.5rem 0' }}>Pembayaran via GoPay / ShopeePay</h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '420px', margin: '0 auto 1rem auto' }}>
                  Buka aplikasi e-wallet Anda atau lanjutkan alur pembayaran demo di bawah ini.
                </p>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleKonfirmasiBayar}
                    disabled={processingPay}
                    className="btn btn-primary"
                    style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)', borderColor: '#16a34a', fontWeight: 700 }}
                  >
                    {processingPay ? 'Memverifikasi...' : ' Simulasi: Sukses Bayar di GoPay/ShopeePay'}
                  </button>
                </div>
              </div>
            )}

            {/* KONTEN METODE: 4. COD */}
            {activeMetode === 'cod' && (
              <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <span style={{ fontSize: '2.5rem' }}></span>
                <h4 style={{ fontWeight: 800, margin: '0.5rem 0', color: '#166534' }}>Cash on Delivery (Bayar Tunai ke Kurir)</h4>
                <p style={{ fontSize: '0.85rem', color: '#334155', maxWidth: '450px', margin: '0 auto 1rem auto', lineHeight: '1.5' }}>
                  Siapkan uang tunai sebesar <strong>Rp {Number(totalBiaya).toLocaleString('id-ID')}</strong> saat kurir OptikExpress mengantarkan kacamata ke alamat Anda.
                </p>
                <button
                  type="button"
                  onClick={handleKonfirmasiBayar}
                  disabled={processingPay}
                  className="btn btn-primary"
                  style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)', borderColor: '#16a34a', fontWeight: 700 }}
                >
                  {processingPay ? 'Memproses...' : ' Simulasi: Kurir Menerima Uang Tunai (LUNAS)'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* ==================================================================== */}
      {/* RINCIAN KACAMATA & INFORMASI PENJEMPUTAN                             */}
      {/* ==================================================================== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Rincian Kacamata */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ fontSize: '1.1rem' }}>
              Informasi Kacamata & Keluhan
            </h3>
          </div>
          <table style={{ width: '100%', fontSize: '0.95rem' }}>
            <tbody>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)', width: '40%' }}>Jenis Layanan:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 600, textTransform: 'capitalize' }}>
                  {layanan?.jenis_layanan ? layanan.jenis_layanan.replace(/_/g, ' ') : '-'}
                </td>
              </tr>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Model Kacamata:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 600 }}>
                  {layanan?.jenis_kacamata || '-'}
                </td>
              </tr>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)', verticalAlign: 'top' }}>Keluhan:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 500 }}>
                  {layanan?.keluhan || '-'}
                </td>
              </tr>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)', verticalAlign: 'top' }}>Ukuran / Detail:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 500 }}>
                  {layanan?.detail_perbaikan || '-'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Informasi Penjemputan */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ fontSize: '1.1rem' }}>
               Informasi Penjemputan
            </h3>
          </div>
          <table style={{ width: '100%', fontSize: '0.95rem' }}>
            <tbody>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)', width: '40%' }}>Tanggal Jemput:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 600 }}>
                  {layanan?.tanggal_jemput || '-'}
                </td>
              </tr>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)' }}>Waktu Jemput:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 600 }}>
                  {layanan?.jam_jemput || '-'}
                </td>
              </tr>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)', verticalAlign: 'top' }}>Alamat Jemput:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 500 }}>
                  {layanan?.alamat || '-'}
                </td>
              </tr>
              <tr>
                <td style={{ padding: '0.5rem 0', color: 'var(--text-muted)', verticalAlign: 'top' }}>Catatan Kurir:</td>
                <td style={{ padding: '0.5rem 0', fontWeight: 500 }}>
                  {layanan?.keterangan || '-'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* DOKUMENTASI FOTO FISIK KACAMATA & RESEP OPTIK (OPSIONAL)            */}
      {/* ==================================================================== */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 className="card-title" style={{ fontSize: '1.1rem' }}>
              Dokumentasi Foto Fisik Kacamata & Resep Optik
            </h3>
            <small style={{ color: 'var(--text-muted)' }}>
              Media fisik yang dilampirkan saat pengajuan pesanan (Fitur Opsional)
            </small>
          </div>
          {(layanan?.foto_kacamata || layanan?.foto_resep) ? (
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', background: '#dcfce7', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
              Foto Terlampir
            </span>
          ) : (
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
              Foto Tidak Dilampirkan (Opsional)
            </span>
          )}
        </div>

        {(layanan?.foto_kacamata || layanan?.foto_resep) ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem', marginTop: '1rem' }}>
            {/* Foto Kacamata */}
            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
              <strong style={{ fontSize: '0.9rem', color: 'var(--dark)', display: 'block', marginBottom: '0.5rem' }}>
                Foto Fisik Kacamata / Kerusakan
              </strong>
              {layanan?.foto_kacamata ? (
                <div>
                  <img
                    src={getImageUrl(layanan.foto_kacamata)}
                    alt="Foto Fisik Kacamata"
                    onClick={() => setSelectedLightboxImage(getImageUrl(layanan.foto_kacamata))}
                    style={{
                      width: '100%',
                      maxHeight: '220px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      cursor: 'zoom-in',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                    }}
                  />
                  <small style={{ display: 'block', marginTop: '0.5rem', color: '#0369a1', cursor: 'pointer', fontWeight: 600 }} onClick={() => setSelectedLightboxImage(getImageUrl(layanan.foto_kacamata))}>
                    Klik untuk memperbesar gambar
                  </small>
                </div>
              ) : (
                <div style={{ padding: '2.5rem 1rem', background: '#fff', borderRadius: '8px', border: '1px dashed #cbd5e1', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Tidak ada foto fisik kacamata yang dilampirkan (opsional).
                </div>
              )}
            </div>

            {/* Foto Resep Dokter */}
            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
              <strong style={{ fontSize: '0.9rem', color: 'var(--dark)', display: 'block', marginBottom: '0.5rem' }}>
                Foto Resep Dokter / Ukuran Optik
              </strong>
              {layanan?.foto_resep ? (
                <div>
                  <img
                    src={getImageUrl(layanan.foto_resep)}
                    alt="Foto Resep Dokter"
                    onClick={() => setSelectedLightboxImage(getImageUrl(layanan.foto_resep))}
                    style={{
                      width: '100%',
                      maxHeight: '220px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      cursor: 'zoom-in',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                    }}
                  />
                  <small style={{ display: 'block', marginTop: '0.5rem', color: '#0369a1', cursor: 'pointer', fontWeight: 600 }} onClick={() => setSelectedLightboxImage(getImageUrl(layanan.foto_resep))}>
                    Klik untuk memperbesar gambar
                  </small>
                </div>
              ) : (
                <div style={{ padding: '2.5rem 1rem', background: '#fff', borderRadius: '8px', border: '1px dashed #cbd5e1', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Tidak ada foto resep dokter yang dilampirkan (opsional).
                </div>
              )}
            </div>
          </div>
        ) : (
          <div style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1', textAlign: 'center', marginTop: '0.5rem' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
              Pelanggan memilih untuk tidak melampirkan foto kacamata atau resep dokter (opsional).
              Pemeriksaan fisik kacamata dan ukuran lensa akan dikonfirmasi secara langsung oleh teknisi saat kurir menjemput kacamata.
            </p>
          </div>
        )}
      </div>

      {/* Modal Lightbox Preview */}
      {selectedLightboxImage && (
        <div
          onClick={() => setSelectedLightboxImage(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            backdropFilter: 'blur(4px)'
          }}
        >
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }} onClick={(e) => e.stopPropagation()}>
            <img
              src={selectedLightboxImage}
              alt="Zoom Preview"
              style={{ maxWidth: '100%', maxHeight: '85vh', borderRadius: '10px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5)' }}
            />
            <button
              type="button"
              onClick={() => setSelectedLightboxImage(null)}
              style={{
                position: 'absolute',
                top: '-12px',
                right: '-12px',
                background: '#ef4444',
                color: '#fff',
                border: '2px solid #fff',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                fontSize: '18px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
              }}
            >
              X
            </button>
          </div>
        </div>
      )}


    </div>
  );
};

export default DetailLayanan;
