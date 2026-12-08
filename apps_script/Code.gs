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
  sheet.getRange(nextRow, 1, 1, values.length).setValues([values]);
}

function handleEvent(ss, data, nowStr) {
  if (isDuplicateEvent(data.eventId)) return;

  if (data.type === "answer") {
    var logSheet = ss.getSheetByName("Question_Log");
    if (logSheet) {
      appendNextRow(logSheet, [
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

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var payload = JSON.parse(e.postData.contents);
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
