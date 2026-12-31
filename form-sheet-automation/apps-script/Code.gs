/**
 * 拾光文理補習班｜試聽預約整理（示範作品｜虛構品牌）
 * 製作：ZØN
 *
 * Code.gs 負責和 Google 服務溝通：讀寫試算表、寄信、選單與觸發條件。
 * 資料整理與信件內容都交給 Core.gs 的純函式處理。
 */

var CONFIG = {
  rawSheet: '表單回覆 1',     // Google 表單寫入回覆的工作表名稱
  cleanSheet: '預約整理',
  dupSheet: '重複送出紀錄',
  reportSheet: '週報',
  logSheet: '處理紀錄',
  ownerEmailProp: 'OWNER_EMAIL', // 負責人收信地址，存在指令碼屬性，不寫在程式碼裡
  remindDaysAhead: 2,            // 試聽日期在今天起 2 天內就提醒
  timeZone: 'Asia/Taipei'
};

var DUP_HEADERS = ['收到時間', '學生姓名', '聯絡電話', '科目', '原編號'];
var LOG_HEADERS = ['時間', '動作', '結果'];

/* ---------- 選單 ---------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('預約整理')
    .addItem('第一次設定（建立工作表與觸發條件）', 'setup')
    .addItem('設定負責人 Email', 'menuSetOwnerEmail')
    .addSeparator()
    .addItem('重新整理全部回覆', 'rebuildCleanSheet')
    .addItem('產生本週週報', 'weeklyReport')
    .addItem('檢查即將到來的試聽', 'sendDueDateReminders')
    .addSeparator()
    .addItem('移除所有觸發條件', 'removeTriggers')
    .addToUi();
}

function menuSetOwnerEmail() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('負責人 Email', '新預約通知、週報和提醒會寄到這個地址。', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var v = normalizeEmail(res.getResponseText());
  if (!isValidEmail(v)) { ui.alert('Email 格式不對，沒有儲存。'); return; }
  PropertiesService.getScriptProperties().setProperty(CONFIG.ownerEmailProp, v);
  ui.alert('已儲存。');
}

function ownerEmail_() {
  var v = PropertiesService.getScriptProperties().getProperty(CONFIG.ownerEmailProp);
  return v || Session.getEffectiveUser().getEmail();
}

/* ---------- 設定與觸發條件 ---------- */

function setup() {
  var ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(CONFIG.timeZone);
  ensureSheet_(CONFIG.cleanSheet, CLEAN_HEADERS);
  ensureSheet_(CONFIG.dupSheet, DUP_HEADERS);
  ensureSheet_(CONFIG.logSheet, LOG_HEADERS);
  installTriggers_();
  SpreadsheetApp.getUi().alert('設定完成。已建立「' + CONFIG.cleanSheet + '」、「' + CONFIG.dupSheet + '」、「' + CONFIG.logSheet + '」，並安裝表單送出、每日提醒與每週週報的觸發條件。');
}

function hasTrigger_(fn) {
  return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === fn; });
}

// 觸發條件只安裝一次，重複執行不會裝兩份
function installTriggers_() {
  var ss = SpreadsheetApp.getActive();
  if (!hasTrigger_('onFormSubmitClean')) {
    ScriptApp.newTrigger('onFormSubmitClean').forSpreadsheet(ss).onFormSubmit().create();
  }
  if (!hasTrigger_('sendDueDateReminders')) {
    ScriptApp.newTrigger('sendDueDateReminders').timeBased().everyDays(1).atHour(9).inTimezone(CONFIG.timeZone).create();
  }
  if (!hasTrigger_('weeklyReport')) {
    ScriptApp.newTrigger('weeklyReport').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).inTimezone(CONFIG.timeZone).create();
  }
}

function removeTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

/* ---------- 工作表工具 ---------- */

function ensureSheet_(name, headers) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#efe9dc');
    sh.setFrozenRows(1);
    var phoneCol = headers.indexOf('聯絡電話') + 1;
    if (phoneCol > 0) sh.getRange(2, phoneCol, sh.getMaxRows() - 1, 1).setNumberFormat('@'); // 電話欄設成純文字，保留開頭的 0
  }
  return sh;
}

