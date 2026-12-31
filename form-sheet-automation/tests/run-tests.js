/**
 * 本機測試：node tests/run-tests.js
 * 只用 Node.js 內建的 assert，不需要安裝任何套件。
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const core = require('../apps-script/Core.gs');
const { createEnv } = require('./apps-script-mocks.js');

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log('  通過  ' + name); }
  catch (e) { failures.push(name); console.log('  失敗  ' + name + '\n        ' + e.message); }
}

function loadProject(env) {
  const ctx = vm.createContext(Object.assign({ console }, env.globals));
  for (const f of ['Core.gs', 'Code.gs']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'apps-script', f), 'utf8'), ctx, { filename: f });
  }
  return ctx;
}

const RAW_HEADERS = ['時間戳記', '學生姓名', '家長稱呼', '聯絡電話', 'Email', '年級', '想試聽的科目', '希望試聽日期', '備註'];

function submit(ctx, env, values) {
  const raw = env.sheets['表單回覆 1'];
  raw.appendRow(values);
  const row = raw.getLastRow();
  ctx.onFormSubmitClean({ range: raw.getRange(row, 1, 1, values.length) });
}

console.log('純函式');

test('全形英數轉半形', () => {
  assert.strictEqual(core.toHalfWidth('０９１２－３４５'), '0912-345');
  assert.strictEqual(core.cleanText('　王　小明  '), '王 小明');
});

test('電話整理成 09xxxxxxxx', () => {
  assert.strictEqual(core.normalizePhone('0912-345-678'), '0912345678');
  assert.strictEqual(core.normalizePhone('０９１２ ３４５ ６７８'), '0912345678');
  assert.strictEqual(core.normalizePhone('+886 912 345 678'), '0912345678');
  assert.strictEqual(core.normalizePhone('886912345678'), '0912345678');
  assert.strictEqual(core.formatPhone('0912345678'), '0912-345-678');
});

test('Email 轉小寫並檢查格式', () => {
  assert.strictEqual(core.normalizeEmail(' Parent.Lin@Example.COM '), 'parent.lin@example.com');
  assert.ok(core.isValidEmail('parent.lin@example.com'));
  assert.ok(!core.isValidEmail('parent.lin@'));
});

test('日期寫法都能轉成 yyyy/MM/dd', () => {
  const ref = new Date(2026, 11, 20);
  assert.strictEqual(core.parseDateText('2026/1/5', ref), '2026/01/05');
  assert.strictEqual(core.parseDateText('2026-01-05', ref), '2026/01/05');
  assert.strictEqual(core.parseDateText('1月5日', ref), '2027/01/05');
  assert.strictEqual(core.parseDateText('12/28', ref), '2026/12/28');
  assert.strictEqual(core.parseDateText('2026/2/30', ref), '');
  assert.strictEqual(core.parseDateText('下週三', ref), '');
  assert.strictEqual(core.daysBetween('2026/12/30', '2027/01/02'), 3);
  assert.strictEqual(core.addDays('2026/12/31', 1), '2027/01/01');
});

test('整理一筆表單回覆並列出要留意的地方', () => {
  const { record, problems } = core.cleanSubmission({
    '學生姓名': ' 林 予安 ', '家長稱呼': '林媽媽', '聯絡電話': '0912-345-678', 'Email': 'YuAn@Example.com',
    '年級': '國二', '想試聽的科目': '數學', '希望試聽日期': '1/6', '備註': '  想加強 幾何 '
  }, '2026/12/28 20:15');
  assert.strictEqual(record['學生姓名'], '林予安');
  assert.strictEqual(record['聯絡電話'], '0912345678');
  assert.strictEqual(record['Email'], 'yuan@example.com');
  assert.strictEqual(record['試聽日期'], '2027/01/06');
  assert.strictEqual(record['備註'], '想加強 幾何');
  assert.strictEqual(record['狀態'], '新進');
  assert.deepStrictEqual(problems, []);

  const bad = core.cleanSubmission({ '學生姓名': '陳品妤', '聯絡電話': '02-2345', 'Email': 'abc', '希望試聽日期': '再說' }, '2026/12/28 21:00');
  assert.deepStrictEqual(bad.problems, ['電話不是手機格式', 'Email 格式有誤', '試聽日期看不懂：再說']);
});

test('重複判斷：同學生、同電話、同科目且未結案', () => {
  const existing = [
    { '編號': 'SG-0001', '學生姓名': '林予安', '聯絡電話': '0912345678', '科目': '數學', '狀態': '已聯絡' },
    { '編號': 'SG-0002', '學生姓名': '陳品妤', '聯絡電話': '0922333444', '科目': '英文', '狀態': '已完成' }
  ];
  assert.strictEqual(core.findDuplicate(existing, { '學生姓名': '林予安', '聯絡電話': '0912345678', '科目': '數學' }), 0);
  assert.strictEqual(core.findDuplicate(existing, { '學生姓名': '林予安', '聯絡電話': '0912345678', '科目': '英文' }), -1);
  assert.strictEqual(core.findDuplicate(existing, { '學生姓名': '陳品妤', '聯絡電話': '0922333444', '科目': '英文' }), -1);
  assert.strictEqual(core.nextId(existing), 'SG-0003');
  assert.strictEqual(core.nextId([]), 'SG-0001');
});

test('信件內容會跳脫 HTML', () => {
  const rec = { '編號': 'SG-0001', '收到時間': '2026/12/28 20:15', '學生姓名': '<b>林</b>', '聯絡電話': '0912345678', '科目': '數學' };
  const m = core.buildOwnerMail(rec, ['電話不是手機格式'], 'https://example.com/?a=1&b=2');
  assert.ok(m.htmlBody.includes('&lt;b&gt;林&lt;/b&gt;'));
  assert.ok(!m.htmlBody.includes('<b>林'));
  assert.ok(m.htmlBody.includes('a=1&amp;b=2'));
  assert.ok(m.subject.includes('SG-0001'));
  const c = core.buildCustomerMail(rec);
  assert.ok(c.subject.includes('試聽預約'));
});

const SAMPLE = [
  { '編號': 'SG-0001', '收到時間': '2026/12/21 10:00', '學生姓名': '林予安', '聯絡電話': '0912345678', '科目': '數學', '年級': '國二', '試聽日期': '2026/12/30', '狀態': '已排課', '提醒已寄': '' },
  { '編號': 'SG-0002', '收到時間': '2026/12/23 11:00', '學生姓名': '陳品妤', '聯絡電話': '0922333444', '科目': '英文', '年級': '國一', '試聽日期': '2026/12/29', '狀態': '取消', '提醒已寄': '' },
  { '編號': 'SG-0003', '收到時間': '2026/12/26 12:00', '學生姓名': '黃柏叡', '聯絡電話': '0933555666', '科目': '數學', '年級': '國三', '試聽日期': '2027/01/03', '狀態': '已聯絡', '提醒已寄': '' },
  { '編號': 'SG-0004', '收到時間': '2026/12/27 13:00', '學生姓名': '吳采蓁', '聯絡電話': '0944777888', '科目': '理化', '年級': '國二', '試聽日期': '2026/12/31', '狀態': '新進', '提醒已寄': '2026/12/28' },
  { '編號': 'SG-0005', '收到時間': '2026/12/12 13:00', '學生姓名': '張宇翔', '聯絡電話': '0955111222', '科目': '英文', '年級': '小六', '試聽日期': '', '狀態': '已完成', '提醒已寄': '' }
];

test('週報只統計該週，並列出未來 7 天試聽', () => {
  const s = core.weeklySummary(SAMPLE, '2026/12/27', 1);
  assert.strictEqual(s.from, '2026/12/21');
  assert.strictEqual(s.total, 4);
  assert.deepStrictEqual(s.bySubject, { '數學': 2, '英文': 1, '理化': 1 });
  assert.strictEqual(s.duplicates, 1);
  assert.deepStrictEqual(s.upcoming.map(r => r['編號']), ['SG-0001', 'SG-0004', 'SG-0003']);
  const rows = core.weeklyReportRows(s);
  assert.deepStrictEqual(rows[1], ['本週新增預約', 4]);
  assert.ok(core.buildWeeklyMail(s).subject.includes('2026/12/21'));
});

test('到期提醒：只挑期限內、未結束、還沒提醒過的', () => {
  const due = core.dueReminders(SAMPLE, '2026/12/29', 2);
  assert.deepStrictEqual(due.map(r => r['編號']), ['SG-0001']);
  const m = core.buildReminderMail(due, '2026/12/29');
  assert.ok(m.htmlBody.includes('明天'));
  assert.strictEqual(m.subject, '【試聽提醒】1 筆試聽即將到來');
});

console.log('搭配模擬的 Google 服務');

test('第一次設定會建立工作表並安裝三個觸發條件，重跑不會重複安裝', () => {
  const env = createEnv();
  const ctx = loadProject(env);
  ctx.setup();
  ctx.setup();
  assert.ok(env.sheets['預約整理']);
  assert.ok(env.sheets['重複送出紀錄']);
  assert.deepStrictEqual(env.triggers.map(t => t.fn).sort(), ['onFormSubmitClean', 'sendDueDateReminders', 'weeklyReport']);
});

test('表單送出：寫入整理後的一列，寄通知給負責人和確認信給家長', () => {
  const env = createEnv();
  env.addSheet('表單回覆 1', [RAW_HEADERS]);
  env.props.OWNER_EMAIL = 'owner@example.com';
  const ctx = loadProject(env);
  ctx.setup();
  submit(ctx, env, [new Date('2026-12-28T12:15:00Z'), ' 林 予安', '林媽媽', '０９１２－３４５－６７８', 'YuAn@Example.com', '國二', '數學', new Date('2027-01-05T16:00:00Z'), '想加強幾何']);
  const rows = env.rows('預約整理');
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0]['編號'], 'SG-0001');
  assert.strictEqual(rows[0]['收到時間'], '2026/12/28 20:15');
  assert.strictEqual(rows[0]['學生姓名'], '林予安');
  assert.strictEqual(rows[0]['聯絡電話'], '0912345678');
  assert.strictEqual(rows[0]['試聽日期'], '2027/01/06');
  assert.strictEqual(env.sent.length, 2);
  assert.strictEqual(env.sent[0].to, 'owner@example.com');
  assert.ok(env.sent[0].subject.startsWith('【新試聽預約】'));
  assert.strictEqual(env.sent[1].to, 'yuan@example.com');
  assert.strictEqual(env.sent[1].replyTo, 'owner@example.com');
});

test('重複送出：不新增一列，原備註補記錄，只通知負責人', () => {
  const env = createEnv();
  env.addSheet('表單回覆 1', [RAW_HEADERS]);
  const ctx = loadProject(env);
  ctx.setup();
  submit(ctx, env, [new Date('2026-12-28T12:15:00Z'), '林予安', '林媽媽', '0912345678', 'yuan@example.com', '國二', '數學', '2027/01/06', '']);
  submit(ctx, env, [new Date('2026-12-28T12:40:00Z'), '林予安', '林媽媽', '0912-345-678', 'yuan@example.com', '國二', '數學', '2027/01/06', '']);
  const rows = env.rows('預約整理');
  assert.strictEqual(rows.length, 1);
  assert.ok(String(rows[0]['備註']).includes('再次送出（2026/12/28 20:40）'));
  assert.strictEqual(env.rows('重複送出紀錄').length, 1);
  assert.strictEqual(env.sent.length, 3);
  assert.ok(env.sent[2].subject.startsWith('【重複送出】'));
});

test('家長沒填 Email 時只寄負責人通知', () => {
  const env = createEnv();
  env.addSheet('表單回覆 1', [RAW_HEADERS]);
  const ctx = loadProject(env);
  ctx.setup();
  submit(ctx, env, [new Date('2026-12-28T12:15:00Z'), '陳品妤', '陳爸爸', '0922333444', '', '國一', '英文', '', '']);
  assert.strictEqual(env.sent.length, 1);
  assert.ok(env.sent[0].htmlBody.includes('沒有填 Email'));
});

test('重新整理全部回覆：整理舊資料、去掉重複、不寄信', () => {
  const env = createEnv();
  env.addSheet('表單回覆 1', [
    RAW_HEADERS,
    [new Date('2026-12-21T02:00:00Z'), '林予安 ', '林媽媽', '0912 345 678', 'yuan@example.com', '國二', '數學', '12/30', ''],
    [new Date('2026-12-21T03:00:00Z'), '林予安', '林媽媽', '0912345678', 'yuan@example.com', '國二', '數學', '12/30', ''],
    [new Date('2026-12-23T03:00:00Z'), '陳品妤', '陳爸爸', '+886 922 333 444', 'PINYU@example.com', '國一', '英文', '2026-12-29', '晚上']
  ]);
  const ctx = loadProject(env);
  ctx.setup();
  ctx.rebuildCleanSheet();
  const rows = env.rows('預約整理');
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[0]['聯絡電話'], '0912345678');
  assert.strictEqual(rows[0]['試聽日期'], '2026/12/30');
  assert.ok(String(rows[0]['備註']).includes('再次送出'));
  assert.strictEqual(rows[1]['Email'], 'pinyu@example.com');
  assert.strictEqual(env.sent.length, 0);
});

test('週報：寫入週報工作表並寄給負責人', () => {
  const env = createEnv();
  env.addSheet('表單回覆 1', [RAW_HEADERS]);
  const ctx = loadProject(env);
  ctx.setup();
  submit(ctx, env, [new Date(), '林予安', '林媽媽', '0912345678', 'yuan@example.com', '國二', '數學', '', '']);
  env.sent.length = 0;
  ctx.weeklyReport();
  assert.strictEqual(env.sent.length, 1);
  assert.ok(env.sent[0].subject.startsWith('【週報】'));
  const report = env.sheets['週報'].data;
  assert.deepStrictEqual(report[1].slice(0, 2), ['本週新增預約', 1]);
});

test('到期提醒：寄出後在「提醒已寄」寫上日期，隔天不會再寄', () => {
  const env = createEnv();
  const ctx = loadProject(env);
  ctx.setup();
  const today = env.globals.Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd');
  const soon = core.addDays(today, 1);
  const far = core.addDays(today, 10);
  const sh = env.sheets['預約整理'];
  sh.appendRow(['SG-0001', today + ' 10:00', '林予安', '林媽媽', '0912345678', '', '國二', '數學', soon, '', '已排課', '']);
  sh.appendRow(['SG-0002', today + ' 10:00', '陳品妤', '陳爸爸', '0922333444', '', '國一', '英文', far, '', '新進', '']);
  ctx.sendDueDateReminders();
  assert.strictEqual(env.sent.length, 1);
  assert.ok(env.sent[0].htmlBody.includes('林予安'));
  assert.ok(!env.sent[0].htmlBody.includes('陳品妤'));
  assert.strictEqual(env.rows('預約整理')[0]['提醒已寄'], today);
  ctx.sendDueDateReminders();
  assert.strictEqual(env.sent.length, 1);
});

console.log('\n' + passed + ' 項通過，' + failures.length + ' 項失敗');
process.exit(failures.length ? 1 : 0);
