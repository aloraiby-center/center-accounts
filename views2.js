/* ============ views part 2: groups, money, salaries ============ */
'use strict';

function viewGroups(){
  const gs = groupStats(S.month);
  const byGrade = {};
  gs.forEach(g => {
    const key = g.subject ? g.subject.grade_id : 0;
    (byGrade[key] = byGrade[key] || []).push(g);
  });
  const gradeOrder = (S.data.grades || []).slice().sort((a,b) => a.sort - b.sort);
  let html = '';
  gradeOrder.forEach(gr => {
    const items = byGrade[gr.id];
    if(!items || !items.length) return;
    html += '<div class="card-h" style="margin:14px 4px 6px"><h3>' + esc(gr.name) + '</h3><div class="grow"></div>' +
      '<span class="pill info">' + items.length + ' مجموعة</span></div>';
    html += '<div class="card">' + items.map(g =>
      '<div class="row" data-act="open-group" data-id="' + g.group.id + '">' +
        '<div class="av gold">' + esc(initials(g.group.name)) + '</div>' +
        '<div class="t"><div class="n">' + esc(g.group.name) + ' <span class="small muted">· ' + esc(subjectName(g.group.subject_id)) + '</span></div>' +
          '<div class="s">' + esc(teacherName(g.group.teacher_id)) + (g.group.room ? ' · ' + esc(g.group.room) : '') +
          (g.group.day ? ' · ' + esc(g.group.day) + ' ' + esc(g.group.time_text || '') : '') + ' · ' + g.students + ' طالب</div></div>' +
        '<div class="e">' + money(g.revenue) + '</div>' +
      '</div>').join('') + '</div>';
  });
  return shell('groups', '' +
    '<div class="page-head"><div class="grow"><h2>المجموعات</h2><div class="sub">' + gs.length + ' مجموعة · ' + monthLabel(S.month) + '</div></div>' +
      '<button class="btn btn-gold btn-sm" data-act="new-group">' + ic('plus') + ' مجموعة</button></div>' +
    (html || '<div class="card"><div class="empty">' + ic('layers') + '<div>لسه مفيش مجموعات. ابدأ بضيف مادة من الإعدادات وبعدين مجموعة.</div></div></div>'),
    { fab: '<button class="fab" data-act="new-group" aria-label="مجموعة جديدة">' + ic('plus') + '</button>' }
  );
}

