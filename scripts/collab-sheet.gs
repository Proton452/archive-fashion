/* Google Apps Script for the collab requests of loviofind.com/collab (api/collab.js).

   Set up (once, about 3 minutes):
   1. Create a Google Sheet (e.g. "Lovio collabs").
   2. In the Sheet: Extensions > Apps Script. Delete what is there, paste this whole file, save.
   3. Deploy > New deployment > type "Web app".
        Execute as: Me
        Who has access: Anyone
      Deploy, allow the access Google asks for, copy the "Web app URL" (ends with /exec).
   4. In Vercel: Project > Settings > Environment Variables, add COLLAB_SHEET_URL = that URL
      (Production and Preview), then redeploy.
   Each request then adds a row; the header row is written the first time.
   After changing this script: Deploy > Manage deployments > edit > Version "New version". */

const HEADERS = ['Date', 'Username', 'Email', 'Platforms', 'Profile links', 'Avg views / video', 'Interested in', 'Country', 'Message', 'Site language', 'Status'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([new Date(d.date), d.username, d.email, d.platforms, d.links, d.views, d.interest, d.country, d.message, d.lang, 'New']);
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
