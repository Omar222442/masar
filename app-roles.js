if(window.A)window.print=function(){A.print()};

    const SURAHS_START_PAGE = [
      { n: "الفاتحة", p: 1 }, { n: "البقرة", p: 2 }, { n: "آل عمران", p: 50 }, { n: "النساء", p: 77 },
      { n: "المائدة", p: 106 }, { n: "الأنعام", p: 128 }, { n: "الأعراف", p: 151 }, { n: "الأنفال", p: 177 },
      { n: "التوبة", p: 187 }, { n: "يونس", p: 208 }, { n: "هود", p: 221 }, { n: "يوسف", p: 235 },
      { n: "الرعد", p: 249 }, { n: "إبراهيم", p: 255 }, { n: "الحجر", p: 262 }, { n: "النحل", p: 267 },
      { n: "الإسراء", p: 282 }, { n: "الكهف", p: 293 }, { n: "مريم", p: 305 }, { n: "طه", p: 312 },
      { n: "الأنبياء", p: 322 }, { n: "الحج", p: 332 }, { n: "المؤمنون", p: 342 }, { n: "النور", p: 350 },
      { n: "الفرقان", p: 359 }, { n: "الشعراء", p: 367 }, { n: "النمل", p: 377 }, { n: "القصص", p: 385 },
      { n: "العنكبوت", p: 396 }, { n: "الروم", p: 404 }, { n: "لقمان", p: 411 }, { n: "السجدة", p: 415 },
      { n: "الأحزاب", p: 418 }, { n: "سبأ", p: 428 }, { n: "فاطر", p: 434 }, { n: "يس", p: 440 },
      { n: "الصافات", p: 446 }, { n: "ص", p: 453 }, { n: "الزمر", p: 458 }, { n: "غافر", p: 467 },
      { n: "فصلت", p: 477 }, { n: "الشورى", p: 483 }, { n: "الزخرف", p: 489 }, { n: "الدخان", p: 496 },
      { n: "الجاثية", p: 499 }, { n: "الأحقاف", p: 502 }, { n: "محمد", p: 507 }, { n: "الفتح", p: 511 },
      { n: "الحجرات", p: 515 }, { n: "ق", p: 518 }, { n: "الذاريات", p: 520 }, { n: "الطور", p: 523 },
      { n: "النجم", p: 526 }, { n: "القمر", p: 528 }, { n: "الرحمن", p: 531 }, { n: "الواقعة", p: 534 },
      { n: "الحديد", p: 537 }, { n: "المجادلة", p: 542 }, { n: "الحشر", p: 545 }, { n: "الممتحنة", p: 549 },
      { n: "الصف", p: 551 }, { n: "الجمعة", p: 553 }, { n: "المنافقون", p: 554 }, { n: "التغابن", p: 556 },
      { n: "الطلاق", p: 558 }, { n: "التحريم", p: 560 }, { n: "الملك", p: 562 }, { n: "القلم", p: 564 },
      { n: "الحاقة", p: 566 }, { n: "المعارج", p: 568 }, { n: "نوح", p: 570 }, { n: "الجن", p: 572 },
      { n: "المزمل", p: 574 }, { n: "المدثر", p: 575 }, { n: "القيامة", p: 577 }, { n: "الإنسان", p: 578 },
      { n: "المرسلات", p: 580 }, { n: "النبأ", p: 582 }, { n: "النازعات", p: 583 }, { n: "عبس", p: 585 },
      { n: "التكوير", p: 586 }, { n: "الانفطار", p: 587 }, { n: "المطففين", p: 587 }, { n: "الانشقاق", p: 589 },
      { n: "البروج", p: 590 }, { n: "الطارق", p: 591 }, { n: "الأعلى", p: 591 }, { n: "الغاشية", p: 592 },
      { n: "الفجر", p: 593 }, { n: "البلد", p: 594 }, { n: "الشمس", p: 595 }, { n: "الليل", p: 595 },
      { n: "الضحى", p: 596 }, { n: "الشرح", p: 596 }, { n: "التين", p: 597 }, { n: "العلق", p: 597 },
      { n: "القدر", p: 598 }, { n: "البينة", p: 598 }, { n: "الزلزلة", p: 599 }, { n: "العاديات", p: 599 },
      { n: "القارعة", p: 600 }, { n: "التكاثر", p: 600 }, { n: "العصر", p: 601 }, { n: "الهمزة", p: 601 },
      { n: "الفيل", p: 601 }, { n: "قريش", p: 602 }, { n: "الماعون", p: 602 }, { n: "الكوثر", p: 602 },
      { n: "الكافرون", p: 603 }, { n: "النصر", p: 603 }, { n: "المسد", p: 603 }, { n: "الإخلاص", p: 604 },
      { n: "الفلق", p: 604 }, { n: "الناس", p: 604 }
    ];

    const HIJRI_MONTHS = [
      "", "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى",
      "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"
    ];
    const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];


    // Cached Quran.com API page lookup map: pageNum -> { firstSurah, firstAyah, lastSurah, lastAyah }
    const pageCache = {};
    // Pre-populate pageCache from embedded offline Madinah Mushaf 1441 AH DB (100% offline!)
    for (let p = 1; p <= 604; p++) {
      const e = MUSHAF_1441_PAGES[p];
      if (e) {
        pageCache[p] = {
          firstSurah: MUSHAF_SURAHS_META[e[0] - 1][0],
          firstAyah: e[1],
          lastSurah: MUSHAF_SURAHS_META[e[2] - 1][0],
          lastAyah: e[3]
        };
      }
    }
    let uploadedImageDataUrl = null;
    let useOmarSample = false;
    let isBlankTemplate = true;

    // ===== Day checkmarks + evaluation (saved with the project) =====
    let dayMarks = {checks:{}, evals:{}};
    let postponedDays = []; // أيام غياب مؤجلة (0..19) — تُحفظ مع المشروع وتتزامن معه (تكافؤ مع العادي)
    window.__masarPostpone = {
      list: function(){ return postponedDays.slice(); },
      add: function(day){
        day = +day; if(!(day>=0&&day<=19)||postponedDays.includes(day)) return false;
        for(let d=19;d>=day;d--){ if(dayMarks.checks[d]) dayMarks.checks[d+1]=dayMarks.checks[d]; else delete dayMarks.checks[d+1];
          if(dayMarks.evals[d]) dayMarks.evals[d+1]=dayMarks.evals[d]; else delete dayMarks.evals[d+1]; }
        delete dayMarks.checks[day]; delete dayMarks.evals[day];
        postponedDays.push(day); postponedDays.sort((a,b)=>a-b);
        renderSheet(); try{ persistMarks(); }catch(e){}
        return true;
      },
      remove: function(day){
        day = +day; const i=postponedDays.indexOf(day); if(i<0) return false;
        for(let d=day;d<=19;d++){ if(dayMarks.checks[d+1]) dayMarks.checks[d]=dayMarks.checks[d+1]; else delete dayMarks.checks[d];
          if(dayMarks.evals[d+1]) dayMarks.evals[d]=dayMarks.evals[d+1]; else delete dayMarks.evals[d]; }
        postponedDays.splice(i,1);
        renderSheet(); try{ persistMarks(); }catch(e){}
        return true;
      }
    };
    const EVAL_OPTS = ["", "ممتاز", "جيد جدًا", "جيد", "يُعاد"];
    function chkHtml(day, kind){
      const on = !!(dayMarks.checks[day] && dayMarks.checks[day][kind]);
      return `<button type="button" class="chk-box${on ? " on" : ""}" data-mark="${day}:${kind}" aria-label="تأشير بالصح" title="اضغط لوضع علامة صح">${on ? "✓" : ""}</button>`;
    }
    function evalHtml(day){
      const v = dayMarks.evals[day] || "";
      return `<select class="eval-sel" data-eval="${day}" aria-label="التقييم">${EVAL_OPTS.map(o => `<option value="${o}"${o === v ? " selected" : ""}>${o || "—"}</option>`).join("")}</select><span class="eval-print">${v}</span>`;
    }

    function formatQtyArabic(q) {
      if (Math.abs(q - 0.25) < 0.01) return "ربع وجه";
      if (Math.abs(q - 0.5) < 0.01) return "نصف وجه";
      if (Math.abs(q - 0.75) < 0.01) return "ثلاثة أرباع وجه";
      if (Math.abs(q - 1) < 0.01) return "وجه واحد";
      if (Math.abs(q - 1.5) < 0.01) return "وجه ونصف";
      if (Math.abs(q - 2) < 0.01) return "وجهان";
      return `${toArabicDigits(q)} وجه`;
    }

    function toArabicDigits(val) {
      return String(val).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
    }

    function getSurahForPage(pageNum) {
      let found = SURAHS_START_PAGE[0].n;
      for (const s of SURAHS_START_PAGE) {
        if (s.p <= pageNum) found = s.n;
        else break;
      }
      return found;
    }

    function showToast(msg) {
      const el = document.getElementById("toast");
      el.textContent = msg;
      el.classList.add("show");
      setTimeout(() => el.classList.remove("show"), 2600);
    }
    window.showToast = showToast;

    function setStatus(elId, type, msg) {
      const el = document.getElementById(elId);
      el.className = `status-box show status-${type}`;
      el.textContent = msg;
    }

    function formatPageLabel(p) {
      if (pageCache[p]) {
        const c = pageCache[p];
        if (c.firstSurah === c.lastSurah) {
          return `${c.firstSurah} ${toArabicDigits(c.firstAyah)} - ${toArabicDigits(c.lastAyah)}`;
        }
        return `${c.firstSurah} ${toArabicDigits(c.firstAyah)} - ${c.lastSurah} ${toArabicDigits(c.lastAyah)}`;
      }
      return `${getSurahForPage(p)} (ص ${toArabicDigits(p)})`;
    }

    function formatRangeLabel(pStart, pEnd) {
      if (pageCache[pStart] && pageCache[pEnd]) {
        const ca = pageCache[pStart], cb = pageCache[pEnd];
        if (ca.firstSurah === cb.lastSurah) {
          return `${ca.firstSurah} ${toArabicDigits(ca.firstAyah)} - ${toArabicDigits(cb.lastAyah)}`;
        }
        return `${ca.firstSurah} ${toArabicDigits(ca.firstAyah)} - ${cb.lastSurah} ${toArabicDigits(cb.lastAyah)}`;
      }
      const sa = getSurahForPage(pStart);
      const sb = getSurahForPage(pEnd);
      if (pStart === pEnd) return `${sa} (ص ${toArabicDigits(pStart)})`;
      if (sa === sb) return `${sa} (ص ${toArabicDigits(pStart)}-${toArabicDigits(pEnd)})`;
      return `${sa} ${toArabicDigits(pStart)} - ${sb} ${toArabicDigits(pEnd)}`;
    }

    function nextSurahAyah(surahNum, ayahNum) {
      const meta = MUSHAF_SURAHS_META[surahNum - 1];
      if (meta && ayahNum < meta[3]) return [surahNum, ayahNum + 1];
      if (surahNum < 114) return [surahNum + 1, 1];
      return [surahNum, ayahNum];
    }

    function compareSA(s1, a1, s2, a2) {
      return s1 !== s2 ? s1 - s2 : a1 - a2;
    }

    function formatSubPageLabel(p, fStart, fEnd) {
      const e = MUSHAF_1441_PAGES[p];
      const sp = MUSHAF_1441_SPLITS[p];
      if (!e || !sp) return formatPageLabel(p);

      // Snap fraction cleanly to the 4 Mushaf quarter stops: 0, 0.25, 0.5, 0.75, 1.0
      const qStop = (frac) => {
        if (frac < 0.125) return 0;
        if (frac < 0.375) return 1;
        if (frac < 0.625) return 2;
        if (frac < 0.875) return 3;
        return 4;
      };
      const stopEnd = [null, [sp[0], sp[1]], [sp[2], sp[3]], [sp[4], sp[5]], [e[2], e[3]]];
      const sIdx = qStop(fStart);
      const eIdx = Math.max(sIdx + 1, qStop(fEnd));
      let st;
      if (sIdx === 0) {
        st = [e[0], e[1]];
      } else {
        const nxt = nextSurahAyah(stopEnd[sIdx][0], stopEnd[sIdx][1]);
        st = compareSA(nxt[0], nxt[1], e[2], e[3]) > 0 ? [e[2], e[3]] : nxt;
      }
      let en = stopEnd[Math.min(4, eIdx)];
      if (compareSA(st[0], st[1], en[0], en[1]) > 0) en = st;

      const sName = MUSHAF_SURAHS_META[st[0] - 1][0];
      const eName = MUSHAF_SURAHS_META[en[0] - 1][0];
      if (st[0] === en[0]) {
        if (st[1] === en[1]) return `${sName} ${toArabicDigits(st[1])}`;
        return `${sName} ${toArabicDigits(st[1])} - ${toArabicDigits(en[1])}`;
      }
      return `${sName} ${toArabicDigits(st[1])} - ${eName} ${toArabicDigits(en[1])}`;
    }

    function buildHijriDays(startMonth, startDay, monthLen, count = 20) {
      const res = [];
      let m = startMonth, d = startDay, len = monthLen;
      let wd = 0; // Starts Sunday
      for (let i = 0; i < count; i++) {
        res.push({ dayName: WEEKDAYS[wd], dateLabel: `${m}/${d}`, m, d });
        d++;
        if (d > len) {
          d = 1;
          m = (m % 12) + 1;
          len = 30;
        }
        wd++;
        if (wd === 5) {
          // Skip Fri & Sat
          d += 2;
          if (d > len) {
            d -= len;
            m = (m % 12) + 1;
            len = 30;
          }
          wd = 0;
        }
      }
      return res;
    }

    function computeSequencePages(startPage, direction, newQty, daysCount = 20) {
      const totalPages = Math.max(1, Math.round(newQty * daysCount));
      const seq = [];
      let cur = startPage;
      if (direction === "up") {
        // Group pages surah-by-surah going up toward Al-Fatihah, pages ascending inside each surah
        let collected = 0;
        let currentSurahName = getSurahForPage(cur);
        while (collected < totalPages && cur >= 1) {
          // Find all pages of currentSurahName starting from cur
          const surahObjIdx = SURAHS_START_PAGE.findIndex((s, idx) => {
            const nextP = SURAHS_START_PAGE[idx + 1] ? SURAHS_START_PAGE[idx + 1].p : 605;
            return cur >= s.p && cur < nextP;
          });
          const sObj = SURAHS_START_PAGE[surahObjIdx];
          const sEnd = SURAHS_START_PAGE[surahObjIdx + 1] ? SURAHS_START_PAGE[surahObjIdx + 1].p - 1 : 604;
          for (let p = cur; p <= sEnd && collected < totalPages; p++) {
            seq.push(p);
            collected++;
          }
          cur = sObj.p - 1;
        }
      } else {
        for (let i = 0; i < totalPages && cur <= 604; i++, cur++) {
          seq.push(cur);
        }
      }
      return seq;
    }

    function groupPagesBySurah(pages) {
      const groups = [];
      for (const p of pages) {
        const s = getSurahForPage(p);
        const last = groups[groups.length - 1];
        if (last && last.surah === s) last.pages.push(p);
        else groups.push({ surah: s, pages: [p] });
      }
      return groups;
    }

    function renderBlankTemplate() {
      window.__masarSheetData = {blank:true, rows:[], meta:{}};
      const bTeacher = document.getElementById("inTeacher").value.trim();
      const bHalaqah = document.getElementById("inHalaqah").value.trim();
      const bComplex = document.getElementById("inComplex").value.trim();
      const bOrg = document.getElementById("inOrg").value.trim();
      const showNew = document.getElementById("chkNew").checked;
      const showMinor = document.getElementById("chkMinor").checked;
      const showMajor = document.getElementById("chkMajor").checked;
      const activeCols = [];
      if (showNew) activeCols.push("new");
      if (showMinor) activeCols.push("minor");
      if (showMajor) activeCols.push("major");
      const totalColspan = 4 + activeCols.length;
      const flexShare = activeCols.length > 0 ? (65 / activeCols.length).toFixed(1) : 0;
      const dayW = activeCols.length === 0 ? "25%" : "10%";
      const dateW = activeCols.length === 0 ? "20%" : "8%";
      const evalW = activeCols.length === 0 ? "28%" : "9%";
      const sigW = activeCols.length === 0 ? "27%" : "8%";

      const trackerRowHtml = `<div class="pages-row">` +
        `<div class="surah-badge"></div>` +
        `<div class="page-box"><span class="page-circle"></span></div>`.repeat(5) +
        `<div class="surah-badge"></div>` +
        `<div class="page-box"><span class="page-circle"></span></div>`.repeat(5) +
        `</div>`;

      const weeksHtml = [0, 1, 2, 3].map(w => {
        const header = `<tr class="week-row"><td colspan="${totalColspan}">الأسبوع ${toArabicDigits(w + 1)}</td></tr>`;
        const wRows = WEEKDAYS.map(dayName => `
          <tr>
            <td class="col-day" style="width:${dayW};">${dayName}</td>
            <td class="col-date" style="width:${dateW};"></td>
            ${showNew ? `<td class="col-new" style="width:${flexShare}%;"><div class="cell-flex"><span class="cell-text"></span><span class="chk-box"></span></div></td>` : ""}
            <td class="col-eval" style="width:${evalW};"></td>
            ${showMinor ? `<td class="col-minor" style="width:${flexShare}%;"><div class="cell-flex"><span class="cell-text"></span><span class="chk-box"></span></div></td>` : ""}
            ${showMajor ? `<td class="col-major" style="width:${flexShare}%;"><div class="cell-flex"><span class="cell-text"></span><span class="chk-box"></span></div></td>` : ""}
            <td class="col-sig" style="width:${sigW};"><span class="sig-line"></span></td>
          </tr>
        `).join("");
        return header + wRows;
      }).join("");

      document.getElementById("sheetFrame").innerHTML = `
        <svg class="side-accent-right" viewBox="0 0 6 400" preserveAspectRatio="none" aria-hidden="true">
          <line x1="3" y1="0" x2="3" y2="400" style="stroke:var(--accent)" stroke-width="0.9" stroke-dasharray="6 4"/>
          <circle cx="3" cy="100" r="2" style="fill:var(--primary)"/>
          <circle cx="3" cy="200" r="2.2" style="fill:var(--accent)"/>
          <circle cx="3" cy="300" r="2" style="fill:var(--primary)"/>
        </svg>
        <svg class="side-accent-left" viewBox="0 0 6 400" preserveAspectRatio="none" aria-hidden="true">
          <line x1="3" y1="0" x2="3" y2="400" style="stroke:var(--accent)" stroke-width="0.9" stroke-dasharray="6 4"/>
          <circle cx="3" cy="100" r="2" style="fill:var(--primary)"/>
          <circle cx="3" cy="200" r="2.2" style="fill:var(--accent)"/>
          <circle cx="3" cy="300" r="2" style="fill:var(--primary)"/>
        </svg>

        <header class="top-header" style="min-height: 54px;">
          <div class="header-right">
            ${bComplex?`<p class="header-title-main">${bComplex}</p>`:""}
            ${bHalaqah?`<p class="header-sub">${bHalaqah}</p>`:""}
          </div>
          <div class="header-center">
            <svg width="30" height="28" viewBox="0 0 64 60" aria-hidden="true">
              <path d="M32 54 C32 40, 32 32, 32 24" stroke="#78350f" stroke-width="3.5" stroke-linecap="round" fill="none"/>
              <path d="M32 38 C24 34, 20 28, 18 22" stroke="#78350f" stroke-width="2" stroke-linecap="round" fill="none"/>
              <path d="M32 36 C40 32, 44 26, 46 20" stroke="#78350f" stroke-width="2" stroke-linecap="round" fill="none"/>
              <circle cx="32" cy="14" r="6" style="fill:var(--primary)"/>
              <circle cx="20" cy="18" r="5" fill="#0d9488"/>
              <circle cx="44" cy="18" r="5" fill="#d97706"/>
              <circle cx="14" cy="27" r="4.5" fill="#15803d"/>
              <circle cx="50" cy="27" r="4.5" fill="#b45309"/>
              <circle cx="26" cy="24" r="4.5" fill="#0f766e"/>
              <circle cx="38" cy="24" r="4.5" fill="#059669"/>
            </svg>
            ${bOrg?`<div class="org-name">${bOrg}</div>`:""}
          </div>
          <div class="header-left"></div>
        </header>

        <section class="info-card" style="min-height: 80px;">
          <div class="student-box">
            <span class="field-label">الطالب</span>
            <div class="teacher-name"><span class="teacher-label">المعلم:</span><span>${bTeacher}</span></div>
          </div>
          <div class="metrics-grid">
            <div class="metric-cell" style="justify-content:flex-start;"><span class="field-label">المستهدف</span></div>
            <div class="metric-cell" style="justify-content:flex-start;"><span class="field-label">كل يوم</span></div>
            <div class="metric-cell" style="justify-content:flex-start;"><span class="field-label">يبدأ من</span></div>
            <div class="metric-cell" style="justify-content:flex-start;"><span class="field-label">ينتهي عند</span></div>
          </div>
        </section>

        ${showNew ? `
        <section class="pages-section">
          <div class="pages-header">
            <span class="pages-title">صفحات الشهر (الأسبوع ١ – ٤)</span>
          </div>
          ${trackerRowHtml}
          ${trackerRowHtml}
        </section>` : ""}

        ${showMajor ? `
        <div class="ihkam-note">
          <span class="ihkam-dot"></span>
          <span>يوم الإحكام: قد يختبرك معلمك في المراجعة الكبرى</span>
        </div>` : ""}

        <table class="schedule">
          <thead>
            <tr>
              <th class="col-day" style="width:${dayW};">اليوم</th>
              <th class="col-date" style="width:${dateW};">التاريخ</th>
              ${showNew ? `<th class="col-new" style="width:${flexShare}%;">الدرس الجديد</th>` : ""}
              <th class="col-eval" style="width:${evalW};">التقييم</th>
              ${showMinor ? `<th class="col-minor" style="width:${flexShare}%;">المراجعة الصغرى</th>` : ""}
              ${showMajor ? `<th class="col-major" style="width:${flexShare}%;">المراجعة الكبرى</th>` : ""}
              <th class="col-sig" style="width:${sigW};">التوقيع</th>
            </tr>
          </thead>
          <tbody>
            ${weeksHtml}
          </tbody>
        </table>
        <footer class="hadith-footer">
          <div class="hadith-text">«خيركم من تعلم القرآن وعلمه» رواه البخاري</div>
        </footer>
      `;
    }

    function renderSheet() {
      if (isBlankTemplate) { renderBlankTemplate(); return; }
      const student = document.getElementById("inStudent").value.trim() || "اسم الطالب";
      const projectName = (document.getElementById("inProjectName")?.value || "").trim();
      const teacher = document.getElementById("inTeacher").value.trim() || "المعلم";
      const halaqah = document.getElementById("inHalaqah").value.trim() || "";
      const complex = document.getElementById("inComplex").value.trim() || "";
      const org = document.getElementById("inOrg").value.trim() || "";

      const showNew = document.getElementById("chkNew").checked;
      const showMinor = document.getElementById("chkMinor").checked;
      const showMajor = document.getElementById("chkMajor").checked;
      const direction = document.getElementById("inDirection").value;
      const startPage = Math.min(604, Math.max(1, parseInt(document.getElementById("inStartPage").value, 10) || 1));
      const newQty = Math.max(0.25, parseFloat(document.getElementById("inNewQty").value) || 1);
      const minorQty = Math.max(0, parseFloat(document.getElementById("inMinorQty").value) || 0);
      const majorQty = Math.max(0, parseFloat(document.getElementById("inMajorQty").value) || 0);
      const majorStart = Math.min(604, Math.max(1, parseInt(document.getElementById("inMajorStartPage").value, 10) || 1));
      const majorEnd = Math.min(604, Math.max(majorStart, parseInt(document.getElementById("inMajorEndPage").value, 10) || 581));

      const startMonth = parseInt(document.getElementById("inStartMonth").value, 10) || 6;
      const startDay = parseInt(document.getElementById("inStartDay").value, 10) || 26;
      const monthLen = parseInt(document.getElementById("inMonthLen").value, 10) || 29;
      const hijriYear = parseInt(document.getElementById("inHijriYear").value, 10) || 1448;

      const _calAuto = document.getElementById("inCalAuto") && document.getElementById("inCalAuto").value === "1";
      const _calISO = document.getElementById("inCalDate") ? document.getElementById("inCalDate").value : "";
      const _calMode = document.getElementById("inCalMode") ? document.getElementById("inCalMode").value : "hijri";
      const hijriDays = (_calISO) ? buildCalDays(_calISO, _calMode, 20)
        : buildHijriDays(startMonth, startDay, monthLen, 20).map(x => ({...x, y: hijriYear, fullLabel: toArabicDigits(x.d) + " " + HIJRI_MONTHS[x.m] + " " + toArabicDigits(hijriYear) + " هـ"}));
      const firstDay = hijriDays[0];
      const lastDay = hijriDays[hijriDays.length - 1];



      let rows = [];
      let trackerGroups = [];

      ({rows, trackerGroups} = buildRows(hijriDays, {showNew, showMinor, showMajor, startPage, newQty, minorQty, majorQty}));
      // TEST layouts: expose the exact source rows used for the classic sheet,
      // so experimental layouts never re-parse (and mangle) DOM text.
      window.__masarSheetData = {
        blank: false,
        rows: rows.map(r => ({dayName:r.dayName, dateLabel:r.dateLabel, newText:r.newText, minorText:r.minorText, majorText:r.majorText, postponed:!!r.postponed})),
        meta: {student, teacher, project:projectName, halaqah, complex,
               from:"من " + firstDay.fullLabel, to:"إلى " + lastDay.fullLabel}
      };

      // Build 2 rows for monthly tracker
      const row1Groups = [];
      const row2Groups = [];
      let totalTrackerCount = 0;
      const flatCount = trackerGroups.reduce((acc, g) => acc + g.pages.length, 0);
      trackerGroups.forEach(g => {
        if (totalTrackerCount < flatCount / 2 || row1Groups.length === 0) row1Groups.push(g);
        else row2Groups.push(g);
        totalTrackerCount += g.pages.length;
      });

      const renderTrackerRow = (groups) => {
        if (!groups.length) return "";
        return `<div class="pages-row">` + groups.map(g =>
          `<div class="surah-badge">${g.surah}</div>` +
          g.pages.slice(0, 12).map(p =>
            `<div class="page-box"><span class="page-num" dir="ltr">${p}</span><span class="page-circle"></span></div>`
          ).join("")
        ).join("") + `</div>`;
      };

      // Dynamic column widths when any section is unchecked (Day 10% + Date 8% + Eval 9% + Sig 8% = 35%, remaining 65% split cleanly)
      const activeCols = [];
      if (showNew) activeCols.push("new");
      if (showMinor) activeCols.push("minor");
      if (showMajor) activeCols.push("major");
      const totalColspan = 4 + activeCols.length;
      const flexShare = activeCols.length > 0 ? (65 / activeCols.length).toFixed(1) : 0;

      const dayW = activeCols.length === 0 ? "25%" : "10%";
      const dateW = activeCols.length === 0 ? "20%" : "8%";
      const evalW = activeCols.length === 0 ? "28%" : "9%";
      const sigW = activeCols.length === 0 ? "27%" : "8%";

      const headerColsHtml = `
        <th class="col-day" style="width:${dayW};">اليوم</th>
        <th class="col-date" style="width:${dateW};">التاريخ</th>
        ${showNew ? `<th class="col-new" style="width:${flexShare}%;">الدرس الجديد (${formatQtyArabic(newQty)})</th>` : ""}
        <th class="col-eval" style="width:${evalW};">التقييم</th>
        ${showMinor ? `<th class="col-minor" style="width:${flexShare}%;">المراجعة الصغرى (${toArabicDigits(minorQty)} أوجه)</th>` : ""}
        ${showMajor ? `<th class="col-major" style="width:${flexShare}%;">المراجعة الكبرى (${toArabicDigits(majorQty)} أوجه)</th>` : ""}
        <th class="col-sig" style="width:${sigW};">التوقيع</th>
      `;

      /* الأسابيع مرتبة أحد–خميس: أسبوع جديد يبدأ كل أحد، فلا يظهر الأحد/الاثنين بعد الخميس في نفس الأسبوع */
      const weekGroups = [];
      rows.forEach((r, i) => { if (i === 0 || r.dayName === "الأحد") weekGroups.push([]); weekGroups[weekGroups.length - 1].push(i); });
      const weeksHtml = weekGroups.map((idxs, w) => {
        const header = `<tr class="week-row"><td colspan="${totalColspan}">الأسبوع ${toArabicDigits(w + 1)}</td></tr>`;
        const wRows = idxs.map(day => { const r = rows[day]; return `
          <tr${r.postponed ? ' class="row-postponed"' : ""}>
            <td class="col-day" style="width:${dayW};">${r.dayName}${r.postponed ? '<span class="postponed-badge">غياب — مؤجل</span>' : ""}</td>
            <td class="col-date" dir="ltr" style="width:${dateW};">${r.dateLabel}</td>
            ${showNew ? `<td class="col-new" style="width:${flexShare}%;"><div class="cell-flex"><span class="cell-text">${r.newText}</span>${chkHtml(day, "new")}</div></td>` : ""}
            <td class="col-eval" style="width:${evalW};">${evalHtml(day)}</td>
            ${showMinor ? `<td class="col-minor" style="width:${flexShare}%;"><div class="cell-flex"><span class="cell-text">${r.minorText}</span>${chkHtml(day, "minor")}</div></td>` : ""}
            ${showMajor ? `<td class="col-major" style="width:${flexShare}%;"><div class="cell-flex"><span class="cell-text">${r.majorText}</span>${chkHtml(day, "major")}</div></td>` : ""}
            <td class="col-sig" style="width:${sigW};"><span class="sig-line"></span></td>
          </tr>
        `; }).join("");
        return header + wRows;
      }).join("");

      const targetPages = Number((newQty * 20).toFixed(1));
      const html = `
        <svg class="side-accent-right" viewBox="0 0 6 400" preserveAspectRatio="none" aria-hidden="true">
          <line x1="3" y1="0" x2="3" y2="400" style="stroke:var(--accent)" stroke-width="0.9" stroke-dasharray="6 4"/>
          <circle cx="3" cy="100" r="2" style="fill:var(--primary)"/>
          <circle cx="3" cy="200" r="2.2" style="fill:var(--accent)"/>
          <circle cx="3" cy="300" r="2" style="fill:var(--primary)"/>
        </svg>
        <svg class="side-accent-left" viewBox="0 0 6 400" preserveAspectRatio="none" aria-hidden="true">
          <line x1="3" y1="0" x2="3" y2="400" style="stroke:var(--accent)" stroke-width="0.9" stroke-dasharray="6 4"/>
          <circle cx="3" cy="100" r="2" style="fill:var(--primary)"/>
          <circle cx="3" cy="200" r="2.2" style="fill:var(--accent)"/>
          <circle cx="3" cy="300" r="2" style="fill:var(--primary)"/>
        </svg>

        <header class="top-header">
          <div class="header-right">
            ${projectName ? `<p class="header-project-name">${projectName}</p>` : ""}${complex?`<p class="header-title-main">${complex}</p>`:""}
            ${halaqah?`<p class="header-sub">${halaqah}</p>`:""}
          </div>
          <div class="header-center">
            <svg width="28" height="26" viewBox="0 0 64 60" aria-hidden="true">
              <path d="M32 54 C32 40, 32 32, 32 24" stroke="#78350f" stroke-width="3.5" stroke-linecap="round" fill="none"/>
              <path d="M32 38 C24 34, 20 28, 18 22" stroke="#78350f" stroke-width="2" stroke-linecap="round" fill="none"/>
              <path d="M32 36 C40 32, 44 26, 46 20" stroke="#78350f" stroke-width="2" stroke-linecap="round" fill="none"/>
              <circle cx="32" cy="14" r="6" style="fill:var(--primary)"/>
              <circle cx="20" cy="18" r="5" fill="#0d9488"/>
              <circle cx="44" cy="18" r="5" fill="#d97706"/>
              <circle cx="14" cy="27" r="4.5" fill="#15803d"/>
              <circle cx="50" cy="27" r="4.5" fill="#b45309"/>
              <circle cx="26" cy="24" r="4.5" fill="#0f766e"/>
              <circle cx="38" cy="24" r="4.5" fill="#059669"/>
            </svg>
            ${org?`<div class="org-name">${org}</div>`:""}
          </div>
          <div class="header-left">
            <p class="header-title-main">الحفظ والمراجعة</p>
            <p class="header-sub">من ${firstDay.fullLabel}</p>
            <p class="header-sub">إلى ${lastDay.fullLabel}</p>
          </div>
        </header>

        <section class="info-card">
          <div class="student-box">
            <span class="field-label">الطالب</span>
            <div class="student-name">${student}</div>
            <div class="teacher-name"><span class="teacher-label">المعلم:</span><span>${teacher}</span></div>
          </div>
          <div class="metrics-grid">
            <div class="metric-cell">
              <span class="field-label">المستهدف</span>
              <span class="target-pill">${showNew ? toArabicDigits(targetPages) + " وجهاً" : (showMajor ? "مراجعة كبرى" : (showMinor ? "مراجعة صغرى" : "—"))}</span>
            </div>
            <div class="metric-cell">
              <span class="field-label">كل يوم</span>
              <span class="metric-val">${showNew ? formatQtyArabic(newQty) : (showMajor ? toArabicDigits(majorQty) + " أوجه" : (showMinor ? toArabicDigits(minorQty) + " أوجه" : "—"))}</span>
            </div>
            <div class="metric-cell">
              <span class="field-label">يبدأ من</span>
              <span class="metric-val">${showNew ? rows[0].newText : (showMajor ? rows[0].majorText : (showMinor ? rows[0].minorText : "—"))}</span>
            </div>
            <div class="metric-cell">
              <span class="field-label">ينتهي عند</span>
              <span class="metric-val">${showNew ? rows[19].newText : (showMajor ? rows[19].majorText : (showMinor ? rows[19].minorText : "—"))}</span>
            </div>
          </div>
        </section>

        ${showNew ? `
        <section class="pages-section">
          <div class="pages-header">
            <span class="pages-title">صفحات الشهر (الأسبوع ١ – ٤)</span>
            <span class="pages-total">${toArabicDigits(targetPages)} وجهاً</span>
          </div>
          ${renderTrackerRow(row1Groups)}
          ${renderTrackerRow(row2Groups)}
        </section>` : ""}

        <div class="ihkam-note">
          <span class="ihkam-dot"></span>
          <span>يوم الإحكام: قد يختبرك معلمك في المراجعة الكبرى</span>
        </div>

        <table class="schedule">
          <thead>
            <tr>
              ${headerColsHtml}
            </tr>
          </thead>
          <tbody>
            ${weeksHtml}
          </tbody>
        </table>
        ${(window.__masarPostponedOverflow && window.__masarPostponedOverflow.length) ? `<div class="postponed-note">بسبب التأجيل يُرحَّل للجدول التالي: ${window.__masarPostponedOverflow.map(r => [r.newText, r.minorText, r.majorText].filter(x => x && x !== "—").join(" • ")).join(" | ")}</div>` : ""}
        <footer class="hadith-footer">
          <div class="hadith-text">«خيركم من تعلم القرآن وعلمه» رواه البخاري</div>
        </footer>
      `;

      document.getElementById("sheetFrame").innerHTML = html;
    }

    // Event Wiring
    function switchTab(mode) {
      const tabs = {
        manual: ["tabManual", "sectionManual"],
        mushaf: ["tabMushaf", "sectionMushaf"],
        settings: ["tabSettings", "sectionSettings"]
      };
      Object.entries(tabs).forEach(([k, [btnId, secId]]) => {
        const active = k === mode;
        const btn = document.getElementById(btnId);
        const sec = document.getElementById(secId);
        if (btn) {
          btn.classList.toggle("active", active);
          btn.setAttribute("aria-selected", active ? "true" : "false");
        }
        if (sec) sec.style.display = active ? "block" : "none";
      });
      if (mode === "mushaf") {
        renderSurahList(document.getElementById("mushafSearch").value);
        showMushafPage(mushafCurrentPage);
      }
    }

    function updateSchedule() {
      isBlankTemplate = false;
      useOmarSample = false;
      renderSheet();
      showToast("تم تحديث الجدول بنجاح");
    }
    document.getElementById("btnGenerate").addEventListener("click", updateSchedule);
    var btnGenTb = document.getElementById("btnGenerateToolbar");
    if (btnGenTb) btnGenTb.addEventListener("click", updateSchedule);
    function triggerPrint() {
      window.print();
    }
    document.getElementById("btnPrint").addEventListener("click", triggerPrint);
    // btnPrintToolbar/btnPdfToolbar/btnSaveImageToolbar wired in index.html (separated)

    // Live update on key text fields
    ["inStudent", "inTeacher", "inHalaqah", "inComplex", "inOrg"].forEach(id => {
      document.getElementById(id).addEventListener("input", () => { isBlankTemplate = false; renderSheet(); });
    });

        function syncSectionInputs() {
      const hasNew = document.getElementById("chkNew").checked;
      const hasMinor = document.getElementById("chkMinor").checked;
      const hasMajor = document.getElementById("chkMajor").checked;
      document.getElementById("inStartPage").disabled = !hasNew;
      document.getElementById("inNewQty").disabled = !hasNew;
      document.getElementById("inNewQtyPreset").disabled = !hasNew;
      document.getElementById("inDirection").disabled = !hasNew;
      document.getElementById("inMinorQty").disabled = !hasMinor;
      document.getElementById("inMajorQty").disabled = !hasMajor;
      document.getElementById("inMajorStartPage").disabled = !hasMajor;
      document.getElementById("inMajorEndPage").disabled = !hasMajor;
    }
    const inNewQtyPreset = document.getElementById("inNewQtyPreset");
    const customNewQtyWrap = document.getElementById("customNewQtyWrap");
    if (inNewQtyPreset) {
      inNewQtyPreset.addEventListener("change", () => {
        if (inNewQtyPreset.value === "custom") {
          customNewQtyWrap.style.display = "flex";
        } else {
          customNewQtyWrap.style.display = "none";
          document.getElementById("inNewQty").value = inNewQtyPreset.value;
        }
        if (!isBlankTemplate) { useOmarSample = false; renderSheet(); }
      });
    }

    ["chkNew", "chkMinor", "chkMajor"].forEach(id => {
      document.getElementById(id).addEventListener("change", () => {
        syncSectionInputs();
        renderSheet();
      });
    });

    // ======== Color Themes & Persistent Settings (localStorage) ========
    const MASAR_THEMES = [
      { id: "navy", name: "كحلي", primary: "#1e3a5f", hover: "#152b47", accent: "#0369a1", accentBg: "#eff6ff", newBg: "#edf5ff", majorBg: "#eef2f7" },
      { id: "emerald", name: "زمردي", primary: "#1b5e4a", hover: "#134536", accent: "#0f766e", accentBg: "#ecfdf5", newBg: "#eafaf3", majorBg: "#f0f7f4" },
      { id: "burgundy", name: "عنابي", primary: "#6b2737", hover: "#4f1c28", accent: "#9f1239", accentBg: "#fff1f2", newBg: "#fdf2f4", majorBg: "#f7f0f2" },
      { id: "teal", name: "تركواز", primary: "#155e75", hover: "#0e4354", accent: "#0284c7", accentBg: "#ecfeff", newBg: "#eaf7fb", majorBg: "#eff6f8" },
      { id: "purple", name: "بنفسجي", primary: "#4c2a70", hover: "#371d52", accent: "#7e22ce", accentBg: "#faf5ff", newBg: "#f5efff", majorBg: "#f4f1f8" },
      { id: "brown", name: "بني", primary: "#5c3d2e", hover: "#422a1f", accent: "#92400e", accentBg: "#fffbeb", newBg: "#faf4ef", majorBg: "#f6f2ef" },
      { id: "slate", name: "أسود رسمي", primary: "#1f2937", hover: "#111827", accent: "#374151", accentBg: "#f3f4f6", newBg: "#f4f5f7", majorBg: "#eef0f3" },
      { id: "gold", name: "كحلي وذهبي", primary: "#1b3a5c", hover: "#122740", accent: "#b08a2e", accentBg: "#fbf8f1", newBg: "#f7f3e8", majorBg: "#f2f4f8" },
      { id: "turquoise", name: "فيروزي", primary: "#0f766e", hover: "#0c5c56", accent: "#44948e", accentBg: "#eef5f5", newBg: "#e7f1f0", majorBg: "#f3f8f8" },
      { id: "rose", name: "وردي هادئ", primary: "#9d4e63", hover: "#7a3d4d", accent: "#b37585", accentBg: "#f8f3f4", newBg: "#f5edef", majorBg: "#faf6f7" },
      { id: "burnt", name: "برتقالي محروق", primary: "#b45309", hover: "#8c4107", accent: "#c4793f", accentBg: "#faf3ee", newBg: "#f8eee6", majorBg: "#fbf6f3" },
      { id: "olive", name: "زيتوني", primary: "#5b6b2f", hover: "#475325", accent: "#7f8c5d", accentBg: "#f4f5f0", newBg: "#eff0ea", majorBg: "#f7f8f5" },
      { id: "charcoal", name: "رمادي فحمي", primary: "#3f4750", hover: "#31373e", accent: "#696f76", accentBg: "#f2f2f3", newBg: "#ecedee", majorBg: "#f5f6f6" },
      { id: "sky", name: "سماوي", primary: "#1d6fb8", hover: "#175790", accent: "#4f8fc8", accentBg: "#eff5fa", newBg: "#e8f1f8", majorBg: "#f4f8fb" },
      { id: "coral", name: "مرجاني", primary: "#b94a3a", hover: "#903a2d", accent: "#c87265", accentBg: "#faf2f1", newBg: "#f8edeb", majorBg: "#fcf6f5" },
      { id: "chocolate", name: "بني شوكولاتة", primary: "#4a2c1a", hover: "#3a2214", accent: "#725a4c", accentBg: "#f2f0ef", newBg: "#edeae8", majorBg: "#f6f4f4" },
      { id: "golden", name: "ذهبي", primary: "#8a6d1f", hover: "#6c5518", accent: "#a48d50", accentBg: "#f7f5ef", newBg: "#f3f0e9", majorBg: "#f9f8f4" },
      { id: "silver", name: "فضي", primary: "#5b6470", hover: "#474e57", accent: "#7f868f", accentBg: "#f4f4f5", newBg: "#eff0f1", majorBg: "#f7f7f8" },
      { id: "mint", name: "نعناعي", primary: "#2f7d6b", hover: "#256253", accent: "#5d9a8c", accentBg: "#f0f6f5", newBg: "#eaf2f0", majorBg: "#f5f8f8" },
      { id: "lavender", name: "لافندر", primary: "#6d5ba8", hover: "#554783", accent: "#8d7fbb", accentBg: "#f5f4f9", newBg: "#f0eff6", majorBg: "#f8f7fb" },
      { id: "sand", name: "رملي", primary: "#8a6d3b", hover: "#6c552e", accent: "#a48d66", accentBg: "#f7f5f1", newBg: "#f3f0eb", majorBg: "#f9f8f5" },
      { id: "crimson", name: "قرمزي", primary: "#9f1239", hover: "#7c0e2c", accent: "#b44665", accentBg: "#f8eef1", newBg: "#f5e7eb", majorBg: "#faf3f5" },
      { id: "indigo", name: "نيلي", primary: "#3730a3", hover: "#2b257f", accent: "#635eb7", accentBg: "#f1f1f9", newBg: "#ebeaf6", majorBg: "#f5f5fa" },
      { id: "forest", name: "أخضر غابات", primary: "#2d5a3d", hover: "#234630", accent: "#5b7e68", accentBg: "#f0f3f1", newBg: "#eaeeec", majorBg: "#f4f7f5" },
    ];

    function hexToRgb(hex) {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : { r: 30, g: 58, b: 95 };
    }
    function mixWhite(hex, amt) {
      const { r, g, b } = hexToRgb(hex);
      const nr = Math.round(r + (255 - r) * amt);
      const ng = Math.round(g + (255 - g) * amt);
      const nb = Math.round(b + (255 - b) * amt);
      return `rgb(${nr}, ${ng}, ${nb})`;
    }
    function darkenHex(hex, amt) {
      const { r, g, b } = hexToRgb(hex);
      return `rgb(${Math.max(0, Math.round(r * amt))}, ${Math.max(0, Math.round(g * amt))}, ${Math.max(0, Math.round(b * amt))})`;
    }

    let currentThemeId = "brown";
    let customThemeHex = "#5c3d2e";

    function applyThemeColors(themeId, customHex) {
      const root = document.documentElement;
      const preset = MASAR_THEMES.find(t => t.id === themeId);
      if (preset && themeId !== "custom") {
        currentThemeId = preset.id;
        customThemeHex = preset.primary;
        root.style.setProperty("--primary", preset.primary);
        root.style.setProperty("--primary-hover", preset.hover);
        root.style.setProperty("--accent", preset.accent);
        root.style.setProperty("--accent-bg", preset.accentBg);
        root.style.setProperty("--new-bg", preset.newBg);
        root.style.setProperty("--major-bg", preset.majorBg);
        const cp = document.getElementById("inCustomColor");
        if (cp) cp.value = preset.primary;
      } else {
        const hx = customHex || "#5c3d2e";
        currentThemeId = "custom";
        customThemeHex = hx;
        root.style.setProperty("--primary", hx);
        root.style.setProperty("--primary-hover", darkenHex(hx, 0.78));
        root.style.setProperty("--accent", hx);
        root.style.setProperty("--accent-bg", mixWhite(hx, 0.92));
        root.style.setProperty("--new-bg", mixWhite(hx, 0.90));
        root.style.setProperty("--major-bg", mixWhite(hx, 0.94));
      }
      // Sheet gets its own vars so the paper always follows the chosen color,
      // independent of the ivory/brown page identity.
      const cs = getComputedStyle(root);
      [["--sheet-primary","--primary"],["--sheet-hover","--primary-hover"],
       ["--sheet-accent","--accent"],["--sheet-accent-bg","--accent-bg"],
       ["--sheet-new-bg","--new-bg"],["--sheet-major-bg","--major-bg"]]
        .forEach(([a,b]) => root.style.setProperty(a, root.style.getPropertyValue(b) || cs.getPropertyValue(b)));
      const _pr = customThemeHex || "#5c3d2e", _rgb = hexToRgb(_pr);
      root.style.setProperty("--sheet-border", mixWhite(_pr, 0.70));
      root.style.setProperty("--sheet-border-dark", mixWhite(_pr, 0.45));
      root.style.setProperty("--sheet-week-bg", mixWhite(_pr, 0.91));
      root.style.setProperty("--sheet-chk-border", mixWhite(_pr, 0.35));
      root.style.setProperty("--sheet-sig", mixWhite(_pr, 0.55));
      root.style.setProperty("--sheet-frame-line", `rgba(${_rgb.r},${_rgb.g},${_rgb.b},.28)`);
      document.querySelectorAll(".swatch-btn").forEach(b => {
        b.classList.toggle("active", b.dataset.theme === currentThemeId);
      });
    }
    function persistThemeChoice() {
      try {
        const raw = localStorage.getItem("masar_table_settings_v1");
        const s = raw ? JSON.parse(raw) : {};
        s.themeId = currentThemeId; s.customColor = customThemeHex;
        localStorage.setItem("masar_table_settings_v1", JSON.stringify(s));
      } catch (e) {}
    }

    function applyStudentFont(fontFamily) {
      let styleTag = document.getElementById("dynamicStudentFontStyle");
      if (!styleTag) {
        styleTag = document.createElement("style");
        styleTag.id = "dynamicStudentFontStyle";
        document.head.appendChild(styleTag);
      }
      styleTag.textContent = `.student-name-val { font-family: ${fontFamily} !important; }`;
    }

    function renderThemeSwatches() {
      const wrap = document.getElementById("themeSwatches");
      if (!wrap) return;
      wrap.innerHTML = MASAR_THEMES.map(t => `
        <button type="button" class="swatch-btn ${t.id === currentThemeId ? "active" : ""}" data-theme="${t.id}">
          <span class="swatch-dot" style="background:linear-gradient(135deg, ${t.primary} 65%, ${t.accent} 65%);"></span>
          <span>${t.name}</span>
        </button>
      `).join("");
      wrap.querySelectorAll(".swatch-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          applyThemeColors(btn.dataset.theme, null);
          persistThemeChoice();
        });
      });
    }

    const SETTINGS_KEY = "masar_table_settings_v1";
    function loadSettings() {
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) { const _c=document.getElementById("setComplex"), _i=document.getElementById("inComplex"); if (_c && !_c.value) _c.value = "حلقة "; if (_i && !_i.value) _i.value = "حلقة "; return; }
        const s = JSON.parse(raw);
        if (s.themeId) applyThemeColors(s.themeId, s.customColor);
        if (s.org !== undefined) { document.getElementById("setOrg").value = s.org; document.getElementById("inOrg").value = s.org; }
        if (s.complex !== undefined) { document.getElementById("setComplex").value = s.complex; document.getElementById("inComplex").value = s.complex; } else { document.getElementById("setComplex").value = "حلقة "; document.getElementById("inComplex").value = "حلقة "; }
        if (s.halaqah !== undefined) { document.getElementById("setHalaqah").value = s.halaqah; document.getElementById("inHalaqah").value = s.halaqah; }
        if (s.teacher !== undefined) { document.getElementById("setTeacher").value = s.teacher; document.getElementById("inTeacher").value = s.teacher; }
        if (s.studentFont) { document.getElementById("setStudentFont").value = s.studentFont; applyStudentFont(s.studentFont); }
      } catch (e) {}
    }

    function saveSettings() {
      const s = {
        themeId: currentThemeId,
        customColor: customThemeHex,
        org: document.getElementById("setOrg").value.trim(),
        complex: document.getElementById("setComplex").value.trim(),
        halaqah: document.getElementById("setHalaqah").value.trim(),
        teacher: document.getElementById("setTeacher").value.trim(),
        studentFont: document.getElementById("setStudentFont").value
      };
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
      document.getElementById("inOrg").value = s.org;
      document.getElementById("inComplex").value = s.complex;
      document.getElementById("inHalaqah").value = s.halaqah;
      document.getElementById("inTeacher").value = s.teacher;
      applyStudentFont(s.studentFont);
      applyThemeColors(s.themeId, s.customColor);
      renderSheet();
      setStatus("settingsStatus", "ok", "تم حفظ الإعدادات وتطبيقها على الجدول بنجاح.");
      showToast("تم حفظ الإعدادات وتطبيقها على الجدول");
    }

    document.getElementById("inCustomColor").addEventListener("input", e => {
      applyThemeColors("custom", e.target.value);
      persistThemeChoice();
    });
    document.getElementById("btnSaveSettings").addEventListener("click", saveSettings);
    document.getElementById("btnResetSettings").addEventListener("click", () => {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({complex:"",halaqah:""})); } catch (e) {}
      document.getElementById("setOrg").value = "";
      document.getElementById("setComplex").value = "";
      document.getElementById("setHalaqah").value = "";
      document.getElementById("setTeacher").value = "";
      ["inOrg","inComplex","inHalaqah","inTeacher"].forEach(id => { const f=document.getElementById(id); if (f) f.value = ""; });
      document.getElementById("setStudentFont").value = "'Aref Ruqaa', cursive";
      applyThemeColors("brown", "#5c3d2e");
      applyStudentFont("'Aref Ruqaa', cursive");
      renderSheet();
      setStatus("settingsStatus", "info", "تمت إعادة الضبط للإعدادات الافتراضية.");
    });

    // ======== Offline Madinah Mushaf 1441 AH Browser ========
    const MUSHAF_STATE_KEY = "masar_mushaf_last_page_v1";
    let mushafCurrentPage = 1;
    try {
      const savedP = parseInt(localStorage.getItem(MUSHAF_STATE_KEY), 10);
      if (savedP >= 1 && savedP <= 604) mushafCurrentPage = savedP;
    } catch (e) {}

    function updateMushafLastBanner() {
      const e = MUSHAF_1441_PAGES[mushafCurrentPage];
      const sName = e ? MUSHAF_SURAHS_META[e[0] - 1][0] : "الفاتحة";
      const lbl = document.getElementById("mushafLastLabel");
      if (lbl) lbl.textContent = `سورة ${sName} • صفحة ${toArabicDigits(mushafCurrentPage)}`;
    }

    function showMushafPage(p) {
      p = Math.min(604, Math.max(1, parseInt(p, 10) || 1));
      mushafCurrentPage = p;
      try { localStorage.setItem(MUSHAF_STATE_KEY, String(p)); } catch (e) {}
      const e = MUSHAF_1441_PAGES[p];
      if (!e) return;
      const fs = MUSHAF_SURAHS_META[e[0] - 1][0];
      const ls = MUSHAF_SURAHS_META[e[2] - 1][0];
      document.getElementById("mpSurahTitle").textContent = fs === ls ? `سورة ${fs}` : `${fs} — ${ls}`;
      document.getElementById("mpPageBadge").textContent = `ص ${toArabicDigits(p)} / ٦٠٤`;
      document.getElementById("mpRangeText").textContent = formatPageLabel(p); drawMushaf(p);

      const splitsBox = document.getElementById("mpSplitsBox");
      if (splitsBox) {
        const h1 = formatSubPageLabel(p, 0, 0.5);
        const h2 = formatSubPageLabel(p, 0.5, 1.0);
        splitsBox.innerHTML = `
          <div class="mushaf-split-chip">النصف الأول: <strong>${h1}</strong></div>
          <div class="mushaf-split-chip">النصف الثاني: <strong>${h2}</strong></div>
        `;
      }
      updateMushafLastBanner();
      window.__masarMushafCurrent = p;
      try { window.dispatchEvent(new CustomEvent("masar:mushaf-page", {detail:{page:p}})); } catch (e) {}
    }
    window.__masarShowMushafPage = showMushafPage;
    window.__masarMushafCurrent = mushafCurrentPage;

    function normAr(s) {
      return String(s || "")
        .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
        .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
        .replace(/[ً-ٰٟـ]/g, "")
        .replace(/[إأآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
        .replace(/ة/g, "ه").replace(/ى/g, "ي")
        .trim();
    }
    function renderSurahList(query) {
      const wrap = document.getElementById("surahListWrap");
      if (!wrap) return;
      const q = normAr(query);
      const numMatch = /^\d+$/.test(q) ? parseInt(q, 10) : null;
      const items = MUSHAF_SURAHS_META.map((m, idx) => ({ num: idx + 1, name: m[0], startP: m[1], endP: m[2], count: m[3] }))
        .filter(s => {
          if (!q) return true;
          if (numMatch !== null) return (numMatch >= s.startP && numMatch <= s.endP) || s.num === numMatch;
          return normAr(s.name).includes(q);
        });
      wrap.innerHTML = items.length ? items.map(s => `
        <div class="surah-row" data-page="${s.startP}">
          <div style="display:flex; align-items:center;">
            <span class="surah-num-badge">${toArabicDigits(s.num)}</span>
            <div>
              <div style="font-weight:700; color:var(--text);">${s.name}</div>
              <div class="surah-meta">${toArabicDigits(s.count)} آية</div>
            </div>
          </div>
          <div style="font-weight:700; color:var(--primary); font-size:0.8rem;">ص ${toArabicDigits(s.startP)}</div>
        </div>
      `).join("") : `<div style="padding:14px; text-align:center; color:#64748b; font-size:0.82rem;">لا توجد نتائج مطابقة</div>`;

      wrap.querySelectorAll(".surah-row").forEach(row => {
        row.addEventListener("click", () => showMushafPage(parseInt(row.dataset.page, 10)));
      });
    }

    let mushafJumpTimer = null;
    document.getElementById("mushafSearch").addEventListener("input", e => {
      const val = e.target.value.trim();
      const q = normAr(val);
      clearTimeout(mushafJumpTimer);
      if (/^\d+$/.test(q)) {
        const pn = parseInt(q, 10);
        // Delay the numeric jump so typing 58 then 585 does not flash pages.
        if (pn >= 1 && pn <= 604) mushafJumpTimer = setTimeout(() => showMushafPage(pn), 650);
      }
      renderSurahList(val);
    });
    document.getElementById("btnMpPrev").addEventListener("click", () => showMushafPage(mushafCurrentPage - 1));
    document.getElementById("btnMpNext").addEventListener("click", () => showMushafPage(mushafCurrentPage + 1));
    document.getElementById("btnMushafOpenLast").addEventListener("click", () => showMushafPage(mushafCurrentPage));
    document.getElementById("btnMpBookmark").addEventListener("click", () => {
      try { localStorage.setItem(MUSHAF_STATE_KEY, String(mushafCurrentPage)); } catch (e) {}
      updateMushafLastBanner();
      showToast(`تم حفظ العلامة عند صفحة ${toArabicDigits(mushafCurrentPage)}`);
    });
    document.getElementById("btnMpSetStart").addEventListener("click", () => {
      document.getElementById("inStartPage").value = mushafCurrentPage;
      isBlankTemplate = false;
      useOmarSample = false;
      switchTab("manual");
      renderSheet();
      showToast(`تم تعيين صفحة ${toArabicDigits(mushafCurrentPage)} كبداية للجدول`);
    });

    const fontDone={};
    async function isWoff2(blob){ try{ const b=new Uint8Array(await blob.slice(0,4).arrayBuffer());
      return b.length===4&&b[0]===0x77&&b[1]===0x4f&&b[2]===0x46&&b[3]===0x32; }catch(e){ return false; } }
    function qFont(f){ if(fontDone[f])return fontDone[f];
      const url="db/fonts/"+f+(f.includes("QBSML")?"":"_W")+".woff2";
      fontDone[f]=(async()=>{
        let blob=null;
        if(window.caches){ try{ const c=await caches.open("masar-mushaf-v1"); const hit=await c.match(url);
          if(hit){ const b=await hit.blob(); if(await isWoff2(b)) blob=b; else await c.delete(url); } }catch(e){} }
        if(!blob){
          const r=await fetch(url).catch(()=>null);
          if(r&&r.ok){ const b=await r.blob(); if(await isWoff2(b)) blob=b; }
          if(!blob){ // split parts, fetched in parallel batches
            const parts=[];
            for(let start=0;;start+=8){
              const batch=await Promise.all(Array.from({length:8},(_,j)=>fetch(url+".part"+(start+j)).catch(()=>null)));
              let done=false;
              for(const pr of batch){ if(!pr||!pr.ok){ done=true; break; } parts.push(await pr.arrayBuffer()); }
              if(done) break;
            }
            if(!parts.length) throw new Error("font parts missing");
            blob=new Blob(parts,{type:"font/woff2"});
            if(!(await isWoff2(blob))) throw new Error("font signature invalid");
          }
          if(window.caches){ try{ const c=await caches.open("masar-mushaf-v1");
            await c.put(url,new Response(blob.slice(0),{headers:{"Content-Type":"font/woff2"}})); }catch(e){} }
        }
        const ff=new FontFace(f,"url("+URL.createObjectURL(blob)+") format('woff2')");
        document.fonts.add(ff);
        await ff.load();
        return ff;
      })();
      fontDone[f].catch(()=>{ delete fontDone[f]; });
      return fontDone[f]; }
    function prefetchMushaf(p){ try{ setTimeout(()=>{ for(let q=Math.max(1,p-12);q<=Math.min(604,p+12);q++){ if(q!==p) fetch("db/pages/"+String(q).padStart(3,"0")+".json").catch(()=>{}); } },800); }catch(e){} }
    const escAttr=s=>String(s||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
    async function drawMushaf(p){
      const v=document.getElementById("mpView"); if(!v)return;
      v.innerHTML='<div class="mp-loading" role="status">جارٍ تحميل خط الصفحة…</div>';
      try{
        const _r=await fetch("db/pages/"+String(p).padStart(3,"0")+".json"); if(!_r.ok) throw new Error("page "+_r.status); const d=await _r.json(); prefetchMushaf(p);
        if(p!==mushafCurrentPage)return;
        // Never paint PUA glyphs before every font used on this page is loaded
        // (basmalah/surah headers use QCF4_Hafs_01/QBSML on most pages).
        const fonts=[...new Set([d.font,"QCF4_QBSML",...d.lines.flatMap(l=>l.words.map(w=>w.font))].filter(Boolean))];
        await Promise.all(fonts.map(qFont));
        if(p!==mushafCurrentPage)return;
        v.innerHTML=d.lines.map(l=>'<div class="ml'+(l.words.length<2?' c':'')+'">'+l.words.map(w=>'<span class="mw"'+(w.verse_key?' data-vk="'+escAttr(w.verse_key)+'"':'')+' style="font-family:'+w.font+'" aria-label="'+escAttr(w.text)+'">'+(w.char||w.text)+'</span>').join("")+"</div>").join("");
        try { window.dispatchEvent(new CustomEvent("masar:mushaf-drawn", {detail:{page:p}})); } catch (e) {}
        // Preload neighbour page fonts in the background.
        [p-1,p+1].forEach(q=>{ if(q<1||q>604)return;
          fetch("db/pages/"+String(q).padStart(3,"0")+".json").then(r=>r.ok?r.json():null)
            .then(nd=>{ if(nd) [...new Set([nd.font,...nd.lines.flatMap(l=>l.words.map(w=>w.font))].filter(Boolean))]
              .forEach(f=>qFont(f).catch(()=>{})); }).catch(()=>{}); });
      }catch(e){ if(p===mushafCurrentPage) v.textContent="تعذر تحميل خط الصفحة، تأكد من الإنترنت ثم افتح الصفحة مرة أخرى."; }
    }
    // Download the whole Mushaf for offline use on the web (pages + fonts).
    async function downloadMushafOffline(btn,status){
      if(location.protocol==="file:"||!window.caches){ status.textContent="المصحف مدمج كاملًا في التطبيق ويعمل دون نت."; return; }
      btn.disabled=true;
      const fonts=["QCF4_QBSML",...Array.from({length:47},(_,i)=>"QCF4_Hafs_"+String(i+1).padStart(2,"0"))];
      const total=604+fonts.length; let done=0;
      const tick=()=>{ done++; status.textContent="جارٍ تنزيل المصحف كاملًا… "+Math.round(done/total*100)+"٪"; };
      try{
        const jobs=[];
        for(let p=1;p<=604;p++) jobs.push(async()=>{ const r=await fetch("db/pages/"+String(p).padStart(3,"0")+".json"); if(!r.ok) throw new Error("page "+p); await r.blob(); tick(); });
        fonts.forEach(f=>jobs.push(async()=>{ await qFont(f); tick(); }));
        let next=0;
        await Promise.all(Array.from({length:6},async()=>{ while(next<jobs.length){ await jobs[next++](); } }));
        status.textContent="تم تنزيل المصحف كاملًا ✓ يعمل الآن دون نت.";
      }catch(e){ status.textContent="تعذّر إكمال التنزيل، تأكد من الإنترنت ودوس الزر مرة أخرى ليكمل من حيث وقف."; }
      btn.disabled=false;
    }
    (function(){ const b=document.getElementById("btnMushafOffline"),s=document.getElementById("mushafOfflineStatus");
      if(b&&s) b.addEventListener("click",()=>downloadMushafOffline(b,s)); })();
    const navStack=["home"]; const _go=go;
    function setBack(){ document.body.classList.toggle("can-back",navStack.length>1); }
    go=function(sc){ const i=navStack.indexOf(sc); if(i>=0)navStack.length=i+1; else navStack.push(sc); _go(sc); setBack(); };
    function goBack(){ if(navStack.length<2)return false; navStack.pop(); _go(navStack[navStack.length-1]); setBack(); return true; }
    document.getElementById("hdrBack").addEventListener("click",goBack);

    const _$=i=>document.getElementById(i);
    const KEY=(()=>{const k=[0],M=MUSHAF_SURAHS_META;for(let p=1;p<=604;p++){let s=1;for(let i=0;i<114;i++)if(M[i][1]<=p)s=i+1;k[p]=s}return k})();
    const _pc={};
    function pathPages(dir){ return _pc[dir]||(_pc[dir]=(()=>{const a=[];for(let p=1;p<=604;p++)a.push(p);if(dir==="up")a.sort((x,y)=>KEY[y]-KEY[x]||x-y);return a})()); }
    function lab(a,b){ return (a&&b)?formatRangeLabel(a,b):"—"; }
    function buildRows(days,o){
      const pN=pathPages(_$("inDirection").value),i0=Math.max(0,pN.indexOf(o.startPage)),tot=Math.max(1,Math.round(o.newQty*20)),seq=pN.slice(i0,i0+tot);
      const mC=Math.max(1,Math.round(o.minorQty)),els=_$("minorMode").value==="else",pM=pathPages(_$("inDirMinor").value),m0=Math.max(0,pM.indexOf(+_$("inMinorStartPage").value||1));
      const pJ=pathPages(_$("inDirMajor").value),ia=pJ.indexOf(+_$("inMajorStartPage").value||1),ib=pJ.indexOf(+_$("inMajorEndPage").value||604),G=pJ.slice(Math.min(ia,ib),Math.max(ia,ib)+1),step=Math.max(1,Math.round(o.majorQty));
      function contentFor(i){
        const ex=i*o.newQty,a=Math.floor(ex+1e-9),b=Math.max(a,Math.ceil((i+1)*o.newQty-1e-9)-1),has=a<seq.length;
        let nt="—",mt="—",jt="—";
        if(o.showNew&&has){const pA=seq[a],pB=seq[Math.min(b,seq.length-1)];
          if(o.newQty<1&&pA===pB){const f=ex-Math.floor(ex);nt=formatSubPageLabel(pA,f,Math.min(1,f+o.newQty));}else nt=lab(pA,pB);}
        if(o.showMinor&&o.minorQty>0){
          if(els){const s=m0+i*mC,r=pM.slice(s,s+mC);if(r.length)mt=lab(r[0],r[r.length-1]);}
          else if(has){const e=i0+a,r=pN.slice(Math.max(0,e-mC),e);if(r.length)mt=lab(r[0],r[r.length-1]);}}
        if(o.showMajor&&o.majorQty>0&&G.length){let pos=0;for(let k=0;k<i;k++){pos+=Math.min(step,G.length-pos);if(pos>=G.length)pos=0;}
          const r=G.slice(pos,pos+step);jt=lab(r[0],r[r.length-1]);}
        return {newText:nt,minorText:mt,majorText:jt};
      }
      const P=(typeof postponedDays!=="undefined"?postponedDays:[]).filter(d=>d>=0&&d<days.length);
      const rows=days.map((hd,i)=>{
        if(P.includes(i)) return {dayName:hd.dayName,dateLabel:hd.dateLabel,newText:"غياب — الدرس مؤجل",minorText:"—",majorText:"—",postponed:true};
        const eff=i-P.filter(d=>d<i).length;
        return Object.assign({dayName:hd.dayName,dateLabel:hd.dateLabel},contentFor(eff));
      });
      const overflow=[]; for(let e=days.length-P.length;e<days.length;e++) overflow.push(contentFor(e));
      window.__masarPostponedOverflow=P.length?overflow:[];
      return {rows,trackerGroups:groupPagesBySurah(seq),overflow:window.__masarPostponedOverflow};
    }

    const _fr=formatRangeLabel; formatRangeLabel=(a,b)=>(a&&b)?_fr(a,b):"—";
    const _fp=formatPageLabel; formatPageLabel=p=>p?_fp(p):"—";
    const _gs=getSurahForPage; getSurahForPage=p=>(p>=1&&p<=604)?_gs(p):"";
    function ensureOpt(s,v){ if(v==null||v==="")return; if(![...s.options].some(o=>o.value===String(v))){const o=document.createElement("option");o.value=o.textContent=String(v);s.appendChild(o);} }
    function bindPick(c){
      const S=_$(c.s),P=_$(c.p),A=_$(c.a),O=_$(c.o),H=c.h&&_$(c.h),rng=()=>MUSHAF_SURAHS_META[+S.value-1];
      c.fp=()=>{const m=rng();let h="";for(let p=m[1];p<=m[2];p++)h+='<option value="'+p+'">ص '+toArabicDigits(p)+'</option>';P.innerHTML=h;};
      c.fa=()=>{const s=+S.value,e=MUSHAF_1441_PAGES[+P.value],n=rng()[3],lo=e[0]===s?e[1]:1,hi=e[2]===s?e[3]:n;A.min=lo;A.max=hi;if(!(+A.value>=lo&&+A.value<=hi))A.value=lo;if(H)H.textContent="آيات هذه الصفحة: "+toArabicDigits(lo)+" – "+toArabicDigits(hi)+" (عدد آيات السورة "+toArabicDigits(n)+")";};
      c.commit=()=>{O.value=P.value;c.cb&&c.cb();};
      S.addEventListener("change",()=>{c.fp();c.fa();c.commit();}); P.addEventListener("change",()=>{c.fa();c.commit();}); A.addEventListener("change",()=>{c.fa();c.commit();});
      c.sync=f=>{const v=+O.value;if(!(v>=1&&v<=604)||!S.value)return;const m=rng();if(!f&&P.options.length&&m[1]<=v&&v<=m[2]&&+P.value===v)return;S.value=KEY[v];c.fp();P.value=v;c.fa();};
      return c;
    }
    const SO=MUSHAF_SURAHS_META.map((m,i)=>'<option value="'+(i+1)+'">'+toArabicDigits(i+1)+". "+m[0]+"</option>").join("");
    ["pickSurah","minFrom","majFrom","majTo"].forEach(i=>_$(i).innerHTML=SO);
    const PK=[bindPick({s:"pickSurah",p:"pickPage",a:"pickAyah",o:"inStartPage",h:"pickHint",cb:()=>afterPick()}),
      bindPick({s:"minFrom",p:"minPage",a:"minAyah",o:"inMinorStartPage",h:"minHint",cb:()=>afterPick()}),
      bindPick({s:"majFrom",p:"majPickPage",a:"majFromAyah",o:"inMajorStartPage",h:"majFromHint",cb:()=>majApply()})];
    function syncPickers(f){ PK.forEach(c=>c.sync(f)); }
    function majApply(){ /* majAutoEndCalc */
      const path=pathPages(_$("inDirMajor").value);
      const p1=(_$("majMode").value==="ayah" ? +_$("majPickPage").value : +_$("inMajorStartPage").value) || 1;
      const qty=Math.max(0.1,parseFloat(_$("inMajorQty").value)||1);
      const tot=Math.max(1,Math.round(qty*20));
      const ia=Math.max(0,path.indexOf(p1)), ib=Math.min(path.length-1,ia+tot-1), p2=path[ib];
      _$("inMajorStartPage").value=p1; _$("inMajorEndPage").value=p2;
      const c=(typeof pageCache!=="undefined")?pageCache[p2]:null;
      _$("majHint").textContent=(c?("تنتهي عند "+c.lastSurah+" آية "+toArabicDigits(c.lastAyah)+" (ص "+toArabicDigits(p2)+")"):("تنتهي عند ص "+toArabicDigits(p2)))
        +" — "+toArabicDigits(ib-ia+1)+" وجه في ٢٠ يومًا"
        +(ib-ia+1<tot?" · انتهى المصحف قبل اكتمال النطاق":"");
      afterPick();
    }
    function majHintShow(){
      const path=pathPages(_$("inDirMajor").value);
      const a=path.indexOf(+_$("inMajorStartPage").value||1),b=path.indexOf(+_$("inMajorEndPage").value||604);
      if(a<0||b<0)return;
      const c=(typeof pageCache!=="undefined")?pageCache[+_$("inMajorEndPage").value]:null;
      _$("majHint").textContent=(c?("تنتهي عند "+c.lastSurah+" آية "+toArabicDigits(c.lastAyah)+" (ص "+toArabicDigits(_$("inMajorEndPage").value)+")"):("تنتهي عند ص "+toArabicDigits(_$("inMajorEndPage").value)))
        +" — "+toArabicDigits(Math.abs(b-a)+1)+" وجه في ٢٠ يومًا";
    }
    function updateMinorEnd(){
      const h=_$("minEndHint"); if(!h)return;
      const path=pathPages(_$("inDirMinor").value),i0=Math.max(0,path.indexOf(+_$("inMinorStartPage").value||1));
      const tot=Math.max(1,Math.round(parseFloat(_$("inMinorQty").value)||1))*20,seq=path.slice(i0,i0+tot);
      if(!seq.length){h.textContent="—";return;}
      const l=seq[seq.length-1],c=(typeof pageCache!=="undefined")?pageCache[l]:null;
      h.textContent=(c?("تنتهي عند "+c.lastSurah+" آية "+toArabicDigits(c.lastAyah)+" (ص "+toArabicDigits(l)+")"):("تنتهي عند ص "+toArabicDigits(l)))
        +" — "+toArabicDigits(seq.length)+" وجه في ٢٠ يومًا"+(seq.length<tot?" · انتهى المصحف قبل اكتمال النطاق":"");
    }
    function modes(){
      const sh=(i,v)=>_$(i).style.display=v?"":"none",ay=_$("majMode").value==="ayah";
      sh("minElse",_$("minorMode").value==="else");sh("wMajS",ay);sh("wMajP",ay&&_$("majEndMode").value==="pages");sh("wMajA",ay&&_$("majEndMode").value==="ayah");
      _$("inMajorStartPage").readOnly=_$("inMajorEndPage").readOnly=ay;
    }
    function segSync(){ document.querySelectorAll(".seg2").forEach(g=>{const v=_$(g.dataset.t).value;g.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));}); }
    document.querySelectorAll(".seg2 button").forEach(b=>b.addEventListener("click",()=>{const t=b.parentNode.dataset.t;_$(t).value=b.dataset.v;modes();segSync();(t==="inDirMajor"||t==="majMode")?majApply():afterPick();}));
    _$("majEndMode").addEventListener("change",()=>{modes();majApply();}); _$("majPages").addEventListener("change",majApply);
    _$("inMajorStartPage").addEventListener("change",()=>majApply());
    ["inMinorQty","inNewQty"].forEach(i=>_$(i).addEventListener("change",()=>afterPick()));
    _$("inMajorQty").addEventListener("change",()=>majApply());
    const pre=_$("inNewQtyPreset");
    _$("qtyChips").innerHTML=[...pre.options].map(o=>'<button type="button" data-v="'+o.value+'">'+o.text+'</button>').join("");
    _$("qtyChips").querySelectorAll("button").forEach(b=>b.onclick=()=>{pre.value=b.dataset.v;if(b.dataset.v!=="custom")_$("inNewQty").value=b.dataset.v;_$("customNewQtyWrap").style.display=b.dataset.v==="custom"?"":"none";afterPick();});
    function chipSync(){ _$("qtyChips").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===pre.value)); }
    function updateNewEnd(){
      const pN=pathPages(_$("inDirection").value),i0=Math.max(0,pN.indexOf(+_$("inStartPage").value||1)),q=Math.max(.25,+_$("inNewQty").value||1),tot=Math.max(1,Math.round(q*20)),seq=pN.slice(i0,i0+tot),h=_$("newEndHint");
      if(!seq.length){h.textContent="—";return;}
      const l=seq[seq.length-1],c=pageCache[l];
      h.textContent="تنتهي عند "+c.lastSurah+" آية "+toArabicDigits(c.lastAyah)+" (ص "+toArabicDigits(l)+") — "+toArabicDigits(seq.length)+" وجه في ٢٠ يومًا"+(seq.length<tot?" · انتهى المصحف قبل اكتمال الخطة":"");
    }
    const secs=[["chkNew","secNew"],["chkMinor","secMinor"],["chkMajor","secMajor"]];
    function syncSecs(){ secs.forEach(([c,s])=>_$(s).classList.toggle("on",_$(c).checked)); }
    secs.forEach(([c])=>_$(c).addEventListener("change",()=>{ syncSecs(); syncSectionInputs(); renderSheet(); }));
    const _rs=renderSheet; renderSheet=function(){ syncPickers(false);syncSecs();segSync();chipSync();updateNewEnd();majHintShow();updateMinorEnd();calSync(); return _rs.apply(this,arguments); };
    const FLD=["inDirMajor","inDirMinor","minorMode","inMinorStartPage","majMode","majEndMode","majPages","inCalMode","inCalDate","inCalAuto"],DEF={inDirMajor:"down",inDirMinor:"down",minorMode:"next",inMinorStartPage:"1",majMode:"ayah",majEndMode:"ayah",majPages:"20",inCalMode:"hijri",inCalDate:"",inCalAuto:"0"};
    const _gd=getData; getData=function(){ const d=_gd(); FLD.forEach(f=>d[f]=_$(f).value); d.marks=JSON.parse(JSON.stringify(dayMarks)); d.postponed=postponedDays.slice(); return d; };
    const _sd=setData; setData=function(d){ postponedDays=(d&&Array.isArray(d.postponed))?d.postponed.map(Number).filter(x=>x>=0&&x<=19):[]; dayMarks=(d&&d.marks&&typeof d.marks==="object")?{checks:d.marks.checks||{},evals:d.marks.evals||{}}:{checks:{},evals:{}}; ensureOpt(_$("inMinorQty"),d.minorQty);ensureOpt(_$("inMajorQty"),d.majorQty); _sd(d); FLD.forEach(f=>_$(f).value=d[f]!=null?d[f]:DEF[f]); modes();segSync();chipSync();syncPickers(true); };
    function renderEdSw(){ const w=_$("edSwatches"); w.innerHTML=MASAR_THEMES.map(t=>'<button type="button" class="swatch-btn '+(t.id===currentThemeId?"active":"")+'" data-theme="'+t.id+'"><span class="swatch-dot" style="background:linear-gradient(135deg,'+t.primary+' 65%,'+t.accent+' 65%)"></span><span>'+t.name+'</span></button>').join("");
      w.querySelectorAll("button").forEach(b=>b.onclick=()=>{applyThemeColors(b.dataset.theme,null);try{saveSettings()}catch(e){}});
      try{_$("edColor").value=customThemeHex}catch(e){} }
    const _atc=applyThemeColors; applyThemeColors=function(a,b){ _atc(a,b); renderEdSw(); };
    _$("edColor").addEventListener("input",e=>{applyThemeColors("custom",e.target.value);try{saveSettings()}catch(x){}});
    setTimeout(()=>{ const b=_$("btnPickMajor"),nb=b.cloneNode(true); b.replaceWith(nb); nb.addEventListener("click",majApply);
      syncPickers(true); modes(); segSync(); chipSync(); renderEdSw(); syncSecs(); },0);

    // ===== Calendar: auto date (today) + Hijri/Gregorian =====
    const GREG_MONTHS=["","يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
    const WEEKDAYS_ALL=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
    function calISODate(dt){return dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")+"-"+String(dt.getDate()).padStart(2,"0");}
    function calParseISO(s){const p=String(s||"").split("-").map(Number);if(p.length!==3||!p[0])return null;return new Date(Date.UTC(p[0],p[1]-1,p[2],12));}
    function hijriParts(dt){try{const f=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura",{day:"numeric",month:"numeric",year:"numeric",timeZone:"UTC"});
      const o={};f.formatToParts(dt).forEach(x=>o[x.type]=+x.value);if(o.year&&o.month&&o.day)return{y:o.year,m:o.month,d:o.day};}catch(e){}
      const jd=Math.floor(dt.getTime()/86400000)+2440588;let l=jd-1948440+10632;const n=Math.floor((l-1)/10631);l=l-10631*n+354;
      const j=Math.floor((10985-l)/5316)*Math.floor(50*l/17719)+Math.floor(l/5670)*Math.floor(43*l/15238);
      l=l-Math.floor((30-j)/15)*Math.floor(17719*j/50)-Math.floor(j/16)*Math.floor(15238*j/43)+29;
      const m=Math.floor(24*l/709),d=l-Math.floor(709*m/24);return{y:30*n+j-30,m:m,d:d};}
    function hijriToISO(y,m,d){let g=new Date(Date.UTC(622,6,19,12)+Math.round((y-1)*354.367+(m-1)*29.531+(d-1))*86400000);
      for(let i=0;i<12;i++){const h=hijriParts(g),diff=(y-h.y)*354+(m-h.m)*30+(d-h.d);if(!diff)break;g=new Date(g.getTime()+diff*86400000);}
      return calISODate(new Date(g.getUTCFullYear(),g.getUTCMonth(),g.getUTCDate()));}
    function calFullLabel(dt,mode){if(mode==="greg")return toArabicDigits(dt.getUTCDate())+" "+GREG_MONTHS[dt.getUTCMonth()+1]+" "+toArabicDigits(dt.getUTCFullYear())+" م";
      const h=hijriParts(dt);return toArabicDigits(h.d)+" "+HIJRI_MONTHS[h.m]+" "+toArabicDigits(h.y)+" هـ";}
    function buildCalDays(iso,mode,count){count=count||20;const res=[];let dt=calParseISO(iso);if(!dt)return res;
      while(res.length<count){const wd=dt.getUTCDay();
        if(wd!==5&&wd!==6){const h=mode==="greg"?{m:dt.getUTCMonth()+1,d:dt.getUTCDate(),y:dt.getUTCFullYear()}:hijriParts(dt);
          res.push({dayName:WEEKDAYS_ALL[wd],dateLabel:h.m+"/"+h.d,m:h.m,d:h.d,y:h.y,fullLabel:calFullLabel(dt,mode),
            iso:calISODate(new Date(dt.getUTCFullYear(),dt.getUTCMonth(),dt.getUTCDate()))});}
        dt=new Date(dt.getTime()+86400000);}
      return res;}
    let _calSyncKey="";
    function calSync(){const modeEl=_$("inCalMode"),dateEl=_$("inCalDate"),autoEl=_$("inCalAuto"),hint=_$("calHint");if(!modeEl||!dateEl)return;
      const mode=modeEl.value||"hijri",iso=dateEl.value,auto=!!autoEl&&autoEl.value==="1",key=mode+"|"+iso+"|"+auto;
      if(key===_calSyncKey)return;_calSyncKey=key;const dt=calParseISO(iso);
      if(auto&&dt){const h=hijriParts(dt);_$("inStartMonth").value=h.m;_$("inStartDay").value=h.d;_$("inHijriYear").value=h.y;
        const next=h.m===12?hijriToISO(h.y+1,1,1):hijriToISO(h.y,h.m+1,1);
        _$("inMonthLen").value=String(Math.round((calParseISO(next)-calParseISO(hijriToISO(h.y,h.m,1)))/86400000));}
      if(hint){const f=dt?buildCalDays(iso,mode,1)[0]:null;
        hint.textContent=f?("يبدأ الجدول يوم "+f.dayName+" "+f.fullLabel
        +" (الموافق "+calFullLabel(calParseISO(f.iso),mode==="greg"?"hijri":"greg")+") — ٢٠ يومًا من الأحد إلى الخميس، وتُتخطى الجمعة والسبت"):"";}}
    function calResetToday(){const m=_$("inCalMode"),d=_$("inCalDate"),a=_$("inCalAuto");if(!d)return;
      if(m)m.value="hijri";d.value=calISODate(new Date());if(a)a.value="1";_calSyncKey="";calSync();segSync();}
    (function(){const dateEl=_$("inCalDate"),autoEl=_$("inCalAuto");if(!dateEl)return;
      const touch=()=>{if(autoEl)autoEl.value="1";_calSyncKey="";calSync();renderSheet();};
      dateEl.addEventListener("change",touch);
      const tb=_$("btnCalToday");if(tb)tb.addEventListener("click",()=>{dateEl.value=calISODate(new Date());touch();});
      document.querySelectorAll('.seg2[data-t="inCalMode"] button').forEach(b=>b.addEventListener("click",touch));
      const _sdCal=setData;setData=function(d){_sdCal(d);
        if(!d||d.inCalDate==null){const h=(d&&d.hijri)||{};dateEl.value=hijriToISO(+h.year||1448,+h.month||6,+h.day||26);
          if(autoEl)autoEl.value="0";const m=_$("inCalMode");if(m)m.value="hijri";}
        _calSyncKey="";calSync();segSync();};
      calResetToday();})();

    // Boot Sequence
    renderThemeSwatches();
    loadSettings();
    updateMushafLastBanner();
    syncSectionInputs();

    // Initial Render (Approved Blank A4 Schedule Sheet)
    renderSheet();

    // ======== Masar shell: 4 screens + A4 editor ========
    const $ = id => document.getElementById(id);
    const esc = t => String(t).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
    const PKEY = "masar_projects";
    let projects = [];
    try { projects = JSON.parse(localStorage.getItem(PKEY)) || []; } catch (e) {}
    const saveProjects = () => { try { localStorage.setItem(PKEY, JSON.stringify(projects));
      const back = JSON.parse(localStorage.getItem(PKEY) || "[]");
      return Array.isArray(back) && back.length === projects.length; } catch (e) { return false; } };
    let editingId = null, lastScreen = "home", projFilter = "all", mushafMode = "surah";

    function getData() {
      return { projectName: ($("inProjectName") ? $("inProjectName").value.trim() : ""), student: $("inStudent").value.trim(), startPage: +$("inStartPage").value || 1, direction: $("inDirection").value,
        newQty: +$("inNewQty").value || 1, minorQty: +$("inMinorQty").value || 0, majorQty: +$("inMajorQty").value || 0,
        majorStartPage: +$("inMajorStartPage").value || 1, majorEndPage: +$("inMajorEndPage").value || 604,
        showNew: $("chkNew").checked, showMinor: $("chkMinor").checked, showMajor: $("chkMajor").checked,
        hijri: { month: +$("inStartMonth").value, day: +$("inStartDay").value, monthLen: +$("inMonthLen").value, year: +$("inHijriYear").value } };
    }
    function setData(d) {
      if ($("inProjectName")) $("inProjectName").value = d.projectName || ""; $("inStudent").value = d.student || ""; $("inStartPage").value = d.startPage; $("inDirection").value = d.direction;
      $("inNewQty").value = d.newQty; const pre = $("inNewQtyPreset"); pre.value = String(d.newQty);
      if (pre.value !== String(d.newQty)) { pre.value = "custom"; $("customNewQtyWrap").style.display = "flex"; } else $("customNewQtyWrap").style.display = "none";
      $("inMinorQty").value = d.minorQty; $("inMajorQty").value = d.majorQty;
      $("inMajorStartPage").value = d.majorStartPage; $("inMajorEndPage").value = d.majorEndPage;
      $("chkNew").checked = d.showNew; $("chkMinor").checked = d.showMinor; $("chkMajor").checked = d.showMajor;
      $("inStartMonth").value = d.hijri.month; $("inStartDay").value = d.hijri.day; $("inMonthLen").value = d.hijri.monthLen; $("inHijriYear").value = d.hijri.year;
      syncSectionInputs();
    }
    const DEFAULTS = getData();

    function go(sc) {
      if (sc !== "editor") { lastScreen = sc; }
      document.querySelectorAll(".screen").forEach(e => e.classList.toggle("on", e.dataset.s === sc));
      document.querySelectorAll("#bottomNav button").forEach(b => b.classList.toggle("on", b.dataset.go === sc));
      document.body.classList.toggle("in-editor", sc === "editor");
      if (sc === "home") renderHome();
      if (sc === "projects") renderProjects();
      if (sc === "mushaf") { renderSurahList($("mushafSearch").value); showMushafPage(mushafCurrentPage); }
      if (sc === "editor") window.dispatchEvent(new Event("resize"));
      window.scrollTo(0, 0);
    }
    switchTab = function (m) { go(m === "manual" ? "editor" : m); };
    document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go); });

    function newProject() {
      setData(DEFAULTS); calResetToday(); if ($("inProjectName")) $("inProjectName").value = ""; $("inStudent").value = ""; isBlankTemplate = true; useOmarSample = false; renderSheet(); go("editor"); editingId = null; setCurrentPointer(null); setSheetFirst(false); document.body.classList.remove("settings-open");
    }
    function openProject(id, doPrint) {
      const p = projects.find(x => x.id === id); if (!p) return;
      if (p.kind === "multitrack" && window.__masarMultitrack) { go("home"); window.__masarMultitrack.open(p); return; }
      setData(p.data); isBlankTemplate = false; useOmarSample = false; renderSheet(); go("editor"); editingId = id; setCurrentPointer(id); setSheetFirst(true);
      if (doPrint) setTimeout(() => window.print(), 350);
    }
    function saveProject() {
      const d = getData();
      const title = d.projectName || `${d.showNew ? "خطة حفظ" : (d.showMajor || d.showMinor ? "جدول مراجعة" : "قالب جدول")} - ${HIJRI_MONTHS[d.hijri.month] || ""}`;
      const ex = projects.find(x => x.id === editingId);
      if (ex) { ex.data = d; ex.title = title; }
      else { editingId = "p" + Date.now(); projects.unshift({ id: editingId, title, status: "active", createdAt: new Date().toISOString().slice(0, 10), data: d }); }
      if (saveProjects()) { setCurrentPointer(editingId); renderHome(); renderProjects(); showToast("تم حفظ المشروع — هتلاقيه في الرئيسية"); }
      else showToast("تعذّر حفظ المشروع على الجهاز، جرّب تاني");
    }
    /* إعادة قراءة المشاريع من التخزين (المسارات المتعددة تحفظ من ملف آخر) */
    window.__masarReloadProjects = function () {
      try { const v = JSON.parse(localStorage.getItem(PKEY) || "[]"); if (Array.isArray(v)) projects = v; } catch (e) {}
      renderHome(); renderProjects();
    };
    function pcard(p) {
      const d = p.data;
      return `<div class="pcard"><div class="t">${esc(p.title)}</div>
        <div class="m">${esc(d.student || "بدون اسم")} • ص ${toArabicDigits(d.startPage)} • ${formatQtyArabic(d.newQty)} يوميًا</div>
        <div class="acts"><button data-a="open" data-id="${p.id}">فتح</button><button data-a="dup" data-id="${p.id}">تكرار</button><button data-a="print" data-id="${p.id}">طباعة</button>
        <select data-a="status" data-id="${p.id}"><option value="active" ${p.status === "active" ? "selected" : ""}>نشط</option><option value="done" ${p.status === "done" ? "selected" : ""}>مكتمل</option><option value="tpl" ${p.status === "tpl" ? "selected" : ""}>قالب</option></select>
        <button data-a="del" data-id="${p.id}">حذف</button></div></div>`;
    }
    function renderHome() { $("homeProjects").innerHTML = projects.length ? projects.slice(0, 3).map(pcard).join("") : '<div class="empty-m">لا توجد مشاريع محفوظة بعد. ابدأ مشروعك الأول من الزر أعلاه.</div>'; }
    function renderProjects() {
      const q = $("projSearch").value.trim();
      const L = projects.filter(p => (projFilter === "all" || p.status === projFilter) && p.title.includes(q));
      $("projList").innerHTML = L.length ? L.map(pcard).join("") : '<div class="empty-m">لا توجد مشاريع مطابقة.</div>';
    }
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-a]"); if (!b || b.tagName === "SELECT") return;
      const id = b.dataset.id, a = b.dataset.a;
      if (a === "open") openProject(id); else if (a === "print") openProject(id, true);
      else if (a === "dup") { const p = projects.find(x => x.id === id); projects.unshift(JSON.parse(JSON.stringify({ ...p, id: "p" + Date.now(), title: p.title + " (نسخة)" }))); saveProjects(); renderHome(); renderProjects(); }
      else if (a === "del") { if (b.dataset.sure) { projects = projects.filter(x => x.id !== id); if (editingId === id) { editingId = null; setCurrentPointer(null); } saveProjects(); renderHome(); renderProjects(); } else { b.dataset.sure = "1"; b.textContent = "تأكيد الحذف؟"; } }
    });
    document.addEventListener("change", e => {
      const s = e.target.closest('select[data-a="status"]'); if (!s) return;
      const p = projects.find(x => x.id === s.dataset.id); if (p) { p.status = s.value; saveProjects(); }
    });
    $("projSearch").addEventListener("input", renderProjects);
    $("projChips").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; projFilter = b.dataset.f; document.querySelectorAll("#projChips button").forEach(x => x.classList.toggle("on", x === b)); renderProjects(); });
    $("btnNewProj").addEventListener("click", newProject); $("btnNewProj2").addEventListener("click", newProject);
    $("btnSaveProj").addEventListener("click", saveProject);
    var btnSaveEd = $("btnSaveProjEditor"); if (btnSaveEd) btnSaveEd.addEventListener("click", saveProject);
    // ===== Persistence: autosave current project + restore on entry =====
    // Cause of loss before: a project was only stored on explicit «حفظ المشروع»,
    // and marks only persisted when editingId pointed at an already-saved project;
    // go() also cleared editingId. Unsaved schedules/marks vanished on re-entry.
    const CKEY = "masar_current_project_v1";
    let autosaveReady = false, autosaveTimer = null, currentDirty = false;
    function setCurrentPointer(id){ try { localStorage.setItem(CKEY, JSON.stringify({id: id || null, at: new Date().toISOString()})); } catch (e) {} }
    function autosaveCurrent(){
      if (!autosaveReady) return;
      try {
        const hasMarks = Object.keys(dayMarks.checks||{}).length || Object.keys(dayMarks.evals||{}).length;
        if (!editingId && isBlankTemplate && !hasMarks && !currentDirty) return;
        const d = getData();
        const title = d.projectName || `${d.showNew ? "خطة حفظ" : (d.showMajor || d.showMinor ? "جدول مراجعة" : "قالب جدول")} - ${HIJRI_MONTHS[d.hijri.month] || ""}`;
        let p = projects.find(x => x.id === editingId);
        if (!p) { editingId = "p" + Date.now(); p = { id: editingId, title, status: "active", createdAt: new Date().toISOString().slice(0,10), data: d }; projects.unshift(p); }
        else { p.data = d; p.title = title; }
        p.updatedAt = new Date().toISOString();
        saveProjects(); setCurrentPointer(editingId);
      } catch (e) {}
    }
    function queueAutosave(){ currentDirty = true; clearTimeout(autosaveTimer); autosaveTimer = setTimeout(autosaveCurrent, 250); }
    function persistMarks(){ autosaveCurrent(); }
    document.addEventListener("input", e => { if (e.target.closest && e.target.closest("#screen-editor")) queueAutosave(); });
    document.addEventListener("change", e => { if (e.target.closest && e.target.closest("#screen-editor")) queueAutosave(); });
    document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#screen-editor button") && !e.target.closest("#btnEdBack,#btnPrint,#btnPrintToolbar,#btnPdfToolbar,#btnSaveImageToolbar")) queueAutosave(); });
    window.addEventListener("beforeunload", autosaveCurrent);
    document.addEventListener("visibilitychange", () => { if (document.hidden) autosaveCurrent(); });

    // ===== Sheet-first: saved project opens on the schedule itself =====
    function setSheetFirst(on){
      document.body.classList.toggle("sheet-first", !!on);
      if (on) document.body.classList.remove("settings-open");
      if (!document.getElementById("sheetFirstStyle")) {
        const st = document.createElement("style"); st.id = "sheetFirstStyle";
        st.textContent = "body.sheet-first .control-panel{display:none !important}body.sheet-first .preview-toolbar-note{display:none !important}"
          + "#btnEditSettings,#btnBackToSheet{display:none}"
          + "body.sheet-first #btnEditSettings{display:inline-flex}"
          + "body.settings-open #btnBackToSheet{display:block;width:100%;margin-bottom:12px}"
          + "@media print{#btnEditSettings,#btnBackToSheet{display:none !important}}";
        document.head.appendChild(st);
      }
      const tb = document.querySelector(".preview-toolbar");
      if (tb && !document.getElementById("btnEditSettings")) {
        const b = document.createElement("button");
        b.type = "button"; b.id = "btnEditSettings"; b.className = "btn btn-light";
        b.textContent = "⚙ تعديل الإعدادات";
        b.addEventListener("click", () => {
          document.body.classList.remove("sheet-first");
          document.body.classList.add("settings-open");
          window.scrollTo(0, 0);
        });
        tb.insertBefore(b, tb.firstChild);
      }
      const panel = document.querySelector(".control-panel");
      if (panel && !document.getElementById("btnBackToSheet")) {
        const b = document.createElement("button");
        b.type = "button"; b.id = "btnBackToSheet"; b.className = "btn btn-primary";
        b.textContent = "رجوع للجدول";
        b.addEventListener("click", () => { autosaveCurrent(); setSheetFirst(true); renderSheet(); window.scrollTo(0, 0); });
        panel.insertBefore(b, panel.firstChild);
      }
      if (on) { const t=document.getElementById("hdrTitle"),u=document.getElementById("hdrSub"); if(t)t.textContent="جدول الحفظ والمراجعة"; if(u)u.textContent="ضع صح والتقييم، أو عدّل الإعدادات"; window.scrollTo(0, 0); }
    }
    function restoreCurrentProject(){
      let p = null, raw = null;
      try { raw = localStorage.getItem(CKEY); } catch (e) {}
      if (raw) { try { const id = JSON.parse(raw).id; if (id) p = projects.find(x => x.id === id); } catch (e) {} }
      else if (projects.length) { p = projects.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||"").localeCompare(String(a.updatedAt||a.createdAt||"")))[0]; }
      autosaveReady = true;
      if (!p || !p.data || p.kind === "multitrack") return false;
      // Prime last project (data/marks/evals) but land on home, not the project.
      setData(p.data); isBlankTemplate = false; useOmarSample = false;
      editingId = p.id; renderSheet(); setCurrentPointer(p.id);
      document.body.classList.remove("sheet-first","settings-open");
      go("home"); editingId = p.id;
      return true;
    }
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-mark]"); if (!b) return;
      const parts = b.dataset.mark.split(":"); const d = parts[0], k = parts[1];
      dayMarks.checks[d] = dayMarks.checks[d] || {};
      if (dayMarks.checks[d][k]) delete dayMarks.checks[d][k]; else dayMarks.checks[d][k] = true;
      const on = !!dayMarks.checks[d][k];
      b.classList.toggle("on", on); b.textContent = on ? "✓" : "";
      persistMarks();
    });
    document.addEventListener("change", e => {
      const sel = e.target.closest("[data-eval]"); if (!sel) return;
      if (sel.value) dayMarks.evals[sel.dataset.eval] = sel.value; else delete dayMarks.evals[sel.dataset.eval];
      const pr = sel.parentNode.querySelector(".eval-print"); if (pr) pr.textContent = sel.value;
      persistMarks();
    });
    $("btnEdBack").addEventListener("click", () => go(lastScreen === "editor" ? "home" : lastScreen));

    // Mushaf: surahs / juz toggle
    const JUZ = [1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
    const _renderSurahList = renderSurahList;
    renderSurahList = function (q) {
      if (mushafMode !== "juz") return _renderSurahList(q);
      const wrap = $("surahListWrap"); q = (q || "").trim();
      const items = JUZ.map((p, i) => ({ n: i + 1, p })).filter(x => !q || String(x.n) === q || String(x.p) === q);
      wrap.innerHTML = items.length ? items.map(x => `<div class="surah-row" data-page="${x.p}"><div style="font-weight:700">الجزء ${toArabicDigits(x.n)} <span class="surah-meta">• ${MUSHAF_SURAHS_META[MUSHAF_1441_PAGES[x.p][0] - 1][0]}</span></div><div style="font-weight:700;color:var(--primary);font-size:.8rem">ص ${toArabicDigits(x.p)}</div></div>`).join("") : '<div class="empty-m">لا توجد نتائج مطابقة</div>';
      wrap.querySelectorAll(".surah-row").forEach(r => r.addEventListener("click", () => showMushafPage(+r.dataset.page)));
    };
    [["mmSurah", "surah"], ["mmJuz", "juz"]].forEach(([id, m]) => $(id).addEventListener("click", () => {
      mushafMode = m; $("mmSurah").classList.toggle("on", m === "surah"); $("mmJuz").classList.toggle("on", m === "juz"); renderSurahList($("mushafSearch").value);
    }));

    // ======== اختيار البداية والنطاق بالسورة/الآية (من قاعدة المصحف المدمجة) ========
    function pageOfAyah(sNum, aNum) {
      for (let p = 1; p <= 604; p++) {
        const e = MUSHAF_1441_PAGES[p];
        if (compareSA(sNum, aNum, e[0], e[1]) >= 0 && compareSA(sNum, aNum, e[2], e[3]) <= 0) return p;
      }
      return null;
    }
    const surahOpts = MUSHAF_SURAHS_META.map((m, i) => `<option value="${i + 1}">${toArabicDigits(i + 1)}. ${m[0]}</option>`).join("");
    ["pickSurah", "majFrom", "majTo"].forEach(id => { $(id).innerHTML = surahOpts; });
    $("majTo").value = "114";
    function afterPick() { isBlankTemplate = false; useOmarSample = false; syncSectionInputs(); renderSheet(); }
    $("btnPickStart").addEventListener("click", () => {
      const sn = +$("pickSurah").value, cnt = MUSHAF_SURAHS_META[sn - 1][3];
      let an = parseInt($("pickAyah").value, 10) || 1;
      an = Math.min(cnt, Math.max(1, an)); $("pickAyah").value = an;
      const p = pageOfAyah(sn, an);
      if (!p) { $("pickHint").textContent = "تعذر تحديد الصفحة"; return; }
      $("inStartPage").value = p;
      $("pickHint").textContent = `سورة ${MUSHAF_SURAHS_META[sn - 1][0]} آية ${toArabicDigits(an)} ← صفحة ${toArabicDigits(p)} (${formatPageLabel(p)})`;
      afterPick();
    });
    $("btnPickMajor").addEventListener("click", () => {
      const f = MUSHAF_SURAHS_META[+$("majFrom").value - 1], t = MUSHAF_SURAHS_META[+$("majTo").value - 1];
      let p1 = f[1], p2 = t[2];
      if (p1 > p2) { p1 = t[1]; p2 = f[2]; }
      $("inMajorStartPage").value = p1; $("inMajorEndPage").value = p2;
      $("majHint").textContent = `من ${f[0]} إلى ${t[0]} ← الصفحات ${toArabicDigits(p1)} – ${toArabicDigits(p2)}`;
      afterPick();
    });
    if (!restoreCurrentProject()) go("home");
  