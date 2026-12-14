// Tutor dashboard. Reads everything the tutor owns, and performs the same cloud-native
// actions as the Android app (review homework, verify payments, send announcements).
// Batches / students / attendance / fees are created in the Android app and synced up.
import {
  h, svgIcon, ICONS, imgSrc, inr, fmtDateShort, fmtDateLong, fmtMonth, monthKeyOf, readableDays, safeUrl, digitsOnly,
  toMs, timeAgo, copyText, toast, friendlyError, initials
} from './util.js';
import { chip, emptyState, sectionHead, button, field, boundInput, thumbStrip, statusChip, confirmDialog } from './ui.js';

export const tutorTabs = [
  { id: 'home', label: 'Overview', icon: ICONS.home },
  { id: 'homework', label: 'Homework', icon: ICONS.book },
  { id: 'payments', label: 'Payments', icon: ICONS.wallet },
  { id: 'students', label: 'Students', icon: ICONS.users },
  { id: 'classes', label: 'Classes', icon: ICONS.calendar },
  { id: 'announce', label: 'Announce', icon: ICONS.send }
];

const ATTENDED = new Set(['PRESENT', 'LATE', 'EXCUSED']);
const subImages = (s) => {
  const list = (s.answerImagesBase64 || []).filter(Boolean);
  return (list.length ? list : s.answerImageBase64 ? [s.answerImageBase64] : []).slice(0, 4);
};

export function tutorCounts(ws) {
  return {
    review: (ws.submissions || []).filter((s) => !s.checked && s.reviewStatus !== 'NEEDS_REVISION').length,
    payments: (ws.claims || []).filter((c) => c.status === 'PENDING').length,
    unlinked: (ws.enrollments || []).filter((e) => !e.linkedStudentId).length
  };
}

export function renderTutorTab(tab, ctx) {
  const body = { home: overview, homework: homeworkReview, payments: payments, students: students, classes: classes, announce: announce }[tab] || overview;
  return h('div', { class: 'stack' }, body(ctx));
}

/* ─────────────── Overview ─────────────── */
function overview(ctx) {
  const { ws } = ctx; const a = ws.academy || {}; const c = tutorCounts(ws);
  const code = ctx.academyId;
  const shareText = `Join ${a.academyName || "Bindu's Academy"} online.\n1. Open ${location.origin}${location.pathname.replace(/[^/]*$/, '')}app.html?code=${encodeURIComponent(code)}\n2. Sign in with Google\nAcademy code: ${code}`;
  const recent = (ws.logs || []).slice(0, 4);
  return h('div', { class: 'stack' },
    h('div', { class: 'greeting' },
      h('div', { class: 'avatar avatar-lg', 'aria-hidden': 'true' }, initials(a.tutorName || ctx.user.name)),
      h('div', null, h('h1', null, `Welcome back, ${(a.tutorName || ctx.user.name || 'Tutor').split(' ')[0]}`), h('p', { class: 'muted' }, a.academyName || "Bindu's Academy"))),
    h('section', { class: 'card join-code' },
      h('div', null, h('p', { class: 'muted small' }, 'Academy join code'), h('p', { class: 'code' }, code)),
      h('div', { class: 'row-wrap' },
        button('Copy code', { kind: 'secondary', icon: 'copy', small: true, onClick: () => copyText(code) }),
        button('Share on WhatsApp', { kind: 'secondary', icon: 'whatsapp', small: true, href: `https://wa.me/?text=${encodeURIComponent(shareText)}`, target: '_blank' }))),
    h('div', { class: 'stats' },
      attention('Homework to review', c.review, () => ctx.go('homework')),
      attention('Payments to verify', c.payments, () => ctx.go('payments')),
      attention('Not linked yet', c.unlinked, () => ctx.go('students'))),
    h('div', { class: 'notice' }, h('strong', null, 'Where things are managed'),
      h('p', null, 'Add batches, students, attendance and fees in the Android app, then tap Sync Now. They appear here within seconds. Reviewing homework, verifying payments and announcements work from either place.')),
    recent.length > 0 && h('section', null, sectionHead('Recent classes'),
      h('ul', { class: 'rows' }, recent.map((l) => h('li', { class: 'row' },
        h('div', null, h('strong', null, l.cancelled ? 'Cancelled' : l.topicTaught || 'Class'), h('div', { class: 'muted small' }, `${fmtDateShort(l.dateIso)} · ${(ws.batches.find((b) => b.id === l.batchId) || {}).name || ''}`)),
        l.cancelled ? chip('Cancelled', 'bad') : l.homeworkStatus && l.homeworkStatus !== 'NONE' ? statusChip(l.homeworkStatus) : null)))));
}
const attention = (label, n, onClick) => h('button', { class: `stat${n > 0 ? ' attention' : ''}`, type: 'button', onClick },
  h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, String(n)), h('span', { class: 'stat-sub' }, n > 0 ? 'Needs you' : 'All clear'));

