/* ================================================
   SiPusTan — Sistem Perpustakaan Rutan
   Main Script — Vanilla JavaScript
   ================================================ */

/* ============================================================
   1. KONSTANTA & STATE
   ============================================================ */

const STORAGE_KEYS = {
  BUKU: 'sipustan_buku',
  PEMINJAMAN: 'sipustan_peminjaman',
  DARK_MODE: 'sipustan_darkmode',
};

// State sorting tabel
let sortState = {
  buku: { col: null, dir: 'asc' },
  peminjaman: { col: null, dir: 'asc' },
};

// ID peminjaman yang sedang dikembalikan (disimpan sementara)
let currentKembalikanId = null;

/* ============================================================
   2. LOCAL STORAGE HELPERS
   ============================================================ */

/** Ambil data dari localStorage, kembalikan array kosong jika tidak ada */
function getData(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

/** Simpan data ke localStorage */
function setData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

/* ============================================================
   3. UTILITY FUNCTIONS
   ============================================================ */

/** Format tanggal ke DD/MM/YYYY */
function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d)) return '-';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Dapatkan tanggal hari ini dalam format YYYY-MM-DD */
function getTodayStr() {
  return new Date().toISOString().split('T')[0];
}

/** Hitung selisih hari antara dua tanggal (tgl2 - tgl1) */
function selisihHari(tgl1, tgl2) {
  const d1 = new Date(tgl1);
  const d2 = new Date(tgl2);
  const diff = Math.floor((d2 - d1) / (1000 * 60 * 60 * 24));
  return diff;
}

/** Tambah hari ke tanggal */
function tambahHari(dateStr, hari) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + parseInt(hari));
  return d.toISOString().split('T')[0];
}

/** Generate UUID sederhana */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Hitung status peminjaman berdasarkan data */
function hitungStatus(pinjam) {
  if (pinjam.status === 'selesai') return 'selesai';
  const today = getTodayStr();
  if (today > pinjam.jatuhTempo) return 'terlambat';
  return 'dipinjam';
}

/** Badge HTML berdasarkan status */
function badgeStatus(status) {
  const map = {
    dipinjam:  ['badge-dipinjam', 'Dipinjam'],
    selesai:   ['badge-selesai', 'Selesai'],
    terlambat: ['badge-terlambat', 'Terlambat'],
  };
  const [cls, label] = map[status] || ['badge-dipinjam', status];
  return `<span class="badge-status ${cls}">${label}</span>`;
}

/* ============================================================
   4. NOTIFIKASI / ALERT TOAST
   ============================================================ */

/** Tampilkan toast notifikasi */
function showAlert(message, type = 'success', icon = '') {
  const iconMap = {
    success: 'bi-check-circle-fill',
    danger: 'bi-x-circle-fill',
    warning: 'bi-exclamation-triangle-fill',
    info: 'bi-info-circle-fill',
  };
  const iconClass = icon || iconMap[type] || iconMap.info;

  const el = document.createElement('div');
  el.className = `alert-toast ${type}`;
  el.innerHTML = `<i class="bi ${iconClass}" style="font-size:16px;flex-shrink:0"></i><span>${message}</span>`;
  document.getElementById('alertContainer').appendChild(el);

  // Hapus setelah animasi selesai
  setTimeout(() => el.remove(), 4000);
}

/* ============================================================
   5. NAVIGASI / ROUTING
   ============================================================ */

/** Tampilkan halaman tertentu */
function showPage(pageId) {
  // Sembunyikan semua halaman
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  // Tampilkan halaman yang dipilih
  const page = document.getElementById(`page-${pageId}`);
  if (page) page.classList.add('active');

  // Update sidebar active state
  document.querySelectorAll('.sidebar-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === pageId);
  });

  // Refresh konten sesuai halaman
  if (pageId === 'dashboard') renderDashboard();
  if (pageId === 'buku') renderTabelBuku();
  if (pageId === 'peminjaman') renderTabelPeminjaman();
  if (pageId === 'riwayat') renderTabelRiwayat();
}

/* ============================================================
   6. DASHBOARD
   ============================================================ */

