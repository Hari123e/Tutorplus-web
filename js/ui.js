import { h, svgIcon, ICONS, imgSrc, lightbox, compressImage, toast, friendlyError, lockRender } from './util.js';

export const chip = (text, kind = 'neutral') => h('span', { class: `chip chip-${kind}` }, text);

export const emptyState = (title, body, action) =>
  h('div', { class: 'empty' }, h('strong', null, title), body && h('p', null, body), action);

export const sectionHead = (title, aside) =>
  h('div', { class: 'section-head' }, h('h2', null, title), aside && h('div', { class: 'section-aside' }, aside));

export function button(label, { kind = 'primary', icon, onClick, disabled, busy, href, target, type = 'button', full, small } = {}) {
  const cls = `btn btn-${kind}${full ? ' btn-full' : ''}${small ? ' btn-sm' : ''}${busy ? ' is-busy' : ''}`;
  const content = [icon && svgIcon(ICONS[icon] || icon, small ? 16 : 18), h('span', null, label)];
  if (href) return h('a', { class: cls, href, target, rel: target === '_blank' ? 'noopener noreferrer' : undefined }, content);
  return h('button', { class: cls, type, onClick, disabled: disabled || busy, 'aria-busy': busy ? 'true' : undefined }, content);
}

export function field(label, control, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint && h('span', { class: 'field-hint' }, hint));
}

/** Text input bound to a draft object so snapshot-driven re-renders never wipe what the user typed. */
export function boundInput(draft, key, { id, type = 'text', placeholder, maxLength, rows, multiline, inputMode, autocomplete, upper } = {}) {
  const el = h(multiline ? 'textarea' : 'input', {
    id, type: multiline ? undefined : type, placeholder, maxlength: maxLength, rows, inputmode: inputMode, autocomplete,
    value: draft[key] ?? '',
    onInput: (e) => { draft[key] = upper ? e.target.value.toUpperCase() : e.target.value; if (upper) e.target.value = draft[key]; }
  });
  return el;
}

export function thumbStrip(srcs, { size = 'md' } = {}) {
  if (!srcs.length) return null;
  return h('div', { class: `thumbs thumbs-${size}` }, srcs.map((src, i) =>
    h('button', { class: 'thumb', type: 'button', 'aria-label': `Open photo ${i + 1} of ${srcs.length}`, onClick: () => lightbox(srcs, i) }, h('img', { src, alt: '', loading: 'lazy' }))));
}

/** Photo picker with compression. `draft.images` = [{base64, originalKb, compressedKb}] */
export function photoPicker(draft, { max = 4, rerender, label = 'Add photos', capture = false }) {
  draft.images = draft.images || [];
  const input = h('input', {
    type: 'file', accept: 'image/*', multiple: max > 1, hidden: true, capture: capture ? 'environment' : undefined,
    onChange: async (e) => {
      const files = [...e.target.files].slice(0, max - draft.images.length);
      e.target.value = '';
      if (!files.length) return;
      draft.compressing = true; rerender();
      try {
        for (const f of files) draft.images.push(await compressImage(f));
      } catch (err) { toast(friendlyError(err, 'Could not read that photo.'), 'error'); }
      draft.compressing = false; rerender();
    }
  });
  const previews = draft.images.map((img, i) => h('div', { class: 'preview' },
    h('img', { src: imgSrc(img.base64), alt: `Selected photo ${i + 1}` }),
    h('button', { type: 'button', class: 'preview-x', 'aria-label': `Remove photo ${i + 1}`, onClick: () => { draft.images.splice(i, 1); rerender(); } }, svgIcon(ICONS.close, 14)),
    h('span', { class: 'preview-kb' }, `${img.compressedKb} KB`)));
  const canAdd = draft.images.length < max;
  return h('div', { class: 'photo-picker' },
    h('div', { class: 'preview-row' },
      previews,
      canAdd && h('button', { type: 'button', class: 'add-photo', disabled: draft.compressing, onClick: () => {
        const release = lockRender();
        input.addEventListener('change', release, { once: true });
        window.addEventListener('focus', () => setTimeout(release, 1500), { once: true });
        input.click();
      } },
        svgIcon(ICONS.camera, 22), h('span', null, draft.compressing ? 'Preparing…' : label), h('small', null, `${draft.images.length}/${max}`))),
    input);
}

export function statusChip(status) {
  const map = {
    PAID: ['Paid', 'good'], PENDING: ['Pending', 'warn'], OVERDUE: ['Overdue', 'bad'],
    SUBMITTED: ['Submitted', 'info'], REVIEWED: ['Reviewed', 'good'], NEEDS_REVISION: ['Needs revision', 'warn'],
    APPROVED: ['Approved', 'good'], REJECTED: ['Needs a recheck', 'bad'],
    PRESENT: ['Present', 'good'], LATE: ['Late', 'warn'], ABSENT: ['Absent', 'bad'], EXCUSED: ['Excused', 'info'],
    ASSIGNED: ['Assigned', 'info'], IN_REVIEW: ['In review', 'warn'], COMPLETED: ['Completed', 'good']
  };
  const [text, kind] = map[status] || [status, 'neutral'];
  return chip(text, kind);
}

export function confirmDialog({ title, body, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const done = (v) => { overlay.remove(); resolve(v); };
    const overlay = h('div', { class: 'modal-backdrop', role: 'presentation', onclick: (e) => { if (e.target === overlay) done(false); } },
      h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'dlg-title' },
        h('h3', { id: 'dlg-title' }, title), body && h('p', null, body),
        h('div', { class: 'modal-actions' },
          button('Cancel', { kind: 'ghost', onClick: () => done(false) }),
          button(confirmLabel, { kind: danger ? 'danger' : 'primary', onClick: () => done(true) }))));
    document.body.append(overlay);
    overlay.querySelector('.btn-primary, .btn-danger')?.focus();
  });
}