// 不用 instanceof：從其他地方傳進來的 Date 也能正確判斷
function isDate_(v) {
  return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

function tz_() {
  return SpreadsheetApp.getActive().getSpreadsheetTimeZone() || CONFIG.timeZone;
}

// 儲存格的值轉成文字；日期用試算表時區格式化，避免時區差一天
function cellText_(v, withTime) {
  if (isDate_(v)) return Utilities.formatDate(v, tz_(), withTime ? 'yyyy/MM/dd HH:mm' : 'yyyy/MM/dd');
  return v == null ? '' : String(v);
}

function readTable_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var headers = values[0].map(function (h) { return String(h).trim(); });
  return values.slice(1).map(function (row, i) {
    var o = { _row: i + 2 };
    headers.forEach(function (h, c) {
      o[h] = cellText_(row[c], h === '收到時間' || h === '時間戳記');
    });
    return o;
  });
}

function recordToRow_(rec) {
  return CLEAN_HEADERS.map(function (h) {
    var v = rec[h] == null ? '' : rec[h];
    return v;
  });
}

function log_(action, result) {
  var sh = ensureSheet_(CONFIG.logSheet, LOG_HEADERS);
  sh.appendRow([Utilities.formatDate(new Date(), tz_(), 'yyyy/MM/dd HH:mm:ss'), action, result]);
}

/* ---------- 表單送出 ---------- */

/**
 * 安裝型觸發條件：表單送出時執行。
 * 1. 讀出這一列回覆並整理
 * 2. 重複的不新增，只在原資料備註補記錄
 * 3. 寄通知給負責人，寄確認信給家長
 */