/** Render seluruh konten dashboard */
function renderDashboard() {
  const peminjaman = getData(STORAGE_KEYS.PEMINJAMAN);
  const today = getTodayStr();
  const now = new Date();
  const bulanIni = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');

  // Update status dinamis sebelum hitung
  const updated = peminjaman.map(p => ({ ...p, statusLive: hitungStatus(p) }));

  // Stat: dipinjam hari ini
  const dipinjamHariIni = updated.filter(p => p.tglPinjam === today).length;
  // Stat: belum dikembalikan
  const belumKembali = updated.filter(p => p.status !== 'selesai').length;
  // Stat: terlambat
  const terlambat = updated.filter(p => p.statusLive === 'terlambat').length;
  // Stat: total bulan ini
  const totalBulan = updated.filter(p => p.tglPinjam && p.tglPinjam.startsWith(bulanIni)).length;

  document.getElementById('statDipinjamHariIni').textContent = dipinjamHariIni;
  document.getElementById('statBelumKembali').textContent = belumKembali;
  document.getElementById('statTerlambat').textContent = terlambat;
  document.getElementById('statTotalBulan').textContent = totalBulan;

  // Tanggal hari ini
  document.getElementById('todayDate').textContent = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  // Aktivitas terbaru (5 terakhir)
  const recent = [...updated].sort((a, b) => new Date(b.tglPinjam) - new Date(a.tglPinjam)).slice(0, 5);
  const tbody = document.getElementById('tbodyRecent');
  if (recent.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Belum ada aktivitas</td></tr>';
  } else {
    tbody.innerHTML = recent.map(p => `
      <tr>
        <td><strong>${escHtml(p.namaWBP)}</strong></td>
        <td><span style="font-family:var(--font-mono);font-size:12px">${escHtml(p.noReg)}</span></td>
        <td>${escHtml(p.judulBuku)}</td>
        <td>${formatTanggal(p.tglPinjam)}</td>
        <td>${badgeStatus(p.statusLive)}</td>
      </tr>
    `).join('');
  }

  // Overdue alert
  const overdueList = updated.filter(p => p.statusLive === 'terlambat');
  const overdueBox = document.getElementById('overdueAlertBox');
  const overdueUl  = document.getElementById('overdueList');
  const notifDot   = document.getElementById('notifDot');

  if (overdueList.length > 0) {
    overdueBox.style.display = 'block';
    notifDot.style.display = 'block';
    overdueUl.innerHTML = overdueList.map(p => {
      const terlambatHari = selisihHari(p.jatuhTempo, today);
      return `<li><strong>${escHtml(p.namaWBP)}</strong> — <em>${escHtml(p.judulBuku)}</em> (terlambat ${terlambatHari} hari)</li>`;
    }).join('');
  } else {
    overdueBox.style.display = 'none';
    notifDot.style.display = 'none';
  }
}

/* ============================================================
   7. DATA BUKU
   ============================================================ */

/** Reset form modal buku untuk mode tambah */
function resetFormBuku() {
  document.getElementById('bukuId').value = '';
  document.getElementById('bukuKode').value = '';
  document.getElementById('bukuJudul').value = '';
  document.getElementById('bukuPenulis').value = '';
  document.getElementById('bukuKategori').value = '';
  document.getElementById('modalBukuTitle').textContent = 'Tambah Buku';
  // Reset validasi
  ['bukuKode','bukuJudul','bukuPenulis','bukuKategori'].forEach(id => {
    document.getElementById(id).classList.remove('is-invalid');
  });
}

/** Isi form modal buku untuk mode edit */
function editBuku(id) {
  const buku = getData(STORAGE_KEYS.BUKU).find(b => b.id === id);
  if (!buku) return;
  document.getElementById('bukuId').value = buku.id;
  document.getElementById('bukuKode').value = buku.kodeBuku;
  document.getElementById('bukuJudul').value = buku.judul;
  document.getElementById('bukuPenulis').value = buku.penulis;
  document.getElementById('bukuKategori').value = buku.kategori;
  document.getElementById('modalBukuTitle').textContent = 'Edit Buku';
  new bootstrap.Modal(document.getElementById('modalBuku')).show();
}

/** Simpan data buku (tambah atau edit) */
function simpanBuku() {
  // Validasi
  const fields = ['bukuKode', 'bukuJudul', 'bukuPenulis', 'bukuKategori'];
  let valid = true;
  fields.forEach(id => {
    const el = document.getElementById(id);
    if (!el.value.trim()) {
      el.classList.add('is-invalid');
      valid = false;
    } else {
      el.classList.remove('is-invalid');
    }
  });
  if (!valid) return;

  const id = document.getElementById('bukuId').value;
  const buku = getData(STORAGE_KEYS.BUKU);

  const dataBaruBuku = {
    id: id || generateId(),
    kodeBuku: document.getElementById('bukuKode').value.trim().toUpperCase(),
    judul: document.getElementById('bukuJudul').value.trim(),
    penulis: document.getElementById('bukuPenulis').value.trim(),
    kategori: document.getElementById('bukuKategori').value.trim(),
    dipinjam: false, // default tersedia
  };

  if (id) {
    // Mode edit — pertahankan status dipinjam
    const existing = buku.find(b => b.id === id);
    dataBaruBuku.dipinjam = existing ? existing.dipinjam : false;
    const idx = buku.findIndex(b => b.id === id);
    buku[idx] = dataBaruBuku;
    showAlert('Buku berhasil diperbarui!', 'success');
  } else {
    // Cek duplikat kode
    if (buku.find(b => b.kodeBuku === dataBaruBuku.kodeBuku)) {
      showAlert('Kode buku sudah digunakan!', 'danger');
      return;
    }
    buku.push(dataBaruBuku);
    showAlert('Buku berhasil ditambahkan!', 'success');
  }

  setData(STORAGE_KEYS.BUKU, buku);
  bootstrap.Modal.getInstance(document.getElementById('modalBuku')).hide();
  renderTabelBuku();
  updateFilterKategori();
}

/** Hapus buku */
function hapusBuku(id) {
  const peminjaman = getData(STORAGE_KEYS.PEMINJAMAN);
  // Cek apakah buku sedang dipinjam
  const sedangDipinjam = peminjaman.some(p => p.bukuId === id && p.status !== 'selesai');
  if (sedangDipinjam) {
    showAlert('Buku tidak dapat dihapus karena sedang dipinjam!', 'danger');
    return;
  }
  if (!confirm('Hapus buku ini? Data tidak dapat dikembalikan.')) return;
  const buku = getData(STORAGE_KEYS.BUKU).filter(b => b.id !== id);
  setData(STORAGE_KEYS.BUKU, buku);
  showAlert('Buku berhasil dihapus.', 'warning');
  renderTabelBuku();
  updateFilterKategori();
}