function viewGroup(id){
  const g = byId('groups', id);
  if(!g) return shell('groups', '<div class="empty">المجموعة مش موجودة</div>');
  const sub = byId('subjects', g.subject_id);
  const tea = byId('teachers', g.teacher_id);
  const gs = groupStats(S.month).find(x => String(x.group.id) === String(id)) || { revenue: 0, share: 0, center: 0, students: 0 };
  const enrs = (S.data.enrollments || []).filter(e => String(e.group_id) === String(id) && e.active !== false);
  const rows = enrs.map(e => {
    const st = byId('students', e.student_id);
    const acc = enrollmentAccount(e, S.month);
    return '<div class="row" data-act="open-student" data-id="' + e.student_id + '">' +
      '<div class="av">' + esc(initials(st ? st.name : '؟')) + '</div>' +
      '<div class="t"><div class="n">' + esc(st ? st.name : '—') + '</div><div class="s">' + (e.mode === 'session' ? 'بالحصة' : 'شهري') + ' · ' + shortMoney(acc.price) + ' ج.م</div></div>' +
      '<div class="e">' + (acc.remainingMonth > 0.5 ? '<span class="pill bad">' + shortMoney(acc.remainingMonth) + '</span>' : '<span class="pill ok">مسدد</span>') + '</div>' +
    '</div>';
  }).join('');

  return shell('groups', '' +
    '<div class="page-head"><button class="icon-btn" style="background:#EEF3FA;color:#0B1F3A;border-color:#DDE6F2" data-act="back">' + ic('back') + '</button>' +
      '<div class="grow"><h2>' + esc(g.name) + '</h2><div class="sub">' + esc(sub ? sub.name : '') + ' · ' + esc(tea ? tea.name : 'من غير مدرس') + '</div></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="edit-group" data-id="' + g.id + '">' + ic('edit') + '</button></div>' +
    '<div class="stats">' +
      '<div class="stat navy"><div class="lbl">إيراد الشهر</div><div class="val">' + shortMoney(gs.revenue) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat"><div class="lbl">نصيب المدرس</div><div class="val">' + shortMoney(gs.share) + '</div><div class="sub">' + (tea ? num(tea.share_percent) : 66.67) + '%</div></div>' +
      '<div class="stat gold"><div class="lbl">نصيب السنتر</div><div class="val">' + shortMoney(gs.center) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat"><div class="lbl">الطلبة</div><div class="val">' + enrs.length + '</div><div class="sub">' + (g.room ? esc(g.room) : 'من غير قاعة') + '</div></div>' +
    '</div>' +
    '<div class="card tight"><div class="kv"><span class="k">الميعاد</span><b>' + esc((g.day || '') + ' ' + (g.time_text || '')) + '</b></div>' +
      '<div class="kv"><span class="k">السعر الشهري للمادة</span><b>' + (sub ? money(sub.monthly_price) : '—') + '</b></div>' +
      '<div class="kv"><span class="k">سعر الحصة</span><b>' + (sub ? money(sub.session_price) : '—') + '</b></div>' +
    '</div>' +
    '<div class="btn-row" style="margin-bottom:12px">' +
      '<a class="btn btn-gold" href="#/att/' + g.id + '">' + ic('check') + ' حضور الحصة والواجب</a>' +
    '</div>' +
    '<div class="card"><div class="card-h"><h3>طلبة المجموعة</h3></div>' +
      (rows || '<div class="empty">مفيش طلبة في المجموعة</div>') + '</div>'
  );
}

/* ---------------- attendance sheet for a group ---------------- */
function viewAttendance(groupId){
  const g = byId('groups', groupId);
  if(!g) return shell('groups', '<div class="empty">المجموعة مش موجودة</div>');
  const date = S.attDate || todayISO();
  const rmax = ratingMax();
  const enrs = (S.data.enrollments || []).filter(e => String(e.group_id) === String(groupId) && e.active !== false);
  const rows = enrs.map(e => {
    const st = byId('students', e.student_id);
    const existing = sessionsOf(e.id).find(x => x.session_date === date) || {};
    const status = existing.status || 'present';
    const hw = existing.homework || 'none_assigned';
    const rating = existing.rating != null ? existing.rating : '';
    const seg = [['present','حاضر'],['absent','غايب'],['late','متأخر']].map(([k,lab]) =>
      '<button type="button" class="' + (status === k ? 'on' : '') + '" data-st="' + k + '">' + lab + '</button>').join('');
    return '<div class="card tight" data-enr="' + e.id + '" style="margin-bottom:10px">' +
      '<div class="card-h" style="margin-bottom:6px"><div class="av" style="width:32px;height:32px;font-size:11px">' + esc(initials(st ? st.name : '؟')) + '</div>' +
        '<h3 style="font-size:13.5px">' + esc(st ? st.name : '—') + '</h3></div>' +
      '<div class="seg" data-seg style="margin-bottom:8px">' + seg + '</div>' +
      '<div class="grid2">' +
        '<div class="field" style="margin-bottom:0"><label>الواجب</label><select data-hw>' +
          [['done','تم'],['partial','جزء'],['none','لأ'],['none_assigned','مفيش واجب']].map(([k,lab]) =>
            '<option value="' + k + '"' + (hw === k ? ' selected' : '') + '>' + lab + '</option>').join('') +
        '</select></div>' +
        '<div class="field" style="margin-bottom:0"><label>التقييم من ' + rmax + '</label>' +
          '<input type="number" min="0" max="' + rmax + '" step="0.5" data-rating value="' + esc(rating) + '" placeholder="—"></div>' +
      '</div>' +
      '<div class="field" style="margin:8px 0 0"><input type="text" data-note placeholder="ملاحظة قصيرة" value="' + esc(existing.note || '') + '"></div>' +
    '</div>';
  }).join('');

  return shell('groups', '' +
    '<div class="page-head"><button class="icon-btn" style="background:#EEF3FA;color:#0B1F3A;border-color:#DDE6F2" data-act="back">' + ic('back') + '</button>' +
      '<div class="grow"><h2>حضور الحصة</h2><div class="sub">' + esc(g.name) + ' · ' + esc(subjectName(g.subject_id)) + '</div></div></div>' +
    '<div class="card tight"><div class="grid2">' +
      '<div class="field" style="margin:0"><label>تاريخ الحصة</label><input type="date" data-act="att-date" value="' + date + '"></div>' +
      '<div class="field" style="margin:0"><label>الطلبة</label><input type="text" value="' + enrs.length + ' طالب" readonly></div>' +
    '</div></div>' +
    (enrs.length ? '<form data-form="attendance" data-group="' + g.id + '" data-date="' + date + '">' + rows +
      '<button class="btn btn-gold btn-block" type="submit">حفظ الحضور</button></form>'
      : '<div class="card"><div class="empty">مفيش طلبة في المجموعة</div></div>')
  );
}

