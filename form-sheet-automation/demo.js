/* 示範頁面的互動。資料整理、去重和信件內容直接使用 apps-script/Core.gs 裡的同一組函式。 */
(function () {
  'use strict';
  var C = window;
  var TODAY = '2026/12/31';

  // 一開始就在表裡的虛構預約
  var SEED = [
    { '編號': 'SG-0001', '收到時間': '2026/12/22 19:40', '學生姓名': '陳品妤', '家長稱呼': '陳爸爸', '聯絡電話': '0922333444', 'Email': 'pinyu.chen@example.com', '年級': '國一', '科目': '英文', '試聽日期': '2027/01/02', '備註': '想先了解程度分班', '狀態': '已排課', '提醒已寄': '' },
    { '編號': 'SG-0002', '收到時間': '2026/12/24 21:05', '學生姓名': '黃柏叡', '家長稱呼': '黃媽媽', '聯絡電話': '0933555666', 'Email': 'borui.huang@example.com', '年級': '國三', '科目': '數學', '試聽日期': '2027/01/05', '備註': '', '狀態': '已聯絡', '提醒已寄': '' },
    { '編號': 'SG-0003', '收到時間': '2026/12/26 18:12', '學生姓名': '吳采蓁', '家長稱呼': '吳媽媽', '聯絡電話': '0955777888', 'Email': '', '年級': '國二', '科目': '理化', '試聽日期': '2027/01/08', '備註': '再次送出（2026/12/26 18:30）', '狀態': '新進', '提醒已寄': '' },
    { '編號': 'SG-0004', '收到時間': '2026/12/28 20:26', '學生姓名': '張宇翔', '家長稱呼': '張爸爸', '聯絡電話': '0968111222', 'Email': 'yuxiang.chang@example.com', '年級': '小六', '科目': '英文', '試聽日期': '2026/12/30', '備註': '', '狀態': '已完成', '提醒已寄': '2026/12/28' },
    { '編號': 'SG-0005', '收到時間': '2026/12/30 12:48', '學生姓名': '蔡欣妤', '家長稱呼': '蔡媽媽', '聯絡電話': '0977333222', 'Email': 'xinyu.tsai@example.com', '年級': '國一', '科目': '國文', '試聽日期': '2027/01/09', '備註': '週末下午', '狀態': '取消', '提醒已寄': '' }
  ];

  var rows = [];
  var duplicates = [];
  var lastMail = { owner: null, customer: null };
  var mailTab = 'owner';
  var filter = '全部';
  var counter = 0;

  var $ = function (id) { return document.getElementById(id); };
  var form = $('booking');

  function esc(s) { return C.escapeHtml(s); }

  function nowText() {
    // 示範用的收到時間：固定從 2026/12/31 14:05 開始，每送出一次加 3 分鐘
    var mins = 14 * 60 + 5 + counter * 3;
    counter++;
    return TODAY + ' ' + String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  }

  function resetData() {
    rows = SEED.map(function (r) { return Object.assign({}, r); });
    duplicates = [{ '收到時間': '2026/12/26 18:30', '學生姓名': '吳采蓁', '原編號': 'SG-0003' }];
    lastMail = { owner: null, customer: null };
    counter = 0;
    renderSheet(null);
    renderMail();
    renderAdmin();
    $('form-status').textContent = '';
  }

  function statusClass(s) {
    return { '新進': 'st-new', '已聯絡': 'st-contact', '已排課': 'st-booked', '已完成': 'st-done', '取消': 'st-cancel' }[s] || '';
  }

  function renderSheet(highlightId) {
    var tb = $('sheet').tBodies[0];
    tb.innerHTML = rows.map(function (r, i) {
      var cls = r['編號'] === highlightId ? ' class="hl"' : '';
      return '<tr' + cls + '><th class="rownum" scope="row">' + (i + 2) + '</th>' +
        '<td>' + esc(r['編號']) + '</td><td class="num">' + esc(r['收到時間']) + '</td><td>' + esc(r['學生姓名']) + '</td>' +
        '<td class="num">' + esc(r['聯絡電話']) + '</td><td>' + esc(r['Email']) + '</td><td>' + esc(r['年級']) + '</td><td>' + esc(r['科目']) + '</td>' +
        '<td class="num">' + esc(r['試聽日期']) + '</td><td class="note">' + esc(r['備註']) + '</td>' +
        '<td><span class="st ' + statusClass(r['狀態']) + '">' + esc(r['狀態']) + '</span></td><td class="num">' + esc(r['提醒已寄']) + '</td></tr>';
    }).join('');
    $('sheet-count').textContent = rows.length + ' 筆';
    $('dup-line').textContent = duplicates.length
      ? '重複送出紀錄：' + duplicates.length + ' 筆，最近一筆是 ' + duplicates[duplicates.length - 1]['學生姓名'] + '（' + duplicates[duplicates.length - 1]['收到時間'] + '），已併入 ' + duplicates[duplicates.length - 1]['原編號'] + '。'
      : '重複送出紀錄：目前沒有。';
    // 只在表格內部左右捲回最左邊，不動整個頁面
    tb.parentNode.parentNode.scrollLeft = 0;
  }

  function renderMail() {
    var m = lastMail[mailTab];
    var empty = $('mail-empty');
    if (!m) {
      $('mail-content').hidden = true;
      empty.hidden = false;
      empty.textContent = lastMail.owner && mailTab === 'customer'
        ? '這一筆沒有寄確認信給家長，因為沒有填 Email 或 Email 格式有誤。'
        : '送出預約後，這裡會顯示實際寄出的信件內容。';
      return;
    }
    empty.hidden = true;
    $('mail-content').hidden = false;
    $('mail-to').textContent = m.to;
    $('mail-subject').textContent = m.subject;
    var frame = $('mail-frame');
    frame.srcdoc = '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><style>body{margin:0}</style></head><body>' + m.htmlBody + '</body></html>';
    frame.onload = function () {
      try {
        var h = frame.contentDocument.body.scrollHeight;
        if (h > 0) frame.style.height = (h + 4) + 'px';
      } catch (e) { /* 讀不到高度時維持預設高度 */ }
    };
  }

  function renderAdmin() {
    var list = rows.filter(function (r) { return filter === '全部' || r['狀態'] === filter; });
    $('admin-count').textContent = '顯示 ' + list.length + ' 筆，共 ' + rows.length + ' 筆';
    var ul = $('admin-list');
    if (!list.length) {
      ul.innerHTML = '<li class="admin-empty">這個狀態目前沒有預約。選「全部」可以看到所有預約。</li>';
      return;
    }
    ul.innerHTML = list.map(function (r) {
      var done = r['狀態'] === '已完成';
      var actions = done ? '' :
        '<div class="admin-actions">' +
        (r['狀態'] === '新進' ? '<button type="button" class="btn small" data-act="已聯絡" data-id="' + esc(r['編號']) + '">標記已聯絡</button>' : '') +
        '<button type="button" class="btn small" data-act="已完成" data-id="' + esc(r['編號']) + '">標記完成</button></div>';
      return '<li class="admin-item">' +
        '<div class="admin-main"><span class="admin-id">' + esc(r['編號']) + '</span><span class="admin-name">' + esc(r['學生姓名']) + '</span>' +
        '<span class="st ' + statusClass(r['狀態']) + '">' + esc(r['狀態']) + '</span></div>' +
        '<dl class="admin-meta">' +
        '<div><dt>科目</dt><dd>' + esc(r['年級']) + ' ' + esc(r['科目']) + '</dd></div>' +
        '<div><dt>試聽日期</dt><dd class="num">' + esc(r['試聽日期'] || '未填') + '</dd></div>' +
        '<div><dt>電話</dt><dd class="num">' + esc(C.formatPhone(r['聯絡電話'])) + '</dd></div>' +
        '<div><dt>收到</dt><dd class="num">' + esc(r['收到時間']) + '</dd></div>' +
        '</dl>' + actions + '</li>';
    }).join('');
  }

  function setError(id, msg) {
    var input = $('f-' + id), err = $('e-' + id);
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      err.textContent = msg;
      err.hidden = false;
      input.setAttribute('aria-describedby', 'e-' + id);
    } else {
      input.removeAttribute('aria-invalid');
      err.hidden = true;
    }
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = function (id) { return $('f-' + id).value; };
    var ok = true;
    setError('student', ''); setError('phone', ''); setError('email', '');
    if (!C.cleanName(v('student'))) { setError('student', '請填學生姓名'); ok = false; }
    var phone = C.normalizePhone(v('phone'));
    if (!v('phone').trim()) { setError('phone', '請填聯絡電話'); ok = false; }
    else if (!C.isValidMobile(phone)) { setError('phone', '請填 09 開頭的 10 碼手機號碼'); ok = false; }
    var email = C.normalizeEmail(v('email'));
    if (email && !C.isValidEmail(email)) { setError('email', 'Email 格式不對，例如 name@example.com'); ok = false; }
    if (!ok) {
      var first = form.querySelector('[aria-invalid="true"]');
      if (first) first.focus();
      $('form-status').textContent = '有欄位需要修正。';
      return;
    }

    var received = nowText();
    var res = C.cleanSubmission({
      '學生姓名': v('student'), '家長稱呼': v('parent'), '聯絡電話': v('phone'), 'Email': v('email'),
      '年級': v('grade'), '想試聽的科目': v('subject'), '希望試聽日期': v('date'), '備註': v('note')
    }, received);
    var rec = res.record;
    var di = C.findDuplicate(rows, rec);
    var highlight;

    if (di !== -1) {
      var original = rows[di];
      original['備註'] = (original['備註'] ? original['備註'] + '；' : '') + '再次送出（' + received + '）';
      duplicates.push({ '收到時間': received, '學生姓名': rec['學生姓名'], '原編號': original['編號'] });
      var dm = C.buildDuplicateMail(rec, original);
      lastMail.owner = { to: '班主任（示範信箱）', subject: dm.subject, htmlBody: dm.htmlBody };
      lastMail.customer = null;
      highlight = original['編號'];
      $('form-status').textContent = '這筆和 ' + original['編號'] + ' 重複，沒有新增一列，已在原資料的備註記下再次送出，並通知班主任。';
    } else {
      rec['編號'] = C.nextId(rows);
      rows.push(rec);
      var om = C.buildOwnerMail(rec, res.problems, '');
      lastMail.owner = { to: '班主任（示範信箱）', subject: om.subject, htmlBody: om.htmlBody };
      if (C.isValidEmail(rec['Email'])) {
        var cm = C.buildCustomerMail(rec);
        lastMail.customer = { to: rec['Email'], subject: cm.subject, htmlBody: cm.htmlBody };
      } else {
        lastMail.customer = null;
      }
      highlight = rec['編號'];
      $('form-status').textContent = '已新增 ' + rec['編號'] + '，電話整理成 ' + rec['聯絡電話'] +
        (rec['試聽日期'] ? '，試聽日期整理成 ' + rec['試聽日期'] : '') + '。' +
        (lastMail.customer ? '已寄通知信給班主任、確認信給家長。' : '已寄通知信給班主任，家長沒有留 Email，所以沒有寄確認信。');
    }
    renderSheet(highlight);
    renderMail();
    renderAdmin();
  });

  $('reset').addEventListener('click', function () {
    resetData();
    form.reset();
    ['student', 'phone', 'email'].forEach(function (id) { setError(id, ''); });
    $('form-status').textContent = '已回到一開始的資料。';
  });

  var tabs = [$('tab-owner'), $('tab-customer')];
  function selectTab(which) {
    mailTab = which;
    tabs.forEach(function (t) {
      var on = t.id === 'tab-' + which;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    $('mail-view').setAttribute('aria-labelledby', 'tab-' + which);
    renderMail();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(t.id === 'tab-owner' ? 'owner' : 'customer'); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var next = tabs[1 - i];
        next.focus();
        selectTab(next.id === 'tab-owner' ? 'owner' : 'customer');
      }
    });
  });

  document.querySelector('.filters').addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    filter = b.dataset.filter;
    document.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
    renderAdmin();
  });

  $('admin-list').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    var id = b.dataset.id;
    rows.forEach(function (r) { if (r['編號'] === id) r['狀態'] = b.dataset.act; });
    renderAdmin();
    renderSheet(id);
    var again = $('admin-list').querySelector('button[data-id="' + id + '"]');
    if (again) again.focus();
  });

  resetData();
})();
