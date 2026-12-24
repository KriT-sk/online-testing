/* =========================================================================
   js/sheet-sync.js
   ระบบเชื่อมต่อ Google Sheet, แม่แบบโค้ด Apps Script และเมนูลับสำหรับครูผู้สอน
   ========================================================================= */

function buildAppsScriptTemplate() {
    const sheetName = CONFIG.sheetName || "ผลสอบ_ออนไลน์";
    const p1Count = part1Questions.length;
    const p1Max = formatScore(PART1_MAX_SCORE);
    const p2Max = formatScore(PART2_MAX_SCORE);
    const totalMax = formatScore(TOTAL_MAX_SCORE);

    return `const SPREADSHEET_ID = "${TARGET_SPREADSHEET_ID}";
const SHEET_NAME = "${sheetName}";

function getTargetSheet_() {
  var ss = null;
  try {
    ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (err) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    var headers = [
      "วันเวลาที่ส่ง", "ชื่อ-นามสกุล", "ชั้น", "เลขที่",
      "ตอนที่ 1 (ถูก/${p1Count})", "คะแนนตอนที่ 1 (${p1Max})", "คะแนนตอนที่ 2 (${p2Max})",
      "คะแนนรวม (${totalMax})", "เวลาที่ใช้", "พฤติกรรมการสอบ", "รายละเอียดคำตอบ"
    ];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#dbeafe");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({
      status: "ok",
      message: "Web App พร้อมรับคะแนนสอบแล้ว",
      spreadsheetId: SPREADSHEET_ID
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(15000);
  try {
    var sheet = getTargetSheet_();
    var data = {};
    if (e && e.postData && e.postData.contents) {
      try { data = JSON.parse(e.postData.contents); } catch (err) { data = e.parameter || {}; }
    } else if (e && e.parameter) {
      data = e.parameter;
    }
    var timestamp = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
    sheet.appendRow([
      timestamp,
      String(data.name || "").trim(),
      String(data.className || "").trim(),
      String(data.number || "").trim(),
      String(data.part1Correct || ""),
      Number(data.part1Score || 0),
      Number(data.part2Score || 0),
      Number(data.totalScore || 0),
      String(data.timeUsed || ""),
      String(data.behaviorStatus || "ปกติ"),
      String(data.answersSummary || "")
    ]);
    return ContentService
      .createTextOutput(JSON.stringify({ status: "success", sheet: SHEET_NAME, row: sheet.getLastRow() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    if (hasLock) lock.releaseLock();
  }
}

function testWrite() {
  var sheet = getTargetSheet_();
  var timestamp = Utilities.formatDate(new Date(), "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
  sheet.appendRow([timestamp, "ทดสอบระบบ", "ม.2/1", "0", "${p1Count}/${p1Count}", ${p1Max}, ${p2Max}, ${totalMax}, "00:01", "ทดสอบเชื่อมต่อสำเร็จ", "TEST"]);
}`;
}

function getSavedScriptUrl() {
    const saved = localStorage.getItem(STORAGE_URL_KEY);
    if (saved && saved.trim().startsWith("https://script.google.com/macros/s/")) {
        return saved.trim();
    }
    return DEFAULT_GOOGLE_SCRIPT_URL;
}

function updateIntroSheetStatus() {
    const box = document.getElementById("introSheetStatus");
    if (box) box.classList.add("hidden");
}

