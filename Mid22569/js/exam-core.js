/* =========================================================================
   js/exam-core.js
   ระบบหลัก: ตัวแปรกลาง, สวิตช์เปิด-ปิดข้อสอบ, แบ่งหน้าอัตโนมัติ, แสดงข้อสอบ,
            จับเวลา, บันทึก/กู้คืนเซสชัน, ตรวจคะแนน, หน้าเฉลย และเริ่มต้นระบบ
   ========================================================================= */

const EXAM_DATA = window.EXAM_DATA;

let CONFIG = {};
let part1Questions = [];
let part2Questions = [];
let EXAM_PAGES = [];
let APPS_SCRIPT_TEMPLATE = "";

let TARGET_SPREADSHEET_ID = "";
let TARGET_SPREADSHEET_URL = "";
let DEFAULT_GOOGLE_SCRIPT_URL = "";
let STORAGE_URL_KEY = "exam_google_script_url";
let SESSION_STORAGE_KEY = "exam_active_session_v1";
let ANSWER_KEY_PASSWORD = "K4644";
let EXAM_DURATION_SECONDS = 3600;
let MAX_ALLOWED_SWITCHES = 3;
let GRACE_PERIOD_SECONDS = 5;
let GRACE_PERIOD_MS = 5000;

let TOTAL_QUESTIONS_COUNT = 0;
let PART1_MAX_SCORE = 0;
let PART2_MAX_SCORE = 0;
let PART2_SUB_COUNT = 0;
let TOTAL_MAX_SCORE = 0;

const examState = {
    student: { name: "", className: "", number: "" },
    startTime: null,
    endTime: null,
    remainingSeconds: 3600,
    timerInterval: null,
    submitted: false,
    isExamActive: false,
    currentPage: 0,
    switchCount: 0,
    refreshCount: 0,
    switchLogs: [],
    isAwayFromExam: false,
    awayViolationRecorded: false,
    pendingLeaveReason: "",
    pendingLeaveTimeStr: "",
    pendingWarningReturn: false,
    pendingTerminatedModal: false,
    lastSwitchTimestamp: 0,
    gracePeriodTimer: null,
    blurCheckTimer: null,
    awayStartTime: null,
    activeLogIndex: -1,
    wakeLock: null,
    isSplitScreenActive: false,
    splitScreenStartTime: null,
    splitScreenStartTimeStr: "",
    splitScreenReason: "",
    splitScreenViolationRecorded: false,
    splitScreenLogIndex: -1,
    splitScreenGraceTimer: null,
    splitScreenCountdownInterval: null,
    splitScreenDebounceTimer: null,
    splitScreenCheckInterval: null,
    orientationCooldownUntil: 0,
    lastOrientationAngle: 0,
    baselineViewport: null,
    isFullscreenExitActive: false,
    fullscreenExitStartTime: null,
    fullscreenExitStartTimeStr: "",
    fullscreenViolationRecorded: false,
    fullscreenLogIndex: -1,
    fullscreenGraceTimer: null,
    fullscreenCountdownInterval: null,
    submitReason: "normal",
    part1ChoiceOrders: {},
    part2OptionOrders: {},
    lastPayload: null,
    lastReviewData: null,
    reviewUnlocked: false,
    passwordModalMode: "settings"
};

/* -------------------------------------------------------------------------
   1. ฟังก์ชันช่วยพื้นฐาน (Utilities)
   ------------------------------------------------------------------------- */
function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function buildSelectOptionsByOrder(placeholder, items, orderIndices) {
    const order = Array.isArray(orderIndices) && orderIndices.length === items.length
        ? orderIndices
        : items.map((_, idx) => idx);
    return `<option value="">${escapeHTML(placeholder || "-- เลือกคำตอบ --")}</option>` + order.map(idx => {
        const item = items[idx];
        return `<option value="${escapeHTML(item.value)}">${escapeHTML(item.label)}</option>`;
    }).join("");
}

