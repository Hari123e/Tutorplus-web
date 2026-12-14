// Demo backend — same interface as backend.js but everything lives in memory.
// Open app.html?demo=student or app.html?demo=tutor to preview the website without Firebase.
import { toIso } from './util.js';

const sheet = (title, line) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="#fbfaf4"/>` +
  Array.from({ length: 9 }, (_, i) => `<line x1="30" x2="610" y1="${90 + i * 36}" y2="${90 + i * 36}" stroke="#cfd8e8"/>`).join('') +
  `<text x="34" y="56" font-family="Georgia,serif" font-size="26" fill="#1e3a8a">${title}</text>` +
  `<text x="34" y="124" font-family="'Segoe Script','Comic Sans MS',cursive" font-size="24" fill="#1d4ed8">${line}</text></svg>`);

export function createDemoBackend(role = 'student') {
  const listeners = new Set();
  const bump = () => listeners.forEach((fn) => fn());
  const now = new Date();
  const day = (offset) => { const d = new Date(now); d.setDate(d.getDate() + offset); return d; };
  const ms = (offset, hour = 12) => { const d = day(offset); d.setHours(hour, 0, 0, 0); return d.getTime(); };
  const stamp = (ms2) => ({ toMillis: () => ms2 });
  const CODE = 'BND4F7K2';
  const TUTOR = 'tutor-uid';
  const ME = role === 'tutor' ? TUTOR : 'student-uid';

  const allDays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const academy = {
    id: CODE, ownerUid: TUTOR, academyName: "Bindu's Academy", tutorName: 'Bindu Nair',
    tutorPhone: '+91 98765 43210', tutorWhatsapp: '+91 98765 43210', tutorEmail: 'bindu@example.com',
    callingHours: '4 – 8 PM, Mon – Sat', upiId: 'bindu@okhdfcbank', paymentQrBase64: '',
    memberUids: ['student-uid', 'u2', 'u3'], batchIds: ['b_1', 'b_2']
  };
  const batches = [
    { id: 'b_1', localBatchId: 1, name: 'Class 10 · Maths', subject: 'Mathematics', daysCsv: ['MON', 'WED', 'FRI', allDays[now.getDay()]].filter((v, i, a) => a.indexOf(v) === i).join(','), timeSlot: '5:00 – 6:00 PM', meetingLink: 'https://meet.google.com/', defaultMonthlyFee: 1500, billingMode: 'MONTHLY', perClassRate: 200, active: true },
    { id: 'b_2', localBatchId: 2, name: 'Class 9 · Science', subject: 'Science', daysCsv: 'TUE,THU,SAT', timeSlot: '6:30 – 7:30 PM', meetingLink: 'https://zoom.us/', defaultMonthlyFee: 1200, billingMode: 'MONTHLY', perClassRate: 180, active: true }
  ];
  const logs = [
    { id: 'log_1_' + toIso(day(0)), batchId: 'b_1', dateIso: toIso(day(0)), topicTaught: 'Quadratic equations — factorisation method', homeworkAssigned: 'Exercise 4.2, questions 1 to 6. Show every step.', homeworkStatus: 'ASSIGNED', cancelled: false, homeworkImagesBase64: [sheet('Exercise 4.2', 'x² − 5x + 6 = 0')] },
    { id: 'log_1_' + toIso(day(-2)), batchId: 'b_1', dateIso: toIso(day(-2)), topicTaught: 'Arithmetic progressions — nth term', homeworkAssigned: 'Worksheet 7: find the 12th term in each series.', homeworkStatus: 'IN_REVIEW', cancelled: false, homeworkImagesBase64: [] },
    { id: 'log_1_' + toIso(day(-4)), batchId: 'b_1', dateIso: toIso(day(-4)), topicTaught: '', homeworkAssigned: '', homeworkStatus: 'NONE', cancelled: true, cancellationNote: 'Tutor unwell — we will cover this on Friday.', homeworkImagesBase64: [] },
    { id: 'log_1_' + toIso(day(-7)), batchId: 'b_1', dateIso: toIso(day(-7)), topicTaught: 'Introduction to polynomials', homeworkAssigned: 'Read chapter 2 and note the key definitions.', homeworkStatus: 'COMPLETED', cancelled: false, homeworkImagesBase64: [] },
    { id: 'log_2_' + toIso(day(-1)), batchId: 'b_2', dateIso: toIso(day(-1)), topicTaught: 'Chemical reactions and equations', homeworkAssigned: 'Balance the five equations on the board.', homeworkStatus: 'ASSIGNED', cancelled: false, homeworkImagesBase64: [] }
  ];
  const attendance = [];
  for (let i = 1; i <= 24; i++) {
    const d = day(-i); const code = allDays[d.getDay()];
    if (!['MON', 'WED', 'FRI'].includes(code)) continue;
    const status = i % 11 === 0 ? 'ABSENT' : i % 7 === 0 ? 'LATE' : i % 13 === 0 ? 'EXCUSED' : 'PRESENT';
    attendance.push({ id: `att_${i}`, batchId: 'b_1', studentId: 's_1', studentUid: 'student-uid', dateIso: toIso(d), status });
  }
  const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  const fees = [
    { id: 'f1', studentId: 's_1', studentUid: 'student-uid', monthKey: curMonth, amount: 1500, billingMode: 'MONTHLY', attendedClasses: 6, ratePerClass: 0, status: 'PENDING', paidDateIso: '' },
    { id: 'f2', studentId: 's_1', studentUid: 'student-uid', monthKey: prevMonth, amount: 1500, billingMode: 'MONTHLY', attendedClasses: 11, ratePerClass: 0, status: 'PAID', paidDateIso: toIso(day(-20)) }
  ];
  const notifications = [
    { id: 'n1', title: 'Class starts at 5:00 PM', message: 'Class 10 · Maths goes live today. Keep your notebook ready.', category: 'LIVE_CLASS', targetStudentUid: '', createdAt: stamp(ms(0, 9)) },
    { id: 'n2', title: 'Homework Reviewed', message: 'Neat working on question 3. Redo question 5.', category: 'HOMEWORK', targetStudentUid: 'student-uid', createdAt: stamp(ms(-3, 18)) },
    { id: 'n3', title: 'Fee reminder', message: `Fees for ${curMonth} are due by the 10th.`, category: 'FEE', targetStudentUid: '', createdAt: stamp(ms(-5, 10)) }
  ];
  let submissions = [
    { id: logs[1].id + '_student-uid', sessionLogId: logs[1].id, studentUid: 'student-uid', studentId: 's_1', studentName: 'Aarav Sharma', answerText: 'Attached my working for all 12 terms.', answerImagesBase64: [sheet('Worksheet 7', 'a₁₂ = 3 + 11×4 = 47')], imageCompressedKb: 38, checked: false, reviewStatus: 'SUBMITTED', tutorRemark: '', imageCleared: false, submittedAt: stamp(ms(-1, 20)) },
    { id: logs[3].id + '_u2', sessionLogId: logs[3].id, studentUid: 'u2', studentId: 's_2', studentName: 'Meera Pillai', answerText: 'Key definitions noted.', answerImagesBase64: [], imageCompressedKb: 0, checked: true, reviewStatus: 'REVIEWED', tutorRemark: 'Well done.', imageCleared: true, submittedAt: stamp(ms(-6, 19)) },
    { id: logs[1].id + '_u3', sessionLogId: logs[1].id, studentUid: 'u3', studentId: 's_3', studentName: 'Rohan Das', answerText: '', answerImagesBase64: [sheet('Worksheet 7', 'a₁₂ = 47, 12th term')], imageCompressedKb: 41, checked: false, reviewStatus: 'SUBMITTED', tutorRemark: '', imageCleared: false, submittedAt: stamp(ms(0, 8)) }
  ];
  let claims = [
    { id: `claim_${prevMonth}_student-uid`, studentUid: 'student-uid', studentId: 's_1', studentName: 'Aarav Sharma', monthKey: prevMonth, amount: 1500, upiIdUsed: 'bindu@okhdfcbank', transactionNote: 'UPI ref 4821 9930 1277', proofImageBase64: '', status: 'APPROVED', tutorNote: '', createdAt: stamp(ms(-21)) },
    { id: `claim_${curMonth}_u2`, studentUid: 'u2', studentId: 's_2', studentName: 'Meera Pillai', monthKey: curMonth, amount: 1500, upiIdUsed: 'bindu@okhdfcbank', transactionNote: 'Paid via GPay, ref 9921 0042', proofImageBase64: sheet('Payment successful', '₹1,500 sent to Bindu'), status: 'PENDING', tutorNote: '', createdAt: stamp(ms(-1, 15)) }
  ];
  let enrollment = { studentUid: 'student-uid', studentName: 'Aarav Sharma', batchId: 'b_1', linkedStudentId: 's_1' };
  const students = [
    { id: 's_1', name: 'Aarav Sharma', phone: '+91 90000 11111', monthlyFee: 1500, batchId: 'b_1', billingMode: 'INHERIT', active: true, linkedUid: 'student-uid' },
    { id: 's_2', name: 'Meera Pillai', phone: '+91 90000 22222', monthlyFee: 1500, batchId: 'b_1', billingMode: 'INHERIT', active: true, linkedUid: 'u2' },
    { id: 's_3', name: 'Rohan Das', phone: '+91 90000 33333', monthlyFee: 1500, batchId: 'b_1', billingMode: 'INHERIT', active: true, linkedUid: 'u3' },
    { id: 's_4', name: 'Anjali Menon', phone: '+91 90000 44444', monthlyFee: 1200, batchId: 'b_2', billingMode: 'INHERIT', active: true, linkedUid: '' }
  ];
  const tutorAttendance = students.slice(0, 3).flatMap((s, si) => attendance.map((a, i) => ({ ...a, id: `${s.id}_${a.id}`, studentId: s.id, studentUid: s.linkedUid, status: (i + si) % 6 === 0 ? 'ABSENT' : a.status })));
  const tutorFees = students.slice(0, 3).map((s, i) => ({ id: `tf${i}`, studentId: s.id, studentUid: s.linkedUid, monthKey: curMonth, amount: s.monthlyFee, status: i === 0 ? 'PENDING' : i === 1 ? 'PENDING' : 'PAID' }));
  const sent = [];

  const watch = (compute, cb) => { const fn = () => cb(compute()); listeners.add(fn); setTimeout(fn, 250); return () => listeners.delete(fn); };
  let signedIn = true; let authCb = null;
  const user = { uid: ME, name: role === 'tutor' ? 'Bindu Nair' : 'Aarav Sharma', email: role === 'tutor' ? 'bindu@example.com' : 'aarav@example.com', photo: '' };
  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 450));

  return {
    mode: 'demo', role,
    onAuth(cb) { authCb = cb; setTimeout(() => cb(signedIn ? user : null), 150); return () => {}; },
    async signInWithGoogle() { signedIn = true; authCb?.(user); },
    async handleRedirectResult() {},
    async signOut() { signedIn = false; authCb?.(null); },
    watchOwnedAcademy(uid, cb) { setTimeout(() => cb(role === 'tutor' ? academy : null), 150); return () => {}; },
    getSavedJoinedAcademyId() { return role === 'student' ? CODE : ''; },
    saveJoinedAcademyId() {},
    async findJoinedAcademyId() { return role === 'student' ? CODE : ''; },
    watchStudentWorkspace(uid, id, cb) {
      return watch(() => ({ academy, notMember: false, loaded: true, batches, logs, enrollment, submissions: submissions.filter((s) => s.studentUid === 'student-uid'), attendance, students: [students[0]], fees, claims: claims.filter((c) => c.studentUid === 'student-uid'), notifications }), cb);
    },
    watchTutorWorkspace(uid, id, cb) {
      return watch(() => ({ academy, loaded: true, batches, logs, submissions, enrollments: [enrollment, { studentUid: 'u9', studentName: 'Kiran Joseph', batchId: 'b_2', linkedStudentId: '' }], students, claims, notifications: [...sent, ...notifications], attendance: tutorAttendance, fees: tutorFees }), cb);
    },
    async joinAcademy() { await delay(); return CODE; },
    async updateEnrollmentBatch(id, batchId) { enrollment = { ...enrollment, batchId }; await delay(); bump(); },
    async submitHomework({ sessionLogId, answerText, images, compressedKb, studentName }) {
      const sub = { id: `${sessionLogId}_student-uid`, sessionLogId, studentUid: 'student-uid', studentId: 's_1', studentName, answerText, answerImagesBase64: images.map((b) => 'data:image/jpeg;base64,' + b), imageCompressedKb: compressedKb, checked: false, reviewStatus: 'SUBMITTED', tutorRemark: '', imageCleared: false, submittedAt: stamp(Date.now()) };
      submissions = [sub, ...submissions.filter((s) => s.id !== sub.id)]; await delay(); bump();
    },
    async submitPaymentClaim({ monthKey, amount, upiIdUsed, note, proofBase64 }) {
      const c = { id: `claim_${monthKey}_student-uid`, studentUid: 'student-uid', studentId: 's_1', studentName: 'Aarav Sharma', monthKey, amount, upiIdUsed, transactionNote: note, proofImageBase64: proofBase64 ? 'data:image/jpeg;base64,' + proofBase64 : '', status: 'PENDING', tutorNote: '', createdAt: stamp(Date.now()) };
      claims = [c, ...claims.filter((x) => x.id !== c.id)]; await delay(); bump();
    },
    async leaveAcademy() { await delay(); },
    async reviewSubmission({ submission, status, remark, clearPhotos }) {
      submissions = submissions.map((s) => s.id !== submission.id ? s : { ...s, checked: status === 'REVIEWED', reviewStatus: status, tutorRemark: remark || (status === 'REVIEWED' ? 'Reviewed' : 'Needs Revision'), ...(clearPhotos ? { answerImagesBase64: [], imageCleared: true } : {}) });
      await delay(); bump();
    },
    async reviewClaim({ claim, approve, note }) {
      claims = claims.map((c) => c.id !== claim.id ? c : { ...c, status: approve ? 'APPROVED' : 'REJECTED', tutorNote: note || '', ...(approve ? { proofImageBase64: '' } : {}) });
      await delay(); bump();
    },
    async sendNotification(n) { sent.unshift({ id: 'n' + Date.now(), ...n, createdAt: stamp(Date.now()) }); await delay(); bump(); }
  };
}
