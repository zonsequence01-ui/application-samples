/**
 * 拾光文理補習班｜試聽預約整理（示範作品｜虛構品牌）
 * 製作：ZØN
 *
 * Core.gs 只放不碰 Google 服務的純函式：整理欄位、判斷重複、產生信件內容、週報統計、到期判斷。
 * 這些函式不呼叫 SpreadsheetApp、MailApp，所以可以直接在 Node.js 裡測試（見 tests/run-tests.js）。
 */

var BRAND = '拾光文理補習班';

// 整理後工作表的欄位順序
var CLEAN_HEADERS = ['編號', '收到時間', '學生姓名', '家長稱呼', '聯絡電話', 'Email', '年級', '科目', '試聽日期', '備註', '狀態', '提醒已寄'];

// 表單題目對應到整理後的欄位（表單題目文字改了，只要改這裡）
var FIELD_MAP = {
  '學生姓名': '學生姓名',
  '家長稱呼': '家長稱呼',
  '聯絡電話': '聯絡電話',
  'Email': 'Email',
  '年級': '年級',
  '想試聽的科目': '科目',
  '希望試聽日期': '試聽日期',
  '備註': '備註'
};

var STATUS_LIST = ['新進', '已聯絡', '已排課', '已完成', '取消'];

/* ---------- 文字整理 ---------- */

