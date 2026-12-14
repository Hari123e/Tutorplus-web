// Small helpers shared by the web app. No dependencies.

/* ---------- DOM builder (never uses innerHTML, so student-written text can't inject markup) ---------- */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') el[k] = Boolean(v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  appendAll(el, children);
  return el;
}
function appendAll(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export const svgIcon = (path, size = 20) => {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.9'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', path); s.append(p);
  return s;
};
export const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  wallet: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3M17 14h2',
  bell: 'M6 9a6 6 0 1112 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 004 0',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3',
  users: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 100-6M21 20c0-2-1.5-3.6-4-4.4',
  check: 'M4 12l5 5L20 6',
  inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  out: 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9',
  copy: 'M9 9h11v11H9zM5 15V4h11',
  camera: 'M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 100-8 4 4 0 000 8z',
  close: 'M6 6l12 12M18 6L6 18',
  chevL: 'M15 5l-7 7 7 7',
  chevR: 'M9 5l7 7-7 7',
  whatsapp: 'M3 21l1.6-4.7A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4-1zM9 9c0 3 3 6 6 6l1.2-1.5-2-1-1 .6c-1-.4-1.8-1.2-2.2-2.2l.6-1-1-2z',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1'
};

/* ---------- Dates ---------- */
export const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const ALL_DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const SHORT = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };
const pad = (n) => String(n).padStart(2, '0');
export const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => toIso(new Date());
export const monthKeyOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export function fromIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null;
}
export const dayCodeOf = (d) => DAY_CODES[d.getDay()];
export function parseDays(csv) {
  return new Set(String(csv || '').split(',').map((s) => s.trim().toUpperCase()).filter((s) => ALL_DAYS.includes(s)));
}
export function readableDays(csv) {
  const set = parseDays(csv);
  if (set.size === 7) return 'Daily';
  if (set.size === 5 && ['MON', 'TUE', 'WED', 'THU', 'FRI'].every((d) => set.has(d))) return 'Mon – Fri';
  return ALL_DAYS.filter((d) => set.has(d)).map((d) => SHORT[d]).join(', ');
}
export const fmtDateShort = (iso) => {
  const d = fromIso(iso); return d ? d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : iso;
};
export const fmtDateLong = (iso) => {
  const d = fromIso(iso); return d ? d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : iso;
};
export const fmtMonth = (key) => {
  const [y, m] = String(key).split('-').map(Number);
  return y ? new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : key;
};
export const toMs = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : typeof v === 'number' ? v : 0);
export function timeAgo(ms) {
  if (!ms) return '';
  const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/* ---------- Text / numbers ---------- */
export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
export const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() || '').join('') || '?';
export function safeUrl(u) {
  try { const x = new URL(String(u || '').trim()); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; }
}
export const digitsOnly = (s) => String(s || '').replace(/[^\d+]/g, '');

/* ---------- Images (the Android app stores raw base64 JPEG without a data: prefix) ---------- */
export function imgSrc(b64) {
  if (!b64) return '';
  if (b64.startsWith('data:')) return b64;
  const mime = b64.startsWith('iVBOR') ? 'image/png' : b64.startsWith('UklGR') ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${b64}`;
}

/** Resize + enhance + JPEG-encode a photo so it fits Firestore's per-image limit (same recipe as the Android app). */
export async function compressImage(file, { targetChars = 110000 } = {}) {
  const originalKb = Math.max(1, Math.round(file.size / 1024));
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await new Promise((resolve, reject) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => reject(new Error('This file is not a photo we can read. Try a JPG or PNG.'));
      img.src = url;
    });
  }
  const sw = bitmap.width, sh = bitmap.height;
  for (const edge of [1280, 1024, 800, 640]) {
    const scale = Math.min(1, edge / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale)), hh = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = hh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh);
    ctx.drawImage(bitmap, 0, 0, w, hh);
    boostDocument(ctx, w, hh);
    for (const q of [0.82, 0.7, 0.58, 0.46, 0.36]) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      if (b64.length <= targetChars) {
        return { base64: b64, originalKb, compressedKb: Math.max(1, Math.round((b64.length * 0.75) / 1024)) };
      }
    }
  }
  throw new Error('This photo is too detailed to compress. Try a closer, well-lit shot.');
}
function boostDocument(ctx, w, h2) {
  // contrast 1.24, brightness +10 — keeps handwriting crisp after compression
  try {
    const img = ctx.getImageData(0, 0, w, h2); const d = img.data;
    const c = 1.24, t = (-0.5 * c + 0.5) * 255 + 10;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = d[i] * c + t; d[i + 1] = d[i + 1] * c + t; d[i + 2] = d[i + 2] * c + t;
    }
    ctx.putImageData(img, 0, 0);
  } catch { /* canvas tainted or unsupported — skip enhancement */ }
}

/* ---------- Render lock: pauses live re-renders while a native file picker is open ---------- */
export const renderLock = { on: false, onRelease: null };
export function lockRender() {
  renderLock.on = true;
  let done = false;
  return () => { if (done) return; done = true; renderLock.on = false; renderLock.onRelease?.(); };
}

/* ---------- Toast + lightbox ---------- */
let toastTimer;
export function toast(message, kind = 'info') {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = message; el.dataset.kind = kind; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), kind === 'error' ? 6000 : 3200);
}
export function lightbox(srcs, start = 0) {
  let i = start;
  const img = h('img', { alt: 'Photo' });
  const label = h('div', { class: 'lb-count' });
  const draw = () => { img.src = srcs[i]; label.textContent = srcs.length > 1 ? `${i + 1} / ${srcs.length}` : ''; };
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight' && srcs.length > 1) { i = (i + 1) % srcs.length; draw(); }
    if (e.key === 'ArrowLeft' && srcs.length > 1) { i = (i - 1 + srcs.length) % srcs.length; draw(); }
  };
  const overlay = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === overlay) close(); } },
    h('button', { class: 'lb-close', 'aria-label': 'Close photo', onclick: close }, svgIcon(ICONS.close, 22)),
    srcs.length > 1 && h('button', { class: 'lb-nav prev', 'aria-label': 'Previous photo', onclick: () => { i = (i - 1 + srcs.length) % srcs.length; draw(); } }, svgIcon(ICONS.chevL, 24)),
    img,
    srcs.length > 1 && h('button', { class: 'lb-nav next', 'aria-label': 'Next photo', onclick: () => { i = (i + 1) % srcs.length; draw(); } }, svgIcon(ICONS.chevR, 24)),
    label);
  document.body.append(overlay); document.addEventListener('keydown', onKey); draw();
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch {
    const ta = h('textarea', { value: text, style: { position: 'fixed', opacity: 0 } });
    document.body.append(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied'); } catch { toast('Copy failed — select and copy manually', 'error'); }
    ta.remove();
  }
}

export function friendlyError(err, fallback = 'Something went wrong.') {
  const code = err?.code || '';
  if (code.includes('permission-denied')) return 'Permission denied. Check that you are signed in with the right Google account and that your tutor has synced.';
  if (code.includes('unavailable') || code.includes('network')) return 'No connection. Check your internet and try again.';
  if (code.includes('popup-closed') || code.includes('cancelled-popup')) return 'Sign-in was cancelled.';
  if (code.includes('popup-blocked')) return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
  if (code.includes('unauthorized-domain')) return 'This website address is not authorised in Firebase yet. Add it under Authentication → Settings → Authorized domains.';
  return err?.message || fallback;
}
