/* ============ views part 1: shell, login, home, students ============ */
'use strict';

function ic(name, cls){
  return '<svg class="ic ' + (cls||'') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
}

const NAV_ITEMS = [
  { id: 'home', label: 'الرئيسية', icon: 'home' },
  { id: 'students', label: 'الطلبة', icon: 'users' },
  { id: 'groups', label: 'المجموعات', icon: 'layers' },
  { id: 'money', label: 'الحساب', icon: 'wallet' },
  { id: 'reports', label: 'التقارير', icon: 'chart' }
];

function monthOptions(){
  const cur = thisMonth();
  const opts = [];
  for(let i = -11; i <= 1; i++) opts.push(addMonths(cur, i));
  if(!opts.includes(S.month)) opts.push(S.month);
  return opts.sort().reverse();
}

function shell(active, content, opts){
  opts = opts || {};
  const nav = NAV_ITEMS.map(n =>
    '<a href="#/' + n.id + '" class="' + (active === n.id ? 'on' : '') + '">' + ic(n.icon) + '<span>' + n.label + '</span><i class="dot"></i></a>'
  ).join('');
  const side = NAV_ITEMS.map(n =>
    '<a href="#/' + n.id + '" class="' + (active === n.id ? 'on' : '') + '">' + ic(n.icon) + '<span>' + n.label + '</span></a>'
  ).join('') +
    '<a href="#/salaries" class="' + (active === 'salaries' ? 'on' : '') + '">' + ic('cal') + '<span>المرتبات</span></a>' +
    '<a href="#/settings" class="' + (active === 'settings' ? 'on' : '') + '">' + ic('gear') + '<span>الإعدادات</span></a>' +
    '<div class="sp"></div><div class="lg">سنتر العريبي</div>';
  const monthSel = monthOptions().map(m =>
    '<option value="' + m + '"' + (m === S.month ? ' selected' : '') + '>' + monthLabel(m) + '</option>'
  ).join('');
  const offline = S.offline ? '<div class="offline">' + ic('x') + ' مش متصل — بتشوف آخر نسخة محفوظة. أي تعديل محتاج نت.</div>' : '';
  return '' +
  '<aside class="side-nav">' + side + '</aside>' +
  '<header class="topbar"><div class="topbar-in">' +
    '<div class="brand"><div class="mark">ع</div><div><h1>حساب السنتر</h1><small>سنتر العريبي</small></div></div>' +
    '<div class="top-actions">' +
      '<button class="icon-btn" data-act="sync" title="تحديث">' + ic('down') + '</button>' +
      '<button class="icon-btn" data-act="logout" title="خروج">' + ic('out') + '</button>' +
    '</div>' +
  '</div>' +
  '<div class="month-strip"><span>الشهر:</span><div class="month-pick"><select data-act="month">' + monthSel + '</select></div></div>' +
  '</header>' +
  '<main class="container">' + offline + content + '</main>' +
  '<nav class="nav">' + nav + '</nav>' +
  (opts.fab || '');
}

function renderLogin(msg){
  return '' +
  '<div class="login-wrap"><div class="login-card">' +
    '<div class="login-brand"><div class="logo">ع</div>' +
      '<h1>حساب سنتر العريبي</h1><p>تطبيق الحسابات — دخول الأدمن</p></div>' +
    (msg ? '<div class="offline">' + ic('x') + ' ' + esc(msg) + '</div>' : '') +
    '<form data-act="login">' +
      '<div class="field"><label for="pw">كلمة السر</label>' +
        '<input id="pw" type="password" name="password" autocomplete="current-password" required placeholder="••••••••" autofocus>' +
        '<div class="hint">الدخول لصاحب السنتر بس. مفيش تسجيل عام.</div>' +
      '</div>' +
      '<button class="btn btn-gold btn-block" type="submit">دخول</button>' +
    '</form>' +
    '<div class="login-note">لو نسيت كلمة السر، اطلب من مساعدك يظبطها.</div>' +
  '</div></div>';
}