function formatScore(num) {
    const n = Number(num || 0);
    return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function normalizeNum(str) {
    const cleaned = String(str).replace(/,/g, "").trim();
    if (cleaned === "" || isNaN(Number(cleaned))) return NaN;
    return Number(cleaned);
}

function escapeHTML(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

let toastTimer = null;
function showToast(message, type = "info") {
    const box = document.getElementById("toastBox");
    const styles = {
        success: "bg-emerald-600 text-white border-emerald-700",
        error: "bg-rose-600 text-white border-rose-700",
        info: "bg-slate-800 text-white border-slate-900"
    };
    box.className = `fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium ${styles[type] || styles.info}`;
    box.textContent = message;
    box.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add("hidden"), 3500);
}

/* -------------------------------------------------------------------------
   2. การอ่านข้อมูลข้อสอบและแบ่งหน้าอัตโนมัติ
   ------------------------------------------------------------------------- */
function getPart2SubQuestions(q) {
    if (!q) return [];
    if (Array.isArray(q.subQuestions)) return q.subQuestions;
    if (Array.isArray(q.groups)) {
        return q.groups.reduce((acc, g) => acc.concat(g.subQuestions || []), []);
    }
    return [];
}

function getPart2QuestionScore(q) {
    const sum = getPart2SubQuestions(q).reduce((s, item) => s + Number(item.pts || 0), 0);
    return Number(sum.toFixed(2));
}

function buildExamPages() {
    const pages = [];
    const p1PerPage = Math.max(1, Number(CONFIG.part1PerPage || 4));
    const p2PerPage = Math.max(1, Number(CONFIG.part2PerPage || 4));

    for (let i = 0; i < part1Questions.length; i += p1PerPage) {
        const chunk = part1Questions.slice(i, i + p1PerPage);
        const firstId = chunk[0].id;
        const lastId = chunk[chunk.length - 1].id;
        pages.push({
            part: 1,
            title: firstId === lastId ? `ตอนที่ 1 (ข้อ ${firstId})` : `ตอนที่ 1 (ข้อ ${firstId}–${lastId})`,
            cardIds: chunk.map(q => `card-q${q.id}`),
            qNums: chunk.map(q => q.id),
            p2Nums: []
        });
    }

    for (let i = 0; i < part2Questions.length; i += p2PerPage) {
        const chunk = part2Questions.slice(i, i + p2PerPage);
        const firstId = chunk[0].id;
        const lastId = chunk[chunk.length - 1].id;
        pages.push({
            part: 2,
            title: firstId === lastId ? `ตอนที่ 2 (ข้อ ${firstId})` : `ตอนที่ 2 (ข้อ ${firstId}–${lastId})`,
            cardIds: chunk.map(q => `card-p2q${q.id}`),
            qNums: [],
            p2Nums: chunk.map(q => q.id)
        });
    }

    return pages;
}

function hydrateExamMetadata() {
    CONFIG = EXAM_DATA.config || {};
    part1Questions = Array.isArray(EXAM_DATA.part1Questions) ? EXAM_DATA.part1Questions : [];
    part2Questions = Array.isArray(EXAM_DATA.part2Questions) ? EXAM_DATA.part2Questions : [];

    TARGET_SPREADSHEET_ID = CONFIG.spreadsheetId || "";
    TARGET_SPREADSHEET_URL = TARGET_SPREADSHEET_ID
        ? `https://docs.google.com/spreadsheets/d/${TARGET_SPREADSHEET_ID}/edit`
        : "#";
    DEFAULT_GOOGLE_SCRIPT_URL = (CONFIG.defaultScriptUrl || "").trim();
    STORAGE_URL_KEY = CONFIG.storageKey || "exam_google_script_url";
    SESSION_STORAGE_KEY = `${STORAGE_URL_KEY}_active_session`;
    ANSWER_KEY_PASSWORD = CONFIG.teacherPassword || "K4644";
    EXAM_DURATION_SECONDS = Math.max(1, Number(CONFIG.durationMinutes || 60)) * 60;
    MAX_ALLOWED_SWITCHES = Math.max(1, Number(CONFIG.maxAllowedSwitches || 3));
    GRACE_PERIOD_SECONDS = Math.max(1, Number(CONFIG.gracePeriodSeconds || 5));
    GRACE_PERIOD_MS = GRACE_PERIOD_SECONDS * 1000;

    PART1_MAX_SCORE = Number(part1Questions.reduce((s, q) => s + Number(q.score ?? 1), 0).toFixed(2));
    PART2_MAX_SCORE = Number(part2Questions.reduce((s, q) => s + getPart2QuestionScore(q), 0).toFixed(2));
    PART2_SUB_COUNT = part2Questions.reduce((s, q) => s + getPart2SubQuestions(q).length, 0);
    TOTAL_MAX_SCORE = Number((PART1_MAX_SCORE + PART2_MAX_SCORE).toFixed(2));
    TOTAL_QUESTIONS_COUNT = part1Questions.length + part2Questions.length;

    EXAM_PAGES = buildExamPages();
    APPS_SCRIPT_TEMPLATE = buildAppsScriptTemplate();

    document.title = CONFIG.pageTitle || "แบบทดสอบออนไลน์";
    document.getElementById("headerLogo").textContent = CONFIG.logoText || "สอบ";
    document.getElementById("headerTitle").textContent = CONFIG.headerTitle || "แบบทดสอบออนไลน์";
    document.getElementById("headerSubtitle").textContent = CONFIG.headerSubtitle || "";
    document.getElementById("introBadge").textContent = CONFIG.badgeText || "ข้อสอบออนไลน์";
    document.getElementById("introSchoolName").textContent = CONFIG.schoolName || "";
    document.getElementById("introExamTitle").textContent = CONFIG.examTitle || "";
    document.getElementById("introSubjectTitle").textContent = CONFIG.subjectTitle || "";
    document.getElementById("footerText").textContent = CONFIG.footerText || "";

    const sheetLink = document.getElementById("targetSpreadsheetLink");
    sheetLink.href = TARGET_SPREADSHEET_URL;
    sheetLink.textContent = TARGET_SPREADSHEET_URL;

    const classSelect = document.getElementById("studentClass");
    const classList = Array.isArray(CONFIG.classOptions) ? CONFIG.classOptions : [];
    classSelect.innerHTML = `<option value="">-- เลือกห้องเรียน --</option>` + classList.map(cls =>
        `<option value="${escapeHTML(cls)}">${escapeHTML(cls)}</option>`
    ).join("");

    const p1PerPage = Number(CONFIG.part1PerPage || 4);
    const durationMins = Number(CONFIG.durationMinutes || 60);
    const instructions = [
        `เวลาในการทำแบบทดสอบ <strong>${durationMins} นาที</strong> คะแนนเต็ม <strong>${formatScore(TOTAL_MAX_SCORE)} คะแนน</strong>`
    ];
    if (part1Questions.length > 0) {
        instructions.push(`<strong>ตอนที่ 1:</strong> แบบปรนัย 4 ตัวเลือก จำนวน <strong>${part1Questions.length} ข้อ</strong> รวม ${formatScore(PART1_MAX_SCORE)} คะแนน`);
    }
    if (part2Questions.length > 0) {
        instructions.push(`<strong>ตอนที่ 2:</strong> แบบอัตนัย/เติมคำตอบ จำนวน <strong>${part2Questions.length} ข้อใหญ่</strong> รวม ${formatScore(PART2_MAX_SCORE)} คะแนน`);
    }
    instructions.push(`แบบทดสอบแบ่งออกเป็น <strong>${EXAM_PAGES.length} หน้า (หน้าละ ${p1PerPage} ข้อ)</strong> นักเรียนสามารถเปลี่ยนหน้าและคลิกกลับไปตรวจสอบหรือแก้ไขคำตอบได้ทุกข้อก่อนกดส่ง`);
    instructions.push(`เมื่อกดส่งคำตอบ ระบบจะตรวจคะแนนอัตโนมัติและส่งผลคะแนนไปยัง Google Sheet ของครูผู้สอนทันที`);
    instructions.push(`<span class="text-rose-700 font-medium"><strong>ระบบป้องกันการทุจริตและโหมดเต็มหน้าจอ:</strong> ห้ามรีเฟรชหน้าจอ กดย้อนกลับ สลับแท็บ เปลี่ยนหน้าต่าง สลับแอป <strong>ออกจากโหมดเต็มหน้าจอ (Fullscreen)</strong> เปิดโหมดแบ่งหน้าจอ (Split-Screen) หรือเปิดแอปลอยขณะทำข้อสอบ (อนุญาตไม่เกิน <strong>${MAX_ALLOWED_SWITCHES} ครั้ง</strong> ผ่อนผัน <strong>${GRACE_PERIOD_SECONDS} วินาที</strong>) หากเกินกำหนด ระบบจะ<strong>สิ้นสุดการสอบและส่งคะแนนพร้อมบันทึกพฤติกรรมให้ครูทันที</strong></span>`);

    document.getElementById("introInstructionsList").innerHTML = instructions.map(line => `<li>${line}</li>`).join("");

    document.getElementById("part1HeaderDesc").textContent =
        `จำนวน ${part1Questions.length} ข้อ รวม ${formatScore(PART1_MAX_SCORE)} คะแนน — แบ่งแสดงหน้าละ ${p1PerPage} ข้อ เลือกคำตอบที่ถูกต้องที่สุดเพียงข้อเดียว`;
    document.getElementById("part2HeaderDesc").textContent =
        `จำนวน ${part2Questions.length} ข้อ รวม ${formatScore(PART2_MAX_SCORE)} คะแนน — เติมคำตอบและเลือกเหตุผลให้ครบถ้วนสมบูรณ์`;

    document.getElementById("resMaxScoreLabel").textContent = `/ ${formatScore(TOTAL_MAX_SCORE)}`;
    document.getElementById("resDurationNote").textContent = `จากเวลาสอบ ${durationMins} นาที`;
    document.getElementById("reviewPart1Title").textContent = `ตอนที่ 1 แบบปรนัย ${part1Questions.length} ข้อ (เต็ม ${formatScore(PART1_MAX_SCORE)} คะแนน)`;
    document.getElementById("reviewPart2Title").textContent = `ตอนที่ 2 แบบอัตนัย ${part2Questions.length} ข้อใหญ่ (เต็ม ${formatScore(PART2_MAX_SCORE)} คะแนน)`;
    document.getElementById("reviewPart2Wrap").classList.toggle("hidden", part2Questions.length === 0);

    document.getElementById("antiCheatBadge").title =
        `จำนวนครั้งที่สลับหน้าจอ ออกจากเต็มจอ แบ่งหน้าจอ หรือเปิดแอปลอย (ไม่เกิน ${MAX_ALLOWED_SWITCHES} ครั้ง • ผ่อนผัน ${GRACE_PERIOD_SECONDS} วินาที)`;
    document.getElementById("antiCheatBadgeText").textContent = `สลับหน้าจอ: 0/${MAX_ALLOWED_SWITCHES}`;
}

/* -------------------------------------------------------------------------
   3. ระบบบันทึกและกู้คืนเซสชัน (ป้องกันรีเฟรชเพื่อรีเซ็ตเวลาสอบ)
   ------------------------------------------------------------------------- */
function collectCurrentAnswers() {
    const p1 = {};
    part1Questions.forEach((q) => {
        const checked = document.querySelector(`input[name="q${q.id}"]:checked`);
        if (checked) p1[q.id] = Number(checked.value);
    });

    const p2 = {};
    part2Questions.forEach((q) => {
        getPart2SubQuestions(q).forEach((sub) => {
            const el = document.getElementById(sub.id);
            if (el && el.value !== "") p2[sub.id] = el.value;
        });
    });

    return { p1, p2 };
}

function applySavedAnswers(savedAnswers) {
    if (!savedAnswers) return;
    if (savedAnswers.p1) {
        Object.keys(savedAnswers.p1).forEach((qId) => {
            const val = savedAnswers.p1[qId];
            const radio = document.querySelector(`input[name="q${qId}"][value="${val}"]`);
            if (radio) radio.checked = true;
        });
    }
    if (savedAnswers.p2) {
        Object.keys(savedAnswers.p2).forEach((subId) => {
            const el = document.getElementById(subId);
            if (el) el.value = savedAnswers.p2[subId];
        });
    }
}

function saveActiveSession() {
    if (!examState.isExamActive || examState.submitted) return;
    try {
        const snapshot = {
            student: examState.student,
            startTime: examState.startTime,
            endTime: examState.endTime,
            currentPage: examState.currentPage,
            switchCount: examState.switchCount,
            refreshCount: examState.refreshCount,
            switchLogs: examState.switchLogs,
            part1ChoiceOrders: examState.part1ChoiceOrders,
            part2OptionOrders: examState.part2OptionOrders,
            answers: collectCurrentAnswers(),
            savedAt: Date.now()
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snapshot));
    } catch (_) {}
}

