// Bindu's Academy — web app entry. Handles sign-in, role detection (tutor vs student) and the app shell.
import { CONFIG, firebaseConfigured } from './config.js';
import { h, svgIcon, ICONS, toast, friendlyError, initials, renderLock } from './util.js';
import { button, field, boundInput, emptyState } from './ui.js';
import { studentTabs, renderStudentTab, derive, confirmLeave } from './student.js';
import { tutorTabs, renderTutorTab, tutorCounts } from './tutor.js';

const root = document.getElementById('root');
const params = new URLSearchParams(location.search);
const demoRole = params.get('demo');

const app = {
  phase: 'loading',   // loading | setup | error | signin | resolving | join | student | tutor
  user: null, role: null, academyId: '', ws: null, backend: null,
  drafts: {}, menuOpen: false, issues: new Set(), errorText: '', joinMsg: ''
};
let unsubWs = () => {}, unsubOwned = () => {};

/* ─────────────── rendering ─────────────── */
let raf = 0;
export function rerender() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; draw(); });
}
renderLock.onRelease = rerender;

function draw() {
  if (renderLock.on) return;
  const active = document.activeElement;
  const keep = active && active.id && root.contains(active) ? { id: active.id, s: active.selectionStart, e: active.selectionEnd } : null;
  const y = window.scrollY;
  root.replaceChildren(view());
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) { el.focus({ preventScroll: true }); try { if (keep.s != null) el.setSelectionRange(keep.s, keep.e); } catch { /* number inputs */ } }
  }
  window.scrollTo(0, y);
}

const currentTab = (tabs) => { const t = location.hash.slice(1); return tabs.some((x) => x.id === t) ? t : 'home'; };
const go = (tab) => { if (location.hash.slice(1) === tab) { window.scrollTo({ top: 0 }); rerender(); } else location.hash = tab; };
window.addEventListener('hashchange', () => { window.scrollTo({ top: 0 }); app.menuOpen = false; rerender(); });
document.addEventListener('click', (e) => { if (app.menuOpen && !e.target.closest('.user-menu')) { app.menuOpen = false; rerender(); } });

function view() {
  document.title = `${CONFIG.appName} — Web app`;
  switch (app.phase) {
    case 'loading': case 'resolving': return splash(app.phase === 'resolving' ? 'Finding your classroom…' : 'Loading…');
    case 'setup': return setupScreen();
    case 'error': return errorScreen();
    case 'signin': return signInScreen();
    case 'join': return joinScreen();
    case 'student': case 'tutor': return appShell();
    default: return splash('Loading…');
  }
}

/* ─────────────── brand + small screens ─────────────── */
const brand = () => h('a', { class: 'brand', href: 'index.html', 'aria-label': `${CONFIG.appName} home` },
  h('img', { src: 'assets/logo.png', alt: '', width: 32, height: 32 }), h('span', null, CONFIG.appName));

const pulseLine = () => {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 120 32'); s.setAttribute('class', 'pulse-line'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', 'M0 18 H34 L42 6 L54 28 L64 12 L70 18 H120'); s.append(p); return s;
};

function splash(text) {
  return h('div', { class: 'center-screen' }, pulseLine(), h('p', { class: 'muted' }, text));
}

function setupScreen() {
  return h('div', { class: 'center-screen' }, h('div', { class: 'panel' },
    brand(),
    h('h1', null, 'One setup step left'),
    h('p', null, 'This website talks to the same Firebase project as your Android app. Add your Firebase web settings to ', h('code', null, 'js/config.js'), ' and reload.'),
    h('ol', { class: 'steps' },
      h('li', null, 'Firebase Console → Project settings → Your apps → add a Web app.'),
      h('li', null, 'Copy the config values into js/config.js.'),
      h('li', null, 'Authentication → Settings → Authorized domains → add this website’s address.')),
    h('p', { class: 'muted small' }, 'The README has the full walkthrough with screenshots-free, copy-paste steps.'),
    h('div', { class: 'row-wrap' }, button('Preview as student', { href: '?demo=student', kind: 'secondary' }), button('Preview as tutor', { href: '?demo=tutor', kind: 'secondary' }))));
}

function errorScreen() {
  return h('div', { class: 'center-screen' }, h('div', { class: 'panel' }, brand(), h('h1', null, 'Can’t reach the server'),
    h('p', null, app.errorText || 'Check your internet connection and try again.'),
    button('Try again', { onClick: () => location.reload() })));
}

