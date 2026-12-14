// Firebase backend. Every path, field name and payload shape below mirrors
// CloudSyncRepository.kt in the Android app, so both apps read/write the same documents
// and pass the same firestore.rules.
import { CONFIG } from './config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';
const VALID_ID = /^[a-zA-Z0-9_\-]{3,128}$/;
const joinedKey = (uid) => `bindu.joined.${uid}`;

export async function createBackend({ onSyncError } = {}) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`)
  ]);

  const app = initializeApp(CONFIG.firebase);
  const auth = A.getAuth(app);
  // Long-polling auto-detect keeps Firestore reliable on iOS Safari and strict networks.
  const db = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, CONFIG.firestoreDatabaseId);

  const reportError = (where, err) => { console.error(where, err); onSyncError?.(where, err); };
  const mapDoc = (d) => ({ id: d.id, ...d.data() });
  const col = (...p) => F.collection(db, ...p);
  const ref = (...p) => F.doc(db, ...p);
  const ts = () => F.serverTimestamp();
  const uidOrThrow = () => { if (!auth.currentUser) throw new Error('Not signed in'); return auth.currentUser.uid; };

  function watchQuery(q, label, cb) {
    return F.onSnapshot(q, (snap) => cb(snap.docs.map(mapDoc)), (err) => { reportError(label, err); cb([]); });
  }
  function watchDocument(r, label, cb) {
    return F.onSnapshot(r, (snap) => cb(snap.exists() ? mapDoc(snap) : null), (err) => { reportError(label, err); cb(null); });
  }

  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  return {
    mode: 'firebase',

    /* ---------- Auth ---------- */
    onAuth(cb) {
      return A.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, name: u.displayName || '', email: u.email || '', photo: u.photoURL || '' } : null));
    },
    async signInWithGoogle() {
      try {
        await A.signInWithPopup(auth, provider);
      } catch (err) {
        // Some in-app browsers can't open pop-ups; fall back to a full-page redirect.
        if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
          await A.signInWithRedirect(auth, provider);
          return;
        }
        throw err;
      }
    },
    async handleRedirectResult() { try { await A.getRedirectResult(auth); } catch (err) { reportError('redirect', err); throw err; } },
    async signOut() { await A.signOut(auth); },

    /* ---------- Role discovery ---------- */
    watchOwnedAcademy(uid, cb) {
      return F.onSnapshot(
        F.query(col('academies'), F.where('ownerUid', '==', uid), F.limit(1)),
        (snap) => cb(snap.docs[0] ? mapDoc(snap.docs[0]) : null),
        (err) => { reportError('owned academy', err); cb(null); }
      );
    },
    getSavedJoinedAcademyId(uid) { try { return localStorage.getItem(joinedKey(uid)) || ''; } catch { return ''; } },
    saveJoinedAcademyId(uid, id) { try { id ? localStorage.setItem(joinedKey(uid), id) : localStorage.removeItem(joinedKey(uid)); } catch { /* private mode */ } },
    /** Students who joined from the Android app on the same Google account are found automatically. */
    async findJoinedAcademyId(uid) {
      try {
        const snap = await F.getDocs(F.query(col('academies'), F.where('memberUids', 'array-contains', uid), F.limit(1)));
        return snap.docs[0]?.id || '';
      } catch (err) { reportError('find joined academy', err); return ''; }
    },

    /* ---------- Student workspace ---------- */
    watchStudentWorkspace(uid, academyId, cb) {
      const base = ['academies', academyId];
      const state = {
        academy: null, notMember: false, loaded: false,
        batches: [], logs: [], enrollment: null, submissions: [], attendance: [],
        students: [], fees: [], claims: [], notifications: []
      };
      const unsubs = []; let started = false; let pending = false;
      const emit = () => { if (pending) return; pending = true; queueMicrotask(() => { pending = false; cb({ ...state }); }); };
      const set = (k) => (v) => { state[k] = v; emit(); };

      const startMemberListeners = () => {
        if (started) return; started = true;
        unsubs.push(
          watchQuery(col(...base, 'batches'), 'batches', (v) => { state.batches = v.filter((b) => b.active !== false).sort((a, b) => (a.localBatchId || 0) - (b.localBatchId || 0)); emit(); }),
          watchQuery(col(...base, 'session_logs'), 'class logs', (v) => { state.logs = v.sort((a, b) => String(b.dateIso).localeCompare(String(a.dateIso))); emit(); }),
          watchDocument(ref(...base, 'enrollments', uid), 'enrollment', set('enrollment')),
          watchQuery(F.query(col(...base, 'submissions'), F.where('studentUid', '==', uid)), 'submissions', set('submissions')),
          watchQuery(F.query(col(...base, 'attendance'), F.where('studentUid', '==', uid)), 'attendance', (v) => { state.attendance = v.sort((a, b) => String(b.dateIso).localeCompare(String(a.dateIso))); emit(); }),
          watchQuery(F.query(col(...base, 'students'), F.where('linkedUid', '==', uid)), 'student profile', set('students')),
          watchQuery(F.query(col(...base, 'fees'), F.where('studentUid', '==', uid)), 'fees', set('fees')),
          watchQuery(F.query(col(...base, 'payment_claims'), F.where('studentUid', '==', uid)), 'payment claims', (v) => { state.claims = v.sort((a, b) => toMsSafe(b.createdAt) - toMsSafe(a.createdAt)); emit(); }),
          watchQuery(F.query(col(...base, 'notifications'), F.where('targetStudentUid', 'in', ['', uid])), 'notifications', (v) => { state.notifications = v.sort((a, b) => toMsSafe(b.createdAt) - toMsSafe(a.createdAt)); emit(); })
        );
      };
      unsubs.push(watchDocument(ref(...base), 'academy', (academy) => {
        state.academy = academy; state.loaded = true;
        state.notMember = !academy || !(academy.memberUids || []).includes(uid);
        if (!state.notMember) startMemberListeners();
        emit();
      }));
      return () => unsubs.forEach((u) => { try { u(); } catch { /* noop */ } });
    },

    /* ---------- Tutor workspace (read everything owned by this tutor) ---------- */
    watchTutorWorkspace(uid, academyId, cb) {
      const base = ['academies', academyId];
      const state = {
        academy: null, loaded: false, batches: [], logs: [], submissions: [], enrollments: [],
        students: [], claims: [], notifications: [], attendance: [], fees: []
      };
      let pending = false;
      const emit = () => { if (pending) return; pending = true; queueMicrotask(() => { pending = false; cb({ ...state }); }); };
      const owned = (name) => F.query(col(...base, name), F.where('ownerUid', '==', uid));
      const unsubs = [
        watchDocument(ref(...base), 'academy', (a) => { state.academy = a; state.loaded = true; emit(); }),
        watchQuery(owned('batches'), 'batches', (v) => { state.batches = v.sort((a, b) => (a.localBatchId || 0) - (b.localBatchId || 0)); emit(); }),
        watchQuery(owned('session_logs'), 'class logs', (v) => { state.logs = v.sort((a, b) => String(b.dateIso).localeCompare(String(a.dateIso))); emit(); }),
        watchQuery(owned('submissions'), 'submissions', (v) => { state.submissions = v.sort((a, b) => toMsSafe(b.submittedAt) - toMsSafe(a.submittedAt)); emit(); }),
        watchQuery(owned('enrollments'), 'enrollments', (v) => { state.enrollments = v; emit(); }),
        watchQuery(owned('students'), 'students', (v) => { state.students = v.sort((a, b) => String(a.name).localeCompare(String(b.name))); emit(); }),
        watchQuery(owned('payment_claims'), 'payment claims', (v) => { state.claims = v.sort((a, b) => toMsSafe(b.createdAt) - toMsSafe(a.createdAt)); emit(); }),
        watchQuery(owned('notifications'), 'announcements', (v) => { state.notifications = v.sort((a, b) => toMsSafe(b.createdAt) - toMsSafe(a.createdAt)); emit(); }),
        watchQuery(owned('attendance'), 'attendance', (v) => { state.attendance = v; emit(); }),
        watchQuery(owned('fees'), 'fees', (v) => { state.fees = v; emit(); })
      ];
      return () => unsubs.forEach((u) => { try { u(); } catch { /* noop */ } });
    },

    /* ---------- Student actions ---------- */
    async joinAcademy({ code, name, batchId = '' }) {
      const uid = uidOrThrow();
      const id = String(code || '').trim().toUpperCase();
      if (!VALID_ID.test(id)) throw new Error('Enter a valid Academy Code (for example BND1A2B3).');
      const cleanName = String(name || '').trim().slice(0, 80);
      if (!cleanName) throw new Error('Enter your name so your tutor can match your profile.');
      const academyRef = ref('academies', id);
      const snap = await F.getDoc(academyRef);
      if (!snap.exists()) throw new Error(`Academy '${id}' was not found. Ask your tutor to tap Sync Now in the app and send you the code again.`);
      const academy = snap.data();
      if (!(academy.memberUids || []).includes(uid)) {
        await F.updateDoc(academyRef, { memberUids: F.arrayUnion(uid), updatedAt: ts() });
      }
      const chosen = String(batchId).trim().slice(0, 64) || (academy.batchIds || [])[0] || '';
      const enrollRef = ref('academies', id, 'enrollments', uid);
      const existing = await F.getDoc(enrollRef);
      if (existing.exists()) {
        const updates = { studentName: cleanName, updatedAt: ts() };
        if (batchId) updates.batchId = chosen;
        await F.updateDoc(enrollRef, updates);
      } else {
        await F.setDoc(enrollRef, {
          ownerUid: academy.ownerUid, academyId: id, studentUid: uid, studentName: cleanName,
          batchId: chosen, linkedStudentId: '', createdAt: ts(), updatedAt: ts()
        });
      }
      this.saveJoinedAcademyId(uid, id);
      return id;
    },
    async updateEnrollmentBatch(academyId, batchId) {
      const uid = uidOrThrow();
      await F.updateDoc(ref('academies', academyId, 'enrollments', uid), { batchId: String(batchId).trim().slice(0, 64), updatedAt: ts() });
    },
    async submitHomework({ academyId, ownerUid, sessionLogId, studentName, linkedStudentId = '', answerText, images, originalKb, compressedKb }) {
      const uid = uidOrThrow();
      const subRef = ref('academies', academyId, 'submissions', `${sessionLogId}_${uid}`);
      const safe = images.filter(Boolean).map((s) => s.slice(0, 155000)).slice(0, 4);
      const fields = {
        studentId: String(linkedStudentId).slice(0, 64),
        studentName: String(studentName || '').trim().slice(0, 80) || 'Student',
        answerText: String(answerText || '').trim().slice(0, 2000),
        answerImageBase64: safe[0] || '',
        answerImagesBase64: safe,
        imageOriginalKb: Math.min(100000, Math.max(0, Math.round(originalKb || 0))),
        imageCompressedKb: Math.min(2000, Math.max(0, Math.round(compressedKb || 0))),
        reviewStatus: 'SUBMITTED', imageCleared: false, submittedAt: ts(), updatedAt: ts()
      };
      const existing = await F.getDoc(subRef);
      if (existing.exists()) await F.updateDoc(subRef, fields);
      else {
        await F.setDoc(subRef, {
          ownerUid, academyId, sessionLogId: String(sessionLogId).slice(0, 80), studentUid: uid,
          ...fields, checked: false, tutorRemark: '', createdAt: ts()
        });
      }
    },
    async submitPaymentClaim({ academyId, ownerUid, studentId = '', studentName, monthKey, amount, upiIdUsed, note, proofBase64 }) {
      const uid = uidOrThrow();
      const month = String(monthKey).trim().slice(0, 7);
      const claimRef = ref('academies', academyId, 'payment_claims', `claim_${month}_${uid}`);
      const fields = {
        studentId: String(studentId).trim().slice(0, 64),
        studentName: String(studentName || '').trim().slice(0, 80) || 'Student',
        amount: Math.min(1000000, Math.max(0, Number(amount) || 0)),
        upiIdUsed: String(upiIdUsed || '').trim().slice(0, 100),
        transactionNote: String(note || '').trim().slice(0, 300),
        proofImageBase64: String(proofBase64 || '').slice(0, 155000),
        status: 'PENDING', updatedAt: ts()
      };
      const existing = await F.getDoc(claimRef);
      if (existing.exists()) await F.updateDoc(claimRef, fields);
      else await F.setDoc(claimRef, { ownerUid, academyId, studentUid: uid, monthKey: month, ...fields, tutorNote: '', createdAt: ts() });
    },
    async leaveAcademy(academyId) {
      const uid = uidOrThrow();
      this.saveJoinedAcademyId(uid, '');
      try {
        const academyRef = ref('academies', academyId);
        const snap = await F.getDoc(academyRef);
        if ((snap.data()?.memberUids || []).includes(uid)) await F.updateDoc(academyRef, { memberUids: F.arrayRemove(uid), updatedAt: ts() });
      } catch (err) { reportError('leave academy', err); }
    },

    /* ---------- Tutor actions ---------- */
    async reviewSubmission({ academyId, submission, status, remark, clearPhotos }) {
      const label = status === 'REVIEWED' ? 'Reviewed' : 'Needs Revision';
      const updates = {
        checked: status === 'REVIEWED', reviewStatus: status,
        tutorRemark: String(remark || '').trim().slice(0, 300) || label,
        checkedAt: ts(), updatedAt: ts()
      };
      if (clearPhotos) Object.assign(updates, { answerImageBase64: '', answerImagesBase64: [], imageCompressedKb: 0, imageCleared: true });
      await F.updateDoc(ref('academies', academyId, 'submissions', submission.id), updates);
      if (submission.studentUid) {
        await this.sendNotification({
          academyId, title: `Homework ${label}`,
          message: String(remark || '').trim() || `Your tutor marked your homework as ${label}.`,
          category: 'HOMEWORK', targetStudentUid: submission.studentUid
        }).catch((e) => reportError('notify student', e));
      }
    },
    async reviewClaim({ academyId, claim, approve, note }) {
      const updates = { status: approve ? 'APPROVED' : 'REJECTED', tutorNote: String(note || '').trim().slice(0, 300), updatedAt: ts() };
      if (approve) updates.proofImageBase64 = '';
      await F.updateDoc(ref('academies', academyId, 'payment_claims', claim.id), updates);
      if (claim.studentUid) {
        await this.sendNotification({
          academyId,
          title: approve ? 'Fee Payment Approved' : 'Payment Claim Needs Check',
          message: approve ? `Your fee payment for ${claim.monthKey} has been verified and marked Paid.` : (String(note || '').trim() || `Please verify your fee receipt for ${claim.monthKey}.`),
          category: 'FEE', targetStudentUid: claim.studentUid
        }).catch((e) => reportError('notify student', e));
      }
    },
    async sendNotification({ academyId, title, message, category = 'REMINDER', batchId = '', targetStudentUid = '' }) {
      const uid = uidOrThrow();
      const cat = ['LIVE_CLASS', 'HOMEWORK', 'FEE', 'REMINDER'].includes(category) ? category : 'REMINDER';
      const id = `notif_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
      await F.setDoc(ref('academies', academyId, 'notifications', id), {
        ownerUid: uid, academyId,
        title: String(title || '').trim().slice(0, 100) || 'Academy Update',
        message: String(message || '').trim().slice(0, 500) || "Tap to open Bindu's Academy",
        category: cat, batchId: String(batchId).trim().slice(0, 64), targetStudentUid: String(targetStudentUid).trim().slice(0, 128),
        createdAt: ts()
      });
    }
  };
}

function toMsSafe(v) { return v && typeof v.toMillis === 'function' ? v.toMillis() : 0; }