function clearActiveSession() {
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (_) {}
}

function loadActiveSession() {
    try {
        const raw = localStorage.getItem(SESSION_STORAGE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !data.student || !data.student.name || !data.endTime) return null;
        return data;
    } catch (_) {
        return null;
    }
}

function tryResumeActiveSession() {
    const saved = loadActiveSession();
    if (!saved) return false;

    examState.student = saved.student;
    examState.startTime = saved.startTime || Date.now();
    examState.endTime = saved.endTime;
    examState.currentPage = Math.max(0, Math.min(EXAM_PAGES.length - 1, Number(saved.currentPage || 0)));
    examState.switchCount = Number(saved.switchCount || 0);
    examState.refreshCount = Number(saved.refreshCount || 0) + 1;
    examState.switchLogs = Array.isArray(saved.switchLogs) ? saved.switchLogs : [];
    examState.part1ChoiceOrders = saved.part1ChoiceOrders || {};
    examState.part2OptionOrders = saved.part2OptionOrders || {};
    examState.submitted = false;
    examState.isExamActive = true;
    examState.submitReason = "normal";
    examState.orientationCooldownUntil = 0;
    examState.lastOrientationAngle = getScreenOrientationAngle();
    examState.baselineViewport = {
        w: window.innerWidth,
        h: window.innerHeight,
        area: window.innerWidth * window.innerHeight,
        outerW: window.outerWidth || window.innerWidth,
        outerH: window.outerHeight || window.innerHeight,
        dpr: window.devicePixelRatio || 1,
        isLandscape: window.innerWidth >= window.innerHeight
    };

    renderExam({ preserveOrder: true });
    applySavedAnswers(saved.answers);
    goToExamPage(examState.currentPage, { skipScroll: true });
    updateProgress();

    document.getElementById("displayStudentName").textContent = examState.student.name;
    document.getElementById("displayStudentMeta").textContent = `ชั้น ${examState.student.className} • เลขที่ ${examState.student.number}`;

    document.getElementById("introSection").classList.add("hidden");
    document.getElementById("examSection").classList.remove("hidden");
    document.getElementById("timerBadge").classList.remove("hidden");
    document.getElementById("timerBadge").classList.add("inline-flex");
    document.getElementById("antiCheatBadge").classList.remove("hidden");
    document.getElementById("antiCheatBadge").classList.add("inline-flex");
    updateAntiCheatBadge();

    renderExamWatermark(examState.student);
    armBackButtonGuard();

    const remain = Math.max(0, Math.ceil((examState.endTime - Date.now()) / 1000));
    examState.remainingSeconds = remain;
    updateTimerUI();

    if (remain <= 0) {
        showToast("หมดเวลาทำแบบทดสอบแล้ว ระบบกำลังส่งคำตอบเดิมอัตโนมัติ", "info");
        gradeAndSubmitExam("timeout");
        return true;
    }

    saveActiveSession();
    startTimer();
    requestWakeLock();
    startSplitScreenMonitor();
    evaluateSplitScreenState();
    requireFullscreenPrompt(false);
    showToast(`ตรวจพบการรีเฟรชหน้าจอ (ครั้งที่ ${examState.refreshCount}) — ระบบกู้คืนเวลาสอบและคำตอบเดิมให้แล้ว`, "error");
    return true;
}

/* -------------------------------------------------------------------------
   4. สร้างหน้าข้อสอบ สารบัญ และการเปลี่ยนหน้า
   ------------------------------------------------------------------------- */
function renderSubQuestionControl(sub, ringColorClass = "focus:ring-emerald-500") {
    if (sub.type === "select" && Array.isArray(sub.options)) {
        const order = examState.part2OptionOrders[sub.id];
        return `<select id="${escapeHTML(sub.id)}" onchange="handleAnswerChange()"
            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 ${ringColorClass}">
            ${buildSelectOptionsByOrder(sub.placeholder, sub.options, order)}
        </select>`;
    }
    const inputMode = sub.type === "number" ? 'inputmode="decimal"' : "";
    return `<input type="text" ${inputMode} id="${escapeHTML(sub.id)}" oninput="handleAnswerChange()"
        placeholder="${escapeHTML(sub.placeholder || "กรอกคำตอบ...")}"
        class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 ${ringColorClass}">`;
}

function renderPart2Card(q) {
    const qScore = getPart2QuestionScore(q);
    let bodyHTML = "";

    if (q.layout === "rows") {
        const rows = getPart2SubQuestions(q).map(sub => {
            const formattedLabel = escapeHTML(sub.label).replace(/ {2,}/g, (m) => "&nbsp;".repeat(m.length));
            const ctrl = sub.type === "select" && Array.isArray(sub.options)
                ? `<select id="${escapeHTML(sub.id)}" onchange="handleAnswerChange()" class="sm:col-span-7 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
                    ${buildSelectOptionsByOrder(sub.placeholder, sub.options, examState.part2OptionOrders[sub.id])}
                   </select>`
                : `<input type="text" ${sub.type === "number" ? 'inputmode="decimal"' : ""} id="${escapeHTML(sub.id)}" oninput="handleAnswerChange()" placeholder="${escapeHTML(sub.placeholder || "")}"
                    class="sm:col-span-7 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">`;
            return `<div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <span class="sm:col-span-5 text-sm font-semibold text-slate-800">${formattedLabel}</span>
                ${ctrl}
            </div>`;
        }).join("");

        bodyHTML = `
            <div class="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                ${q.sectionTitle ? `<p class="font-heading font-semibold text-sm text-slate-700">${escapeHTML(q.sectionTitle)}</p>` : ""}
                ${rows}
            </div>`;
    } else if (q.layout === "groups" && Array.isArray(q.groups)) {
        bodyHTML = q.groups.map(group => {
            const isBlue = group.theme === "blue";
            const boxCls = isBlue ? "bg-blue-50/50 border-blue-100" : "bg-emerald-50/50 border-emerald-100";
            const titleCls = isBlue ? "text-blue-900" : "text-emerald-900";
            const ringCls = isBlue ? "focus:ring-blue-500" : "focus:ring-emerald-500";

            const itemsHTML = (group.subQuestions || []).map(sub => {
                const ctrl = sub.type === "select" && Array.isArray(sub.options)
                    ? `<select id="${escapeHTML(sub.id)}" onchange="handleAnswerChange()" class="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 ${ringCls}">
                        ${buildSelectOptionsByOrder(sub.placeholder, sub.options, examState.part2OptionOrders[sub.id])}
                       </select>`
                    : `<input type="text" ${sub.type === "number" ? 'inputmode="decimal"' : ""} id="${escapeHTML(sub.id)}" oninput="handleAnswerChange()" placeholder="${escapeHTML(sub.placeholder || "")}"
                        class="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 ${ringCls}">`;
                return `<div class="flex items-center gap-2 bg-white p-3 rounded-xl border border-slate-200">
                    <span class="text-sm font-semibold text-slate-800 shrink-0">${escapeHTML(sub.label)}</span>
                    ${ctrl}
                </div>`;
            }).join("");

            return `
                <div class="${boxCls} border rounded-2xl p-4 space-y-3">
                    <p class="font-heading font-semibold text-sm ${titleCls}">${escapeHTML(group.title)}</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${itemsHTML}</div>
                </div>`;
        }).join("");
    } else {
        const fieldsHTML = getPart2SubQuestions(q).map(sub => `
            <div class="space-y-1.5">
                <label for="${escapeHTML(sub.id)}" class="block text-sm font-semibold text-slate-800">${escapeHTML(sub.label)}</label>
                ${renderSubQuestionControl(sub, "focus:ring-emerald-500")}
            </div>
        `).join("");

        bodyHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">${fieldsHTML}</div>`;
    }

    return `
        <article id="card-p2q${q.id}" class="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm scroll-mt-24 space-y-4">
            <div class="flex items-start gap-3">
                <span class="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-heading font-bold text-sm shrink-0">
                    ${escapeHTML(q.title || `ตอนที่ 2 ข้อ ${q.id}`)}
                </span>
                <div class="flex-1 min-w-0">
                    <p class="text-slate-900 font-medium text-base leading-relaxed">
                        ${escapeHTML(q.question)}
                        <span class="text-xs text-emerald-700 font-semibold ml-1">(${formatScore(qScore)} คะแนน)</span>
                    </p>
                    ${q.media || ""}
                </div>
            </div>
            ${bodyHTML}
        </article>
    `;
}

