/* ============ forms & mutations ============ */
'use strict';

function opt(list, val, labelKey, sel){
  return list.map(x => '<option value="' + x.id + '"' + (String(sel) === String(x.id) ? ' selected' : '') + '>' + esc(x[labelKey]) + '</option>').join('');
}

function gradeOptions(sel){
  const gs = (S.data.grades || []).slice().sort((a,b) => a.sort - b.sort);
  let html = '', stage = '';
  gs.forEach(g => {
    if(g.stage !== stage){ stage = g.stage; html += '<optgroup label="' + esc(stage) + '">'; }
    html += '<option value="' + g.id + '"' + (String(sel) === String(g.id) ? ' selected' : '') + '>' + esc(g.name) + '</option>';
  });
  if(stage) html += '</optgroup>';
  return html;
}

function subjectOptions(sel){
  const gs = (S.data.grades || []).slice().sort((a,b) => a.sort - b.sort);
  let html = '';
  gs.forEach(g => {
    const subs = (S.data.subjects || []).filter(s => String(s.grade_id) === String(g.id));
    if(!subs.length) return;
    html += '<optgroup label="' + esc(g.name) + '">' +
      subs.map(s => '<option value="' + s.id + '"' + (String(sel) === String(s.id) ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') +
      '</optgroup>';
  });
  return html;
}


/* ---------- arabic date / month fields ---------- */
function arDateText(iso){
  if(!iso) return '—';
  const d = new Date(iso + 'T12:00:00');
  if(isNaN(d)) return '—';
  return ar(d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear());
}
function arMonthText(m){
  if(!m) return '—';
  const parts = m.split('-');
  return ar((AR_MONTHS[parseInt(parts[1],10)-1] || m) + ' ' + parts[0]);
}
function dateField(name, value, attrs){
  attrs = attrs || '';
  return '<label class="datewrap"><span class="date-text">' + esc(arDateText(value)) + '</span>' +
    '<input class="date-input" type="date" name="' + name + '" value="' + esc(value || '') + '" ' + attrs + '></label>';
}
function monthField(name, value, attrs){
  attrs = attrs || '';
  return '<label class="datewrap"><span class="date-text">' + esc(arMonthText(value)) + '</span>' +
    '<input class="date-input" type="month" name="' + name + '" value="' + esc(value || '') + '" ' + attrs + '></label>';
}
document.addEventListener('change', function(ev){
  const inp = ev.target;
  if(!inp.classList || !inp.classList.contains('date-input')) return;
  const wrap = inp.closest('.datewrap');
  if(!wrap) return;
  const txt = wrap.querySelector('.date-text');
  if(!txt) return;
  txt.textContent = inp.type === 'month' ? arMonthText(inp.value) : arDateText(inp.value);
});

/* ---------- student ---------- */
function openStudentForm(id){
  const s = id ? byId('students', id) : null;
  openModal(s ? 'تعديل طالب' : 'طالب جديد',
    '<form data-form="student">' +
      '<input type="hidden" name="id" value="' + (s ? s.id : '') + '">' +
      '<div class="field"><label>اسم الطالب *</label><input type="text" name="name" required value="' + esc(s ? s.name : '') + '"></div>' +
      '<div class="field"><label>الصف *</label><select name="grade_id" required><option value="">اختار الصف</option>' + gradeOptions(s ? s.grade_id : '') + '</select></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>اسم ولي الأمر</label><input type="text" name="guardian_name" value="' + esc(s ? s.guardian_name || '' : '') + '"></div>' +
        '<div class="field"><label>تليفون ولي الأمر</label><input type="tel" name="guardian_phone" inputmode="tel" value="' + esc(s ? s.guardian_phone || '' : '') + '"></div>' +
      '</div>' +
      '<div class="field"><label>تليفون الطالب (اللي على المنصة)</label><input type="tel" name="student_phone" inputmode="tel" value="' + esc(s ? s.student_phone || '' : '') + '">' +
        '<div class="hint">بيتربط بيه درجات الامتحانات من المنصة أوتوماتيك.</div></div>' +
      '<div class="field"><label>تاريخ الانضمام</label>' + dateField('join_date', s ? s.join_date : todayISO()) + '</div>' +
      '<div class="field"><label>ملاحظات</label><textarea name="notes">' + esc(s ? s.notes || '' : '') + '</textarea></div>' +
      (s ? '' : '<div class="hint" style="margin-bottom:10px">الكود بيتولد تلقائي: ' + esc(nextStudentCode()) + '</div>') +
      '<button class="btn btn-gold btn-block" type="submit">' + (s ? 'حفظ' : 'إضافة الطالب') + '</button>' +
    '</form>');
}

/* ---------- enrollment ---------- */
function openEnrollmentForm(enrId, studentId){
  const enr = enrId ? byId('enrollments', enrId) : null;
  const sid = enr ? enr.student_id : studentId;
  const st = byId('students', sid);
  const subjects = S.data.subjects || [];
  if(!subjects.length){ toast('ضيف مواد الأول من الإعدادات', 'err'); return; }
  const selSubject = enr ? enr.subject_id : (subjects.find(s => String(s.grade_id) === String(st.grade_id)) || subjects[0]).id;
  const groups = (S.data.groups || []).filter(g => String(g.subject_id) === String(selSubject));
  openModal(enr ? 'تعديل مادة' : 'إضافة مادة للطالب',
    '<form data-form="enrollment">' +
      '<input type="hidden" name="id" value="' + (enr ? enr.id : '') + '">' +
      '<input type="hidden" name="student_id" value="' + sid + '">' +
      '<div class="hint" style="margin-bottom:10px">' + esc(st ? st.name : '') + '</div>' +
      '<div class="field"><label>المادة *</label><select name="subject_id" required onchange="onSubjectChange(this)">' + subjectOptions(selSubject) + '</select></div>' +
      '<div class="field"><label>المجموعة</label><select name="group_id" id="enr-group" onchange="onGroupChange(this)">' +
        '<option value="">من غير مجموعة</option>' + opt(groups, enr ? enr.group_id : '', 'name') + '</select></div>' +
      '<div class="field"><label>المدرس</label><select name="teacher_id" id="enr-teacher">' +
        '<option value="">حسب المجموعة</option>' + opt((S.data.teachers || []), enr ? enr.teacher_id : '', 'name') + '</select></div>' +
      '<div class="field"><label>نظام الدفع</label><div class="seg" id="enr-mode">' +
        '<button type="button" class="' + (!enr || enr.mode === 'monthly' ? 'on' : '') + '" data-mode="monthly">شهري</button>' +
        '<button type="button" class="' + (enr && enr.mode === 'session' ? 'on' : '') + '" data-mode="session">بالحصة</button>' +
      '</div><input type="hidden" name="mode" value="' + (enr ? enr.mode : 'monthly') + '"></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>سعر شهري (اختياري)</label><input type="number" step="0.5" name="monthly_price" value="' + (enr && enr.monthly_price != null ? enr.monthly_price : '') + '" placeholder="سعر الصف"></div>' +
        '<div class="field"><label>سعر الحصة (اختياري)</label><input type="number" step="0.5" name="session_price" value="' + (enr && enr.session_price != null ? enr.session_price : '') + '" placeholder="سعر المادة"></div>' +
      '</div>' +
      '<div class="field"><label>تاريخ البداية</label>' + dateField('started_on', enr ? enr.started_on : todayISO()) + '</div>' +
      '<button class="btn btn-gold btn-block" type="submit">حفظ</button>' +
    '</form>');
  const seg = document.getElementById('enr-mode');
  seg.addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]');
    if(!b) return;
    [...seg.querySelectorAll('button')].forEach(x => x.classList.toggle('on', x === b));
    seg.parentElement.querySelector('input[name=mode]').value = b.getAttribute('data-mode');
  });
}

