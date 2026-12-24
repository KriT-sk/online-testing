/* =========================================================================
   ไฟล์ข้อมูลแบบทดสอบ: exam-k22102.js
   รายวิชาคณิตศาสตร์พื้นฐาน 4 (ค22102) ชั้น ม.2 • โรงเรียนวีรวัฒน์โยธิน
   -------------------------------------------------------------------------
   หมายเหตุ:
   - แก้ไขโจทย์ ตัวเลือก เฉลย เวลาสอบ หรือลิงก์ Google Sheet ได้ที่ไฟล์นี้ไฟล์เดียว
   - ระบบใน index.html จะดึงข้อมูลจาก window.EXAM_DATA ไปแบ่งหน้าและตรวจคะแนนอัตโนมัติ
   ========================================================================= */

(() => {
    /* ---------------------------------------------------------------------
       1. ฟังก์ชันและคลังภาพประกอบ SVG (สถิติ & เรขาคณิต)
       --------------------------------------------------------------------- */

    // แผนภาพจุดสำหรับข้อ 1 (น้ำหนักนักเรียน ม.2/1)
    function createDotPlotQ1() {
        const counts = { 36: 2, 38: 3, 40: 5, 42: 3, 44: 2, 46: 1, 48: 2, 50: 3, 52: 2, 54: 2 };
        const minX = 35, maxX = 55;
        const leftPad = 30, rightPad = 30, width = 520, height = 165, axisY = 128;
        const step = (width - leftPad - rightPad) / (maxX - minX);

        let ticksAndDots = "";
        for (let v = minX; v <= maxX; v++) {
            const x = leftPad + (v - minX) * step;
            const isMajor = v % 5 === 0 || [38, 44, 46].includes(v);
            ticksAndDots += `<line x1="${x}" y1="${axisY - (isMajor ? 6 : 3)}" x2="${x}" y2="${axisY + (isMajor ? 6 : 3)}" stroke="#475569" stroke-width="${isMajor ? 1.5 : 1}"/>`;
            if (isMajor) {
                ticksAndDots += `<text x="${x}" y="${axisY + 20}" text-anchor="middle" font-size="11" font-weight="${v % 5 === 0 ? "700" : "500"}" fill="#334155">${v}</text>`;
            }
            if (counts[v]) {
                for (let i = 0; i < counts[v]; i++) {
                    const cy = axisY - 16 - i * 18;
                    ticksAndDots += `<circle cx="${x}" cy="${cy}" r="5.5" fill="#2563eb" stroke="#1d4ed8" stroke-width="1"/>`;
                }
            }
        }
        return `
            <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3 overflow-x-auto">
                <svg viewBox="0 0 ${width} ${height}" class="w-full max-w-lg mx-auto h-auto">
                    <line x1="16" y1="${axisY}" x2="${width - 16}" y2="${axisY}" stroke="#334155" stroke-width="2"/>
                    <polygon points="${width - 16},${axisY - 4} ${width - 8},${axisY} ${width - 16},${axisY + 4}" fill="#334155"/>
                    <polygon points="16,${axisY - 4} 8,${axisY} 16,${axisY + 4}" fill="#334155"/>
                    ${ticksAndDots}
                    <text x="${width / 2}" y="${height - 2}" text-anchor="middle" font-size="11" fill="#64748b">น้ำหนัก (กิโลกรัม)</text>
                </svg>
            </div>
        `;
    }

    // ฮิสโทแกรมสำหรับข้อ 7 (น้ำหนักนักเรียนชั้น ม.2)
    function createHistogramQ7() {
        const bars = [
            { labelStart: "44.5", labelEnd: "49.5", val: 4 },
            { labelStart: "49.5", labelEnd: "54.5", val: 8 },
            { labelStart: "54.5", labelEnd: "59.5", val: 10 },
            { labelStart: "59.5", labelEnd: "64.5", val: 14 },
            { labelStart: "64.5", labelEnd: "69.5", val: 12 },
            { labelStart: "69.5", labelEnd: "74.5", val: 6 }
        ];
        const W = 480, H = 240, padL = 52, padR = 24, padT = 24, padB = 46;
        const plotW = W - padL - padR, plotH = H - padT - padB;
        const maxY = 16;
        const barW = plotW / bars.length;

        let grid = "";
        for (let y = 0; y <= 14; y += 2) {
            const py = padT + plotH - (y / maxY) * plotH;
            grid += `<line x1="${padL}" y1="${py}" x2="${W - padR}" y2="${py}" stroke="${y === 0 ? "#334155" : "#cbd5e1"}" stroke-width="${y === 0 ? 1.8 : 1}" stroke-dasharray="${y === 0 ? "" : "3,3"}"/>`;
            grid += `<text x="${padL - 8}" y="${py + 4}" text-anchor="end" font-size="11" fill="#334155">${y}</text>`;
        }

        let rects = "";
        let xLabels = `<text x="${padL}" y="${padT + plotH + 16}" text-anchor="middle" font-size="11" fill="#334155">${bars[0].labelStart}</text>`;
        bars.forEach((b, i) => {
            const x = padL + i * barW;
            const bh = (b.val / maxY) * plotH;
            const y = padT + plotH - bh;
            rects += `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1.5"/>`;
            xLabels += `<text x="${x + barW}" y="${padT + plotH + 16}" text-anchor="middle" font-size="11" fill="#334155">${b.labelEnd}</text>`;
        });

        return `
            <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3 overflow-x-auto">
                <svg viewBox="0 0 ${W} ${H}" class="w-full max-w-md mx-auto h-auto">
                    ${grid}
                    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#334155" stroke-width="1.8"/>
                    ${rects}
                    ${xLabels}
                    <text x="14" y="${padT + plotH / 2}" text-anchor="middle" font-size="11" font-weight="600" fill="#334155" transform="rotate(-90 14 ${padT + plotH / 2})">จำนวนนักเรียน (คน)</text>
                    <text x="${padL + plotW / 2}" y="${H - 8}" text-anchor="middle" font-size="11" font-weight="600" fill="#334155">น้ำหนัก (กก.)</text>
                </svg>
            </div>
        `;
    }

    // คลังภาพ SVG เรขาคณิตสำหรับข้อ 14–24 และตอนที่ 2
    const geoSVGs = {
        // รูป ด.ม.ด. (สามเหลี่ยมมุมฉากซ้อนกัน ด้าน 1 ขีด - มุมฉาก - ด้าน 2 ขีด)
        sasRightOverlap: `
            <svg viewBox="0 0 180 140" class="w-36 sm:w-40 h-auto mx-auto">
                <polygon points="24,18 118,18 24,126" fill="rgba(59,130,246,0.06)" stroke="#0f172a" stroke-width="1.8"/>
                <polyline points="24,30 36,30 36,18" fill="none" stroke="#0f172a" stroke-width="1.5"/>
                <line x1="70" y1="12" x2="70" y2="24" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="18" y1="70" x2="30" y2="70" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="18" y1="75" x2="30" y2="75" stroke="#2563eb" stroke-width="1.8"/>
                <polygon points="72,32 158,76 24,126" fill="rgba(16,185,129,0.06)" stroke="#0f172a" stroke-width="1.8"/>
                <polyline points="66,43 77,49 83,38" fill="none" stroke="#0f172a" stroke-width="1.5"/>
                <line x1="117" y1="48" x2="111" y2="60" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="42" y1="75" x2="53" y2="81" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="40" y1="80" x2="51" y2="86" stroke="#2563eb" stroke-width="1.8"/>
            </svg>`,

        // รูป ด.ด.ด. (สามเหลี่ยมสองรูปใช้ด้านร่วม มีขีด 1 ขีด และ 2 ขีด)
        sssSharedSide: `
            <svg viewBox="0 0 180 140" class="w-36 sm:w-40 h-auto mx-auto">
                <polygon points="90,14 26,78 90,126" fill="rgba(59,130,246,0.07)" stroke="#0f172a" stroke-width="1.8"/>
                <polygon points="90,14 154,78 90,126" fill="rgba(16,185,129,0.07)" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="53" y1="41" x2="63" y2="51" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="127" y1="41" x2="117" y2="51" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="53" y1="106" x2="61" y2="96" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="57" y1="109" x2="65" y2="99" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="127" y1="106" x2="119" y2="96" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="123" y1="109" x2="115" y2="99" stroke="#2563eb" stroke-width="1.8"/>
            </svg>`,

        // รูป ม.ด.ม. (เส้นส่วนสูงร่วม + มุมยอดเท่ากัน + มุมฉากที่ฐาน)
        asaSharedAltitude: `
            <svg viewBox="0 0 180 140" class="w-36 sm:w-40 h-auto mx-auto">
                <polygon points="22,70 154,18 154,122" fill="rgba(59,130,246,0.06)" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="22" y1="70" x2="154" y2="70" stroke="#0f172a" stroke-width="1.8"/>
                <polyline points="142,70 142,58 154,58" fill="none" stroke="#0f172a" stroke-width="1.5"/>
                <polyline points="142,70 142,82 154,82" fill="none" stroke="#0f172a" stroke-width="1.5"/>
                <path d="M56,57 A36,36 0 0,1 58,70" fill="none" stroke="#dc2626" stroke-width="1.8"/>
                <path d="M58,70 A36,36 0 0,1 56,83" fill="none" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="53" y1="62" x2="63" y2="60" stroke="#dc2626" stroke-width="1.6"/>
                <line x1="53" y1="78" x2="63" y2="80" stroke="#dc2626" stroke-width="1.6"/>
            </svg>`,

        // รูป ม.ม.ม. (มุมเท่ากัน 3 คู่ แต่ขนาดต่างกัน สรุปเท่ากันทุกประการไม่ได้)
        aaaNotCongruent: `
            <svg viewBox="0 0 180 140" class="w-36 sm:w-40 h-auto mx-auto">
                <polygon points="16,115 58,28 96,115" fill="rgba(59,130,246,0.06)" stroke="#0f172a" stroke-width="1.8"/>
                <polygon points="112,115 140,56 166,115" fill="rgba(245,158,11,0.08)" stroke="#0f172a" stroke-width="1.8"/>
                <path d="M50,44 A16,16 0 0,0 65,44" fill="none" stroke="#dc2626" stroke-width="1.6"/>
                <path d="M132,71 A16,16 0 0,0 147,71" fill="none" stroke="#dc2626" stroke-width="1.6"/>
                <path d="M26,95 A20,20 0 0,1 35,115" fill="none" stroke="#2563eb" stroke-width="1.6"/>
                <path d="M121,98 A18,18 0 0,1 129,115" fill="none" stroke="#2563eb" stroke-width="1.6"/>
                <path d="M78,115 A18,18 0 0,1 88,97" fill="none" stroke="#16a34a" stroke-width="1.6"/>
                <path d="M150,115 A16,16 0 0,1 159,99" fill="none" stroke="#16a34a" stroke-width="1.6"/>
            </svg>`,

        // รูป ด.ด.ม. (มุมไม่ได้อยู่ระหว่างด้าน สรุปไม่ได้)
        ssaNotCongruent: `
            <svg viewBox="0 0 180 140" class="w-36 sm:w-40 h-auto mx-auto">
                <polygon points="20,120 56,22 156,120" fill="none" stroke="#0f172a" stroke-width="1.8"/>
                <polygon points="156,120 120,22 20,120" fill="none" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="32" y1="68" x2="45" y2="73" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="144" y1="68" x2="131" y2="73" stroke="#dc2626" stroke-width="1.8"/>
                <path d="M47,44 A24,24 0 0,0 71,38" fill="none" stroke="#2563eb" stroke-width="1.6"/>
                <path d="M105,38 A24,24 0 0,0 129,44" fill="none" stroke="#2563eb" stroke-width="1.6"/>
            </svg>`,

        // รูปหูกระต่าย (ด.ม.ด. — ด้าน 1 ขีด, ด้าน 2 ขีด และมุมตรงข้าม)
        bowtieSAS: `
            <svg viewBox="0 0 210 145" class="w-44 sm:w-48 h-auto mx-auto">
                <line x1="20" y1="74" x2="190" y2="74" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="65" y1="16" x2="145" y2="132" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="20" y1="74" x2="145" y2="132" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="65" y1="16" x2="190" y2="74" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="62" y1="67" x2="62" y2="81" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="148" y1="67" x2="148" y2="81" stroke="#dc2626" stroke-width="1.8"/>
                <line x1="78" y1="48" x2="90" y2="41" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="81" y1="53" x2="93" y2="46" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="118" y1="103" x2="130" y2="96" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="121" y1="108" x2="133" y2="101" stroke="#2563eb" stroke-width="1.8"/>
            </svg>`,

        // รูปหูกระต่ายข้อมูลไม่พอ (มีแค่ด้าน 1 คู่ + มุมตรงข้าม)
        bowtieInsufficient: `
            <svg viewBox="0 0 180 140" class="w-36 sm:w-40 h-auto mx-auto">
                <polygon points="20,18 20,122 90,70" fill="rgba(59,130,246,0.05)" stroke="#0f172a" stroke-width="1.8"/>
                <polygon points="160,18 160,122 90,70" fill="rgba(16,185,129,0.05)" stroke="#0f172a" stroke-width="1.8"/>
                <line x1="13" y1="67" x2="27" y2="67" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="13" y1="73" x2="27" y2="73" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="153" y1="67" x2="167" y2="67" stroke="#2563eb" stroke-width="1.8"/>
                <line x1="153" y1="73" x2="167" y2="73" stroke="#2563eb" stroke-width="1.8"/>
                <path d="M72,57 A22,22 0 0,0 72,83" fill="none" stroke="#dc2626" stroke-width="1.6"/>
                <path d="M108,57 A22,22 0 0,1 108,83" fill="none" stroke="#dc2626" stroke-width="1.6"/>
            </svg>`,

        // ข้อ 21: เส้นขนาน 3 เส้น มุม 50°, x°, y°, 110°
        q21Parallel: `
            <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <svg viewBox="0 0 340 190" class="w-full max-w-sm mx-auto h-auto">
                    <line x1="12" y1="104" x2="328" y2="104" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="12,104 20,100 20,108" fill="#0f172a"/>
                    <polygon points="328,104 320,100 320,108" fill="#0f172a"/>
                    <line x1="108" y1="20" x2="48" y2="176" stroke="#0f172a" stroke-width="1.8"/>
                    <line x1="108" y1="20" x2="164" y2="104" stroke="#0f172a" stroke-width="1.8"/>
                    <line x1="196" y1="20" x2="136" y2="176" stroke="#0f172a" stroke-width="1.8"/>
                    <line x1="286" y1="20" x2="226" y2="176" stroke="#0f172a" stroke-width="1.8"/>
                    <polyline points="55,140 59,150 68,144" fill="none" stroke="#2563eb" stroke-width="2"/>
                    <polyline points="143,140 147,150 156,144" fill="none" stroke="#2563eb" stroke-width="2"/>
                    <polyline points="233,140 237,150 246,144" fill="none" stroke="#2563eb" stroke-width="2"/>
                    <path d="M96,52 A32,32 0 0,0 126,48" fill="none" stroke="#0f172a" stroke-width="1.4"/>
                    <text x="111" y="65" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">50°</text>
                    <path d="M138,104 A26,26 0 0,1 149,82" fill="none" stroke="#0f172a" stroke-width="1.4"/>
                    <text x="148" y="99" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">x°</text>
                    <path d="M154,129 A27,27 0 0,0 191,104" fill="none" stroke="#dc2626" stroke-width="1.8"/>
                    <text x="174" y="123" text-anchor="middle" font-size="15" font-weight="700" fill="#dc2626">y°</text>
                    <path d="M244,129 A27,27 0 0,0 281,104" fill="none" stroke="#2563eb" stroke-width="1.8"/>
                    <text x="267" y="124" text-anchor="middle" font-size="14" font-weight="700" fill="#2563eb">110°</text>
                </svg>
            </div>`,

        // ข้อ 22: เส้นขนาน AB // CD มีมุม 42°, y°, มุมฉาก E, มุม x°
        q22Parallel: `
            <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <svg viewBox="0 0 340 180" class="w-full max-w-sm mx-auto h-auto">
                    <line x1="16" y1="36" x2="324" y2="36" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="16,36 24,32 24,40" fill="#0f172a"/>
                    <polygon points="324,36 316,32 316,40" fill="#0f172a"/>
                    <polyline points="265,30 274,36 265,42" fill="none" stroke="#2563eb" stroke-width="2"/>
                    <line x1="16" y1="150" x2="324" y2="150" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="16,150 24,146 24,154" fill="#0f172a"/>
                    <polygon points="324,150 316,146 316,154" fill="#0f172a"/>
                    <polyline points="265,144 274,150 265,156" fill="none" stroke="#2563eb" stroke-width="2"/>
                    <line x1="82" y1="36" x2="210" y2="150" stroke="#0f172a" stroke-width="1.8"/>
                    <line x1="205" y1="36" x2="152" y2="98" stroke="#0f172a" stroke-width="1.8"/>
                    <polyline points="143,90 151,81 160,89" fill="none" stroke="#0f172a" stroke-width="1.5"/>
                    <text x="80" y="26" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">A</text>
                    <text x="206" y="26" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">B</text>
                    <circle cx="62" cy="150" r="2.5" fill="#0f172a"/>
                    <text x="62" y="168" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">C</text>
                    <text x="210" y="168" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">D</text>
                    <text x="143" y="114" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">E</text>
                    <path d="M120,36 A38,38 0 0,1 110,61" fill="none" stroke="#2563eb" stroke-width="1.6"/>
                    <text x="122" y="54" font-size="13" font-weight="700" fill="#2563eb">42°</text>
                    <path d="M174,36 A31,31 0 0,0 184,60" fill="none" stroke="#0f172a" stroke-width="1.4"/>
                    <text x="183" y="53" font-size="13" font-weight="700" fill="#0f172a">y°</text>
                    <path d="M172,150 A38,38 0 0,1 182,125" fill="none" stroke="#dc2626" stroke-width="1.8"/>
                    <text x="182" y="144" font-size="14" font-weight="700" fill="#dc2626">x°</text>
                </svg>
            </div>`,

        // ข้อ 23: l1 // l2 เส้นตัด m มุมภายในข้างเดียวกัน 68° และ x°
        q23Parallel: `
            <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <svg viewBox="0 0 300 185" class="w-full max-w-xs mx-auto h-auto">
                    <line x1="20" y1="54" x2="262" y2="54" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="20,54 28,50 28,58" fill="#0f172a"/>
                    <polygon points="262,54 254,50 254,58" fill="#0f172a"/>
                    <text x="274" y="58" font-size="15" font-style="italic" font-weight="700" fill="#0f172a">l₁</text>
                    <line x1="20" y1="138" x2="262" y2="138" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="20,138 28,134 28,142" fill="#0f172a"/>
                    <polygon points="262,138 254,134 254,142" fill="#0f172a"/>
                    <text x="274" y="142" font-size="15" font-style="italic" font-weight="700" fill="#0f172a">l₂</text>
                    <line x1="184" y1="18" x2="108" y2="176" stroke="#0f172a" stroke-width="1.8"/>
                    <text x="192" y="22" font-size="15" font-weight="700" fill="#0f172a">m</text>
                    <path d="M126,54 A40,40 0 0,0 148,90" fill="none" stroke="#2563eb" stroke-width="1.8"/>
                    <text x="135" y="75" font-size="14" font-weight="700" fill="#2563eb">68°</text>
                    <path d="M88,138 A38,38 0 0,1 143,104" fill="none" stroke="#dc2626" stroke-width="1.8"/>
                    <text x="106" y="128" font-size="15" font-weight="700" fill="#dc2626">x°</text>
                </svg>
            </div>`,

        // ข้อ 24 ตัวเลือก 1: 108° + 72° = 180°
        q24c1: `
            <svg viewBox="0 0 180 130" class="w-36 sm:w-40 h-auto mx-auto">
                <line x1="14" y1="34" x2="166" y2="34" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="14" y1="98" x2="166" y2="98" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="66" y1="10" x2="112" y2="122" stroke="#0f172a" stroke-width="1.7"/>
                <path d="M50,34 A26,26 0 0,0 86,58" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="64" y="51" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">108°</text>
                <path d="M74,98 A26,26 0 0,1 92,74" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="87" y="92" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">72°</text>
            </svg>`,

        // ข้อ 24 ตัวเลือก 2: 70° + 120° = 190°
        q24c2: `
            <svg viewBox="0 0 180 130" class="w-36 sm:w-40 h-auto mx-auto">
                <line x1="14" y1="42" x2="166" y2="24" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="14" y1="98" x2="166" y2="98" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="66" y1="10" x2="128" y2="122" stroke="#0f172a" stroke-width="1.7"/>
                <path d="M108,31 A24,24 0 0,1 92,57" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="98" y="49" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">70°</text>
                <path d="M102,75 A24,24 0 0,1 140,98" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="122" y="92" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">120°</text>
            </svg>`,

        // ข้อ 24 ตัวเลือก 3: 100° + 60° = 160°
        q24c3: `
            <svg viewBox="0 0 180 130" class="w-36 sm:w-40 h-auto mx-auto">
                <line x1="16" y1="30" x2="166" y2="48" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="16" y1="104" x2="166" y2="82" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="104" y1="10" x2="66" y2="122" stroke="#0f172a" stroke-width="1.7"/>
                <path d="M118,42 A24,24 0 0,1 87,63" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="105" y="56" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">100°</text>
                <path d="M84,72 A24,24 0 0,1 102,91" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="91" y="88" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">60°</text>
            </svg>`,

        // ข้อ 24 ตัวเลือก 4: 110° + 92° = 202°
        q24c4: `
            <svg viewBox="0 0 180 130" class="w-36 sm:w-40 h-auto mx-auto">
                <line x1="12" y1="54" x2="168" y2="54" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="78" y1="12" x2="40" y2="118" stroke="#0f172a" stroke-width="1.7"/>
                <line x1="136" y1="12" x2="140" y2="118" stroke="#0f172a" stroke-width="1.7"/>
                <path d="M54,78 A24,24 0 0,0 87,54" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="72" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">110°</text>
                <path d="M114,54 A24,24 0 0,0 138,78" fill="none" stroke="#2563eb" stroke-width="1.5"/>
                <text x="125" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="#0f172a">92°</text>
            </svg>`,

        // ตอนที่ 2 ข้อ 2: สี่เหลี่ยม ABCD มีเส้นทแยงมุม AC
        part2Q2: `
            <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <svg viewBox="0 0 320 175" class="w-full max-w-xs mx-auto h-auto">
                    <polygon points="58,28 286,28 254,152 26,152" fill="rgba(16,185,129,0.05)" stroke="#0f172a" stroke-width="1.8"/>
                    <line x1="58" y1="28" x2="254" y2="152" stroke="#0f172a" stroke-width="1.8"/>
                    <path d="M92,28 A34,34 0 0,1 87,46" fill="none" stroke="#dc2626" stroke-width="1.8"/>
                    <line x1="86" y1="36" x2="96" y2="39" stroke="#dc2626" stroke-width="1.6"/>
                    <path d="M220,152 A34,34 0 0,1 225,134" fill="none" stroke="#dc2626" stroke-width="1.8"/>
                    <line x1="216" y1="141" x2="226" y2="144" stroke="#dc2626" stroke-width="1.6"/>
                    <path d="M84,45 A32,32 0 0,1 50,59" fill="none" stroke="#2563eb" stroke-width="1.8"/>
                    <line x1="65" y1="53" x2="69" y2="63" stroke="#2563eb" stroke-width="1.6"/>
                    <line x1="70" y1="51" x2="74" y2="61" stroke="#2563eb" stroke-width="1.6"/>
                    <path d="M228,135 A32,32 0 0,1 262,121" fill="none" stroke="#2563eb" stroke-width="1.8"/>
                    <line x1="238" y1="119" x2="242" y2="129" stroke="#2563eb" stroke-width="1.6"/>
                    <line x1="243" y1="117" x2="247" y2="127" stroke="#2563eb" stroke-width="1.6"/>
                    <text x="45" y="28" font-size="15" font-weight="700" fill="#0f172a">A</text>
                    <text x="294" y="30" font-size="15" font-weight="700" fill="#0f172a">B</text>
                    <text x="262" y="158" font-size="15" font-weight="700" fill="#0f172a">C</text>
                    <text x="12" y="158" font-size="15" font-weight="700" fill="#0f172a">D</text>
                </svg>
            </div>`,

        // ตอนที่ 2 ข้อ 3: เส้นขนาน PQ // RS เส้นตัด TU ตัดที่จุด V และ W
        part2Q3: `
            <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <svg viewBox="0 0 340 190" class="w-full max-w-sm mx-auto h-auto">
                    <line x1="20" y1="56" x2="320" y2="56" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="20,56 28,52 28,60" fill="#0f172a"/>
                    <polygon points="320,56 312,52 312,60" fill="#0f172a"/>
                    <polyline points="118,50 127,56 118,62" fill="none" stroke="#2563eb" stroke-width="2"/>
                    <line x1="20" y1="140" x2="320" y2="140" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="20,140 28,136 28,144" fill="#0f172a"/>
                    <polygon points="320,140 312,136 312,144" fill="#0f172a"/>
                    <polyline points="212,134 221,140 212,146" fill="none" stroke="#2563eb" stroke-width="2"/>
                    <line x1="256" y1="14" x2="86" y2="180" stroke="#0f172a" stroke-width="1.8"/>
                    <polygon points="256,14 247,17 253,23" fill="#0f172a"/>
                    <polygon points="86,180 95,177 89,171" fill="#0f172a"/>
                    <circle cx="58" cy="56" r="3" fill="#0f172a"/>
                    <text x="58" y="45" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">P</text>
                    <circle cx="213" cy="56" r="3.5" fill="#dc2626"/>
                    <text x="200" y="46" text-anchor="middle" font-size="14" font-weight="700" fill="#dc2626">V</text>
                    <circle cx="290" cy="56" r="3" fill="#0f172a"/>
                    <text x="290" y="45" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">Q</text>
                    <circle cx="52" cy="140" r="3" fill="#0f172a"/>
                    <text x="52" y="160" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">R</text>
                    <circle cx="127" cy="140" r="3.5" fill="#dc2626"/>
                    <text x="142" y="158" text-anchor="middle" font-size="14" font-weight="700" fill="#dc2626">W</text>
                    <circle cx="282" cy="140" r="3" fill="#0f172a"/>
                    <text x="282" y="160" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">S</text>
                    <circle cx="236" cy="34" r="3" fill="#0f172a"/>
                    <text x="223" y="29" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">T</text>
                    <circle cx="106" cy="161" r="3" fill="#0f172a"/>
                    <text x="120" y="176" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">U</text>
                </svg>
            </div>`
    };

    /* ---------------------------------------------------------------------
       2. ชุดตัวเลือกสำหรับตอนที่ 2 (ระบบจะสุ่มลำดับให้อัตโนมัติทุกครั้งที่เริ่มสอบ)
       --------------------------------------------------------------------- */
    const modeOptions = [
        { value: "66", label: "66" },
        { value: "68", label: "68" },
        { value: "77", label: "77" },
        { value: "68 และ 77", label: "68 และ 77" },
        { value: "ไม่มีฐานนิยม", label: "ไม่มีฐานนิยม" }
    ];

    const reasonOptions = [
        { value: "กำหนดให้", label: "กำหนดให้" },
        { value: "ด้านร่วม", label: "ด้านร่วม" },
        { value: "มุมร่วม", label: "มุมร่วม" },
        { value: "มุมแย้ง", label: "มุมแย้ง" },
        { value: "มุมตรงข้าม", label: "มุมตรงข้าม" },
        { value: "ความสัมพันธ์แบบ ด้าน-มุม-ด้าน (ด.ม.ด.)", label: "ความสัมพันธ์แบบ ด้าน-มุม-ด้าน (ด.ม.ด.)" },
        { value: "ความสัมพันธ์แบบ มุม-ด้าน-มุม (ม.ด.ม.)", label: "ความสัมพันธ์แบบ มุม-ด้าน-มุม (ม.ด.ม.)" },
        { value: "ความสัมพันธ์แบบ ด้าน-ด้าน-ด้าน (ด.ด.ด.)", label: "ความสัมพันธ์แบบ ด้าน-ด้าน-ด้าน (ด.ด.ด.)" }
    ];

    const angleOptions = [
        { value: "SWV", label: "SŴV (หรือ VŴS)" },
        { value: "RWV", label: "RŴV (หรือ VŴR)" },
        { value: "RWU", label: "RŴU (หรือ UŴR)" },
        { value: "SWU", label: "SŴU (หรือ UŴS)" },
        { value: "PVT", label: "PV̂T (หรือ TV̂P)" },
        { value: "QVT", label: "QV̂T (หรือ TV̂Q)" }
    ];

    /* ---------------------------------------------------------------------
       3. ส่งออกข้อมูลแบบทดสอบทั้งหมดไปยัง window.EXAM_DATA
       --------------------------------------------------------------------- */
    window.EXAM_DATA = {
        // การตั้งค่าหลักของแบบทดสอบชุดนี้
        config: {
       
        // ====== สวิตช์เปิด-ปิดข้อสอบ (แก้ตรงนี้ได้เลย) ======
        isExamOpen: false, // เปลี่ยนเป็น true = เปิดสอบ | false = ปิดสอบ
        closedMessage: "ขณะนี้ระบบปิดรับการทำแบบทดสอบแล้ว กรุณารอคำสั่งจากครูผู้สอน",
        // ==================================================
          pageTitle: "แบบทดสอบกลางภาค ค22102 (ม.2) • โรงเรียนวีรวัฒน์โยธิน",
            logoText: "ว.ธ.",
            headerTitle: "แบบทดสอบกลางภาค ค22102 (ม.2)",
            headerSubtitle: "โรงเรียนวีรวัฒน์โยธิน • ภาคเรียนที่ 2/2569",
            badgeText: "STANDARD CLASS • ข้อสอบออนไลน์",
            schoolName: "โรงเรียนวีรวัฒน์โยธิน อำเภอเมือง จังหวัดสุรินทร์",
            examTitle: "แบบทดสอบกลางภาค ภาคเรียนที่ 2 ปีการศึกษา 2569",
            subjectTitle: "รายวิชาคณิตศาสตร์พื้นฐาน 4 (ค22102) ชั้นมัธยมศึกษาปีที่ 2",
            footerText: "กลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนวีรวัฒน์โยธิน • รายวิชา ค22102 ภาคเรียนที่ 2/2569",

            durationMinutes: 60,        // เวลาทำข้อสอบ (นาที)
            part1PerPage: 4,            // จำนวนข้อต่อหน้าของตอนที่ 1 (แบ่งหน้าอัตโนมัติ)
            part2PerPage: 4,            // จำนวนข้อต่อหน้าของตอนที่ 2 (แบ่งหน้าอัตโนมัติ)
            maxAllowedSwitches: 3,      // จำนวนครั้งสูงสุดที่อนุญาตให้สลับ/แบ่งหน้าจอ
            gracePeriodSeconds: 5,      // ช่วงเวลาผ่อนผัน (วินาที)

            classOptions: [
                "ม.2/1", "ม.2/2", "ม.2/3", "ม.2/4", "ม.2/5", "ม.2/6", "ม.2/7",
                "ม.2/8", "ม.2/9", "ม.2/10", "ม.2/11", "ม.2/12", "ม.2/13", "ม.2/14"
            ],

            // การเชื่อมต่อ Google Sheet & เมนูลับสำหรับครูผู้สอน
            spreadsheetId: "1-4ad0yxI51IQEA_sjoRcNksOVQgBHHiFY4PqBAGMXtw",
            sheetName: "ผลสอบ_ค22102_2569",
            defaultScriptUrl: "https://script.google.com/macros/s/AKfycbw1jcZVi0NRPxVU3KRnedPZLLZTGJ4EBcwJ2jowYFMHXVSLfCIh4-GkjEzkiTON_kNc/exec",
            storageKey: "k22102_google_script_url_v2",
            teacherPassword: "K4644"
        },

        // ตอนที่ 1: แบบปรนัย 4 ตัวเลือก (24 ข้อ ข้อละ 1 คะแนน = 24 คะแนน)
        part1Questions: [
            {
                id: 1,
                score: 1,
                question: "แผนภาพจุดแสดงน้ำหนัก (กิโลกรัม) ของนักเรียนชั้น ม.2/1 ของโรงเรียนแห่งหนึ่งดังนี้ นักเรียนที่หนักกี่กิโลกรัม มีจำนวนน้อยที่สุด",
                media: createDotPlotQ1(),
                options: ["38 กิโลกรัม", "40 กิโลกรัม", "44 กิโลกรัม", "46 กิโลกรัม"],
                answer: 3
            },
            {
                id: 2,
                score: 1,
                question: "แผนภาพต้น-ใบ แสดงผลการชั่งน้ำหนักนักเรียนจำนวน 35 คน ดังตาราง นักเรียนที่มีน้ำหนักอย่างน้อย 40 กิโลกรัม มีกี่คน",
                media: `
                    <div class="my-3 overflow-x-auto">
                        <table class="w-full max-w-md mx-auto text-sm border border-slate-300 rounded-xl overflow-hidden bg-white">
                            <thead class="bg-slate-100 text-slate-700 font-heading">
                                <tr>
                                    <th class="py-2 px-4 border-b border-r border-slate-300 w-20 text-center">ต้น</th>
                                    <th class="py-2 px-4 border-b border-slate-300 text-left">ใบ (หน่วย: กิโลกรัม)</th>
                                </tr>
                            </thead>
                            <tbody class="font-mono text-slate-800">
                                <tr>
                                    <td class="py-2 px-4 border-b border-r border-slate-200 text-center font-bold bg-slate-50">3</td>
                                    <td class="py-2 px-4 border-b border-slate-200 tracking-widest">7 8 8 8 9 9</td>
                                </tr>
                                <tr>
                                    <td class="py-2 px-4 border-b border-r border-slate-200 text-center font-bold bg-slate-50">4</td>
                                    <td class="py-2 px-4 border-b border-slate-200 tracking-widest">0 0 1 1 2 2 3 3 4 4 5 5 5 6 6 7 7</td>
                                </tr>
                                <tr>
                                    <td class="py-2 px-4 border-r border-slate-200 text-center font-bold bg-slate-50">5</td>
                                    <td class="py-2 px-4 tracking-widest">0 0 0 1 1 1 2 2 3 4 4 5</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>`,
                options: ["28 คน", "29 คน", "30 คน", "31 คน"],
                answer: 1
            },
            {
                id: 3,
                score: 1,
                question: "แผนภาพต้น-ใบ แสดงน้ำหนักโดยใช้หน่วยชั่งเป็นขีด (100 กรัม) ของทุเรียนแต่ละผลที่แม่ค้าขายได้เมื่อวันที่ 20 ธันวาคม 2568 ทุเรียนที่แม่ค้าขายได้มีน้ำหนักอยู่ในช่วงใดมากที่สุด",
                media: `
                    <div class="my-3 overflow-x-auto">
                        <table class="w-full max-w-sm mx-auto text-sm border border-slate-300 rounded-xl overflow-hidden bg-white">
                            <thead class="bg-slate-100 text-slate-700 font-heading">
                                <tr>
                                    <th class="py-2 px-4 border-b border-r border-slate-300 w-20 text-center">ต้น</th>
                                    <th class="py-2 px-4 border-b border-slate-300 text-left">ใบ (หน่วย: ขีด)</th>
                                </tr>
                            </thead>
                            <tbody class="font-mono text-slate-800">
                                <tr><td class="py-1.5 px-4 border-b border-r text-center font-bold bg-slate-50">1</td><td class="py-1.5 px-4 border-b tracking-widest">4 7 9</td></tr>
                                <tr><td class="py-1.5 px-4 border-b border-r text-center font-bold bg-slate-50">2</td><td class="py-1.5 px-4 border-b tracking-widest">0 1 2 5 8 9 9</td></tr>
                                <tr><td class="py-1.5 px-4 border-b border-r text-center font-bold bg-slate-50">3</td><td class="py-1.5 px-4 border-b tracking-widest">0 2 3 4 4</td></tr>
                                <tr><td class="py-1.5 px-4 border-r text-center font-bold bg-slate-50">4</td><td class="py-1.5 px-4 tracking-widest">0 1 4</td></tr>
                            </tbody>
                        </table>
                    </div>`,
                options: ["10–19 ขีด", "20–29 ขีด", "30–39 ขีด", "40–49 ขีด"],
                answer: 1
            },
            {
                id: 4,
                score: 1,
                question: "ตารางแจกแจงความถี่ต่อไปนี้แสดงผลการชั่งน้ำหนักเป็นกิโลกรัมของนักเรียนจำนวน 50 คน มีนักเรียนกี่คนที่มีน้ำหนักอยู่ในช่วง 41–64 กิโลกรัม",
                media: `
                    <div class="my-3 overflow-x-auto">
                        <table class="w-full max-w-sm mx-auto text-sm border border-slate-300 rounded-xl overflow-hidden bg-white text-center">
                            <thead class="bg-slate-100 text-slate-700 font-heading">
                                <tr>
                                    <th class="py-2 px-4 border-b border-r border-slate-300">น้ำหนัก (กก.)</th>
                                    <th class="py-2 px-4 border-b border-slate-300">จำนวนนักเรียน (คน)</th>
                                </tr>
                            </thead>
                            <tbody class="text-slate-800">
                                <tr><td class="py-1.5 border-b border-r">33–40</td><td class="py-1.5 border-b">13</td></tr>
                                <tr><td class="py-1.5 border-b border-r">41–48</td><td class="py-1.5 border-b">16</td></tr>
                                <tr><td class="py-1.5 border-b border-r">49–56</td><td class="py-1.5 border-b">9</td></tr>
                                <tr><td class="py-1.5 border-b border-r">57–64</td><td class="py-1.5 border-b">7</td></tr>
                                <tr><td class="py-1.5 border-b border-r">65–72</td><td class="py-1.5 border-b">5</td></tr>
                                <tr class="bg-slate-50 font-bold"><td class="py-2 border-r">รวม</td><td class="py-2">50</td></tr>
                            </tbody>
                        </table>
                    </div>`,
                options: ["30 คน", "32 คน", "34 คน", "35 คน"],
                answer: 1
            },
            {
                id: 5,
                score: 1,
                question: "ตารางแจกแจงความถี่แสดงผลการสอบวิชาคณิตศาสตร์ของนักเรียน 80 คน ซึ่งมีคะแนนเต็ม 120 คะแนน จำนวนนักเรียนที่สอบได้คะแนนต่ำกว่า 61 คะแนนคิดเป็นร้อยละเท่าไร",
                media: `
                    <div class="my-3 overflow-x-auto">
                        <table class="w-full max-w-sm mx-auto text-sm border border-slate-300 rounded-xl overflow-hidden bg-white text-center">
                            <thead class="bg-slate-100 text-slate-700 font-heading">
                                <tr>
                                    <th class="py-2 px-4 border-b border-r border-slate-300">คะแนน</th>
                                    <th class="py-2 px-4 border-b border-slate-300">จำนวนนักเรียน (คน)</th>
                                </tr>
                            </thead>
                            <tbody class="text-slate-800">
                                <tr><td class="py-1.5 border-b border-r">31–45</td><td class="py-1.5 border-b">8</td></tr>
                                <tr><td class="py-1.5 border-b border-r">46–60</td><td class="py-1.5 border-b">17</td></tr>
                                <tr><td class="py-1.5 border-b border-r">61–75</td><td class="py-1.5 border-b">10</td></tr>
                                <tr><td class="py-1.5 border-b border-r">76–90</td><td class="py-1.5 border-b">25</td></tr>
                                <tr><td class="py-1.5 border-b border-r">91–105</td><td class="py-1.5 border-b">15</td></tr>
                                <tr><td class="py-1.5 border-b border-r">ตั้งแต่ 106 ขึ้นไป</td><td class="py-1.5 border-b">5</td></tr>
                                <tr class="bg-slate-50 font-bold"><td class="py-2 border-r">รวม</td><td class="py-2">80</td></tr>
                            </tbody>
                        </table>
                    </div>`,
                options: ["25", "30", "31.25", "35.50"],
                answer: 2
            },
            {
                id: 6,
                score: 1,
                question: "อายุ (ปี) ของผู้มาใช้บริการห้องสมุดประชาชนแห่งหนึ่งเป็นดังนี้ ผู้มาใช้บริการห้องสมุดที่อายุมากที่สุดต่างจากผู้มาใช้บริการห้องสมุดที่อายุน้อยที่สุดเท่าใด",
                media: `
                    <div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 font-mono text-sm sm:text-base text-center leading-8 text-slate-800">
                        <div>18 &nbsp; 32 &nbsp; 40 &nbsp; 35 &nbsp; 15 &nbsp; 12 &nbsp; 16 &nbsp; 27 &nbsp; 10 &nbsp; 17</div>
                        <div>25 &nbsp; 14 &nbsp; 20 &nbsp; 16 &nbsp; 12 &nbsp; 25 &nbsp; 8 &nbsp; 9 &nbsp; 37 &nbsp; 24</div>
                        <div>13 &nbsp; 16 &nbsp; 15 &nbsp; 10 &nbsp; 50 &nbsp; 17 &nbsp; 12 &nbsp; 40 &nbsp; 45 &nbsp; 29</div>
                        <div>15 &nbsp; 15 &nbsp; 32 &nbsp; 13 &nbsp; 19 &nbsp; 22 &nbsp; 27 &nbsp; 17 &nbsp; 55 &nbsp; 30</div>
                    </div>`,
                options: ["45", "46", "47", "48"],
                answer: 2
            },
            {
                id: 7,
                score: 1,
                question: "ฮิสโทแกรมแสดงข้อมูลน้ำหนักของนักเรียนชั้นมัธยมศึกษาปีที่ 2 ของโรงเรียนแห่งหนึ่งดังนี้ นักเรียนที่มีน้ำหนักน้อยกว่า 60 กิโลกรัม มีกี่คน",
                media: createHistogramQ7(),
                options: ["20 คน", "21 คน", "22 คน", "23 คน"],
                answer: 2
            },
            {
                id: 8,
                score: 1,
                question: "ค่าเฉลี่ยของข้อมูล 20, 30, 40, 50, 60, 70, 80, 90 ตรงกับข้อใด",
                options: ["55", "60", "65", "70"],
                answer: 0
            },
            {
                id: 9,
                score: 1,
                question: "ค่าเฉลี่ยของข้อมูล 18, 20, 30, 15, 20, 35, 50, 14 ตรงกับข้อใด",
                options: ["24.50", "24.75", "25", "25.25"],
                answer: 3
            },
            {
                id: 10,
                score: 1,
                question: "มัธยฐานของข้อมูล 10, 18, 17, 20, 21, 9, 11 ตรงกับข้อใด",
                options: ["11", "17", "18", "20"],
                answer: 1
            },
            {
                id: 11,
                score: 1,
                question: "มัธยฐานของข้อมูล 55, 35, 45, 25, 65, 95, 85, 75 ตรงกับข้อใด",
                options: ["50", "55", "60", "65"],
                answer: 2
            },
            {
                id: 12,
                score: 1,
                question: "ฐานนิยมของข้อมูล 18, 20, 30, 14, 20, 35, 50, 14, 15, 16 ตรงกับข้อใด",
                options: ["50", "35", "14 และ 20", "ไม่มีฐานนิยม"],
                answer: 2
            },
            {
                id: 13,
                score: 1,
                question: "ฐานนิยมของข้อมูล 20, 30, 40, 50, 60, 70, 80, 90, 100, 110 ตรงกับข้อใด",
                options: ["50 และ 60", "100", "110", "ไม่มีฐานนิยม"],
                answer: 3
            },
            {
                id: 14,
                score: 1,
                question: "รูปสามเหลี่ยมคู่ใดเท่ากันทุกประการ โดยมีความสัมพันธ์แบบ ด้าน-มุม-ด้าน (ด.ม.ด.)",
                isSvgChoices: true,
                options: [
                    geoSVGs.sasRightOverlap,
                    geoSVGs.sssSharedSide,
                    geoSVGs.asaSharedAltitude,
                    geoSVGs.aaaNotCongruent
                ],
                answer: 0
            },
            {
                id: 15,
                score: 1,
                question: "รูปสามเหลี่ยมคู่ใดเท่ากันทุกประการ โดยมีความสัมพันธ์แบบ ด้าน-ด้าน-ด้าน (ด.ด.ด.)",
                isSvgChoices: true,
                options: [
                    geoSVGs.sasRightOverlap,
                    geoSVGs.sssSharedSide,
                    geoSVGs.asaSharedAltitude,
                    geoSVGs.aaaNotCongruent
                ],
                answer: 1
            },
            {
                id: 16,
                score: 1,
                question: "รูปสามเหลี่ยมคู่ใดเท่ากันทุกประการ โดยมีความสัมพันธ์แบบ มุม-ด้าน-มุม (ม.ด.ม.)",
                isSvgChoices: true,
                options: [
                    geoSVGs.sasRightOverlap,
                    geoSVGs.sssSharedSide,
                    geoSVGs.asaSharedAltitude,
                    geoSVGs.ssaNotCongruent
                ],
                answer: 2
            },
            {
                id: 17,
                score: 1,
                question: "รูปสามเหลี่ยมคู่ที่กำหนดให้ต่อไปนี้เท่ากันทุกประการ โดยมีความสัมพันธ์แบบใด",
                media: `<div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">${geoSVGs.bowtieSAS}</div>`,
                options: ["ด้าน-มุม-ด้าน", "มุม-ด้าน-มุม", "มุม-มุม-มุม", "ด้าน-ด้าน-ด้าน"],
                answer: 0
            },
            {
                id: 18,
                score: 1,
                question: "รูปสามเหลี่ยมคู่ที่กำหนดให้ต่อไปนี้เท่ากันทุกประการ โดยมีความสัมพันธ์แบบใด",
                media: `<div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">${geoSVGs.sssSharedSide}</div>`,
                options: ["ด้าน-มุม-ด้าน", "มุม-ด้าน-มุม", "มุม-มุม-มุม", "ด้าน-ด้าน-ด้าน"],
                answer: 3
            },
            {
                id: 19,
                score: 1,
                question: "รูปสามเหลี่ยมคู่ที่กำหนดให้ต่อไปนี้เท่ากันทุกประการ โดยมีความสัมพันธ์แบบใด",
                media: `<div class="my-3 bg-slate-50 border border-slate-200 rounded-2xl p-3">${geoSVGs.asaSharedAltitude}</div>`,
                options: ["ด้าน-มุม-ด้าน", "มุม-ด้าน-มุม", "มุม-มุม-มุม", "ด้าน-ด้าน-ด้าน"],
                answer: 1
            },
            {
                id: 20,
                score: 1,
                question: "รูปสามเหลี่ยมคู่ใดสามารถสรุปได้ว่าเท่ากันทุกประการ",
                isSvgChoices: true,
                options: [
                    geoSVGs.aaaNotCongruent,
                    geoSVGs.ssaNotCongruent,
                    geoSVGs.bowtieInsufficient,
                    geoSVGs.sasRightOverlap
                ],
                answer: 3
            },
            {
                id: 21,
                score: 1,
                question: "จากภาพที่กำหนดให้ มุม y มีขนาดเท่ากับข้อใด",
                media: geoSVGs.q21Parallel,
                options: ["50°", "80°", "110°", "180°"],
                answer: 2
            },
            {
                id: 22,
                score: 1,
                question: "จากภาพที่กำหนดให้ (AB // CD) มุม x มีขนาดเท่ากับข้อใด",
                media: geoSVGs.q22Parallel,
                options: ["180°", "138°", "90°", "42°"],
                answer: 3
            },
            {
                id: 23,
                score: 1,
                question: "กำหนดให้ l₁ // l₂ และเส้นตรง m เป็นเส้นตัดดังรูป ค่าของ x ตรงกับข้อใด",
                media: geoSVGs.q23Parallel,
                options: ["68°", "112°", "135°", "180°"],
                answer: 1
            },
            {
                id: 24,
                score: 1,
                question: "ข้อใดสามารถสรุปได้ว่าเส้นตรงหนึ่งคู่ขนานกัน",
                isSvgChoices: true,
                options: [geoSVGs.q24c1, geoSVGs.q24c2, geoSVGs.q24c3, geoSVGs.q24c4],
                answer: 0
            }
        ],

        // ตอนที่ 2: แบบอัตนัย / เติมคำตอบ (รวมโจทย์ ตัวเลือก เกณฑ์ตรวจ และเฉลยไว้ในที่เดียว)
        // รูปแบบ layout ที่รองรับ:
        //   - "grid"   : ช่องกรอก/เลือกตอบเรียงเป็นตาราง 2 คอลัมน์
        //   - "rows"   : แถวพิสูจน์ ซ้ายเป็นข้อความ ขวาเป็นตัวเลือก
        //   - "groups" : แบ่งกล่องข้อย่อยตามสี (theme: "blue" หรือ "emerald")
        part2Questions: [
            {
                id: 1,
                title: "ตอนที่ 2 ข้อ 1",
                question: "แผนภาพต้น-ใบ แทนคะแนนสอบของนักเรียนกลุ่มหนึ่งซึ่งมี 15 คน (คะแนนเต็ม 100 คะแนน) ดังนี้ จงหาค่าต่อไปนี้",
                media: `
                    <div class="my-3 overflow-x-auto">
                        <table class="w-full max-w-md mx-auto text-sm border border-slate-300 rounded-xl overflow-hidden bg-white">
                            <thead class="bg-emerald-50 text-emerald-900 font-heading">
                                <tr>
                                    <th class="py-2 px-4 border-b border-r border-slate-300 w-24 text-center">ต้น</th>
                                    <th class="py-2 px-4 border-b border-slate-300 text-left">ใบ (หน่วย: คะแนน)</th>
                                </tr>
                            </thead>
                            <tbody class="font-mono text-slate-800">
                                <tr><td class="py-1.5 px-4 border-b border-r text-center font-bold bg-slate-50">4</td><td class="py-1.5 px-4 border-b tracking-widest">5 8</td></tr>
                                <tr><td class="py-1.5 px-4 border-b border-r text-center font-bold bg-slate-50">5</td><td class="py-1.5 px-4 border-b tracking-widest">4 5 9</td></tr>
                                <tr><td class="py-1.5 px-4 border-b border-r text-center font-bold bg-slate-50">6</td><td class="py-1.5 px-4 border-b tracking-widest">1 4 8 9</td></tr>
                                <tr><td class="py-1.5 px-4 border-b border-r text-center font-bold bg-slate-50">7</td><td class="py-1.5 px-4 border-b tracking-widest">3 7 7 8</td></tr>
                                <tr><td class="py-1.5 px-4 border-r text-center font-bold bg-slate-50">8</td><td class="py-1.5 px-4 tracking-widest">0 2</td></tr>
                            </tbody>
                        </table>
                    </div>`,
                layout: "grid",
                subQuestions: [
                    {
                        id: "p2_1_1",
                        type: "number",
                        label: "1.1 ผลรวมของข้อมูลทั้งหมด (คะแนน)",
                        reviewLabel: "ข้อ 1.1 ผลรวมของข้อมูลทั้งหมด",
                        placeholder: "กรอกตัวเลข เช่น 950",
                        answer: 990,
                        expectedText: "990 คะแนน",
                        pts: 0.5
                    },
                    {
                        id: "p2_1_2",
                        type: "number",
                        label: "1.2 ค่าเฉลี่ยเลขคณิตของข้อมูลชุดนี้ (คะแนน)",
                        reviewLabel: "ข้อ 1.2 ค่าเฉลี่ยเลขคณิตของข้อมูลชุดนี้",
                        placeholder: "กรอกตัวเลข เช่น 65",
                        answer: 66,
                        tolerance: 0.011,
                        expectedText: "66 คะแนน",
                        pts: 0.5
                    },
                    {
                        id: "p2_1_3",
                        type: "number",
                        label: "1.3 มัธยฐานของข้อมูลชุดนี้ (คะแนน)",
                        reviewLabel: "ข้อ 1.3 มัธยฐานของข้อมูลชุดนี้",
                        placeholder: "กรอกตัวเลข เช่น 65",
                        answer: 68,
                        expectedText: "68 คะแนน",
                        pts: 0.5
                    },
                    {
                        id: "p2_1_4",
                        type: "select",
                        label: "1.4 ฐานนิยมของข้อมูลชุดนี้",
                        reviewLabel: "ข้อ 1.4 ฐานนิยมของข้อมูลชุดนี้",
                        placeholder: "-- เลือกคำตอบ --",
                        options: modeOptions,
                        answer: "77",
                        expectedText: "77 คะแนน",
                        pts: 0.5
                    }
                ]
            },
            {
                id: 2,
                title: "ตอนที่ 2 ข้อ 2",
                question: "กำหนดให้ ABCD มี AC เป็นเส้นทแยงมุม, BÂC = DĈA และ AĈB = CÂD จงเลือกเหตุผลเติมลงในช่องว่างเพื่อพิสูจน์ว่า △ABC ≅ △CDA",
                media: geoSVGs.part2Q2,
                layout: "rows",
                sectionTitle: "พิสูจน์:",
                subQuestions: [
                    {
                        id: "p2_2_1",
                        type: "select",
                        label: "1.   BÂC = DĈA",
                        reviewLabel: "ข้อ 2 (1) เหตุผลที่ BÂC = DĈA",
                        placeholder: "-- เลือกเหตุผล --",
                        options: reasonOptions,
                        answer: "กำหนดให้",
                        expectedText: "กำหนดให้",
                        pts: 0.5
                    },
                    {
                        id: "p2_2_2",
                        type: "select",
                        label: "2.   AC = CA",
                        reviewLabel: "ข้อ 2 (2) เหตุผลที่ AC = CA",
                        placeholder: "-- เลือกเหตุผล --",
                        options: reasonOptions,
                        answer: "ด้านร่วม",
                        expectedText: "ด้านร่วม",
                        pts: 0.5
                    },
                    {
                        id: "p2_2_3",
                        type: "select",
                        label: "3.   AĈB = CÂD",
                        reviewLabel: "ข้อ 2 (3) เหตุผลที่ AĈB = CÂD",
                        placeholder: "-- เลือกเหตุผล --",
                        options: reasonOptions,
                        answer: "กำหนดให้",
                        expectedText: "กำหนดให้",
                        pts: 0.5
                    },
                    {
                        id: "p2_2_4",
                        type: "select",
                        label: "4.   △ABC ≅ △CDA",
                        reviewLabel: "ข้อ 2 (4) เหตุผลที่ △ABC ≅ △CDA",
                        placeholder: "-- เลือกเหตุผล --",
                        options: reasonOptions,
                        answer: "ความสัมพันธ์แบบ มุม-ด้าน-มุม (ม.ด.ม.)",
                        expectedText: "ความสัมพันธ์แบบ มุม-ด้าน-มุม (ม.ด.ม.)",
                        pts: 0.5
                    }
                ]
            },
            {
                id: 3,
                title: "ตอนที่ 2 ข้อ 3",
                question: "กำหนดให้ PQ // RS และ TU ตัด PQ และ RS ที่จุด V และจุด W ตามลำดับ จงระบุคู่มุมต่อไปนี้ให้ถูกต้อง",
                media: geoSVGs.part2Q3,
                layout: "groups",
                groups: [
                    {
                        title: "3.1 มุมภายในที่มีขนาดเท่ากัน ได้แก่",
                        theme: "blue",
                        subQuestions: [
                            {
                                id: "p2_3_1a",
                                type: "select",
                                label: "มุม PV̂W เท่ากับ",
                                reviewLabel: "ข้อ 3.1 มุมภายในที่เท่ากับ มุม PV̂W",
                                placeholder: "-- เลือกมุม --",
                                options: angleOptions,
                                answer: "SWV",
                                expectedText: "SŴV (หรือ VŴS)",
                                pts: 0.5
                            },
                            {
                                id: "p2_3_1b",
                                type: "select",
                                label: "มุม QV̂W เท่ากับ",
                                reviewLabel: "ข้อ 3.1 มุมภายในที่เท่ากับ มุม QV̂W",
                                placeholder: "-- เลือกมุม --",
                                options: angleOptions,
                                answer: "RWV",
                                expectedText: "RŴV (หรือ VŴR)",
                                pts: 0.5
                            }
                        ]
                    },
                    {
                        title: "3.2 มุมภายนอกที่มีขนาดเท่ากัน ได้แก่",
                        theme: "emerald",
                        subQuestions: [
                            {
                                id: "p2_3_2a",
                                type: "select",
                                label: "มุม PV̂T เท่ากับ",
                                reviewLabel: "ข้อ 3.2 มุมภายนอกที่เท่ากับ มุม PV̂T",
                                placeholder: "-- เลือกมุม --",
                                options: angleOptions,
                                answer: "SWU",
                                expectedText: "SŴU (หรือ UŴS)",
                                pts: 0.5
                            },
                            {
                                id: "p2_3_2b",
                                type: "select",
                                label: "มุม QV̂T เท่ากับ",
                                reviewLabel: "ข้อ 3.2 มุมภายนอกที่เท่ากับ มุม QV̂T",
                                placeholder: "-- เลือกมุม --",
                                options: angleOptions,
                                answer: "RWU",
                                expectedText: "RŴU (หรือ UŴR)",
                                pts: 0.5
                            }
                        ]
                    }
                ]
            }
        ]
    };
})();
