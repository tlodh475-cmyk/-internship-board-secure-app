/* Front end wired to the API. Serve it from Express (app.use(express.static('public'))) so the
   page and the API share one origin and no CORS setup is needed. */
'use strict';

const API = '/api/internships';
const els = {
  status: document.getElementById('status'),
  list: document.getElementById('list'),
  more: document.getElementById('more'),
  dialog: document.getElementById('apply'),
  form: document.getElementById('apply-form'),
  formStatus: document.getElementById('form-status'),
};

let page = 1;
let loadedCount = 0;
let lastTriggerButton = null;

function openApplyDialog(item, triggerButton) {
  lastTriggerButton = triggerButton;
  els.form.reset();
  showFieldErrors({});
  els.formStatus.textContent = '';

  const idInput = els.form.elements.internship_id || document.getElementById('internship_id');
  if (idInput) idInput.value = item.id;

  const dialogTitle = document.getElementById('apply-title');
  if (dialogTitle) dialogTitle.textContent = `Apply for ${item.title}`;

  els.dialog.showModal();
  const nameInput = document.getElementById('name');
  if (nameInput) nameInput.focus();
}

function createCard(item) {
  const li = document.createElement('li');
  li.className = 'card';

  const metaTop = document.createElement('p');
  metaTop.className = 'card-meta';
  metaTop.textContent = `${item.domain} • ${item.mode} • ${item.location}`;

  const h3 = document.createElement('h3');
  h3.className = 'title';
  h3.textContent = item.title;

  const skillsUl = document.createElement('ul');
  skillsUl.className = 'skills';
  if (Array.isArray(item.skills)) {
    for (const skill of item.skills) {
      const sLi = document.createElement('li');
      sLi.textContent = skill;
      skillsUl.appendChild(sLi);
    }
  }

  const info = document.createElement('p');
  info.className = 'card-info';
  info.textContent = `${item.openings} ${item.openings === 1 ? 'opening' : 'openings'} • Apply by ${item.apply_by}`;

  const applyBtn = document.createElement('button');
  applyBtn.type = 'button';
  applyBtn.className = 'apply-btn';

  if (item.applications_open) {
    applyBtn.textContent = 'Apply';
    applyBtn.addEventListener('click', () => openApplyDialog(item, applyBtn));
  } else {
    applyBtn.textContent = 'Applications closed';
    applyBtn.disabled = true;
  }

  li.append(metaTop, h3, skillsUl, info, applyBtn);
  return li;
}

async function loadPage(n) {
  els.list.setAttribute('aria-busy', 'true');
  els.status.replaceChildren();
  els.status.textContent = 'Loading internships...';
  els.more.disabled = true;

  try {
    const { status, body } = await Net.fetchJson(`${API}?page=${n}&pageSize=10`);
    if (status !== 200 || !body || !Array.isArray(body.data)) {
      throw new Error(body?.error?.message || `HTTP ${status}`);
    }

    if (n === 1) {
      els.list.replaceChildren();
      loadedCount = 0;
    }

    const fragment = document.createDocumentFragment();
    for (const item of body.data) {
      fragment.appendChild(createCard(item));
    }
    els.list.appendChild(fragment);

    loadedCount += body.data.length;
    const total = body.pagination?.total ?? loadedCount;
    const totalPages = body.pagination?.totalPages ?? 1;

    if (total === 0) {
      els.status.textContent = 'No internships available right now.';
      els.more.hidden = true;
    } else {
      els.status.textContent = `Showing ${loadedCount} of ${total}`;
      els.more.hidden = n >= totalPages;
    }

    page = n;
  } catch (error) {
    els.status.replaceChildren();
    const msg = document.createElement('span');
    msg.textContent = 'We could not load internships. ';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.textContent = 'Retry';
    retryBtn.addEventListener('click', () => loadPage(n));

    els.status.append(msg, retryBtn);
  } finally {
    els.list.setAttribute('aria-busy', 'false');
    els.more.disabled = false;
  }
}

function showFieldErrors(errors) {
  for (const field of ['name', 'email', 'portfolio_url', 'message']) {
    const p = document.getElementById(`${field}-error`);
    const input = document.getElementById(field);
    if (p) {
      p.hidden = !errors[field];
      p.textContent = errors[field] || '';
    }
    if (input) {
      input.setAttribute('aria-invalid', errors[field] ? 'true' : 'false');
    }
  }
}

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.formStatus.textContent = '';

  const formData = new FormData(els.form);
  const internshipId = formData.get('internship_id');
  const payload = {
    name: formData.get('name') || '',
    email: formData.get('email') || '',
    portfolio_url: formData.get('portfolio_url') || '',
    message: formData.get('message') || '',
  };

  const check = ApplyRules.validateApplication(payload);
  showFieldErrors(check.errors);
  if (!check.ok) {
    const firstInvalidField = ['name', 'email', 'portfolio_url', 'message'].find((f) => check.errors[f]);
    if (firstInvalidField) {
      document.getElementById(firstInvalidField)?.focus();
    }
    return;
  }

  const submitBtn = els.form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  els.formStatus.textContent = 'Sending application...';

  try {
    const { status, body } = await Net.fetchJson(`${API}/${encodeURIComponent(internshipId)}/applications`, {
      retries: 1,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    });

    if (status === 201) {
      els.formStatus.textContent = 'Application submitted!';
      setTimeout(() => {
        els.dialog.close();
        els.status.textContent = 'Application submitted successfully.';
      }, 600);
    } else if (status === 400) {
      const fieldErrors = {};
      if (Array.isArray(body?.error?.details)) {
        for (const detail of body.error.details) {
          if (detail.field) fieldErrors[detail.field] = detail.message;
        }
      }
      showFieldErrors(fieldErrors);
      els.formStatus.textContent = body?.error?.message || 'Please fix the highlighted fields.';
      const firstInvalidField = ['name', 'email', 'portfolio_url', 'message'].find((f) => fieldErrors[f]);
      if (firstInvalidField) {
        document.getElementById(firstInvalidField)?.focus();
      }
    } else if (status === 409 || status === 429) {
      els.formStatus.textContent = body?.error?.message || 'Unable to submit application right now.';
    } else {
      els.formStatus.textContent = body?.error?.message || 'Something went wrong. Please try again.';
    }
  } catch {
    els.formStatus.textContent = 'Network error. Please try again.';
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

document.getElementById('cancel').addEventListener('click', () => els.dialog.close());
els.dialog.addEventListener('close', () => {
  if (lastTriggerButton && typeof lastTriggerButton.focus === 'function') {
    lastTriggerButton.focus();
  }
});

els.more.addEventListener('click', () => loadPage(page + 1));
loadPage(1);

