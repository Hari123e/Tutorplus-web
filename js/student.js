// Student portal — mirrors the Android app's Dashboard / Attendance / Homework / Fees tabs.
import {
  h, svgIcon, ICONS, imgSrc, inr, fmtDateShort, fmtDateLong, fmtMonth, monthKeyOf, todayIso, toIso, fromIso,
  parseDays, readableDays, dayCodeOf, DAY_CODES, safeUrl, digitsOnly, toMs, timeAgo, copyText, toast, friendlyError, initials
} from './util.js';
import { chip, emptyState, sectionHead, button, field, boundInput, thumbStrip, photoPicker, statusChip, confirmDialog } from './ui.js';

export const studentTabs = [
  { id: 'home', label: 'Home', icon: ICONS.home },
  { id: 'attendance', label: 'Attendance', icon: ICONS.calendar },
  { id: 'homework', label: 'Homework', icon: ICONS.book },
  { id: 'fees', label: 'Fees', icon: ICONS.wallet }
];

const ATTENDED = new Set(['PRESENT', 'LATE', 'EXCUSED']);
const readKey = (uid) => `bindu.read.${uid}`;
const lastRead = (uid) => { try { return Number(localStorage.getItem(readKey(uid))) || 0; } catch { return 0; } };

export function derive(ws, user) {
  const linked = ws.students?.[0] || null;
  const enr = ws.enrollment || null;
  const batches = ws.batches || [];
  const wantedId = linked?.batchId || enr?.batchId || '';
  const batch = batches.find((b) => b.id === wantedId) || batches[0] || null;
  const logs = batch ? (ws.logs || []).filter((l) => l.batchId === batch.id) : [];
  const subBy = Object.fromEntries((ws.submissions || []).map((s) => [s.sessionLogId, s]));
  const hwLogs = logs.filter((l) => !l.cancelled && (String(l.homeworkAssigned || '').trim() || hwImages(l).length));
  const attended = (ws.attendance || []).filter((a) => ATTENDED.has(a.status)).length;
  const total = (ws.attendance || []).length;
  return {
    linked, enr, batches, batch, logs, subBy, hwLogs,
    name: linked?.name || enr?.studentName || user.name || 'Student',
    linkedId: linked?.id || enr?.linkedStudentId || '',
    isLinked: Boolean(linked),
    attended, total, pct: total ? Math.round((attended / total) * 100) : null,
    pendingHw: hwLogs.filter((l) => !subBy[l.id] && !['COMPLETED', 'NONE'].includes(l.homeworkStatus)),
    unread: (ws.notifications || []).filter((n) => toMs(n.createdAt) > lastRead(user.uid)).length
  };
}
const hwImages = (log) => {
  const list = (log.homeworkImagesBase64 || []).filter(Boolean);
  return (list.length ? list : log.homeworkImageBase64 ? [log.homeworkImageBase64] : []).slice(0, 4);
};
const subImages = (s) => {
  const list = (s.answerImagesBase64 || []).filter(Boolean);
  return (list.length ? list : s.answerImageBase64 ? [s.answerImageBase64] : []).slice(0, 4);
};

export function renderStudentTab(tab, ctx) {
  const d = derive(ctx.ws, ctx.user);
  const banner = linkBanner(ctx, d);
  const body = { home: homeTab, attendance: attendanceTab, homework: homeworkTab, fees: feesTab }[tab] || homeTab;
  return h('div', { class: 'stack' }, banner, body(ctx, d));
}

function linkBanner(ctx, d) {
  if (!ctx.ws.batches?.length && ctx.ws.loaded) {
    return h('div', { class: 'notice' }, h('strong', null, 'Your tutor has not published any classes yet.'), h('p', null, 'Ask your tutor to open the Android app and tap Sync Now. Your classes will appear here automatically.'));
  }
  if (!d.isLinked) {
    return h('div', { class: 'notice' }, h('strong', null, 'Waiting for your tutor to link your profile'),
      h('p', null, 'You can already see classes and homework. Attendance and fees appear after your tutor links you to your student record.'));
  }
  return null;
}