window.onSubjectChange = function(sel){
  const groups = (S.data.groups || []).filter(g => String(g.subject_id) === String(sel.value));
  const gsel = document.getElementById('enr-group');
  gsel.innerHTML = '<option value="">من غير مجموعة</option>' + opt(groups, '', 'name');
  const sub = byId('subjects', sel.value);
  const form = sel.closest('form');
  if(sub){
    form.querySelector('[name=monthly_price]').placeholder = sub.monthly_price;
    form.querySelector('[name=session_price]').placeholder = sub.session_price;
  }
};
window.onGroupChange = function(sel){
  const g = byId('groups', sel.value);
  const tsel = document.getElementById('enr-teacher');
  if(g && g.teacher_id) tsel.value = String(g.teacher_id);
};

/* ---------- payment ---------- */
function openPaymentForm(enrId, studentId){
  const enrs = (S.data.enrollments || []).filter(e => e.active !== false);
  if(!enrs.length){ toast('مفيش اشتراكات — ضيف طالب ومادة الأول', 'err'); return; }
  let selEnr = enrId ? byId('enrollments', enrId) : null;
  if(!selEnr && studentId){
    const rows = enrs.filter(e => String(e.student_id) === String(studentId));
    if(rows.length === 1) selEnr = rows[0];
  }
  const students = (S.data.students || []).filter(s => s.active !== false);
  const sid = selEnr ? selEnr.student_id : (studentId || '');
  const acc = selEnr ? enrollmentAccount(selEnr, S.month) : null;
  const defaultAmount = acc ? Math.max(0, Math.round(acc.remainingMonth * 100) / 100) : '';
  openModal('تسجيل دفعة',
    '<form data-form="payment">' +
      '<div class="field"><label>الطالب *</label><select name="student_id" required onchange="onPayStudent(this)">' +
        '<option value="">اختار الطالب</option>' +
        students.sort((a,b) => String(a.name).localeCompare(String(b.name), 'ar')).map(s =>
          '<option value="' + s.id + '"' + (String(sid) === String(s.id) ? ' selected' : '') + '>' + esc(s.name) + ' — ' + esc(gradeName(s.grade_id)) + '</option>').join('') +
      '</select></div>' +
      '<div class="field"><label>المادة *</label><select name="enrollment_id" id="pay-enr" required>' +
        (sid ? enrs.filter(e => String(e.student_id) === String(sid)).map(e =>
          '<option value="' + e.id + '"' + (selEnr && String(selEnr.id) === String(e.id) ? ' selected' : '') + '>' +
          esc(subjectName(e.subject_id)) + ' — ' + (e.mode === 'session' ? 'بالحصة' : 'شهري') + '</option>').join('') : '<option value="">اختار الطالب الأول</option>') +
      '</select></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>المبلغ *</label><input type="number" step="0.5" name="amount" required value="' + defaultAmount + '"></div>' +
        '<div class="field"><label>الطريقة</label><select name="method">' +
          '<option value="cash">كاش</option><option value="vodafone">فودافون كاش</option><option value="instapay">انستاباي</option><option value="other">تحويل/تاني</option>' +
        '</select></div>' +
      '</div>' +
      '<div class="grid2">' +
        '<div class="field"><label>التاريخ</label>' + dateField('paid_on', todayISO()) + '</div>' +
        '<div class="field"><label>عن شهر</label>' + monthField('covers_month', S.month) + '</div>' +
      '</div>' +
      '<div class="field"><label>ملاحظة</label><input type="text" name="note" placeholder="مثال: دفعة تحت الحساب"></div>' +
      '<div class="hint" style="margin-bottom:10px">رقم الإيصال: ' + esc(nextReceiptNo()) + '</div>' +
      '<button class="btn btn-gold btn-block" type="submit">تسجيل الدفعة</button>' +
    '</form>');
}
window.onPayStudent = function(sel){
  const enrs = (S.data.enrollments || []).filter(e => String(e.student_id) === String(sel.value) && e.active !== false);
  const box = document.getElementById('pay-enr');
  box.innerHTML = enrs.map(e => '<option value="' + e.id + '">' + esc(subjectName(e.subject_id)) + ' — ' + (e.mode === 'session' ? 'بالحصة' : 'شهري') + '</option>').join('') || '<option value="">مفيش مواد</option>';
  const form = sel.closest('form');
  if(enrs.length){
    const acc = enrollmentAccount(enrs[0], S.month);
    form.querySelector('[name=amount]').value = Math.max(0, Math.round(acc.remainingMonth * 100) / 100);
  }
};

