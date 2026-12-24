/* =========================================================================
   js/anti-cheat.js
   ระบบป้องกันการทุจริต: กันรีเฟรช/ปุ่มย้อนกลับ, สลับแท็บ/สลับแอป,
   แบ่งหน้าจอ (Split-Screen/Floating Window), Wake Lock, กันแคปจอ และลายน้ำ
   ========================================================================= */

/* -------------------------------------------------------------------------
   1. ป้องกันการรีเฟรชหน้าจอ ปุ่มย้อนกลับ และ Pull-to-Refresh
   ------------------------------------------------------------------------- */
function armBackButtonGuard() {
    try {
        history.pushState({ examGuard: true }, "", window.location.href);
    } catch (_) {}
}

function initRefreshProtection() {
    window.addEventListener("beforeunload", (e) => {
        if (!examState.isExamActive || examState.submitted) return;
        saveActiveSession();
        e.preventDefault();
        e.returnValue = "";
        return "";
    });

    window.addEventListener("pagehide", () => {
        if (examState.isExamActive && !examState.submitted) {
            saveActiveSession();
        }
    });

    window.addEventListener("keydown", (e) => {
        if (!examState.isExamActive || examState.submitted) return;
        const key = (e.key || "").toLowerCase();
        const isF5 = e.key === "F5" || e.keyCode === 116;
        const isReloadCombo = (e.ctrlKey || e.metaKey) && key === "r";

        if (isF5 || isReloadCombo) {
            e.preventDefault();
            e.stopPropagation();
            showToast("ไม่อนุญาตให้รีเฟรชหน้าจอขณะทำแบบทดสอบ", "error");
        }
    }, { capture: true });

    window.addEventListener("popstate", () => {
        if (!examState.isExamActive || examState.submitted) return;
        armBackButtonGuard();
        showToast("ไม่อนุญาตให้กดย้อนกลับขณะทำแบบทดสอบ", "error");
    });

    let touchStartY = 0;
    let touchStartX = 0;
    window.addEventListener("touchstart", (e) => {
        if (!examState.isExamActive || examState.submitted || e.touches.length !== 1) return;
        touchStartY = e.touches[0].clientY;
        touchStartX = e.touches[0].clientX;
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
        if (!examState.isExamActive || examState.submitted || e.touches.length !== 1) return;
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        if (scrollTop > 0) return;

        const deltaY = e.touches[0].clientY - touchStartY;
        const deltaX = e.touches[0].clientX - touchStartX;

        if (deltaY > 12 && Math.abs(deltaY) > Math.abs(deltaX)) {
            const scrollableParent = e.target && e.target.closest
                ? e.target.closest(".overflow-y-auto, textarea, select")
                : null;
            if (!scrollableParent && e.cancelable) {
                e.preventDefault();
            }
        }
    }, { passive: false });
}

/* -------------------------------------------------------------------------
   2. ป้องกันหน้าจอดับอัตโนมัติ (Wake Lock) และตัวช่วยตรวจสอบสถานะ
   ------------------------------------------------------------------------- */
async function requestWakeLock() {
    if (!("wakeLock" in navigator) || !examState.isExamActive || examState.submitted) return;
    try {
        if (examState.wakeLock) return;
        examState.wakeLock = await navigator.wakeLock.request("screen");
        examState.wakeLock.addEventListener("release", () => {
            examState.wakeLock = null;
        });
    } catch (_) {
        examState.wakeLock = null;
    }
}

async function releaseWakeLock() {
    if (examState.wakeLock) {
        try { await examState.wakeLock.release(); } catch (_) {}
        examState.wakeLock = null;
    }
}

function clearAwayTimers() {
    if (examState.gracePeriodTimer) {
        clearTimeout(examState.gracePeriodTimer);
        examState.gracePeriodTimer = null;
    }
    if (examState.blurCheckTimer) {
        clearTimeout(examState.blurCheckTimer);
        examState.blurCheckTimer = null;
    }
}

function isFormControlFocused() {
    const el = document.activeElement;
    return Boolean(el && ["SELECT", "INPUT", "TEXTAREA", "OPTION"].includes(el.tagName));
}

function updateAntiCheatBadge() {
    const badge = document.getElementById("antiCheatBadge");
    const textEl = document.getElementById("antiCheatBadgeText");
    if (!badge || !textEl) return;

    const count = examState.switchCount;
    textEl.textContent = `สลับหน้าจอ: ${count}/${MAX_ALLOWED_SWITCHES}`;

    badge.classList.remove(
        "bg-slate-100", "border-slate-200", "text-slate-700",
        "bg-amber-50", "border-amber-300", "text-amber-800",
        "bg-rose-50", "border-rose-300", "text-rose-700"
    );

    if (count >= MAX_ALLOWED_SWITCHES) {
        badge.classList.add("bg-rose-50", "border-rose-300", "text-rose-700");
    } else if (count > 0) {
        badge.classList.add("bg-amber-50", "border-amber-300", "text-amber-800");
    } else {
        badge.classList.add("bg-slate-100", "border-slate-200", "text-slate-700");
    }
}