/* ─────────────── Homework review ─────────────── */
function homeworkReview(ctx) {
  const ws = ctx.ws; const f = (ctx.drafts.hwFilter ||= { v: 'todo' });
  const todo = ws.submissions.filter((s) => !s.checked && s.reviewStatus !== 'NEEDS_REVISION');
  const done = ws.submissions.filter((s) => s.checked || s.reviewStatus === 'NEEDS_REVISION');
  const list = f.v === 'todo' ? todo : done;
  return h('div', { class: 'stack' },
    sectionHead('Homework'),
    h('div', { class: 'seg', role: 'tablist' },
      [['todo', `To review (${todo.length})`], ['done', `Checked (${done.length})`]].map(([v, t]) =>
        h('button', { role: 'tab', 'aria-selected': String(f.v === v), class: f.v === v ? 'on' : '', onClick: () => { f.v = v; ctx.rerender(); } }, t))),
    list.length ? list.map((s) => submissionCard(ctx, s)) : emptyState(f.v === 'todo' ? 'Nothing to review' : 'No checked homework yet', f.v === 'todo' ? 'New submissions from students will appear here.' : undefined));
}

function submissionCard(ctx, s) {
  const ws = ctx.ws; const draft = (ctx.drafts[`rv:${s.id}`] ||= { remark: s.tutorRemark || '', clear: true, busy: false });
  const log = ws.logs.find((l) => l.id === s.sessionLogId);
  const batch = log && ws.batches.find((b) => b.id === log.batchId);
  const open = !s.checked;
  const act = async (status) => {
    draft.busy = true; ctx.rerender();
    try {
      await ctx.backend.reviewSubmission({ academyId: ctx.academyId, submission: s, status, remark: draft.remark, clearPhotos: status === 'REVIEWED' && draft.clear && subImages(s).length > 0 });
      toast(status === 'REVIEWED' ? 'Marked reviewed — student notified' : 'Sent back for revision — student notified');
    } catch (e) { toast(friendlyError(e, 'Could not save the review.'), 'error'); }
    draft.busy = false; ctx.rerender();
  };
  return h('article', { class: 'card' },
    h('header', { class: 'card-head' },
      h('div', null, h('h3', null, s.studentName), h('p', { class: 'muted small' }, `${batch?.name || 'Class'} · ${log ? fmtDateShort(log.dateIso) : ''} · sent ${timeAgo(toMs(s.submittedAt))}`)),
      statusChip(s.reviewStatus || (s.checked ? 'REVIEWED' : 'SUBMITTED'))),
    log?.topicTaught && h('p', { class: 'muted' }, `Topic: ${log.topicTaught}`),
    log?.homeworkAssigned && h('div', { class: 'hw-task' }, h('strong', null, 'Task'), h('p', null, log.homeworkAssigned)),
    s.answerText && h('div', { class: 'answer' }, h('strong', null, 'Answer'), h('p', null, s.answerText)),
    s.imageCleared ? h('p', { class: 'muted small' }, 'Photos were cleared after checking.') : thumbStrip(subImages(s).map(imgSrc)),
    !s.answerText && !subImages(s).length && !s.imageCleared && h('p', { class: 'muted small' }, 'No text or photos in this submission.'),
    open ? h('div', { class: 'review-box' },
      field('Remark for the student', boundInput(draft, 'remark', { id: `remark-${s.id}`, maxLength: 300, placeholder: 'Optional — e.g. Good working, redo question 5' })),
      subImages(s).length > 0 && h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: draft.clear, onChange: (e) => { draft.clear = e.target.checked; } }),
        h('span', null, 'Delete photos after marking reviewed (saves storage)')),
      h('div', { class: 'row-wrap' },
        button('Mark reviewed', { icon: 'check', busy: draft.busy, onClick: () => act('REVIEWED') }),
        button('Needs revision', { kind: 'secondary', busy: draft.busy, onClick: () => act('NEEDS_REVISION') })))
      : s.tutorRemark && h('p', { class: 'remark' }, h('strong', null, 'Your remark: '), s.tutorRemark));
}