/* ---------- session ---------- */
function addSessionQuick(enrId){
  const enr = byId('enrollments', enrId);
  if(!enr) return;
  const rmax = ratingMax();
  openModal('تسجيل حصة',
    '<form data-form="session">' +
      '<input type="hidden" name="enrollment_id" value="' + enrId + '">' +
      '<div class="hint" style="margin-bottom:10px">' + esc(subjectName(enr.subject_id)) + ' — ' + money(enrollPrice(enr)) + ' للحصة</div>' +
      '<div class="field"><label>تاريخ الحصة</label>' + dateField('session_date', todayISO()) + '</div>' +
      '<div class="field"><label>الحضور</label><select name="status">' +
        '<option value="present">حاضر</option><option value="absent">غايب</option><option value="late">متأخر</option></select></div>' +
      '<div class="field"><label>الواجب</label><select name="homework">' +
        '<option value="done">تم</option><option value="partial">جزء</option><option value="none">لأ</option><option value="none_assigned">مفيش واجب</option></select></div>' +
      '<div class="field"><label>التقييم من ' + rmax + '</label><input type="number" name="rating" min="0" max="' + rmax + '" step="0.5" placeholder="—"></div>' +
      '<div class="field"><label>ملاحظة</label><input type="text" name="note"></div>' +
      '<button class="btn btn-gold btn-block" type="submit">تسجيل</button>' +
    '</form>');
}