/* -------------------------------------------------------------------------
   3. ตรวจจับการสลับแท็บ เปลี่ยนหน้าต่าง และการแบ่งหน้าจอ (Split-Screen)
   ------------------------------------------------------------------------- */
function initAntiCheatListeners() {
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            handleLeaveExam("สลับแท็บ ล็อกหน้าจอ หรือออกจากแอป");
        } else {
            handleReturnToExam();
        }
    });

    window.addEventListener("blur", () => {
        if (!examState.isExamActive || examState.submitted || examState.isAwayFromExam) return;
        if (!document.hidden && isFormControlFocused()) return;

        clearTimeout(examState.blurCheckTimer);
        examState.blurCheckTimer = setTimeout(() => {
            examState.blurCheckTimer = null;
            if (!examState.isExamActive || examState.submitted || examState.isAwayFromExam) return;
            if (!document.hasFocus() && !isFormControlFocused()) {
                handleLeaveExam("เปลี่ยนหน้าต่างหรือสลับแอป");
            }
        }, 250);
    });

    window.addEventListener("focus", () => {
        if (examState.blurCheckTimer) {
            clearTimeout(examState.blurCheckTimer);
            examState.blurCheckTimer = null;
        }
        handleReturnToExam();
    });

    const scheduleSplitScreenCheck = () => {
        if (!examState.isExamActive || examState.submitted) return;
        clearTimeout(examState.splitScreenDebounceTimer);
        examState.splitScreenDebounceTimer = setTimeout(() => {
            evaluateSplitScreenState();
        }, 350);
    };

    window.addEventListener("resize", scheduleSplitScreenCheck);
    if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", () => {
            if (isPinchZoomed()) return;
            scheduleSplitScreenCheck();
        });
    }

    const handleOrientationChange = () => {
        if (!examState.isExamActive || examState.submitted) return;
        examState.orientationCooldownUntil = Date.now() + 1000;
        examState.lastOrientationAngle = getScreenOrientationAngle();

        if (examState.isSplitScreenActive && !examState.splitScreenViolationRecorded) {
            clearTimeout(examState.splitScreenGraceTimer);
            clearInterval(examState.splitScreenCountdownInterval);
            examState.splitScreenGraceTimer = null;
            examState.splitScreenCountdownInterval = null;
            examState.isSplitScreenActive = false;
            examState.splitScreenStartTime = null;
            examState.splitScreenStartTimeStr = "";
            examState.splitScreenReason = "";
            const overlay = document.getElementById("splitScreenOverlay");
            if (overlay) overlay.classList.add("hidden");
        }

        clearTimeout(examState.splitScreenDebounceTimer);
        examState.splitScreenDebounceTimer = setTimeout(() => {
            evaluateSplitScreenState();
        }, 1050);
    };

    window.addEventListener("orientationchange", handleOrientationChange);
    if (window.screen && window.screen.orientation && window.screen.orientation.addEventListener) {
        window.screen.orientation.addEventListener("change", handleOrientationChange);
    }

    document.addEventListener("focusout", () => {
        if (!examState.isExamActive || examState.submitted) return;
        setTimeout(() => evaluateSplitScreenState(), 400);
    });
}

function handleLeaveExam(reason) {
    if (!examState.isExamActive || examState.submitted) return;
    if (examState.isAwayFromExam || examState.isSplitScreenActive) return;

    const now = Date.now();
    if (now - examState.lastSwitchTimestamp < 600) return;

    clearAwayTimers();
    examState.isAwayFromExam = true;
    examState.awayViolationRecorded = false;
    examState.awayStartTime = now;
    examState.pendingLeaveReason = reason;
    examState.pendingLeaveTimeStr = new Date(now).toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    setPrivacyShieldVisible(true);

    examState.gracePeriodTimer = setTimeout(() => {
        examState.gracePeriodTimer = null;
        if (!examState.isExamActive || examState.submitted || !examState.isAwayFromExam) return;
        const elapsedSec = Math.max(
            GRACE_PERIOD_SECONDS,
            Number(((Date.now() - examState.awayStartTime) / 1000).toFixed(1))
        );
        recordSwitchViolation(examState.pendingLeaveReason, elapsedSec, examState.pendingLeaveTimeStr);
    }, GRACE_PERIOD_MS);
}

function recordSwitchViolation(reason, durationSec, timeStr) {
    if (examState.awayViolationRecorded || !examState.isExamActive || examState.submitted) return;

    examState.awayViolationRecorded = true;
    const logIndex = commitAntiCheatViolation(reason, durationSec, timeStr, false);
    examState.activeLogIndex = logIndex;

    if (!examState.submitted) {
        examState.pendingWarningReturn = true;
    }
}

