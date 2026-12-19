/* ============ core: state, api, auth, data, math ============ */
'use strict';

const CFG = window.ACC_CONFIG;

const TABLES = {
  grades: 'acc_grades',
  subjects: 'acc_subjects',
  teachers: 'acc_teachers',
  groups: 'acc_groups',
  students: 'acc_students',
  enrollments: 'acc_enrollments',
  payments: 'acc_payments',
  sessions: 'acc_sessions',
  expenses: 'acc_expenses',
  salaries: 'acc_salary_payments',
  exams: 'acc_exam_results',
  settings: 'acc_settings'
};

const LS_SESS = 'acc_sess_v1';
const LS_CACHE = 'acc_cache_v1';
const LS_MONTH = 'acc_month_v1';

const S = {
  token: null,
  refreshToken: null,
  expiresAt: 0,
  data: null,
  month: null,
  route: 'home',
  param: null,
  offline: false,
  loading: false,
  lastSync: 0,
  q: ''
};

/* ---------- utils ---------- */
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
function ar(v){ return String(v == null ? '' : v).replace(/[0-9]/g, d => AR_DIGITS[+d]); }
const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const AR_DAYS = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

function num(v){ const n = Number(v); return isFinite(n) ? n : 0; }
function sum(a){ return a.reduce((x,y)=> x + num(y), 0); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function pad2(n){ return String(n).padStart(2,'0'); }
function isoDate(d){ return d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate()); }
function todayISO(){ return isoDate(new Date()); }
function thisMonth(){ const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth()+1); }
function monthLabel(m){
  if(!m) return '';
  const [y,mm] = m.split('-');
  return (AR_MONTHS[parseInt(mm,10)-1] || m) + ' ' + y;
}
function money(n){
  const v = Math.round(num(n) * 100) / 100;
  return v.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ج.م';
}
function shortMoney(n){
  const v = Math.round(num(n));
  return v.toLocaleString('en-US');
}
function addMonths(m, delta){
  const [y,mm] = m.split('-').map(Number);
  const d = new Date(y, mm-1+delta, 1);
  return d.getFullYear() + '-' + pad2(d.getMonth()+1);
}
function monthsRange(fromM, toM){
  const out = [];
  let cur = fromM;
  let guard = 0;
  while(cur <= toM && guard++ < 240){ out.push(cur); cur = addMonths(cur, 1); }
  return out;
}
function initials(name){
  const parts = String(name||'').trim().split(/\s+/).filter(Boolean);
  if(!parts.length) return '؟';
  return parts.length === 1 ? parts[0].slice(0,2) : (parts[0][0] + ' ' + parts[1][0]);
}
function weekdayOf(iso){
  if(!iso) return '';
  const d = new Date(iso + 'T12:00:00');
  return AR_DAYS[d.getDay()] || '';
}
function daysInMonth(m){ const [y,mm] = m.split('-').map(Number); return new Date(y, mm, 0).getDate(); }

/* ---------- session ---------- */
function saveSession(){
  localStorage.setItem(LS_SESS, JSON.stringify({
    token: S.token, refreshToken: S.refreshToken, expiresAt: S.expiresAt
  }));
}
function loadSession(){
  try{
    const raw = localStorage.getItem(LS_SESS);
    if(!raw) return false;
    const j = JSON.parse(raw);
    if(!j.token) return false;
    S.token = j.token; S.refreshToken = j.refreshToken; S.expiresAt = j.expiresAt || 0;
    return true;
  }catch(e){ return false; }
}
function clearSession(){
  S.token = null; S.refreshToken = null; S.expiresAt = 0; S.data = null;
  localStorage.removeItem(LS_SESS);
  try{ localStorage.removeItem(LS_CACHE); }catch(e){}
}

function setSession(j){
  S.token = j.access_token;
  S.refreshToken = j.refresh_token || S.refreshToken;
  S.expiresAt = Date.now() + (num(j.expires_in) || 3600) * 1000;
  saveSession();
}

async function refreshSession(){
  if(!S.refreshToken) throw new Error('no-refresh');
  const r = await fetch(CFG.url + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    headers: { apikey: CFG.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: S.refreshToken })
  });
  if(!r.ok) throw new Error('refresh-failed');
  setSession(await r.json());
}

