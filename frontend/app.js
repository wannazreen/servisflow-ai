/* ServisFlow AI — papan pemuka (Team NexaTech)
 * Frontend: HTML/CSS/JS sahaja, bercakap dengan webhook n8n.
 * Logik API kekal sama seperti versi sebelum ini.
 */

const CONFIG = {
  API_BASE: 'https://n8n.demoappchat.com/webhook',
  ENDPOINTS: {
    submit: '/servisflow/enquiry',
    list: '/servisflow/enquiries',
    update: '/servisflow/update'
  }
};

const KEY_STORAGE = 'servisflow_api_key';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function getKey() { return sessionStorage.getItem(KEY_STORAGE) || ''; }
function setKey(value) { sessionStorage.setItem(KEY_STORAGE, value); }
function clearKey() { sessionStorage.removeItem(KEY_STORAGE); }

function showGate() {
  $('#gateBackdrop').classList.remove('hidden');
  setTimeout(() => $('#gateKey').focus(), 80);
}
function hideGate() { $('#gateBackdrop').classList.add('hidden'); }

const state = {
  items: [],
  stats: null,
  selected: null,
  loaded: false
};

/* ---------- Pembantu ---------- */

function toast(message, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = message;
  $('#toastStack').appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

async function api(path, { method = 'GET', body } = {}) {
  const key = getKey();
  if (!key) { showGate(); throw new Error('Kunci akses diperlukan.'); }

  const res = await fetch(CONFIG.API_BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-api-key': key },
    body: body ? JSON.stringify(body) : undefined
  });

  let data = null;
  try { data = await res.json(); } catch (_) { data = null; }

  if (!res.ok) {
    const detail = data && (data.ralat || data.mesej || data.errors);
    const msg = Array.isArray(detail) ? detail.join(' ') : (detail || 'Ralat tidak diketahui.');
    if (res.status === 401) {
      clearKey();
      showGate();
      throw new Error('Kunci akses tidak sah. Sila masukkan semula.');
    }
    throw new Error(msg);
  }
  return data;
}