async function sendScoreToGoogleSheet(payload) {
    const url = getSavedScriptUrl();
    const box = document.getElementById("sheetSyncBox");
    const icon = document.getElementById("sheetSyncIcon");
    const title = document.getElementById("sheetSyncTitle");
    const msg = document.getElementById("sheetSyncMessage");
    const retryBtn = document.getElementById("retrySyncBtn");

    retryBtn.classList.add("hidden");

    if (!url) {
        box.className = "rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50 border-amber-200 text-amber-900";
        icon.innerHTML = `<svg class="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`;
        title.textContent = "ไม่สามารถเชื่อมต่อระบบบันทึกคะแนนได้";
        msg.textContent = "กรุณาแจ้งครูผู้สอนให้ตรวจสอบการเชื่อมต่อระบบ";
        return;
    }

    box.className = "rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-blue-50 border-blue-200 text-blue-900";
    icon.innerHTML = `<svg class="w-5 h-5 text-blue-600 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>`;
    title.textContent = "กำลังบันทึกคะแนนไปยัง Google Sheet...";
    msg.textContent = "กรุณารอสักครู่ อย่าเพิ่งปิดหน้าต่างนี้";

    try {
        const response = await fetch(url, {
            method: "POST",
            redirect: "follow",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
        });

        const rawText = await response.text();
        let result = null;
        try { result = JSON.parse(rawText); } catch (_) { result = null; }

        if (response.ok && result && result.status === "success") {
            box.className = "rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50 border-emerald-200 text-emerald-900";
            icon.innerHTML = `<svg class="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>`;
            title.textContent = "บันทึกคะแนนลง Google Sheet สำเร็จแล้ว";
            msg.textContent = `ยืนยันการบันทึกข้อมูลของ ${payload.name} (${payload.className} เลขที่ ${payload.number}) เรียบร้อยแล้ว`;
        } else {
            const errDetail = (result && result.message)
                ? result.message
                : "Apps Script ไม่ตอบกลับสถานะสำเร็จ กรุณาตรวจสอบการ Deploy เวอร์ชันใหม่และตั้งสิทธิ์เป็น ทุกคน (Anyone)";
            throw new Error(errDetail);
        }
    } catch (err) {
        box.className = "rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50 border-rose-200 text-rose-900";
        icon.innerHTML = `<svg class="w-5 h-5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
        title.textContent = "ไม่สามารถบันทึกข้อมูลลง Google Sheet ได้";
        msg.textContent = `สาเหตุ: ${err.message || "เชื่อมต่อล้มเหลว"} — กรุณากดปุ่ม "ส่งข้อมูลอีกครั้ง" หรือแจ้งครูผู้สอน`;
        retryBtn.classList.remove("hidden");
    }
}

function retrySendToSheet() {
    if (examState.lastPayload) sendScoreToGoogleSheet(examState.lastPayload);
}

/* -------------------------------------------------------------------------
   เมนูลับและรหัสผ่านสำหรับครูผู้สอน
   ------------------------------------------------------------------------- */
let teacherTapCount = 0;
let teacherTapTimer = null;
function handleTeacherSecretTap() {
    teacherTapCount++;
    clearTimeout(teacherTapTimer);
    teacherTapTimer = setTimeout(() => { teacherTapCount = 0; }, 1200);
    if (teacherTapCount >= 3) {
        teacherTapCount = 0;
        openAnswerKeyModal("settings");
    }
}

function openAnswerKeyModal(mode = "settings") {
    examState.passwordModalMode = mode;
    const modal = document.getElementById("answerKeyModal");
    const input = document.getElementById("answerKeyPassInput");
    const errEl = document.getElementById("answerKeyError");

    input.value = "";
    input.type = "password";
    errEl.classList.add("hidden");
    modal.classList.remove("hidden");
    setTimeout(() => input.focus(), 50);
}

function closeAnswerKeyModal() {
    document.getElementById("answerKeyModal").classList.add("hidden");
}

function toggleAnswerKeyPassVisibility() {
    const input = document.getElementById("answerKeyPassInput");
    input.type = input.type === "password" ? "text" : "password";
    input.focus();
}

function verifyAnswerKeyPassword(event) {
    event.preventDefault();
    const input = document.getElementById("answerKeyPassInput");
    const errEl = document.getElementById("answerKeyError");

    if (input.value.trim() === ANSWER_KEY_PASSWORD) {
        errEl.classList.add("hidden");
        closeAnswerKeyModal();
        openSettingsModal();
        showToast("ปลดล็อกเมนูลับสำหรับครูผู้สอนเรียบร้อยแล้ว", "success");
    } else {
        errEl.classList.remove("hidden");
        input.select();
        input.focus();
    }
}

function openSettingsModal() {
    document.getElementById("scriptUrlInput").value = getSavedScriptUrl();
    document.getElementById("appsScriptCodeArea").value = APPS_SCRIPT_TEMPLATE;
    document.getElementById("testSheetResult").classList.add("hidden");
    const hintEl = document.getElementById("secretReviewHint");
    if (hintEl) {
        hintEl.textContent = examState.lastReviewData
            ? `พร้อมแสดงผลการตรวจเทียบคำตอบของ ${examState.student.name} (${examState.student.className} เลขที่ ${examState.student.number})`
            : "เปิดดูเฉลยคำตอบฉบับครูผู้สอนครบทุกข้อทั้งตอนที่ 1 และตอนที่ 2 (ซ่อนจากหน้าจอนักเรียน)";
    }
    document.getElementById("settingsModal").classList.remove("hidden");
}

function closeSettingsModal() {
    document.getElementById("settingsModal").classList.add("hidden");
}

function openReviewFromSecretMenu() {
    closeSettingsModal();
    examState.reviewUnlocked = true;

    if (examState.lastReviewData) {
        renderReviewDetails();
    } else {
        renderMasterAnswerKey();
    }

    const reviewEl = document.getElementById("reviewSection");
    reviewEl.classList.remove("hidden");
    reviewEl.scrollIntoView({ behavior: "smooth", block: "start" });
    showToast("เปิดหน้าเฉลยคำตอบสำหรับครูผู้สอนแล้ว", "success");
}

function resetExamFromSecretMenu() {
    closeSettingsModal();
    resetExam();
    showToast("รีเซ็ตข้อมูลการสอบเรียบร้อยแล้ว", "success");
}

function saveScriptUrl() {
    const url = document.getElementById("scriptUrlInput").value.trim();
    if (url && !url.startsWith("https://script.google.com/")) {
        showToast("ลิงก์ต้องขึ้นต้นด้วย https://script.google.com/", "error");
        return;
    }
    localStorage.setItem(STORAGE_URL_KEY, url);
    updateIntroSheetStatus();
    showToast(url ? "บันทึกลิงก์ Google Sheet เรียบร้อยแล้ว" : "คืนค่าลิงก์เริ่มต้นแล้ว", "success");

    if (examState.submitted && examState.lastPayload) {
        sendScoreToGoogleSheet(examState.lastPayload);
    }
}

async function testSheetConnection() {
    const url = document.getElementById("scriptUrlInput").value.trim() || getSavedScriptUrl();
    const resBox = document.getElementById("testSheetResult");
    const btn = document.getElementById("testSheetBtn");

    if (!url.startsWith("https://script.google.com/")) {
        resBox.className = "rounded-xl p-3 text-xs border bg-rose-50 border-rose-200 text-rose-800";
        resBox.textContent = "กรุณาวางลิงก์ Web App URL ที่ขึ้นต้นด้วย https://script.google.com/ ก่อนทดสอบ";
        resBox.classList.remove("hidden");
        return;
    }

    btn.disabled = true;
    btn.textContent = "กำลังทดสอบ...";
    resBox.className = "rounded-xl p-3 text-xs border bg-blue-50 border-blue-200 text-blue-800";
    resBox.textContent = "กำลังส่งข้อมูลทดสอบไปยัง Google Sheet...";
    resBox.classList.remove("hidden");

    try {
        const response = await fetch(url, {
            method: "POST",
            redirect: "follow",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
                name: "ทดสอบการเชื่อมต่อระบบ",
                className: (CONFIG.classOptions && CONFIG.classOptions[0]) || "ม.2/1",
                number: "0",
                part1Correct: `${part1Questions.length}/${part1Questions.length}`,
                part1Score: PART1_MAX_SCORE,
                part2Score: PART2_MAX_SCORE,
                totalScore: TOTAL_MAX_SCORE,
                timeUsed: "00:01 นาที",
                behaviorStatus: "ทดสอบการเชื่อมต่อสำเร็จ",
                answersSummary: "[TEST] ทดสอบส่งข้อมูลจากหน้าเว็บสำเร็จ"
            })
        });
        const text = await response.text();
        let data = null;
        try { data = JSON.parse(text); } catch (_) {}

        if (response.ok && data && data.status === "success") {
            resBox.className = "rounded-xl p-3 text-xs border bg-emerald-50 border-emerald-200 text-emerald-800";
            resBox.textContent = `เชื่อมต่อและเขียนข้อมูลลงชีต "${data.sheet || CONFIG.sheetName}" สำเร็จแล้ว!`;
        } else {
            throw new Error((data && data.message) ? data.message : "Apps Script ไม่ตอบกลับเป็น JSON success (ตรวจสอบการ Deploy เวอร์ชันใหม่ และสิทธิ์ ทุกคน/Anyone)");
        }
    } catch (err) {
        resBox.className = "rounded-xl p-3 text-xs border bg-rose-50 border-rose-200 text-rose-800";
        resBox.textContent = `เชื่อมต่อไม่สำเร็จ: ${err.message} — แนะนำให้วางโค้ดใหม่ กด Run testWrite แล้ว Deploy เป็น New version (สิทธิ์ Anyone)`;
    } finally {
        btn.disabled = false;
        btn.textContent = "ทดสอบส่งข้อมูล";
    }
}

function copyAppsScriptCode() {
    const area = document.getElementById("appsScriptCodeArea");
    area.select();
    area.setSelectionRange(0, 99999);
    try {
        document.execCommand("copy");
        showToast("คัดลอกโค้ด Apps Script เรียบร้อยแล้ว", "success");
    } catch (_) {
        showToast("ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากด Ctrl+C", "error");
    }
}