/* ---------- group ---------- */
function openGroupForm(id){
  const g = id ? byId('groups', id) : null;
  const subs = S.data.subjects || [];
  if(!subs.length){ toast('ضيف مواد الأول', 'err'); return; }
  openModal(g ? 'تعديل مجموعة' : 'مجموعة جديدة',
    '<form data-form="group">' +
      '<input type="hidden" name="id" value="' + (g ? g.id : '') + '">' +
      '<div class="field"><label>المادة *</label><select name="subject_id" required>' + subjectOptions(g ? g.subject_id : '') + '</select></div>' +
      '<div class="field"><label>اسم المجموعة *</label><input type="text" name="name" required value="' + esc(g ? g.name : '') + '" placeholder="مثال: مجموعة السبت"></div>' +
      '<div class="field"><label>المدرس</label><select name="teacher_id"><option value="">من غير مدرس</option>' + opt(S.data.teachers || [], g ? g.teacher_id : '', 'name') + '</select></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>القاعة</label><input type="text" name="room" value="' + esc(g ? g.room || '' : '') + '"></div>' +
        '<div class="field"><label>اليوم</label><select name="day">' + ['', 'السبت','الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'].map(d =>
          '<option value="' + d + '"' + (g && g.day === d ? ' selected' : '') + '>' + (d || '—') + '</option>').join('') + '</select></div>' +
      '</div>' +
      '<div class="field"><label>الميعاد</label><input type="text" name="time_text" value="' + esc(g ? g.time_text || '' : '') + '" placeholder="مثال: 4:00 م"></div>' +
      '<button class="btn btn-gold btn-block" type="submit">حفظ</button>' +
    '</form>');
}

/* ---------- subject ---------- */
function openSubjectForm(id){
  const s = id ? byId('subjects', id) : null;
  openModal(s ? 'تعديل مادة' : 'مادة جديدة',
    '<form data-form="subject">' +
      '<input type="hidden" name="id" value="' + (s ? s.id : '') + '">' +
      '<div class="field"><label>الصف *</label><select name="grade_id" required>' + gradeOptions(s ? s.grade_id : '') + '</select></div>' +
      '<div class="field"><label>اسم المادة *</label><input type="text" name="name" required value="' + esc(s ? s.name : '') + '" placeholder="مثال: كيمياء"></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>السعر الشهري</label><input type="number" step="0.5" name="monthly_price" value="' + (s ? s.monthly_price : 0) + '"></div>' +
        '<div class="field"><label>سعر الحصة</label><input type="number" step="0.5" name="session_price" value="' + (s ? s.session_price : 0) + '"></div>' +
      '</div>' +
      '<button class="btn btn-gold btn-block" type="submit">حفظ</button>' +
    '</form>');
}

/* ---------- teacher ---------- */
function openTeacherForm(id){
  const t = id ? byId('teachers', id) : null;
  openModal(t ? 'تعديل مدرس' : 'مدرس جديد',
    '<form data-form="teacher">' +
      '<input type="hidden" name="id" value="' + (t ? t.id : '') + '">' +
      '<div class="field"><label>الاسم *</label><input type="text" name="name" required value="' + esc(t ? t.name : '') + '"></div>' +
      '<div class="field"><label>التليفون</label><input type="tel" name="phone" value="' + esc(t ? t.phone || '' : '') + '"></div>' +
      '<div class="field"><label>نصيبه من الإيراد %</label><input type="number" step="0.01" name="share_percent" value="' + (t ? t.share_percent : 66.67) + '">' +
        '<div class="hint">الافتراضي 66.67% = التلتين، والسنتر التلت.</div></div>' +
      '<button class="btn btn-gold btn-block" type="submit">حفظ</button>' +
    '</form>');
}

/* ---------- expense ---------- */
function openExpenseForm(id){
  const e = id ? byId('expenses', id) : null;
  openModal(e ? 'تعديل مصروف' : 'مصروف جديد',
    '<form data-form="expense">' +
      '<input type="hidden" name="id" value="' + (e ? e.id : '') + '">' +
      '<div class="field"><label>الفئة *</label><select name="category">' +
        EXP_CATS.map(c => '<option value="' + c.id + '"' + (e && e.category === c.id ? ' selected' : '') + '>' + c.label + '</option>').join('') +
      '</select></div>' +
      '<div class="field"><label>المبلغ *</label><input type="number" step="0.5" name="amount" required value="' + (e ? e.amount : '') + '"></div>' +
      '<div class="field"><label>التاريخ</label>' + dateField('spent_on', e ? e.spent_on : todayISO()) + '</div>' +
      '<div class="field"><label>ملاحظة</label><input type="text" name="note" value="' + esc(e ? e.note || '' : '') + '"></div>' +
      '<div class="btn-row"><button class="btn btn-gold" type="submit">حفظ</button>' +
      (e ? '<button class="btn btn-danger" type="button" data-act="del-expense" data-id="' + e.id + '">حذف</button>' : '') +
      '</div>' +
    '</form>');
}