/* ---------------- money: expenses ---------------- */
const EXP_CATS = [
  { id: 'rent', label: 'إيجار' },
  { id: 'electricity', label: 'كهرباء ومياه' },
  { id: 'salaries', label: 'مرتبات (إضافي)' },
  { id: 'supplies', label: 'مستلزمات' },
  { id: 'printing', label: 'طباعة' },
  { id: 'other', label: 'أخرى' }
];
function expCatLabel(c){ const x = EXP_CATS.find(e => e.id === c); return x ? x.label : c; }

function viewMoney(){
  const st = monthStats(S.month);
  const list = (S.data.expenses || []).filter(e => (e.spent_on || '').slice(0,7) === S.month)
    .sort((a,b) => String(b.spent_on).localeCompare(String(a.spent_on)));
  const byCat = {};
  list.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + num(e.amount); });
  const catRows = EXP_CATS.filter(c => byCat[c.id]).map(c =>
    '<div class="kv"><span class="k">' + c.label + '</span><b>' + money(byCat[c.id]) + '</b></div>').join('');
  const rows = list.map(e =>
    '<div class="row" data-act="edit-expense" data-id="' + e.id + '">' +
      '<div class="av">' + esc(initials(expCatLabel(e.category))) + '</div>' +
      '<div class="t"><div class="n">' + esc(expCatLabel(e.category)) + '</div><div class="s">' + esc(e.spent_on) + (e.note ? ' · ' + esc(e.note) : '') + '</div></div>' +
      '<div class="e">' + money(e.amount) + '</div>' +
    '</div>').join('');

  return shell('money', '' +
    '<div class="page-head"><div class="grow"><h2>الحساب</h2><div class="sub">' + monthLabel(S.month) + '</div></div>' +
      '<button class="btn btn-gold btn-sm" data-act="new-expense">' + ic('plus') + ' مصروف</button></div>' +

    '<div class="stats">' +
      '<div class="stat navy"><div class="lbl">إيراد الشهر</div><div class="val">' + shortMoney(st.income) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat"><div class="lbl">مصروفات تشغيل</div><div class="val">' + shortMoney(st.expOpSum) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat"><div class="lbl">نصيب المدرسين</div><div class="val">' + shortMoney(st.shareSum) + '</div><div class="sub">مدفوع ' + shortMoney(st.salariesPaidSum) + '</div></div>' +
      '<div class="stat gold"><div class="lbl">صافي الشهر</div><div class="val">' + shortMoney(st.net) + '</div><div class="sub">ج.م</div></div>' +
    '</div>' +

    '<div class="two">' +
      '<div class="card"><div class="card-h"><h3>مصروفات ' + monthLabel(S.month) + '</h3><div class="grow"></div>' +
        '<button class="btn btn-sm btn-ghost" data-act="new-expense">' + ic('plus') + ' ضيف</button></div>' +
        (rows ? '<div class="list">' + rows + '</div>' : '<div class="empty">مفيش مصروفات الشهر ده</div>') +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>المصروفات بالفئة</h3></div>' +
        (catRows || '<div class="empty">—</div>') +
        '<div class="total-row"><span>الإجمالي</span><span>' + money(st.expOpSum + st.expSalaryExtra) + '</span></div>' +
        '<div class="btn-row" style="margin-top:10px">' +
          '<a class="btn btn-sm btn-ghost" href="#/salaries">' + ic('cal') + ' المرتبات</a>' +
          '<button class="btn btn-sm btn-ghost" data-act="open-reports">' + ic('chart') + ' التقارير</button>' +
        '</div>' +
      '</div>' +
    '</div>',
    { fab: '<button class="fab" data-act="new-expense" aria-label="مصروف جديد">' + ic('plus') + '</button>' }
  );
}