// 全形英數與符號轉半形，全形空白轉半形空白
function toHalfWidth(s) {
  return String(s == null ? '' : s)
    .replace(/[\uFF01-\uFF5E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
    .replace(/\u3000/g, ' ');
}

// 去掉前後空白，連續空白併成一個
function cleanText(s) {
  return toHalfWidth(s).replace(/\s+/g, ' ').trim();
}

// 姓名：去掉空白，英文轉小寫以外不動
function cleanName(s) {
  return cleanText(s).replace(/\s+/g, '');
}

/**
 * 電話整理成 09xxxxxxxx。
 * 接受 0912-345-678、0912 345 678、(02)…以外的手機寫法，以及 +886 912 345 678。
 * 市話保留原樣（只留數字與 -）。無法辨識時回傳整理過的原文。
 */
function normalizePhone(s) {
  var raw = cleanText(s);
  var digits = raw.replace(/[^0-9+]/g, '');
  if (/^\+886/.test(digits)) digits = '0' + digits.slice(4);
  else if (/^8869/.test(digits)) digits = '0' + digits.slice(3);
  digits = digits.replace(/\+/g, '');
  if (/^09\d{8}$/.test(digits)) return digits;
  return raw.replace(/[^0-9\-#]/g, '');
}

// 顯示用：0912345678 → 0912-345-678
function formatPhone(p) {
  var d = String(p || '');
  if (/^09\d{8}$/.test(d)) return d.slice(0, 4) + '-' + d.slice(4, 7) + '-' + d.slice(7);
  return d;
}

function normalizeEmail(s) {
  return cleanText(s).toLowerCase().replace(/\s/g, '');
}

function isValidEmail(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || ''));
}

function isValidMobile(p) {
  return /^09\d{8}$/.test(String(p || ''));
}

/* ---------- 日期 ---------- */

function pad2(n) { return (n < 10 ? '0' : '') + n; }

// Date → yyyy/MM/dd（以傳入的 Date 本地欄位為準；Apps Script 端請先用 Utilities 轉好字串）
function formatDate(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '';
  return d.getFullYear() + '/' + pad2(d.getMonth() + 1) + '/' + pad2(d.getDate());
}

function formatDateTime(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return '';
  return formatDate(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/**
 * 把各種寫法的日期轉成 yyyy/MM/dd。
 * 支援 2026/1/5、2026-01-05、2026.1.5、1/5、1月5日、Date 物件。
 * 只有月日時，用 refYear 補年份；若補完比 refDate 早超過 180 天，視為明年。
 * 無法解析時回傳空字串。
 */
function parseDateText(value, refDate) {
  if (Object.prototype.toString.call(value) === '[object Date]') return formatDate(value);
  var s = cleanText(value).replace(/[年月]/g, '/').replace(/日/g, '').replace(/[\-\.]/g, '/');
  if (!s) return '';
  var m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  var y, mo, d;
  var ref = refDate instanceof Date ? refDate : new Date();
  if (m) {
    y = +m[1]; mo = +m[2]; d = +m[3];
  } else {
    m = s.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (!m) return '';
    mo = +m[1]; d = +m[2];
    y = ref.getFullYear();
    var guess = new Date(y, mo - 1, d);
    if ((ref - guess) / 86400000 > 180) y += 1;
  }
  var check = new Date(y, mo - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) return '';
  return y + '/' + pad2(mo) + '/' + pad2(d);
}

// yyyy/MM/dd → 當地 0 點的 Date
function dateFromText(s) {
  var m = String(s || '').match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

// 兩個 yyyy/MM/dd 相差幾天（b - a）
function daysBetween(a, b) {
  var da = dateFromText(a), db = dateFromText(b);
  if (!da || !db) return null;
  return Math.round((db - da) / 86400000);
}

function addDays(dateText, n) {
  var d = dateFromText(dateText);
  if (!d) return '';
  d.setDate(d.getDate() + n);
  return formatDate(d);
}

/* ---------- 表單資料整理 ---------- */

/**
 * 把表單回覆整理成一筆資料。
 * input：{ 題目: 值 }，時間戳記放在 input['時間戳記']。
 * 回傳 { record, problems }，problems 列出需要人工看的地方（電話格式、Email 格式、日期看不懂）。
 */
function cleanSubmission(input, receivedText) {
  var rec = {};
  Object.keys(FIELD_MAP).forEach(function (q) {
    rec[FIELD_MAP[q]] = input[q];
  });
  var problems = [];
  var out = {
    '收到時間': receivedText || (Object.prototype.toString.call(input['時間戳記']) === '[object Date]' ? formatDateTime(input['時間戳記']) : cleanText(input['時間戳記'])),
    '學生姓名': cleanName(rec['學生姓名']),
    '家長稱呼': cleanText(rec['家長稱呼']),
    '聯絡電話': normalizePhone(rec['聯絡電話']),
    'Email': normalizeEmail(rec['Email']),
    '年級': cleanText(rec['年級']),
    '科目': cleanText(rec['想試聽的科目'] != null ? rec['想試聽的科目'] : rec['科目']),
    '試聽日期': '',
    '備註': cleanText(rec['備註']),
    '狀態': '新進',
    '提醒已寄': ''
  };
  var ref = dateFromText(String(out['收到時間']).slice(0, 10)) || new Date();
  out['試聽日期'] = parseDateText(rec['試聽日期'], ref);
  if (!out['學生姓名']) problems.push('沒有填學生姓名');
  if (!isValidMobile(out['聯絡電話'])) problems.push('電話不是手機格式');
  if (out['Email'] && !isValidEmail(out['Email'])) problems.push('Email 格式有誤');
  if (!out['Email']) problems.push('沒有填 Email，無法寄確認信');
  if (cleanText(rec['試聽日期']) && !out['試聽日期']) problems.push('試聽日期看不懂：' + cleanText(rec['試聽日期']));
  return { record: out, problems: problems };
}

/* ---------- 重複判斷 ---------- */

/**
 * 重複的定義：同一位學生、同一支電話、同一個科目，而且原本那筆還沒結案（不是 已完成 或 取消）。
 * 家長重複送出表單時很常見，這時不新增一列，只在原本那筆的備註補上「再次送出」。
 */
function findDuplicate(existing, rec) {
  for (var i = 0; i < existing.length; i++) {
    var e = existing[i];
    if (e['狀態'] === '已完成' || e['狀態'] === '取消') continue;
    if (cleanName(e['學生姓名']) === rec['學生姓名'] &&
        normalizePhone(e['聯絡電話']) === rec['聯絡電話'] &&
        cleanText(e['科目']) === rec['科目']) {
      return i;
    }
  }
  return -1;
}

// 編號：SG-0001 起算，接在目前最大號後面
function nextId(existing) {
  var max = 0;
  existing.forEach(function (e) {
    var m = String(e['編號'] || '').match(/^SG-(\d+)$/);
    if (m && +m[1] > max) max = +m[1];
  });
  return 'SG-' + ('0000' + (max + 1)).slice(-4);
}

/* ---------- 信件內容 ---------- */

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

var MAIL_ROWS = ['學生姓名', '家長稱呼', '聯絡電話', 'Email', '年級', '科目', '試聽日期', '備註'];

function mailTable(rec) {
  var rows = MAIL_ROWS.map(function (k) {
    var v = rec[k];
    if (k === '聯絡電話') v = formatPhone(v);
    if (!v) v = '（未填）';
    return '<tr><th style="text-align:left;padding:8px 12px;background:#f3efe6;color:#4a4338;font-weight:normal;width:96px;border-bottom:1px solid #e4ddcf">' +
      escapeHtml(k) + '</th><td style="padding:8px 12px;color:#1f1c17;border-bottom:1px solid #e4ddcf">' + escapeHtml(v) + '</td></tr>';
  }).join('');
  return '<table role="presentation" style="border-collapse:collapse;width:100%;font-size:15px;line-height:1.6">' + rows + '</table>';
}

function mailShell(title, intro, body, footer) {
  return '<div style="font-family:\'Noto Sans TC\',\'PingFang TC\',\'Microsoft JhengHei\',sans-serif;background:#f6f3ec;padding:24px">' +
    '<div style="max-width:560px;margin:0 auto;background:#fffdf8;border:1px solid #e4ddcf">' +
    '<div style="padding:18px 24px;border-bottom:3px solid #2f5d50"><div style="font-size:13px;color:#5d564a">' + escapeHtml(BRAND) + '</div>' +
    '<div style="font-size:20px;color:#1f1c17;margin-top:4px">' + escapeHtml(title) + '</div></div>' +
    '<div style="padding:20px 24px;color:#1f1c17;font-size:15px;line-height:1.8">' + intro + body + '</div>' +
    '<div style="padding:12px 24px;border-top:1px solid #e4ddcf;font-size:12px;color:#6b6356">' + footer + '</div>' +
    '</div></div>';
}

var DEMO_FOOTER = '示範作品｜虛構品牌　製作：ZØN';

// 給負責人的新預約通知
function buildOwnerMail(rec, problems, sheetUrl) {
  var subject = '【新試聽預約】' + rec['學生姓名'] + '｜' + rec['科目'] + '（' + rec['編號'] + '）';
  var warn = problems && problems.length
    ? '<p style="margin:0 0 14px;padding:10px 12px;background:#fbeee6;color:#7a3416">請留意：' + problems.map(escapeHtml).join('、') + '</p>'
    : '';
  var link = sheetUrl ? '<p style="margin:16px 0 0"><a href="' + escapeHtml(sheetUrl) + '" style="color:#2f5d50">打開預約整理表</a></p>' : '';
  var html = mailShell('新的試聽預約 ' + rec['編號'],
    '<p style="margin:0 0 14px">收到時間：' + escapeHtml(rec['收到時間']) + '</p>' + warn,
    mailTable(rec) + link, DEMO_FOOTER);
  return { subject: subject, htmlBody: html };
}

// 重複送出時給負責人的通知
function buildDuplicateMail(rec, original) {
  var subject = '【重複送出】' + rec['學生姓名'] + '｜' + rec['科目'] + '（原編號 ' + original['編號'] + '）';
  var html = mailShell('同一筆預約又送出了一次',
    '<p style="margin:0 0 14px">這筆和 ' + escapeHtml(original['編號']) + ' 是同一位學生、同一支電話、同一個科目，所以沒有另外新增一列，只在原本那筆的備註補上記錄。</p>',
    mailTable(rec), DEMO_FOOTER);
  return { subject: subject, htmlBody: html };
}

// 給家長的確認信
function buildCustomerMail(rec) {
  var subject = BRAND + '｜已收到 ' + rec['學生姓名'] + ' 的試聽預約';
  var when = rec['試聽日期'] ? '希望試聽日期：' + escapeHtml(rec['試聽日期']) + '。' : '';
  var html = mailShell('已收到您的試聽預約',
    '<p style="margin:0 0 14px">' + escapeHtml(rec['家長稱呼'] || '您好') + ' 您好，我們已收到預約，老師會在一個工作天內用電話 ' +
    escapeHtml(formatPhone(rec['聯絡電話'])) + ' 和您確認時間。' + when + '</p>',
    mailTable(rec),
    '這封信由系統自動寄出，直接回覆即可聯絡我們。<br>' + DEMO_FOOTER);
  return { subject: subject, htmlBody: html };
}

/* ---------- 週報 ---------- */

/**
 * 統計某一週的預約。weekEnd 是 yyyy/MM/dd，統計往前 7 天（含 weekEnd 當天）。
 * 回傳 { from, to, total, bySubject, byStatus, byGrade, duplicates, upcoming }
 */
function weeklySummary(rows, weekEnd, duplicateCount) {
  var from = addDays(weekEnd, -6);
  var inWeek = rows.filter(function (r) {
    var d = String(r['收到時間'] || '').slice(0, 10);
    return d >= from && d <= weekEnd;
  });
  function count(key) {
    var out = {};
    inWeek.forEach(function (r) { var k = r[key] || '（未填）'; out[k] = (out[k] || 0) + 1; });
    return out;
  }
  var to7 = addDays(weekEnd, 7);
  var upcoming = rows.filter(function (r) {
    var d = r['試聽日期'];
    return d && d > weekEnd && d <= to7 && r['狀態'] !== '取消' && r['狀態'] !== '已完成';
  }).sort(function (a, b) { return a['試聽日期'] < b['試聽日期'] ? -1 : 1; });
  return {
    from: from, to: weekEnd, total: inWeek.length,
    bySubject: count('科目'), byStatus: count('狀態'), byGrade: count('年級'),
    duplicates: duplicateCount || 0, upcoming: upcoming
  };
}

// 週報寫進工作表時的二維陣列
function weeklyReportRows(sum) {
  var out = [['週報期間', sum.from + ' 至 ' + sum.to], ['本週新增預約', sum.total], ['本週重複送出（未新增）', sum.duplicates], []];
  function block(title, obj) {
    out.push([title, '筆數']);
    Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; }).forEach(function (k) { out.push([k, obj[k]]); });
    out.push([]);
  }
  block('科目', sum.bySubject);
  block('處理狀態', sum.byStatus);
  block('年級', sum.byGrade);
  out.push(['未來 7 天試聽', '學生', '科目', '狀態']);
  sum.upcoming.forEach(function (r) { out.push([r['試聽日期'], r['學生姓名'], r['科目'], r['狀態']]); });
  if (!sum.upcoming.length) out.push(['（沒有排定的試聽）']);
  return out;
}

function buildWeeklyMail(sum) {
  function list(obj) {
    var keys = Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; });
    if (!keys.length) return '<li>本週沒有新預約</li>';
    return keys.map(function (k) { return '<li>' + escapeHtml(k) + '：' + obj[k] + ' 筆</li>'; }).join('');
  }
  var up = sum.upcoming.length
    ? '<ul style="margin:6px 0 0;padding-left:20px">' + sum.upcoming.map(function (r) {
        return '<li>' + escapeHtml(r['試聽日期']) + '　' + escapeHtml(r['學生姓名']) + '　' + escapeHtml(r['科目']) + '</li>';
      }).join('') + '</ul>'
    : '<p style="margin:6px 0 0">沒有排定的試聽</p>';
  var body = '<p style="margin:0">本週新增 <strong>' + sum.total + '</strong> 筆，另有 ' + sum.duplicates + ' 筆重複送出沒有新增。</p>' +
    '<p style="margin:14px 0 0">依科目</p><ul style="margin:6px 0 0;padding-left:20px">' + list(sum.bySubject) + '</ul>' +
    '<p style="margin:14px 0 0">依處理狀態</p><ul style="margin:6px 0 0;padding-left:20px">' + list(sum.byStatus) + '</ul>' +
    '<p style="margin:14px 0 0">未來 7 天試聽</p>' + up;
  return {
    subject: '【週報】' + BRAND + ' 試聽預約 ' + sum.from + ' 至 ' + sum.to,
    htmlBody: mailShell('每週預約週報', '<p style="margin:0 0 14px">' + escapeHtml(sum.from) + ' 至 ' + escapeHtml(sum.to) + '</p>', body, DEMO_FOOTER)
  };
}

/* ---------- 到期提醒 ---------- */

/**
 * 找出試聽日期在今天到 daysAhead 天內、還沒結束、而且還沒寄過提醒的資料。
 * 已完成、取消的不提醒。
 */
function dueReminders(rows, today, daysAhead) {
  var limit = addDays(today, daysAhead);
  return rows.filter(function (r) {
    var d = r['試聽日期'];
    if (!d || d < today || d > limit) return false;
    if (r['狀態'] === '已完成' || r['狀態'] === '取消') return false;
    return !r['提醒已寄'];
  });
}

function buildReminderMail(list, today) {
  var items = list.map(function (r) {
    var n = daysBetween(today, r['試聽日期']);
    var when = n === 0 ? '今天' : n === 1 ? '明天' : n + ' 天後';
    return '<tr><td style="padding:8px 12px;border-bottom:1px solid #e4ddcf">' + escapeHtml(r['試聽日期']) + '（' + when + '）</td>' +
      '<td style="padding:8px 12px;border-bottom:1px solid #e4ddcf">' + escapeHtml(r['學生姓名']) + '</td>' +
      '<td style="padding:8px 12px;border-bottom:1px solid #e4ddcf">' + escapeHtml(r['科目']) + '</td>' +
      '<td style="padding:8px 12px;border-bottom:1px solid #e4ddcf">' + escapeHtml(formatPhone(r['聯絡電話'])) + '</td>' +
      '<td style="padding:8px 12px;border-bottom:1px solid #e4ddcf">' + escapeHtml(r['狀態']) + '</td></tr>';
  }).join('');
  var body = '<table role="presentation" style="border-collapse:collapse;width:100%;font-size:15px">' + items + '</table>';
  return {
    subject: '【試聽提醒】' + list.length + ' 筆試聽即將到來',
    htmlBody: mailShell('即將到來的試聽', '<p style="margin:0 0 14px">以下預約的試聽日期快到了，請確認是否已和家長聯絡。</p>', body, DEMO_FOOTER)
  };
}

// Node.js 測試用；在 Apps Script 裡沒有 module，這段會跳過
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BRAND: BRAND, CLEAN_HEADERS: CLEAN_HEADERS, STATUS_LIST: STATUS_LIST,
    toHalfWidth: toHalfWidth, cleanText: cleanText, cleanName: cleanName,
    normalizePhone: normalizePhone, formatPhone: formatPhone, normalizeEmail: normalizeEmail,
    isValidEmail: isValidEmail, isValidMobile: isValidMobile,
    formatDate: formatDate, formatDateTime: formatDateTime, parseDateText: parseDateText,
    daysBetween: daysBetween, addDays: addDays,
    cleanSubmission: cleanSubmission, findDuplicate: findDuplicate, nextId: nextId,
    escapeHtml: escapeHtml, buildOwnerMail: buildOwnerMail, buildDuplicateMail: buildDuplicateMail,
    buildCustomerMail: buildCustomerMail, weeklySummary: weeklySummary, weeklyReportRows: weeklyReportRows,
    buildWeeklyMail: buildWeeklyMail, dueReminders: dueReminders, buildReminderMail: buildReminderMail
  };
}