/* ---------- salary ---------- */
function openSalaryForm(teacherId){
  const t = byId('teachers', teacherId);
  const st = teacherStatement(S.month).find(x => String(x.teacher.id) === String(teacherId));
  const def = st ? Math.max(0, Math.round(st.remaining * 100) / 100) : '';
  openModal('دفع مرتب',
    '<form data-form="salary">' +
      '<input type="hidden" name="teacher_id" value="' + teacherId + '">' +
      '<div class="hint" style="margin-bottom:10px">' + esc(t ? t.name : '') + ' — نصيبه ' + money(st ? st.share : 0) + ' · مدفوع ' + money(st ? st.paid : 0) + '</div>' +
      '<div class="field"><label>المبلغ *</label><input type="number" step="0.5" name="amount" required value="' + def + '"></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>عن شهر</label>' + monthField('month', S.month) + '</div>' +
        '<div class="field"><label>تاريخ الدفع</label>' + dateField('paid_on', todayISO()) + '</div>' +
      '</div>' +
      '<div class="field"><label>ملاحظة</label><input type="text" name="note"></div>' +
      '<button class="btn btn-gold btn-block" type="submit">تسجيل</button>' +
    '</form>');
}

/* ---------- delete ---------- */
async function delStudent(id){
  const s = byId('students', id);
  if(!s) return;
  if(!confirm('تحذف الطالب ' + s.name + ' وكل مدفوعاته؟')) return;
  try{
    const enrs = (S.data.enrollments || []).filter(e => String(e.student_id) === String(id));
    for(const e of enrs){ await remove('enrollments', e.id); }
    await remove('students', id);
    toast('اتحذف', 'ok');
    go('students');
  }catch(e){ toast(e.message || 'فشل الحذف', 'err'); }
}

async function delExpense(id){
  if(!confirm('تحذف المصروف؟')) return;
  try{
    await remove('expenses', id);
    closeModal(); render(); toast('اتحذف', 'ok');
  }catch(e){ toast(e.message || 'فشل الحذف', 'err'); }
}

async function delPayment(id){
  if(!confirm('تحذف الدفعة؟')) return;
  try{
    await remove('payments', id);
    render();
    toast('اتحذفت', 'ok');
  }catch(e){ toast(e.message || 'فشل الحذف', 'err'); }
}

