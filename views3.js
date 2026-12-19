/* ============ views part 3: reports + settings ============ */
'use strict';

const REPORTS = [
  { key: 'month', title: 'تقرير الشهر', desc: 'إيراد، مرتبات، مصروفات، صافي' },
  { key: 'arrears', title: 'المتأخرات بالاسم', desc: 'كل طالب عليه فلوس ومبلغه' },
  { key: 'groups', title: 'إيراد كل مجموعة', desc: 'مع نصيب المدرس والسنتر' },
  { key: 'subjects', title: 'إيراد كل مادة', desc: 'المحصّل لكل مادة في الشهر' },
  { key: 'students', title: 'كشف الطلبة', desc: 'شهري/بالحصة وحالة الدفع' },
  { key: 'teachers', title: 'كشف المدرسين', desc: 'إيراد ونصيب ومدفوع لكل مدرس' }
];

function viewReports(){
  return shell('reports', '' +
    '<div class="page-head"><div class="grow"><h2>التقارير</h2><div class="sub">' + monthLabel(S.month) + ' · تقدر تصدّر أي تقرير Excel أو PDF</div></div></div>' +
    '<div class="card"><div class="list">' + REPORTS.map(r =>
      '<div class="row" data-act="open-report" data-id="' + r.key + '">' +
        '<div class="av">' + ic('chart') + '</div>' +
        '<div class="t"><div class="n">' + r.title + '</div><div class="s">' + r.desc + '</div></div>' +
        '<div class="e muted">›</div></div>').join('') + '</div></div>' +
    '<div class="card"><div class="card-h"><h3>نسخة احتياطية</h3></div>' +
      '<div class="small muted" style="margin-bottom:10px">نزّل نسخة من كل البيانات على جهازك، وارجعها في أي وقت.</div>' +
      '<div class="btn-row"><button class="btn btn-ghost" data-act="backup">' + ic('down') + ' تنزيل نسخة</button>' +
      '<button class="btn btn-ghost" data-act="restore">' + ic('check') + ' استعادة</button></div></div>'
  );
}

function printHead(title){
  return '<div class="print-head"><h1>' + CFG.centerName + ' — ' + esc(title) + '</h1>' +
    '<p>' + esc(monthLabel(S.month)) + ' · اتصدّر ' + esc(todayISO()) + '</p></div>';
}

