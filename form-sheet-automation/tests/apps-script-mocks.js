/**
 * 在 Node.js 裡模擬 Apps Script 服務，讓 Code.gs 可以不用連 Google 就跑起來測試。
 * 只模擬這份專案用到的方法。
 */
'use strict';

function createEnv(options) {
  options = options || {};
  var TZ = 'Asia/Taipei';
  var sent = [];
  var triggers = [];
  var props = {};
  var alerts = [];
  var quota = options.quota == null ? 100 : options.quota;

  function Sheet(name) {
    this.name = name;
    this.data = [];
    this.frozen = 0;
  }
  Sheet.prototype.getName = function () { return this.name; };
  Sheet.prototype.getLastRow = function () {
    for (var r = this.data.length; r > 0; r--) {
      if ((this.data[r - 1] || []).some(function (v) { return v !== '' && v != null; })) return r;
    }
    return 0;
  };
  Sheet.prototype.getLastColumn = function () {
    var m = 0;
    this.data.forEach(function (row) {
      for (var c = row.length; c > 0; c--) { if (row[c - 1] !== '' && row[c - 1] != null) { if (c > m) m = c; break; } }
    });
    return m;
  };
  Sheet.prototype.getRange = function (r, c, nr, nc) {
    nr = nr || 1; nc = nc || 1;
    var sh = this;
    var range = {
      getSheet: function () { return sh; },
      getRow: function () { return r; },
      getValues: function () {
        var out = [];
        for (var i = 0; i < nr; i++) {
          var row = [];
          for (var j = 0; j < nc; j++) {
            var v = (sh.data[r - 1 + i] || [])[c - 1 + j];
            row.push(v === undefined ? '' : v);
          }
          out.push(row);
        }
        return out;
      },
      setValues: function (vals) {
        vals.forEach(function (row, i) {
          sh.data[r - 1 + i] = sh.data[r - 1 + i] || [];
          row.forEach(function (v, j) { sh.data[r - 1 + i][c - 1 + j] = v; });
        });
        return range;
      },
      setValue: function (v) { return range.setValues([[v]]); },
      setFontWeight: function () { return range; },
      setBackground: function () { return range; },
      setNumberFormat: function () { return range; },
      clearContent: function () {
        for (var i = 0; i < nr; i++) for (var j = 0; j < nc; j++) if (sh.data[r - 1 + i]) sh.data[r - 1 + i][c - 1 + j] = '';
        return range;
      }
    };
    return range;
  };
  Sheet.prototype.appendRow = function (row) {
    // 模擬試算表：開頭的單引號代表「以文字儲存」，存進去後不保留引號
    this.data[this.getLastRow()] = row.map(function (v) { return typeof v === 'string' && v[0] === "'" ? v.slice(1) : v; });
  };
  Sheet.prototype.getMaxRows = function () { return 1000; };
    Sheet.prototype.setFrozenRows = function (n) { this.frozen = n; };
  Sheet.prototype.autoResizeColumns = function () {};
  Sheet.prototype.clear = function () { this.data = []; };

  var sheets = {};
  var ss = {
    getSheetByName: function (n) { return sheets[n] || null; },
    insertSheet: function (n) { sheets[n] = new Sheet(n); return sheets[n]; },
    setSpreadsheetTimeZone: function () {},
    getSpreadsheetTimeZone: function () { return TZ; },
    getUrl: function () { return 'https://docs.google.com/spreadsheets/d/DEMO/edit'; }
  };

  function fmt(d, tz, pattern) {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(d).reduce(function (a, p) { a[p.type] = p.value; return a; }, {});
    return pattern.replace('yyyy', parts.year).replace('MM', parts.month).replace('dd', parts.day)
      .replace('HH', parts.hour).replace('mm', parts.minute).replace('ss', parts.second);
  }

  function TriggerBuilder(fn) {
    var t = { fn: fn };
    var b = {
      forSpreadsheet: function () { return b; },
      onFormSubmit: function () { t.type = 'form'; return b; },
      timeBased: function () { t.type = 'time'; return b; },
      everyDays: function (n) { t.every = n; return b; },
      atHour: function (h) { t.hour = h; return b; },
      onWeekDay: function (d) { t.weekday = d; return b; },
      inTimezone: function (z) { t.tz = z; return b; },
      create: function () { triggers.push(t); return t; }
    };
    return b;
  }

  var globals = {
    SpreadsheetApp: {
      getActive: function () { return ss; },
      getUi: function () {
        return {
          createMenu: function () { var m = { addItem: function () { return m; }, addSeparator: function () { return m; }, addToUi: function () {} }; return m; },
          alert: function (msg) { alerts.push(msg); },
          ButtonSet: { OK_CANCEL: 'OK_CANCEL' },
          Button: { OK: 'OK' }
        };
      }
    },
    MailApp: {
      sendEmail: function (msg) {
        if (quota <= 0) throw new Error('quota exceeded');
        quota--;
        sent.push(msg);
      },
      getRemainingDailyQuota: function () { return quota; }
    },
    LockService: { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } },
    PropertiesService: {
      getScriptProperties: function () {
        return {
          getProperty: function (k) { return props[k] || null; },
          setProperty: function (k, v) { props[k] = v; }
        };
      }
    },
    Session: { getEffectiveUser: function () { return { getEmail: function () { return 'owner-account@example.com'; } }; } },
    Utilities: { formatDate: fmt },
    ScriptApp: {
      getProjectTriggers: function () { return triggers.map(function (t) { return { getHandlerFunction: function () { return t.fn; } }; }); },
      newTrigger: TriggerBuilder,
      deleteTrigger: function () {},
      WeekDay: { MONDAY: 'MONDAY' }
    }
  };

  return {
    globals: globals, ss: ss, sheets: sheets, sent: sent, triggers: triggers, props: props,
    addSheet: function (name, rows) { var s = ss.insertSheet(name); s.data = rows.map(function (r) { return r.slice(); }); return s; },
    rows: function (name) {
      var s = sheets[name];
      if (!s) return [];
      var last = s.getLastRow();
      var headers = s.data[0];
      var out = [];
      for (var i = 1; i < last; i++) {
        var o = {};
        headers.forEach(function (h, c) { o[h] = s.data[i][c] === undefined ? '' : s.data[i][c]; });
        out.push(o);
      }
      return out;
    }
  };
}

module.exports = { createEnv: createEnv };