function renderExam(options = {}) {
    const preserveOrder = Boolean(options.preserveOrder);

    if (!preserveOrder) {
        examState.part1ChoiceOrders = {};
        examState.part2OptionOrders = {};
    }

    part1Questions.forEach((q) => {
        if (!Array.isArray(examState.part1ChoiceOrders[q.id]) || examState.part1ChoiceOrders[q.id].length !== q.options.length) {
            examState.part1ChoiceOrders[q.id] = shuffleArray(q.options.map((_, idx) => idx));
        }
    });

    part2Questions.forEach((q) => {
        getPart2SubQuestions(q).forEach((sub) => {
            if (sub.type === "select" && Array.isArray(sub.options)) {
                if (!Array.isArray(examState.part2OptionOrders[sub.id]) || examState.part2OptionOrders[sub.id].length !== sub.options.length) {
                    examState.part2OptionOrders[sub.id] = shuffleArray(sub.options.map((_, idx) => idx));
                }
            }
        });
    });

    const p1 = document.getElementById("part1Container");
    p1.innerHTML = part1Questions.map((q) => {
        const choiceOrder = examState.part1ChoiceOrders[q.id];
        const qScore = Number(q.score ?? 1);
        const choicesHTML = choiceOrder.map((origIdx, displayIdx) => `
            <label class="choice-card block cursor-pointer select-none">
                <input type="radio" name="q${q.id}" value="${origIdx}" class="sr-only" onchange="handleAnswerChange()">
                <div class="choice-box h-full rounded-2xl border-2 border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/70 p-3.5 transition flex ${q.isSvgChoices ? "flex-col items-center gap-2" : "items-center gap-3"}">
                    <span class="choice-badge w-7 h-7 rounded-full border border-slate-300 bg-slate-50 text-slate-700 font-heading font-bold text-xs flex items-center justify-center shrink-0">
                        ${displayIdx + 1}
                    </span>
                    <div class="${q.isSvgChoices ? "w-full flex justify-center" : "text-sm sm:text-base text-slate-800 font-medium"}">
                        ${q.isSvgChoices ? q.options[origIdx] : escapeHTML(q.options[origIdx])}
                    </div>
                </div>
            </label>
        `).join("");

        return `
            <article id="card-q${q.id}" class="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm scroll-mt-24 space-y-4">
                <div class="flex items-start gap-3">
                    <span class="w-9 h-9 rounded-xl bg-blue-100 text-blue-800 font-heading font-bold text-sm flex items-center justify-center shrink-0">
                        ${q.id}
                    </span>
                    <div class="flex-1 min-w-0">
                        <p class="text-slate-900 font-medium text-base leading-relaxed">
                            ${escapeHTML(q.question)}
                            <span class="text-xs text-blue-600 font-semibold ml-1">(${formatScore(qScore)} คะแนน)</span>
                        </p>
                        ${q.media || ""}
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    ${choicesHTML}
                </div>
            </article>
        `;
    }).join("");

    document.getElementById("part2Container").innerHTML = part2Questions.map(renderPart2Card).join("");

    buildNavigator();
    goToExamPage(0, { skipScroll: true });
}

function handleAnswerChange() {
    updateProgress();
    saveActiveSession();
}

function buildNavigator() {
    const nav = document.getElementById("questionNavigator");
    let html = "";
    part1Questions.forEach((q) => {
        html += `<button type="button" id="nav-q${q.id}" onclick="scrollToCard('card-q${q.id}')"
            class="w-8 h-8 rounded-lg text-xs font-heading font-semibold border border-slate-200 bg-slate-100 text-slate-600 hover:border-blue-400 transition">
            ${q.id}
        </button>`;
    });
    part2Questions.forEach((q) => {
        html += `<button type="button" id="nav-p2q${q.id}" onclick="scrollToCard('card-p2q${q.id}')"
            class="px-2 h-8 rounded-lg text-xs font-heading font-semibold border border-slate-200 bg-slate-100 text-slate-600 hover:border-emerald-400 transition">
            อ.${q.id}
        </button>`;
    });
    nav.innerHTML = html;
}

function getPageIndexForCard(cardId) {
    const idx = EXAM_PAGES.findIndex(page => page.cardIds.includes(cardId));
    return idx >= 0 ? idx : 0;
}

function isExamPageComplete(pageIndex) {
    const page = EXAM_PAGES[pageIndex];
    if (!page) return false;
    const p1Ok = page.qNums.every(qId => document.querySelector(`input[name="q${qId}"]:checked`) !== null);
    const p2Ok = page.p2Nums.every(qId => isPart2Complete(qId));
    return p1Ok && p2Ok;
}