/* ─────────────── Payments ─────────────── */
function payments(ctx) {
  const claims = ctx.ws.claims;
  const pending = claims.filter((c) => c.status === 'PENDING');
  const history = claims.filter((c) => c.status !== 'PENDING').slice(0, 20);
  return h('div', { class: 'stack' },
    sectionHead('Payments'),
    h('div', { class: 'notice' }, h('strong', null, 'After approving, mark the fee as Paid in the Android app'),
      h('p', null, 'Approving here confirms the payment and notifies the student. Your fee ledger lives on your phone, so tap Paid there too to keep both in step.')),
    pending.length ? pending.map((c) => claimCard(ctx, c)) : emptyState('No payments waiting', 'When a student taps “I have paid”, the details appear here for you to verify.'),
    history.length > 0 && h('section', null, sectionHead('Earlier'),
      h('ul', { class: 'rows' }, history.map((c) => h('li', { class: 'row' },
        h('div', null, h('strong', null, c.studentName), h('div', { class: 'muted small' }, `${fmtMonth(c.monthKey)} · ${inr(c.amount)}`)), statusChip(c.status))))));
}

function claimCard(ctx, c) {
  const draft = (ctx.drafts[`cl:${c.id}`] ||= { note: '', busy: false });
  const act = async (approve) => {
    if (approve) {
      const ok = await confirmDialog({ title: 'Approve this payment?', body: `${c.studentName} · ${fmtMonth(c.monthKey)} · ${inr(c.amount)}. The proof screenshot will be deleted and the student notified.`, confirmLabel: 'Approve payment' });
      if (!ok) return;
    }
    draft.busy = true; ctx.rerender();
    try { await ctx.backend.reviewClaim({ academyId: ctx.academyId, claim: c, approve, note: draft.note }); toast(approve ? 'Payment approved — student notified' : 'Asked the student to recheck'); }
    catch (e) { toast(friendlyError(e, 'Could not update this payment.'), 'error'); }
    draft.busy = false; ctx.rerender();
  };
  return h('article', { class: 'card' },
    h('header', { class: 'card-head' }, h('div', null, h('h3', null, c.studentName), h('p', { class: 'muted small' }, `${fmtMonth(c.monthKey)} · sent ${timeAgo(toMs(c.createdAt))}`)), h('strong', { class: 'fee-amount sm' }, inr(c.amount))),
    c.transactionNote && h('p', null, c.transactionNote),
    c.upiIdUsed && h('p', { class: 'muted small' }, `Paid to ${c.upiIdUsed}`),
    c.proofImageBase64 ? thumbStrip([imgSrc(c.proofImageBase64)], { size: 'lg' }) : h('p', { class: 'muted small' }, 'No screenshot attached.'),
    h('div', { class: 'review-box' },
      field('Note to student (optional)', boundInput(draft, 'note', { id: `cnote-${c.id}`, maxLength: 300, placeholder: 'e.g. Amount does not match — please check' })),
      h('div', { class: 'row-wrap' },
        button('Approve payment', { icon: 'check', busy: draft.busy, onClick: () => act(true) }),
        button('Ask to recheck', { kind: 'secondary', busy: draft.busy, onClick: () => act(false) }))));
}