/* ─────────────── Home ─────────────── */
function homeTab(ctx, d) {
  const { ws, user } = ctx;
  const academy = ws.academy || {};
  const first = d.name.split(' ')[0];

  // batch picker (only until the tutor links the profile)
  const picker = !d.isLinked && d.batches.length > 1 && h('div', { class: 'chip-row', role: 'radiogroup', 'aria-label': 'Your batch' },
    d.batches.map((b) => h('button', {
      class: `pick${b.id === d.batch?.id ? ' on' : ''}`, role: 'radio', 'aria-checked': String(b.id === d.batch?.id),
      onClick: async () => { try { await ctx.backend.updateEnrollmentBatch(ctx.academyId, b.id); } catch (e) { toast(friendlyError(e), 'error'); } }
    }, b.name)));

  return h('div', { class: 'stack' },
    h('div', { class: 'greeting' },
      h('div', { class: 'avatar avatar-lg', 'aria-hidden': 'true' }, initials(d.name)),
      h('div', null, h('h1', null, `Hi, ${first}`), h('p', { class: 'muted' }, `${academy.academyName || "Bindu's Academy"} · with ${academy.tutorName || 'your tutor'}`))),
    picker,
    classCard(ctx, d),
    h('div', { class: 'stats' },
      stat('Attendance', d.pct === null ? '—' : `${d.pct}%`, d.total ? `${d.attended} of ${d.total} classes` : 'No records yet', () => ctx.go('attendance')),
      stat('Homework due', String(d.pendingHw.length), d.pendingHw.length ? 'Tap to submit' : 'All caught up', () => ctx.go('homework')),
      feeStat(ctx, d)),
    notificationsBlock(ctx, d),
    contactBlock(academy));
}

function stat(label, value, sub, onClick) {
  return h('button', { class: 'stat', type: 'button', onClick }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, value), h('span', { class: 'stat-sub' }, sub));
}
function feeStat(ctx, d) {
  const fee = (ctx.ws.fees || []).find((f) => f.monthKey === monthKeyOf());
  const claim = (ctx.ws.claims || []).find((c) => c.monthKey === monthKeyOf());
  let value = '—', sub = 'No fee record yet';
  if (fee) { value = fee.status === 'PAID' ? 'Paid' : inr(fee.amount); sub = fee.status === 'PAID' ? fmtMonth(fee.monthKey) : claim?.status === 'PENDING' ? 'Proof sent' : `${fmtMonth(fee.monthKey)} · ${fee.status.toLowerCase()}`; }
  return stat('This month', value, sub, () => ctx.go('fees'));
}

function nextClassInfo(batch) {
  const days = parseDays(batch.daysCsv);
  for (let i = 0; i < 8; i++) {
    const dt = new Date(); dt.setDate(dt.getDate() + i);
    if (days.has(dayCodeOf(dt))) return { dt, today: i === 0, iso: toIso(dt) };
  }
  return null;
}

function classCard(ctx, d) {
  const b = d.batch;
  if (!b) return h('section', { class: 'hero-card empty-hero' }, h('h2', null, 'No class scheduled yet'), h('p', null, 'Your tutor has not added a batch for you.'));
  const next = nextClassInfo(b);
  const link = safeUrl(b.meetingLink);
  const cancelled = d.logs.find((l) => l.dateIso === (next?.iso || todayIso()) && l.cancelled);
  const lastTopic = d.logs.find((l) => !l.cancelled && String(l.topicTaught || '').trim());
  const when = next ? (next.today ? 'Today' : next.dt.toLocaleDateString(undefined, { weekday: 'long' })) : readableDays(b.daysCsv);
  return h('section', { class: `hero-card${next?.today && !cancelled ? ' live' : ''}`, 'aria-label': 'Next class' },
    h('div', { class: 'hero-top' },
      h('div', null,
        h('p', { class: 'hero-when' }, next?.today && !cancelled && h('span', { class: 'pulse-dot', 'aria-hidden': 'true' }), cancelled ? `${when} · cancelled` : `${when} · ${b.timeSlot}`),
        h('h2', null, b.name),
        h('p', { class: 'muted' }, `${b.subject} · ${readableDays(b.daysCsv)}`)),
      cancelled && chip('Cancelled', 'bad')),
    cancelled?.cancellationNote && h('p', { class: 'hero-note' }, cancelled.cancellationNote),
    !cancelled && link && h('div', { class: 'hero-actions' }, button(next?.today ? 'Join class' : 'Open class link', { icon: 'video', href: link, target: '_blank', kind: next?.today ? 'primary' : 'secondary' })),
    !cancelled && !link && h('p', { class: 'muted' }, 'Your tutor has not added a class link yet.'),
    lastTopic && h('div', { class: 'last-topic' }, h('span', null, `Last class · ${fmtDateShort(lastTopic.dateIso)}`), h('strong', null, lastTopic.topicTaught)));
}