const IN_APP = /FBAN|FBAV|Instagram|Snapchat|Line\/|MicroMessenger|; wv\)|GSA\//i;
function signInScreen() {
  const busy = app.drafts.signin?.busy;
  return h('div', { class: 'center-screen' }, h('div', { class: 'panel signin' },
    brand(),
    h('h1', null, 'Sign in to your classroom'),
    h('p', null, 'Students and tutors sign in with Google. Use the same Google account you use in the Android app and everything will already be here.'),
    IN_APP.test(navigator.userAgent) && h('div', { class: 'notice notice-bad' }, h('strong', null, 'Open this page in your browser'), h('p', null, 'Google blocks sign-in inside other apps. Tap the menu (⋯) and choose “Open in Safari” or “Open in Chrome”.')),
    h('button', {
      class: `btn btn-google${busy ? ' is-busy' : ''}`, type: 'button', disabled: busy,
      onClick: async () => {
        app.drafts.signin = { busy: true }; rerender();
        try { await app.backend.signInWithGoogle(); } catch (e) { toast(friendlyError(e, 'Sign-in failed. Please try again.'), 'error'); }
        app.drafts.signin = { busy: false }; rerender();
      }
    }, googleG(), h('span', null, 'Continue with Google')),
    h('p', { class: 'muted small' }, 'We only use your Google name and email to match you with your tutor.'),
    h('a', { href: 'index.html', class: 'text-link' }, 'Back to home')));
}
function googleG() {
  const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('width', 20); s.setAttribute('height', 20); s.setAttribute('aria-hidden', 'true');
  [['#EA4335', 'M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z'],
    ['#4285F4', 'M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z'],
    ['#FBBC05', 'M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z'],
    ['#34A853', 'M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z']]
    .forEach(([c, d]) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('fill', c); p.setAttribute('d', d); s.append(p); });
  return s;
}

/* ─────────────── join ─────────────── */
function joinScreen() {
  const d = (app.drafts.join ||= { code: (params.get('code') || '').toUpperCase().replace(/[^A-Z0-9_-]/g, ''), name: app.user?.name || '', busy: false, error: '' });
  const submit = async () => {
    d.error = ''; d.busy = true; rerender();
    try {
      const id = await app.backend.joinAcademy({ code: d.code, name: d.name });
      app.joinMsg = ''; startStudent(id); return;
    } catch (e) { d.error = friendlyError(e, 'Could not join. Please try again.'); }
    d.busy = false; rerender();
  };
  return h('div', { class: 'center-screen' }, h('div', { class: 'panel' },
    brand(),
    h('h1', null, 'Join your academy'),
    h('p', null, 'Enter the academy code your tutor shared. It starts with BND.'),
    app.joinMsg && h('div', { class: 'notice notice-bad' }, h('p', null, app.joinMsg)),
    h('form', { class: 'stack', onSubmit: (e) => { e.preventDefault(); submit(); } },
      field('Academy code', boundInput(d, 'code', { id: 'join-code', upper: true, maxLength: 40, placeholder: 'BND1A2B3', autocomplete: 'off' })),
      field('Your full name', boundInput(d, 'name', { id: 'join-name', maxLength: 80, placeholder: 'e.g. Aarav Sharma', autocomplete: 'name' }), 'Your tutor uses this to match you with your student record.'),
      d.error && h('p', { class: 'form-error', role: 'alert' }, d.error),
      button('Join academy', { type: 'submit', busy: d.busy, full: true })),
    h('p', { class: 'muted small' }, 'Are you the tutor? Sign in with the Google account used in the Android app and tap Sync Now there once — your dashboard will open here automatically.'),
    h('div', { class: 'row-wrap' }, h('span', { class: 'muted small' }, `Signed in as ${app.user?.email || app.user?.name}`), button('Sign out', { kind: 'ghost', small: true, onClick: () => app.backend.signOut() }))));
}

/* ─────────────── shell ─────────────── */
function appShell() {
  const isTutor = app.phase === 'tutor';
  const tabs = isTutor ? tutorTabs : studentTabs;
  const tab = currentTab(tabs);
  const ws = app.ws;
  if (!ws || !ws.loaded) return splash('Loading your classroom…');

  const badge = {};
  if (isTutor) { const c = tutorCounts(ws); badge.homework = c.review; badge.payments = c.payments; badge.students = c.unlinked; }
  else { const d = derive(ws, app.user); badge.home = d.unread; badge.homework = d.pendingHw.length; }

  const ctx = { ws, user: app.user, academyId: app.academyId, backend: app.backend, drafts: app.drafts, rerender, go };
  const academyName = ws.academy?.academyName || CONFIG.appName;

  return h('div', { class: 'shell' },
    app.backend.mode === 'demo' && h('div', { class: 'demo-bar' }, 'Demo mode — sample data, nothing is saved.'),
    h('header', { class: 'topbar' },
      h('div', { class: 'topbar-in' },
        h('div', { class: 'brand static' }, h('img', { src: 'assets/logo.png', alt: '', width: 30, height: 30 }), h('div', null, h('strong', null, academyName), h('small', null, isTutor ? 'Tutor dashboard' : 'Student portal'))),
        userMenu(isTutor))),
    app.issues.size > 0 && h('div', { class: 'issue-bar', role: 'status' },
      h('span', null, `Some data couldn’t load (${[...app.issues].slice(0, 3).join(', ')}). If this keeps happening, make sure your tutor has tapped Sync Now and that firestore.rules are deployed.`),
      h('button', { class: 'icon-btn', 'aria-label': 'Dismiss', onClick: () => { app.issues.clear(); rerender(); } }, svgIcon(ICONS.close, 16))),
    h('div', { class: 'shell-body' },
      h('nav', { class: 'tabs', 'aria-label': 'Main' },
        tabs.map((t) => h('button', { class: `tab${t.id === tab ? ' on' : ''}`, 'aria-current': t.id === tab ? 'page' : undefined, onClick: () => go(t.id) },
          svgIcon(t.icon, 22), h('span', null, t.label), badge[t.id] > 0 && h('i', { class: 'badge', 'aria-label': `${badge[t.id]} waiting` }, badge[t.id] > 9 ? '9+' : String(badge[t.id]))))),
      h('main', { id: 'main', class: 'content' }, isTutor ? renderTutorTab(tab, ctx) : renderStudentTab(tab, ctx))));
}