/* ---------- submit handling ---------- */
async function handleForm(kind, form){
  const fd = new FormData(form);
  const v = k => (fd.get(k) || '').toString().trim();
  const n = k => Number(fd.get(k) || 0);
  const btn = form.querySelector('button[type=submit]');
  if(btn){ btn.disabled = true; btn.textContent = 'بيحفظ…'; }
  try{
    if(kind === 'student'){
      const id = v('id');
      const row = {
        name: v('name'), grade_id: n('grade_id') || null,
        guardian_name: v('guardian_name') || null, guardian_phone: v('guardian_phone') || null,
        student_phone: v('student_phone') || null,
        join_date: v('join_date') || todayISO(), notes: v('notes') || null
      };
      if(id){ await update('students', id, row); }
      else { row.code = nextStudentCode(); row.active = true; await insert('students', row); }
      closeModal(); render(); toast('تم الحفظ', 'ok');
    }
    else if(kind === 'enrollment'){
      const id = v('id');
      const row = {
        student_id: n('student_id'), subject_id: n('subject_id'),
        group_id: n('group_id') || null, teacher_id: n('teacher_id') || null,
        mode: v('mode') || 'monthly',
        monthly_price: v('monthly_price') === '' ? null : n('monthly_price'),
        session_price: v('session_price') === '' ? null : n('session_price'),
        started_on: v('started_on') || todayISO()
      };
      if(id){ await update('enrollments', id, row); }
      else { row.active = true; await insert('enrollments', row); }
      closeModal(); render(); toast('تم الحفظ', 'ok');
    }
    else if(kind === 'payment'){
      const row = {
        student_id: n('student_id'), enrollment_id: n('enrollment_id'),
        amount: n('amount'), method: v('method') || 'cash',
        paid_on: v('paid_on') || todayISO(),
        covers_month: v('covers_month') || null,
        note: v('note') || null,
        receipt_no: nextReceiptNo()
      };
      await insert('payments', row);
      closeModal(); render(); toast('الدفعة اتسجلت · ' + row.receipt_no, 'ok');
    }
    else if(kind === 'session'){
      await insert('sessions', {
        enrollment_id: n('enrollment_id'),
        session_date: v('session_date') || todayISO(),
        status: v('status') || 'present',
        homework: v('homework') || 'none_assigned',
        rating: v('rating') === '' ? null : n('rating'),
        note: v('note') || null
      });
      closeModal(); render(); toast('الحصة اتسجلت', 'ok');
    }
    else if(kind === 'attendance'){
      const date = form.getAttribute('data-date');
      const cards = [...form.querySelectorAll('[data-enr]')];
      let saved = 0;
      for(const c of cards){
        const enrId = c.getAttribute('data-enr');
        const on = c.querySelector('[data-seg] button.on');
        const ratingRaw = c.querySelector('[data-rating]').value;
        const row = {
          enrollment_id: Number(enrId),
          session_date: date,
          status: on ? on.getAttribute('data-st') : 'present',
          homework: c.querySelector('[data-hw]').value,
          rating: ratingRaw === '' ? null : Number(ratingRaw),
          note: (c.querySelector('[data-note]').value || '').trim() || null
        };
        const existing = sessionsOf(enrId).find(x => x.session_date === date);
        if(existing){ await update('sessions', existing.id, row); } else { await insert('sessions', row); }
        saved++;
      }
      render(); toast('اتحفظ حضور ' + saved + ' طالب', 'ok');
    }
    else if(kind === 'exam'){
      await insert('exams', {
        student_id: n('student_id'),
        exam_title: v('exam_title') || 'امتحان',
        score: v('score') === '' ? null : n('score'),
        total: v('total') === '' ? null : n('total'),
        taken_at: (v('taken_at') || todayISO()) + 'T12:00:00',
        source: 'manual'
      });
      closeModal(); render(); toast('الدرجة اتسجلت', 'ok');
    }
    else if(kind === 'group'){
      const id = v('id');
      const row = {
        subject_id: n('subject_id'), name: v('name'),
        teacher_id: n('teacher_id') || null, room: v('room') || null,
        day: v('day') || null, time_text: v('time_text') || null
      };
      if(id){ await update('groups', id, row); } else { row.active = true; await insert('groups', row); }
      closeModal(); render(); toast('تم الحفظ', 'ok');
    }
    else if(kind === 'subject'){
      const id = v('id');
      const row = { grade_id: n('grade_id'), name: v('name'), monthly_price: n('monthly_price'), session_price: n('session_price') };
      if(id){ await update('subjects', id, row); } else { await insert('subjects', row); }
      closeModal(); render(); toast('تم الحفظ', 'ok');
    }
    else if(kind === 'teacher'){
      const id = v('id');
      const row = { name: v('name'), phone: v('phone') || null, share_percent: n('share_percent') || 66.67 };
      if(id){ await update('teachers', id, row); } else { row.active = true; await insert('teachers', row); }
      closeModal(); render(); toast('تم الحفظ', 'ok');
    }
    else if(kind === 'expense'){
      const id = v('id');
      const row = { category: v('category'), amount: n('amount'), spent_on: v('spent_on') || todayISO(), note: v('note') || null };
      if(id){ await update('expenses', id, row); } else { await insert('expenses', row); }
      closeModal(); render(); toast('تم الحفظ', 'ok');
    }
    else if(kind === 'salary'){
      await insert('salaries', {
        teacher_id: n('teacher_id'), month: v('month') || S.month,
        amount: n('amount'), paid_on: v('paid_on') || todayISO(), note: v('note') || null
      });
      closeModal(); render(); toast('اتسجل الدفع', 'ok');
    }
    else if(kind === 'settings'){
      const row = { center_name: v('center_name'), due_day: n('due_day') || 5, late_day: n('late_day') || 10, rating_max: n('rating_max') || 10, updated_at: new Date().toISOString() };
      await rest('acc_settings?id=eq.1', { method: 'PATCH', body: row, prefer: 'return=representation' });
      await loadAll(); render(); toast('اتحفظ', 'ok');
    }
    else if(kind === 'password'){
      if(v('pw1').length < 8) throw new Error('كلمة السر ٨ حروف على الأقل');
      if(v('pw1') !== v('pw2')) throw new Error('كلمتين السر مش زي بعض');
      await changePassword(v('pw1'));
      closeModal(); toast('اتغيرت كلمة السر', 'ok');
    }
    else if(kind === 'login'){
      await login(v('password'));
      await loadAll();
      render();
      toast('أهلاً', 'ok');
    }
  }catch(e){
    toast(e.message || 'حصل خطأ', 'err');
  }finally{
    if(btn){ btn.disabled = false; btn.textContent = 'حفظ'; }
  }
}