/* ---------------- home ---------------- */
function viewHome(){
  const st = monthStats(S.month);
  const today = new Date();
  const dateLine = weekdayOf(todayISO()) + ' ' + today.getDate() + ' ' + (AR_MONTHS[today.getMonth()]) + ' ' + today.getFullYear();
  const groups = groupStats(S.month).slice(0, 4);
  const overdue = (S.data.students || []).filter(s => s.active !== false)
    .map(s => ({ s: s, amount: studentArrears(s.id) }))
    .filter(x => x.amount > 0.5).sort((a,b) => b.amount - a.amount).slice(0, 5);

  const groupRows = groups.map(g =>
    '<div class="row" data-act="open-group" data-id="' + g.group.id + '">' +
      '<div class="av gold">' + esc(initials(g.group.name)) + '</div>' +
      '<div class="t"><div class="n">' + esc(g.group.name) + '</div>' +
      '<div class="s">' + esc(subjectName(g.group.subject_id)) + ' · ' + esc(teacherName(g.group.teacher_id)) + ' · ' + g.students + ' طالب</div></div>' +
      '<div class="e">' + money(g.revenue) + '</div>' +
    '</div>').join('');

  const overdueRows = overdue.map(o =>
    '<div class="row" data-act="open-student" data-id="' + o.s.id + '">' +
      '<div class="av">' + esc(initials(o.s.name)) + '</div>' +
      '<div class="t"><div class="n">' + esc(o.s.name) + '</div><div class="s">' + esc(gradeName(o.s.grade_id)) + ' · ' + esc(o.s.code) + '</div></div>' +
      '<div class="e" style="color:#C0392B">' + money(o.amount) + '</div>' +
    '</div>').join('');

  return shell('home', '' +
    '<div class="page-head"><div class="grow"><h2>أهلاً يا أستاذ علي</h2><div class="sub">' + dateLine + ' · حساب ' + monthLabel(S.month) + '</div></div></div>' +

    '<div class="stats">' +
      '<div class="stat navy"><div class="lbl">إيراد الشهر</div><div class="val">' + shortMoney(st.income) + ' ج.م</div><div class="sub">' + st.paymentsCount + ' دفعة</div></div>' +
      '<div class="stat gold"><div class="lbl">صافي الشهر</div><div class="val">' + shortMoney(st.net) + ' ج.م</div><div class="sub">بعد المرتبات والمصروفات</div></div>' +
      '<div class="stat ' + (st.arrears > 0 ? 'bad' : 'ok') + '"><div class="lbl">متأخرات</div><div class="val">' + shortMoney(st.arrears) + ' ج.م</div><div class="sub">' + st.arrearsCount + ' طالب متأخر</div></div>' +
      '<div class="stat"><div class="lbl">الطلبة</div><div class="val">' + st.studentsCount + '</div><div class="sub">' + st.monthlyStudents + ' شهري · ' + st.sessionStudents + ' بالحصة</div></div>' +
    '</div>' +

    '<div class="card"><div class="card-h"><h3>تسجيل سريع</h3></div><div class="btn-row">' +
      '<button class="btn btn-gold" data-act="new-payment">' + ic('wallet') + ' تسجيل دفعة</button>' +
      '<button class="btn btn-ghost" data-act="new-student">' + ic('users') + ' طالب جديد</button>' +
      '<button class="btn btn-ghost" data-act="new-expense">' + ic('down') + ' مصروف</button>' +
      '<button class="btn btn-ghost" data-act="new-session">' + ic('cal') + ' حصة</button>' +
    '</div></div>' +

    '<div class="two">' +
      '<div class="card"><div class="card-h"><h3>تفصيل الشهر</h3><div class="grow"></div><span class="pill info">' + monthLabel(S.month) + '</span></div>' +
        '<div class="kv"><span class="k">الإيراد المحصّل</span><b>' + money(st.income) + '</b></div>' +
        '<div class="kv"><span class="k">نصيب المدرسين (٢/٣)</span><b>' + money(st.shareSum) + '</b></div>' +
        '<div class="kv"><span class="k">نصيب السنتر (١/٣)</span><b>' + money(st.centerShare) + '</b></div>' +
        '<div class="kv"><span class="k">مصروفات تشغيل</span><b>' + money(st.expOpSum) + '</b></div>' +
        '<div class="total-row"><span>صافي الشهر</span><span>' + money(st.net) + '</span></div>' +
        '<div class="btn-row" style="margin-top:10px"><button class="btn btn-sm btn-ghost" data-act="open-reports">تقرير الشهر كامل</button></div>' +
      '</div>' +
      '<div class="card"><div class="card-h"><h3>أعلى المجموعات إيراد</h3></div>' +
        (groupRows ? '<div class="list">' + groupRows + '</div>' : '<div class="empty">لسه مفيش مجموعات</div>') +
      '</div>' +
    '</div>' +

    '<div class="card"><div class="card-h"><h3>متأخرات بالاسم</h3><div class="grow"></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="open-reports">الكل</button></div>' +
      (overdueRows ? '<div class="list">' + overdueRows + '</div>' : '<div class="empty">' + ic('check') + '<div>مفيش متأخرات — تمام</div></div>') +
    '</div>',

    { fab: '<button class="fab" data-act="new-payment" aria-label="تسجيل دفعة">' + ic('plus') + '</button>' }
  );
}