function userMenu(isTutor) {
  return h('div', { class: 'user-menu' },
    h('button', { class: 'avatar', 'aria-haspopup': 'menu', 'aria-expanded': String(app.menuOpen), 'aria-label': 'Account menu', onClick: (e) => { e.stopPropagation(); app.menuOpen = !app.menuOpen; rerender(); } },
      app.user.photo ? h('img', { src: app.user.photo, alt: '', referrerpolicy: 'no-referrer' }) : initials(app.user.name || app.user.email)),
    app.menuOpen && h('div', { class: 'menu', role: 'menu' },
      h('div', { class: 'menu-who' }, h('strong', null, app.user.name || 'Signed in'), h('small', null, app.user.email)),
      !isTutor && h('button', { role: 'menuitem', onClick: async () => { if (await confirmLeave()) { await app.backend.leaveAcademy(app.academyId); app.drafts = {}; stopWs(); app.joinMsg = ''; app.phase = 'join'; rerender(); } } }, 'Leave academy'),
      h('button', { role: 'menuitem', onClick: () => app.backend.signOut() }, svgIcon(ICONS.out, 16), 'Sign out')));
}

/* ─────────────── data flow ─────────────── */
function stopWs() { try { unsubWs(); } catch { /* noop */ } unsubWs = () => {}; app.ws = null; }

function startTutor(id) {
  stopWs(); app.role = 'tutor'; app.academyId = id; app.phase = 'tutor'; app.drafts = {};
  unsubWs = app.backend.watchTutorWorkspace(app.user.uid, id, (ws) => { app.ws = ws; rerender(); });
  rerender();
}
function startStudent(id) {
  stopWs(); app.role = 'student'; app.academyId = id; app.phase = 'student'; app.drafts = { ...(app.drafts.join ? { join: app.drafts.join } : {}) };
  unsubWs = app.backend.watchStudentWorkspace(app.user.uid, id, (ws) => {
    if (ws.loaded && ws.notMember) {
      app.backend.saveJoinedAcademyId(app.user.uid, '');
      app.joinMsg = ws.academy ? 'You are no longer a member of that academy. Join again with the code.' : `We couldn’t find academy ${id}. Check the code with your tutor.`;
      stopWs(); app.phase = 'join'; if (app.drafts.join) app.drafts.join.busy = false; rerender(); return;
    }
    app.ws = ws; rerender();
  });
  rerender();
}
async function resolveStudent() {
  const uid = app.user.uid;
  const saved = app.backend.getSavedJoinedAcademyId(uid) || await app.backend.findJoinedAcademyId(uid);
  if (!app.user || app.user.uid !== uid) return;
  if (saved) { startStudent(saved); return; }
  app.phase = 'join'; rerender();
}

function onUser(user) {
  try { unsubOwned(); } catch { /* noop */ } stopWs();
  app.user = user; app.role = null; app.academyId = ''; app.menuOpen = false; app.issues.clear();
  if (!user) { app.phase = 'signin'; app.drafts = {}; rerender(); return; }
  app.phase = 'resolving'; rerender();
  let first = true;
  unsubOwned = app.backend.watchOwnedAcademy(user.uid, (academy) => {
    if (academy) { if (app.role !== 'tutor' || app.academyId !== academy.id) startTutor(academy.id); first = false; return; }
    if (first || app.role === 'tutor') { first = false; resolveStudent(); }
  });
}

function onSyncError(where, err) {
  if (err?.code === 'permission-denied' || err?.code === 'failed-precondition' || err?.code === 'unavailable') { app.issues.add(where); rerender(); }
}

async function boot() {
  draw();
  try {
    if (demoRole) {
      const { createDemoBackend } = await import('./demo.js');
      app.backend = createDemoBackend(demoRole === 'tutor' ? 'tutor' : 'student');
    } else if (!firebaseConfigured()) {
      app.phase = 'setup'; draw(); return;
    } else {
      const { createBackend } = await import('./backend.js');
      app.backend = await createBackend({ onSyncError });
    }
  } catch (err) {
    console.error(err); app.phase = 'error'; app.errorText = 'The app could not load its connection to Firebase. Check your internet and try again.'; draw(); return;
  }
  try { await app.backend.handleRedirectResult(); } catch (e) { toast(friendlyError(e, 'Sign-in failed.'), 'error'); }
  app.backend.onAuth(onUser);
}

boot();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
