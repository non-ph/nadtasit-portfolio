/**
 * Visitor Access Log Backend (Google Apps Script)
 * บันทึกสถิติการเข้าชมเว็บพอร์ตโฟลิโอลง Google Sheets โดยไม่เก็บข้อมูลส่วนบุคคล (PDPA-Compliant)
 *
 * การตั้งค่า Deploy:
 * 1. สร้าง Google Sheet ใหม่ -> เมนู Extensions -> Apps Script
 * 2. วางโค้ดนี้ลงใน Code.gs แล้วกด Save
 * 3. กด Deploy -> New deployment -> Web app
 *    - Execute as: Me (ฉัน)
 *    - Who has access: Anyone (ทุกคน)
 * 4. คัดลอก Web App URL ไปวางในตัวแปร LOG_ENDPOINT_URL ในไฟล์ index.html
 */

const SHEET_NAME = 'AccessLogs';
const HEADERS = [
  'Timestamp (GMT+7)',
  'EventType',
  'SourceTag',
  'Referrer',
  'DeviceType',
  'OS_Browser',
  'ScreenSize',
  'PagePath'
];

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
    }

    // สร้างหัวตารางอัตโนมัติหากชีตยังว่างอยู่ (Non-Destructive: Append Only)
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#eff6ff');
      sheet.setFrozenRows(1);
    }

    const timestampTh = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
    const safeStr = (val, maxLen) => String(val || '-').replace(/[\r\n]+/g, ' ').slice(0, maxLen || 200);

    const row = [
      timestampTh,
      safeStr(payload.eventType, 40),   // page_view | open_demo | click_contact
      safeStr(payload.sourceTag, 80),   // ?ref= หรือ ?utm_source=
      safeStr(payload.referrer, 200),   // ลิงก์ต้นทาง
      safeStr(payload.deviceType, 20),  // Mobile | Desktop
      safeStr(payload.osBrowser, 80),   // OS & Browser summary (ไม่เก็บ IP/PII)
      safeStr(payload.screenSize, 30),  // เช่น 1440x900
      safeStr(payload.pagePath, 120)    // เช่น /nadtasit-portfolio/
    ];

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ready', service: 'Portfolio Visitor Log API (PDPA-Safe)' }))
    .setMimeType(ContentService.MimeType.JSON);
}