function commitAntiCheatViolation(reason, durationSec, timeStr, fromSplitScreen = false) {
    examState.lastSwitchTimestamp = Date.now();
    examState.switchCount += 1;

    const displayTime = timeStr || new Date().toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    examState.switchLogs.push({
        count: examState.switchCount,
        time: displayTime,
        reason: reason || "สลับแท็บหรือออกจากหน้าสอบ",
        durationSec: durationSec !== null && durationSec !== undefined ? durationSec : GRACE_PERIOD_SECONDS
    });
    const newLogIndex = examState.switchLogs.length - 1;

    updateAntiCheatBadge();
    saveActiveSession();

    if (examState.switchCount > MAX_ALLOWED_SWITCHES) {
        examState.pendingWarningReturn = false;
        examState.pendingTerminatedModal = true;
        closeSubmitConfirmModal();
        gradeAndSubmitExam("switch_limit");

        if (!document.hidden || fromSplitScreen) {
            examState.isAwayFromExam = false;
            examState.pendingTerminatedModal = false;
            showAntiCheatModal(true);
        }
    }

    return newLogIndex;
}

function isRunningInIframe() {
    try { return window.self !== window.top; } catch (_) { return true; }
}

function isMobileOrTabletDevice() {
    const coarsePointer = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    return /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 1 && (coarsePointer || Math.min(window.screen.width, window.screen.height) <= 1366));
}

function getScreenOrientationAngle() {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === "number") {
        return window.screen.orientation.angle;
    }
    if (typeof window.orientation === "number") {
        return window.orientation;
    }
    return window.innerWidth >= window.innerHeight ? 90 : 0;
}

function updateBaselineViewport(iw, ih, ow, oh, dpr) {
    examState.baselineViewport = {
        w: iw,
        h: ih,
        area: iw * ih,
        outerW: ow || iw,
        outerH: oh || ih,
        dpr: dpr || 1,
        isLandscape: iw >= ih
    };
}

function isPinchZoomed() {
    if (!window.visualViewport || typeof window.visualViewport.scale !== "number") return false;
    return Math.abs(window.visualViewport.scale - 1) > 0.03;
}

