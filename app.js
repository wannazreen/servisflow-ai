/* ServisFlow AI — papan pemuka kaca (Team NexaTech)
 * Logik API kekal sama: webhook n8n + kunci akses + Data Table.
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
const RING_C = 2 * Math.PI * 54;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function getKey() { return sessionStorage.getItem(KEY_STORAGE) || ''; }
function setKey(v) { sessionStorage.setItem(KEY_STORAGE, v); }
function clearKey() { sessionStorage.removeItem(KEY_STORAGE); }

function showGate() {
  $('#gateBackdrop').classList.remove('hidden');
  setTimeout(() => { const el = $('#gateKey'); if (el) el.focus(); }, 90);
}
function hideGate() { $('#gateBackdrop').classList.add('hidden'); }

const state = {
  items: [],
  stats: null,
  selected: null,
  knownIds: null
};

/* ---------------- Pembantu ---------------- */

function toast(message, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = message;
  $('#toastStack').appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
  }, 4000);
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
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function avatarVariant(name) {
  const t = String(name || '');
  let sum = 0;
  for (let i = 0; i < t.length; i += 1) sum += t.charCodeAt(i);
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
  const v = status || 'Baharu';
  return `<span class="pill pill-status ${STATUS_CLASS[v] || 'st-baharu'}">${esc(v)}</span>`;
}

function priorityPill(p) {
  const v = p || 'Normal';
  return `<span class="pill ${v === 'High' ? 'pill-high' : 'pill-normal'}">${esc(v)}</span>`;
}

const CATEGORY_CLASS = {
  'Sebut Harga': 'cat-sebut',
  'Status Pembaikan': 'cat-status',
  'Aduan': 'cat-aduan',
  'Pertanyaan Umum': 'cat-umum'
};

function categoryLabel(c) {
  const v = c || 'Pertanyaan Umum';
  return `<span class="cat ${CATEGORY_CLASS[v] || 'cat-umum'}">${esc(v)}</span>`;
}

/* ---------------- Animasi angka ---------------- */

function animateCounter(el, target, duration = 900) {
  if (!el) return;
  const from = Number(el.dataset.count || 0);
  const to = Number(target) || 0;
  if (reduceMotion() || from === to) {
    el.textContent = to;
    el.dataset.count = to;
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (to - from) * eased);
    if (p < 1) requestAnimationFrame(step);
    else { el.textContent = to; el.dataset.count = to; }
  };
  requestAnimationFrame(step);
}

/* ---------------- Navigasi ---------------- */

const VIEW_META = {
  dashboard: { title: 'Papan Pemuka', subtitle: 'Ringkasan pertanyaan pelanggan dan tindakan susulan' },
  form: { title: 'Pertanyaan Baharu', subtitle: 'Daftar pertanyaan pelanggan untuk dianalisis oleh AI' },
  records: { title: 'Rekod Pertanyaan', subtitle: 'Cari, tapis dan kemas kini status pertanyaan pelanggan' }
};

function showView(name) {
  $$('.view').forEach((v) => v.classList.remove('active'));
  const view = $('#view-' + name);
  if (view) {
    view.classList.add('active');
    $$('.reveal', view).forEach((el) => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });
  }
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

function openSidebar() { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); }
function closeSidebar() { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); }
$('#menuBtn').addEventListener('click', () => {
  $('#sidebar').classList.contains('open') ? closeSidebar() : openSidebar();
});
$('#scrim').addEventListener('click', closeSidebar);

/* ---------------- Muat data ---------------- */

async function loadEnquiries(manual = false) {
  const refreshBtn = $('#refreshBtn');
  refreshBtn.classList.add('spinning');
  try {
    const data = await api(CONFIG.ENDPOINTS.list);
    state.items = data.items || [];
    state.stats = data.statistik || {};
    renderAll();
    setApiStatus(true);
    if (manual) toast('Data terkini dimuatkan.', 'ok');
  } catch (err) {
    setApiStatus(false);
    renderError(err.message);
    if (manual) toast('Gagal memuatkan data: ' + err.message, 'error');
  } finally {
    setTimeout(() => refreshBtn.classList.remove('spinning'), 550);
  }
}

function setApiStatus(ok) {
  $('#apiStatus').className = 'status-dot ' + (ok ? 'ok' : 'error');
  $('#apiStatusText').textContent = ok ? 'API disambungkan' : 'API tidak dapat dihubungi';
}

function renderError(message) {
  $('#recordsBody').innerHTML = `<tr><td colspan="7" class="empty">${esc(message)}</td></tr>`;
  $('#recentBody').innerHTML = `<tr><td colspan="5" class="empty">${esc(message)}</td></tr>`;
}