function reportBody(key, param){
  const st = monthStats(S.month);
  if(key === 'month'){
    return '<div class="card"><div class="kv"><span class="k">إيراد الشهر</span><b>' + money(st.income) + '</b></div>' +
      '<div class="kv"><span class="k">عدد الدفعات</span><b>' + st.paymentsCount + '</b></div>' +
      '<div class="kv"><span class="k">نصيب المدرسين</span><b>' + money(st.shareSum) + '</b></div>' +
      '<div class="kv"><span class="k">نصيب السنتر</span><b>' + money(st.centerShare) + '</b></div>' +
      '<div class="kv"><span class="k">مصروفات تشغيل</span><b>' + money(st.expOpSum) + '</b></div>' +
      '<div class="kv"><span class="k">مرتبات مدفوعة</span><b>' + money(st.salariesPaidSum) + '</b></div>' +
      '<div class="total-row"><span>صافي الشهر</span><span>' + money(st.net) + '</span></div></div>' +
      '<div class="card"><div class="card-h"><h3>المصروفات</h3></div>' +
        (st.expOpList.length ? st.expOpList.map(e => '<div class="kv"><span class="k">' + esc(expCatLabel(e.category)) + ' · ' + esc(e.spent_on) + '</span><b>' + money(e.amount) + '</b></div>').join('') : '<div class="empty">مفيش</div>') +
        '<div class="total-row"><span>إجمالي المصروفات</span><span>' + money(st.expOpSum) + '</span></div></div>' +
      '<div class="card"><div class="card-h"><h3>نصيب كل مدرس</h3></div>' +
        (st.teacherShares.length ? '<div class="tw"><table><thead><tr><th>المدرس</th><th class="num">إيراد</th><th class="num">نصيبه</th><th class="num">السنتر</th></tr></thead><tbody>' +
          st.teacherShares.map(t => '<tr><td>' + esc(t.teacher ? t.teacher.name : '—') + '</td><td class="num">' + money(t.revenue) + '</td><td class="num">' + money(t.share) + '</td><td class="num">' + money(t.center) + '</td></tr>').join('') +
          '</tbody><tfoot class="tfoot"><tr><td>الإجمالي</td><td class="num">' + money(st.income) + '</td><td class="num">' + money(st.shareSum) + '</td><td class="num">' + money(st.centerShare) + '</td></tr></tfoot></table></div>' : '<div class="empty">مفيش</div>') +
      '</div>';
  }
  if(key === 'arrears'){
    const list = (S.data.students || []).filter(s => s.active !== false)
      .map(s => ({ s: s, amount: studentArrears(s.id) }))
      .filter(x => x.amount > 0.5).sort((a,b) => b.amount - a.amount);
    const total = sum(list.map(x => x.amount));
    return '<div class="card"><div class="card-h"><h3>متأخرات ' + monthLabel(S.month) + '</h3><div class="grow"></div><span class="pill bad">' + money(total) + '</span></div>' +
      (list.length ? '<div class="tw"><table><thead><tr><th>#</th><th>الطالب</th><th>الصف</th><th>ولي الأمر</th><th class="num">المتأخر</th></tr></thead><tbody>' +
        list.map((x, i) => '<tr><td>' + (i+1) + '</td><td>' + esc(x.s.name) + '</td><td>' + esc(gradeName(x.s.grade_id)) + '</td><td>' + esc(x.s.guardian_phone || '') + '</td><td class="num">' + money(x.amount) + '</td></tr>').join('') +
        '</tbody><tfoot class="tfoot"><tr><td colspan="4">الإجمالي</td><td class="num">' + money(total) + '</td></tr></tfoot></table></div>' : '<div class="empty">مفيش متأخرات</div>') +
      '</div>';
  }
  if(key === 'groups'){
    const gs = groupStats(S.month);
    return '<div class="card"><div class="tw"><table><thead><tr><th>المجموعة</th><th>المادة</th><th>المدرس</th><th class="num">طلبة</th><th class="num">إيراد</th><th class="num">نصيب المدرس</th><th class="num">السنتر</th></tr></thead><tbody>' +
      gs.map(g => '<tr><td>' + esc(g.group.name) + '</td><td>' + esc(g.subject ? g.subject.name : '') + '</td><td>' + esc(g.teacher ? g.teacher.name : '—') + '</td><td class="num">' + g.students + '</td><td class="num">' + money(g.revenue) + '</td><td class="num">' + money(g.share) + '</td><td class="num">' + money(g.center) + '</td></tr>').join('') +
      '</tbody><tfoot class="tfoot"><tr><td colspan="4">الإجمالي</td><td class="num">' + money(sum(gs.map(g => g.revenue))) + '</td><td class="num">' + money(sum(gs.map(g => g.share))) + '</td><td class="num">' + money(sum(gs.map(g => g.center))) + '</td></tr></tfoot></table></div></div>';
  }
  if(key === 'subjects'){
    const ss = subjectStats(S.month);
    return '<div class="card"><div class="tw"><table><thead><tr><th>المادة</th><th>الصف</th><th class="num">طلبة</th><th class="num">إيراد الشهر</th></tr></thead><tbody>' +
      ss.map(s => '<tr><td>' + esc(s.subject.name) + '</td><td>' + esc(s.grade ? s.grade.name : '') + '</td><td class="num">' + s.students + '</td><td class="num">' + money(s.revenue) + '</td></tr>').join('') +
      '</tbody><tfoot class="tfoot"><tr><td colspan="3">الإجمالي</td><td class="num">' + money(sum(ss.map(s => s.revenue))) + '</td></tr></tfoot></table></div></div>' +
      '<div class="card tight"><div class="kv"><span class="k">طلبة شهري</span><b>' + st.monthlyStudents + '</b></div>' +
      '<div class="kv"><span class="k">طلبة بالحصة</span><b>' + st.sessionStudents + '</b></div></div>';
  }
  if(key === 'students'){
    const list = (S.data.students || []).filter(s => s.active !== false)
      .sort((a,b) => String(a.name).localeCompare(String(b.name), 'ar'));
    const rows = list.map((s, i) => {
      const t = studentTotals(s.id, S.month);
      return '<tr><td>' + (i+1) + '</td><td>' + esc(s.name) + '</td><td>' + esc(gradeName(s.grade_id)) + '</td>' +
        '<td class="num">' + shortMoney(t.dueMonth) + '</td><td class="num">' + shortMoney(t.paidMonth) + '</td>' +
        '<td class="num">' + shortMoney(t.remainingMonth) + '</td><td>' + (studentArrears(s.id) > 0.5 ? 'متأخر' : 'منتظم') + '</td></tr>';
    }).join('');
    return '<div class="card"><div class="tw"><table><thead><tr><th>#</th><th>الطالب</th><th>الصف</th><th class="num">مستحق</th><th class="num">مدفوع</th><th class="num">باقي</th><th>الحالة</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }
  if(key === 'teachers'){
    const ts = teacherStatement(S.month);
    return '<div class="card"><div class="tw"><table><thead><tr><th>المدرس</th><th class="num">إيراد</th><th class="num">النسبة</th><th class="num">نصيبه</th><th class="num">مدفوع</th><th class="num">الباقي</th></tr></thead><tbody>' +
      ts.map(t => '<tr><td>' + esc(t.teacher.name) + '</td><td class="num">' + money(t.revenue) + '</td><td class="num">' + t.pct + '٪</td><td class="num">' + money(t.share) + '</td><td class="num">' + money(t.paid) + '</td><td class="num">' + money(t.remaining) + '</td></tr>').join('') +
      '</tbody></table></div></div>';
  }
  return '<div class="empty">تقرير غير معروف</div>';
}

function viewReport(key){
  const meta = REPORTS.find(r => r.key === key) || { title: 'تقرير' };
  return shell('reports', '' +
    '<div class="page-head"><button class="icon-btn" style="background:#EEF3FA;color:#0B1F3A;border-color:#DDE6F2" data-act="back">' + ic('back') + '</button>' +
      '<div class="grow"><h2>' + meta.title + '</h2><div class="sub">' + monthLabel(S.month) + '</div></div></div>' +
    '<div class="btn-row no-print" style="margin-bottom:12px">' +
      '<button class="btn btn-ghost btn-sm" data-act="print">' + ic('print') + ' طباعة / بي دي إف</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="export" data-id="' + key + '">' + ic('down') + ' Excel</button>' +
    '</div>' +
    printHead(meta.title) +
    '<div id="report-body">' + reportBody(key) + '</div>'
  );
}

function viewSettings(){
  const settings = (S.data.settings && S.data.settings[0]) || {};
  const grades = (S.data.grades || []).slice().sort((a,b) => a.sort - b.sort);
  const subjectsHtml = grades.map(g => {
    const subs = (S.data.subjects || []).filter(s => String(s.grade_id) === String(g.id));
    if(!subs.length) return '';
    return '<div style="margin-bottom:10px"><div class="small" style="font-weight:700;color:#33445C;margin-bottom:4px">' + esc(g.name) + '</div>' +
      subs.map(s => '<div class="row" data-act="edit-subject" data-id="' + s.id + '" style="padding:8px 4px">' +
        '<div class="t"><div class="n" style="font-size:13.5px">' + esc(s.name) + '</div>' +
        '<div class="s">شهري ' + shortMoney(s.monthly_price) + ' · حصة ' + shortMoney(s.session_price) + ' ج.م</div></div>' +
        '<div class="e muted">' + ic('edit') + '</div></div>').join('') + '</div>';
  }).join('');
  const teachers = (S.data.teachers || []).map(t =>
    '<div class="row" data-act="edit-teacher" data-id="' + t.id + '">' +
      '<div class="av gold">' + esc(initials(t.name)) + '</div>' +
      '<div class="t"><div class="n">' + esc(t.name) + '</div><div class="s">' + esc(t.phone || '') + ' · نصيبه ' + num(t.share_percent) + '٪</div></div>' +
      '<div class="e muted">' + ic('edit') + '</div></div>').join('');

  return shell('settings', '' +
    '<div class="page-head"><div class="grow"><h2>الإعدادات</h2><div class="sub">الأسعار، المدرسين، النسخ الاحتياطي</div></div></div>' +

    '<div class="card"><div class="card-h"><h3>بيانات السنتر</h3></div>' +
      '<form data-act="save-settings">' +
        '<div class="field"><label>اسم السنتر</label><input type="text" name="center_name" value="' + esc(settings.center_name || CFG.centerName) + '"></div>' +
        '<div class="grid2">' +
          '<div class="field"><label>يوم الاستحقاق</label><input type="number" name="due_day" min="1" max="28" value="' + (settings.due_day || 5) + '"></div>' +
          '<div class="field"><label>يوم التأخر</label><input type="number" name="late_day" min="1" max="28" value="' + (settings.late_day || 10) + '"></div>' +
        '</div>' +
        '<div class="field"><label>أقصى درجة تقييم للحصة</label><input type="number" name="rating_max" min="1" max="100" value="' + (settings.rating_max || 10) + '"></div>' +
        '<button class="btn btn-navy btn-sm" type="submit">حفظ</button>' +
      '</form></div>' +

    '<div class="card"><div class="card-h"><h3>المواد والأسعار</h3><div class="grow"></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="new-subject">' + ic('plus') + ' مادة</button></div>' +
      (subjectsHtml || '<div class="empty">ضيف مواد الأول</div>') + '</div>' +

    '<div class="card"><div class="card-h"><h3>المدرسون</h3><div class="grow"></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="new-teacher">' + ic('plus') + ' مدرس</button></div>' +
      (teachers || '<div class="empty">ضيف مدرسين</div>') + '</div>' +

    '<div class="card"><div class="card-h"><h3>درجات المنصة</h3></div>' +
      '<div class="small muted" style="margin-bottom:10px">درجات الامتحانات الإلكترونية بتتجاب من منصة السنتر وبتظهر في ملف كل طالب. المزامنة بتشتغل في الخلفية من غير ما حد يدخل بيانات تاني.</div>' +
      '<button class="btn btn-navy btn-sm" data-act="sync-exams">' + ic('down') + ' مزامنة درجات المنصة</button></div>' +
    '<div class="card"><div class="card-h"><h3>النسخ الاحتياطي</h3></div>' +
      '<div class="small muted" style="margin-bottom:10px">نسخة كاملة من كل البيانات (طلبة، مدفوعات، مصروفات...).</div>' +
      '<div class="btn-row"><button class="btn btn-ghost btn-sm" data-act="backup">' + ic('down') + ' تنزيل نسخة</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="restore">' + ic('check') + ' استعادة</button></div></div>' +

    '<div class="card"><div class="card-h"><h3>كلمة السر</h3></div>' +
      '<form data-act="change-password">' +
        '<div class="field"><label>كلمة سر جديدة</label><input type="password" name="pw1" minlength="8" required></div>' +
        '<div class="field"><label>تأكيد كلمة السر</label><input type="password" name="pw2" minlength="8" required></div>' +
        '<button class="btn btn-navy btn-sm" type="submit">تغيير</button>' +
      '</form></div>' +

    '<div class="card"><div class="kv"><span class="k">آخر مزامنة</span><b>' + (S.lastSync ? new Date(S.lastSync).toLocaleString('ar-EG') : '—') + '</b></div>' +
      '<div class="kv"><span class="k">الإصدار</span><b>1.0</b></div>' +
      '<div class="btn-row" style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-act="logout">' + ic('out') + ' خروج</button></div></div>'
  );
}