/** Render tabel buku dengan filter & sort */
function renderTabelBuku() {
  let buku = getData(STORAGE_KEYS.BUKU);
  const search = document.getElementById('searchBuku')?.value.toLowerCase() || '';
  const kategori = document.getElementById('filterKategoriBuku')?.value || '';

  // Filter
  if (search) {
    buku = buku.filter(b =>
      b.judul.toLowerCase().includes(search) ||
      b.penulis.toLowerCase().includes(search) ||
      b.kodeBuku.toLowerCase().includes(search)
    );
  }
  if (kategori) {
    buku = buku.filter(b => b.kategori === kategori);
  }

  // Sort
  const { col, dir } = sortState.buku;
  if (col) {
    buku.sort((a, b) => {
      const va = (a[col] || '').toLowerCase();
      const vb = (b[col] || '').toLowerCase();
      return dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  }

  const tbody = document.getElementById('tbodyBuku');
  if (buku.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">Tidak ada data buku</td></tr>';
    return;
  }

  tbody.innerHTML = buku.map(b => {
    const statusBadge = b.dipinjam
      ? '<span class="badge-status badge-dipinjam-buku">Dipinjam</span>'
      : '<span class="badge-status badge-tersedia">Tersedia</span>';
    return `
      <tr>
        <td><span style="font-family:var(--font-mono);font-size:12px;font-weight:600">${escHtml(b.kodeBuku)}</span></td>
        <td><strong>${escHtml(b.judul)}</strong></td>
        <td>${escHtml(b.penulis)}</td>
        <td><span style="font-size:12px;padding:3px 8px;border-radius:4px;background:var(--clr-surface2)">${escHtml(b.kategori)}</span></td>
        <td>${statusBadge}</td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn-sm-action btn-action-edit" onclick="editBuku('${b.id}')">
              <i class="bi bi-pencil"></i> Edit
            </button>
            <button class="btn-sm-action btn-action-delete" onclick="hapusBuku('${b.id}')">
              <i class="bi bi-trash3"></i> Hapus
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

/** Update opsi filter kategori dari data buku */
function updateFilterKategori() {
  const buku = getData(STORAGE_KEYS.BUKU);
  const kategoriSet = [...new Set(buku.map(b => b.kategori))].sort();
  const sel = document.getElementById('filterKategoriBuku');
  const current = sel.value;
  sel.innerHTML = '<option value="">Semua Kategori</option>' +
    kategoriSet.map(k => `<option value="${escHtml(k)}" ${k === current ? 'selected' : ''}>${escHtml(k)}</option>`).join('');
}

/* ============================================================
   8. PEMINJAMAN
   ============================================================ */

/** Reset form peminjaman untuk mode tambah */
function resetFormPeminjaman() {
  const today = getTodayStr();
  document.getElementById('pinjamNama').value = '';
  document.getElementById('pinjamNoReg').value = '';
  document.getElementById('pinjamBuku').value = '';
  document.getElementById('pinjamTglPinjam').value = today;
  document.getElementById('pinjamLama').value = '7';
  document.getElementById('pinjamJatuhTempo').value = tambahHari(today, 7);

  // Isi opsi buku yang tersedia
  const buku = getData(STORAGE_KEYS.BUKU).filter(b => !b.dipinjam);
  const sel = document.getElementById('pinjamBuku');
  if (buku.length === 0) {
    sel.innerHTML = '<option value="">-- Tidak ada buku tersedia --</option>';
  } else {
    sel.innerHTML = '<option value="">-- Pilih Buku --</option>' +
      buku.map(b => `<option value="${b.id}">[${escHtml(b.kodeBuku)}] ${escHtml(b.judul)} — ${escHtml(b.penulis)}</option>`).join('');
  }

  // Reset validasi
  ['pinjamNama','pinjamNoReg','pinjamBuku','pinjamLama'].forEach(id => {
    document.getElementById(id).classList.remove('is-invalid');
  });
}

/** Hitung dan isi tanggal jatuh tempo otomatis */
function hitungJatuhTempo() {
  const tglPinjam = document.getElementById('pinjamTglPinjam').value;
  const lama = parseInt(document.getElementById('pinjamLama').value) || 0;
  if (tglPinjam && lama > 0) {
    document.getElementById('pinjamJatuhTempo').value = tambahHari(tglPinjam, lama);
  }
}

/** Simpan data peminjaman */
function simpanPeminjaman() {
  // Validasi
  const fields = [
    { id: 'pinjamNama', msg: 'Nama WBP wajib diisi' },
    { id: 'pinjamNoReg', msg: 'Nomor registrasi wajib diisi' },
    { id: 'pinjamBuku', msg: 'Pilih buku yang dipinjam' },
    { id: 'pinjamLama', msg: 'Lama peminjaman wajib diisi' },
  ];
  let valid = true;
  fields.forEach(f => {
    const el = document.getElementById(f.id);
    if (!el.value.trim()) {
      el.classList.add('is-invalid');
      valid = false;
    } else {
      el.classList.remove('is-invalid');
    }
  });
  if (!valid) return;

  const lama = parseInt(document.getElementById('pinjamLama').value);
  if (lama < 1 || lama > 30) {
    document.getElementById('pinjamLama').classList.add('is-invalid');
    showAlert('Lama peminjaman harus antara 1 sampai 30 hari.', 'warning');
    return;
  }

  const bukuId = document.getElementById('pinjamBuku').value;
  const tglPinjam = document.getElementById('pinjamTglPinjam').value;
  const jatuhTempo = tambahHari(tglPinjam, lama);

  // Ambil info buku
  const buku = getData(STORAGE_KEYS.BUKU);
  const bukuDipilih = buku.find(b => b.id === bukuId);
  if (!bukuDipilih) { showAlert('Buku tidak ditemukan!', 'danger'); return; }

  // Simpan peminjaman
  const peminjaman = getData(STORAGE_KEYS.PEMINJAMAN);
  const newPinjam = {
    id: generateId(),
    namaWBP: document.getElementById('pinjamNama').value.trim(),
    noReg: document.getElementById('pinjamNoReg').value.trim(),
    bukuId: bukuId,
    judulBuku: bukuDipilih.judul,
    kodeBuku: bukuDipilih.kodeBuku,
    tglPinjam: tglPinjam,
    lama: lama,
    jatuhTempo: jatuhTempo,
    status: 'dipinjam',
    tglKembali: null,
    keterlambatan: 0,
    createdAt: new Date().toISOString(),
  };
  peminjaman.push(newPinjam);
  setData(STORAGE_KEYS.PEMINJAMAN, peminjaman);

  // Tandai buku sebagai dipinjam
  const idxBuku = buku.findIndex(b => b.id === bukuId);
  buku[idxBuku].dipinjam = true;
  setData(STORAGE_KEYS.BUKU, buku);

  bootstrap.Modal.getInstance(document.getElementById('modalPeminjaman')).hide();
  showAlert(`Peminjaman berhasil dicatat untuk ${newPinjam.namaWBP}!`, 'success');
  renderTabelPeminjaman();
  renderDashboard();
}

/** Render tabel peminjaman */
function renderTabelPeminjaman() {
  let data = getData(STORAGE_KEYS.PEMINJAMAN);
  const search = document.getElementById('searchPeminjaman')?.value.toLowerCase() || '';
  const statusFilter = document.getElementById('filterStatusPeminjaman')?.value || '';

  // Filter
  if (search) {
    data = data.filter(p =>
      p.namaWBP.toLowerCase().includes(search) ||
      p.noReg.toLowerCase().includes(search) ||
      p.judulBuku.toLowerCase().includes(search)
    );
  }

  // Hitung status live
  data = data.map(p => ({ ...p, statusLive: hitungStatus(p) }));

  if (statusFilter) {
    data = data.filter(p => p.statusLive === statusFilter);
  }

  // Sort
  const { col, dir } = sortState.peminjaman;
  if (col) {
    data.sort((a, b) => {
      const va = (a[col] || '').toLowerCase();
      const vb = (b[col] || '').toLowerCase();
      return dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  } else {
    // Default: terbaru dulu
    data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const tbody = document.getElementById('tbodyPeminjaman');
  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Tidak ada data peminjaman</td></tr>';
    return;
  }

  tbody.innerHTML = data.map(p => {
    const isAktif = p.status !== 'selesai';
    const terlambatHari = p.statusLive === 'terlambat' ? selisihHari(p.jatuhTempo, getTodayStr()) : 0;
    return `
      <tr>
        <td><strong>${escHtml(p.namaWBP)}</strong></td>
        <td><span style="font-family:var(--font-mono);font-size:11px">${escHtml(p.noReg)}</span></td>
        <td>
          <div>${escHtml(p.judulBuku)}</div>
          <div style="font-size:11px;color:var(--clr-text-muted);font-family:var(--font-mono)">${escHtml(p.kodeBuku)}</div>
        </td>
        <td>${formatTanggal(p.tglPinjam)}</td>
        <td>
          <span style="${p.statusLive === 'terlambat' ? 'color:var(--clr-red);font-weight:600' : ''}">${formatTanggal(p.jatuhTempo)}</span>
          ${terlambatHari > 0 ? `<div style="font-size:11px;color:var(--clr-red)">+${terlambatHari} hari</div>` : ''}
        </td>
        <td>${badgeStatus(p.statusLive)}</td>
        <td>
          <div class="d-flex gap-1 flex-wrap">
            ${isAktif ? `<button class="btn-sm-action btn-action-return" onclick="bukaModalKembalikan('${p.id}')">
              <i class="bi bi-arrow-left-circle"></i> Kembalikan
            </button>` : ''}
            <button class="btn-sm-action btn-action-detail" onclick="bukaDetail('${p.id}')">
              <i class="bi bi-eye"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

/* ============================================================
   9. PENGEMBALIAN
   ============================================================ */

/** Buka modal konfirmasi pengembalian */
function bukaModalKembalikan(pinjamId) {
  currentKembalikanId = pinjamId;
  const peminjaman = getData(STORAGE_KEYS.PEMINJAMAN);
  const p = peminjaman.find(x => x.id === pinjamId);
  if (!p) return;

  const today = getTodayStr();
  document.getElementById('kembalikanTgl').value = today;

  // Info peminjaman
  const keterlambatan = selisihHari(p.jatuhTempo, today);
  document.getElementById('kembalikanInfo').innerHTML = `
    <div class="info-row"><span class="info-label">Nama WBP</span><span class="info-value">${escHtml(p.namaWBP)}</span></div>
    <div class="info-row"><span class="info-label">No. Registrasi</span><span class="info-value">${escHtml(p.noReg)}</span></div>
    <div class="info-row"><span class="info-label">Buku</span><span class="info-value">${escHtml(p.judulBuku)}</span></div>
    <div class="info-row"><span class="info-label">Tgl Pinjam</span><span class="info-value">${formatTanggal(p.tglPinjam)}</span></div>
    <div class="info-row"><span class="info-label">Jatuh Tempo</span><span class="info-value">${formatTanggal(p.jatuhTempo)}</span></div>
  `;

  // Tampilkan info keterlambatan jika ada
  const alertEl = document.getElementById('kembalikanKeterlambatan');
  if (keterlambatan > 0) {
    alertEl.style.display = 'block';
    alertEl.textContent = `⚠️ Buku ini terlambat dikembalikan ${keterlambatan} hari dari jatuh tempo.`;
  } else {
    alertEl.style.display = 'none';
  }

  new bootstrap.Modal(document.getElementById('modalKembalikan')).show();
}

/** Update info keterlambatan saat tanggal kembali berubah */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('kembalikanTgl')?.addEventListener('change', function() {
    if (!currentKembalikanId) return;
    const p = getData(STORAGE_KEYS.PEMINJAMAN).find(x => x.id === currentKembalikanId);
    if (!p) return;
    const tglKembali = this.value;
    const keterlambatan = selisihHari(p.jatuhTempo, tglKembali);
    const alertEl = document.getElementById('kembalikanKeterlambatan');
    if (keterlambatan > 0) {
      alertEl.style.display = 'block';
      alertEl.textContent = `⚠️ Buku terlambat dikembalikan ${keterlambatan} hari.`;
    } else {
      alertEl.style.display = 'none';
    }
  });
});

/** Konfirmasi pengembalian buku */
function konfirmasiKembalikan() {
  if (!currentKembalikanId) return;
  const tglKembali = document.getElementById('kembalikanTgl').value;
  if (!tglKembali) { showAlert('Pilih tanggal pengembalian!', 'warning'); return; }

  const peminjaman = getData(STORAGE_KEYS.PEMINJAMAN);
  const idx = peminjaman.findIndex(p => p.id === currentKembalikanId);
  if (idx === -1) return;

  const p = peminjaman[idx];
  const keterlambatan = Math.max(0, selisihHari(p.jatuhTempo, tglKembali));

  // Update data peminjaman
  peminjaman[idx] = {
    ...p,
    status: 'selesai',
    tglKembali: tglKembali,
    keterlambatan: keterlambatan,
  };
  setData(STORAGE_KEYS.PEMINJAMAN, peminjaman);

  // Tandai buku sebagai tersedia lagi
  const buku = getData(STORAGE_KEYS.BUKU);
  const idxBuku = buku.findIndex(b => b.id === p.bukuId);
  if (idxBuku !== -1) {
    buku[idxBuku].dipinjam = false;
    setData(STORAGE_KEYS.BUKU, buku);
  }

  bootstrap.Modal.getInstance(document.getElementById('modalKembalikan')).hide();
  currentKembalikanId = null;

  const msg = keterlambatan > 0
    ? `Buku berhasil dikembalikan (terlambat ${keterlambatan} hari).`
    : `Buku berhasil dikembalikan tepat waktu!`;
  showAlert(msg, keterlambatan > 0 ? 'warning' : 'success');

  renderTabelPeminjaman();
  renderDashboard();
}

/* ============================================================
   10. MODAL DETAIL
   ============================================================ */

/** Buka modal detail peminjaman */
function bukaDetail(pinjamId) {
  const p = getData(STORAGE_KEYS.PEMINJAMAN).find(x => x.id === pinjamId);
  if (!p) return;
  const statusLive = hitungStatus(p);
  const ket = p.keterlambatan || (statusLive === 'terlambat' ? selisihHari(p.jatuhTempo, getTodayStr()) : 0);

  document.getElementById('modalDetailBody').innerHTML = `
    <div class="info-box">
      <div class="info-row"><span class="info-label">Nama WBP</span><span class="info-value">${escHtml(p.namaWBP)}</span></div>
      <div class="info-row"><span class="info-label">No. Registrasi</span><span class="info-value">${escHtml(p.noReg)}</span></div>
      <div class="info-row"><span class="info-label">Kode Buku</span><span class="info-value">${escHtml(p.kodeBuku)}</span></div>
      <div class="info-row"><span class="info-label">Judul Buku</span><span class="info-value">${escHtml(p.judulBuku)}</span></div>
      <div class="info-row"><span class="info-label">Tanggal Pinjam</span><span class="info-value">${formatTanggal(p.tglPinjam)}</span></div>
      <div class="info-row"><span class="info-label">Lama Pinjam</span><span class="info-value">${p.lama} hari</span></div>
      <div class="info-row"><span class="info-label">Jatuh Tempo</span><span class="info-value">${formatTanggal(p.jatuhTempo)}</span></div>
      <div class="info-row"><span class="info-label">Tgl Dikembalikan</span><span class="info-value">${formatTanggal(p.tglKembali)}</span></div>
      <div class="info-row"><span class="info-label">Keterlambatan</span><span class="info-value" style="${ket > 0 ? 'color:var(--clr-red)' : ''}">${ket > 0 ? ket + ' hari' : 'Tidak ada'}</span></div>
      <div class="info-row"><span class="info-label">Status</span><span class="info-value">${badgeStatus(statusLive)}</span></div>
    </div>
  `;
  new bootstrap.Modal(document.getElementById('modalDetail')).show();
}

/* ============================================================
   11. RIWAYAT
   ============================================================ */

/** Dapatkan range tanggal berdasarkan periode */
function getRangePeriode(periode) {
  const now = new Date();
  let start, end;

  if (periode === 'minggu') {
    const day = now.getDay(); // 0=Sun
    const diffToMon = day === 0 ? -6 : 1 - day;
    start = new Date(now);
    start.setDate(now.getDate() + diffToMon);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  } else if (periode === 'bulan') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  } else if (periode === 'bulanLalu') {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end = new Date(now.getFullYear(), now.getMonth(), 0);
  }

  return { start, end };
}

/** Filter data peminjaman berdasarkan periode */
function filterByPeriode(data, periode) {
  if (periode === 'semua') return data;
  const { start, end } = getRangePeriode(periode);
  return data.filter(p => {
    const tgl = new Date(p.tglPinjam);
    return tgl >= start && tgl <= end;
  });
}

/** Render tabel riwayat */
function renderTabelRiwayat() {
  let data = getData(STORAGE_KEYS.PEMINJAMAN);
  const periode = document.getElementById('filterPeriodeRiwayat')?.value || 'semua';
  const statusFilter = document.getElementById('filterStatusRiwayat')?.value || '';
  const search = document.getElementById('searchRiwayat')?.value.toLowerCase() || '';

  // Hitung status live
  data = data.map(p => ({ ...p, statusLive: hitungStatus(p) }));

  // Filter periode
  data = filterByPeriode(data, periode);

  // Filter status
  if (statusFilter) data = data.filter(p => p.statusLive === statusFilter);

  // Filter search
  if (search) {
    data = data.filter(p =>
      p.namaWBP.toLowerCase().includes(search) ||
      p.noReg.toLowerCase().includes(search) ||
      p.judulBuku.toLowerCase().includes(search)
    );
  }

  // Sort terbaru dulu
  data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const tbody = document.getElementById('tbodyRiwayat');
  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4">Tidak ada data untuk periode ini</td></tr>';
    return;
  }

  tbody.innerHTML = data.map(p => {
    const ket = p.keterlambatan || (p.statusLive === 'terlambat' ? selisihHari(p.jatuhTempo, getTodayStr()) : 0);
    return `
      <tr>
        <td><strong>${escHtml(p.namaWBP)}</strong></td>
        <td><span style="font-family:var(--font-mono);font-size:11px">${escHtml(p.noReg)}</span></td>
        <td>${escHtml(p.judulBuku)}</td>
        <td>${formatTanggal(p.tglPinjam)}</td>
        <td>${formatTanggal(p.jatuhTempo)}</td>
        <td>${p.tglKembali ? formatTanggal(p.tglKembali) : '<span class="text-muted">—</span>'}</td>
        <td>${ket > 0 ? `<span style="color:var(--clr-red);font-weight:600">+${ket} hari</span>` : '<span class="text-muted">—</span>'}</td>
        <td>${badgeStatus(p.statusLive)}</td>
      </tr>
    `;
  }).join('');
}

/* ============================================================
   12. EXPORT DATA
   ============================================================ */

/** Export data peminjaman ke Excel atau CSV */
function exportData() {
  const periode = document.getElementById('exportPeriode').value;
  const format = document.getElementById('exportFormat').value;

  let data = getData(STORAGE_KEYS.PEMINJAMAN);
  data = data.map(p => ({ ...p, statusLive: hitungStatus(p) }));
  data = filterByPeriode(data, periode);

  if (data.length === 0) {
    showAlert('Tidak ada data untuk diekspor pada periode ini!', 'warning');
    return;
  }

  const rows = data.map(p => ({
    'Nama WBP': p.namaWBP,
    'No. Registrasi': p.noReg,
    'Kode Buku': p.kodeBuku,
    'Judul Buku': p.judulBuku,
    'Tanggal Pinjam': formatTanggal(p.tglPinjam),
    'Lama Pinjam (hari)': p.lama,
    'Jatuh Tempo': formatTanggal(p.jatuhTempo),
    'Tanggal Kembali': p.tglKembali ? formatTanggal(p.tglKembali) : '-',
    'Keterlambatan (hari)': p.keterlambatan || 0,
    'Status': p.statusLive,
  }));

  const periodeLabel = {
    minggu: 'Minggu-Ini', bulan: 'Bulan-Ini', bulanLalu: 'Bulan-Lalu', semua: 'Semua-Data'
  }[periode] || periode;

  const filename = `SiPusTan_Peminjaman_${periodeLabel}_${getTodayStr()}`;

  if (format === 'csv') {
    exportCSV(rows, filename);
  } else {
    exportXLSX(rows, filename, 'Peminjaman');
  }

  showAlert(`Data berhasil diekspor sebagai ${filename}.${format}!`, 'success');
}

/** Export data buku */
function exportDataBuku() {
  const format = document.getElementById('exportFormatBuku').value;
  const buku = getData(STORAGE_KEYS.BUKU);

  if (buku.length === 0) {
    showAlert('Tidak ada data buku untuk diekspor!', 'warning');
    return;
  }

  const rows = buku.map(b => ({
    'Kode Buku': b.kodeBuku,
    'Judul': b.judul,
    'Penulis': b.penulis,
    'Kategori': b.kategori,
    'Status': b.dipinjam ? 'Dipinjam' : 'Tersedia',
  }));

  const filename = `SiPusTan_Buku_${getTodayStr()}`;
  if (format === 'csv') {
    exportCSV(rows, filename);
  } else {
    exportXLSX(rows, filename, 'Koleksi Buku');
  }
  showAlert(`Data buku berhasil diekspor!`, 'success');
}

/** Export ke CSV */
function exportCSV(rows, filename) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.join(','),
    ...rows.map(r => headers.map(h => `"${String(r[h] || '').replace(/"/g, '""')}"`).join(','))
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${filename}.csv`);
}

/** Export ke XLSX menggunakan SheetJS */
function exportXLSX(rows, filename, sheetName = 'Data') {
  const ws = XLSX.utils.json_to_sheet(rows);
  // Lebar kolom otomatis
  const colWidths = Object.keys(rows[0]).map(k => ({
    wch: Math.max(k.length, ...rows.map(r => String(r[k] || '').length)) + 2
  }));
  ws['!cols'] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

/** Helper download blob */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ============================================================
   13. SORTING TABEL
   ============================================================ */

/** Toggle sort pada kolom tabel */
function toggleSort(table, col) {
  if (sortState[table].col === col) {
    sortState[table].dir = sortState[table].dir === 'asc' ? 'desc' : 'asc';
  } else {
    sortState[table].col = col;
    sortState[table].dir = 'asc';
  }
  if (table === 'buku') renderTabelBuku();
  if (table === 'peminjaman') renderTabelPeminjaman();
}

/* ============================================================
   14. DARK MODE
   ============================================================ */

/** Toggle dark mode */
function toggleDarkMode() {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');
  document.getElementById('darkModeIcon').className = isDark ? 'bi bi-moon-stars-fill' : 'bi bi-sun-fill';
  localStorage.setItem(STORAGE_KEYS.DARK_MODE, isDark ? 'light' : 'dark');
}

/** Load dark mode preference */
function loadDarkMode() {
  const pref = localStorage.getItem(STORAGE_KEYS.DARK_MODE) || 'light';
  document.documentElement.setAttribute('data-theme', pref);
  document.getElementById('darkModeIcon').className = pref === 'dark' ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
}

/* ============================================================
   15. RESET DATA
   ============================================================ */

/** Reset seluruh data aplikasi */
function resetData() {
  const konfirm = document.getElementById('resetKonfirm').value;
  if (konfirm !== 'HAPUS') {
    showAlert('Ketik HAPUS untuk konfirmasi!', 'warning');
    return;
  }
  localStorage.removeItem(STORAGE_KEYS.BUKU);
  localStorage.removeItem(STORAGE_KEYS.PEMINJAMAN);
  document.getElementById('resetKonfirm').value = '';
  bootstrap.Modal.getInstance(document.getElementById('modalReset')).hide();
  showAlert('Semua data berhasil dihapus.', 'danger');
  renderDashboard();
  renderTabelBuku();
  renderTabelPeminjaman();
  renderTabelRiwayat();
  updateFilterKategori();
}

/* ============================================================
   16. SECURITY — XSS Prevention
   ============================================================ */

/** Escape HTML untuk mencegah XSS */
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ============================================================
   17. NOTIFIKASI BUKU TERLAMBAT (Popup)
   ============================================================ */

/** Tampilkan popup notifikasi keterlambatan */
function showNotifOverdue() {
  const peminjaman = getData(STORAGE_KEYS.PEMINJAMAN);
  const today = getTodayStr();
  const overdue = peminjaman
    .filter(p => p.status !== 'selesai' && today > p.jatuhTempo)
    .map(p => ({ ...p, hari: selisihHari(p.jatuhTempo, today) }));

  const body = document.getElementById('modalNotifBody');
  if (overdue.length === 0) {
    body.innerHTML = '<p class="text-muted text-center py-3">Tidak ada buku yang terlambat. 🎉</p>';
  } else {
    body.innerHTML = `
      <p class="mb-3" style="color:var(--clr-red);font-weight:600">${overdue.length} buku melewati jatuh tempo:</p>
      <div class="info-box">
        ${overdue.map(p => `
          <div class="info-row">
            <div>
              <div style="font-weight:600">${escHtml(p.namaWBP)}</div>
              <div style="font-size:12px;color:var(--clr-text-muted)">${escHtml(p.judulBuku)}</div>
            </div>
            <span class="badge-status badge-terlambat">+${p.hari} hari</span>
          </div>
        `).join('')}
      </div>
    `;
  }
  new bootstrap.Modal(document.getElementById('modalNotif')).show();
}

/* ============================================================
   18. INISIALISASI APLIKASI
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {

  /* --- Load dark mode --- */
  loadDarkMode();

  /* --- Navigasi sidebar --- */
  document.querySelectorAll('.sidebar-item').forEach(btn => {
    btn.addEventListener('click', () => showPage(btn.dataset.page));
  });

  /* --- Dark mode toggle --- */
  document.getElementById('darkModeToggle').addEventListener('click', toggleDarkMode);

  /* --- Notifikasi btn --- */
  document.getElementById('notifBtn').addEventListener('click', showNotifOverdue);

  /* --- Sorting: event delegation --- */
  document.addEventListener('click', function (e) {
    const th = e.target.closest('.sortable');
    if (!th) return;
    const col = th.dataset.col;
    const table = th.dataset.table;
    if (col && table) {
      // Reset semua sort icon di tabel yang sama
      th.closest('table').querySelectorAll('.sortable').forEach(el => {
        el.classList.remove('sort-asc', 'sort-desc');
      });
      toggleSort(table, col);
      const dir = sortState[table].dir;
      th.classList.add(dir === 'asc' ? 'sort-asc' : 'sort-desc');
    }
  });

  /* --- Isi data awal demo (optional) --- */
  seedDemoData();

  /* --- Render halaman awal --- */
  showPage('dashboard');
  updateFilterKategori();
});

/* ============================================================
   19. SEED DATA DEMO
   ============================================================ */

/**
 * Isi data contoh jika localStorage masih kosong.
 * Berguna agar aplikasi tidak terlihat kosong saat pertama dibuka.
 */
function seedDemoData() {
  const existingBuku = getData(STORAGE_KEYS.BUKU);
  if (existingBuku.length > 0) return; // Sudah ada data, skip

  const bukuDemo = [
    { id: generateId(), kodeBuku: 'BK-001', judul: 'Laskar Pelangi', penulis: 'Andrea Hirata', kategori: 'Fiksi', dipinjam: false },
    { id: generateId(), kodeBuku: 'BK-002', judul: 'Bumi Manusia', penulis: 'Pramoedya Ananta Toer', kategori: 'Fiksi', dipinjam: false },
    { id: generateId(), kodeBuku: 'BK-003', judul: 'Hukum Pidana Indonesia', penulis: 'Prof. Moeljatno', kategori: 'Hukum', dipinjam: false },
    { id: generateId(), kodeBuku: 'BK-004', judul: 'Mukjizat Al-Quran', penulis: 'M. Quraish Shihab', kategori: 'Agama', dipinjam: false },
    { id: generateId(), kodeBuku: 'BK-005', judul: 'Berani Tidak Disukai', penulis: 'Ichiro Kishimi', kategori: 'Motivasi', dipinjam: false },
    { id: generateId(), kodeBuku: 'BK-006', judul: 'Atomic Habits', penulis: 'James Clear', kategori: 'Motivasi', dipinjam: false },
    { id: generateId(), kodeBuku: 'BK-007', judul: 'Fiqih Kontemporer', penulis: 'Yusuf Al-Qaradawi', kategori: 'Agama', dipinjam: false },
    { id: generateId(), kodeBuku: 'BK-008', judul: 'Dasar-Dasar Pertanian', penulis: 'Tim BBPP', kategori: 'Keterampilan', dipinjam: false },
  ];

  setData(STORAGE_KEYS.BUKU, bukuDemo);

  // Data peminjaman demo
  const today = getTodayStr();
  const kemarin = tambahHari(today, -3);
  const mingguLalu = tambahHari(today, -10);

  const pinjamDemo = [
    {
      id: generateId(),
      namaWBP: 'Budi Santoso',
      noReg: 'REG-2024-001',
      bukuId: bukuDemo[0].id,
      judulBuku: bukuDemo[0].judul,
      kodeBuku: bukuDemo[0].kodeBuku,
      tglPinjam: today,
      lama: 7,
      jatuhTempo: tambahHari(today, 7),
      status: 'dipinjam',
      tglKembali: null,
      keterlambatan: 0,
      createdAt: new Date().toISOString(),
    },
    {
      id: generateId(),
      namaWBP: 'Ahmad Fauzi',
      noReg: 'REG-2024-002',
      bukuId: bukuDemo[2].id,
      judulBuku: bukuDemo[2].judul,
      kodeBuku: bukuDemo[2].kodeBuku,
      tglPinjam: mingguLalu,
      lama: 7,
      jatuhTempo: tambahHari(mingguLalu, 7),
      status: 'dipinjam',
      tglKembali: null,
      keterlambatan: 0,
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
    },
    {
      id: generateId(),
      namaWBP: 'Rahmat Hidayat',
      noReg: 'REG-2024-003',
      bukuId: bukuDemo[4].id,
      judulBuku: bukuDemo[4].judul,
      kodeBuku: bukuDemo[4].kodeBuku,
      tglPinjam: tambahHari(today, -14),
      lama: 7,
      jatuhTempo: tambahHari(today, -7),
      status: 'selesai',
      tglKembali: tambahHari(today, -6),
      keterlambatan: 0,
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
    },
  ];

  // Tandai buku yang dipinjam
  pinjamDemo.forEach(p => {
    if (p.status === 'dipinjam') {
      const idx = bukuDemo.findIndex(b => b.id === p.bukuId);
      if (idx !== -1) bukuDemo[idx].dipinjam = true;
    }
  });

  setData(STORAGE_KEYS.BUKU, bukuDemo);
  setData(STORAGE_KEYS.PEMINJAMAN, pinjamDemo);
}
