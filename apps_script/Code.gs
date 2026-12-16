function safeText(val) {
  var s = String(val === undefined || val === null ? "" : val);
  if (/^[=+\-@]/.test(s)) return "'" + s;
  return s;
}

function isDuplicateEvent(eventId) {
  if (!eventId) return false;
  var cache = CacheService.getScriptCache();
  var key = "evt_" + String(eventId).slice(0, 120);
  if (cache.get(key)) return true;
  cache.put(key, "1", 21600); // 6 hours dedup window
  return false;
}

function appendNextRow(sheet, values) {
  var colA = sheet.getRange("A:A").getValues();
  var nextRow = 1;
  for (var i = colA.length - 1; i >= 0; i--) {
    if (String(colA[i][0]).trim() !== "") {
      nextRow = i + 2;
      break;
    }
  }
  if (nextRow > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 200);
  sheet.getRange(nextRow, 1, 1, values.length).setValues([values]);
  return nextRow;
}

// Columns J and K of Question_Log hold spilling formulas (Question_Time, Total_Time_So_Far).
// Never write to J or K: the typed answer goes in L and the question ID in M.
function ensureQuestionLogHeaders(logSheet) {
  if (!logSheet) return;
  if (String(logSheet.getRange("L1").getValue()).trim() === "") {
    logSheet.getRange("L1:M1").setValues([["Student_Answer", "Question_ID"]]);
  }
}

function handleEvent(ss, data, nowStr) {
  if (isDuplicateEvent(data.eventId)) return;

  if (data.type === "answer") {
    var logSheet = ss.getSheetByName("Question_Log");
    if (logSheet) {
      ensureQuestionLogHeaders(logSheet);
      var newRow = appendNextRow(logSheet, [
        nowStr,
        safeText(data.date),
        safeText(data.player),
        safeText(data.subject),
        safeText(data.topic),
        safeText(data.question),
        data.correct ? 1 : 0,
        data.attempt || 1,
        data.elapsedSec || 0
      ]);
      logSheet.getRange(newRow, 12, 1, 2).setValues([[safeText(data.userAnswer || ""), safeText(data.qId || "")]]);
    }
  }

  if (data.type === "tutor" || data.type === "life_quest" || data.type === "verbal" || data.type === "reset") {
    var insSheet = ss.getSheetByName("Tutor_Insights");
    if (insSheet) {
      appendNextRow(insSheet, [
        nowStr,
        safeText(data.date),
        safeText(data.player),
        safeText(data.type).toUpperCase(),
        safeText(data.category || data.subject || ""),
        safeText(data.skill || data.topic || ""),
        safeText(data.detail || ""),
        safeText(data.response || ""),
        safeText(data.outcome || "")
      ]);
    }
  }

  if (data.status && data.player) {
    var liveSheet = ss.getSheetByName("Live_Status");
    if (liveSheet) {
      var rows = liveSheet.getDataRange().getValues();
      var targetRow = -1;
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).toLowerCase() === String(data.player).toLowerCase()) {
          targetRow = i + 1;
          break;
        }
      }
      var curDate = targetRow > 0 ? String(rows[targetRow - 1][1]) : "";
      var curStatus = targetRow > 0 ? String(rows[targetRow - 1][2]) : "";
      // Prevent late IN PROGRESS from overwriting UNLOCKED on the same date
      if (curDate === String(data.date) && curStatus === "UNLOCKED" && data.status !== "UNLOCKED" && data.type !== "reset") {
        return;
      }
      var rowValues = [
        safeText(data.player),
        safeText(data.date),
        safeText(data.status),
        safeText(data.progress || "0/0"),
        (data.scorePct !== undefined ? data.scorePct + "%" : "0%"),
        data.attempt || 1,
        data.elapsedSec || 0,
        nowStr,
        safeText(data.verifyCode || "-")
      ];
      if (targetRow > 0) {
        liveSheet.getRange(targetRow, 1, 1, rowValues.length).setValues([rowValues]);
      } else {
        appendNextRow(liveSheet, rowValues);
      }
    }
  }
}