const CAT_ICON = { LIVE_CLASS: ICONS.video, HOMEWORK: ICONS.book, FEE: ICONS.wallet, REMINDER: ICONS.bell };
function notificationsBlock(ctx, d) {
  const list = (ctx.ws.notifications || []).slice(0, 6);
  const since = lastRead(ctx.user.uid);
  return h('section', null,
    sectionHead('Updates', d.unread > 0 && button('Mark all read', {
      kind: 'ghost', small: true,
      onClick: () => { try { localStorage.setItem(readKey(ctx.user.uid), String(Date.now())); } catch { /* ignore */ } ctx.rerender(); }
    })),
    list.length ? h('ul', { class: 'feed' }, list.map((n) => h('li', { class: `feed-item${toMs(n.createdAt) > since ? ' unread' : ''}` },
      h('span', { class: `feed-icon cat-${n.category}` }, svgIcon(CAT_ICON[n.category] || ICONS.bell, 18)),
      h('div', null, h('strong', null, n.title), h('p', null, n.message)),
      h('time', null, timeAgo(toMs(n.createdAt)))))) : emptyState('Nothing new', 'Class reminders and feedback from your tutor will show up here.'));
}

function contactBlock(academy) {
  const wa = digitsOnly(academy.tutorWhatsapp || academy.tutorPhone).replace(/^\+/, '');
  const items = [
    academy.tutorPhone && button('Call', { kind: 'secondary', icon: 'phone', href: `tel:${digitsOnly(academy.tutorPhone)}`, small: true }),
    wa && button('WhatsApp', { kind: 'secondary', icon: 'whatsapp', href: `https://wa.me/${wa}`, target: '_blank', small: true }),
    academy.tutorEmail && button('Email', { kind: 'secondary', icon: 'mail', href: `mailto:${academy.tutorEmail}`, small: true })
  ].filter(Boolean);
  if (!items.length) return null;
  return h('section', null, sectionHead('Contact your tutor'), h('div', { class: 'row-wrap' }, items), academy.callingHours && h('p', { class: 'muted small' }, `Best time to call: ${academy.callingHours}`));
}

/* ─────────────── Attendance ─────────────── */
function attendanceTab(ctx, d) {
  const now = new Date();
  const cal = (ctx.drafts.cal ||= { y: now.getFullYear(), m: now.getMonth() });
  const move = (delta) => { const dt = new Date(cal.y, cal.m + delta, 1); cal.y = dt.getFullYear(); cal.m = dt.getMonth(); ctx.rerender(); };
  const byDate = {};
  (ctx.ws.attendance || []).forEach((a) => { (byDate[a.dateIso] ||= a); });
  const sched = d.batch ? parseDays(d.batch.daysCsv) : new Set();
  const first = new Date(cal.y, cal.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const dim = new Date(cal.y, cal.m + 1, 0).getDate();
  const todayStr = todayIso();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(h('span', { class: 'cal-cell blank', 'aria-hidden': 'true' }));
  const counts = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
  for (let day = 1; day <= dim; day++) {
    const dt = new Date(cal.y, cal.m, day, 12); const iso = toIso(dt);
    const rec = byDate[iso];
    if (rec) counts[rec.status] = (counts[rec.status] || 0) + 1;
    const planned = !rec && sched.has(dayCodeOf(dt));
    cells.push(h('span', {
      class: `cal-cell${rec ? ' st-' + rec.status.toLowerCase() : ''}${planned ? ' planned' : ''}${iso === todayStr ? ' today' : ''}`,
      title: rec ? `${fmtDateLong(iso)} — ${rec.status.toLowerCase()}` : planned ? `${fmtDateLong(iso)} — class day` : fmtDateLong(iso)
    }, String(day)));
  }
  const monthTotal = Object.values(counts).reduce((a, b) => a + b, 0);
  const recent = (ctx.ws.attendance || []).slice(0, 12);
  return h('div', { class: 'stack' },
    sectionHead('Attendance', d.pct !== null && h('span', { class: 'big-pct' }, `${d.pct}% overall`)),
    !d.isLinked && !ctx.ws.attendance?.length
      ? emptyState('No attendance yet', 'Your tutor marks attendance in the Android app. It appears here once your profile is linked.')
      : h('div', { class: 'stack' },
        h('div', { class: 'calendar', role: 'group', 'aria-label': `Attendance calendar for ${fmtMonth(`${cal.y}-${String(cal.m + 1).padStart(2, '0')}`)}` },
          h('div', { class: 'cal-head' },
            h('button', { class: 'icon-btn', 'aria-label': 'Previous month', onClick: () => move(-1) }, svgIcon(ICONS.chevL)),
            h('strong', null, fmtMonth(`${cal.y}-${String(cal.m + 1).padStart(2, '0')}`)),
            h('button', { class: 'icon-btn', 'aria-label': 'Next month', onClick: () => move(1) }, svgIcon(ICONS.chevR))),
          h('div', { class: 'cal-grid cal-dow', 'aria-hidden': 'true' }, ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => h('span', null, x))),
          h('div', { class: 'cal-grid' }, cells),
          h('div', { class: 'legend' }, [['PRESENT', 'Present'], ['LATE', 'Late'], ['ABSENT', 'Absent'], ['EXCUSED', 'Excused']].map(([k, t]) => h('span', null, h('i', { class: `dot st-${k.toLowerCase()}` }), `${t} ${counts[k] || 0}`)), h('span', null, h('i', { class: 'dot planned' }), 'Class day'))),
        monthTotal > 0 && h('p', { class: 'muted' }, `${counts.PRESENT + counts.LATE + counts.EXCUSED} of ${monthTotal} marked classes attended this month.`),
        recent.length > 0 && h('section', null, sectionHead('Recent classes'),
          h('ul', { class: 'rows' }, recent.map((a) => h('li', { class: 'row' }, h('span', null, fmtDateShort(a.dateIso)), statusChip(a.status)))))));
}