/* login form (no data-form attribute) */
document.addEventListener('submit', async function(ev){
  const f = ev.target;
  if(f && f.getAttribute && f.getAttribute('data-act') === 'login'){
    ev.preventDefault();
    const pw = f.querySelector('[name=password]').value;
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'بيدخل…';
    try{
      await login(pw);
      await loadAll();
      render();
      toast('أهلاً يا أستاذ علي', 'ok');
    }catch(e){
      btn.disabled = false; btn.textContent = 'دخول';
      S.loginMsg = e.message || 'فشل الدخول';
      render();
    }
  }
});

/* settings save + password forms use data-form */
document.addEventListener('submit', function(ev){
  const f = ev.target.closest && ev.target.closest('[data-act="save-settings"]');
  if(!f) return;
  ev.preventDefault();
  const fd = new FormData(f);
  handleForm('settings', f);
});

document.addEventListener('submit', function(ev){
  const f = ev.target.closest && ev.target.closest('[data-act="change-password"]');
  if(!f) return;
  ev.preventDefault();
  handleForm('password', f);
});


/* ---------- exam grade (manual) ---------- */
function openExamForm(studentId){
  const st = byId('students', studentId);
  openModal('درجة امتحان',
    '<form data-form="exam">' +
      '<input type="hidden" name="student_id" value="' + studentId + '">' +
      '<div class="hint" style="margin-bottom:10px">' + esc(st ? st.name : '') + '</div>' +
      '<div class="field"><label>اسم الامتحان *</label><input type="text" name="exam_title" required placeholder="مثال: امتحان الدرس الأول"></div>' +
      '<div class="grid2">' +
        '<div class="field"><label>الدرجة</label><input type="number" step="0.5" name="score"></div>' +
        '<div class="field"><label>من</label><input type="number" step="0.5" name="total" value="10"></div>' +
      '</div>' +
      '<div class="field"><label>التاريخ</label>' + dateField('taken_at', todayISO()) + '</div>' +
      '<button class="btn btn-gold btn-block" type="submit">حفظ</button>' +
    '</form>');
}

/* ---------- attendance sheet segment buttons ---------- */
document.addEventListener('click', function(ev){
  const b = ev.target.closest('[data-seg] button[data-st]');
  if(!b) return;
  const seg = b.closest('[data-seg]');
  [...seg.querySelectorAll('button')].forEach(x => x.classList.toggle('on', x === b));
});

/* ---------- sync exam grades from the platform ---------- */
async function syncExams(){
  toast('بجيب درجات المنصة…');
  try{
    const res = await rest('rpc/acc_sync_exams', { method: 'POST', body: {} });
    const rows = await rest('acc_exam_results?select=*&limit=5000');
    S.data.exams = rows || [];
    cacheData();
    render();
    const r = res || {};
    toast('تمت المزامنة — ' + (r.synced || 0) + ' درجة، اتربط ' + (r.matched || 0) + ' بطالب', 'ok');
  }catch(e){
    toast(e.message || 'فشلت المزامنة', 'err');
  }
}

/* ---------- parent report + whatsapp ---------- */
function parentReportText(studentId){
  const s = byId('students', studentId);
  const t = studentTotals(studentId, S.month);
  const att = attendanceStats(studentId);
  const exams = examResultsOf(studentId).slice(0, 5);
  const arr = studentArrears(studentId);
  const lines = [];
  lines.push('تقرير الطالب: ' + s.name + ' — ' + gradeName(s.grade_id));
  lines.push('الشهر: ' + monthLabel(S.month));
  lines.push('الحضور: ' + att.present + ' حاضر · ' + att.absent + ' غايب · ' + att.late + ' متأخر' +
    (att.commitment == null ? '' : ' (التزام ' + att.commitment + '%)'));
  lines.push('متوسط التقييم: ' + (att.avgRating == null ? '—' : att.avgRating + ' من ' + ratingMax()));
  lines.push('الواجبات: ' + att.hwDone + ' تم · ' + att.hwPartial + ' جزئي · ' + att.hwMissed + ' متأخر');
  if(exams.length) lines.push('آخر الدرجات: ' + exams.map(x => (x.exam_title || 'امتحان') + ' ' + num(x.score) + '/' + num(x.total)).join('، '));
  lines.push('الحساب: مستحق ' + shortMoney(t.dueMonth) + ' · مدفوع ' + shortMoney(t.paidMonth) + ' · باقي ' + shortMoney(t.remainingMonth));
  if(arr > 0.5) lines.push('متأخرات: ' + shortMoney(arr) + ' ج.م');
  lines.push('— ' + CFG.centerName);
  return ar(lines.join('\n'));
}

