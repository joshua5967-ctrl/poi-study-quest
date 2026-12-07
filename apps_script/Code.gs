function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var nowStr = Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss");

    if (data.type === "answer") {
      var logSheet = ss.getSheetByName("Question_Log");
      logSheet.appendRow([
        nowStr,
        data.date || "",
        data.player || "",
        data.subject || "",
        data.topic || "",
        data.question || "",
        data.correct ? 1 : 0,
        data.attempt || 1,
        data.elapsedSec || 0
      ]);
    }

    if (data.status) {
      var liveSheet = ss.getSheetByName("Live_Status");
      var rows = liveSheet.getDataRange().getValues();
      var targetRow = -1;
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).toLowerCase() === String(data.player).toLowerCase()) {
          targetRow = i + 1;
          break;
        }
      }
      var rowValues = [
        data.player || "",
        data.date || "",
        data.status || "IN PROGRESS",
        data.progress || "0/12",
        (data.scorePct !== undefined ? data.scorePct + "%" : "0%"),
        data.attempt || 1,
        data.elapsedSec || 0,
        nowStr,
        data.verifyCode || "-"
      ];
      if (targetRow > 0) {
        liveSheet.getRange(targetRow, 1, 1, rowValues.length).setValues([rowValues]);
      } else {
        liveSheet.appendRow(rowValues);
      }
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