/* ─────────────── Homework ─────────────── */
function homeworkTab(ctx, d) {
  const items = d.logs.filter((l) => !l.cancelled && (String(l.topicTaught || '').trim() || String(l.homeworkAssigned || '').trim() || hwImages(l).length)).slice(0, 30);
  return h('div', { class: 'stack' },
    sectionHead('Homework', d.pendingHw.length > 0 && chip(`${d.pendingHw.length} to submit`, 'warn')),
    items.length ? items.map((l) => homeworkCard(ctx, d, l)) : emptyState('No homework yet', 'When your tutor shares a class topic or worksheet, it will appear here.'));
}

function homeworkCard(ctx, d, log) {
  const sub = d.subBy[log.id];
  const draft = (ctx.drafts[`hw:${log.id}`] ||= { text: '', images: [], editing: false, busy: false });
  const photos = hwImages(log).map(imgSrc);
  const hasHw = Boolean(String(log.homeworkAssigned || '').trim() || photos.length);
  const locked = Boolean(sub?.checked);
  const formOpen = hasHw && !locked && (!sub || draft.editing);

  const startEdit = () => {
    draft.editing = true; draft.text = sub.answerText || '';
    draft.images = subImages(sub).map((b) => ({ base64: b, originalKb: sub.imageOriginalKb || 0, compressedKb: Math.max(1, Math.round((b.length * 0.75) / 1024)) }));
    ctx.rerender();
  };
  const submit = async () => {
    if (!draft.text.trim() && !draft.images.length) { toast('Add your answer or at least one photo first.', 'error'); return; }
    draft.busy = true; ctx.rerender();
    try {
      await ctx.backend.submitHomework({
        academyId: ctx.academyId, ownerUid: ctx.ws.academy.ownerUid, sessionLogId: log.id, studentName: d.name, linkedStudentId: d.linkedId,
        answerText: draft.text, images: draft.images.map((i) => i.base64),
        originalKb: draft.images.reduce((a, i) => a + (i.originalKb || 0), 0), compressedKb: draft.images.reduce((a, i) => a + (i.compressedKb || 0), 0)
      });
      toast(sub ? 'Answer updated' : 'Homework submitted'); draft.text = ''; draft.images = []; draft.editing = false;
    } catch (e) { toast(friendlyError(e, 'Could not submit. Please try again.'), 'error'); }
    draft.busy = false; ctx.rerender();
  };

  return h('article', { class: 'card hw' },
    h('header', { class: 'card-head' }, h('div', null, h('p', { class: 'muted small' }, fmtDateLong(log.dateIso)), h('h3', null, String(log.topicTaught || '').trim() || 'Class notes')),
      sub ? statusChip(sub.reviewStatus || (sub.checked ? 'REVIEWED' : 'SUBMITTED')) : hasHw ? chip('Not submitted', 'warn') : null),
    String(log.homeworkAssigned || '').trim() && h('div', { class: 'hw-task' }, h('strong', null, 'Homework'), h('p', null, log.homeworkAssigned)),
    thumbStrip(photos),
    sub && h('div', { class: 'answer' },
      h('strong', null, 'Your answer'),
      sub.answerText && h('p', null, sub.answerText),
      sub.imageCleared ? h('p', { class: 'muted small' }, 'Photos were cleared after your tutor checked them.') : thumbStrip(subImages(sub).map(imgSrc), { size: 'sm' }),
      sub.tutorRemark && h('p', { class: `remark remark-${(sub.reviewStatus || '').toLowerCase()}` }, h('strong', null, 'Tutor: '), sub.tutorRemark),
      !locked && !formOpen && h('div', { class: 'row-wrap' }, button('Edit answer', { kind: 'secondary', small: true, onClick: startEdit }))),
    formOpen && h('form', { class: 'answer-form', onSubmit: (e) => { e.preventDefault(); submit(); } },
      field('Your answer', boundInput(draft, 'text', { id: `hw-text-${log.id}`, multiline: true, rows: 3, maxLength: 2000, placeholder: 'Type your answer, or attach photos of your notebook' })),
      photoPicker(draft, { max: 4, rerender: ctx.rerender, label: 'Add photos' }),
      h('div', { class: 'row-wrap' },
        button(sub ? 'Update answer' : 'Submit homework', { type: 'submit', busy: draft.busy, icon: 'send' }),
        sub && button('Cancel', { kind: 'ghost', onClick: () => { draft.editing = false; ctx.rerender(); } }))));
}