function detectSplitScreenOrFloating() {
    const iw = window.innerWidth;
    const ih = window.innerHeight;
    if (!iw || !ih) return { isSplit: false, reason: "" };

    const inIframe = isRunningInIframe();
    const isMobile = isMobileOrTabletDevice();
    const base = examState.baselineViewport;
    const keyboardLikelyOpen = isFormControlFocused();

    if (isPinchZoomed() && !examState.isSplitScreenActive) {
        return { isSplit: false, reason: "" };
    }

    const currentDpr = window.devicePixelRatio || 1;
    const dprZoomFactor = (base && base.dpr > 0 && currentDpr > 0) ? (currentDpr / base.dpr) : 1;
    const adjW = iw * dprZoomFactor;
    const adjH = ih * dprZoomFactor;

    const ow = (!inIframe && window.outerWidth > 0) ? window.outerWidth : 0;
    const oh = (!inIframe && window.outerHeight > 0) ? window.outerHeight : 0;

    const effW = ow > 0 ? Math.max(adjW, ow) : adjW;
    const effH = oh > 0 ? Math.max(adjH, oh) : adjH;

    const currentAngle = getScreenOrientationAngle();
    const hasPhysicalRotation = (
        typeof examState.lastOrientationAngle === "number" &&
        currentAngle !== examState.lastOrientationAngle
    );
    if (hasPhysicalRotation) {
        examState.lastOrientationAngle = currentAngle;
        examState.orientationCooldownUntil = Date.now() + 850;
        clearTimeout(examState.splitScreenDebounceTimer);
        examState.splitScreenDebounceTimer = setTimeout(() => evaluateSplitScreenState(), 900);
    }

    const isNotZoomed = !isPinchZoomed() && Math.abs(dprZoomFactor - 1) <= 0.03;

    if (isMobile && !inIframe) {
        const sw = window.screen.availWidth || window.screen.width;
        const sh = window.screen.availHeight || window.screen.height;
        const screenArea = Math.max(1, sw * sh);
        const areaRatio = (effW * effH) / screenArea;

        const minScreen = Math.min(sw, sh);
        const maxScreen = Math.max(sw, sh);
        const minView = Math.min(effW, effH);
        const maxView = Math.max(effW, effH);
        const isLandscapeNow = effW >= effH;

        if (keyboardLikelyOpen) {
            const expectedW = isLandscapeNow ? maxScreen : minScreen;
            if (effW < expectedW * 0.78) {
                return { isSplit: true, reason: "เปิดหน้าต่างลอยหรือแบ่งหน้าจอ" };
            }
            return { isSplit: false, reason: "" };
        }

        if (ow > 0 && oh > 0) {
            const minOuter = Math.min(ow, oh);
            const maxOuter = Math.max(ow, oh);
            if (minOuter >= minScreen * 0.85 && maxOuter >= maxScreen * 0.82) {
                if (isNotZoomed) updateBaselineViewport(iw, ih, ow, oh, currentDpr);
                return { isSplit: false, reason: "" };
            }
        }

        if (minView < minScreen * 0.78 && maxView < maxScreen * 0.78) {
            return { isSplit: true, reason: "เปิดหน้าต่างลอย (Floating Window)" };
        }

        const minAllowedArea = isLandscapeNow ? 0.46 : 0.58;
        if (maxView < maxScreen * 0.66 || areaRatio < minAllowedArea) {
            return { isSplit: true, reason: "เปิดโหมดแบ่งหน้าจอ (Split-Screen)" };
        }

        if (isNotZoomed && maxView >= maxScreen * 0.75) {
            updateBaselineViewport(iw, ih, ow, oh, currentDpr);
        }
        return { isSplit: false, reason: "" };
    }

    if (base && base.w > 0 && base.h > 0) {
        if (!inIframe && ow > 0 && oh > 0 && base.outerW > 0 && base.outerH > 0) {
            const baseOuterMin = Math.min(base.outerW, base.outerH);
            const baseOuterMax = Math.max(base.outerW, base.outerH);
            const curOuterMin = Math.min(ow, oh);
            const curOuterMax = Math.max(ow, oh);
            if (curOuterMin >= baseOuterMin * 0.88 && curOuterMax >= baseOuterMax * 0.88) {
                if ((iw >= ih) !== base.isLandscape && isNotZoomed) {
                    updateBaselineViewport(iw, ih, ow, oh, currentDpr);
                }
                return { isSplit: false, reason: "" };
            }
        }

        const baseMin = Math.min(base.w, base.h);
        const baseMax = Math.max(base.w, base.h);
        const curMin = Math.min(adjW, adjH);
        const curMax = Math.max(adjW, adjH);
        const areaRatio = (adjW * adjH) / Math.max(1, base.area);
        const curIsLandscape = adjW >= adjH;
        const orientationFlipped = (base.isLandscape !== undefined)
            ? (curIsLandscape !== base.isLandscape)
            : ((base.w >= base.h) !== curIsLandscape);

        if (hasPhysicalRotation || (orientationFlipped && (isMobile || inIframe))) {
            const maxKeepRatio = curMax / Math.max(1, baseMax);
            const minKeepRatio = curMin / Math.max(1, baseMin);
            if (maxKeepRatio >= 0.78 && minKeepRatio >= 0.56 && areaRatio >= 0.52) {
                if (isNotZoomed) updateBaselineViewport(iw, ih, ow, oh, currentDpr);
                return { isSplit: false, reason: "" };
            }
        }

        const widthRatio = adjW / base.w;
        const heightRatio = adjH / base.h;

        if (keyboardLikelyOpen && widthRatio >= 0.85) {
            return { isSplit: false, reason: "" };
        }

        if (widthRatio < 0.78 || areaRatio < 0.68 || (!keyboardLikelyOpen && heightRatio < 0.70)) {
            return { isSplit: true, reason: "ย่อหน้าต่างหรือแบ่งหน้าจอ (Split-Screen)" };
        }
    }

    if (!inIframe && !isMobile) {
        const sw = window.screen.availWidth || window.screen.width;
        const sh = window.screen.availHeight || window.screen.height;
        const desktopAreaRatio = (effW * effH) / Math.max(1, sw * sh);
        if (effW < sw * 0.58 || desktopAreaRatio < 0.45) {
            return { isSplit: true, reason: "หน้าต่างถูกแบ่งครึ่งหรือย่อขนาด (Split-Screen)" };
        }
    }

    return { isSplit: false, reason: "" };
}

function startSplitScreenMonitor() {
    stopSplitScreenMonitor();
    examState.splitScreenCheckInterval = setInterval(() => {
        if (!examState.isExamActive || examState.submitted) return;
        evaluateSplitScreenState();
    }, 1500);
}

function stopSplitScreenMonitor() {
    clearTimeout(examState.splitScreenGraceTimer);
    clearInterval(examState.splitScreenCountdownInterval);
    clearTimeout(examState.splitScreenDebounceTimer);
    clearInterval(examState.splitScreenCheckInterval);
    examState.splitScreenGraceTimer = null;
    examState.splitScreenCountdownInterval = null;
    examState.splitScreenDebounceTimer = null;
    examState.splitScreenCheckInterval = null;
    examState.isSplitScreenActive = false;
    examState.splitScreenStartTime = null;
    examState.splitScreenStartTimeStr = "";
    examState.splitScreenReason = "";
    examState.splitScreenViolationRecorded = false;
    examState.splitScreenLogIndex = -1;
    const overlay = document.getElementById("splitScreenOverlay");
    if (overlay) overlay.classList.add("hidden");
}