function renderAll() {
  const s = state.stats || {};
  const total = Math.max(s.jumlah ?? state.items.length, 0);
  const done = s.selesai || 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const share = (n) => (total ? Math.round((n / total) * 100) : 0) + '%';

  animateCounter($('#heroTotal'), total);
  animateCounter($('#heroAction'), (s.baharu || 0) + (s.dalam_proses || 0));
  animateCounter($('#heroHigh'), s.keutamaan_tinggi || 0);

  animateCounter($('#statBaharu'), s.baharu || 0);
  animateCounter($('#statProses'), s.dalam_proses || 0);
  animateCounter($('#statMenunggu'), s.menunggu_maklum_balas || 0);
  animateCounter($('#statSelesai'), done);
  animateCounter($('#followOverdue'), overdueItems().length);
  animateCounter($('#followUpcoming'), upcomingItems().length);

  $('#shareBaharu').style.width = share(s.baharu || 0);
  $('#shareProses').style.width = share(s.dalam_proses || 0);
  $('#shareMenunggu').style.width = share(s.menunggu_maklum_balas || 0);
  $('#shareSelesai').style.width = share(done);

  $('#heroDelta').textContent = '+' + last7Days().reduce((a, b) => a + b, 0) + ' dalam 7 hari';
  $('#sparkTotal').textContent = total + ' pertanyaan';
  $('#heroDate').textContent = new Date().toLocaleDateString('ms-MY', { weekday: 'long', day: '2-digit', month: 'long' });

  $('#ringPct').textContent = pct + '%';
  $('#ringValue').style.strokeDasharray = `${(pct / 100) * RING_C} ${RING_C}`;
  $('#legendSelesai').textContent = done;
  $('#legendProses').textContent = s.dalam_proses || 0;
  $('#legendBaharu').textContent = s.baharu || 0;

  $('#navCount').textContent = total;
  const meter = $('#sideAiMeter');
  if (meter) meter.style.width = Math.max(6, pct) + '%';
  const meterText = $('#meterText');
  if (meterText) meterText.textContent = pct + '%';

  drawSpark();
  renderCategories(total);
  renderPriority(total);
  renderFollowNotes();
  renderRecent();
  renderRecords();
}

function last7Days() {
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    days.push(d);
  }
  return days.map((d) => {
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    return state.items.filter((r) => {
      const t = new Date(r.timestamp);
      return t >= d && t < next;
    }).length;
  });
}

function drawSpark() {
  const counts = last7Days();
  const max = Math.max(...counts, 1);
  const W = 320;
  const H = 74;
  const step = counts.length > 1 ? W / (counts.length - 1) : W;
  const pts = counts.map((c, i) => [i * step, H - 8 - (c / max) * (H - 22)]);

  let line = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const dx = (x1 - x0) * 0.45;
    line += ` C${(x0 + dx).toFixed(1)},${y0.toFixed(1)} ${(x1 - dx).toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  $('#sparkLine').setAttribute('d', line);
  $('#sparkArea').setAttribute('d', line + ` L${W},${H} L0,${H} Z`);
}

function renderCategories(total) {
  ['Sebut Harga', 'Status Pembaikan', 'Aduan', 'Pertanyaan Umum'].forEach((cat) => {
    const row = $(`.cat-row[data-cat="${cat}"]`);
    if (!row) return;
    const n = state.items.filter((r) => (r.category || '') === cat).length;
    row.querySelector('.cat-val').textContent = n;
    row.querySelector('.cat-track i').style.width = (total ? Math.round((n / total) * 100) : 0) + '%';
  });
}

function renderPriority(total) {
  const high = state.items.filter((r) => (r.priority || '') === 'High').length;
  const normal = state.items.length - high;
  $('#prioHighVal').textContent = high;
  $('#prioNormalVal').textContent = normal;
  $('#prioHighSeg').style.width = (total ? (high / total) * 100 : 0) + '%';
  $('#prioNormalSeg').style.width = (total ? (normal / total) * 100 : 0) + '%';
  $('#prioNote').textContent = high
    ? `${high} pertanyaan keutamaan tinggi perlu didahulukan.`
    : 'Tiada pertanyaan keutamaan tinggi buat masa ini.';
}

function overdueItems() {
  const today = new Date().toISOString().slice(0, 10);
  return state.items.filter((r) => {
    const d = (r.follow_up_date || '').trim();
    return d && d <= today && (r.status || '') !== 'Selesai';
  });
}

function upcomingItems() {
  const today = new Date().toISOString().slice(0, 10);
  return state.items.filter((r) => {
    const d = (r.follow_up_date || '').trim();
    return d && d > today && (r.status || '') !== 'Selesai';
  });
}

function renderFollowNotes() {
  const od = overdueItems().length;
  const up = upcomingItems().length;
  $('#followNote').textContent = od
    ? `${od} susulan tertunggak — peringatan dihantar 9:00 pagi.`
    : (up ? `${up} susulan akan datang dijadualkan.` : 'Tiada susulan aktif. Semua rekod terkawal.');
}

function markNewRows() {
  const ids = new Set(state.items.map((r) => String(r.id)));
  if (state.knownIds === null) { state.knownIds = ids; return new Set(); }
  const fresh = new Set([...ids].filter((id) => !state.knownIds.has(id)));
  state.knownIds = ids;
  return fresh;
}

function renderRecent() {
  const fresh = markNewRows();
  const rows = state.items.slice(0, 5);
  if (!rows.length) {
    $('#recentBody').innerHTML = '<tr><td colspan="5" class="empty">Tiada pertanyaan lagi. Daftar melalui tab Pertanyaan Baharu.</td></tr>';
    return;
  }
  $('#recentBody').innerHTML = rows.map((r) => `
    <tr data-id="${esc(r.id)}" class="${fresh.has(String(r.id)) ? 'is-new' : ''}">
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
  $('#recordsBody').innerHTML = rows.map((r, i) => `
    <tr data-id="${esc(r.id)}" style="animation-delay:${Math.min(i * 35, 280)}ms">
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

$('#globalSearch').addEventListener('input', (ev) => {
  const value = ev.target.value;
  $('#filterSearch').value = value;
  if (!$('#view-records').classList.contains('active')) showView('records');
  else renderRecords();
});

/* ---------------- Borang ---------------- */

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

/* ---------------- Modal ---------------- */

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
  if (ev.key === 'Escape') { closeModal(); closeSidebar(); }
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

/* ---------------- Mula ---------------- */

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
