const API = '/api';
let currentUser = null;
let currentPage = 'dashboard';

// Utilities
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const html = (str) => str;

async function api(endpoint, options = {}) {
  const res = await fetch(API + endpoint, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Lỗi không xác định');
  return data;
}

function toast(msg, type = 'info') {
  const container = document.getElementById('toast-container') || (() => {
    const el = document.createElement('div');
    el.id = 'toast-container';
    el.className = 'toast-container';
    document.body.appendChild(el);
    return el;
  })();
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  container.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

function formatDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('vi-VN');
}

function formatDateInput(d) {
  if (!d) return '';
  const date = new Date(d);
  return date.toISOString().slice(0, 16);
}

// Auth
async function checkAuth() {
  try {
    const data = await api('/auth/check');
    if (data.authenticated) {
      currentUser = true;
      showApp();
    } else {
      showLogin();
    }
  } catch {
    showLogin();
  }
}

async function login(password) {
  try {
    await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    currentUser = true;
    showApp();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function logout() {
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch {}
  currentUser = false;
  showLogin();
}

// UI Helpers
function showLogin() {
  document.getElementById('login-screen').classList.remove('hidden');
  document.getElementById('app-layout').classList.add('hidden');
}

function showApp() {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-layout').classList.remove('hidden');
  loadPage('dashboard');
}

function setActiveNav(page) {
  $$('.nav-item').forEach(n => n.classList.remove('active'));
  const active = $(`.nav-item[data-page="${page}"]`);
  if (active) active.classList.add('active');
}

async function loadPage(page) {
  currentPage = page;
  setActiveNav(page);

  const pages = {
    dashboard: renderDashboard,
    contacts: renderContacts,
    templates: renderTemplates,
    campaigns: renderCampaigns,
    send: renderSend,
    settings: renderSettings,
  };

  const main = $('#main-content');
  main.innerHTML = '<div class="loading"><div class="spinner"></div>Đang tải...</div>';

  try {
    if (pages[page]) await pages[page](main);
  } catch (err) {
    main.innerHTML = `<div class="alert alert-danger">Lỗi: ${err.message}</div>`;
  }
}

// Modal helpers
function openModal(title, bodyHtml, footerHtml = '') {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <span>${title}</span>
        <button class="modal-close" onclick="closeModal(this)">&times;</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal(overlay);
  });
  document.body.appendChild(overlay);
  return overlay;
}

function closeModal(el) {
  if (typeof el === 'string') {
    el = document.querySelector(el);
  }
  el?.closest('.modal-overlay')?.remove();
}

// ====== DASHBOARD ======
async function renderDashboard(container) {
  const [stats, recentCampaigns] = await Promise.all([
    api('/settings/stats'),
    api('/campaigns'),
  ]);

  container.innerHTML = `
    <div class="page-body">
      <div class="stats-grid">
        <div class="stat-card primary">
          <div class="stat-label">Tổng liên hệ</div>
          <div class="stat-value">${stats.totalContacts || 0}</div>
          <div class="stat-sub">danh bạ</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Chiến dịch</div>
          <div class="stat-value">${stats.totalCampaigns || 0}</div>
          <div class="stat-sub">đã tạo</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Mẫu email</div>
          <div class="stat-value">${stats.totalTemplates || 0}</div>
          <div class="stat-sub">đang có</div>
        </div>
        <div class="stat-card success">
          <div class="stat-label">Đã gửi</div>
          <div class="stat-value">${stats.totalSent || 0}</div>
          <div class="stat-sub">email thành công</div>
        </div>
        <div class="stat-card danger">
          <div class="stat-label">Thất bại</div>
          <div class="stat-value">${stats.totalFailed || 0}</div>
          <div class="stat-sub">email lỗi</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Tỷ lệ thành công</div>
          <div class="stat-value">${stats.successRate || 0}%</div>
          <div class="stat-sub">delivery rate</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <span class="card-title">Chiến dịch gần đây</span>
        </div>
        <div class="table-container">
          ${recentCampaigns.length ? `
          <table>
            <thead><tr><th>Tên</th><th>Trạng thái</th><th>Đã gửi</th><th>Lỗi</th><th>Ngày tạo</th></tr></thead>
            <tbody>
              ${recentCampaigns.slice(0, 10).map(c => `
              <tr>
                <td><strong>${escHtml(c.name)}</strong></td>
                <td>${statusBadge(c.status)}</td>
                <td>${c.sent_count || 0} / ${c.total_recipients || 0}</td>
                <td>${c.failed_count || 0}</td>
                <td>${formatDate(c.created_at)}</td>
              </tr>`).join('')}
            </tbody>
          </table>` : '<div class="empty-state"><div class="icon">📧</div><p>Chưa có chiến dịch nào. <a href="#" onclick="loadPage(\'campaigns\'); return false;">Tạo ngay</a></p></div>'}
        </div>
      </div>
    </div>
  `;
}

function statusBadge(status) {
  const map = {
    draft: 'badge-gray',
    scheduled: 'badge-warning',
    running: 'badge-primary',
    paused: 'badge-warning',
    completed: 'badge-success',
    cancelled: 'badge-danger',
  };
  const labels = {
    draft: 'Bản nháp',
    scheduled: 'Đã lên lịch',
    running: 'Đang gửi',
    paused: 'Tạm dừng',
    completed: 'Hoàn thành',
    cancelled: 'Đã hủy',
  };
  const cls = map[status] || 'badge-gray';
  const label = labels[status] || status;
  return `<span class="badge ${cls}">${label}</span>`;
}

function escHtml(s) {
  if (!s) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ====== CONTACTS ======
let contactPage = 1;
let contactSearch = '';
let contactGroupId = null;

async function renderContacts(container) {
  const [groups, data] = await Promise.all([
    api('/contacts/groups/list'),
    api(`/contacts?page=${contactPage}&limit=20&search=${encodeURIComponent(contactSearch)}&group_id=${contactGroupId || ''}`),
  ]);

  container.innerHTML = `
    <div class="page-body">
      <div class="toolbar">
        <div class="search-bar">
          <span class="search-icon">🔍</span>
          <input class="form-input" placeholder="Tìm kiếm email, tên, công ty..." value="${escHtml(contactSearch)}"
            onkeyup="if(event.key==='Enter'){contactSearch=this.value;contactPage=1;renderContacts(document.getElementById('main-content'));}">
        </div>
        <select class="form-select" style="width:auto;min-width:150px" onchange="contactGroupId=this.value||null;contactPage=1;renderContacts(document.getElementById('main-content'));">
          <option value="">Tất cả nhóm</option>
          ${groups.map(g => `<option value="${g.id}" ${contactGroupId == g.id ? 'selected' : ''}>${escHtml(g.name)} (${g.contact_count})</option>`).join('')}
        </select>
        <div class="toolbar-right">
          <button class="btn btn-secondary btn-sm" onclick="importContactsCSV()">📥 Import CSV</button>
          <button class="btn btn-primary btn-sm" onclick="openAddContactModal()">+ Thêm liên hệ</button>
        </div>
      </div>

      <div class="card">
        <div class="table-container">
          ${data.contacts.length ? `
          <table>
            <thead><tr><th>Email</th><th>Tên</th><th>Điện thoại</th><th>Công ty</th><th>Nhóm</th><th></th></tr></thead>
            <tbody>
              ${data.contacts.map(c => `
              <tr>
                <td class="table-email">${escHtml(c.email)}</td>
                <td>${escHtml(c.name)}</td>
                <td>${escHtml(c.phone || '-')}</td>
                <td>${escHtml(c.company || '-')}</td>
                <td>${c.group_name ? `<span class="badge badge-gray">${escHtml(c.group_name)}</span>` : '-'}</td>
                <td class="table-actions">
                  <button class="btn btn-secondary btn-sm" onclick="openEditContactModal(${c.id})">Sửa</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteContact(${c.id})">Xóa</button>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
          ` : '<div class="empty-state"><div class="icon">👥</div><p>Chưa có liên hệ nào. Thêm hoặc import CSV.</p></div>'}
        </div>
      </div>

      ${data.pages > 1 ? `
      <div class="pagination">
        <button ${data.page <= 1 ? 'disabled' : ''} onclick="contactPage--;renderContacts(document.getElementById('main-content'));">&laquo;</button>
        ${Array.from({length: Math.min(data.pages, 5)}, (_, i) => {
          const p = data.page <= 3 ? i + 1 : data.page - 2 + i;
          if (p > data.pages || p < 1) return '';
          return `<button class="${p === data.page ? 'active' : ''}" onclick="contactPage=${p};renderContacts(document.getElementById('main-content'));">${p}</button>`;
        }).join('')}
        <button ${data.page >= data.pages ? 'disabled' : ''} onclick="contactPage++;renderContacts(document.getElementById('main-content'));" >&raquo;</button>
      </div>` : ''}
    </div>
  `;
}

function openAddContactModal() {
  const body = `
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Email *</label>
        <input class="form-input" id="f-email" type="email" required>
      </div>
      <div class="form-group">
        <label class="form-label">Họ và tên</label>
        <input class="form-input" id="f-name">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Điện thoại</label>
        <input class="form-input" id="f-phone">
      </div>
      <div class="form-group">
        <label class="form-label">Công ty</label>
        <input class="form-input" id="f-company">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Nhóm</label>
      <select class="form-select" id="f-group"></select>
    </div>
    <div class="form-group">
      <label class="form-label">Ghi chú</label>
      <textarea class="form-textarea" id="f-notes" rows="2"></textarea>
    </div>
  `;
  const footer = `<button class="btn btn-secondary" onclick="closeModal(this)">Hủy</button>
    <button class="btn btn-primary" onclick="saveContact()">Lưu</button>`;

  const modal = openModal('Thêm liên hệ', body, footer);

  api('/contacts/groups/list').then(groups => {
    const sel = modal.querySelector('#f-group');
    sel.innerHTML = '<option value="">-- Không chọn --</option>' +
      groups.map(g => `<option value="${g.id}">${escHtml(g.name)}</option>`).join('');
  });
}

async function openEditContactModal(id) {
  const c = await api(`/contacts/${id}`);
  const groups = await api('/contacts/groups/list');

  const body = `
    <input type="hidden" id="f-id" value="${c.id}">
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Email *</label>
        <input class="form-input" id="f-email" type="email" value="${escHtml(c.email)}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Họ và tên</label>
        <input class="form-input" id="f-name" value="${escHtml(c.name || '')}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Điện thoại</label>
        <input class="form-input" id="f-phone" value="${escHtml(c.phone || '')}">
      </div>
      <div class="form-group">
        <label class="form-label">Công ty</label>
        <input class="form-input" id="f-company" value="${escHtml(c.company || '')}">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Nhóm</label>
      <select class="form-select" id="f-group">
        <option value="">-- Không chọn --</option>
        ${groups.map(g => `<option value="${g.id}" ${c.group_id == g.id ? 'selected' : ''}>${escHtml(g.name)}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">Ghi chú</label>
      <textarea class="form-textarea" id="f-notes" rows="2">${escHtml(c.notes || '')}</textarea>
    </div>
  `;
  const footer = `<button class="btn btn-secondary" onclick="closeModal(this)">Hủy</button>
    <button class="btn btn-primary" onclick="saveContact()">Lưu</button>`;

  openModal('Sửa liên hệ', body, footer);
}

async function saveContact() {
  const id = $('#f-id')?.value;
  const data = {
    email: $('#f-email').value,
    name: $('#f-name').value,
    phone: $('#f-phone').value,
    company: $('#f-company').value,
    group_id: $('#f-group').value || null,
    notes: $('#f-notes').value,
  };

  if (!data.email) { toast('Email là bắt buộc', 'error'); return; }

  try {
    if (id) {
      await api(`/contacts/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      toast('Đã cập nhật liên hệ', 'success');
    } else {
      await api('/contacts', { method: 'POST', body: JSON.stringify(data) });
      toast('Đã thêm liên hệ', 'success');
    }
    closeModal(document.querySelector('.modal'));
    renderContacts(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function deleteContact(id) {
  if (!confirm('Bạn có chắc muốn xóa liên hệ này?')) return;
  try {
    await api(`/contacts/${id}`, { method: 'DELETE' });
    toast('Đã xóa liên hệ', 'success');
    renderContacts(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

function importContactsCSV() {
  const body = `
    <div class="drop-zone" id="drop-zone" onclick="document.getElementById('csv-file').click()">
      <div style="font-size:32px;margin-bottom:8px">📄</div>
      <div>Kéo thả file CSV vào đây hoặc click để chọn file</div>
      <div class="form-hint" style="margin-top:8px">Hỗ trợ UTF-8, Windows-1258. Cần có cột "email"</div>
    </div>
    <input type="file" id="csv-file" accept=".csv,.txt" style="display:none"
      onchange="handleCSVSelect(this)">
    <div id="import-result" class="mt-4 hidden"></div>
  `;
  const footer = `<button class="btn btn-secondary" onclick="closeModal(this)">Đóng</button>`;
  const modal = openModal('Import danh sách từ CSV', body, footer);

  const dz = document.getElementById('drop-zone');
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag-over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) uploadCSV(file, modal);
  });
}

async function handleCSVSelect(input) {
  if (!input.files[0]) return;
  const modal = input.closest('.modal');
  await uploadCSV(input.files[0], modal);
}

async function uploadCSV(file, modal) {
  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch('/api/contacts/import', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();

    const resultDiv = document.getElementById('import-result');
    resultDiv.classList.remove('hidden');
    resultDiv.innerHTML = `
      <div class="alert alert-success">
        <strong>Import thành công!</strong><br>
        Đã thêm: ${data.imported?.length || 0} liên hệ<br>
        ${data.duplicates?.length ? `Trùng lặp: ${data.duplicates.length} (bỏ qua)<br>` : ''}
        ${data.errors?.length ? `Lỗi: ${data.errors.length}<br>` : ''}
        ${data.failed?.length ? `Thất bại: ${data.failed.length}` : ''}
      </div>
      <button class="btn btn-primary w-full" onclick="closeModal(this);loadPage('contacts');">Xong</button>
    `;
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ====== TEMPLATES ======
async function renderTemplates(container) {
  const templates = await api('/templates');
  const variables = await api('/templates/help/variables');

  container.innerHTML = `
    <div class="page-body">
      <div class="toolbar">
        <div></div>
        <button class="btn btn-primary btn-sm" onclick="openAddTemplateModal()">+ Tạo mẫu email</button>
      </div>

      <div class="card">
        <div class="table-container">
          ${templates.length ? `
          <table>
            <thead><tr><th>Tên mẫu</th><th>Tiêu đề</th><th>Cập nhật</th><th></th></tr></thead>
            <tbody>
              ${templates.map(t => `
              <tr>
                <td><strong>${escHtml(t.name)}</strong></td>
                <td>${escHtml(t.subject || '(không có tiêu đề)')}</td>
                <td class="text-muted text-sm">${formatDate(t.updated_at)}</td>
                <td class="table-actions">
                  <button class="btn btn-secondary btn-sm" onclick="openEditTemplateModal(${t.id})">Sửa</button>
                  <button class="btn btn-secondary btn-sm" onclick="previewTemplate(${t.id})">Xem trước</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteTemplate(${t.id})">Xóa</button>
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
          ` : '<div class="empty-state"><div class="icon">📝</div><p>Chưa có mẫu email nào. Tạo mẫu đầu tiên.</p></div>'}
        </div>
      </div>

      <div class="var-help">
        <div class="var-help-title">Biến sử dụng trong mẫu email</div>
        ${variables.map(v => `<div class="var-help-item"><code>${v.variable}</code><span>${v.description}</span></div>`).join('')}
      </div>
    </div>
  `;
}

function openAddTemplateModal() {
  openTemplateEditor(null);
}

async function openEditTemplateModal(id) {
  openTemplateEditor(id);
}

function openTemplateEditor(id) {
  const title = id ? 'Sửa mẫu email' : 'Tạo mẫu email mới';
  const body = `
    <input type="hidden" id="t-id" value="${id || ''}">
    <div class="form-group">
      <label class="form-label">Tên mẫu *</label>
      <input class="form-input" id="t-name" placeholder="VD: Email chào mừng du học Trung Quốc" required>
    </div>
    <div class="form-group">
      <label class="form-label">Tiêu đề email (subject)</label>
      <input class="form-input" id="t-subject" placeholder="VD: Chào {{ho_ten}}, cơ hội du học Trung Quốc 2026">
    </div>
    <div class="form-group">
      <label class="form-label">Nội dung (HTML)</label>
      <div class="editor-toolbar">
        <button type="button" onclick="execCmd('bold')"><b>B</b></button>
        <button type="button" onclick="execCmd('italic')"><i>I</i></button>
        <button type="button" onclick="execCmd('underline')"><u>U</u></button>
        <button type="button" onclick="execCmd('insertUnorderedList')">&#8226; List</button>
        <button type="button" onclick="execCmd('formatBlock', '<h2>')">H2</button>
        <button type="button" onclick="execCmd('formatBlock', '<h3>')">H3</button>
        <button type="button" onclick="execCmd('createLink', prompt('URL:'))">🔗 Link</button>
      </div>
      <div class="editor-content" id="t-body" contenteditable="true"
        style="font-family: Arial, sans-serif;"
        placeholder="Nhập nội dung email... Sử dụng biến như {{ho_ten}}, {{cong_ty}}"></div>
    </div>
    <div class="var-help">
      <div class="var-help-title">Biến có sẵn</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">
        ${['{{ho_ten}}','{{email}}','{{dien_thoai}}','{{cong_ty}}','{{nhom}}','{{ngay_gio}}','{{campaign_name}}'].map(v =>
          `<span class="var-chip" onclick="insertVariable('${v}')">${v}</span>`
        ).join('')}
      </div>
    </div>
  `;
  const footer = `<button class="btn btn-secondary" onclick="closeModal(this)">Hủy</button>
    <button class="btn btn-primary" onclick="saveTemplate()">Lưu</button>`;

  const modal = openModal(title, body, footer);

  if (id) {
    api(`/templates/${id}`).then(t => {
      $('#t-name').value = t.name || '';
      $('#t-subject').value = t.subject || '';
      $('#t-body').innerHTML = t.body_html || '';
    });
  }
}

function execCmd(cmd, value) {
  document.execCommand(cmd, false, value);
}

function insertVariable(v) {
  const editor = document.getElementById('t-body');
  editor.focus();
  document.execCommand('insertText', false, v);
}

async function saveTemplate() {
  const id = $('#t-id')?.value;
  const data = {
    name: $('#t-name').value,
    subject: $('#t-subject').value,
    body_html: $('#t-body').innerHTML,
  };

  if (!data.name) { toast('Tên mẫu là bắt buộc', 'error'); return; }

  try {
    if (id) {
      await api(`/templates/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      toast('Đã cập nhật mẫu email', 'success');
    } else {
      await api('/templates', { method: 'POST', body: JSON.stringify(data) });
      toast('Đã tạo mẫu email', 'success');
    }
    closeModal(document.querySelector('.modal'));
    renderTemplates(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function previewTemplate(id) {
  const t = await api(`/templates/${id}`);
  const body = `
    <div class="form-group">
      <label class="form-label">Email mẫu để preview (tùy chọn)</label>
      <input class="form-input" id="preview-email" placeholder="Nhập email của một liên hệ để xem biến được thay thế">
    </div>
    <div class="form-group">
      <label class="form-label">Tiêu đề</label>
      <input class="form-input" id="preview-subject" value="${escHtml(t.subject || '')}" readonly>
    </div>
    <div class="form-group">
      <label class="form-label">Nội dung</label>
      <div class="preview-frame">
        <iframe id="preview-frame" style="width:100%;height:300px;border:none;background:white;"></iframe>
      </div>
    </div>
  `;
  const footer = `<button class="btn btn-secondary" onclick="closeModal(this)">Đóng</button>`;
  const modal = openModal('Xem trước: ' + t.name, body, footer);

  const applyPreview = async () => {
    const email = $('#preview-email').value;
    let contact = null;
    if (email) {
      const contacts = await api(`/contacts?search=${encodeURIComponent(email)}&limit=1`);
      contact = contacts.contacts?.[0];
    }
    const previewData = await api(`/templates/${id}/preview`, {
      method: 'POST',
      body: JSON.stringify({ contact }),
    });
    $('#preview-subject').value = previewData.subject_preview || '';
    const iframe = document.getElementById('preview-frame');
    iframe.srcdoc = previewData.body_preview || '<p style="color:#999">Nội dung trống</p>';
  };

  $('#preview-email')?.addEventListener('change', applyPreview);
  applyPreview();
}

async function deleteTemplate(id) {
  if (!confirm('Xóa mẫu email này?')) return;
  try {
    await api(`/templates/${id}`, { method: 'DELETE' });
    toast('Đã xóa mẫu email', 'success');
    renderTemplates(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ====== CAMPAIGNS ======
async function renderCampaigns(container) {
  const campaigns = await api('/campaigns');
  const templates = await api('/templates');

  container.innerHTML = `
    <div class="page-body">
      <div class="toolbar">
        <div></div>
        <button class="btn btn-primary btn-sm" onclick="openAddCampaignModal()">+ Tạo chiến dịch</button>
      </div>

      <div class="card">
        <div class="table-container">
          ${campaigns.length ? `
          <table>
            <thead><tr><th>Tên</th><th>Trạng thái</th><th>Mẫu</th><th>Tiến độ</th><th>Ngày tạo</th><th></th></tr></thead>
            <tbody>
              ${campaigns.map(c => {
                const progress = c.total_recipients > 0 ? Math.round((c.sent_count / c.total_recipients) * 100) : 0;
                return `
              <tr>
                <td><strong>${escHtml(c.name)}</strong></td>
                <td>${statusBadge(c.status)}</td>
                <td class="text-muted text-sm">${escHtml(c.template_name || c.subject || '(trực tiếp)')}</td>
                <td>
                  ${c.status === 'running' ? `
                  <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
                  <div class="text-sm text-muted">${c.sent_count}/${c.total_recipients} (${progress}%)</div>
                  ` : `
                  <span class="text-muted text-sm">${c.sent_count}/${c.total_recipients}</span>
                  `}
                </td>
                <td class="text-muted text-sm">${formatDate(c.created_at)}</td>
                <td class="table-actions">
                  ${c.status === 'draft' ? `<button class="btn btn-success btn-sm" onclick="startCampaign(${c.id})">Gửi</button>` : ''}
                  ${c.status === 'running' ? `<button class="btn btn-warning btn-sm" onclick="pauseCampaign(${c.id})">Tạm dừng</button>` : ''}
                  ${c.status === 'paused' ? `<button class="btn btn-primary btn-sm" onclick="resumeCampaign(${c.id})">Tiếp tục</button>` : ''}
                  ${c.status !== 'completed' && c.status !== 'cancelled' ? `<button class="btn btn-danger btn-sm" onclick="cancelCampaign(${c.id})">Hủy</button>` : ''}
                  <button class="btn btn-secondary btn-sm" onclick="viewCampaignLogs(${c.id})">Log</button>
                  <button class="btn btn-secondary btn-sm" onclick="openEditCampaignModal(${c.id})">Sửa</button>
                  ${c.status === 'draft' ? `<button class="btn btn-danger btn-sm" onclick="deleteCampaign(${c.id})">Xóa</button>` : ''}
                </td>
              </tr>`;
              }).join('')}
            </tbody>
          </table>
          ` : '<div class="empty-state"><div class="icon">🚀</div><p>Chưa có chiến dịch nào. Tạo chiến dịch đầu tiên.</p></div>'}
        </div>
      </div>
    </div>
  `;

  // Store templates for campaign form
  window._campaignTemplates = templates;
}

async function openAddCampaignModal() {
  openCampaignEditor(null);
}

async function openEditCampaignModal(id) {
  openCampaignEditor(id);
}

async function openCampaignEditor(id) {
  const templates = await api('/templates');
  const title = id ? 'Sửa chiến dịch' : 'Tạo chiến dịch mới';

  let campaign = { name: '', subject: '', body_html: '', cc: '', bcc: '', batch_size: 50, interval_ms: 5000, daily_limit: 200, template_id: '' };
  if (id) {
    campaign = await api(`/campaigns/${id}`);
  }

  const body = `
    <input type="hidden" id="c-id" value="${id || ''}">
    <div class="form-group">
      <label class="form-label">Tên chiến dịch *</label>
      <input class="form-input" id="c-name" value="${escHtml(campaign.name || '')}" placeholder="VD: Email tư vấn du học tháng 5/2026" required>
    </div>
    <div class="form-group">
      <label class="form-label">Mẫu email</label>
      <select class="form-select" id="c-template" onchange="onTemplateSelect(this.value)">
        <option value="">-- Viết trực tiếp --</option>
        ${templates.map(t => `<option value="${t.id}" ${campaign.template_id == t.id ? 'selected' : ''}>${escHtml(t.name)}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">Tiêu đề email</label>
      <input class="form-input" id="c-subject" value="${escHtml(campaign.subject || '')}" placeholder="VD: Chào {{ho_ten}}, cơ hội du học Trung Quốc">
    </div>
    <div class="form-group">
      <label class="form-label">Nội dung email</label>
      <textarea class="form-textarea" id="c-body" rows="8" placeholder="Nhập nội dung HTML hoặc chọn mẫu phía trên">${escHtml(campaign.body_html || '')}</textarea>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">CC (các email cách nhau bằng dấu phẩy)</label>
        <input class="form-input" id="c-cc" value="${escHtml(campaign.cc || '')}" placeholder="email1@gmai.com, email2@gmail.com">
      </div>
      <div class="form-group">
        <label class="form-label">BCC</label>
        <input class="form-input" id="c-bcc" value="${escHtml(campaign.bcc || '')}" placeholder="email1@gmail.com, email2@gmail.com">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Số email/gửi/lần</label>
        <input class="form-input" id="c-batch" type="number" value="${campaign.batch_size || 50}" min="1" max="100">
        <div class="form-hint">Gmail khuyến nghị: 20-50</div>
      </div>
      <div class="form-group">
        <label class="form-label">Giới hạn/ngày</label>
        <input class="form-input" id="c-daily" type="number" value="${campaign.daily_limit || 200}" min="1" max="2000">
        <div class="form-hint">Gmail giới hạn ~500 email/ngày</div>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Khoảng cách giữa 2 email (ms)</label>
      <input class="form-input" id="c-interval" type="number" value="${campaign.interval_ms || 5000}" min="1000" max="60000" step="1000">
      <div class="form-hint">5000ms = 5 giây. Nên để 3000-10000ms để tránh bị Gmail chặn.</div>
    </div>
  `;
  const footer = `<button class="btn btn-secondary" onclick="closeModal(this)">Hủy</button>
    <button class="btn btn-primary" onclick="saveCampaign()">Lưu</button>`;

  openModal(title, body, footer);

  // Store templates for JS access
  window._editorTemplates = templates;
}

async function onTemplateSelect(templateId) {
  if (!templateId) return;
  const t = await api(`/templates/${templateId}`);
  $('#c-subject').value = t.subject || '';
  $('#c-body').value = t.body_html || '';
}

async function saveCampaign() {
  const id = $('#c-id')?.value;
  const data = {
    name: $('#c-name').value,
    template_id: $('#c-template').value || null,
    subject: $('#c-subject').value,
    body_html: $('#c-body').value,
    cc: $('#c-cc').value,
    bcc: $('#c-bcc').value,
    batch_size: parseInt($('#c-batch').value) || 50,
    interval_ms: parseInt($('#c-interval').value) || 5000,
    daily_limit: parseInt($('#c-daily').value) || 200,
  };

  if (!data.name) { toast('Tên chiến dịch là bắt buộc', 'error'); return; }

  try {
    if (id) {
      await api(`/campaigns/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      toast('Đã cập nhật chiến dịch', 'success');
    } else {
      await api('/campaigns', { method: 'POST', body: JSON.stringify(data) });
      toast('Đã tạo chiến dịch', 'success');
    }
    closeModal(document.querySelector('.modal'));
    renderCampaigns(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function startCampaign(id) {
  if (!confirm('Bắt đầu gửi chiến dịch này?')) return;
  try {
    toast('Đang gửi... (xem tiến độ bằng cách nhấn F5)', 'info');
    await api(`/campaigns/${id}/start`, { method: 'POST' });
    toast('Chiến dịch đã hoàn thành!', 'success');
    renderCampaigns(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function pauseCampaign(id) {
  try {
    await api(`/campaigns/${id}/pause`, { method: 'POST' });
    toast('Đã tạm dừng', 'info');
    renderCampaigns(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function resumeCampaign(id) {
  try {
    await api(`/campaigns/${id}/resume`, { method: 'POST' });
    toast('Đã tiếp tục gửi...', 'info');
    renderCampaigns(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function cancelCampaign(id) {
  if (!confirm('Hủy chiến dịch đang gửi?')) return;
  try {
    await api(`/campaigns/${id}/cancel`, { method: 'POST' });
    toast('Đã hủy chiến dịch', 'warning');
    renderCampaigns(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function deleteCampaign(id) {
  if (!confirm('Xóa chiến dịch này?')) return;
  try {
    await api(`/campaigns/${id}`, { method: 'DELETE' });
    toast('Đã xóa chiến dịch', 'success');
    renderCampaigns(document.getElementById('main-content'));
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function viewCampaignLogs(id) {
  const [campaign, data] = await Promise.all([
    api(`/campaigns/${id}`),
    api(`/campaigns/${id}/logs?limit=100`),
  ]);

  const body = `
    <div style="margin-bottom:16px">
      <strong>${escHtml(campaign.name)}</strong>
      <span class="badge badge-${campaign.status === 'completed' ? 'success' : campaign.status === 'failed' ? 'danger' : 'primary'}">${campaign.status}</span>
    </div>
    <div class="table-container" style="max-height:400px;overflow-y:auto">
      <table>
        <thead><tr><th>Email</th><th>Tên</th><th>Trạng thái</th><th>Thời gian</th><th>Lỗi</th></tr></thead>
        <tbody>
          ${data.logs.map(l => `
          <tr>
            <td class="table-email">${escHtml(l.email || '-')}</td>
            <td>${escHtml(l.contact_name || '-')}</td>
            <td>
              ${l.status === 'sent' ? '<span class="badge badge-success">Đã gửi</span>' : ''}
              ${l.status === 'failed' ? '<span class="badge badge-danger">Lỗi</span>' : ''}
              ${l.status === 'pending' ? '<span class="badge badge-gray">Chờ</span>' : ''}
            </td>
            <td class="text-muted text-sm">${formatDate(l.sent_at)}</td>
            <td class="text-muted text-sm">${escHtml(l.error_message || '-')}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      ${!data.logs.length ? '<div class="empty-state"><p>Chưa có log nào</p></div>' : ''}
    </div>
  `;
  const footer = `<button class="btn btn-secondary" onclick="closeModal(this)">Đóng</button>`;
  openModal('Log gửi email', body, footer);
}

// ====== SEND (Single) ======
async function renderSend(container) {
  const [templates, contacts] = await Promise.all([
    api('/templates'),
    api('/contacts?limit=500'),
  ]);

  container.innerHTML = `
    <div class="page-body">
      <div class="card">
        <div class="card-header"><span class="card-title">Gửi email đơn</span></div>
        <div class="card-body">
          <div id="send-alert"></div>

          <div class="form-group">
            <label class="form-label">Người nhận (email) *</label>
            <input class="form-input" id="s-to" placeholder="email@example.com">
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Hoặc chọn liên hệ</label>
              <select class="form-select" id="s-contact" onchange="onSendContactSelect(this.value)">
                <option value="">-- Chọn liên hệ --</option>
                ${contacts.contacts.map(c => `<option value="${c.id}" data-email="${escHtml(c.email)}">${escHtml(c.name || c.email)} (${escHtml(c.email)})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Mẫu email</label>
              <select class="form-select" id="s-template" onchange="onSendTemplateSelect(this.value)">
                <option value="">-- Viết trực tiếp --</option>
                ${templates.map(t => `<option value="${t.id}">${escHtml(t.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Tiêu đề</label>
            <input class="form-input" id="s-subject" placeholder="VD: Chào {{ho_ten}}, cơ hội du học">
          </div>
          <div class="form-group">
            <label class="form-label">Nội dung (HTML)</label>
            <textarea class="form-textarea" id="s-body" rows="10" placeholder="Nhập nội dung email. Sử dụng biến: {{ho_ten}}, {{cong_ty}}, {{email}}..."></textarea>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">CC</label>
              <input class="form-input" id="s-cc" placeholder="email1@gmail.com, email2@gmail.com">
            </div>
            <div class="form-group">
              <label class="form-label">BCC</label>
              <input class="form-input" id="s-bcc" placeholder="email1@gmail.com, email2@gmail.com">
            </div>
          </div>

          <div class="btn-group mt-4">
            <button class="btn btn-secondary" onclick="sendTestEmail()">Gửi test cho mình</button>
            <button class="btn btn-primary btn-lg" onclick="sendSingleEmail()">Gửi email</button>
          </div>
        </div>
      </div>
    </div>
  `;

  window._sendTemplates = templates;
}

function onSendContactSelect(contactId) {
  if (!contactId) return;
  const sel = document.getElementById('s-contact');
  const opt = sel.options[sel.selectedIndex];
  const email = opt?.dataset?.email || opt?.getAttribute?.('data-email') || '';
  document.getElementById('s-to').value = email;
}

async function onSendTemplateSelect(templateId) {
  if (!templateId) return;
  const t = await api(`/templates/${templateId}`);
  document.getElementById('s-subject').value = t.subject || '';
  document.getElementById('s-body').value = t.body_html || '';
}

async function sendSingleEmail() {
  const to = document.getElementById('s-to').value.trim();
  const subject = document.getElementById('s-subject').value;
  const body_html = document.getElementById('s-body').value;
  const cc = document.getElementById('s-cc').value;
  const bcc = document.getElementById('s-bcc').value;

  if (!to) { toast('Chưa nhập email người nhận', 'error'); return; }

  try {
    await api('/email/send', {
      method: 'POST',
      body: JSON.stringify({ to, subject, body_html, cc, bcc }),
    });
    toast('Đã gửi email thành công!', 'success');
    $('#send-alert').innerHTML = '<div class="alert alert-success">Email đã được gửi đến ' + escHtml(to) + '</div>';
  } catch (err) {
    toast(err.message, 'error');
    $('#send-alert').innerHTML = `<div class="alert alert-danger">Lỗi: ${escHtml(err.message)}</div>`;
  }
}

async function sendTestEmail() {
  try {
    toast('Đang gửi...', 'info');
    await api('/email/test', { method: 'POST' });
    toast('Email test đã gửi đến hộp thư của bạn!', 'success');
  } catch (err) {
    toast('Gửi test thất bại: ' + err.message, 'error');
  }
}

// ====== SETTINGS ======
async function renderSettings(container) {
  const settings = await api('/settings');

  container.innerHTML = `
    <div class="page-body" style="max-width:700px">
      <div class="card mb-4">
        <div class="card-header"><span class="card-title">Cấu hình Gmail SMTP</span></div>
        <div class="card-body">
          <div class="alert alert-info">
            Để gửi email, bạn cần sử dụng <strong>App Password</strong> thay vì mật khẩu thường.
            <a href="https://myaccount.google.com/apppasswords" target="_blank" style="color:inherit;text-decoration:underline">Tạo App Password tại đây</a>.
            App Password được mã hóa trước khi lưu vào database.
          </div>
          <div class="form-group">
            <label class="form-label">Địa chỉ Gmail</label>
            <input class="form-input" id="s-gmail-email" value="${escHtml(settings.gmail_email || '')}" placeholder="your-email@gmail.com">
          </div>
          <div class="form-group">
            <label class="form-label">App Password</label>
            <input class="form-input" id="s-gmail-password" type="password" placeholder="${settings.gmail_app_password ? '******** (đã lưu)' : 'Nhập 16 ký tự App Password'}" autocomplete="off">
            <div class="form-hint">App Password là mã 16 ký tự từ Google. <a href="https://myaccount.google.com/apppasswords" target="_blank">Tạo tại đây</a></div>
          </div>
          <button class="btn btn-primary" onclick="saveGmailSettings()">Lưu Gmail</button>
          <button class="btn btn-secondary" onclick="testGmailConnection()">Kiểm tra kết nối</button>
        </div>
      </div>

      <div class="card mb-4">
        <div class="card-header"><span class="card-title">Cài đặt gửi email mặc định</span></div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Tên người gửi mặc định</label>
            <input class="form-input" id="s-sender-name" value="${escHtml(settings.sender_name || '')}" placeholder="VD: Trung Tâm Tư Vấn Du Học">
          </div>
          <div class="form-group">
            <label class="form-label">Chữ ký mặc định (sẽ thêm vào cuối mỗi email)</label>
            <textarea class="form-textarea" id="s-signature" rows="3">${escHtml(settings.default_signature || '')}</textarea>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Số email/batch</label>
              <input class="form-input" id="s-batch" type="number" value="${settings.batch_size || 50}" min="1" max="100">
            </div>
            <div class="form-group">
              <label class="form-label">Giới hạn/ngày</label>
              <input class="form-input" id="s-daily" type="number" value="${settings.daily_limit || 200}" min="1" max="2000">
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Khoảng cách giữa 2 email (ms)</label>
              <input class="form-input" id="s-interval" type="number" value="${settings.interval_ms || 5000}" min="1000" max="60000">
            </div>
            <div class="form-group">
              <label class="form-label">BCC mặc định</label>
              <input class="form-input" id="s-default-bcc" value="${escHtml(settings.default_bcc || '')}" placeholder="email để lưu bản sao">
            </div>
          </div>
          <button class="btn btn-primary" onclick="saveGeneralSettings()">Lưu cài đặt</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="card-title">Bảo mật</span></div>
        <div class="card-body">
          <div class="alert alert-warning">
            <strong>Lưu ý quan trọng:</strong> App Password có quyền gửi email từ tài khoản Gmail của bạn.
            Không chia sẻ mật khẩu ứng dụng này. Nếu bị lộ, hãy revoke ngay tại
            <a href="https://myaccount.google.com/apppasswords" target="_blank" style="color:inherit">myaccount.google.com</a>.
          </div>
          <div class="alert alert-info">
            Gmail giới hạn khoảng <strong>100-500 email/ngày</strong> cho tài khoản thường.
            Tài khoản mới có thể bị giới hạn thấp hơn (10-50 email/ngày).
            <strong>Warm-up tài khoản</strong> bằng cách bắt đầu với 10-20 email/ngày, tăng dần.
          </div>
        </div>
      </div>
    </div>
  `;
}

async function saveGmailSettings() {
  const data = {
    gmail_email: $('#s-gmail-email').value,
    gmail_app_password: $('#s-gmail-password').value,
  };
  if (!data.gmail_email) { toast('Email là bắt buộc', 'error'); return; }

  try {
    await api('/settings', { method: 'PUT', body: JSON.stringify(data) });
    toast('Đã lưu cấu hình Gmail', 'success');
    document.getElementById('s-gmail-password').value = '';
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function saveGeneralSettings() {
  const data = {
    sender_name: $('#s-sender-name').value,
    default_signature: $('#s-signature').value,
    batch_size: parseInt($('#s-batch').value),
    daily_limit: parseInt($('#s-daily').value),
    interval_ms: parseInt($('#s-interval').value),
    default_bcc: $('#s-default-bcc').value,
  };
  try {
    await api('/settings', { method: 'PUT', body: JSON.stringify(data) });
    toast('Đã lưu cài đặt', 'success');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function testGmailConnection() {
  try {
    toast('Đang kiểm tra...', 'info');
    const result = await api('/email/verify');
    toast('Kết nối thành công! Gmail: ' + result.email, 'success');
  } catch (err) {
    toast('Kết nối thất bại: ' + err.message, 'error');
  }
}

// Init
document.addEventListener('DOMContentLoaded', () => {
  checkAuth();

  $('#login-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const pw = $('#login-password').value;
    if (pw) login(pw);
  });

  $$('.nav-item').forEach(n => {
    n.addEventListener('click', (e) => {
      e.preventDefault();
      const page = n.dataset.page;
      if (page) loadPage(page);
    });
  });
});