function evaluateSplitScreenState() {
    if (!examState.isExamActive || examState.submitted) return;
    if (document.hidden) return;
    if (Date.now() < examState.orientationCooldownUntil) return;

    const status = detectSplitScreenOrFloating();
    if (status.isSplit) {
        handleSplitScreenEnter(status.reason);
    } else if (examState.isSplitScreenActive) {
        handleSplitScreenExit();
    }
}

function handleSplitScreenEnter(reason) {
    if (!examState.isExamActive || examState.submitted) return;

    const overlay = document.getElementById("splitScreenOverlay");
    const titleEl = document.getElementById("splitScreenTitle");
    if (titleEl) titleEl.textContent = `ตรวจพบ: ${reason}`;
    if (overlay) overlay.classList.remove("hidden");

    if (examState.isSplitScreenActive) return;

    if (examState.isAwayFromExam && !examState.awayViolationRecorded) {
        clearAwayTimers();
        examState.isAwayFromExam = false;
        examState.awayStartTime = null;
        examState.pendingLeaveReason = "";
        examState.pendingLeaveTimeStr = "";
    }

    examState.isSplitScreenActive = true;
    examState.splitScreenViolationRecorded = false;
    examState.splitScreenLogIndex = -1;
    examState.splitScreenStartTime = Date.now();
    examState.splitScreenReason = reason;
    examState.splitScreenStartTimeStr = new Date().toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    updateSplitScreenCountdownUI();
    clearInterval(examState.splitScreenCountdownInterval);
    examState.splitScreenCountdownInterval = setInterval(updateSplitScreenCountdownUI, 250);

    clearTimeout(examState.splitScreenGraceTimer);
    examState.splitScreenGraceTimer = setTimeout(() => {
        examState.splitScreenGraceTimer = null;
        clearInterval(examState.splitScreenCountdownInterval);
        examState.splitScreenCountdownInterval = null;

        if (!examState.isExamActive || examState.submitted || !examState.isSplitScreenActive) return;

        const elapsedSec = Math.max(
            GRACE_PERIOD_SECONDS,
            Number(((Date.now() - examState.splitScreenStartTime) / 1000).toFixed(1))
        );
        examState.splitScreenViolationRecorded = true;
        examState.splitScreenLogIndex = commitAntiCheatViolation(
            examState.splitScreenReason,
            elapsedSec,
            examState.splitScreenStartTimeStr,
            true
        );

        if (!examState.submitted) {
            const banner = document.getElementById("splitScreenStatusBanner");
            if (banner) {
                banner.className = "rounded-2xl p-3.5 bg-rose-500/20 border border-rose-400/50 text-rose-200 font-heading font-bold text-sm";
                banner.textContent = `บันทึกพฤติกรรมแล้ว (${examState.switchCount}/${MAX_ALLOWED_SWITCHES} ครั้ง) — กรุณาขยายกลับเป็นเต็มหน้าจอเพื่อทำข้อสอบต่อ`;
            }
        }
    }, GRACE_PERIOD_MS);
}

function updateSplitScreenCountdownUI() {
    if (!examState.isSplitScreenActive || examState.splitScreenViolationRecorded) return;
    const banner = document.getElementById("splitScreenStatusBanner");
    if (!banner) return;
    const remainMs = Math.max(0, GRACE_PERIOD_MS - (Date.now() - examState.splitScreenStartTime));
    const remainSec = Math.ceil(remainMs / 1000);
    banner.className = "rounded-2xl p-3.5 bg-amber-500/15 border border-amber-400/40 text-amber-300 font-heading font-bold text-sm";
    banner.textContent = `กรุณากลับสู่เต็มหน้าจอภายใน ${remainSec} วินาที มิฉะนั้นระบบจะนับความผิดทันที`;
}

function handleSplitScreenExit() {
    clearTimeout(examState.splitScreenGraceTimer);
    clearInterval(examState.splitScreenCountdownInterval);
    examState.splitScreenGraceTimer = null;
    examState.splitScreenCountdownInterval = null;

    const overlay = document.getElementById("splitScreenOverlay");
    if (overlay) overlay.classList.add("hidden");

    const elapsedMs = examState.splitScreenStartTime ? (Date.now() - examState.splitScreenStartTime) : 0;
    const elapsedSec = elapsedMs > 0 ? Math.max(0.1, Number((elapsedMs / 1000).toFixed(1))) : null;
    const wasViolation = examState.splitScreenViolationRecorded;
    const logIndex = examState.splitScreenLogIndex;

    if (wasViolation && logIndex >= 0 && examState.switchLogs[logIndex] && elapsedSec !== null) {
        examState.switchLogs[logIndex].durationSec = elapsedSec;
        saveActiveSession();
    }

    examState.isSplitScreenActive = false;
    examState.splitScreenStartTime = null;
    examState.splitScreenStartTimeStr = "";
    examState.splitScreenReason = "";
    examState.splitScreenViolationRecorded = false;
    examState.splitScreenLogIndex = -1;

    if (examState.isExamActive && !examState.submitted) {
        if (wasViolation) {
            showAntiCheatModal(false);
        } else if (elapsedMs >= 500) {
            showToast(`กลับสู่หน้าจอเต็มภายในช่วงผ่อนผัน ${GRACE_PERIOD_SECONDS} วินาที (ไม่นับความผิด)`, "info");
        }
    }
}