/* ---------------- students ---------------- */
function viewStudents(){
  const q = (S.q || '').trim().toLowerCase();
  const gradeFilter = S.gradeFilter || '';
  let list = (S.data.students || []).filter(s => s.active !== false);
  if(gradeFilter) list = list.filter(s => String(s.grade_id) === String(gradeFilter));
  if(q) list = list.filter(s =>
    String(s.name).toLowerCase().includes(q) ||
    String(s.guardian_phone || '').includes(q) ||
    String(s.code || '').toLowerCase().includes(q)
  );
  list = list.slice().sort((a,b) => String(a.name).localeCompare(String(b.name), 'ar'));

  const grades = (S.data.grades || []).map(g =>
    '<option value="' + g.id + '"' + (String(gradeFilter) === String(g.id) ? ' selected' : '') + '>' + esc(g.name) + '</option>'
  ).join('');

  const rows = list.map(s => {
    const rows2 = studentRows(s.id, S.month);
    const rem = sum(rows2.map(r => r.remainingMonth));
    const arr = studentArrears(s.id);
    const groups = rows2.map(r => subjectName(r.enr.subject_id)).filter(Boolean);
    return '<div class="row" data-act="open-student" data-id="' + s.id + '">' +
      '<div class="av">' + esc(initials(s.name)) + '</div>' +
      '<div class="t"><div class="n">' + esc(s.name) + '</div>' +
        '<div class="s">' + esc(gradeName(s.grade_id)) + ' · ' + esc(s.code) + (groups.length ? ' · ' + esc(groups.slice(0,3).join('، ')) : '') + '</div></div>' +
      '<div class="e">' + (arr > 0.5
        ? '<span class="pill bad">متأخر ' + shortMoney(arr) + '</span>'
        : (rem > 0.5 ? '<span class="pill warn">باقي ' + shortMoney(rem) + '</span>' : '<span class="pill ok">مسدد</span>')) + '</div>' +
    '</div>';
  }).join('');

  return shell('students', '' +
    '<div class="page-head"><div class="grow"><h2>الطلبة</h2><div class="sub">' + list.length + ' طالب</div></div>' +
      '<button class="btn btn-gold btn-sm" data-act="new-student">' + ic('plus') + ' طالب جديد</button></div>' +
    '<div class="card tight"><div class="grid2">' +
      '<input type="text" placeholder="ابحث بالاسم أو الرقم أو الكود" value="' + esc(S.q || '') + '" data-act="search-students">' +
      '<select data-act="filter-grade"><option value="">كل الصفوف</option>' + grades + '</select>' +
    '</div></div>' +
    '<div class="card">' + (rows ? '<div class="list">' + rows + '</div>' : '<div class="empty">' + ic('users') + '<div>مفيش طلبة بالبحث ده</div></div>') + '</div>',
    { fab: '<button class="fab" data-act="new-student" aria-label="طالب جديد">' + ic('plus') + '</button>' }
  );
}

