async function loadSummary() {
  const res = await fetch('/api/stats/summary');
  if (res.status === 401) {
    location.href = '/login';
    return;
  }
  const data = await res.json();
  document.getElementById('totalFeedback').textContent = data.totalFeedback ?? '-';
  document.getElementById('avgRating').textContent =
    data.avgRating != null ? data.avgRating.toFixed(2) : '-';
  document.getElementById('npsScore').textContent =
    data.nps?.score != null ? data.nps.score : '-';
  document.getElementById('npsDetail').textContent =
    `P: ${data.nps?.promoters ?? 0} | Pa: ${data.nps?.passives ?? 0} | D: ${data.nps?.detractors ?? 0} | T: ${data.nps?.total ?? 0}`;
}

async function loadFeedback() {
  const res = await fetch('/api/feedback?limit=50');
  if (res.status === 401) {
    location.href = '/login';
    return;
  }
  const data = await res.json();
  const tbody = document.querySelector('#feedbackTable tbody');
  tbody.innerHTML = '';

  data.items.forEach((row) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.id}</td>
      <td>${row.customer_name || '-'}<br/><span class="muted">${row.customer_email || ''}</span></td>
      <td>
        ${row.rating}
        <button
          class="icon-btn delete"
          title="حذف"
          aria-label="حذف التقييم ${row.id}"
          data-action="delete-feedback"
          data-id="${row.id}"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M9 3h6a1 1 0 0 1 1 1v1h4v2h-1v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7H4V5h4V4a1 1 0 0 1 1-1zm1 2v0h4V5h-4zm-3 4h2v9H7V9zm4 0h2v9h-2V9zm4 0h2v9h-2V9z"></path>
          </svg>
        </button>
      </td>
      <td>${row.nps != null ? row.nps : '-'}</td>
      <td>${row.liked ? escapeHtml(row.liked) : '-'}</td>
      <td>${row.suggestions ? escapeHtml(row.suggestions) : '-'}</td>
      <td>${new Date(row.created_at).toLocaleString()}</td>
    `;
    tbody.appendChild(tr);
  });
}

async function loadReferrals() {
  const res = await fetch('/api/referrals?limit=50');
  if (res.status === 401) {
    location.href = '/login';
    return;
  }
  const data = await res.json();
  const tbody = document.querySelector('#referralsTable tbody');
  tbody.innerHTML = '';

  data.items.forEach((row) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.id}</td>
      <td>${row.customer_name || '-'}<br/><span class="muted">${row.customer_email || ''}</span></td>
      <td>${row.friend_name || '-'}</td>
      <td>${row.friend_email || '-'}</td>
      <td>${row.friend_phone || '-'}</td>
      <td>${row.source || '-'}</td>
      <td>${new Date(row.created_at).toLocaleString()}</td>
      <td>
        <button
          class="icon-btn delete"
          title="حذف"
          aria-label="حذف الإحالة ${row.id}"
          data-action="delete-referral"
          data-id="${row.id}"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M9 3h6a1 1 0 0 1 1 1v1h4v2h-1v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7H4V5h4V4a1 1 0 0 1 1-1zm1 2v0h4V5h-4zm-3 4h2v9H7V9zm4 0h2v9h-2V9zm4 0h2v9h-2V9z"></path>
          </svg>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

(async function init() {
  await Promise.all([loadSummary(), loadFeedback(), loadReferrals()]);

  // مستمع الحذف بالتفويض على tbody
  const tbody = document.querySelector('#feedbackTable tbody');
  tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action="delete-feedback"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const ok = confirm('متأكد تريد حذف هذا التقييم؟');
    if (!ok) return;
    try {
      const res = await fetch(`/api/feedback/${id}`, { method: 'DELETE' });
      if (res.status === 401) {
        location.href = '/login';
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'تعذّر الحذف');
        return;
      }
      // احذف الصف من الجدول وحدث الملخص
      const row = btn.closest('tr');
      row?.remove();
      await loadSummary();
    } catch {
      alert('تعذّر الحذف');
    }
  });
  // مستمع حذف الإحالات
  const referralsTbody = document.querySelector('#referralsTable tbody');
  referralsTbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action="delete-referral"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const ok = confirm('متأكد تريد حذف هذه الإحالة؟');
    if (!ok) return;
    try {
      const res = await fetch(`/api/referrals/${id}`, { method: 'DELETE' });
      if (res.status === 401) {
        location.href = '/login';
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'تعذّر الحذف');
        return;
      }
      btn.closest('tr')?.remove();
    } catch {
      alert('تعذّر الحذف');
    }
  });
})();