function handleReturnToExam() {
    setPrivacyShieldVisible(false);

    if (examState.isExamActive && !examState.submitted && !document.hidden) {
        requestWakeLock();
    }

    clearAwayTimers();

    const elapsedMs = examState.awayStartTime ? (Date.now() - examState.awayStartTime) : 0;
    const elapsedSec = elapsedMs > 0 ? Math.max(0.1, Number((elapsedMs / 1000).toFixed(1))) : null;

    if (examState.isAwayFromExam) {
        if (!examState.awayViolationRecorded && examState.isExamActive && !examState.submitted) {
            if (elapsedMs >= GRACE_PERIOD_MS) {
                recordSwitchViolation(
                    examState.pendingLeaveReason,
                    elapsedSec,
                    examState.pendingLeaveTimeStr
                );
            } else {
                examState.isAwayFromExam = false;
                examState.awayStartTime = null;
                examState.activeLogIndex = -1;
                examState.pendingLeaveReason = "";
                examState.pendingLeaveTimeStr = "";
                if (elapsedMs >= 800) {
                    showToast(`กลับเข้าหน้าสอบภายในช่วงผ่อนผัน ${GRACE_PERIOD_SECONDS} วินาที (ไม่นับเป็นการสลับหน้าจอ)`, "info");
                }
                return;
            }
        } else if (examState.awayViolationRecorded && examState.activeLogIndex >= 0 && examState.switchLogs[examState.activeLogIndex]) {
            if (elapsedSec !== null) {
                examState.switchLogs[examState.activeLogIndex].durationSec = elapsedSec;
                saveActiveSession();
            }
        }
    }

    examState.awayStartTime = null;
    examState.activeLogIndex = -1;
    examState.awayViolationRecorded = false;
    examState.pendingLeaveReason = "";
    examState.pendingLeaveTimeStr = "";

    if (examState.pendingTerminatedModal) {
        examState.isAwayFromExam = false;
        examState.pendingTerminatedModal = false;
        showAntiCheatModal(true);
        return;
    }

    if (examState.isExamActive && !examState.submitted && examState.pendingWarningReturn) {
        examState.isAwayFromExam = false;
        examState.pendingWarningReturn = false;
        showAntiCheatModal(false);
    } else {
        examState.isAwayFromExam = false;
    }

    if (examState.isExamActive && !examState.submitted && !document.hidden) {
        setTimeout(() => evaluateSplitScreenState(), 180);
    }
}