/* ---------------- salaries ---------------- */
function viewSalaries(){
  const sts = teacherStatement(S.month);
  const cards = sts.map(t => {
    return '<div class="card tight" style="margin-bottom:10px">' +
      '<div class="card-h"><div class="av gold" style="width:34px;height:34px;font-size:12px">' + esc(initials(t.teacher.name)) + '</div>' +
        '<h3>' + esc(t.teacher.name) + '</h3><div class="grow"></div>' +
        '<span class="pill info">' + t.pct + '%</span></div>' +
      '<div class="kv"><span class="k">إيراد مجموعاته المحصّل</span><b>' + money(t.revenue) + '</b></div>' +
      '<div class="kv"><span class="k">نصيبه (' + t.pct + '%)</span><b>' + money(t.share) + '</b></div>' +
      '<div class="kv"><span class="k">مدفوع له</span><b style="color:#1E8E5A">' + money(t.paid) + '</b></div>' +
      '<div class="kv"><span class="k">الباقي له</span><b style="color:' + (t.remaining > 0.5 ? '#C0392B' : '#1E8E5A') + '">' + money(t.remaining) + '</b></div>' +
      '<div class="btn-row" style="margin-top:8px">' +
        '<button class="btn btn-sm btn-gold" data-act="pay-salary" data-id="' + t.teacher.id + '">' + ic('wallet') + ' تسجيل دفع</button>' +
        '<button class="btn btn-sm btn-ghost" data-act="teacher-report" data-id="' + t.teacher.id + '">' + ic('print') + ' كشف</button>' +
        '<button class="btn btn-sm btn-ghost" data-act="edit-teacher" data-id="' + t.teacher.id + '">' + ic('edit') + '</button>' +
      '</div>' +
    '</div>';
  }).join('');

  return shell('salaries', '' +
    '<div class="page-head"><div class="grow"><h2>المرتبات</h2><div class="sub">' + monthLabel(S.month) + ' · نصيب المدرس ٢/٣ من إيراد مجموعاته</div></div>' +
      '<button class="btn btn-gold btn-sm" data-act="new-teacher">' + ic('plus') + ' مدرس</button></div>' +
    '<div class="stats">' +
      '<div class="stat navy"><div class="lbl">إجمالي إيراد المدرسين</div><div class="val">' + shortMoney(sum(sts.map(t => t.revenue))) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat"><div class="lbl">مستحقات المدرسين</div><div class="val">' + shortMoney(sum(sts.map(t => t.share))) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat ok"><div class="lbl">مدفوع</div><div class="val">' + shortMoney(sum(sts.map(t => t.paid))) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat gold"><div class="lbl">باقي للمدرسين</div><div class="val">' + shortMoney(sum(sts.map(t => t.remaining))) + '</div><div class="sub">ج.م</div></div>' +
    '</div>' +
    (cards || '<div class="card"><div class="empty">ضيف المدرسين الأول</div></div>') +
    '<div class="btn-row"><a class="btn btn-ghost" href="#/settings">' + ic('gear') + ' إدارة المدرسين</a></div>'
  );
}
