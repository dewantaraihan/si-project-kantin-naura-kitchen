(function () {
  'use strict';

  const KEY = {
    users: 'nk_users',
    residents: 'nk_residents',
    menus: 'nk_menus',
    deposits: 'nk_deposits',
    transactions: 'nk_transactions',
    seeded: 'nk_seed_v1'
  };
  const SESI_KEY = 'nk_sesi';
  const BATAS_SALDO_MENIPIS = 25000;
  const SALT = 'naura-kitchen::';
  const PLACEHOLDER_PASSWORD_PENGHUNI = 'Kata sandi untuk masuk';

  const memori = {};
  const pakaiStorage = (function () {
    try {
      const t = '__nk_test__';
      window.localStorage.setItem(t, '1');
      window.localStorage.removeItem(t);
      return true;
    } catch (e) {
      return false;
    }
  })();

  function bacaRaw(k) {
    if (pakaiStorage) return window.localStorage.getItem(k);
    return Object.prototype.hasOwnProperty.call(memori, k) ? memori[k] : null;
  }
  function tulisRaw(k, v) {
    if (pakaiStorage) window.localStorage.setItem(k, v);
    else memori[k] = v;
  }
  function ambil(key) {
    const raw = bacaRaw(key);
    if (!raw) return [];
    try {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }
  function simpan(key, data) {
    tulisRaw(key, JSON.stringify(data));
  }

  function bacaSesi() {
    try {
      const raw = window.sessionStorage.getItem(SESI_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return memori[SESI_KEY] || null;
    }
  }
  function simpanSesi(s) {
    try {
      window.sessionStorage.setItem(SESI_KEY, JSON.stringify(s));
    } catch (e) {
      memori[SESI_KEY] = s;
    }
  }
  function hapusSesi() {
    try {
      window.sessionStorage.removeItem(SESI_KEY);
    } catch (e) {
      delete memori[SESI_KEY];
    }
  }


  const $ = function (id) { return document.getElementById(id); };

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function esc(teks) {
    return String(teks == null ? '' : teks).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function formatWaktu(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  function sekarang() { return formatWaktu(new Date()); }
  function hariIni() { return sekarang().slice(0, 10); }
  function awalBulanIni() { return hariIni().slice(0, 8) + '01'; }

  function waktuHariLalu(hari, jam, menit) {
    const d = new Date();
    d.setDate(d.getDate() - hari);
    d.setHours(jam, menit, 0, 0);
    return formatWaktu(d);
  }
  function waktuMenitLalu(menit) {
    const d = new Date();
    const sejakTengahMalam = d.getHours() * 60 + d.getMinutes();
    return formatWaktu(new Date(Date.now() - Math.min(menit, sejakTengahMalam) * 60000));
  }

  function formatRupiah(n) {
    const v = Math.round(Number(n) || 0);
    const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (v < 0 ? '-' : '') + 'Rp ' + s;
  }
  function formatTanggalID(waktu) {
    const p = String(waktu).slice(0, 10).split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  function ambilJam(waktu) { return String(waktu).slice(11, 19); }
  function formatWaktuID(waktu) { return formatTanggalID(waktu) + ' ' + ambilJam(waktu); }

  function parseBulat(nilai) {
    const teks = String(nilai).trim();
    if (teks === '') return NaN;
    const n = Number(teks);
    return Number.isInteger(n) ? n : NaN;
  }

  async function hashPassword(password) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('crypto-tidak-tersedia');
    }
    const data = new TextEncoder().encode(SALT + password);
    const buf = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(function (b) {
      return b.toString(16).padStart(2, '0');
    }).join('');
  }

  function statusSaldo(saldo) {
    if (saldo < 0) return { kode: 'kasbon', label: 'Kasbon' };
    if (saldo < BATAS_SALDO_MENIPIS) return { kode: 'menipis', label: 'Saldo Menipis' };
    return { kode: 'aman', label: 'Aman' };
  }
  function badgeSaldo(saldo) {
    const s = statusSaldo(saldo);
    return '<span class="badge badge-' + s.kode + '">' + s.label + '</span>';
  }

  function setPesan(el, teks, tipe) {
    if (!teks) {
      el.textContent = '';
      el.hidden = true;
      el.classList.remove('is-error', 'is-success');
      return;
    }
    el.textContent = teks;
    el.classList.toggle('is-error', tipe === 'error');
    el.classList.toggle('is-success', tipe === 'success');
    el.hidden = false;
  }

  function tampilToast(pesan, tipe, durasi) {
    const wadah = $('toast-container');
    const el = document.createElement('div');
    el.className = 'toast toast-' + (tipe || 'info');
    el.textContent = pesan;
    wadah.appendChild(el);
    let selesai = false;
    const hapus = function () {
      if (selesai) return;
      selesai = true;
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 260);
    };
    const timer = setTimeout(hapus, durasi || 3800);
    el.addEventListener('click', function () { clearTimeout(timer); hapus(); });
  }

  let kriptoTersedia = true;

  async function seedJikaPerlu() {
    if (bacaRaw(KEY.seeded)) return;

    const hashes = await Promise.all([
      hashPassword('admin123'),
      hashPassword('penghuni123'),
      hashPassword('dimas123'),
      hashPassword('siti123')
    ]);

    const users = [
      { id: 'usr-admin', username: 'admin', passwordHash: hashes[0], nama: 'Bapak Asep Saiful Anwar', role: 'admin' }
    ];

    const residents = [
      { id: 'res-001', nama: 'Rina Maharani', kamar: 'A-03', kontak: '081234567801', username: 'penghuni', passwordHash: hashes[1], aktif: true },
      { id: 'res-002', nama: 'Dimas Prakoso', kamar: 'B-07', kontak: '081234567802', username: 'dimas', passwordHash: hashes[2], aktif: true },
      { id: 'res-003', nama: 'Siti Nurhaliza', kamar: 'C-11', kontak: '081234567803', username: 'siti', passwordHash: hashes[3], aktif: true }
    ];

    const menus = [
      { id: 'mnu-001', nama: 'Nasi Ayam Goreng', harga: 15000 },
      { id: 'mnu-002', nama: 'Nasi Telur Balado', harga: 12000 },
      { id: 'mnu-003', nama: 'Soto Ayam', harga: 14000 },
      { id: 'mnu-004', nama: 'Mie Goreng Spesial', harga: 13000 },
      { id: 'mnu-005', nama: 'Gado-Gado', harga: 12000 },
      { id: 'mnu-006', nama: 'Es Teh Manis', harga: 4000 }
    ];

    const dep = function (id, resId, nominal, tipe, catatan, waktu) {
      return { id: id, residentId: resId, nominal: nominal, tipe: tipe, catatan: catatan, waktu: waktu };
    };
    const deposits = [
      dep('dep-s01', 'res-001', 150000, 'Saldo Awal', 'Saldo awal', waktuHariLalu(20, 9, 0)),
      dep('dep-s02', 'res-001', 200000, 'Deposit', 'Setoran tunai', waktuHariLalu(9, 16, 30)),
      dep('dep-s03', 'res-002', 100000, 'Saldo Awal', 'Saldo awal', waktuHariLalu(18, 10, 15)),
      dep('dep-s04', 'res-002', 50000, 'Deposit', 'Top-up lewat transfer', waktuHariLalu(7, 19, 5)),
      dep('dep-s05', 'res-003', 75000, 'Saldo Awal', 'Saldo awal', waktuHariLalu(15, 8, 45))
    ];

    const tx = function (id, resId, menuId, porsi, waktu, kasbon) {
      const m = menus.find(function (x) { return x.id === menuId; });
      return {
        id: id, residentId: resId, menuId: m.id, menuNama: m.nama, harga: m.harga,
        porsi: porsi, total: m.harga * porsi, waktu: waktu, kasbon: !!kasbon
      };
    };
    const transactions = [
      tx('trx-s01', 'res-001', 'mnu-001', 2, waktuHariLalu(8, 12, 10)),
      tx('trx-s02', 'res-001', 'mnu-003', 1, waktuHariLalu(6, 12, 40)),
      tx('trx-s03', 'res-001', 'mnu-006', 1, waktuHariLalu(6, 12, 41)),
      tx('trx-s04', 'res-001', 'mnu-004', 2, waktuHariLalu(3, 19, 20)),
      tx('trx-s05', 'res-001', 'mnu-005', 1, waktuHariLalu(1, 12, 5)),
      tx('trx-s06', 'res-001', 'mnu-001', 1, waktuMenitLalu(50)),
      tx('trx-s07', 'res-001', 'mnu-006', 1, waktuMenitLalu(49)),

      tx('trx-s08', 'res-002', 'mnu-002', 2, waktuHariLalu(17, 12, 30)),
      tx('trx-s09', 'res-002', 'mnu-004', 1, waktuHariLalu(14, 13, 0)),
      tx('trx-s10', 'res-002', 'mnu-006', 1, waktuHariLalu(14, 13, 1)),
      tx('trx-s11', 'res-002', 'mnu-001', 2, waktuHariLalu(12, 19, 10)),
      tx('trx-s12', 'res-002', 'mnu-003', 2, waktuHariLalu(5, 12, 20)),
      tx('trx-s13', 'res-002', 'mnu-005', 1, waktuHariLalu(4, 12, 15)),
      tx('trx-s14', 'res-002', 'mnu-001', 1, waktuHariLalu(2, 19, 45)),
      tx('trx-s15', 'res-002', 'mnu-006', 1, waktuHariLalu(1, 15, 30)),
      tx('trx-s16', 'res-002', 'mnu-006', 1, waktuMenitLalu(30)),

      tx('trx-s17', 'res-003', 'mnu-001', 2, waktuHariLalu(13, 12, 25)),
      tx('trx-s18', 'res-003', 'mnu-003', 1, waktuHariLalu(10, 12, 50)),
      tx('trx-s19', 'res-003', 'mnu-004', 2, waktuHariLalu(8, 19, 0)),
      tx('trx-s20', 'res-003', 'mnu-002', 1, waktuHariLalu(3, 12, 35), true),
      tx('trx-s21', 'res-003', 'mnu-005', 1, waktuMenitLalu(15), true)
    ];

    simpan(KEY.users, users);
    simpan(KEY.residents, residents);
    simpan(KEY.menus, menus);
    simpan(KEY.deposits, deposits);
    simpan(KEY.transactions, transactions);
    tulisRaw(KEY.seeded, '1');
  }


  function dalamRentang(waktu, dari, sampai) {
    const tgl = String(waktu).slice(0, 10);
    return (!dari || tgl >= dari) && (!sampai || tgl <= sampai);
  }

  function totalDepositPenghuni(residentId, dari, sampai) {
    return ambil(KEY.deposits).reduce(function (jml, d) {
      return d.residentId === residentId && dalamRentang(d.waktu, dari, sampai) ? jml + d.nominal : jml;
    }, 0);
  }
  function totalKonsumsiPenghuni(residentId, dari, sampai) {
    return ambil(KEY.transactions).reduce(function (jml, t) {
      return t.residentId === residentId && dalamRentang(t.waktu, dari, sampai) ? jml + t.total : jml;
    }, 0);
  }

  function hitungSaldoPenghuni(residentId, sampaiTanggal) {
    return totalDepositPenghuni(residentId, '', sampaiTanggal || '') -
      totalKonsumsiPenghuni(residentId, '', sampaiTanggal || '');
  }

  function petaPenghuni() {
    const peta = {};
    ambil(KEY.residents).forEach(function (r) { peta[r.id] = r; });
    return peta;
  }

  function gabungRiwayat(opsi) {
    const peta = petaPenghuni();
    const hasil = [];
    ambil(KEY.deposits).forEach(function (d) {
      if (opsi.residentId && d.residentId !== opsi.residentId) return;
      if (!dalamRentang(d.waktu, opsi.dari, opsi.sampai)) return;
      hasil.push({
        waktu: d.waktu,
        nama: peta[d.residentId] ? peta[d.residentId].nama : '(dihapus)',
        jenis: 'deposit',
        keterangan: d.tipe === 'Saldo Awal' ? 'Saldo awal' : (d.catatan || 'Setoran deposit'),
        nominal: d.nominal,
        kasbon: false
      });
    });
    ambil(KEY.transactions).forEach(function (t) {
      if (opsi.residentId && t.residentId !== opsi.residentId) return;
      if (!dalamRentang(t.waktu, opsi.dari, opsi.sampai)) return;
      hasil.push({
        waktu: t.waktu,
        nama: peta[t.residentId] ? peta[t.residentId].nama : '(dihapus)',
        jenis: 'konsumsi',
        keterangan: t.menuNama + ' x' + t.porsi,
        nominal: t.total,
        kasbon: !!t.kasbon
      });
    });
    hasil.sort(function (a, b) { return b.waktu.localeCompare(a.waktu); });
    return hasil;
  }

  function badgeJenis(item) {
    if (item.jenis === 'deposit') return '<span class="badge badge-deposit">Deposit</span>';
    return '<span class="badge badge-konsumsi">Konsumsi</span>' +
      (item.kasbon ? ' <span class="badge badge-kasbon">Kasbon</span>' : '');
  }
  function sel_nominal(item) {
    if (item.jenis === 'deposit') {
      return '<td class="text-right nominal-masuk">+ ' + formatRupiah(item.nominal) + '</td>';
    }
    return '<td class="text-right nominal-keluar">- ' + formatRupiah(item.nominal) + '</td>';
  }

  let tabAktif = 'ringkasan';

  function penggunaAdmin() {
    const s = bacaSesi();
    if (!s || s.role !== 'admin') return null;
    return ambil(KEY.users).find(function (u) { return u.id === s.id && u.role === 'admin'; }) || null;
  }
  function penggunaPenghuni() {
    const s = bacaSesi();
    if (!s || s.role !== 'resident') return null;
    return ambil(KEY.residents).find(function (r) { return r.id === s.id && r.aktif; }) || null;
  }

  function wajibAdmin() {
    if (penggunaAdmin()) return true;
    tampilToast('Sesi tidak valid. Silakan masuk kembali.', 'error');
    hapusSesi();
    tampilkanSesi();
    return false;
  }

  function tampilkanSesi() {
    const admin = penggunaAdmin();
    const penghuni = admin ? null : penggunaPenghuni();

    $('login-section').hidden = !!(admin || penghuni);
    $('admin-dashboard').hidden = !admin;
    $('resident-dashboard').hidden = !penghuni;

    if (admin) {
      $('admin-name').textContent = admin.nama;
      if (!$('laporan-dari').value) $('laporan-dari').value = awalBulanIni();
      if (!$('laporan-sampai').value) $('laporan-sampai').value = hariIni();
      pindahTab(tabAktif);
    } else if (penghuni) {
      renderPenghuniPortal();
    } else if (bacaSesi()) {
      hapusSesi();
    }
    window.scrollTo(0, 0);
  }

  async function tanganiLogin(e) {
    e.preventDefault();
    const pesan = $('login-error');
    setPesan(pesan, '');

    const username = $('login-username').value.trim();
    const password = $('login-password').value;
    if (!username || !password) {
      setPesan(pesan, 'Nama pengguna dan kata sandi wajib diisi.', 'error');
      return;
    }

    const tombol = $('btn-login');
    tombol.disabled = true;
    try {
      await siap;
      let hash;
      try {
        hash = await hashPassword(password);
      } catch (err) {
        setPesan(pesan, 'Peramban Anda tidak dapat memeriksa kata sandi dengan aman. Buka aplikasi lewat localhost atau HTTPS.', 'error');
        return;
      }
      const uname = username.toLowerCase();

      const admin = ambil(KEY.users).find(function (u) { return u.username.toLowerCase() === uname; });
      if (admin && admin.passwordHash === hash) {
        simpanSesi({ role: 'admin', id: admin.id });
        tabAktif = 'ringkasan';
        $('login-form').reset();
        tampilkanSesi();
        tampilToast('Selamat datang, ' + admin.nama + '.', 'success');
        return;
      }

      const penghuni = ambil(KEY.residents).find(function (r) { return r.username.toLowerCase() === uname; });
      if (penghuni && penghuni.passwordHash === hash) {
        if (!penghuni.aktif) {
          setPesan(pesan, 'Akun ini sedang tidak aktif. Hubungi pengelola kantin.', 'error');
          return;
        }
        simpanSesi({ role: 'resident', id: penghuni.id });
        $('login-form').reset();
        tampilkanSesi();
        tampilToast('Selamat datang, ' + penghuni.nama + '.', 'success');
        return;
      }

      setPesan(pesan, 'Nama pengguna atau kata sandi salah. Periksa kembali lalu coba lagi.', 'error');
    } finally {
      tombol.disabled = false;
    }
  }

  function keluar() {
    hapusSesi();
    tutupModal();
    resetFormPenghuni();
    resetFormMenu();
    $('form-deposit').reset();
    $('form-transaksi').reset();
    $('transaksi-alert').hidden = true;
    $('form-filter-resident').reset();
    $('laporan-dari').value = '';
    $('laporan-sampai').value = '';
    tabAktif = 'ringkasan';
    $('login-form').reset();
    setPesan($('login-error'), '');
    tampilkanSesi();
    tampilToast('Anda sudah keluar.', 'info');
  }

  function pindahTab(nama) {
    tabAktif = nama;
    document.querySelectorAll('.nav-link[data-tab]').forEach(function (b) {
      const aktif = b.dataset.tab === nama;
      b.classList.toggle('is-active', aktif);
      if (aktif) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-tab-panel]').forEach(function (p) {
      const aktif = p.dataset.tabPanel === nama;
      p.hidden = !aktif;
      p.classList.toggle('is-active', aktif);
    });
    refreshAdmin();
  }

  function refreshAdmin() {
    isiSemuaSelect();
    renderRingkasan();
    renderPenghuni();
    renderDeposit();
    renderMenu();
    renderTransaksi();
    renderLaporan();
    perbaruiPreviewTransaksi();
  }

  function isiSelect(sel, opsi, placeholder) {
    const lama = sel.value;
    sel.innerHTML = '<option value="">' + esc(placeholder) + '</option>' + opsi.map(function (o) {
      return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>';
    }).join('');
    if (opsi.some(function (o) { return o.value === lama; })) sel.value = lama;
  }

  function isiSemuaSelect() {
    const semua = ambil(KEY.residents);
    const aktif = semua.filter(function (r) { return r.aktif; });
    const label = function (r) { return r.nama + ' (Kamar ' + r.kamar + ')'; };
    const opsiAktif = aktif.map(function (r) { return { value: r.id, label: label(r) }; });

    isiSelect($('deposit-penghuni'), opsiAktif, '-- Pilih penghuni --');
    isiSelect($('transaksi-penghuni'), opsiAktif, '-- Pilih penghuni --');
    isiSelect($('laporan-penghuni'), semua.map(function (r) { return { value: r.id, label: label(r) }; }), 'Semua penghuni');
    isiSelect($('transaksi-menu'), ambil(KEY.menus).map(function (m) {
      return { value: m.id, label: m.nama + ' - ' + formatRupiah(m.harga) };
    }), '-- Pilih menu --');
  }

  function renderRingkasan() {
    const residents = ambil(KEY.residents);
    const transaksi = ambil(KEY.transactions);
    const tgl = hariIni();

    $('stat-value-penghuni-aktif').textContent = residents.filter(function (r) { return r.aktif; }).length;
    $('stat-value-total-deposit').textContent = formatRupiah(
      ambil(KEY.deposits).reduce(function (j, d) { return j + d.nominal; }, 0));
    $('stat-value-transaksi-hari-ini').textContent = formatRupiah(
      transaksi.filter(function (t) { return t.waktu.slice(0, 10) === tgl; })
        .reduce(function (j, t) { return j + t.total; }, 0));
    $('stat-value-kasbon').textContent = residents.filter(function (r) {
      return hitungSaldoPenghuni(r.id) < 0;
    }).length;

    const terbaru = gabungRiwayat({ residentId: '', dari: '', sampai: '' }).slice(0, 10);
    $('tbody-aktivitas-terbaru').innerHTML = terbaru.map(function (it) {
      return '<tr><td>' + formatWaktuID(it.waktu) + '</td><td>' + esc(it.nama) + '</td><td>' +
        badgeJenis(it) + '</td><td>' + esc(it.keterangan) + '</td>' + sel_nominal(it) + '</tr>';
    }).join('');
    $('empty-aktivitas-terbaru').hidden = terbaru.length > 0;
  }

  function renderPenghuni() {
    const residents = ambil(KEY.residents);
    $('tbody-penghuni').innerHTML = residents.map(function (r) {
      const saldo = hitungSaldoPenghuni(r.id);
      const st = statusSaldo(saldo);
      return '<tr class="' + (saldo < 0 ? 'row-kasbon' : '') + '">' +
        '<td>' + esc(r.nama) + '</td>' +
        '<td>' + esc(r.kamar) + '</td>' +
        '<td>' + esc(r.kontak || '-') + '</td>' +
        '<td>' + esc(r.username) + '</td>' +
        '<td><span class="badge ' + (r.aktif ? 'badge-aktif' : 'badge-nonaktif') + '">' +
        (r.aktif ? 'Aktif' : 'Nonaktif') + '</span>' +
        (st.kode !== 'aman' ? ' <span class="badge badge-' + st.kode + '">' + st.label + '</span>' : '') + '</td>' +
        '<td class="text-right ' + (saldo < 0 ? 'nominal-minus' : '') + '">' + formatRupiah(saldo) + '</td>' +
        '<td><div class="table-actions">' +
        '<button type="button" class="btn btn-sm btn-edit" data-action="edit-penghuni" data-id="' + esc(r.id) + '">Edit</button>' +
        '<button type="button" class="btn btn-sm btn-hapus" data-action="hapus-penghuni" data-id="' + esc(r.id) + '">Hapus</button>' +
        '<button type="button" class="btn btn-sm btn-detail" data-action="riwayat-penghuni" data-id="' + esc(r.id) + '">Lihat Riwayat</button>' +
        '</div></td></tr>';
    }).join('');
    $('empty-penghuni').hidden = residents.length > 0;
  }

  function resetFormPenghuni() {
    $('form-penghuni').reset();
    $('penghuni-id').value = '';
    $('penghuni-saldo-awal').disabled = false;
    $('penghuni-saldo-awal').value = 0;
    $('penghuni-password').placeholder = PLACEHOLDER_PASSWORD_PENGHUNI;
    $('penghuni-form-title').textContent = 'Tambah penghuni';
    $('btn-simpan-penghuni').textContent = 'Simpan penghuni';
    setPesan($('penghuni-message'), '');
  }

  function mulaiEditPenghuni(id) {
    const r = ambil(KEY.residents).find(function (x) { return x.id === id; });
    if (!r) return;
    $('penghuni-id').value = r.id;
    $('penghuni-nama').value = r.nama;
    $('penghuni-kamar').value = r.kamar;
    $('penghuni-kontak').value = r.kontak || '';
    $('penghuni-username').value = r.username;
    $('penghuni-password').value = '';
    $('penghuni-password').placeholder = 'Kosongkan jika tidak diubah';
    const awal = ambil(KEY.deposits).filter(function (d) {
      return d.residentId === r.id && d.tipe === 'Saldo Awal';
    }).reduce(function (j, d) { return j + d.nominal; }, 0);
    $('penghuni-saldo-awal').value = awal;
    $('penghuni-saldo-awal').disabled = true;
    $('penghuni-aktif').checked = !!r.aktif;
    $('penghuni-form-title').textContent = 'Edit penghuni';
    $('btn-simpan-penghuni').textContent = 'Simpan perubahan';
    setPesan($('penghuni-message'), '');
    $('form-penghuni').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('penghuni-nama').focus();
  }

  async function simpanPenghuni(e) {
    e.preventDefault();
    if (!wajibAdmin()) return;
    const pesan = $('penghuni-message');
    setPesan(pesan, '');

    const id = $('penghuni-id').value;
    const nama = $('penghuni-nama').value.trim();
    const kamar = $('penghuni-kamar').value.trim();
    const kontak = $('penghuni-kontak').value.trim();
    const username = $('penghuni-username').value.trim();
    const password = $('penghuni-password').value;
    const aktif = $('penghuni-aktif').checked;
    const sedangEdit = id !== '';

    if (!nama || !kamar || !username) {
      setPesan(pesan, 'Nama, nomor kamar, dan nama pengguna wajib diisi.', 'error');
      return;
    }
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) {
      setPesan(pesan, 'Nama pengguna 3-30 karakter, hanya huruf, angka, titik, garis bawah, atau strip.', 'error');
      return;
    }
    if (kontak && !/^[0-9+\-\s]{6,20}$/.test(kontak)) {
      setPesan(pesan, 'Kontak hanya boleh berisi angka, spasi, tanda + atau tanda -.', 'error');
      return;
    }
    if (!sedangEdit && password.length < 6) {
      setPesan(pesan, 'Kata sandi minimal 6 karakter.', 'error');
      return;
    }
    if (sedangEdit && password && password.length < 6) {
      setPesan(pesan, 'Kata sandi baru minimal 6 karakter.', 'error');
      return;
    }

    let saldoAwal = 0;
    if (!sedangEdit) {
      const mentah = $('penghuni-saldo-awal').value;
      saldoAwal = mentah === '' ? 0 : parseBulat(mentah);
      if (!Number.isFinite(saldoAwal) || saldoAwal < 0) {
        setPesan(pesan, 'Saldo awal harus berupa angka bulat 0 atau lebih.', 'error');
        return;
      }
    }

    const uname = username.toLowerCase();
    const residents = ambil(KEY.residents);
    const bentrok = ambil(KEY.users).some(function (u) { return u.username.toLowerCase() === uname; }) ||
      residents.some(function (r) { return r.id !== id && r.username.toLowerCase() === uname; });
    if (bentrok) {
      setPesan(pesan, 'Nama pengguna sudah dipakai. Pilih nama pengguna lain.', 'error');
      return;
    }

    const tombol = $('btn-simpan-penghuni');
    tombol.disabled = true;
    try {
      let hash = '';
      if (password) {
        try {
          hash = await hashPassword(password);
        } catch (err) {
          setPesan(pesan, 'Kata sandi tidak dapat diamankan di peramban ini. Buka aplikasi lewat localhost atau HTTPS.', 'error');
          return;
        }
      }
      if (!wajibAdmin()) return;

      if (sedangEdit) {
        const r = residents.find(function (x) { return x.id === id; });
        if (!r) {
          setPesan(pesan, 'Data penghuni tidak ditemukan.', 'error');
          return;
        }
        r.nama = nama;
        r.kamar = kamar;
        r.kontak = kontak;
        r.username = username;
        r.aktif = aktif;
        if (hash) r.passwordHash = hash;
        simpan(KEY.residents, residents);
        tampilToast('Data ' + nama + ' berhasil diperbarui.', 'success');
      } else {
        const baru = {
          id: uid('res'), nama: nama, kamar: kamar, kontak: kontak,
          username: username, passwordHash: hash, aktif: aktif
        };
        residents.push(baru);
        simpan(KEY.residents, residents);
        if (saldoAwal > 0) {
          const deposits = ambil(KEY.deposits);
          deposits.push({
            id: uid('dep'), residentId: baru.id, nominal: saldoAwal,
            tipe: 'Saldo Awal', catatan: 'Saldo awal', waktu: sekarang()
          });
          simpan(KEY.deposits, deposits);
        }
        tampilToast(nama + ' berhasil ditambahkan.', 'success');
      }
      resetFormPenghuni();
      refreshAdmin();
    } finally {
      tombol.disabled = false;
    }
  }

  function hapusPenghuni(id) {
    if (!wajibAdmin()) return;
    const r = ambil(KEY.residents).find(function (x) { return x.id === id; });
    if (!r) return;
    const saldo = hitungSaldoPenghuni(id);
    if (saldo < 0) {
      tampilToast(r.nama + ' masih memiliki kasbon ' + formatRupiah(Math.abs(saldo)) +
        '. Lunasi lewat menu Tambah Saldo sebelum menghapus.', 'error', 5500);
      return;
    }
    const ok = window.confirm('Hapus penghuni "' + r.nama + '"?\nSeluruh riwayat deposit dan transaksi milik penghuni ini ikut terhapus dan tidak dapat dikembalikan.');
    if (!ok) return;

    simpan(KEY.residents, ambil(KEY.residents).filter(function (x) { return x.id !== id; }));
    simpan(KEY.deposits, ambil(KEY.deposits).filter(function (x) { return x.residentId !== id; }));
    simpan(KEY.transactions, ambil(KEY.transactions).filter(function (x) { return x.residentId !== id; }));
    if ($('penghuni-id').value === id) resetFormPenghuni();
    refreshAdmin();
    tampilToast(r.nama + ' sudah dihapus.', 'success');
  }

  function renderDeposit() {
    const peta = petaPenghuni();
    const daftar = ambil(KEY.deposits).slice().sort(function (a, b) { return b.waktu.localeCompare(a.waktu); });
    $('tbody-deposit').innerHTML = daftar.map(function (d) {
      return '<tr><td>' + formatTanggalID(d.waktu) + '</td><td>' + ambilJam(d.waktu) + '</td>' +
        '<td>' + esc(peta[d.residentId] ? peta[d.residentId].nama : '(dihapus)') + '</td>' +
        '<td class="text-right nominal-masuk">' + formatRupiah(d.nominal) + '</td>' +
        '<td>' + esc(d.catatan || '-') + '</td></tr>';
    }).join('');
    $('empty-deposit').hidden = daftar.length > 0;
  }

  function simpanDeposit(e) {
    e.preventDefault();
    if (!wajibAdmin()) return;
    const pesan = $('deposit-message');
    setPesan(pesan, '');

    const residentId = $('deposit-penghuni').value;
    const nominal = parseBulat($('deposit-nominal').value);
    const catatan = $('deposit-catatan').value.trim();

    const r = ambil(KEY.residents).find(function (x) { return x.id === residentId && x.aktif; });
    if (!r) {
      setPesan(pesan, 'Pilih penghuni terlebih dahulu.', 'error');
      return;
    }
    if (!Number.isFinite(nominal) || nominal <= 0) {
      setPesan(pesan, 'Nominal harus berupa angka bulat lebih dari 0.', 'error');
      return;
    }

    const deposits = ambil(KEY.deposits);
    deposits.push({
      id: uid('dep'), residentId: r.id, nominal: nominal,
      tipe: 'Deposit', catatan: catatan, waktu: sekarang()
    });
    simpan(KEY.deposits, deposits);

    $('form-deposit').reset();
    refreshAdmin();
    tampilToast('Saldo ' + r.nama + ' bertambah ' + formatRupiah(nominal) +
      '. Saldo sekarang ' + formatRupiah(hitungSaldoPenghuni(r.id)) + '.', 'success', 5000);
  }


  function renderMenu() {
    const menus = ambil(KEY.menus);
    $('tbody-menu').innerHTML = menus.map(function (m) {
      return '<tr><td>' + esc(m.nama) + '</td><td class="text-right">' + formatRupiah(m.harga) + '</td>' +
        '<td><div class="table-actions">' +
        '<button type="button" class="btn btn-sm btn-edit" data-action="edit-menu" data-id="' + esc(m.id) + '">Edit</button>' +
        '<button type="button" class="btn btn-sm btn-hapus" data-action="hapus-menu" data-id="' + esc(m.id) + '">Hapus</button>' +
        '</div></td></tr>';
    }).join('');
    $('empty-menu').hidden = menus.length > 0;
  }

  function resetFormMenu() {
    $('form-menu').reset();
    $('menu-id').value = '';
    $('menu-form-title').textContent = 'Tambah menu';
    $('btn-simpan-menu').textContent = 'Simpan menu';
    setPesan($('menu-message'), '');
  }

  function mulaiEditMenu(id) {
    const m = ambil(KEY.menus).find(function (x) { return x.id === id; });
    if (!m) return;
    $('menu-id').value = m.id;
    $('menu-nama').value = m.nama;
    $('menu-harga').value = m.harga;
    $('menu-form-title').textContent = 'Edit menu';
    $('btn-simpan-menu').textContent = 'Simpan perubahan';
    setPesan($('menu-message'), '');
    $('form-menu').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('menu-nama').focus();
  }

  function simpanMenu(e) {
    e.preventDefault();
    if (!wajibAdmin()) return;
    const pesan = $('menu-message');
    setPesan(pesan, '');

    const id = $('menu-id').value;
    const nama = $('menu-nama').value.trim();
    const harga = parseBulat($('menu-harga').value);

    if (!nama) {
      setPesan(pesan, 'Nama menu wajib diisi.', 'error');
      return;
    }
    if (!Number.isFinite(harga) || harga <= 0) {
      setPesan(pesan, 'Harga harus berupa angka bulat lebih dari 0.', 'error');
      return;
    }

    const menus = ambil(KEY.menus);
    const kembar = menus.some(function (m) {
      return m.id !== id && m.nama.toLowerCase() === nama.toLowerCase();
    });
    if (kembar) {
      setPesan(pesan, 'Nama menu sudah ada. Gunakan nama lain atau ubah menu yang sudah ada.', 'error');
      return;
    }

    if (id) {
      const m = menus.find(function (x) { return x.id === id; });
      if (!m) {
        setPesan(pesan, 'Menu tidak ditemukan.', 'error');
        return;
      }
      m.nama = nama;
      m.harga = harga;
      tampilToast('Menu "' + nama + '" berhasil diperbarui.', 'success');
    } else {
      menus.push({ id: uid('mnu'), nama: nama, harga: harga });
      tampilToast('Menu "' + nama + '" berhasil ditambahkan.', 'success');
    }
    simpan(KEY.menus, menus);
    resetFormMenu();
    refreshAdmin();
  }

  function hapusMenu(id) {
    if (!wajibAdmin()) return;
    const m = ambil(KEY.menus).find(function (x) { return x.id === id; });
    if (!m) return;
    const ok = window.confirm('Hapus menu "' + m.nama + '"?\nRiwayat transaksi lama tetap tersimpan.');
    if (!ok) return;
    simpan(KEY.menus, ambil(KEY.menus).filter(function (x) { return x.id !== id; }));
    if ($('menu-id').value === id) resetFormMenu();
    refreshAdmin();
    tampilToast('Menu "' + m.nama + '" sudah dihapus.', 'success');
  }


  function perbaruiPreviewTransaksi() {
    const residentId = $('transaksi-penghuni').value;
    const preview = $('preview-saldo');
    if (residentId) {
      const saldo = hitungSaldoPenghuni(residentId);
      preview.textContent = formatRupiah(saldo);
      preview.classList.toggle('is-negative', saldo < 0);
    } else {
      preview.textContent = formatRupiah(0);
      preview.classList.remove('is-negative');
    }

    const menu = ambil(KEY.menus).find(function (m) { return m.id === $('transaksi-menu').value; });
    const porsi = parseBulat($('transaksi-porsi').value);
    const total = menu && Number.isFinite(porsi) && porsi > 0 ? menu.harga * porsi : 0;
    $('transaksi-total').textContent = formatRupiah(total);
  }

  function renderTransaksi() {
    const tgl = hariIni();
    const peta = petaPenghuni();
    const daftar = ambil(KEY.transactions).filter(function (t) {
      return t.waktu.slice(0, 10) === tgl;
    }).sort(function (a, b) { return b.waktu.localeCompare(a.waktu); });

    $('tbody-transaksi').innerHTML = daftar.map(function (t) {
      return '<tr class="' + (t.kasbon ? 'row-kasbon' : '') + '">' +
        '<td>' + ambilJam(t.waktu) + '</td>' +
        '<td>' + esc(peta[t.residentId] ? peta[t.residentId].nama : '(dihapus)') + '</td>' +
        '<td>' + esc(t.menuNama) + '</td>' +
        '<td class="text-right">' + t.porsi + '</td>' +
        '<td class="text-right nominal-keluar">' + formatRupiah(t.total) + '</td>' +
        '<td>' + (t.kasbon ? '<span class="badge badge-kasbon">Kasbon</span>' : '<span class="badge badge-aman">Lunas</span>') + '</td></tr>';
    }).join('');
    $('empty-transaksi').hidden = daftar.length > 0;
  }

  function simpanTransaksi(e) {
    e.preventDefault();
    if (!wajibAdmin()) return;
    const alertEl = $('transaksi-alert');
    alertEl.hidden = true;
    alertEl.textContent = '';

    const residentId = $('transaksi-penghuni').value;
    const menuId = $('transaksi-menu').value;
    const porsi = parseBulat($('transaksi-porsi').value);
    const izinKasbon = $('transaksi-kasbon').checked;

    const r = ambil(KEY.residents).find(function (x) { return x.id === residentId && x.aktif; });
    const m = ambil(KEY.menus).find(function (x) { return x.id === menuId; });

    if (!r) {
      tampilkanAlertTransaksi('Pilih penghuni terlebih dahulu.');
      return;
    }
    if (!m) {
      tampilkanAlertTransaksi('Pilih menu makanan terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(porsi) || porsi < 1 || porsi > 99) {
      tampilkanAlertTransaksi('Jumlah porsi harus berupa angka bulat antara 1 dan 99.');
      return;
    }

    const total = m.harga * porsi;
    const saldoSebelum = hitungSaldoPenghuni(r.id);
    const saldoSesudah = saldoSebelum - total;
    const jadiKasbon = saldoSesudah < 0;

    if (jadiKasbon && !izinKasbon) {
      const kurang = total - Math.max(saldoSebelum, 0);
      const teks = 'Transaksi ditolak: saldo ' + r.nama + ' tidak cukup. Sisa saldo ' + formatRupiah(saldoSebelum) +
        ', total belanja ' + formatRupiah(total) + ', kurang ' + formatRupiah(kurang) +
        '. Tambah saldo dahulu, atau centang "Izinkan kasbon jika saldo kurang".';
      tampilkanAlertTransaksi(teks);
      tampilToast('Saldo tidak cukup. Transaksi ditolak.', 'error', 4500);
      return;
    }

    const transaksi = ambil(KEY.transactions);
    transaksi.push({
      id: uid('trx'), residentId: r.id, menuId: m.id, menuNama: m.nama, harga: m.harga,
      porsi: porsi, total: total, waktu: sekarang(), kasbon: jadiKasbon
    });
    simpan(KEY.transactions, transaksi);

    $('transaksi-menu').value = '';
    $('transaksi-porsi').value = 1;
    $('transaksi-kasbon').checked = false;
    refreshAdmin();

    if (jadiKasbon) {
      tampilToast('Transaksi dicatat sebagai KASBON. Saldo ' + r.nama + ' sekarang ' + formatRupiah(saldoSesudah) + '.', 'warning', 5500);
    } else {
      tampilToast('Transaksi ' + formatRupiah(total) + ' untuk ' + r.nama + ' tercatat. Sisa saldo ' + formatRupiah(saldoSesudah) + '.', 'success', 4500);
    }
  }

  function tampilkanAlertTransaksi(teks) {
    const el = $('transaksi-alert');
    el.textContent = teks;
    el.hidden = false;
  }

  function renderLaporan() {
    const dari = $('laporan-dari').value;
    const sampai = $('laporan-sampai').value;
    const residentId = $('laporan-penghuni').value;
    const pesan = $('laporan-message');

    if (dari && sampai && dari > sampai) {
      setPesan(pesan, 'Tanggal "Dari" tidak boleh lebih besar dari tanggal "Sampai".', 'error');
      return false;
    }
    setPesan(pesan, '');

    const residents = ambil(KEY.residents).filter(function (r) { return !residentId || r.id === residentId; });
    const terpilih = residents.length === 1 && residentId ? residents[0].nama : 'Semua penghuni';

    $('laporan-periode').textContent = 'Periode: ' + (dari ? formatTanggalID(dari) : 'awal pencatatan') +
      ' s.d. ' + (sampai ? formatTanggalID(sampai) : 'hari ini') + '. Penghuni: ' + terpilih +
      '. Saldo akhir dihitung dari seluruh deposit dikurangi seluruh konsumsi sampai akhir periode. Dicetak: ' +
      formatWaktuID(sekarang()) + '.';

    let jmlDeposit = 0;
    let jmlKonsumsi = 0;
    let jmlSaldo = 0;
    const baris = residents.map(function (r) {
      const td = totalDepositPenghuni(r.id, dari, sampai);
      const tk = totalKonsumsiPenghuni(r.id, dari, sampai);
      const sa = hitungSaldoPenghuni(r.id, sampai);
      jmlDeposit += td;
      jmlKonsumsi += tk;
      jmlSaldo += sa;
      return '<tr class="' + (sa < 0 ? 'row-kasbon' : '') + '">' +
        '<td>' + esc(r.nama) + '</td><td>' + esc(r.kamar) + '</td>' +
        '<td class="text-right nominal-masuk">' + formatRupiah(td) + '</td>' +
        '<td class="text-right nominal-keluar">' + formatRupiah(tk) + '</td>' +
        '<td class="text-right ' + (sa < 0 ? 'nominal-minus' : '') + '">' + formatRupiah(sa) + '</td>' +
        '<td>' + badgeSaldo(sa) + '</td></tr>';
    });
    if (baris.length > 1) {
      baris.push('<tr><td colspan="2"><strong>Total</strong></td>' +
        '<td class="text-right"><strong>' + formatRupiah(jmlDeposit) + '</strong></td>' +
        '<td class="text-right"><strong>' + formatRupiah(jmlKonsumsi) + '</strong></td>' +
        '<td class="text-right"><strong>' + formatRupiah(jmlSaldo) + '</strong></td><td></td></tr>');
    }
    $('tbody-rekap-saldo').innerHTML = baris.join('');
    $('empty-rekap-saldo').hidden = residents.length > 0;

    const riwayat = gabungRiwayat({ residentId: residentId, dari: dari, sampai: sampai });
    $('tbody-riwayat-terfilter').innerHTML = riwayat.map(function (it) {
      return '<tr><td>' + formatWaktuID(it.waktu) + '</td><td>' + esc(it.nama) + '</td><td>' +
        badgeJenis(it) + '</td><td>' + esc(it.keterangan) + '</td>' + sel_nominal(it) + '</tr>';
    }).join('');
    $('empty-riwayat-terfilter').hidden = riwayat.length > 0;
    return true;
  }

  function renderPenghuniPortal() {
    const r = penggunaPenghuni();
    if (!r) {
      hapusSesi();
      tampilkanSesi();
      return;
    }

    $('resident-name').textContent = r.nama;
    $('resident-room').textContent = r.kamar;

    const saldo = hitungSaldoPenghuni(r.id);
    const st = statusSaldo(saldo);
    $('resident-balance').textContent = formatRupiah(saldo);
    const badge = $('resident-status');
    badge.dataset.status = st.kode;
    badge.textContent = st.label;
    const catatan = {
      aman: 'Saldo Anda mencukupi untuk jajan di Kantin Naura\'s Kitchen.',
      menipis: 'Saldo Anda hampir habis. Hubungi pengelola untuk menambah deposit.',
      kasbon: 'Saldo Anda minus ' + formatRupiah(Math.abs(saldo)) + '. Mohon segera lunasi dengan menambah deposit.'
    };
    $('resident-status-note').textContent = catatan[st.kode];

    const dari = $('resident-dari').value;
    const sampai = $('resident-sampai').value;
    if (dari && sampai && dari > sampai) {
      tampilToast('Tanggal "Dari" tidak boleh lebih besar dari tanggal "Sampai".', 'warning');
      return;
    }

    const deposit = ambil(KEY.deposits).filter(function (d) {
      return d.residentId === r.id && dalamRentang(d.waktu, dari, sampai);
    }).sort(function (a, b) { return b.waktu.localeCompare(a.waktu); });
    $('tbody-resident-deposit').innerHTML = deposit.map(function (d) {
      return '<tr><td>' + formatTanggalID(d.waktu) + '</td><td>' + ambilJam(d.waktu) + '</td>' +
        '<td class="text-right nominal-masuk">' + formatRupiah(d.nominal) + '</td>' +
        '<td>' + esc(d.catatan || '-') + '</td></tr>';
    }).join('');
    $('empty-resident-deposit').hidden = deposit.length > 0;

    const transaksi = ambil(KEY.transactions).filter(function (t) {
      return t.residentId === r.id && dalamRentang(t.waktu, dari, sampai);
    }).sort(function (a, b) { return b.waktu.localeCompare(a.waktu); });
    $('tbody-resident-transaksi').innerHTML = transaksi.map(function (t) {
      return '<tr class="' + (t.kasbon ? 'row-kasbon' : '') + '"><td>' + formatTanggalID(t.waktu) + '</td><td>' + ambilJam(t.waktu) + '</td>' +
        '<td>' + esc(t.menuNama) + (t.kasbon ? ' <span class="badge badge-kasbon">Kasbon</span>' : '') + '</td>' +
        '<td class="text-right">' + t.porsi + '</td>' +
        '<td class="text-right nominal-keluar">' + formatRupiah(t.total) + '</td></tr>';
    }).join('');
    $('empty-resident-transaksi').hidden = transaksi.length > 0;
  }


  let elemenSebelumModal = null;

  function bukaModalRiwayat(id) {
    if (!wajibAdmin()) return;
    const r = ambil(KEY.residents).find(function (x) { return x.id === id; });
    if (!r) return;

    $('modal-riwayat-title').textContent = 'Riwayat ' + r.nama;
    $('modal-riwayat-nama').textContent = r.nama;
    $('modal-riwayat-kamar').textContent = r.kamar;
    $('modal-riwayat-saldo').textContent = formatRupiah(hitungSaldoPenghuni(r.id));

    const riwayat = gabungRiwayat({ residentId: r.id, dari: '', sampai: '' });
    $('tbody-modal-riwayat').innerHTML = riwayat.map(function (it) {
      return '<tr><td>' + formatWaktuID(it.waktu) + '</td><td>' + badgeJenis(it) + '</td><td>' +
        esc(it.keterangan) + '</td>' + sel_nominal(it) + '</tr>';
    }).join('');
    $('empty-modal-riwayat').hidden = riwayat.length > 0;

    elemenSebelumModal = document.activeElement;
    $('modal-riwayat').hidden = false;
    document.body.style.overflow = 'hidden';
    $('btn-tutup-modal').focus();
  }

  function tutupModal() {
    const modal = $('modal-riwayat');
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (elemenSebelumModal && typeof elemenSebelumModal.focus === 'function') {
      elemenSebelumModal.focus();
    }
    elemenSebelumModal = null;
  }

   
  function pasangEvent() {
    $('login-form').addEventListener('submit', tanganiLogin);

    document.addEventListener('click', function (e) {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      const aksi = el.dataset.action;
      if (aksi === 'logout') keluar();
      else if (aksi === 'tutup-modal') tutupModal();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') tutupModal();
    });

    document.querySelectorAll('.nav-link[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!wajibAdmin()) return;
        pindahTab(btn.dataset.tab);
        window.scrollTo(0, 0);
      });
    });


    $('form-penghuni').addEventListener('submit', simpanPenghuni);
    $('btn-batal-penghuni').addEventListener('click', resetFormPenghuni);
    $('tbody-penghuni').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      if (btn.dataset.action === 'edit-penghuni') mulaiEditPenghuni(id);
      else if (btn.dataset.action === 'hapus-penghuni') hapusPenghuni(id);
      else if (btn.dataset.action === 'riwayat-penghuni') bukaModalRiwayat(id);
    });


    $('form-deposit').addEventListener('submit', simpanDeposit);


    $('form-menu').addEventListener('submit', simpanMenu);
    $('btn-batal-menu').addEventListener('click', resetFormMenu);
    $('tbody-menu').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'edit-menu') mulaiEditMenu(btn.dataset.id);
      else if (btn.dataset.action === 'hapus-menu') hapusMenu(btn.dataset.id);
    });


    $('form-transaksi').addEventListener('submit', simpanTransaksi);
    ['transaksi-penghuni', 'transaksi-menu', 'transaksi-porsi', 'transaksi-kasbon'].forEach(function (id) {
      const ev = id === 'transaksi-porsi' ? 'input' : 'change';
      $(id).addEventListener(ev, function () {
        $('transaksi-alert').hidden = true;
        perbaruiPreviewTransaksi();
      });
    });


    $('form-filter-laporan').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!wajibAdmin()) return;
      if (renderLaporan()) tampilToast('Rekap berhasil ditampilkan.', 'success', 2200);
    });
    $('btn-cetak-laporan').addEventListener('click', function () {
      if (!wajibAdmin()) return;
      if (renderLaporan()) window.print();
    });


    $('form-filter-resident').addEventListener('submit', function (e) {
      e.preventDefault();
      renderPenghuniPortal();
    });
    $('btn-reset-filter-resident').addEventListener('click', function () {
      $('form-filter-resident').reset();
      renderPenghuniPortal();
    });
  }


  const siap = (async function () {
    try {
      await seedJikaPerlu();
    } catch (err) {
      kriptoTersedia = false;
      console.error('Gagal menyiapkan data awal:', err);
    }
  })();

  pasangEvent();
  siap.then(function () {
    if (!kriptoTersedia) {
      setPesan($('login-error'), 'Data awal tidak dapat disiapkan karena peramban tidak mendukung enkripsi kata sandi. Buka aplikasi lewat localhost atau HTTPS.', 'error');
      return;
    }
    tampilkanSesi();
  });
})();