function showAntiCheatModal(isTerminated) {
    const modal = document.getElementById("antiCheatModal");
    const header = document.getElementById("antiCheatModalHeader");
    const title = document.getElementById("antiCheatModalTitle");
    const subtitle = document.getElementById("antiCheatModalSubtitle");
    const banner = document.getElementById("antiCheatCountBanner");
    const msg = document.getElementById("antiCheatModalMessage");
    const logBox = document.getElementById("antiCheatLogBox");
    const btn = document.getElementById("antiCheatAckBtn");

    const logsHTML = examState.switchLogs.map(log => {
        const durText = log.durationSec !== null ? ` (นาน ${log.durationSec} วินาที)` : "";
        return `<div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-slate-700">ครั้งที่ ${log.count}: ${escapeHTML(log.reason)}${durText}</span>
            <span class="font-mono text-slate-500 shrink-0">${escapeHTML(log.time)} น.</span>
        </div>`;
    }).join("");
    logBox.innerHTML = `<p class="font-semibold text-slate-700 mb-1">บันทึกประวัติการออกจากหน้าสอบ (เกินเวลาผ่อนผัน ${GRACE_PERIOD_SECONDS} วินาที):</p>${logsHTML}`;

    if (isTerminated) {
        header.className = "bg-gradient-to-r from-rose-600 to-red-700 text-white px-6 py-4 flex items-center gap-3";
        title.textContent = "สิ้นสุดการสอบอัตโนมัติ!";
        subtitle.className = "text-rose-100 text-xs";
        subtitle.textContent = `คุณสลับหน้าจอหรือออกจากแอปเกินกำหนด ${MAX_ALLOWED_SWITCHES} ครั้ง`;
        banner.className = "rounded-2xl p-3.5 text-center border bg-rose-50 border-rose-200 text-rose-800 font-heading font-bold text-sm";
        banner.textContent = `ตรวจพบการสลับหน้าจอครั้งที่ ${examState.switchCount} (เกินกำหนด ${MAX_ALLOWED_SWITCHES} ครั้ง)`;
        msg.innerHTML = `ระบบได้<strong>ยุติการทำแบบทดสอบของคุณทันที</strong> และดำเนินการตรวจคำตอบพร้อม<strong>ส่งคะแนนสอบและบันทึกพฤติกรรมให้ครูผู้สอนเรียบร้อยแล้ว</strong>`;
        btn.className = "w-full py-3 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-bold text-sm shadow-sm transition";
        btn.textContent = "รับทราบและดูผลคะแนน";
    } else {
        const remain = MAX_ALLOWED_SWITCHES - examState.switchCount;
        const isLastWarning = remain <= 0;
        const lastLog = examState.switchLogs[examState.switchLogs.length - 1];
        const durInfo = lastLog && lastLog.durationSec !== null ? ` (ออกจากหน้าจอนาน ${lastLog.durationSec} วินาที)` : "";

        header.className = isLastWarning
            ? "bg-gradient-to-r from-orange-600 to-rose-600 text-white px-6 py-4 flex items-center gap-3"
            : "bg-gradient-to-r from-amber-500 to-orange-500 text-white px-6 py-4 flex items-center gap-3";
        title.textContent = isLastWarning ? "คำเตือนครั้งสุดท้าย!" : "แจ้งเตือนการสลับหน้าจอ";
        subtitle.className = "text-amber-100 text-xs";
        subtitle.textContent = `ระบบตรวจพบการออกจากหน้าสอบเกินเวลาผ่อนผัน ${GRACE_PERIOD_SECONDS} วินาที`;
        banner.className = isLastWarning
            ? "rounded-2xl p-3.5 text-center border bg-rose-50 border-rose-200 text-rose-800 font-heading font-bold text-sm"
            : "rounded-2xl p-3.5 text-center border bg-amber-50 border-amber-200 text-amber-900 font-heading font-bold text-sm";
        banner.textContent = `สลับหน้าจอแล้ว ${examState.switchCount} / ${MAX_ALLOWED_SWITCHES} ครั้ง${durInfo}`;

        if (isLastWarning) {
            msg.innerHTML = `คุณสลับหน้าจอครบ <strong>${MAX_ALLOWED_SWITCHES} ครั้งแล้ว</strong> กรุณาอยู่ในหน้าข้อสอบจนกว่าจะส่งคำตอบ <span class="text-rose-700 font-semibold">หากสลับหน้าจอหรือออกจากแอปเกิน ${GRACE_PERIOD_SECONDS} วินาทีอีกครั้ง ระบบจะสิ้นสุดการสอบและส่งคะแนนพร้อมพฤติกรรมให้ครูผู้สอนทันที!</span>`;
        } else {
            msg.innerHTML = `กรุณาอย่าสลับแท็บ เปลี่ยนหน้าต่าง หรือเปิดแอปอื่นขณะทำข้อสอบ (เหลือสิทธิ์เตือนอีก <strong>${remain} ครั้ง</strong> • ผ่อนผันไม่เกิน ${GRACE_PERIOD_SECONDS} วินาที) หากสลับเกิน ${MAX_ALLOWED_SWITCHES} ครั้ง ระบบจะสิ้นสุดการสอบและส่งคะแนนพร้อมบันทึกพฤติกรรมให้ครูทันที`;
        }

        btn.className = "w-full py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-heading font-bold text-sm shadow-sm transition";
        btn.textContent = "รับทราบและกลับไปทำข้อสอบ";
    }

    modal.classList.remove("hidden");
}

function closeAntiCheatModal() {
    document.getElementById("antiCheatModal").classList.add("hidden");
}

/* -------------------------------------------------------------------------
   4. ป้องกันการแคปหน้าจอ คัดลอกข้อความ ลายน้ำ และสรุปพฤติกรรม
   ------------------------------------------------------------------------- */
let privacyShieldTimer = null;

function clearPrivacyShieldTimer() {
    clearTimeout(privacyShieldTimer);
    privacyShieldTimer = null;
}

function setPrivacyShieldVisible(visible) {
    const shield = document.getElementById("privacyShield");
    if (!shield) return;
    if (visible) {
        shield.classList.remove("hidden");
    } else if (!privacyShieldTimer) {
        shield.classList.add("hidden");
    }
}