/* ─────────────── Students ─────────────── */
function students(ctx) {
  const { ws } = ctx; const cur = monthKeyOf();
  const batchName = (id) => ws.batches.find((b) => b.id === id)?.name || '—';
  const unlinked = ws.enrollments.filter((e) => !e.linkedStudentId);
  const rows = ws.students.filter((s) => s.active !== false).map((s) => {
    const att = ws.attendance.filter((a) => a.studentId === s.id);
    const pct = att.length ? Math.round((att.filter((a) => ATTENDED.has(a.status)).length / att.length) * 100) : null;
    const fee = ws.fees.find((f) => f.studentId === s.id && f.monthKey === cur);
    return { s, pct, fee };
  });
  return h('div', { class: 'stack' },
    sectionHead('Students', chip(`${rows.length} enrolled`, 'neutral')),
    unlinked.length > 0 && h('section', { class: 'notice' }, h('strong', null, `${unlinked.length} student${unlinked.length > 1 ? 's have' : ' has'} joined but ${unlinked.length > 1 ? 'are' : 'is'} not linked`),
      h('p', null, 'Open the Android app → Students → link each one to their record. Attendance and fees then show up for them.'),
      h('ul', { class: 'plain' }, unlinked.map((e) => h('li', null, `${e.studentName} · ${batchName(e.batchId)}`)))),
    rows.length ? h('ul', { class: 'rows roomy' }, rows.map(({ s, pct, fee }) => h('li', { class: 'row student-row' },
      h('div', { class: 'avatar', 'aria-hidden': 'true' }, initials(s.name)),
      h('div', { class: 'grow' }, h('strong', null, s.name), h('div', { class: 'muted small' }, `${batchName(s.batchId)}${s.phone ? ' · ' : ''}`, s.phone && h('a', { href: `tel:${digitsOnly(s.phone)}` }, s.phone))),
      h('div', { class: 'row-right' },
        pct !== null && h('span', { class: 'muted small' }, `${pct}% present`),
        fee ? statusChip(fee.status) : null,
        !s.linkedUid && chip('Not on web', 'neutral'))))) : emptyState('No students synced yet', 'Add students in the Android app and tap Sync Now.'));
}

/* ─────────────── Classes ─────────────── */
function classes(ctx) {
  const { ws } = ctx;
  return h('div', { class: 'stack' },
    sectionHead('Classes'),
    ws.batches.length ? ws.batches.map((b) => {
      const link = safeUrl(b.meetingLink);
      const count = ws.students.filter((s) => s.batchId === b.id && s.active !== false).length;
      const last = ws.logs.find((l) => l.batchId === b.id && !l.cancelled && l.topicTaught);
      return h('article', { class: 'card' },
        h('header', { class: 'card-head' }, h('div', null, h('h3', null, b.name), h('p', { class: 'muted small' }, `${b.subject} · ${readableDays(b.daysCsv)} · ${b.timeSlot}`)), chip(`${count} student${count === 1 ? '' : 's'}`, 'neutral')),
        last && h('p', { class: 'muted' }, `Last topic (${fmtDateShort(last.dateIso)}): ${last.topicTaught}`),
        h('div', { class: 'row-wrap' }, link ? button('Open class link', { kind: 'secondary', icon: 'video', small: true, href: link, target: '_blank' }) : h('span', { class: 'muted small' }, 'No class link added'),
          h('span', { class: 'muted small' }, b.billingMode === 'PER_CLASS' ? `${inr(b.perClassRate)} per class` : `${inr(b.defaultMonthlyFee)} / month`)));
    }) : emptyState('No batches synced yet', 'Create a batch in the Android app and tap Sync Now.'));
}

