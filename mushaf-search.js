/* مسار 1.1: الدرس يفتح المصحف على صفحته + بحث سورة/آية/صفحة/نص */
(function () {
  "use strict";
  var PARTS = 18;
  function norm(s) {
    return String(s || "")
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[ً-ٰٟـۖ-ۭ]/g, "")
      .replace(/[إأآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ء/g, "")
      .replace(/\s+/g, " ").trim();
  }
  function ar(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pageOfAyah(sn, an) {
    if (!window.MUSHAF_1441_PAGES && typeof MUSHAF_1441_PAGES === "undefined") return null;
    for (var p = 1; p <= 604; p++) {
      var e = MUSHAF_1441_PAGES[p];
      var after = sn > e[0] || (sn === e[0] && an >= e[1]);
      var before = sn < e[2] || (sn === e[2] && an <= e[3]);
      if (after && before) return p;
    }
    return null;
  }
  var surahs = [];
  try {
    surahs = MUSHAF_SURAHS_META.map(function (m, i) { return { n: i + 1, name: m[0], norm: norm(m[0]), startP: m[1], count: m[3] }; })
      .sort(function (a, b) { return b.norm.length - a.norm.length; });
  } catch (e) {}
  function surahByName(q) {
    q = norm(q).replace(/^سوره\s+/, "").replace(/^ال/, "");
    for (var i = 0; i < surahs.length; i++) {
      var s = surahs[i].norm.replace(/^ال/, "");
      if (s === q) return surahs[i];
    }
    return null;
  }
  /* نص الدرس مثل «الأحزاب ٣١ - ٣٥» أو «ص 418–427» -> صفحة البداية */
  function pageFromLessonText(text) {
    var t = norm(text);
    if (!t || t === "—" || t === "-") return null;
    var pm = t.match(/(?:^|\s)ص\s*(\d{1,3})/);
    /* أول سورة في النص هي بداية الدرس، كل درس على صفحته هو */
    var best = null;
    for (var i = 0; i < surahs.length; i++) {
      var s = surahs[i];
      [s.norm, s.norm.replace(/^ال/, "")].forEach(function (nm) {
        if (!nm) return;
        var from = 0;
        while (true) {
          var idx = t.indexOf(nm, from);
          if (idx < 0) break;
          var before = idx === 0 ? " " : t[idx - 1];
          var after = t[idx + nm.length] || " ";
          if (/[\s:：\-]/.test(before) && /[\s\d:：\-]/.test(after)) {
            if (!best || idx < best.idx || (idx === best.idx && nm.length > best.len)) best = { s: s, idx: idx, len: nm.length };
            break;
          }
          from = idx + 1;
        }
      });
    }
    if (best) {
      var rest = t.slice(best.idx + best.len);
      var am = rest.match(/(\d{1,3})/);
      if (am && +am[1] > best.s.count && +am[1] <= 604) return +am[1]; /* رقم صفحة لا آية */
      if (am) { var p = pageOfAyah(best.s.n, +am[1]); if (p) return p; }
      return best.s.startP;
    }
    if (pm && +pm[1] >= 1 && +pm[1] <= 604) return +pm[1];
    return null;
  }
  function openMushafAt(page) {
    if (!page) return;
    var nav = document.getElementById("stuBottomNav");
    var stuBtn = nav && nav.style.display !== "none" ? nav.querySelector('[data-sec="mushaf"]') : null;
    if (stuBtn) stuBtn.click();
    else if (typeof go === "function") go("mushaf");
    setTimeout(function () {
      if (typeof showMushafPage === "function") showMushafPage(page);
      var card = document.getElementById("mushafPageCard");
      if (card) { card.classList.remove("reader-hidden"); card.scrollIntoView({ behavior: "smooth", block: "start" }); }
    }, 60);
  }
  window.__masarOpenMushafAt = openMushafAt;
  window.__masarPageFromLesson = pageFromLessonText;

  var st = document.createElement("style");
  st.textContent =
    ".cell-text,.stu-lesson-row span:not(.stu-check){cursor:pointer}" +
    ".cell-text:hover,.stu-lesson-row span:not(.stu-check):hover{text-decoration:underline;text-underline-offset:3px}" +
    "#mushafSearchResults{margin:8px 0}" +
    "#mushafSearchResults .msr-head{font-weight:700;color:#5c3d2e;margin:6px 2px}" +
    "#mushafSearchResults .msr-row{display:block;width:100%;text-align:right;background:#fffdf6;border:1px solid #e3d3a8;border-radius:12px;padding:10px 12px;margin:6px 0;cursor:pointer;font:inherit;color:inherit}" +
    "#mushafSearchResults .msr-row b{color:#5c3d2e}" +
    "#mushafSearchResults .msr-txt{display:block;margin-top:4px;line-height:1.9;color:#4a3a28}" +
    "@media print{#mushafSearchResults{display:none}}";
  document.head.appendChild(st);

  document.addEventListener("click", function (e) {
    if (e.target.closest(".chk-box,button,select,input,a")) return;
    var cell = e.target.closest(".cell-text");
    var row = !cell && e.target.closest(".stu-lesson-row");
    var text = cell ? cell.textContent : (row ? (row.querySelector("span:not(.stu-check)") || {}).textContent : "");
    if (!text) return;
    var page = pageFromLessonText(text);
    if (page) openMushafAt(page);
  });

  /* ----- البحث فوق المصحف ----- */
  var input = document.getElementById("mushafSearch");
  if (!input) return;
  input.placeholder = "ابحث بالسورة أو الآية أو الصفحة أو نص الآية…";
  var box = document.createElement("div");
  box.id = "mushafSearchResults";
  var wrap = input.closest(".search-wrap");
  if (wrap && wrap.parentNode) wrap.parentNode.insertBefore(box, wrap.nextSibling);

  var indexPromise = null;
  function loadIndex() {
    if (!indexPromise) {
      indexPromise = Promise.all(Array.from({ length: PARTS }, function (_, i) {
        return fetch("db/search/part" + i).then(function (r) { if (!r.ok) throw new Error("part" + i); return r.text(); });
      })).then(function (parts) { return JSON.parse(parts.join("")); });
      indexPromise.catch(function () { indexPromise = null; });
    }
    return indexPromise;
  }
  function resultRow(sn, an, page, text) {
    return '<button type="button" class="msr-row" data-msr-page="' + page + '"><b>سورة ' +
      esc(MUSHAF_SURAHS_META[sn - 1][0]) + " — آية " + ar(an) + " — صفحة " + ar(page) + "</b>" +
      (text ? '<span class="msr-txt">' + esc(text) + "</span>" : "") + "</button>";
  }
  box.addEventListener("click", function (e) {
    var b = e.target.closest("[data-msr-page]");
    if (b) openMushafAt(+b.dataset.msrPage);
  });

  var timer = null, seq = 0;
  input.addEventListener("input", function () {
    var raw = input.value.trim(), q = norm(raw), my = ++seq;
    clearTimeout(timer);
    if (!q) { box.innerHTML = ""; return; }
    timer = setTimeout(function () {
      if (my !== seq) return;
      /* رقم صفحة */
      if (/^\d+$/.test(q)) {
        var pn = +q;
        box.innerHTML = pn >= 1 && pn <= 604
          ? '<div class="msr-head">صفحة</div><button type="button" class="msr-row" data-msr-page="' + pn + '"><b>صفحة ' + ar(pn) + "</b></button>"
          : '<div class="msr-head">لا توجد نتائج مطابقة</div>';
        return;
      }
      /* سورة:آية برقم، مثل 2:255 */
      var cm = q.match(/^(\d{1,3})\s*[:：]\s*(\d{1,3})$/);
      if (cm && +cm[1] >= 1 && +cm[1] <= 114) {
        var sn0 = +cm[1], an0 = Math.min(+cm[2], MUSHAF_SURAHS_META[sn0 - 1][3]);
        box.innerHTML = '<div class="msr-head">آية</div>' + resultRow(sn0, an0, pageOfAyah(sn0, an0), "");
        return;
      }
      /* سورة + آية، مثل البقرة 255 */
      var sm = q.match(/^(.+?)\s+(?:ايه\s+)?(\d{1,3})$/);
      if (sm) {
        var s = surahByName(sm[1]);
        if (s) {
          var an = Math.min(+sm[2], s.count);
          box.innerHTML = '<div class="msr-head">آية</div>' + resultRow(s.n, an, pageOfAyah(s.n, an), "");
          return;
        }
      }
      /* اسم سورة بس: قائمة السور تحت بتفلترها */
      if (surahByName(q)) { box.innerHTML = ""; return; }
      /* بحث بالنص */
      if (q.length < 3) { box.innerHTML = ""; return; }
      box.innerHTML = '<div class="msr-head">جارٍ البحث…</div>';
      loadIndex().then(function (idx) {
        if (my !== seq) return;
        var hits = [];
        for (var i = 0; i < idx.length; i++) {
          if (norm(idx[i][3]).indexOf(q) >= 0) hits.push(idx[i]);
        }
        if (!hits.length) { box.innerHTML = '<div class="msr-head">لا توجد نتائج مطابقة</div>'; return; }
        box.innerHTML = '<div class="msr-head">نتائج البحث: ' + ar(hits.length) + "</div>" +
          hits.slice(0, 50).map(function (h) { return resultRow(h[0], h[1], h[2], h[3]); }).join("") +
          (hits.length > 50 ? '<div class="msr-head">أول ٥٠ نتيجة</div>' : "");
      }).catch(function () {
        if (my === seq) box.innerHTML = '<div class="msr-head">تعذر تحميل فهرس البحث، تأكد من الإنترنت ثم حاول مرة أخرى</div>';
      });
    }, 300);
  });
})();
