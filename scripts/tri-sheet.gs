/* Google Apps Script for the sort mode of loviofind.com (❤️ / 👎 on the cards, js/tri.js → api/tri.js).
   Writes the "Tri" tab of the catalogue Google Sheet: one row per item, « Aimé » or « Pas aimé ».

   Set up (once, about 3 minutes):
   1. Go to script.google.com > New project. Delete what is there, paste this whole file, save (name: "Lovio tri").
   2. Deploy > New deployment > gear icon > "Web app".
        Execute as: Me
        Who has access: Anyone
      Deploy, allow the access Google asks for, copy the "Web app URL" (ends with /exec).
   3. In Vercel: Project > Settings > Environment Variables, add TRI_SHEET_URL = that URL
      (Production and Preview), then redeploy.
   The "Tri" tab is created the first time.
   After changing this script: Deploy > Manage deployments > edit > Version "New version". */

const SHEET_ID = '1w2N8A0f_xnmU3O1l-tFTiaC3Kp6GyjVBpjVscvCDk8M';
const TAB = 'Tri';
const HEADERS = ['Choix', 'Lien', 'Article', 'Page', 'Date'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (!/^\d{6,}$/.test(String(d.id)) || ['like', 'dislike', 'none'].indexOf(d.choice) < 0) throw new Error('bad request');
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheet = ss.getSheetByName(TAB) || ss.insertSheet(TAB);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    // One row per item: the earlier ones go (from the bottom, so the row numbers stay right)
    const same = new RegExp('[?&]id=' + d.id + '(\\D|$)');
    const last = sheet.getLastRow();
    if (last > 1) {
      const rows = sheet.getRange(2, 1, last - 1, HEADERS.length).getDisplayValues();
      for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i].some(c => same.test(c) || String(c).trim() === String(d.id))) sheet.deleteRow(i + 2);
      }
    }
    if (d.choice !== 'none') {
      sheet.appendRow([d.choice === 'like' ? 'Aimé' : 'Pas aimé', d.link, d.name, d.page, new Date(d.date)]);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