/* ─────────────── Announcements ─────────────── */
function announce(ctx) {
  const { ws } = ctx;
  const draft = (ctx.drafts.announce ||= { title: '', message: '', category: 'REMINDER', audience: 'all', batchId: '', studentUid: '', busy: false });
  const linkedStudents = ws.students.filter((s) => s.linkedUid && s.active !== false);
  const send = async () => {
    if (!draft.title.trim() || !draft.message.trim()) { toast('Add a title and a message.', 'error'); return; }
    if (draft.audience === 'batch' && !draft.batchId) { toast('Choose a batch.', 'error'); return; }
    if (draft.audience === 'student' && !draft.studentUid) { toast('Choose a student.', 'error'); return; }
    draft.busy = true; ctx.rerender();
    try {
      await ctx.backend.sendNotification({
        academyId: ctx.academyId, title: draft.title, message: draft.message, category: draft.category,
        batchId: draft.audience === 'batch' ? draft.batchId : '', targetStudentUid: draft.audience === 'student' ? draft.studentUid : ''
      });
      toast('Announcement sent'); draft.title = ''; draft.message = '';
    } catch (e) { toast(friendlyError(e, 'Could not send the announcement.'), 'error'); }
    draft.busy = false; ctx.rerender();
  };
  const select = (key, options, id) => h('select', { id, onChange: (e) => { draft[key] = e.target.value; ctx.rerender(); } },
    options.map(([v, t]) => h('option', { value: v, selected: draft[key] === v }, t)));
  return h('div', { class: 'stack' },
    sectionHead('Announce'),
    h('form', { class: 'card stack', onSubmit: (e) => { e.preventDefault(); send(); } },
      field('Title', boundInput(draft, 'title', { id: 'an-title', maxLength: 100, placeholder: 'e.g. Class moved to 6 PM today' })),
      field('Message', boundInput(draft, 'message', { id: 'an-msg', multiline: true, rows: 3, maxLength: 500, placeholder: 'What should students know?' })),
      h('div', { class: 'grid-2' },
        field('Type', select('category', [['REMINDER', 'Reminder'], ['LIVE_CLASS', 'Live class'], ['HOMEWORK', 'Homework'], ['FEE', 'Fees']], 'an-cat')),
        field('Send to', select('audience', [['all', 'Everyone'], ['batch', 'One batch'], ['student', 'One student']], 'an-aud'))),
      draft.audience === 'batch' && field('Batch', select('batchId', [['', 'Choose a batch'], ...ws.batches.map((b) => [b.id, b.name])], 'an-batch')),
      draft.audience === 'student' && field('Student', select('studentUid', [['', 'Choose a student'], ...linkedStudents.map((s) => [s.linkedUid, s.name])], 'an-stu'), linkedStudents.length ? undefined : 'Students appear here once they have joined and been linked.'),
      button('Send announcement', { type: 'submit', icon: 'send', busy: draft.busy })),
    ws.notifications.length > 0 && h('section', null, sectionHead('Sent'),
      h('ul', { class: 'feed' }, ws.notifications.slice(0, 10).map((n) => h('li', { class: 'feed-item' },
        h('span', { class: `feed-icon cat-${n.category}` }, svgIcon(ICONS.bell, 18)),
        h('div', null, h('strong', null, n.title), h('p', null, n.message), h('p', { class: 'muted small' }, n.targetStudentUid ? 'To one student' : n.batchId ? 'To one batch' : 'To everyone')),
        h('time', null, timeAgo(toMs(n.createdAt))))))));
}