function esc(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('ms-MY', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function fmtDay(value) {
  if (!value) return '—';
  const d = new Date(value + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('ms-MY', { day: '2-digit', month: 'short', year: 'numeric' });
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'SF';
  const first = parts[0][0] || '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function avatarVariant(name) {
  const text = String(name || '');
  let sum = 0;
  for (let i = 0; i < text.length; i += 1) sum += text.charCodeAt(i);
  return ['', 'v2', 'v3', 'v4'][sum % 4];
}

function avatar(name) {
  return `<span class="avatar ${avatarVariant(name)}">${esc(initials(name))}</span>`;
}

const STATUS_CLASS = {
  'Baharu': 'st-baharu',
  'Dalam Proses': 'st-proses',
  'Menunggu Maklum Balas': 'st-menunggu',
  'Selesai': 'st-selesai'
};

function statusPill(status) {
  const value = status || 'Baharu';
  const cls = STATUS_CLASS[value] || 'st-baharu';
  return `<span class="pill pill-status ${cls}">${esc(value)}</span>`;
}

function priorityPill(priority) {
  const value = priority || 'Normal';
  return `<span class="pill ${value === 'High' ? 'pill-high' : 'pill-normal'}">${esc(value)}</span>`;
}

const CATEGORY_CLASS = {
  'Sebut Harga': 'cat-sebut',
  'Status Pembaikan': 'cat-status',
  'Aduan': 'cat-aduan',
  'Pertanyaan Umum': 'cat-umum'
};

function categoryLabel(category) {
  const value = category || 'Pertanyaan Umum';
  return `<span class="cat ${CATEGORY_CLASS[value] || 'cat-umum'}">${esc(value)}</span>`;
}

/* ---------- Navigasi ---------- */

const VIEW_META = {
  dashboard: { title: 'Papan Pemuka', subtitle: 'Ringkasan pertanyaan pelanggan dan tindakan susulan' },
  form: { title: 'Pertanyaan Baharu', subtitle: 'Daftar pertanyaan pelanggan untuk dianalisis oleh AI' },
  records: { title: 'Rekod Pertanyaan', subtitle: 'Cari, tapis dan kemas kini status pertanyaan pelanggan' }
};

function showView(name) {
  $$('.view').forEach((v) => v.classList.remove('active'));
  const view = $('#view-' + name);
  if (view) view.classList.add('active');
  $$('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === name));

  const meta = VIEW_META[name] || VIEW_META.dashboard;
  $('#pageTitle').textContent = meta.title;
  $('#pageSubtitle').textContent = meta.subtitle;

  closeSidebar();
  if (name !== 'form') loadEnquiries();
}

$$('.nav-item').forEach((btn) => btn.addEventListener('click', () => showView(btn.dataset.view)));
$$('[data-view-link]').forEach((btn) => btn.addEventListener('click', () => showView(btn.dataset.viewLink)));
$$('[data-goto-form]').forEach((btn) => btn.addEventListener('click', () => showView('form')));

/* ---------- Sidebar mobil ---------- */

function openSidebar() {
  $('#sidebar').classList.add('open');
  $('#scrim').classList.add('show');
}
function closeSidebar() {
  $('#sidebar').classList.remove('open');
  $('#scrim').classList.remove('show');
}

$('#menuBtn').addEventListener('click', () => {
  if ($('#sidebar').classList.contains('open')) closeSidebar();
  else openSidebar();
});
$('#scrim').addEventListener('click', closeSidebar);

/* ---------- Muat data ---------- */

async function loadEnquiries(manual = false) {
  try {
    const data = await api(CONFIG.ENDPOINTS.list);
    state.items = data.items || [];
    state.stats = data.statistik || {};
    state.loaded = true;
    renderStats();
    renderRecent();
    renderRecords();
    setApiStatus(true);
    if (manual) toast('Data terkini dimuatkan.', 'ok');
  } catch (err) {
    setApiStatus(false);
    renderError(err.message);
    if (manual) toast('Gagal memuatkan data: ' + err.message, 'error');
  }
}

function setApiStatus(ok) {
  const dot = $('#apiStatus');
  dot.className = 'status-dot ' + (ok ? 'ok' : 'error');
  $('#apiStatusText').textContent = ok ? 'API disambungkan' : 'API tidak dapat dihubungi';
}

function renderError(message) {
  $('#recordsBody').innerHTML = `<tr><td colspan="7" class="empty">${esc(message)}</td></tr>`;
  $('#recentBody').innerHTML = `<tr><td colspan="5" class="empty">${esc(message)}</td></tr>`;
}

function renderStats() {
  const s = state.stats || {};
  const total = s.jumlah ?? state.items.length;

  $('#kpiTotal').textContent = total;
  $('#kpiBaharu').textContent = s.baharu ?? 0;
  $('#kpiProses').textContent = s.dalam_proses ?? 0;
  $('#kpiMenunggu').textContent = s.menunggu_maklum_balas ?? 0;
  $('#kpiSelesai').textContent = s.selesai ?? 0;
  $('#kpiHigh').textContent = s.keutamaan_tinggi ?? 0;
  $('#kpiTotalNote').textContent = total + ' rekod';
  $('#navCount').textContent = total;
  $('#calloutHigh').textContent = (s.keutamaan_tinggi ?? 0) + ' pertanyaan keutamaan tinggi';

  const bars = [
    ['baharu', s.baharu || 0],
    ['dalam_proses', s.dalam_proses || 0],
    ['menunggu_maklum_balas', s.menunggu_maklum_balas || 0],
    ['selesai', s.selesai || 0]
  ];
  const max = Math.max(total, 1);
  bars.forEach(([key, value]) => {
    const row = $(`.bar-row[data-bar="${key}"]`);
    if (!row) return;
    row.querySelector('.bar-val').textContent = value;
    row.querySelector('.bar-track i').style.width = Math.round((value / max) * 100) + '%';
  });
}

function renderRecent() {
  const rows = state.items.slice(0, 5);
  if (!rows.length) {
    $('#recentBody').innerHTML = '<tr><td colspan="5" class="empty">Tiada pertanyaan lagi. Daftar melalui tab Pertanyaan Baharu.</td></tr>';
    return;
  }
  $('#recentBody').innerHTML = rows.map((r) => `
    <tr data-id="${esc(r.id)}">
      <td>
        <div class="cell-person">
          ${avatar(r.name)}
          <div>
            <div class="person-name">${esc(r.name)}</div>
            <div class="person-meta">${esc(fmtDate(r.timestamp))}</div>
          </div>
        </div>
      </td>
      <td>${categoryLabel(r.category)}</td>
      <td>${priorityPill(r.priority)}</td>
      <td>${statusPill(r.status)}</td>
      <td class="ta-right date-cell">${esc(fmtDay(r.follow_up_date))}</td>
    </tr>`).join('');
  $$('#recentBody tr[data-id]').forEach((tr) =>
    tr.addEventListener('click', () => openModal(Number(tr.dataset.id))));
}

function filteredItems() {
  const q = ($('#filterSearch').value || '').trim().toLowerCase();
  const status = $('#filterStatus').value;
  const category = $('#filterCategory').value;
  const priority = $('#filterPriority').value;

  return state.items.filter((r) => {
    if (status && (r.status || '') !== status) return false;
    if (category && (r.category || '') !== category) return false;
    if (priority && (r.priority || '') !== priority) return false;
    if (q) {
      const hay = [r.name, r.email, r.phone, r.enquiry, r.category].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderRecords() {
  const rows = filteredItems();
  $('#recordsCount').textContent = rows.length + ' rekod dipaparkan';
  if (!rows.length) {
    $('#recordsBody').innerHTML = '<tr><td colspan="7" class="empty">Tiada rekod sepadan dengan carian.</td></tr>';
    return;
  }
  $('#recordsBody').innerHTML = rows.map((r) => `
    <tr data-id="${esc(r.id)}">
      <td>
        <div class="cell-person">
          ${avatar(r.name)}
          <div>
            <div class="person-name">${esc(r.name)}</div>
            <div class="person-meta">${esc(fmtDate(r.timestamp))}</div>
          </div>
        </div>
      </td>
      <td class="contact">${esc(r.phone || '—')}<span>${esc(r.email || '')}</span></td>
      <td>${categoryLabel(r.category)}</td>
      <td>${priorityPill(r.priority)}</td>
      <td>${statusPill(r.status)}</td>
      <td class="date-cell">${esc(fmtDay(r.follow_up_date))}</td>
      <td class="ta-right"><button class="btn btn-soft" data-open="${esc(r.id)}">Buka</button></td>
    </tr>`).join('');

  $$('#recordsBody tr[data-id]').forEach((tr) => {
    tr.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-open]')) return;
      openModal(Number(tr.dataset.id));
    });
  });
  $$('#recordsBody [data-open]').forEach((btn) =>
    btn.addEventListener('click', () => openModal(Number(btn.dataset.open))));
}

['#filterSearch', '#filterStatus', '#filterCategory', '#filterPriority'].forEach((sel) =>
  $(sel).addEventListener('input', renderRecords));

$('#refreshBtn').addEventListener('click', () => loadEnquiries(true));

/* ---------- Borang ---------- */

$('#enquiry').addEventListener('input', (e) => {
  $('#enquiryCount').textContent = e.target.value.length;
});

$('#enquiryForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const btn = $('#submitBtn');
  const payload = {
    name: $('#name').value.trim(),
    phone: $('#phone').value.trim(),
    email: $('#email').value.trim(),
    enquiry: $('#enquiry').value.trim(),
    follow_up_date: $('#follow_up_date').value
  };

  if (!payload.name) return toast('Nama pelanggan diperlukan.', 'error');
  if (!payload.enquiry) return toast('Pertanyaan diperlukan.', 'error');
  if (!payload.phone && !payload.email) return toast('Sekurang-kurangnya satu maklumat hubungan diperlukan.', 'error');

  btn.disabled = true;
  btn.innerHTML = 'Menganalisis…';
  try {
    const res = await api(CONFIG.ENDPOINTS.submit, { method: 'POST', body: payload });
    showFormResult(res);
    $('#enquiryForm').reset();
    $('#enquiryCount').textContent = '0';
    toast('Pertanyaan disimpan dan dianalisis oleh AI.', 'ok');
    loadEnquiries();
  } catch (err) {
    toast('Gagal menghantar: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<svg><use href="#i-spark"/></svg> Hantar &amp; Analisis AI';
  }
});

function showFormResult(res) {
  const card = $('#formResult');
  const d = res.data || {};
  card.classList.remove('hidden');
  card.innerHTML = `
    <h3>Analisis AI selesai — rekod #${esc(res.id)}</h3>
    <div class="result-meta">
      ${categoryLabel(d.category)}
      ${priorityPill(d.priority)}
      ${statusPill(d.status)}
      <span class="hint">Draf balasan memerlukan semakan staf sebelum dihantar.</span>
    </div>
    <div class="reply-box" id="draftReply">${esc(d.reply || '')}</div>
    <div class="reply-actions">
      <button class="btn btn-ghost" id="copyReply">Salin Draf</button>
      <button class="btn btn-soft" id="viewRecordsBtn">Lihat Rekod</button>
    </div>`;
  $('#copyReply').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(d.reply || '');
      toast('Draf balasan disalin.', 'ok');
    } catch (_) {
      toast('Pelayar tidak membenarkan salinan automatik.', 'error');
    }
  });
  $('#viewRecordsBtn').addEventListener('click', () => showView('records'));
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---------- Modal ---------- */

function openModal(id) {
  const item = state.items.find((r) => Number(r.id) === id);
  if (!item) return;
  state.selected = item;

  $('#modalTitle').textContent = item.name || 'Butiran Pertanyaan';
  $('#modalMeta').textContent = 'Rekod #' + item.id + ' · ' + fmtDate(item.timestamp);
  $('#modalAvatar').textContent = initials(item.name);
  $('#modalStatus').value = item.status || 'Baharu';
  $('#modalFollowUp').value = item.follow_up_date || '';

  $('#modalBody').innerHTML = `
    <dl>
      <dt>Telefon</dt><dd>${esc(item.phone || '—')}</dd>
      <dt>E-mel</dt><dd>${esc(item.email || '—')}</dd>
      <dt>Kategori</dt><dd>${categoryLabel(item.category)}</dd>
      <dt>Keutamaan</dt><dd>${priorityPill(item.priority)}</dd>
      <dt>Status</dt><dd>${statusPill(item.status)}</dd>
      <dt>Tarikh Susulan</dt><dd>${esc(fmtDay(item.follow_up_date))}</dd>
      <dt>Peringatan</dt><dd>${item.reminder_sent === 'ya' ? 'Sudah dihantar' : 'Belum dihantar'}</dd>
    </dl>
    <div>
      <span class="section-label">Pertanyaan pelanggan</span>
      <div class="reply-box">${esc(item.enquiry || '')}</div>
    </div>
    <div>
      <span class="section-label">Draf balasan AI · semakan manusia diperlukan</span>
      <div class="reply-box">${esc(item.reply || '')}</div>
    </div>`;

  $('#modalBackdrop').classList.remove('hidden');
}

function closeModal() {
  $('#modalBackdrop').classList.add('hidden');
  state.selected = null;
}

$('#modalClose').addEventListener('click', closeModal);
$('#modalBackdrop').addEventListener('click', (ev) => {
  if (ev.target === $('#modalBackdrop')) closeModal();
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    closeModal();
    closeSidebar();
  }
});

$('#saveStatusBtn').addEventListener('click', async () => {
  if (!state.selected) return;
  const btn = $('#saveStatusBtn');
  const body = { id: state.selected.id, status: $('#modalStatus').value };
  const date = $('#modalFollowUp').value;
  if (date) body.follow_up_date = date;

  btn.disabled = true;
  btn.textContent = 'Menyimpan…';
  try {
    await api(CONFIG.ENDPOINTS.update, { method: 'POST', body });
    toast('Rekod dikemas kini.', 'ok');
    closeModal();
    loadEnquiries();
  } catch (err) {
    toast('Gagal mengemas kini: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Simpan Perubahan';
  }
});

/* ---------- Mula ---------- */

$('#gateForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const value = $('#gateKey').value.trim();
  if (!value) return;
  setKey(value);
  $('#gateKey').value = '';
  hideGate();
  loadEnquiries(true);
});

if (getKey()) {
  hideGate();
  loadEnquiries();
} else {
  showGate();
}

setInterval(() => {
  if (getKey() && $('#view-dashboard').classList.contains('active')) loadEnquiries();
}, 60000);