async function login(password){
  const r = await fetch(CFG.url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: CFG.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: CFG.adminEmail, password: password })
  });
  const j = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(j.error_description || j.msg || 'كلمة السر غير صحيحة');
  setSession(j);
  return true;
}

async function changePassword(newPass){
  const r = await fetch(CFG.url + '/auth/v1/user', {
    method: 'PUT',
    headers: { apikey: CFG.anonKey, 'Authorization': 'Bearer ' + S.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: newPass })
  });
  if(!r.ok){ const j = await r.json().catch(()=>({})); throw new Error(j.msg || j.error_description || 'تعذر تغيير كلمة السر'); }
}

/* ---------- rest ---------- */
async function rest(path, opts){
  opts = opts || {};
  const headers = { apikey: CFG.anonKey, 'Content-Type': 'application/json' };
  headers['Authorization'] = 'Bearer ' + (S.token || CFG.anonKey);
  if(opts.prefer) headers['Prefer'] = opts.prefer;
  let r;
  try{
    r = await fetch(CFG.url + '/rest/v1/' + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
  }catch(e){
    S.offline = true;
    throw new Error('الشبكة واقعة — جرّب تاني');
  }
  if(r.status === 401 && S.refreshToken && !opts._retried){
    await refreshSession();
    return rest(path, Object.assign({}, opts, { _retried: true }));
  }
  if(!r.ok){
    const txt = await r.text();
    let msg = txt;
    try{ const j = JSON.parse(txt); msg = j.message || j.hint || j.details || txt; }catch(e){}
    throw new Error(msg || ('خطأ ' + r.status));
  }
  const txt = await r.text();
  return txt ? JSON.parse(txt) : null;
}

function tablePath(name){ return TABLES[name]; }

async function insert(name, row){
  const out = await rest(tablePath(name), { method: 'POST', body: row, prefer: 'return=representation' });
  const rec = Array.isArray(out) ? out[0] : out;
  if(S.data && S.data[name]) S.data[name].push(rec);
  cacheData();
  return rec;
}
async function update(name, id, patch){
  const out = await rest(tablePath(name) + '?id=eq.' + id, { method: 'PATCH', body: patch, prefer: 'return=representation' });
  const rec = Array.isArray(out) ? out[0] : out;
  if(S.data && S.data[name]){
    const i = S.data[name].findIndex(x => String(x.id) === String(id));
    if(i >= 0) S.data[name][i] = rec;
  }
  cacheData();
  return rec;
}
async function remove(name, id){
  await rest(tablePath(name) + '?id=eq.' + id, { method: 'DELETE', prefer: 'return=minimal' });
  if(S.data && S.data[name]) S.data[name] = S.data[name].filter(x => String(x.id) !== String(id));
  cacheData();
}

/* ---------- data load ---------- */
async function loadAll(){
  const keys = Object.keys(TABLES);
  const results = await Promise.all(keys.map(k => rest(tablePath(k) + '?select=*&limit=5000')));
  const data = {};
  keys.forEach((k, i) => { data[k] = results[i] || []; });
  S.data = data;
  S.offline = false;
  S.lastSync = Date.now();
  cacheData();
  return data;
}

function cacheData(){
  if(!S.data) return;
  try{
    localStorage.setItem(LS_CACHE, JSON.stringify({ ts: Date.now(), data: S.data }));
  }catch(e){}
}
function readCache(){
  try{
    const raw = localStorage.getItem(LS_CACHE);
    if(!raw) return null;
    const j = JSON.parse(raw);
    return j && j.data ? j : null;
  }catch(e){ return null; }
}

/* ---------- lookups ---------- */
function byId(kind, id){
  if(id == null || !S.data) return null;
  return (S.data[kind] || []).find(x => String(x.id) === String(id)) || null;
}
function gradeName(id){ const g = byId('grades', id); return g ? g.name : '—'; }
function teacherName(id){ const t = byId('teachers', id); return t ? t.name : '—'; }
function subjectName(id){ const s = byId('subjects', id); return s ? s.name : '—'; }
function groupName(id){ const g = byId('groups', id); return g ? g.name : '—'; }
function studentsInGrade(gradeId){ return (S.data.students || []).filter(s => String(s.grade_id) === String(gradeId)); }

/* ---------- money math ---------- */
function enrollSubject(enr){ return byId('subjects', enr.subject_id); }
function enrollGroup(enr){ return byId('groups', enr.group_id); }
function enrollTeacherId(enr){
  if(enr.teacher_id) return enr.teacher_id;
  const g = enrollGroup(enr);
  return g ? g.teacher_id : null;
}
function enrollPrice(enr){
  const sub = enrollSubject(enr) || {};
  if(enr.mode === 'session') return num(enr.session_price != null ? enr.session_price : sub.session_price);
  return num(enr.monthly_price != null ? enr.monthly_price : sub.monthly_price);
}
function payMonth(p){
  if(p.covers_month) return p.covers_month;
  return (p.paid_on || '').slice(0, 7);
}
function paymentsOf(enrId){
  return (S.data.payments || []).filter(p => String(p.enrollment_id) === String(enrId));
}
function sessionsOf(enrId){
  return (S.data.sessions || []).filter(s => String(s.enrollment_id) === String(enrId));
}
function billableSessions(enrId){
  return sessionsOf(enrId).filter(s => s.status !== 'absent');
}
function ratingMax(){
  const st = (S.data.settings && S.data.settings[0]) || {};
  return num(st.rating_max) || 10;
}
function examResultsOf(studentId){
  return (S.data.exams || []).filter(e => String(e.student_id) === String(studentId))
    .sort((a,b) => String(b.taken_at || '').localeCompare(String(a.taken_at || '')));
}

/* attendance / homework / rating summary for one student */
function attendanceStats(studentId){
  const enrs = (S.data.enrollments || []).filter(e => String(e.student_id) === String(studentId) && e.active !== false);
  let present = 0, absent = 0, late = 0, ratings = [], hwMissed = 0, hwPartial = 0, hwDone = 0;
  enrs.forEach(e => {
    sessionsOf(e.id).forEach(s => {
      if(s.status === 'absent') absent++;
      else if(s.status === 'late') late++;
      else present++;
      if(s.rating != null && s.rating !== '') ratings.push(num(s.rating));
      if(s.homework === 'none') hwMissed++;
      else if(s.homework === 'partial') hwPartial++;
      else if(s.homework === 'done') hwDone++;
    });
  });
  const total = present + absent + late;
  const attended = present + late;
  return {
    total: total, present: present, absent: absent, late: late,
    attended: attended,
    commitment: total ? Math.round((attended / total) * 100) : null,
    avgRating: ratings.length ? Math.round((sum(ratings) / ratings.length) * 10) / 10 : null,
    ratingsCount: ratings.length,
    hwMissed: hwMissed, hwPartial: hwPartial, hwDone: hwDone
  };
}

/* months of a monthly enrollment from start to `upto` (inclusive) */
function monthlyMonths(enr, upto){
  const start = (enr.started_on || todayISO()).slice(0, 7);
  if(start > upto) return [];
  return monthsRange(start, upto);
}

function enrollmentAccount(enr, uptoMonth){
  const price = enrollPrice(enr);
  const pays = paymentsOf(enr.id);
  const paidAll = sum(pays.map(p => p.amount));
  let dueAll = 0, dueMonth = 0, paidMonth = 0, sessionsCount = 0, remainingMonth = 0;
  if(enr.mode === 'session'){
    sessionsCount = billableSessions(enr.id).length;
    dueAll = sessionsCount * price;
    const mSessions = billableSessions(enr.id).filter(s => (s.session_date || '').slice(0,7) === uptoMonth).length;
    dueMonth = mSessions * price;
    paidMonth = sum(pays.filter(p => payMonth(p) === uptoMonth).map(p => p.amount));
    remainingMonth = dueMonth - paidMonth;
  } else {
    const months = monthlyMonths(enr, uptoMonth);
    dueAll = months.length * price;
    dueMonth = months.length ? price : 0;
    paidMonth = sum(pays.filter(p => payMonth(p) === uptoMonth).map(p => p.amount));
    remainingMonth = dueMonth - paidMonth;
  }
  return {
    enr: enr,
    price: price,
    paidAll: paidAll,
    dueAll: dueAll,
    remainingAll: dueAll - paidAll,
    dueMonth: dueMonth,
    paidMonth: paidMonth,
    remainingMonth: remainingMonth,
    sessionsCount: sessionsCount,
    pays: pays
  };
}

function studentRows(studentId, month){
  month = month || S.month;
  return (S.data.enrollments || [])
    .filter(e => String(e.student_id) === String(studentId) && e.active !== false)
    .map(e => enrollmentAccount(e, month));
}

function studentTotals(studentId, month){
  const rows = studentRows(studentId, month);
  return {
    rows: rows,
    dueMonth: sum(rows.map(r => r.dueMonth)),
    paidMonth: sum(rows.map(r => r.paidMonth)),
    remainingMonth: sum(rows.map(r => r.remainingMonth)),
    dueAll: sum(rows.map(r => r.dueAll)),
    paidAll: sum(rows.map(r => r.paidAll)),
    remainingAll: sum(rows.map(r => r.remainingAll)),
    monthlyCount: rows.filter(r => r.enr.mode === 'monthly').length,
    sessionCount: rows.filter(r => r.enr.mode === 'session').length
  };
}

/* arrears = money owed for months that are already late */
function lateThresholdMonth(){
  const today = new Date();
  const cur = thisMonth();
  if(today.getDate() > CFG.lateDay) return cur;
  return addMonths(cur, -1);
}
function studentArrears(studentId){
  const upto = lateThresholdMonth();
  let total = 0;
  const rows = studentRows(studentId, S.month);
  rows.forEach(r => {
    if(r.enr.mode === 'session'){
      total += Math.max(0, r.dueAll - r.paidAll);
      return;
    }
    const start = (r.enr.started_on || todayISO()).slice(0, 7);
    if(start > upto) return;
    monthsRange(start, upto).forEach(m => {
      const due = r.price;
      const paid = sum(paymentsOf(r.enr.id).filter(p => payMonth(p) === m).map(p => p.amount));
      total += Math.max(0, due - paid);
    });
  });
  return total;
}

function monthStats(month){
  month = month || S.month;
  const pays = (S.data.payments || []).filter(p => payMonth(p) === month);
  const income = sum(pays.map(p => num(p.amount)));
  const expAll = (S.data.expenses || []).filter(e => (e.spent_on || '').slice(0,7) === month);
  const expOp = expAll.filter(e => e.category !== 'salaries');
  const expOpSum = sum(expOp.map(e => num(e.amount)));
  const expSalary = sum(expAll.filter(e => e.category === 'salaries').map(e => num(e.amount)));

  const revByTeacher = {};
  pays.forEach(p => {
    const enr = byId('enrollments', p.enrollment_id);
    if(!enr) return;
    const tid = enrollTeacherId(enr);
    if(!tid) return;
    revByTeacher[tid] = (revByTeacher[tid] || 0) + num(p.amount);
  });
  const teacherShares = Object.keys(revByTeacher).map(tid => {
    const t = byId('teachers', tid);
    const rev = revByTeacher[tid];
    const pct = t ? num(t.share_percent) : 66.67;
    return { teacher: t, revenue: rev, pct: pct, share: rev * pct / 100, center: rev - rev * pct / 100 };
  }).sort((a,b) => b.revenue - a.revenue);
  const shareSum = sum(teacherShares.map(x => x.share));
  const salariesPaid = (S.data.salaries || []).filter(x => x.month === month);
  const salariesPaidSum = sum(salariesPaid.map(x => num(x.amount)));

  const students = (S.data.students || []).filter(s => s.active !== false);
  const enrolls = (S.data.enrollments || []).filter(e => e.active !== false);
  const monthlyEnrolls = enrolls.filter(e => e.mode === 'monthly');
  const sessionEnrolls = enrolls.filter(e => e.mode === 'session');
  const monthlyStudents = new Set(monthlyEnrolls.map(e => String(e.student_id))).size;
  const sessionStudents = new Set(sessionEnrolls.map(e => String(e.student_id))).size;

  let arrears = 0, arrearsCount = 0;
  students.forEach(s => {
    const a = studentArrears(s.id);
    if(a > 0.5){ arrears += a; arrearsCount++; }
  });

  return {
    month: month,
    income: income,
    paymentsCount: pays.length,
    expOpSum: expOpSum,
    expOpList: expOp,
    expSalaryExtra: expSalary,
    teacherShares: teacherShares,
    shareSum: shareSum,
    centerShare: income - shareSum,
    salariesPaidSum: salariesPaidSum,
    net: income - shareSum - expOpSum,
    studentsCount: students.length,
    monthlyStudents: monthlyStudents,
    sessionStudents: sessionStudents,
    monthlyEnrolls: monthlyEnrolls.length,
    sessionEnrolls: sessionEnrolls.length,
    arrears: arrears,
    arrearsCount: arrearsCount
  };
}

function groupStats(month){
  month = month || S.month;
  const groups = (S.data.groups || []).filter(g => g.active !== false);
  const out = groups.map(g => {
    const enrs = (S.data.enrollments || []).filter(e => String(e.group_id) === String(g.id) && e.active !== false);
    const enrIds = enrs.map(e => String(e.id));
    const pays = (S.data.payments || []).filter(p => payMonth(p) === month && enrIds.includes(String(p.enrollment_id)));
    const revenue = sum(pays.map(p => num(p.amount)));
    const t = byId('teachers', g.teacher_id);
    const pct = t ? num(t.share_percent) : 66.67;
    return {
      group: g,
      subject: byId('subjects', g.subject_id),
      teacher: t,
      students: enrs.length,
      revenue: revenue,
      share: revenue * pct / 100,
      center: revenue - revenue * pct / 100
    };
  }).sort((a,b) => b.revenue - a.revenue);
  return out;
}

function subjectStats(month){
  month = month || S.month;
  const subs = S.data.subjects || [];
  const enrs = S.data.enrollments || [];
  const out = subs.map(s => {
    const enrIds = enrs.filter(e => String(e.subject_id) === String(s.id)).map(e => String(e.id));
    const pays = (S.data.payments || []).filter(p => payMonth(p) === month && enrIds.includes(String(p.enrollment_id)));
    const revenue = sum(pays.map(p => num(p.amount)));
    return {
      subject: s,
      grade: byId('grades', s.grade_id),
      students: enrIds.length,
      revenue: revenue
    };
  }).filter(x => x.students > 0 || x.revenue > 0).sort((a,b) => b.revenue - a.revenue);
  return out;
}

function teacherStatement(month){
  month = month || S.month;
  return (S.data.teachers || []).filter(t => t.active !== false).map(t => {
    const enrs = (S.data.enrollments || []).filter(e => String(enrollTeacherId(e)) === String(t.id));
    const enrIds = enrs.map(e => String(e.id));
    const pays = (S.data.payments || []).filter(p => payMonth(p) === month && enrIds.includes(String(p.enrollment_id)));
    const revenue = sum(pays.map(p => num(p.amount)));
    const pct = num(t.share_percent);
    const share = revenue * pct / 100;
    const paid = sum((S.data.salaries || []).filter(x => String(x.teacher_id) === String(t.id) && x.month === month).map(x => num(x.amount)));
    return {
      teacher: t, revenue: revenue, pct: pct, share: share, center: revenue - share,
      paid: paid, remaining: share - paid,
      groups: (S.data.groups || []).filter(g => String(g.teacher_id) === String(t.id)).length
    };
  }).sort((a,b) => b.share - a.share);
}

function nextStudentCode(){
  const codes = (S.data.students || []).map(s => String(s.code || '')).map(c => {
    const m = c.match(/(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
  });
  const next = (codes.length ? Math.max.apply(null, codes) : 0) + 1;
  return 'ط-' + String(next).padStart(4, '0');
}

function nextReceiptNo(){
  const nums = (S.data.payments || []).map(p => String(p.receipt_no || '')).map(c => {
    const m = c.match(/(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
  });
  const next = (nums.length ? Math.max.apply(null, nums) : 0) + 1;
  return 'إ-' + String(next).padStart(4, '0');
}
