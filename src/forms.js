import { CONFIG } from './config.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+\d][\d\s-]{7,15}$/;

function validate(form) {
  let ok = true;
  form.querySelectorAll('input, select, textarea').forEach((el) => {
    const v = el.value.trim();
    let err = '';
    if (el.required && !v) err = 'Required';
    else if (v && el.type === 'email' && !EMAIL.test(v)) err = 'Enter a valid email';
    else if (v && el.type === 'tel' && !PHONE.test(v)) err = 'Enter a valid phone number';
    const field = el.closest('.field');
    field?.classList.toggle('has-error', !!err);
    field?.setAttribute('data-error', err);
    if (err && ok) { el.focus(); ok = false; }
  });
  return ok;
}

export function initForms() {
  document.querySelectorAll('form[data-form]').forEach((form) => {
    const status = form.querySelector('.form__status');
    const btn = form.querySelector('[type="submit"]');

    form.addEventListener('input', (e) => e.target.closest('.field')?.classList.remove('has-error'));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validate(form)) return;
      const data = new FormData(form);
      data.append('form', form.dataset.form);
      btn.disabled = true;
      const label = btn.textContent;
      btn.textContent = 'Sending…';
      status.className = 'form__status';
      try {
        if (CONFIG.formEndpoint) {
          const res = await fetch(CONFIG.formEndpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
          if (!res.ok) throw new Error(res.statusText);
        } else {
          // Demo mode: no endpoint configured yet.
          await new Promise((r) => setTimeout(r, 700));
          console.info('[demo] form submission', Object.fromEntries(data));
        }
        form.reset();
        status.textContent = 'Thank you — we will get back to you within one working day.';
        status.classList.add('is-ok');
      } catch {
        status.textContent = 'Something went wrong. Please call or WhatsApp us instead.';
        status.classList.add('is-err');
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });
  });
}

/** Fill contact details from CONFIG into the page. */
export function applyConfig() {
  const wa = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(CONFIG.whatsappMessage)}`;
  document.querySelectorAll('[data-phone]').forEach((a) => { a.href = `tel:${CONFIG.phoneHref}`; a.textContent = CONFIG.phone; });
  document.querySelectorAll('[data-phone-btn]').forEach((a) => { a.href = `tel:${CONFIG.phoneHref}`; });
  document.querySelectorAll('[data-email]').forEach((a) => { a.href = `mailto:${CONFIG.email}`; a.textContent = CONFIG.email; });
  document.querySelectorAll('[data-whatsapp]').forEach((a) => { a.href = wa; });
  document.querySelectorAll('[data-address]').forEach((el) => { el.textContent = CONFIG.address; });
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  const years = new Date().getFullYear() - CONFIG.founded;
  document.querySelectorAll('[data-years]').forEach((el) => {
    if (el.dataset.count) el.dataset.count = years;
    else el.textContent = years;
  });
  const socials = document.querySelector('[data-socials]');
  if (socials) socials.innerHTML = CONFIG.socials.map((s) => `<a href="${s.href}" target="_blank" rel="noopener">${s.label}</a>`).join('');
  const map = document.querySelector('[data-map]');
  if (map && CONFIG.mapEmbedUrl) {
    map.innerHTML = `<iframe src="${CONFIG.mapEmbedUrl}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Office location"></iframe>`;
  }
}