function goToExamPage(pageIndex, options = {}) {
    if (EXAM_PAGES.length === 0) return;
    const clampedIndex = Math.max(0, Math.min(EXAM_PAGES.length - 1, pageIndex));
    examState.currentPage = clampedIndex;
    const activePage = EXAM_PAGES[clampedIndex];
    const isLastPage = clampedIndex === EXAM_PAGES.length - 1;

    const part1Header = document.getElementById("part1Header");
    const part1Container = document.getElementById("part1Container");
    const part2Header = document.getElementById("part2Header");
    const part2Container = document.getElementById("part2Container");

    if (activePage.part === 1) {
        part1Header.classList.remove("hidden");
        part1Container.classList.remove("hidden");
        part2Header.classList.add("hidden");
        part2Container.classList.add("hidden");
    } else {
        part1Header.classList.add("hidden");
        part1Container.classList.add("hidden");
        part2Header.classList.remove("hidden");
        part2Container.classList.remove("hidden");
    }

    EXAM_PAGES.forEach((page, idx) => {
        page.cardIds.forEach((cardId) => {
            const cardEl = document.getElementById(cardId);
            if (!cardEl) return;
            cardEl.classList.toggle("hidden", idx !== clampedIndex);
        });
    });

    document.getElementById("currentPageBadge").textContent =
        `หน้า ${clampedIndex + 1} / ${EXAM_PAGES.length} • ${activePage.title}`;
    document.getElementById("paginationSummaryText").textContent =
        `หน้า ${clampedIndex + 1} จาก ${EXAM_PAGES.length} • ${activePage.title}`;

    document.getElementById("prevPageBtn").disabled = clampedIndex === 0;
    document.getElementById("nextPageBtn").classList.toggle("hidden", isLastPage);
    document.getElementById("lastPageReviewHintBtn").classList.toggle("hidden", !isLastPage);
    document.getElementById("quickSubmitWrap").classList.toggle("hidden", isLastPage);
    document.getElementById("submitExamCard").classList.toggle("hidden", !isLastPage);

    updateProgress();
    if (examState.isExamActive && !examState.submitted) {
        saveActiveSession();
    }

    if (!options.skipScroll) {
        if (options.targetCardId) {
            const targetEl = document.getElementById(options.targetCardId);
            if (targetEl) {
                targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
                return;
            }
        }
        const headerEl = activePage.part === 1 ? part1Header : part2Header;
        if (headerEl) {
            headerEl.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    }
}

function goToPrevPage() {
    if (examState.currentPage > 0) goToExamPage(examState.currentPage - 1);
}

function goToNextPage() {
    if (examState.currentPage < EXAM_PAGES.length - 1) goToExamPage(examState.currentPage + 1);
}

function updatePageButtonsUI() {
    const container = document.getElementById("pageNumberButtons");
    if (!container) return;

    container.innerHTML = EXAM_PAGES.map((page, idx) => {
        const isActive = idx === examState.currentPage;
        const isComplete = isExamPageComplete(idx);
        let btnClass = "border-slate-200 bg-white text-slate-600 hover:border-blue-400";

        if (isActive) {
            btnClass = page.part === 2
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                : "border-blue-600 bg-blue-600 text-white shadow-sm";
        } else if (isComplete) {
            btnClass = "border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-500";
        }

        return `<button type="button" onclick="goToExamPage(${idx})" title="${escapeHTML(page.title)}"
            class="min-w-[2.1rem] h-8 px-2 rounded-xl text-xs font-heading font-bold border transition ${btnClass}">
            ${idx + 1}
        </button>`;
    }).join("");
}

function scrollToCard(cardId) {
    const targetPage = getPageIndexForCard(cardId);
    if (targetPage !== examState.currentPage) {
        goToExamPage(targetPage, { targetCardId: cardId });
        return;
    }
    const el = document.getElementById(cardId);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function isPart2Complete(qId) {
    const q = part2Questions.find(item => item.id === qId);
    if (!q) return false;
    return getPart2SubQuestions(q).every(sub => {
        const el = document.getElementById(sub.id);
        return el && el.value.trim() !== "";
    });
}

function updateProgress() {
    let done = 0;
    const activePage = EXAM_PAGES[examState.currentPage] || { qNums: [], p2Nums: [] };

    part1Questions.forEach((q) => {
        const answered = document.querySelector(`input[name="q${q.id}"]:checked`) !== null;
        const btn = document.getElementById(`nav-q${q.id}`);
        if (!btn) return;
        const ringClass = activePage.qNums.includes(q.id) ? " ring-2 ring-indigo-500 ring-offset-1" : "";

        if (answered) {
            done++;
            btn.className = `w-8 h-8 rounded-lg text-xs font-heading font-semibold border border-blue-600 bg-blue-600 text-white transition${ringClass}`;
        } else {
            btn.className = `w-8 h-8 rounded-lg text-xs font-heading font-semibold border border-slate-200 bg-slate-100 text-slate-600 hover:border-blue-400 transition${ringClass}`;
        }
    });

    part2Questions.forEach((q) => {
        const ok = isPart2Complete(q.id);
        const btn = document.getElementById(`nav-p2q${q.id}`);
        if (!btn) return;
        const ringClass = activePage.p2Nums.includes(q.id) ? " ring-2 ring-indigo-500 ring-offset-1" : "";

        if (ok) {
            done++;
            btn.className = `px-2 h-8 rounded-lg text-xs font-heading font-semibold border border-emerald-600 bg-emerald-600 text-white transition${ringClass}`;
        } else {
            btn.className = `px-2 h-8 rounded-lg text-xs font-heading font-semibold border border-slate-200 bg-slate-100 text-slate-600 hover:border-emerald-400 transition${ringClass}`;
        }
    });

    const pct = TOTAL_QUESTIONS_COUNT > 0 ? Math.round((done / TOTAL_QUESTIONS_COUNT) * 100) : 0;
    document.getElementById("progressCountText").textContent = `${done} / ${TOTAL_QUESTIONS_COUNT} ข้อ`;
    document.getElementById("progressBarFill").style.width = `${pct}%`;
    updatePageButtonsUI();
    updateSubmitButtonsState();
}

function getMissingQuestions() {
    const missingP1 = part1Questions
        .filter(q => !document.querySelector(`input[name="q${q.id}"]:checked`))
        .map(q => q.id);
    const missingP2 = part2Questions
        .filter(q => !isPart2Complete(q.id))
        .map(q => q.id);
    return {
        missingP1,
        missingP2,
        totalMissing: missingP1.length + missingP2.length
    };
}

function updateSubmitButtonsState() {
    const { missingP1, missingP2, totalMissing } = getMissingQuestions();
    const isComplete = totalMissing === 0;

    const mainBtn = document.getElementById("mainSubmitBtn");
    const mainBtnText = document.getElementById("mainSubmitBtnText");
    const quickBtn = document.getElementById("quickSubmitBtn");
    const quickStatus = document.getElementById("quickSubmitStatusText");
    const missingNotice = document.getElementById("submitMissingNotice");
    const submitCard = document.getElementById("submitExamCard");

    if (mainBtn) mainBtn.disabled = !isComplete;
    if (quickBtn) quickBtn.disabled = !isComplete;

    if (submitCard) {
        submitCard.classList.toggle("border-emerald-200", isComplete);
        submitCard.classList.toggle("border-slate-200", !isComplete);
    }

    if (isComplete) {
        if (mainBtnText) mainBtnText.textContent = "ส่งคำตอบและตรวจคะแนน";
        if (quickStatus) {
            quickStatus.textContent = `ตอบครบทั้ง ${TOTAL_QUESTIONS_COUNT} ข้อแล้ว สามารถกดส่งคำตอบได้ทันที`;
            quickStatus.className = "text-emerald-700 font-semibold";
        }
        if (missingNotice) missingNotice.classList.add("hidden");
    } else {
        if (mainBtnText) mainBtnText.textContent = `ส่งคำตอบและตรวจคะแนน (เหลืออีก ${totalMissing} ข้อ)`;
        if (quickStatus) {
            quickStatus.textContent = `ต้องตอบให้ครบทุกข้อจึงจะกดส่งได้ (ยังเหลืออีก ${totalMissing} ข้อ)`;
            quickStatus.className = "text-amber-700 font-medium";
        }
        if (missingNotice) {
            const missingBtns = [
                ...missingP1.map(id => `<button type="button" onclick="scrollToCard('card-q${id}')" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold transition">ข้อ ${id}</button>`),
                ...missingP2.map(id => `<button type="button" onclick="scrollToCard('card-p2q${id}')" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold transition">ตอนที่ 2 ข้อ ${id}</button>`)
            ];
            missingNotice.innerHTML = `<p class="font-semibold mb-2">ยังตอบไม่ครบอีก ${totalMissing} ข้อ (คลิกหมายเลขข้อเพื่อย้อนกลับไปตอบ):</p><div class="flex flex-wrap justify-center gap-1.5">${missingBtns.join("")}</div>`;
            missingNotice.classList.remove("hidden");
        }
    }
}

/* -------------------------------------------------------------------------
   5. เริ่มสอบ, ตัวจับเวลา และการยืนยันส่งข้อสอบ
   ------------------------------------------------------------------------- */
function startExam(event) {
    event.preventDefault();
    const name = document.getElementById("studentName").value.trim();
    const className = document.getElementById("studentClass").value;
    const number = document.getElementById("studentNumber").value.trim();

    if (!name || !className || !number) {
        showToast("กรุณากรอกชื่อ ชั้น และเลขที่ให้ครบถ้วน", "error");
        return;
    }

    examState.student = { name, className, number };
    examState.startTime = Date.now();
    examState.endTime = examState.startTime + (EXAM_DURATION_SECONDS * 1000);
    examState.remainingSeconds = EXAM_DURATION_SECONDS;
    examState.submitted = false;
    examState.isExamActive = true;
    examState.currentPage = 0;
    examState.switchCount = 0;
    examState.refreshCount = 0;
    examState.switchLogs = [];
    examState.isAwayFromExam = false;
    examState.awayViolationRecorded = false;
    examState.pendingLeaveReason = "";
    examState.pendingLeaveTimeStr = "";
    examState.pendingWarningReturn = false;
    examState.pendingTerminatedModal = false;
    examState.lastSwitchTimestamp = 0;
    clearAwayTimers();
    examState.awayStartTime = null;
    examState.activeLogIndex = -1;
    stopSplitScreenMonitor();
    clearFullscreenGuard();
    examState.orientationCooldownUntil = 0;
    examState.lastOrientationAngle = getScreenOrientationAngle();
    examState.baselineViewport = {
        w: window.innerWidth,
        h: window.innerHeight,
        area: window.innerWidth * window.innerHeight,
        outerW: window.outerWidth || window.innerWidth,
        outerH: window.outerHeight || window.innerHeight,
        dpr: window.devicePixelRatio || 1,
        isLandscape: window.innerWidth >= window.innerHeight
    };
    examState.submitReason = "normal";

    renderExam({ preserveOrder: false });
    updateProgress();
    saveActiveSession();
    armBackButtonGuard();

    document.getElementById("displayStudentName").textContent = name;
    document.getElementById("displayStudentMeta").textContent = `ชั้น ${className} • เลขที่ ${number}`;

    document.getElementById("introSection").classList.add("hidden");
    document.getElementById("examSection").classList.remove("hidden");
    document.getElementById("timerBadge").classList.remove("hidden");
    document.getElementById("timerBadge").classList.add("inline-flex");
    document.getElementById("antiCheatBadge").classList.remove("hidden");
    document.getElementById("antiCheatBadge").classList.add("inline-flex");
    updateAntiCheatBadge();

    renderExamWatermark(examState.student);
    startTimer();
    requestWakeLock();
    startSplitScreenMonitor();
    enterExamFullscreen();
    evaluateSplitScreenState();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function startTimer() {
    clearInterval(examState.timerInterval);
    updateTimerUI();
    examState.timerInterval = setInterval(() => {
        if (!examState.isExamActive || examState.submitted) {
            clearInterval(examState.timerInterval);
            return;
        }
        const remain = Math.max(0, Math.ceil((examState.endTime - Date.now()) / 1000));
        examState.remainingSeconds = remain;
        updateTimerUI();
        if (remain <= 0) {
            clearInterval(examState.timerInterval);
            showToast("หมดเวลาทำแบบทดสอบ ระบบกำลังส่งคำตอบอัตโนมัติ", "info");
            gradeAndSubmitExam("timeout");
        }
    }, 500);
}

function updateTimerUI() {
    const m = Math.floor(Math.max(0, examState.remainingSeconds) / 60);
    const s = Math.max(0, examState.remainingSeconds) % 60;
    document.getElementById("timerText").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

    const badge = document.getElementById("timerBadge");
    if (examState.remainingSeconds <= 300) {
        badge.classList.remove("bg-amber-50", "border-amber-200", "text-amber-800");
        badge.classList.add("bg-rose-50", "border-rose-300", "text-rose-700");
    } else {
        badge.classList.remove("bg-rose-50", "border-rose-300", "text-rose-700");
        badge.classList.add("bg-amber-50", "border-amber-200", "text-amber-800");
    }
}

function openSubmitConfirmModal() {
    const { missingP1, missingP2, totalMissing } = getMissingQuestions();
    if (totalMissing > 0) {
        showToast(`กรุณาตอบคำตอบให้ครบทุกข้อก่อนส่ง (ยังเหลืออีก ${totalMissing} ข้อ)`, "error");
        const firstMissingCard = missingP1.length > 0 ? `card-q${missingP1[0]}` : `card-p2q${missingP2[0]}`;
        scrollToCard(firstMissingCard);
        return;
    }

    document.getElementById("submitConfirmMsg").textContent =
        `ผู้เข้าสอบ: ${examState.student.name} (${examState.student.className} เลขที่ ${examState.student.number}) ตอบครบทั้ง ${TOTAL_QUESTIONS_COUNT} ข้อเรียบร้อยแล้ว ต้องการส่งคำตอบและตรวจคะแนนเลยหรือไม่?`;
    document.getElementById("unansweredWarning").classList.add("hidden");
    document.getElementById("submitConfirmModal").classList.remove("hidden");
}

function closeSubmitConfirmModal() {
    document.getElementById("submitConfirmModal").classList.add("hidden");
}

function confirmSubmitExam() {
    const { totalMissing } = getMissingQuestions();
    if (totalMissing > 0) {
        closeSubmitConfirmModal();
        showToast(`กรุณาตอบคำตอบให้ครบทุกข้อก่อนส่ง (ยังเหลืออีก ${totalMissing} ข้อ)`, "error");
        return;
    }
    closeSubmitConfirmModal();
    gradeAndSubmitExam("normal");
}

/* -------------------------------------------------------------------------
   6. ตรวจคะแนนอัตโนมัติ แสดงสรุปผล และแสดงหน้าเฉลย
   ------------------------------------------------------------------------- */
function checkPart2SubAnswer(sub, userVal) {
    if (userVal === "") return false;
    if (sub.type === "number") {
        const num = normalizeNum(userVal);
        if (isNaN(num)) return false;
        const tol = sub.tolerance !== undefined ? Number(sub.tolerance) : 0.0001;
        return Math.abs(num - Number(sub.answer)) <= tol;
    }
    return userVal === String(sub.answer);
}

function getPart2UserDisplay(sub, userVal) {
    if (!userVal) return "";
    if (sub.type === "select" && Array.isArray(sub.options)) {
        const matched = sub.options.find(opt => String(opt.value) === userVal);
        if (matched) return matched.label;
    }
    return userVal;
}

function gradeAndSubmitExam(reason = "normal") {
    if (examState.submitted) return;
    examState.submitted = true;
    examState.isExamActive = false;
    examState.submitReason = reason;
    clearInterval(examState.timerInterval);
    clearAwayTimers();
    stopSplitScreenMonitor();
    clearFullscreenGuard();
    exitExamFullscreen();
    releaseWakeLock();
    clearExamWatermark();
    clearActiveSession();
    clearPrivacyShieldTimer();
    setPrivacyShieldVisible(false);
    closeSubmitConfirmModal();

    const usedSec = Math.max(1, Math.min(EXAM_DURATION_SECONDS, Math.round((Date.now() - examState.startTime) / 1000)));
    const usedM = Math.floor(usedSec / 60);
    const usedS = usedSec % 60;
    const timeUsedStr = `${String(usedM).padStart(2, "0")}:${String(usedS).padStart(2, "0")}`;

    let part1Correct = 0;
    let part1ScoreRaw = 0;
    const answersCompact = [];
    const part1Review = [];

    part1Questions.forEach((q) => {
        const selectedEl = document.querySelector(`input[name="q${q.id}"]:checked`);
        const userVal = selectedEl ? Number(selectedEl.value) : null;
        const isCorrect = userVal === q.answer;
        const qScore = Number(q.score ?? 1);
        if (isCorrect) {
            part1Correct++;
            part1ScoreRaw += qScore;
        }

        const choiceOrder = (examState.part1ChoiceOrders[q.id] || q.options.map((_, i) => i)).slice();
        answersCompact.push(`Q${q.id}:${userVal !== null ? userVal + 1 : "-"}${isCorrect ? "✓" : "✗"}`);
        part1Review.push({ questionObj: q, userVal, correctVal: q.answer, choiceOrder, score: qScore, isCorrect });
    });
    const part1Score = Number(part1ScoreRaw.toFixed(2));

    let part2ScoreRaw = 0;
    let part2CorrectCount = 0;
    const part2Review = [];

    part2Questions.forEach((q) => {
        getPart2SubQuestions(q).forEach((sub) => {
            const el = document.getElementById(sub.id);
            const userVal = el ? el.value.trim() : "";
            const ok = checkPart2SubAnswer(sub, userVal);
            const pts = Number(sub.pts || 0);
            if (ok) {
                part2ScoreRaw += pts;
                part2CorrectCount++;
            }
            answersCompact.push(`${sub.id}:${userVal || "-"}${ok ? "✓" : "✗"}`);
            part2Review.push({
                label: sub.reviewLabel || sub.label,
                userDisplay: getPart2UserDisplay(sub, userVal),
                expectedText: sub.expectedText || String(sub.answer),
                pts,
                isCorrect: ok
            });
        });
    });

    const part2Score = Number(part2ScoreRaw.toFixed(2));
    const totalScore = Number((part1Score + part2Score).toFixed(2));

    examState.reviewUnlocked = false;
    examState.lastReviewData = { part1: part1Review, part2: part2Review, part1Score, part2Score };
    document.getElementById("reviewSection").classList.add("hidden");

    document.getElementById("resStudentSummary").textContent =
        `${examState.student.name} • ชั้น ${examState.student.className} • เลขที่ ${examState.student.number}`;
    document.getElementById("resTotalScore").textContent = formatScore(totalScore);
    document.getElementById("resPart1Score").textContent = `${formatScore(part1Score)} / ${formatScore(PART1_MAX_SCORE)}`;
    document.getElementById("resPart1Detail").textContent = `ถูก ${part1Correct} / ${part1Questions.length} ข้อ`;
    document.getElementById("resPart2Score").textContent = `${formatScore(part2Score)} / ${formatScore(PART2_MAX_SCORE)}`;
    document.getElementById("resPart2Detail").textContent = `ถูก ${part2CorrectCount} / ${PART2_SUB_COUNT} ข้อย่อย`;
    document.getElementById("resTimeUsed").textContent = timeUsedStr;

    const pct = TOTAL_MAX_SCORE > 0 ? (totalScore / TOTAL_MAX_SCORE) * 100 : 0;
    const gradeBadge = document.getElementById("resGradeBadge");
    if (pct >= 80) {
        gradeBadge.className = "inline-block mt-3 px-4 py-1.5 rounded-full text-sm font-semibold bg-emerald-100 text-emerald-800";
        gradeBadge.textContent = `ยอดเยี่ยม! (${pct.toFixed(1)}%)`;
    } else if (pct >= 60) {
        gradeBadge.className = "inline-block mt-3 px-4 py-1.5 rounded-full text-sm font-semibold bg-blue-100 text-blue-800";
        gradeBadge.textContent = `ดีมาก (${pct.toFixed(1)}%)`;
    } else if (pct >= 50) {
        gradeBadge.className = "inline-block mt-3 px-4 py-1.5 rounded-full text-sm font-semibold bg-amber-100 text-amber-800";
        gradeBadge.textContent = `ผ่านเกณฑ์ (${pct.toFixed(1)}%)`;
    } else {
        gradeBadge.className = "inline-block mt-3 px-4 py-1.5 rounded-full text-sm font-semibold bg-rose-100 text-rose-800";
        gradeBadge.textContent = `ควรทบทวนเพิ่มเติม (${pct.toFixed(1)}%)`;
    }

    document.getElementById("examSection").classList.add("hidden");
    document.getElementById("timerBadge").classList.add("hidden");
    document.getElementById("timerBadge").classList.remove("inline-flex");
    document.getElementById("antiCheatBadge").classList.add("hidden");
    document.getElementById("antiCheatBadge").classList.remove("inline-flex");
    document.getElementById("resultSection").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });

    const behavior = buildBehaviorSummary(reason);
    const behBox = document.getElementById("resBehaviorBox");
    const behIcon = document.getElementById("resBehaviorIcon");
    const behTitle = document.getElementById("resBehaviorTitle");
    const behDetail = document.getElementById("resBehaviorDetail");

    const switchDetailText = examState.switchLogs.length > 0
        ? `เวลาที่ตรวจพบ: ${examState.switchLogs.map(l => `ครั้งที่ ${l.count} เวลา ${l.time} น.${l.durationSec !== null ? ` (นาน ${l.durationSec} วินาที)` : ""}`).join(" • ")}`
        : "";
    const refreshDetailText = examState.refreshCount > 0
        ? `มีการรีเฟรชหน้าจอระหว่างสอบจำนวน ${examState.refreshCount} ครั้ง`
        : "";

    if (behavior.level === "danger") {
        behBox.className = "rounded-2xl p-4 border flex items-start gap-3 bg-rose-50 border-rose-200 text-rose-900";
        behIcon.innerHTML = `<svg class="w-5 h-5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`;
        behTitle.textContent = `พฤติกรรมการสอบ: ${behavior.statusText}`;
        behDetail.textContent = [switchDetailText, refreshDetailText].filter(Boolean).join(" | ");
    } else if (behavior.level === "warning") {
        behBox.className = "rounded-2xl p-4 border flex items-start gap-3 bg-amber-50 border-amber-200 text-amber-900";
        behIcon.innerHTML = `<svg class="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
        behTitle.textContent = `พฤติกรรมการสอบ: ${behavior.statusText}`;
        behDetail.textContent = [switchDetailText, refreshDetailText].filter(Boolean).join(" | ");
    } else {
        behBox.className = "rounded-2xl p-4 border flex items-start gap-3 bg-emerald-50 border-emerald-200 text-emerald-900";
        behIcon.innerHTML = `<svg class="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
        behTitle.textContent = `พฤติกรรมการสอบ: ${behavior.statusText}`;
        behDetail.textContent = "ผู้เข้าสอบทำแบบทดสอบอยู่ภายในหน้าจอสอบตลอดเวลา";
    }

    const payload = {
        spreadsheetId: TARGET_SPREADSHEET_ID,
        name: examState.student.name,
        className: examState.student.className,
        number: examState.student.number,
        part1Correct: `${part1Correct}/${part1Questions.length}`,
        part1Score: part1Score,
        part2Score: part2Score,
        totalScore: totalScore,
        timeUsed: timeUsedStr,
        behaviorStatus: behavior.statusText,
        switchCount: examState.switchCount,
        refreshCount: examState.refreshCount,
        answersSummary: `[พฤติกรรม: ${behavior.shortTag}] ${answersCompact.join(" | ")}`
    };

    examState.lastPayload = payload;
    sendScoreToGoogleSheet(payload);
}

function getChoiceDisplayHTML(q, origIdx, choiceOrder = null) {
    if (origIdx === null || origIdx === undefined || origIdx < 0) {
        return `<span class="text-slate-400 italic">ไม่ได้เลือกคำตอบ</span>`;
    }
    const displayNum = Array.isArray(choiceOrder)
        ? (choiceOrder.indexOf(origIdx) >= 0 ? choiceOrder.indexOf(origIdx) + 1 : origIdx + 1)
        : (origIdx + 1);
    const rawOpt = q.options[origIdx];
    if (q.isSvgChoices) {
        return `<div class="inline-flex flex-col items-start gap-1">
            <span class="font-semibold text-xs text-slate-600">ตัวเลือกที่ ${displayNum}</span>
            <div class="bg-white border border-slate-200 rounded-xl p-1.5 max-w-[160px]">${rawOpt}</div>
        </div>`;
    }
    return `<span><strong>ตัวเลือก ${displayNum}:</strong> ${escapeHTML(rawOpt)}</span>`;
}

function lockAndHideReview() {
    examState.reviewUnlocked = false;
    document.getElementById("reviewSection").classList.add("hidden");
}

function renderMasterAnswerKey() {
    document.getElementById("reviewSectionSubtitle").textContent = "เฉลยคำตอบฉบับครูผู้สอน (ยังไม่มีข้อมูลการส่งข้อสอบของนักเรียน)";
    document.getElementById("reviewPart1Badge").textContent = `เต็ม ${formatScore(PART1_MAX_SCORE)} คะแนน`;
    document.getElementById("reviewPart2Badge").textContent = `เต็ม ${formatScore(PART2_MAX_SCORE)} คะแนน`;

    document.getElementById("reviewPart1List").innerHTML = part1Questions.map((q) => `
        <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <p class="text-sm font-semibold text-slate-900 leading-relaxed">
                <span class="text-blue-700 mr-1">ข้อ ${q.id}.</span> ${escapeHTML(q.question)}
            </p>
            <div class="bg-white border border-emerald-200 rounded-xl p-3 text-xs sm:text-sm text-emerald-900">
                <p class="text-xs font-semibold text-emerald-700 mb-1">เฉลยที่ถูกต้อง:</p>
                ${getChoiceDisplayHTML(q, q.answer)}
            </div>
        </div>
    `).join("");

    const allPart2Subs = part2Questions.reduce((acc, q) => acc.concat(getPart2SubQuestions(q)), []);
    document.getElementById("reviewPart2List").innerHTML = allPart2Subs.map((sub) => `
        <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span class="font-semibold text-slate-900">${escapeHTML(sub.reviewLabel || sub.label)} (${formatScore(sub.pts)} คะแนน)</span>
            <span class="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">เฉลย: ${escapeHTML(sub.expectedText || String(sub.answer))}</span>
        </div>
    `).join("");
}

function renderReviewDetails() {
    const data = examState.lastReviewData;
    if (!data) return;

    document.getElementById("reviewSectionSubtitle").textContent =
        `รายละเอียดการตรวจคำตอบของ ${examState.student.name} (${examState.student.className} เลขที่ ${examState.student.number})`;
    document.getElementById("reviewPart1Badge").textContent = `ได้ ${formatScore(data.part1Score)} / ${formatScore(PART1_MAX_SCORE)} คะแนน`;
    document.getElementById("reviewPart2Badge").textContent = `ได้ ${formatScore(data.part2Score)} / ${formatScore(PART2_MAX_SCORE)} คะแนน`;

    document.getElementById("reviewPart1List").innerHTML = data.part1.map((item) => {
        const q = item.questionObj;
        const cardStyle = item.isCorrect ? "border-emerald-200 bg-emerald-50/40" : "border-rose-200 bg-rose-50/40";
        const badgeStyle = item.isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800";
        const badgeText = item.isCorrect ? `ถูกต้อง (+${formatScore(item.score)} คะแนน)` : "ไม่ถูกต้อง (0 คะแนน)";

        return `
            <div class="rounded-2xl border ${cardStyle} p-4 space-y-2.5">
                <div class="flex flex-wrap items-start justify-between gap-2">
                    <p class="text-sm font-semibold text-slate-900 leading-relaxed">
                        <span class="text-blue-700 mr-1">ข้อ ${q.id}.</span> ${escapeHTML(q.question)}
                    </p>
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${badgeStyle}">${badgeText}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                    <div class="bg-white/90 border border-slate-200 rounded-xl p-3">
                        <p class="text-xs font-semibold text-slate-500 mb-1">คำตอบที่เลือก:</p>
                        <div class="${item.isCorrect ? "text-emerald-800" : "text-rose-700"}">
                            ${getChoiceDisplayHTML(q, item.userVal, item.choiceOrder)}
                        </div>
                    </div>
                    <div class="bg-white/90 border border-emerald-200 rounded-xl p-3">
                        <p class="text-xs font-semibold text-emerald-700 mb-1">เฉลยที่ถูกต้อง:</p>
                        <div class="text-emerald-900">
                            ${getChoiceDisplayHTML(q, item.correctVal, item.choiceOrder)}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join("");

    document.getElementById("reviewPart2List").innerHTML = data.part2.map((item) => {
        const cardStyle = item.isCorrect ? "border-emerald-200 bg-emerald-50/40" : "border-rose-200 bg-rose-50/40";
        const badgeStyle = item.isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800";
        const badgeText = item.isCorrect ? `ถูกต้อง (+${formatScore(item.pts)} คะแนน)` : "ไม่ถูกต้อง (0 คะแนน)";

        return `
            <div class="rounded-2xl border ${cardStyle} p-4 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="text-sm font-semibold text-slate-900">${escapeHTML(item.label)}</p>
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${badgeStyle}">${badgeText}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                    <div class="bg-white/90 border border-slate-200 rounded-xl p-2.5">
                        <span class="text-slate-500 font-medium">คำตอบของนักเรียน: </span>
                        <span class="font-semibold ${item.isCorrect ? "text-emerald-800" : "text-rose-700"}">
                            ${item.userDisplay ? escapeHTML(item.userDisplay) : '<span class="text-slate-400 italic font-normal">ไม่ได้ตอบ</span>'}
                        </span>
                    </div>
                    <div class="bg-white/90 border border-emerald-200 rounded-xl p-2.5">
                        <span class="text-emerald-700 font-medium">เฉลย: </span>
                        <span class="font-semibold text-emerald-900">${escapeHTML(item.expectedText)}</span>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

function resetExam() {
    clearInterval(examState.timerInterval);
    clearActiveSession();
    examState.submitted = false;
    examState.isExamActive = false;
    examState.currentPage = 0;
    examState.switchCount = 0;
    examState.refreshCount = 0;
    examState.switchLogs = [];
    examState.isAwayFromExam = false;
    examState.awayViolationRecorded = false;
    examState.pendingLeaveReason = "";
    examState.pendingLeaveTimeStr = "";
    examState.pendingWarningReturn = false;
    examState.pendingTerminatedModal = false;
    examState.lastSwitchTimestamp = 0;
    clearAwayTimers();
    examState.awayStartTime = null;
    examState.activeLogIndex = -1;
    stopSplitScreenMonitor();
    clearFullscreenGuard();
    exitExamFullscreen();
    examState.lastOrientationAngle = getScreenOrientationAngle();
    examState.baselineViewport = null;
    releaseWakeLock();
    clearExamWatermark();
    clearPrivacyShieldTimer();
    setPrivacyShieldVisible(false);
    examState.submitReason = "normal";
    examState.lastPayload = null;
    examState.lastReviewData = null;
    examState.reviewUnlocked = false;
    closeAntiCheatModal();
    document.getElementById("timerBadge").classList.add("hidden");
    document.getElementById("timerBadge").classList.remove("inline-flex");
    document.getElementById("antiCheatBadge").classList.add("hidden");
    document.getElementById("antiCheatBadge").classList.remove("inline-flex");
    document.getElementById("reviewSection").classList.add("hidden");
    document.getElementById("examSection").classList.add("hidden");
    document.getElementById("resultSection").classList.add("hidden");
    document.getElementById("introSection").classList.remove("hidden");
    document.getElementById("studentForm").reset();
    renderExam({ preserveOrder: false });
    updateProgress();
}

/* -------------------------------------------------------------------------
   7. หน้าจอปิดระบบสอบ และเริ่มต้นระบบเมื่อโหลดหน้าเว็บเสร็จ
   ------------------------------------------------------------------------- */
function showExamClosedScreen() {
    document.getElementById("introSection").classList.add("hidden");
    document.getElementById("examSection").classList.add("hidden");
    document.getElementById("resultSection").classList.add("hidden");
    document.getElementById("timerBadge").classList.add("hidden");
    document.getElementById("antiCheatBadge").classList.add("hidden");

    document.getElementById("closedExamTitle").textContent =
        CONFIG.subjectTitle || CONFIG.examTitle || "ยังไม่เปิดให้ทำแบบทดสอบ";
    document.getElementById("closedExamMessage").textContent =
        CONFIG.closedMessage || "ขณะนี้ระบบปิดรับการทำแบบทดสอบแล้ว กรุณารอคำสั่งจากครูผู้สอน";
    document.getElementById("examClosedSection").classList.remove("hidden");
}

window.addEventListener("DOMContentLoaded", () => {
    if (!EXAM_DATA || !EXAM_DATA.config) {
        document.getElementById("introSection").classList.add("hidden");
        document.getElementById("missingDataError").classList.remove("hidden");
        return;
    }

    hydrateExamMetadata();
    updateIntroSheetStatus();

    // ตรวจสอบสวิตช์เปิด-ปิดข้อสอบ (เมนูลับครูที่แตะโลโก้ 3 ครั้งยังใช้งานได้ปกติ)
    if (CONFIG.isExamOpen === false) {
        showExamClosedScreen();
        return;
    }

    initAntiCheatListeners();
    initScreenshotProtection();
    initRefreshProtection();

    const resumed = tryResumeActiveSession();
    if (!resumed) {
        renderExam({ preserveOrder: false });
        updateProgress();
    }
});
