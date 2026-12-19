/* ============ app: router, events, shell glue ============ */
'use strict';

const $app = document.getElementById('app');
const $modal = document.getElementById('modal-root');
const $toast = document.getElementById('toast');

function toast(msg, kind){
  $toast.textContent = msg;
  $toast.className = 'toast ' + (kind || '');
  $toast.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { $toast.hidden = true; }, 3200);
}

function arabize(root){
  if(!root || !window.NodeFilter) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => { if(n.nodeValue && /[0-9]/.test(n.nodeValue)) n.nodeValue = ar(n.nodeValue); });
}

function closeModal(){ $modal.innerHTML = ''; }
function openModal(title, bodyHtml){
  $modal.innerHTML = '<div class="modal-bg" data-act="modal-bg"><div class="modal" role="dialog" aria-modal="true">' +
    '<div class="modal-h"><h3>' + esc(title) + '</h3><button class="modal-close" data-act="close-modal" aria-label="قفل">' + ic('x') + '</button></div>' +
    bodyHtml + '</div></div>';
  arabize($modal);
  const first = $modal.querySelector('input:not([type=hidden]), select, textarea');
  if(first) setTimeout(() => first.focus(), 80);
}

/* ---------- routing ---------- */
function parseHash(){
  const h = (location.hash || '#/home').replace(/^#\/?/, '');
  const parts = h.split('/');
  return { route: parts[0] || 'home', param: parts[1] || null };
}

function render(){
  if(!S.token){
    $app.innerHTML = renderLogin(S.loginMsg);
    S.loginMsg = '';
    return;
  }
  if(!S.data){
    $app.innerHTML = '<div class="boot"><div><div class="spin"></div><div>بنجيب البيانات…</div></div></div>';
    return;
  }
  const { route, param } = parseHash();
  S.route = route; S.param = param;
  let html;
  switch(route){
    case 'home': html = viewHome(); break;
    case 'students': html = viewStudents(); break;
    case 'student': html = viewStudent(param); break;
    case 'groups': html = viewGroups(); break;
    case 'group': html = viewGroup(param); break;
    case 'att': html = viewAttendance(param); break;
    case 'money': html = viewMoney(); break;
    case 'salaries': html = viewSalaries(); break;
    case 'reports': html = viewReports(); break;
    case 'report': html = viewReport(param); break;
    case 'settings': html = viewSettings(); break;
    default: html = viewHome();
  }
  $app.innerHTML = html;
  arabize($app);
  window.scrollTo(0, 0);
}

function go(path){ location.hash = '#/' + path; }

/* ---------- boot ---------- */
async function boot(){
  loadSession();
  const cached = readCache();
  if(cached){
    S.data = cached.data;
    S.lastSync = cached.ts;
  }
  S.month = localStorage.getItem(LS_MONTH) || thisMonth();
  if(!S.token){ render(); return; }
  render();
  try{
    await loadAll();
    render();
  }catch(e){
    if(cached){ S.offline = true; render(); }
    else { clearSession(); S.loginMsg = 'انتهت الجلسة — سجّل دخول تاني'; render(); }
  }
}

async function doSync(){
  try{
    toast('بيحدّث…');
    await loadAll();
    render();
    toast('تم التحديث', 'ok');
  }catch(e){
    S.offline = true;
    render();
    toast(e.message || 'مش قادر أحدّث', 'err');
  }
}

/* ---------- events ---------- */
document.addEventListener('click', async function(ev){
  const el = ev.target.closest('[data-act]');
  if(!el) return;
  const act = el.getAttribute('data-act');
  const id = el.getAttribute('data-id');
  if(el.tagName === 'A' && el.getAttribute('href')) return;

  if(act === 'modal-bg' && ev.target === el){ closeModal(); return; }
  if(act === 'close-modal'){ closeModal(); return; }
  if(act === 'back'){ history.back(); return; }
  if(act === 'sync'){ doSync(); return; }
  if(act === 'logout'){
    clearSession();
    S.loginMsg = 'خرجت. سجّل دخول تاني.';
    render();
    return;
  }
  if(act === 'open-student'){ go('student/' + id); return; }
  if(act === 'open-group'){ go('group/' + id); return; }
  if(act === 'open-reports'){ go('reports'); return; }
  if(act === 'open-report'){ go('report/' + id); return; }

  if(act === 'new-student'){ openStudentForm(null); return; }
  if(act === 'edit-student'){ openStudentForm(id); return; }
  if(act === 'add-enr'){ openEnrollmentForm(null, id); return; }
  if(act === 'edit-enr'){ openEnrollmentForm(id, null); return; }
  if(act === 'pay-enr'){ openPaymentForm(id); return; }
  if(act === 'pay-student'){ openPaymentForm(null, id); return; }
  if(act === 'add-session'){ addSessionQuick(id); return; }
  if(act === 'new-payment'){ openPaymentForm(null, null); return; }
  if(act === 'new-group'){ openGroupForm(null); return; }
  if(act === 'edit-group'){ openGroupForm(id); return; }
  if(act === 'new-subject'){ openSubjectForm(null); return; }
  if(act === 'edit-subject'){ openSubjectForm(id); return; }
  if(act === 'new-teacher'){ openTeacherForm(null); return; }
  if(act === 'edit-teacher'){ openTeacherForm(id); return; }
  if(act === 'new-expense'){ openExpenseForm(null); return; }
  if(act === 'edit-expense'){ openExpenseForm(id); return; }
  if(act === 'pay-salary'){ openSalaryForm(id); return; }
  if(act === 'del-student'){ delStudent(id); return; }
  if(act === 'del-payment'){ delPayment(id); return; }
  if(act === 'del-expense'){ delExpense(id); return; }
  if(act === 'sync-exams'){ syncExams(); return; }
  if(act === 'add-exam'){ openExamForm(id); return; }
  if(act === 'parent-report'){ openParentReport(id); return; }
  if(act === 'wa-share'){ shareWhatsapp(id); return; }
  if(act === 'print'){ window.print(); return; }
  if(act === 'export'){ exportReport(id); return; }
  if(act === 'backup'){ backup(); return; }
  if(act === 'restore'){ restore(); return; }
  if(act === 'student-report'){ printStudent(id); return; }
  if(act === 'teacher-report'){ printTeacher(id); return; }
});

document.addEventListener('change', function(ev){
  const el = ev.target.closest('[data-act]');
  if(!el) return;
  const act = el.getAttribute('data-act');
  if(act === 'month'){
    S.month = el.value;
    localStorage.setItem(LS_MONTH, S.month);
    render();
  }
  if(act === 'filter-grade'){
    S.gradeFilter = el.value;
    render();
  }
  if(act === 'att-date'){
    S.attDate = el.value;
    render();
  }
});

document.addEventListener('input', function(ev){
  const el = ev.target.closest('[data-act="search-students"]');
  if(!el) return;
  S.q = el.value;
  clearTimeout(window._sq);
  window._sq = setTimeout(() => {
    const pos = el.selectionStart;
    render();
    const n = document.querySelector('[data-act="search-students"]');
    if(n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(e){} }
  }, 220);
});

document.addEventListener('submit', function(ev){
  const form = ev.target.closest('[data-form]');
  if(!form) return;
  ev.preventDefault();
  const kind = form.getAttribute('data-form');
  handleForm(kind, form, ev);
});

window.addEventListener('hashchange', render);

/* ---------- exports ---------- */
function download(filename, content, mime){
  const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

function csvCell(v){
  const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function exportReport(key){
  const box = document.getElementById('report-body');
  if(!box){ toast('مفيش تقرير', 'err'); return; }
  const lines = [];
  const tables = box.querySelectorAll('table');
  if(tables.length){
    tables.forEach(tb => {
      tb.querySelectorAll('tr').forEach(tr => {
        const cells = [...tr.querySelectorAll('th,td')].map(td => csvCell(td.textContent));
        if(cells.length) lines.push(cells.join(','));
      });
      lines.push('');
    });
  } else {
    lines.push(csvCell('البند') + ',' + csvCell('القيمة'));
    box.querySelectorAll('.kv, .total-row').forEach(r => {
      const k = r.querySelector('.k') ? r.querySelector('.k').textContent : r.children[0].textContent;
      const v = r.children[r.children.length - 1].textContent;
      lines.push(csvCell(k) + ',' + csvCell(v));
    });
  }
  const head = csvCell(CFG.centerName) + ',' + csvCell(monthLabel(S.month)) + '\n';
  download('report-' + key + '-' + S.month + '.csv', '\ufeff' + head + lines.join('\n'), 'text/csv;charset=utf-8');
  toast('اتصدّر — يفتح في Excel', 'ok');
}

function backup(){
  const payload = { app: 'oraiby-accounts', version: 1, exported_at: new Date().toISOString(), data: S.data };
  download('oraiby-backup-' + todayISO() + '.json', JSON.stringify(payload, null, 1), 'application/json');
  toast('اتنزلت النسخة', 'ok');
}

function restore(){
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    const f = inp.files[0];
    if(!f) return;
    try{
      const txt = await f.text();
      const j = JSON.parse(txt);
      const data = j.data || j;
      if(!data.students) throw new Error('الملف مش نسخة صحيحة');
      const order = ['grades','subjects','teachers','groups','students','enrollments','payments','sessions','expenses','salaries','settings'];
      for(const k of order){
        const rows = data[k] || [];
        if(!rows.length) continue;
        await rest(tablePath(k) + '?on_conflict=id', {
          method: 'POST', body: rows, prefer: 'resolution=merge-duplicates,return=minimal'
        });
      }
      await loadAll();
      render();
      toast('تمت الاستعادة', 'ok');
    }catch(e){
      toast(e.message || 'فشلت الاستعادة', 'err');
    }
  };
  inp.click();
}

function printStudent(id){
  const s = byId('students', id);
  if(!s) return;
  const t = studentTotals(id, S.month);
  const rows = t.rows.map(r => '<tr><td>' + esc(subjectName(r.enr.subject_id)) + '</td><td>' + (r.enr.mode === 'session' ? 'بالحصة' : 'شهري') + '</td><td>' + money(r.dueMonth) + '</td><td>' + money(r.paidMonth) + '</td><td>' + money(r.remainingMonth) + '</td></tr>').join('');
  openModal('تقرير الطالب', '<div class="print-head" style="display:block"><h1>' + esc(CFG.centerName) + '</h1><p>كشف حساب طالب — ' + esc(monthLabel(S.month)) + '</p></div>' +
    '<div class="kv"><span class="k">الطالب</span><b>' + esc(s.name) + '</b></div>' +
    '<div class="kv"><span class="k">الكود</span><b>' + esc(s.code) + '</b></div>' +
    '<div class="kv"><span class="k">الصف</span><b>' + esc(gradeName(s.grade_id)) + '</b></div>' +
    '<div class="kv"><span class="k">ولي الأمر</span><b>' + esc(s.guardian_phone || '—') + '</b></div>' +
    '<div class="tw" style="margin-top:10px"><table><thead><tr><th>المادة</th><th>النظام</th><th>مستحق</th><th>مدفوع</th><th>باقي</th></tr></thead><tbody>' + rows + '</tbody>' +
    '<tfoot class="tfoot"><tr><td colspan="2">الإجمالي</td><td>' + money(t.dueMonth) + '</td><td>' + money(t.paidMonth) + '</td><td>' + money(t.remainingMonth) + '</td></tr></tfoot></table></div>' +
    '<div class="btn-row no-print" style="margin-top:12px"><button class="btn btn-gold" onclick="window.print()">' + ic('print') + ' طباعة / بي دي إف</button></div>');
}

function printTeacher(id){
  const t = (S.data.teachers || []).find(x => String(x.id) === String(id));
  if(!t) return;
  const st = teacherStatement(S.month).find(x => String(x.teacher.id) === String(id));
  openModal('كشف المدرس', '<div class="print-head" style="display:block"><h1>' + esc(CFG.centerName) + '</h1><p>كشف مدرس — ' + esc(monthLabel(S.month)) + '</p></div>' +
    '<div class="kv"><span class="k">المدرس</span><b>' + esc(t.name) + '</b></div>' +
    '<div class="kv"><span class="k">إيراد مجموعاته</span><b>' + money(st.revenue) + '</b></div>' +
    '<div class="kv"><span class="k">نصيبه (' + st.pct + '%)</span><b>' + money(st.share) + '</b></div>' +
    '<div class="kv"><span class="k">مدفوع</span><b>' + money(st.paid) + '</b></div>' +
    '<div class="total-row"><span>الباقي له</span><span>' + money(st.remaining) + '</span></div>' +
    '<div class="btn-row no-print" style="margin-top:12px"><button class="btn btn-gold" onclick="window.print()">' + ic('print') + ' طباعة / بي دي إف</button></div>');
}

/* ---------- start ---------- */
if('serviceWorker' in navigator){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
boot();