function triggerPrivacyShield(durationMs = 2200) {
    const shield = document.getElementById("privacyShield");
    if (!shield) return;
    shield.classList.remove("hidden");
    clearTimeout(privacyShieldTimer);
    privacyShieldTimer = setTimeout(() => {
        privacyShieldTimer = null;
        if (!examState.isAwayFromExam) {
            shield.classList.add("hidden");
        }
    }, durationMs);
}

function renderExamWatermark(student) {
    const container = document.getElementById("examWatermark");
    if (!container) return;
    const label = `${student.name} (${student.className} เลขที่ ${student.number})`;
    const safeLabel = escapeHTML(label);
    let items = "";
    for (let i = 0; i < 24; i++) {
        items += `<div class="flex items-center justify-center">
            <span class="text-slate-900/[0.06] font-heading font-bold text-sm sm:text-base whitespace-nowrap" style="transform: rotate(-24deg);">${safeLabel}</span>
        </div>`;
    }
    container.innerHTML = `<div class="w-full h-full grid grid-cols-2 sm:grid-cols-3 gap-10 p-6">${items}</div>`;
    container.classList.remove("hidden");
}

function clearExamWatermark() {
    const container = document.getElementById("examWatermark");
    if (!container) return;
    container.innerHTML = "";
    container.classList.add("hidden");
}

function initScreenshotProtection() {
    const handleBlockShortcut = (e) => {
        if (!examState.isExamActive || examState.submitted) return;
        const key = (e.key || "").toLowerCase();
        const isPrintScreen = e.key === "PrintScreen" || e.keyCode === 44;
        const isPrint = (e.ctrlKey || e.metaKey) && key === "p";
        const isMacShot = e.metaKey && e.shiftKey && ["3", "4", "5"].includes(key);
        const isSnipShot = (e.metaKey || e.ctrlKey) && e.shiftKey && key === "s";

        if (isPrintScreen || isPrint || isMacShot || isSnipShot) {
            e.preventDefault();
            triggerPrivacyShield(2500);
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText("").catch(() => {});
                }
            } catch (_) {}
            showToast("ไม่อนุญาตให้แคปหน้าจอหรือพิมพ์ข้อสอบ", "error");
        }
    };

    window.addEventListener("keydown", handleBlockShortcut);
    window.addEventListener("keyup", handleBlockShortcut);

    document.addEventListener("contextmenu", (e) => {
        if (!examState.isExamActive || examState.submitted) return;
        if (e.target && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
        e.preventDefault();
    });

    document.addEventListener("copy", (e) => {
        if (!examState.isExamActive || examState.submitted) return;
        if (e.target && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
        e.preventDefault();
        showToast("ไม่อนุญาตให้คัดลอกข้อความข้อสอบ", "error");
    });
}

function buildBehaviorSummary(reason) {
    const count = examState.switchCount;
    const refreshCount = examState.refreshCount;
    const refreshSuffix = refreshCount > 0 ? ` • รีเฟรชหน้าจอ ${refreshCount} ครั้ง` : "";
    const logTimes = examState.switchLogs.map(l => {
        const dur = l.durationSec !== null ? ` นาน ${l.durationSec}วิ` : "";
        return `${l.time} (${l.reason}${dur})`;
    }).join(", ");

    if (reason === "switch_limit") {
        return {
            statusText: `สิ้นสุดสอบอัตโนมัติ (สลับ/แบ่งหน้าจอ ${count} ครั้ง เกินกำหนด ${MAX_ALLOWED_SWITCHES} ครั้ง)${refreshSuffix}`,
            shortTag: `สิ้นสุดสอบอัตโนมัติ - สลับ/แบ่งหน้าจอ ${count} ครั้ง [${logTimes}]${refreshSuffix}`,
            level: "danger"
        };
    }
    if (count > 0 || refreshCount > 0) {
        const timeoutSuffix = reason === "timeout" ? " • หมดเวลาสอบ" : "";
        const parts = [];
        if (count > 0) parts.push(`สลับ/แบ่งหน้าจอ ${count} ครั้ง`);
        if (refreshCount > 0) parts.push(`รีเฟรชหน้าจอ ${refreshCount} ครั้ง`);
        const detailLog = logTimes ? ` [${logTimes}]` : "";
        return {
            statusText: `มีการ${parts.join(" และ ")}${timeoutSuffix}`,
            shortTag: `${parts.join(" / ")}${detailLog}${timeoutSuffix}`,
            level: "warning"
        };
    }
    return {
        statusText: reason === "timeout" ? "ปกติ (ไม่มีการสลับ/แบ่งหน้าจอ • ส่งอัตโนมัติเมื่อหมดเวลา)" : "ปกติ (ไม่มีการสลับ/แบ่งหน้าจอ)",
        shortTag: reason === "timeout" ? "ปกติ (สลับ/แบ่งหน้าจอ 0 ครั้ง • หมดเวลา)" : "ปกติ (สลับ/แบ่งหน้าจอ 0 ครั้ง)",
        level: "normal"
    };
}