function fmtCellDate(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, "Asia/Kuala_Lumpur", "yyyy-MM-dd");
  }
  return String(val || "").trim().slice(0, 10);
}

function fmtCellTimestamp(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss");
  }
  return String(val || "").trim();
}

// The parent key lives only in Script Properties (Project Settings > Script Properties > PARENT_KEY).
// It is created here on first use. Never put it in this file, config.json or index.html: they are public.
function getParentKey() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty("PARENT_KEY");
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, "").slice(0, 16);
    props.setProperty("PARENT_KEY", key);
  }
  return key;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonOut({ ok: false, error: "Unauthorized" });
}

// Run from the editor to check parent reading. Logs counts only, never the key or any answers.
function testParentRead() {
  var wrong = JSON.parse(parentRead({ key: "wrong" }).getContent());
  var right = JSON.parse(parentRead({ key: getParentKey() }).getContent());
  console.log("wrong key rejected: " + (wrong.ok === false) + " | right key ok: " + right.ok + " | date: " + right.date +
    " | answers: " + (right.answers || []).length + " | insights: " + (right.insights || []).length + " | live: " + (right.liveStatus || []).length);
}

function parentRead(params) {
  try {
    if (String(params.key || "").trim() !== getParentKey()) {
      return jsonOut({ ok: false, error: "Unauthorized" });
    }
    var targetDate = String(params.date || "").trim() || Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd");
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var answers = [];
    var insights = [];
    var liveStatus = [];

    var logSheet = ss.getSheetByName("Question_Log");
    if (logSheet) {
      var logRows = logSheet.getDataRange().getValues();
      for (var i = 1; i < logRows.length; i++) {
        var r = logRows[i];
        if (!r[0] && !r[1]) continue;
        if (fmtCellDate(r[1]) !== targetDate) continue;
        answers.push({
          timestamp: fmtCellTimestamp(r[0]),
          date: fmtCellDate(r[1]),
          player: String(r[2] || ""),
          subject: String(r[3] || ""),
          topic: String(r[4] || ""),
          question: String(r[5] || ""),
          correct: Number(r[6]) === 1,
          attempt: Number(r[7]) || 1,
          elapsedSec: Number(r[8]) || 0,
          userAnswer: String(r[11] || ""),
          qId: String(r[12] || "")
        });
      }
    }

    var insSheet = ss.getSheetByName("Tutor_Insights");
    if (insSheet) {
      var insRows = insSheet.getDataRange().getValues();
      for (var j = 1; j < insRows.length; j++) {
        var ir = insRows[j];
        if (!ir[0] && !ir[1]) continue;
        if (fmtCellDate(ir[1]) !== targetDate) continue;
        insights.push({
          timestamp: fmtCellTimestamp(ir[0]),
          date: fmtCellDate(ir[1]),
          player: String(ir[2] || ""),
          type: String(ir[3] || ""),
          category: String(ir[4] || ""),
          skill: String(ir[5] || ""),
          detail: String(ir[6] || ""),
          response: String(ir[7] || ""),
          outcome: String(ir[8] || "")
        });
      }
    }

    var liveSheet = ss.getSheetByName("Live_Status");
    if (liveSheet) {
      var liveRows = liveSheet.getDataRange().getValues();
      for (var k = 1; k < liveRows.length; k++) {
        var lr = liveRows[k];
        if (!lr[0]) continue;
        liveStatus.push({
          player: String(lr[0] || ""),
          date: fmtCellDate(lr[1]),
          status: String(lr[2] || ""),
          progress: String(lr[3] || ""),
          scorePct: String(lr[4] || ""),
          attempt: Number(lr[5]) || 1,
          updatedAt: fmtCellTimestamp(lr[7])
        });
      }
    }

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      date: targetDate,
      answers: answers,
      insights: insights,
      liveStatus: liveStatus
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var payload = JSON.parse(e.postData.contents);
    if (payload.action === "parentRead") return parentRead(payload);
    lock.waitLock(10000);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var nowStr = Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss");
    var events = Array.isArray(payload.events) ? payload.events : [payload];
    for (var i = 0; i < events.length; i++) {
      handleEvent(ss, events[i], nowStr);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, count: events.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}