function openParentReport(studentId){
  const s = byId('students', studentId);
  const t = studentTotals(studentId, S.month);
  const att = attendanceStats(studentId);
  const exams = examResultsOf(studentId);
  const arr = studentArrears(studentId);
  const rows = t.rows.map(r => '<tr><td>' + esc(subjectName(r.enr.subject_id)) + '</td><td>' + (r.enr.mode === 'session' ? 'بالحصة' : 'شهري') + '</td><td>' + money(r.dueMonth) + '</td><td>' + money(r.paidMonth) + '</td><td>' + money(r.remainingMonth) + '</td></tr>').join('');
  const exRows = exams.slice(0, 8).map(x => '<tr><td>' + esc(x.exam_title || '') + '</td><td>' + num(x.score) + ' / ' + num(x.total) + '</td><td>' + esc((x.taken_at || '').slice(0,10)) + '</td></tr>').join('');
  openModal('تقرير ولي الأمر', '<div class="print-head" style="display:block"><h1>' + esc(CFG.centerName) + '</h1><p>تقرير طالب — ' + esc(monthLabel(S.month)) + '</p></div>' +
    '<div class="kv"><span class="k">الطالب</span><b>' + esc(s.name) + '</b></div>' +
    '<div class="kv"><span class="k">الصف</span><b>' + esc(gradeName(s.grade_id)) + '</b></div>' +
    '<div class="kv"><span class="k">الكود</span><b>' + esc(s.code) + '</b></div>' +
    '<div class="kv"><span class="k">الحضور</span><b>' + att.present + ' حاضر · ' + att.absent + ' غايب · ' + att.late + ' متأخر' + (att.commitment == null ? '' : ' (' + att.commitment + '%)') + '</b></div>' +
    '<div class="kv"><span class="k">متوسط التقييم</span><b>' + (att.avgRating == null ? '—' : att.avgRating + ' / ' + ratingMax()) + '</b></div>' +
    '<div class="kv"><span class="k">الواجبات</span><b>تم ' + att.hwDone + ' · جزئي ' + att.hwPartial + ' · متأخر ' + att.hwMissed + '</b></div>' +
    (exRows ? '<div class="tw" style="margin-top:10px"><table><thead><tr><th>الامتحان</th><th>الدرجة</th><th>التاريخ</th></tr></thead><tbody>' + exRows + '</tbody></table></div>' : '') +
    '<div class="tw" style="margin-top:10px"><table><thead><tr><th>المادة</th><th>النظام</th><th>مستحق</th><th>مدفوع</th><th>باقي</th></tr></thead><tbody>' + rows + '</tbody>' +
    '<tfoot class="tfoot"><tr><td colspan="2">الإجمالي</td><td>' + money(t.dueMonth) + '</td><td>' + money(t.paidMonth) + '</td><td>' + money(t.remainingMonth) + '</td></tr></tfoot></table></div>' +
    (arr > 0.5 ? '<div class="kv"><span class="k">إجمالي المتأخرات</span><b style="color:#C0392B">' + money(arr) + '</b></div>' : '') +
    '<div class="btn-row no-print" style="margin-top:12px"><button class="btn btn-gold" onclick="window.print()">' + ic('print') + ' طباعة / بي دي إف</button>' +
    '<button class="btn btn-ghost" data-act="wa-share" data-id="' + studentId + '">واتساب</button></div>');
}

function shareWhatsapp(studentId){
  const s = byId('students', studentId);
  if(!s) return;
  const phone = String(s.guardian_phone || s.student_phone || '').replace(/\D/g, '');
  if(!phone){ toast('مفيش رقم لولي الأمر', 'err'); return; }
  const intl = phone.startsWith('0') ? '20' + phone.slice(1) : phone;
  const text = parentReportText(studentId);
  const url = 'https://wa.me/' + intl + '?text=' + encodeURIComponent(text);
  window.open(url, '_blank');
}