/* ─────────────── Fees ─────────────── */
function feesTab(ctx, d) {
  const { ws } = ctx; const academy = ws.academy || {};
  const cur = monthKeyOf();
  const fees = [...(ws.fees || [])].sort((a, b) => String(b.monthKey).localeCompare(String(a.monthKey)));
  const draft = (ctx.drafts.claim ||= { month: cur, amount: '', note: '', images: [], busy: false, amountTouched: false });
  const openMonths = [...new Set([cur, ...fees.filter((f) => f.status !== 'PAID').map((f) => f.monthKey)])].sort().reverse();
  if (!openMonths.includes(draft.month)) draft.month = cur;
  const fee = fees.find((f) => f.monthKey === draft.month);
  const fallbackAmount = fee?.amount ?? d.linked?.monthlyFee ?? d.batch?.defaultMonthlyFee ?? 0;
  if (!draft.amountTouched) draft.amount = String(fallbackAmount || '');
  const claim = (ws.claims || []).find((c) => c.monthKey === draft.month);
  const paid = fee?.status === 'PAID' || claim?.status === 'APPROVED';
  const upi = String(academy.upiId || '').trim();
  const amountNum = Number(draft.amount) || 0;
  const upiLink = upi ? `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(academy.academyName || 'Academy')}${amountNum ? `&am=${amountNum}` : ''}&cu=INR&tn=${encodeURIComponent(`${academy.academyName || 'Academy'} Fee ${draft.month}`)}` : '';

  const submit = async () => {
    if (amountNum <= 0) { toast('Enter the amount you paid.', 'error'); return; }
    if (!draft.note.trim() && !draft.images.length) { toast('Add the UPI reference or a payment screenshot so your tutor can verify it.', 'error'); return; }
    draft.busy = true; ctx.rerender();
    try {
      await ctx.backend.submitPaymentClaim({
        academyId: ctx.academyId, ownerUid: academy.ownerUid, studentId: d.linkedId, studentName: d.name, monthKey: draft.month,
        amount: amountNum, upiIdUsed: upi, note: draft.note, proofBase64: draft.images[0]?.base64 || ''
      });
      toast('Sent to your tutor for verification'); draft.note = ''; draft.images = []; draft.amountTouched = false;
    } catch (e) { toast(friendlyError(e, 'Could not send your payment details.'), 'error'); }
    draft.busy = false; ctx.rerender();
  };

  const monthSelect = h('select', { id: 'claim-month', onChange: (e) => { draft.month = e.target.value; draft.amountTouched = false; ctx.rerender(); } },
    openMonths.map((m) => h('option', { value: m, selected: m === draft.month }, fmtMonth(m))));

  return h('div', { class: 'stack' },
    sectionHead('Fees'),
    h('section', { class: 'card fee-card' },
      h('header', { class: 'card-head' }, h('div', null, h('p', { class: 'muted small' }, fmtMonth(draft.month)), h('h3', { class: 'fee-amount' }, inr(fallbackAmount))),
        statusChip(paid ? 'PAID' : fee?.status || 'PENDING')),
      fee?.billingMode === 'PER_CLASS' && h('p', { class: 'muted' }, `${fee.attendedClasses || 0} classes × ${inr(fee.ratePerClass)}`),
      fee?.paidDateIso && h('p', { class: 'muted' }, `Paid on ${fmtDateLong(fee.paidDateIso)}`),
      !fee && h('p', { class: 'muted small' }, 'This amount is an estimate from your batch fee. Your tutor will confirm it.')),
    paid ? h('div', { class: 'notice notice-good' }, h('strong', null, 'This month is paid'), h('p', null, claim?.status === 'APPROVED' ? 'Your tutor verified your payment.' : 'Nothing more to do.'))
      : h('section', { class: 'card pay' },
        h('h3', null, 'Pay your fee'),
        upi ? h('div', { class: 'upi' },
          h('div', null, h('span', { class: 'muted small' }, 'UPI ID'), h('strong', { class: 'upi-id' }, upi)),
          h('div', { class: 'row-wrap' },
            button('Copy UPI ID', { kind: 'secondary', icon: 'copy', small: true, onClick: () => copyText(upi) }),
            button('Open UPI app', { kind: 'secondary', icon: 'wallet', small: true, href: upiLink }))) : h('p', { class: 'muted' }, 'Your tutor has not added a UPI ID yet. Ask them how to pay.'),
        academy.paymentQrBase64 && h('div', { class: 'qr' }, h('img', { src: imgSrc(academy.paymentQrBase64), alt: `UPI QR code for ${academy.academyName || 'the academy'}` }), h('span', { class: 'muted small' }, 'Scan with any UPI app')),
        h('hr'),
        h('h3', null, 'Tell your tutor you have paid'),
        claim && h('div', { class: `notice${claim.status === 'REJECTED' ? ' notice-bad' : ''}` },
          h('div', { class: 'row-between' }, h('strong', null, `Last update for ${fmtMonth(claim.monthKey)}`), statusChip(claim.status)),
          claim.tutorNote && h('p', null, `Tutor: ${claim.tutorNote}`),
          claim.status === 'PENDING' && h('p', null, 'Waiting for your tutor to verify. You can send updated details below.')),
        h('form', { class: 'stack', onSubmit: (e) => { e.preventDefault(); submit(); } },
          openMonths.length > 1 && field('Month', monthSelect),
          field('Amount paid (₹)', boundInput(draft, 'amount', { id: 'claim-amount', type: 'number', inputMode: 'decimal' })),
          field('UPI reference or note', boundInput(draft, 'note', { id: 'claim-note', maxLength: 300, placeholder: 'e.g. UPI ref 4821 9930 1277' })),
          photoPicker(draft, { max: 1, rerender: ctx.rerender, label: 'Add payment screenshot' }),
          button(claim ? 'Send updated details' : 'I have paid', { type: 'submit', busy: draft.busy, icon: 'check' }))),
    fees.length > 0 && h('section', null, sectionHead('Fee history'),
      h('ul', { class: 'rows' }, fees.map((f) => h('li', { class: 'row' },
        h('div', null, h('strong', null, fmtMonth(f.monthKey)), f.paidDateIso && h('div', { class: 'muted small' }, `Paid ${fmtDateShort(f.paidDateIso)}`)),
        h('div', { class: 'row-right' }, h('span', null, inr(f.amount)), statusChip(f.status)))))));
}

export async function confirmLeave() {
  return confirmDialog({ title: 'Leave this academy?', body: 'You will stop seeing classes, homework and fees. You can rejoin any time with the academy code.', confirmLabel: 'Leave academy', danger: true });
}
