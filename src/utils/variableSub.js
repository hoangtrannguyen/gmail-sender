function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function substitute(text, variables) {
  if (!text) return '';

  let result = text;

  // Handle conditional blocks: {{#if field}}...{{/if}}
  result = result.replace(/\{\{#if\s+(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (match, field, content) => {
    const value = variables[field];
    if (value && String(value).trim()) {
      return content;
    }
    return '';
  });

  // Replace simple variables: {{field}}
  result = result.replace(/\{\{(\w+)\}\}/g, (match, field) => {
    const value = variables[field];
    if (value !== undefined && value !== null) {
      return escapeHtml(String(value));
    }
    return match;
  });

  return result;
}

function getAvailableVariables(contact, campaignName, senderName) {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');

  const ngayGio = `${hours}:${minutes} ngày ${day}/${month}/${year}`;

  return {
    ho_ten: contact.name || '',
    email: contact.email || '',
    dien_thoai: contact.phone || '',
    cong_ty: contact.company || '',
    nhom: contact.group_name || contact.group || '',
    ngay_gio: ngayGio,
    campaign_name: campaignName || '',
    sender_name: senderName || '',
    ...Object.fromEntries(
      Object.entries(contact).map(([k, v]) => [k, v])
    ),
  };
}

function previewTemplate(bodyHtml, subject, contact) {
  const variables = getAvailableVariables(contact || {}, '', '');
  return {
    subject: substitute(subject, variables),
    body: substitute(bodyHtml, variables),
  };
}

module.exports = { substitute, getAvailableVariables, previewTemplate, escapeHtml };