/* ---------------- student detail ---------------- */
function viewStudent(id){
  const s = byId('students', id);
  if(!s) return shell('students', '<div class="empty">الطالب مش موجود</div>');
  const totals = studentTotals(id, S.month);
  const arr = studentArrears(id);

  const subRows = totals.rows.map(r => {
    const sub = enrollSubject(r.enr) || {};
    const grp = enrollGroup(r.enr);
    const tea = byId('teachers', enrollTeacherId(r.enr));
    const modeTxt = r.enr.mode === 'session' ? 'بالحصة' : 'شهري';
    const detail = r.enr.mode === 'session'
      ? (r.sessionsCount + ' حصة × ' + shortMoney(r.price))
      : ('اشتراك ' + shortMoney(r.price));
    return '<div class="card tight" style="margin-bottom:10px">' +
      '<div class="card-h"><h3>' + esc(sub.name || 'مادة') + '</h3><div class="grow"></div>' +
        '<span class="pill ' + (r.enr.mode === 'session' ? 'gold' : 'info') + '">' + modeTxt + '</span></div>' +
      '<div class="small muted" style="margin-bottom:8px">' +
        (grp ? esc(grp.name) + ' · ' : '') + esc(tea ? tea.name : 'من غير مدرس') + ' · ' + detail + '</div>' +
      '<div class="kv"><span class="k">مستحق الشهر</span><b>' + money(r.dueMonth) + '</b></div>' +
      '<div class="kv"><span class="k">مدفوع الشهر</span><b style="color:#1E8E5A">' + money(r.paidMonth) + '</b></div>' +
      '<div class="kv"><span class="k">باقي الشهر</span><b style="color:' + (r.remainingMonth > 0.5 ? '#C0392B' : '#1E8E5A') + '">' + money(r.remainingMonth) + '</b></div>' +
      '<div class="btn-row" style="margin-top:8px">' +
        '<button class="btn btn-sm btn-gold" data-act="pay-enr" data-id="' + r.enr.id + '">' + ic('wallet') + ' دفع</button>' +
        (r.enr.mode === 'session' ? '<button class="btn btn-sm btn-ghost" data-act="add-session" data-id="' + r.enr.id + '">' + ic('plus') + ' حصة</button>' : '') +
        '<button class="btn btn-sm btn-ghost" data-act="edit-enr" data-id="' + r.enr.id + '">' + ic('edit') + ' تعديل</button>' +
      '</div>' +
    '</div>';
  }).join('');

  const att = attendanceStats(id);
  const rmax = ratingMax();

  const attSessions = (function(){
    const all = [];
    totals.rows.forEach(r => {
      sessionsOf(r.enr.id).forEach(x => all.push({ x: x, sub: subjectName(r.enr.subject_id) }));
    });
    all.sort((a,b) => String(b.x.session_date).localeCompare(String(a.x.session_date)));
    if(!all.length) return '';
    return '<div class="tw"><table><thead><tr><th>التاريخ</th><th>المادة</th><th>الحضور</th><th>الواجب</th><th class="num">التقييم</th></tr></thead><tbody>' +
      all.slice(0, 12).map(o => '<tr><td>' + esc(o.x.session_date) + '</td><td>' + esc(o.sub) + '</td>' +
        '<td>' + ({present:'حاضر',absent:'غايب',late:'متأخر'}[o.x.status] || 'حاضر') + '</td>' +
        '<td>' + ({done:'تم',partial:'جزء',none:'لأ',none_assigned:'—'}[o.x.homework] || '—') + '</td>' +
        '<td class="num">' + (o.x.rating == null ? '—' : num(o.x.rating)) + '</td></tr>').join('') +
      '</tbody></table></div>';
  })();

  const attCard = '<div class="card"><div class="card-h"><h3>الالتزام والحضور</h3><div class="grow"></div>' +
      '<span class="pill ' + (att.commitment == null ? 'info' : (att.commitment >= 80 ? 'ok' : (att.commitment >= 60 ? 'warn' : 'bad'))) + '">' +
      (att.commitment == null ? 'مفيش حصص' : att.commitment + '% التزام') + '</span></div>' +
    '<div class="stats" style="margin-bottom:8px">' +
      '<div class="stat"><div class="lbl">حصص</div><div class="val">' + att.total + '</div><div class="sub">' + att.present + ' حاضر · ' + att.absent + ' غايب</div></div>' +
      '<div class="stat"><div class="lbl">متوسط التقييم</div><div class="val">' + (att.avgRating == null ? '—' : att.avgRating) + '</div><div class="sub">من ' + rmax + '</div></div>' +
      '<div class="stat"><div class="lbl">واجب متأخر</div><div class="val">' + att.hwMissed + '</div><div class="sub">جزئي ' + att.hwPartial + '</div></div>' +
      '<div class="stat"><div class="lbl">تأخير</div><div class="val">' + att.late + '</div><div class="sub">مرة</div></div>' +
    '</div>' + (attSessions || '<div class="empty">لسه مفيش حصص مسجلة</div>') + '</div>';

  const exams = examResultsOf(id);
  const examsCard = '<div class="card"><div class="card-h"><h3>درجات الامتحانات</h3><div class="grow"></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="sync-exams">' + ic('down') + ' مزامنة</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="add-exam" data-id="' + id + '">' + ic('plus') + '</button></div>' +
    (exams.length ? '<div class="tw"><table><thead><tr><th>الامتحان</th><th class="num">الدرجة</th><th>التاريخ</th><th>المصدر</th></tr></thead><tbody>' +
      exams.map(x => '<tr><td>' + esc(x.exam_title || 'امتحان') + '</td><td class="num">' + (x.score == null ? '—' : num(x.score)) + ' / ' + (x.total == null ? '—' : num(x.total)) + '</td><td>' + esc((x.taken_at || '').slice(0,10)) + '</td><td>' + (x.source === 'platform' ? 'المنصة' : 'يدوي') + '</td></tr>').join('') +
      '</tbody></table></div>' : '<div class="empty">مفيش درجات — اضغط مزامنة تجيب درجات المنصة</div>') + '</div>';

  const pays = (S.data.payments || []).filter(p => String(p.student_id) === String(id))
    .sort((a,b) => String(b.paid_on).localeCompare(String(a.paid_on)) || (b.id - a.id));
  const payRows = pays.slice(0, 30).map(p => {
    const enr = byId('enrollments', p.enrollment_id);
    return '<tr><td>' + esc(p.paid_on) + '</td>' +
      '<td>' + esc(enr ? subjectName(enr.subject_id) : '—') + '</td>' +
      '<td class="num">' + money(p.amount) + '</td>' +
      '<td>' + esc(payMethodLabel(p.method)) + '</td>' +
      '<td class="small muted">' + esc(p.covers_month ? monthLabel(p.covers_month) : '') + (p.note ? ' · ' + esc(p.note) : '') + '</td>' +
      '<td><button class="btn btn-sm btn-ghost" data-act="del-payment" data-id="' + p.id + '">' + ic('trash') + '</button></td></tr>';
  }).join('');

  return shell('students', '' +
    '<div class="page-head"><button class="icon-btn" style="background:#EEF3FA;color:#0B1F3A;border-color:#DDE6F2" data-act="back">' + ic('back') + '</button>' +
      '<div class="grow"><h2>' + esc(s.name) + '</h2><div class="sub">' + esc(gradeName(s.grade_id)) + ' · ' + esc(s.code) + ' · من ' + esc(s.join_date || '') + '</div></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="edit-student" data-id="' + s.id + '">' + ic('edit') + '</button></div>' +

    '<div class="stats">' +
      '<div class="stat"><div class="lbl">مستحق ' + monthLabel(S.month) + '</div><div class="val">' + shortMoney(totals.dueMonth) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat ok"><div class="lbl">مدفوع</div><div class="val">' + shortMoney(totals.paidMonth) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat ' + (totals.remainingMonth > 0.5 ? 'bad' : '') + '"><div class="lbl">باقي الشهر</div><div class="val">' + shortMoney(totals.remainingMonth) + '</div><div class="sub">ج.م</div></div>' +
      '<div class="stat ' + (arr > 0.5 ? 'bad' : 'gold') + '"><div class="lbl">إجمالي المتأخرات</div><div class="val">' + shortMoney(arr) + '</div><div class="sub">قبل ' + monthLabel(addMonths(S.month, 0)) + '</div></div>' +
    '</div>' +

    '<div class="card tight"><div class="kv"><span class="k">ولي الأمر</span><b>' + esc(s.guardian_name || '—') + '</b></div>' +
      '<div class="kv"><span class="k">تليفون ولي الأمر</span><b>' + (s.guardian_phone ? '<a href="tel:' + esc(s.guardian_phone) + '" style="color:#0B1F3A">' + esc(s.guardian_phone) + '</a>' : '—') + '</b></div>' +
      '<div class="kv"><span class="k">عدد المواد</span><b>' + totals.rows.length + ' (' + totals.monthlyCount + ' شهري · ' + totals.sessionCount + ' بالحصة)</b></div>' +
      (s.notes ? '<div class="kv"><span class="k">ملاحظات</span><b>' + esc(s.notes) + '</b></div>' : '') +
    '</div>' +

    '<div class="card-h" style="margin:14px 4px 8px"><h3>المواد والاشتراكات</h3><div class="grow"></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="add-enr" data-id="' + s.id + '">' + ic('plus') + ' مادة</button></div>' +
    (subRows || '<div class="card"><div class="empty">مفيش مواد — ضيف مادة للطالب</div></div>') +

    attCard +
    examsCard +
    '<div class="card-h" style="margin:14px 4px 8px"><h3>سجل المدفوعات</h3></div>' +
    '<div class="card">' + (payRows
      ? '<div class="tw"><table><thead><tr><th>التاريخ</th><th>المادة</th><th class="num">المبلغ</th><th>الطريقة</th><th>ملاحظة</th><th></th></tr></thead><tbody>' + payRows + '</tbody></table></div>'
      : '<div class="empty">مفيش مدفوعات مسجلة</div>') + '</div>' +

    '<div class="btn-row" style="margin-top:6px">' +
      '<button class="btn btn-gold" data-act="pay-student" data-id="' + s.id + '">' + ic('wallet') + ' تسجيل دفعة</button>' +
      '<button class="btn btn-navy" data-act="parent-report" data-id="' + s.id + '">' + ic('print') + ' تقرير ولي الأمر</button>' +
      '<button class="btn btn-ghost" data-act="wa-share" data-id="' + s.id + '">' + ic('check') + ' إرسال واتساب</button>' +
      '<button class="btn btn-danger" data-act="del-student" data-id="' + s.id + '">' + ic('trash') + ' حذف</button>' +
    '</div>'
  );
}

function payMethodLabel(m){
  return ({cash:'كاش', vodafone:'فودافون كاش', instapay:'انستاباي', other:'تحويل/تاني'})[m] || m || '—';
}