function onFormSubmitClean(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000); // 同時送出兩筆時排隊處理，避免編號重複
  try {
    var input = readSubmission_(e);
    handleSubmission_(input);
  } catch (err) {
    log_('表單送出', '錯誤：' + err.message);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

// 從觸發事件取出 { 題目: 值 }，日期題保留 Date 物件
function readSubmission_(e) {
  var input = {};
  if (e && e.namedValues) {
    Object.keys(e.namedValues).forEach(function (k) { input[String(k).trim()] = e.namedValues[k][0]; });
  }
  if (e && e.range) {
    var sh = e.range.getSheet();
    var row = e.range.getRow();
    var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var values = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
    headers.forEach(function (h, i) { input[String(h).trim()] = values[i]; });
  }
  return input;
}

function handleSubmission_(input) {
  var received = isDate_(input['時間戳記'])
    ? Utilities.formatDate(input['時間戳記'], tz_(), 'yyyy/MM/dd HH:mm')
    : cleanText(input['時間戳記']);
  if (isDate_(input['希望試聽日期'])) {
    input['希望試聽日期'] = Utilities.formatDate(input['希望試聽日期'], tz_(), 'yyyy/MM/dd');
  }
  var cleaned = cleanSubmission(input, received);
  var rec = cleaned.record;
  var clean = ensureSheet_(CONFIG.cleanSheet, CLEAN_HEADERS);
  var existing = readTable_(CONFIG.cleanSheet);
  var dupIndex = findDuplicate(existing, rec);
  var to = ownerEmail_();

  if (dupIndex !== -1) {
    var original = existing[dupIndex];
    var noteCol = CLEAN_HEADERS.indexOf('備註') + 1;
    var note = original['備註'] ? original['備註'] + '；' : '';
    clean.getRange(original._row, noteCol).setValue(note + '再次送出（' + received + '）');
    ensureSheet_(CONFIG.dupSheet, DUP_HEADERS).appendRow([received, rec['學生姓名'], rec['聯絡電話'], rec['科目'], original['編號']]);
    var dm = buildDuplicateMail(rec, original);
    MailApp.sendEmail({ to: to, subject: dm.subject, htmlBody: dm.htmlBody, name: BRAND });
    log_('表單送出', '重複，對應 ' + original['編號']);
    return { duplicate: true, id: original['編號'] };
  }

  rec['編號'] = nextId(existing);
  clean.appendRow(recordToRow_(rec));
  var om = buildOwnerMail(rec, cleaned.problems, SpreadsheetApp.getActive().getUrl());
  MailApp.sendEmail({ to: to, subject: om.subject, htmlBody: om.htmlBody, name: BRAND });

  var customerSent = false;
  if (isValidEmail(rec['Email']) && MailApp.getRemainingDailyQuota() > 0) {
    var cm = buildCustomerMail(rec);
    MailApp.sendEmail({ to: rec['Email'], subject: cm.subject, htmlBody: cm.htmlBody, name: BRAND, replyTo: to });
    customerSent = true;
  }
  log_('表單送出', rec['編號'] + ' 已新增' + (customerSent ? '，已寄確認信' : '，未寄確認信') +
    (cleaned.problems.length ? '，請留意：' + cleaned.problems.join('、') : ''));
  return { duplicate: false, id: rec['編號'] };
}

/**
 * 把原始回覆整張重新整理一次（例如第一次安裝時，表單已經有舊回覆）。
 * 只重建「預約整理」，不寄任何信。
 */
function rebuildCleanSheet() {
  var raw = readTable_(CONFIG.rawSheet);
  var clean = ensureSheet_(CONFIG.cleanSheet, CLEAN_HEADERS);
  if (clean.getLastRow() > 1) clean.getRange(2, 1, clean.getLastRow() - 1, clean.getLastColumn()).clearContent();
  var kept = [];
  var dups = 0;
  raw.forEach(function (r) {
    var res = cleanSubmission(r, r['時間戳記']);
    var rec = res.record;
    var di = findDuplicate(kept, rec);
    if (di !== -1) {
      dups++;
      kept[di]['備註'] = (kept[di]['備註'] ? kept[di]['備註'] + '；' : '') + '再次送出（' + rec['收到時間'] + '）';
      return;
    }
    rec['編號'] = nextId(kept);
    if (r['狀態'] && STATUS_LIST.indexOf(r['狀態']) !== -1) rec['狀態'] = r['狀態'];
    kept.push(rec);
  });
  if (kept.length) clean.getRange(2, 1, kept.length, CLEAN_HEADERS.length).setValues(kept.map(recordToRow_));
  clean.autoResizeColumns(1, CLEAN_HEADERS.length);
  log_('重新整理', '原始 ' + raw.length + ' 筆，整理後 ' + kept.length + ' 筆，重複 ' + dups + ' 筆');
}

/* ---------- 週報 ---------- */

function weeklyReport() {
  var today = Utilities.formatDate(new Date(), tz_(), 'yyyy/MM/dd');
  // 週一早上自動執行時，統計到前一天（上週一到週日）；其他日子從選單手動執行時，統計最近 7 天到今天
  var monday = Utilities.formatDate(new Date(), tz_(), 'u') === '1';
  var weekEnd = monday ? addDays(today, -1) : today;
  var rows = readTable_(CONFIG.cleanSheet);
  var from = addDays(weekEnd, -6);
  var dups = readTable_(CONFIG.dupSheet).filter(function (d) {
    var t = String(d['收到時間']).slice(0, 10);
    return t >= from && t <= weekEnd;
  }).length;
  var sum = weeklySummary(rows, weekEnd, dups);
  var data = weeklyReportRows(sum);
  var width = 4;
  data = data.map(function (r) { while (r.length < width) r.push(''); return r; });
  var sh = ensureSheet_(CONFIG.reportSheet, ['項目', '內容', '', '']);
  sh.clear();
  sh.getRange(1, 1, data.length, width).setValues(data);
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
  sh.autoResizeColumns(1, width);
  var mail = buildWeeklyMail(sum);
  MailApp.sendEmail({ to: ownerEmail_(), subject: mail.subject, htmlBody: mail.htmlBody, name: BRAND });
  log_('週報', sum.from + ' 至 ' + sum.to + '，新增 ' + sum.total + ' 筆');
}

/* ---------- 到期提醒 ---------- */

function sendDueDateReminders() {
  var today = Utilities.formatDate(new Date(), tz_(), 'yyyy/MM/dd');
  var rows = readTable_(CONFIG.cleanSheet);
  var due = dueReminders(rows, today, CONFIG.remindDaysAhead);
  if (!due.length) { log_('到期提醒', '沒有需要提醒的預約'); return; }
  var mail = buildReminderMail(due, today);
  MailApp.sendEmail({ to: ownerEmail_(), subject: mail.subject, htmlBody: mail.htmlBody, name: BRAND });
  var sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.cleanSheet);
  var col = CLEAN_HEADERS.indexOf('提醒已寄') + 1;
  due.forEach(function (r) { sh.getRange(r._row, col).setValue(today); });
  log_('到期提醒', '已提醒 ' + due.length + ' 筆');
}
