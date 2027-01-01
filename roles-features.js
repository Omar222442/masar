/* مسار — ميزات المعلم والطالب + بوابة الدخول و«المصحف بس».
   قسم المشرف ملغي حاليًا وكوده خامد غير معروض ولا مدخل له في
   التنقل أو القوائم، وكل معلم يعمل حلقته بنفسه ويضيف طلابه.
   تعمل قبل تشغيل SQL الميزات: الملاحظات والتقييم والنسخ داخل جداول
   الطالب الحالية (نفس الخادم/التخزين)، والأرشفة محلية إن غاب RPC.
   إن فُعّلت ميزات الخادم (masar_features_ping) تُسجَّل الأحداث أيضًا
   في جداولها مع RLS، دون كسر أي واجهة عند غيابها. */
(function () {
  "use strict";
  var ROLE = window.MASAR_APP_MODE || (/student\.html/.test(location.pathname) ? "student" : "teacher");
  var CFG = window.MASAR_ACCOUNT_CONFIG || {};
  var URL_ = (CFG.supabaseUrl || "").replace(/\/+$/, ""), KEY = CFG.supabaseAnonKey || "";
  var featuresServer = null; // null=غير معروف
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function ls(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function S() { return window.__masarStudents; }
  function clone(o) { return JSON.parse(JSON.stringify(o || null)); }

  /* ---------- خط أكبر وتباين أوضح (لكل دور لوحده) ---------- */
  var PREFKEY = "masar_pref_" + ROLE + "_v1";
  function prefs() { return ls(PREFKEY, { font: 100, contrast: false }); }
  function applyPrefs() {
    var p = prefs();
    document.documentElement.style.fontSize = p.font + "%";
    document.body.classList.toggle("rf-contrast", !!p.contrast);
  }
  function prefsHtml() {
    var p = prefs();
    return '<div class="rf-card" id="rfPrefs"><h3>الخط والتباين</h3>' +
      '<label class="rf-note">حجم الخط: <b id="rfFontVal">' + p.font + '٪</b></label>' +
      '<input type="range" id="rfFont" min="100" max="140" step="10" value="' + p.font + '">' +
      '<label class="rf-check"><input type="checkbox" id="rfContrast"' + (p.contrast ? " checked" : "") + '> تباين أوضح</label></div>';
  }
  function bindPrefs(root) {
    var f = root.querySelector("#rfFont"), c = root.querySelector("#rfContrast");
    if (f) f.oninput = function () { var p = prefs(); p.font = +f.value; save(PREFKEY, p); applyPrefs(); var v = root.querySelector("#rfFontVal"); if (v) v.textContent = p.font + "٪"; };
    if (c) c.onchange = function () { var p = prefs(); p.contrast = c.checked; save(PREFKEY, p); applyPrefs(); };
  }

  /* ---------- كشف ميزات الخادم (تدهور آمن) ---------- */
  function pingFeatures() {
    if (featuresServer !== null) return Promise.resolve(featuresServer);
    if (!URL_ || !KEY) { featuresServer = false; return Promise.resolve(false); }
    return fetch(URL_ + "/rest/v1/rpc/masar_features_ping", {
      method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" }, body: "{}"
    }).then(function (r) { featuresServer = r.ok; return featuresServer; })
      .catch(function () { featuresServer = false; return false; });
  }
  function serverEvent(name, body) {
    /* تسجيل اختياري على الخادم؛ فشله لا يكسر الواجهة أبدًا */
    return pingFeatures().then(function (ok) {
      if (!ok || !S() || !S().session()) return null;
      var s = S().session();
      return S().api("/rest/v1/rpc/" + name, { method: "POST", body: body }, s.access_token).catch(function () { return null; });
    });
  }

  /* ---------- حسابات من جداول الطالب ---------- */
  function lastSc(st) {
    var a = (st && st.schedules) || [];
    if (S() && S().mergeSchedules) a = S().mergeSchedules(a);
    return a.length ? a[0] : null;
  }
  function notesOf(sc) {
    if (!sc) return [];
    var out = [], n = (sc.data && sc.data.notes) || sc.notes || {};
    Object.keys(n).sort(function (a, b) { return (+a || 0) - (+b || 0); }).forEach(function (k) {
      if (n[k]) out.push({ lesson: isNaN(+k) ? k : +k + 1, text: n[k] });
    });
    return out;
  }
  function stats(st) {
    var done = 0, total = 0, lastEval = "", evals = [];
    ((st && st.schedules) || []).forEach(function (sc) {
      var marks = (sc.data && sc.data.marks) || sc.marks || {};
      var checks = marks.checks || {}, ev = marks.evals || {};
      Object.keys(checks).forEach(function (k) {
        var row = checks[k];
        if (row && typeof row === "object") Object.keys(row).forEach(function (kind) { total++; if (row[kind]) done++; });
      });
      Object.keys(ev).sort(function (a, b) { return (+a || 0) - (+b || 0); }).forEach(function (k) {
        if (ev[k]) { lastEval = ev[k]; evals.push({ lesson: +k + 1, eval: ev[k] }); }
      });
    });
    return { done: done, total: total, pct: total ? Math.round(done * 100 / total) : 0, lastEval: lastEval, evals: evals };
  }
  function isArchived(st) {
    if (st.archived_at) return true;
    return S() && S().archivedLocalIds().indexOf(st.id) !== -1;
  }

  /* ---------- لوحات ---------- */
  var panel = null;
  function openPanel(title, html) {
    closePanel();
    panel = document.createElement("div"); panel.className = "rf-overlay"; panel.id = "rfPanel";
    panel.innerHTML = '<div class="rf-wrap"><div class="rf-head"><h2>' + esc(title) + '</h2>' +
      '<button type="button" class="btn btn-outline rf-noprint" id="rfClose">رجوع</button></div>' + html + "</div>";
    document.body.appendChild(panel);
    panel.querySelector("#rfClose").onclick = function () { document.body.classList.remove("rf-printing"); closePanel(); };
    window.scrollTo(0, 0);
    return panel;
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; } }
  function pmsg(el, t, err) { if (el) { el.textContent = t || ""; el.className = "rf-msg" + (err ? " rf-err" : ""); } }
  function refreshTeacher() { if (S()) S().teacherScreen(); }

  /* ---------- صورة تقرير/جدول (كانفس، عاجي/بني/ذهبي) ---------- */
  function drawCard(lines, filename) {
    var W = 900, lh = 54, H = 170 + lines.length * lh;
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var x = cv.getContext("2d");
    x.fillStyle = "#f7f1e1"; x.fillRect(0, 0, W, H);
    x.strokeStyle = "#c9a227"; x.lineWidth = 8; x.strokeRect(18, 18, W - 36, H - 36);
    x.fillStyle = "#5c3d2e"; x.textAlign = "center"; x.direction = "rtl";
    x.font = "bold 44px sans-serif"; x.fillText("مسار", W / 2, 92);
    x.font = "30px sans-serif"; x.fillStyle = "#3b2a1c";
    lines.forEach(function (ln, i) { x.fillText(String(ln).slice(0, 60), W / 2, 160 + i * lh); });
    return new Promise(function (res) {
      cv.toBlob(function (blob) {
        var file = null;
        try { file = new File([blob], filename, { type: "image/png" }); } catch (e) {}
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file] }).then(function () { res("shared"); }, function () { download(blob, filename); res("downloaded"); });
        } else { download(blob, filename); res("downloaded"); }
      }, "image/png");
    });
  }
  function download(blob, filename) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function reportLines(st) {
    var s = stats(st), sc = lastSc(st), lines = ["تقرير الطالب: " + st.name];
    if (st.circle_name) lines.push("الحلقة: " + st.circle_name);
    if (st.teacher_name) lines.push("المعلم: " + st.teacher_name);
    if (sc) lines.push("الجدول: " + (sc.title || "جدول الحفظ والمراجعة"));
    lines.push("الإنجاز: " + s.done + " من " + s.total + " (" + s.pct + "٪)");
    if (s.lastEval) lines.push("آخر تقييم: " + s.lastEval);
    notesOf(sc).slice(-3).forEach(function (n) { lines.push("ملاحظة الدرس " + n.lesson + ": " + n.text); });
    lines.push(new Date().toLocaleDateString("ar-EG"));
    return lines;
  }

  /* ================= المعلم ================= */
  var showArchived = false;
  function teacherToolbar(ov) {
    if (ov.querySelector("#rfToolbar")) return;
    var wrap = ov.querySelector(".stu-wrap"); if (!wrap) return;
    var card = document.createElement("div");
    card.className = "rf-card"; card.id = "rfToolbar";
    card.innerHTML = "<h3>أدوات الحلقة</h3>" +
      '<div class="rf-row">' +
      '<button type="button" class="btn btn-primary" id="rfCircles">حلقاتي</button>' +
      '<button type="button" class="btn btn-outline" id="rfCopy">نسخ جدول لعدة طلاب</button>' +
      '<button type="button" class="btn btn-outline" id="rfSheet">كشف حلقة للطباعة</button>' +
      '<button type="button" class="btn btn-outline" id="rfImport">استيراد طلاب من ملف</button></div>' +
      '<label class="rf-check"><input type="checkbox" id="rfShowArchived"' + (showArchived ? " checked" : "") + '> إظهار الطلاب المؤرشفين</label>' +
      prefsHtml();
    var list = ov.querySelector("#stuList");
    wrap.insertBefore(card, list);
    bindPrefs(card);
    card.querySelector("#rfCircles").onclick = circlesPanel;
    card.querySelector("#rfCopy").onclick = copyPanel;
    card.querySelector("#rfSheet").onclick = sheetPanel;
    card.querySelector("#rfImport").onclick = importPanel;
    card.querySelector("#rfShowArchived").onchange = function (e) { showArchived = e.target.checked; augmentTeacher(); };
  }
  function augmentTeacher() {
    var ov = document.querySelector(".stu-overlay"); if (!ov || !ov.querySelector("#stuList")) return;
    teacherToolbar(ov);
    S().listStudents().then(function (students) {
      ov.querySelectorAll("#stuList .stu-card").forEach(function (card) {
        var st = students.filter(function (x) { return card.textContent.indexOf(x.national_id) !== -1; })[0];
        if (!st) return;
        var arch = isArchived(st);
        card.classList.toggle("rf-archived", arch);
        card.classList.toggle("rf-hidden-archived", arch && !showArchived);
        if (card.querySelector(".rf-actions")) {
          var b = card.querySelector("[data-rf='archive']");
          if (b) b.textContent = arch ? "إلغاء الأرشفة" : "أرشفة الطالب";
          return;
        }
        var row = document.createElement("div");
        row.className = "rf-row rf-actions";
        row.innerHTML =
          '<button type="button" class="btn btn-outline" data-rf="note">ملاحظة على درس</button>' +
          '<button type="button" class="btn btn-outline" data-rf="eval">تقييم سريع</button>' +
          '<button type="button" class="btn btn-outline" data-rf="report">تقرير ولي الأمر</button>' +
          '<button type="button" class="btn btn-outline" data-rf="share">مشاركة الجدول كصورة</button>' +
          '<button type="button" class="btn btn-outline" data-rf="archive">' + (arch ? "إلغاء الأرشفة" : "أرشفة الطالب") + "</button>";
        card.appendChild(row);
        row.querySelectorAll("[data-rf]").forEach(function (btn) {
          btn.onclick = function () { teacherAction(btn.dataset.rf, st); };
        });
      });
    }).catch(function () {});
  }
  function needSchedule(st) {
    if (!lastSc(st)) { openPanel(st.name, '<div class="rf-card"><p class="rf-note">لسه ما اتبعتش جدول للطالب ده. ابعت له جدول الأول من «طلابي».</p></div>'); return true; }
    return false;
  }
  function saveStudent(st, schedules, msgEl, okText) {
    return S().setSchedules(st, schedules).then(function () {
      st.schedules = S().mergeSchedules ? S().mergeSchedules(schedules) : schedules;
      serverEvent("masar_teacher_notify_student", { p_student_id: st.id, p_kind: "schedule", p_text: okText });
      pmsg(msgEl, okText + " — اتسجلت على السيرفر ✓");
    }, function (e) { pmsg(msgEl, "ما اتسجلتش على السيرفر: " + S().friendly(e), true); });
  }
  function teacherAction(act, staleSt) {
    /* بيانات حديثة دائمًا (ملاحظة/تقييم حُفظا للتو لا يضيعان) */
    S().listStudents().then(function (all) {
      var st = all.filter(function (x) { return x.id === staleSt.id; })[0] || staleSt;
      teacherActionFresh(act, st);
    }).catch(function (e) {
      openPanel(staleSt.name, '<div class="rf-card"><p class="rf-note">تعذّر جلب أحدث بيانات الطالب من السيرفر دلوقتي، فما عملناش أي تغيير. تأكد من النت وحاول تاني.</p></div>');
    });
  }
  function teacherActionFresh(act, st) {
    if (act === "archive") {
      var arch = !isArchived(st);
      S().archiveStudent(st, arch).then(function () {
        serverEvent("masar_teacher_archive_student", { p_student_id: st.id, p_archived: arch });
        refreshTeacher();
      }, function (e) {
        openPanel(st.name, '<div class="rf-card"><p class="rf-note">ما اتسجلتش الأرشفة على السيرفر: ' + esc(S().friendly(e)) + '</p></div>');
      });
      return;
    }
    if (act === "share") {
      if (needSchedule(st)) return;
      drawCard(reportLines(st), "جدول-" + st.name + ".png");
      return;
    }
    if (act === "report") {
      var s = stats(st), sc = lastSc(st);
      var html = '<div class="rf-card" id="rfReport"><h3>تقرير الطالب: ' + esc(st.name) + "</h3>" +
        (st.circle_name ? '<p class="rf-note">الحلقة: ' + esc(st.circle_name) + "</p>" : "") +
        (st.teacher_name ? '<p class="rf-note">المعلم: ' + esc(st.teacher_name) + "</p>" : "") +
        (sc ? '<p class="rf-note">الجدول: ' + esc(sc.title || "جدول الحفظ والمراجعة") + "</p>" : "") +
        '<p class="rf-note">الإنجاز: <b>' + s.done + " من " + s.total + " (" + s.pct + "٪)</b>" +
        (s.lastEval ? " — آخر تقييم: <b>" + esc(s.lastEval) + "</b>" : "") + "</p>" +
        (s.evals.length ? '<p class="rf-note">التقييمات: ' + s.evals.map(function (e) { return "الدرس " + e.lesson + ": " + esc(e.eval); }).join("، ") + "</p>" : "") +
        (notesOf(sc).length ? '<ul class="rf-notes">' + notesOf(sc).map(function (n) { return "<li>ملاحظة الدرس " + n.lesson + ": " + esc(n.text) + "</li>"; }).join("") + "</ul>" : "") +
        '<p class="rf-note">' + new Date().toLocaleDateString("ar-EG") + "</p></div>" +
        '<div class="rf-row rf-noprint"><button type="button" class="btn btn-primary" id="rfRepImg">حفظ التقرير صورة</button>' +
        '<button type="button" class="btn btn-outline" id="rfRepPrint">طباعة / PDF</button></div><div class="rf-msg" id="rfRepMsg"></div>';
      var p = openPanel("تقرير ولي الأمر", html);
      p.querySelector("#rfRepImg").onclick = function () {
        drawCard(reportLines(st), "تقرير-" + st.name + ".png").then(function () { pmsg(p.querySelector("#rfRepMsg"), "تم تجهيز صورة التقرير ✓"); });
      };
      p.querySelector("#rfRepPrint").onclick = function () { document.body.classList.add("rf-printing"); window.print(); };
      return;
    }
    if (needSchedule(st)) return;
    if (act === "note") {
      var scn = lastSc(st);
      var p2 = openPanel("ملاحظة على درس — " + st.name,
        '<div class="rf-card"><label class="rf-note">رقم الدرس</label>' +
        '<input id="rfLesson" type="number" min="1" value="1">' +
        '<label class="rf-note">ملاحظة الشيخ (تظهر للطالب)</label>' +
        '<textarea id="rfNoteText" rows="3"></textarea>' +
        (notesOf(scn).length ? '<ul class="rf-notes">' + notesOf(scn).map(function (n) { return "<li>الدرس " + n.lesson + ": " + esc(n.text) + "</li>"; }).join("") + "</ul>" : "") +
        '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfNoteSave">حفظ الملاحظة</button></div>' +
        '<div class="rf-msg" id="rfNoteMsg"></div></div>');
      p2.querySelector("#rfNoteSave").onclick = function () {
        var idx = Math.max(0, (+p2.querySelector("#rfLesson").value || 1) - 1);
        var text = p2.querySelector("#rfNoteText").value.trim();
        if (!text) return pmsg(p2.querySelector("#rfNoteMsg"), "اكتب الملاحظة الأول.", true);
        var schedules = clone(st.schedules), target = schedules[schedules.length - 1];
        target.data = target.data || {}; target.data.notes = target.data.notes || {};
        target.data.notes[idx] = text;
        saveStudent(st, schedules, p2.querySelector("#rfNoteMsg"), "تم حفظ الملاحظة وستظهر للطالب").then(function () {
          serverEvent("masar_teacher_set_note", { p_student_id: st.id, p_lesson_index: idx, p_text: text });
        });
      };
      return;
    }
    if (act === "eval") {
      var p3 = openPanel("تقييم سريع — " + st.name,
        '<div class="rf-card"><label class="rf-note">رقم الدرس</label>' +
        '<input id="rfEvalLesson" type="number" min="1" value="1">' +
        '<div class="rf-row">' + ["ممتاز", "جيد جدًا", "جيد", "يُعاد"].map(function (e) {
          return '<button type="button" class="btn btn-outline" data-eval="' + e + '">' + e + "</button>";
        }).join("") + '</div><div class="rf-msg" id="rfEvalMsg"></div></div>');
      p3.querySelectorAll("[data-eval]").forEach(function (b) {
        b.onclick = function () {
          var idx = Math.max(0, (+p3.querySelector("#rfEvalLesson").value || 1) - 1);
          var schedules = clone(st.schedules), target = schedules[schedules.length - 1];
          target.data = target.data || {}; target.data.marks = target.data.marks || { checks: {}, evals: {} };
          target.data.marks.checks = target.data.marks.checks || {}; target.data.marks.evals = target.data.marks.evals || {};
          target.data.marks.evals[idx] = b.dataset.eval;
          target.data.marks.checks[idx] = target.data.marks.checks[idx] || {};
          target.data.marks.checks[idx].new = true;
          saveStudent(st, schedules, p3.querySelector("#rfEvalMsg"), "تم تقييم الدرس " + (idx + 1) + ": " + b.dataset.eval);
        };
      });
    }
  }

  function copyPanel() {
    S().listStudents().then(function (students) {
      var active = students.filter(function (st) { return !isArchived(st); });
      var sources = [];
      ls("masar_projects", []).forEach(function (pr, i) { sources.push({ label: "جدول محفوظ: " + (pr.title || "مشروع"), kind: "project", i: i }); });
      active.forEach(function (st) { (st.schedules || []).forEach(function (sc, j) { sources.push({ label: "جدول " + st.name + ": " + (sc.title || "جدول"), kind: "student", id: st.id, j: j }); }); });
      var p = openPanel("نسخ جدول لعدة طلاب",
         '<div class="rf-card"><p class="rf-note">النسخ هيستبدل جدول كل طالب مختار بالجدول ده على السيرفر، مع الحفاظ على صحّه وتقييمه وملاحظاته، وهيبقى جدول واحد بس عنده.</p><label class="rf-note">الجدول اللي هيتنسخ</label>' +
        '<select id="rfCopySrc">' + (sources.map(function (s, i) { return '<option value="' + i + '">' + esc(s.label) + "</option>"; }).join("") || '<option value="">لا توجد جداول بعد</option>') + "</select>" +
        '<label class="rf-note">الطلاب</label>' +
        (active.map(function (st) { return '<label class="rf-check"><input type="checkbox" class="rfCopyTo" value="' + esc(st.id) + '"> ' + esc(st.name) + "</label>"; }).join("") || '<p class="rf-note">لا يوجد طلاب بعد.</p>') +
        '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfCopyGo">نسخ الجدول للطلاب المختارين</button></div>' +
        '<div class="rf-msg" id="rfCopyMsg"></div></div>');
      p.querySelector("#rfCopyGo").onclick = function () {
        var src = sources[+p.querySelector("#rfCopySrc").value];
        var ids = Array.from(p.querySelectorAll(".rfCopyTo:checked")).map(function (c) { return c.value; });
        var m = p.querySelector("#rfCopyMsg");
        if (!src) return pmsg(m, "لا يوجد جدول للنسخ بعد.", true);
        if (!ids.length) return pmsg(m, "اختار طالبًا واحدًا على الأقل.", true);
        var template;
        if (src.kind === "project") {
          var pr = ls("masar_projects", [])[src.i];
          template = { title: pr.title, kind: pr.kind || "classic", data: clone(pr.data || {}), multitrack: clone(pr.multitrack || null), showMain: true, showAjza: true };
        } else {
          var from = students.filter(function (x) { return x.id === src.id; })[0];
          template = clone(from.schedules[src.j]);
        }
        var chain = Promise.resolve(), done = 0;
        ids.forEach(function (id) {
          chain = chain.then(function () {
            var st = students.filter(function (x) { return x.id === id; })[0];
            var copy = clone(template);
            copy.id = "sc" + Date.now() + Math.floor(Math.random() * 1e6);
            copy.at = new Date().toISOString().slice(0, 10);
            /* لا نمسح صح الطالب المستقبِل: الدمج في setSchedules يحفظه */
            return S().setSchedules(st, (st.schedules || []).concat([copy])).then(function () {
              done++;
              serverEvent("masar_teacher_notify_student", { p_student_id: st.id, p_kind: "schedule", p_text: "وصلك جدول جديد من معلمك" });
            });
          });
        });
        pmsg(m, "جاري النسخ…");
        chain.then(function () { pmsg(m, "تم نسخ الجدول على السيرفر إلى " + done + " طالب ✓"); refreshTeacher(); },
          function (e) { pmsg(m, "ما اتسجلش على السيرفر: " + S().friendly(e), true); });
      };
    });
  }

  function sheetPanel() {
    S().listStudents().then(function (students) {
      var active = students.filter(function (st) { return !isArchived(st); });
      var groups = {};
      active.forEach(function (st) { var g = st.circle_name || "حلقاتي"; (groups[g] = groups[g] || []).push(st); });
      var html = '<div class="rf-card"><h3>كشف الحلقة</h3><p class="rf-note">' + new Date().toLocaleDateString("ar-EG") + "</p>";
      Object.keys(groups).forEach(function (g) {
        html += "<h3>" + esc(g) + '</h3><table class="rf-table"><tr><th>الطالب</th><th>رقم الهوية</th><th>الإنجاز</th><th>آخر تقييم</th><th>آخر ملاحظة</th></tr>' +
          groups[g].map(function (st) {
            var s = stats(st), ns = notesOf(lastSc(st));
            return "<tr><td>" + esc(st.name) + '</td><td dir="ltr">' + esc(st.national_id) + "</td><td>" +
              (s.total ? s.pct + "٪ (" + s.done + "/" + s.total + ")" : "—") + "</td><td>" + esc(s.lastEval || "—") +
              "</td><td>" + esc(ns.length ? ns[ns.length - 1].text : "—") + "</td></tr>";
          }).join("") + "</table>";
      });
      if (!active.length) html += '<p class="rf-note">لا يوجد طلاب بعد.</p>';
      html += '</div><div class="rf-row rf-noprint"><button type="button" class="btn btn-primary" id="rfSheetPrint">طباعة / PDF</button></div>';
      var p = openPanel("كشف حلقة للطباعة", html);
      p.querySelector("#rfSheetPrint").onclick = function () { document.body.classList.add("rf-printing"); window.print(); };
    });
  }

  function importPanel() {
    var p = openPanel("استيراد طلاب من ملف",
      '<div class="rf-card"><p class="rf-note">ملف نصي أو CSV أو JSON. كل سطر: الاسم، رقم الهوية، الرمز السري من ٦ أرقام (مفصولين بفاصلة أو تاب). أو الصق الأسطر هنا.</p>' +
      '<input type="file" id="rfImpFile" accept=".txt,.csv,.json,text/plain,application/json">' +
      '<textarea id="rfImpText" rows="6"></textarea>' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfImpGo">استيراد الطلاب</button></div>' +
      '<div class="rf-msg" id="rfImpMsg"></div></div>');
    p.querySelector("#rfImpFile").onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      f.text().then(function (t) { p.querySelector("#rfImpText").value = t; });
    };
    p.querySelector("#rfImpGo").onclick = function () {
      var m = p.querySelector("#rfImpMsg"), rows = [];
      var text = p.querySelector("#rfImpText").value.trim();
      try {
        var j = JSON.parse(text);
        var arr = Array.isArray(j) ? j : j.students;
        if (Array.isArray(arr)) rows = arr.map(function (r) { return { name: r.name, nid: String(r.national_id || r.nid || ""), secret: String(r.secret || "") }; });
      } catch (e) {}
      if (!rows.length) {
        rows = text.split(/\r?\n/).map(function (ln) {
          var parts = ln.split(/[,\t;]/).map(function (x) { return x.trim(); });
          return { name: parts[0], nid: parts[1] || "", secret: parts[2] || "" };
        }).filter(function (r) { return r.name; });
      }
      var done = 0, skipped = 0, chain = Promise.resolve();
      rows.forEach(function (r) {
        chain = chain.then(function () {
          if (!r.name || !r.nid || !/^[0-9]{6}$/.test(r.secret)) { skipped++; return; }
          return S().addStudent(r.name, r.nid, r.secret).then(function () { done++; }, function () { skipped++; });
        });
      });
      pmsg(m, "جاري الاستيراد…");
      chain.then(function () {
        pmsg(m, "تم استيراد " + done + " طالب" + (skipped ? "، واتخطى " + skipped + " (بيانات ناقصة أو رقم هوية مكرر)" : "") + " ✓", !done);
        refreshTeacher();
      });
    };
  }

  /* حلقات المعلم: يعمل حلقته بنفسه ويضيف طلابه، والدخول والتسجيل
     برقم هوية المعلم فقط، في خطوة واحدة ودون أي شرط مسبق. */
  var rfNotice = "";
  function circlesPanel() {
    var IL = window.MasarIdLink;
    if (!IL) { openPanel("حلقاتي", '<div class="rf-card"><p class="rf-note">ربط الحلقات غير متاح في هذه النسخة.</p></div>'); return; }
    var p = openPanel("حلقاتي", '<div class="rf-card"><p class="rf-note">جاري تحميل حلقاتك…</p></div>');
    IL.detect().then(function (mode) {
      /* جلسة حساب المعلم الحالية إن كانت موجودة وصالحة تُستخدم
         كما هي من غير دخول ثانٍ، ومن غير أي بيانات دخول زائدة. */
      var s = S() && S().session();
      var ilSess = IL.getSession("teacher");
      if (mode === "server" && s && s.access_token &&
          (!ilSess || !ilSess.access_token || ilSess.user_id !== (s.user && s.user.id))) {
        try {
          sessionStorage.setItem("masar_il_session_teacher", JSON.stringify({
            access_token: s.access_token, user_id: s.user && s.user.id,
            national_id: s.national_id || (ilSess && ilSess.national_id) || null
          }));
        } catch (e) {}
      }
      if (!IL.getSession("teacher")) return circlesLogin(p, mode);
      return IL.myProfile("teacher").then(function (prof) {
        if (!prof) return circlesClaim(p);
        if (prof.role !== "teacher") {
          var isSup = prof.role === "supervisor";
          p.querySelector(".rf-card").innerHTML =
            (isSup
              ? '<h3>قسم المشرف غير متاح حاليًا</h3>' +
                '<p class="rf-note">الحساب ده حساب مشرف قديم، وقسم المشرف غير متاح حاليًا في التطبيق. رقم الهوية فريد فما ينفعش تعمل حساب معلم تاني بنفس الرقم؛ اعمل حساب معلم جديدًا برقم هوية غير مستخدم لو عايز تشتغل كمعلم وتعمل حلقتك بنفسك.</p>'
              : '<h3>ده حساب ' + (ROLE_AR_INDEF[prof.role] || "تاني") + '، ادخل من تبويب ' + (ROLE_AR[prof.role] || "دورك") + '</h3>' +
                '<p class="rf-note">الحساب ده موجود عند ' + (ROLE_AR_PL[prof.role] || "دور تاني") +
                '، ورقم الهوية فريد فما ينفعش تعمل حساب معلم تاني بنفس الرقم. يا إما تنشئ حساب معلم جديد برقم هوية غير مستخدم وتعمل حلقتك بنفسك، يا إما تدخل بدورك الصحيح بتبديل التبويب في صفحة الدخول.</p>' +
                '<div class="rf-row"><a class="btn btn-outline" style="text-align:center;text-decoration:none" href="' +
                roleEntryUrl(prof.role) + '">الدخول بدوري الصحيح من نفس التطبيق</a></div>') +
            '<div class="rf-row"><button type="button" class="btn btn-outline" id="rfIlOut">رجوع لصفحة الدخول</button></div>';
          p.querySelector("#rfIlOut").onclick = function () {
            gateLogout();
          };
          return;
        }
        return IL.teacherOverview().then(function (ov) { circlesView(p, ov, mode); });
      }).catch(function (e) {
        /* جلسة غير صالحة: ارجع لشاشة الدخول برقم الهوية */
        IL.signOut("teacher").then(function () { circlesLogin(p, mode, IL.errAr(e)); });
      });
    });
  }
  function circlesLogin(p, mode, err) {
    var IL = window.MasarIdLink;
    p.querySelector(".rf-card").innerHTML =
      "<h3>دخول المعلم برقم الهوية</h3>" +
      (err ? '<p class="rf-msg rf-err">' + esc(err) + "</p>" : "") +
      '<p class="rf-note">عندك حساب؟ سجل الدخول برقم هويتك وكلمة المرور. أول مرة: إنشاء حساب باسمك ورقم هويتك وكلمة سر جديدة، وبعدها اعمل حلقتك بنفسك وضيف طلابك.</p>' +
      '<label class="rf-note">رقم هوية المعلم</label><input id="rfIlNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left">' +
      '<label class="rf-note">اسم المعلم (عند التسجيل أول مرة)</label><input id="rfIlName" autocomplete="off">' +
      '<label class="rf-note">كلمة السر</label><input id="rfIlPass" type="password" autocomplete="current-password">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfIlIn">دخول</button>' +
      '<button type="button" class="btn btn-outline" id="rfIlUp">إنشاء حساب</button></div>' +
      '<div class="rf-row"><button type="button" class="btn btn-outline" id="rfIlMushaf">المصحف بس — قراءة فقط دون دخول</button></div>' +
      '<div class="rf-msg" id="rfIlMsg"></div>';
    function go(up) {
      var nid = p.querySelector("#rfIlNid").value,
          name = p.querySelector("#rfIlName").value,
          act = "",
          pass = p.querySelector("#rfIlPass").value;
      var m = p.querySelector("#rfIlMsg");
      pmsg(m, "لحظة…");
      (up ? IL.registerWithId("teacher", nid, name, pass, act)
          : IL.loginWithId("teacher", nid, pass, name, act))
        .then(function (res) {
          if (res && res.migrated)
            rfNotice = "تم نقل حسابك القديم وبياناتك لرقم هويتك ✓ ادخل بعد كده برقم هويتك وكلمة السر.";
          circlesPanel();
        })
        .catch(function (e) { pmsg(m, IL.errAr(e), true); });
    }
    p.querySelector("#rfIlIn").onclick = function () { go(false); };
    p.querySelector("#rfIlUp").onclick = function () { go(true); };
    p.querySelector("#rfIlMushaf").onclick = function () {
      mushafOnly(function () { circlesPanel(); });
    };
  }
  function circlesClaim(p) {
    /* استكمال فقط: جلسة موجودة ولسه ما اتربطتش برقم هوية */
    var IL = window.MasarIdLink;
    var sess = IL.getSession("teacher") || {};
    p.querySelector(".rf-card").innerHTML =
      "<h3>استكمال بيانات حسابك</h3>" +
      '<p class="rf-note">اكتب اسمك ورقم هويتك عشان تكمل حسابك، وبعدها اعمل حلقتك بنفسك وضيف طلابك.</p>' +
      '<label class="rf-note">اسم المعلم</label><input id="rfIlName" autocomplete="off">' +
      '<label class="rf-note">رقم هوية المعلم</label><input id="rfIlNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left" value="' + esc(sess.national_id || "") + '">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfIlClaim">حفظ والدخول</button>' +
      '<button type="button" class="btn btn-outline" id="rfIlOut">تسجيل الخروج</button></div>' +
      '<div id="rfMigBox" style="display:none">' +
      '<p class="rf-note">رقم الهوية ده كان مربوط بحساب قديم. اكتب كلمة سر حسابك القديم عشان ننقل حسابك وبياناتك لرقم هويتك.</p>' +
      '<label class="rf-note">كلمة سر الحساب القديم</label><input id="rfOldPass" type="password" autocomplete="current-password">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfMigGo">نقل حسابي القديم</button></div></div>' +
      '<div class="rf-msg" id="rfIlMsg"></div>';
    p.querySelector("#rfIlClaim").onclick = function () {
      IL.claimProfile("teacher", p.querySelector("#rfIlNid").value,
          p.querySelector("#rfIlName").value, "")
        .then(function () { circlesPanel(); })
        .catch(function (e) {
          pmsg(p.querySelector("#rfIlMsg"), IL.errAr(e), true);
          if (e && (e.code === "national_id_taken" || e.code === "profile_already_claimed"))
            p.querySelector("#rfMigBox").style.display = "";
        });
    };
    p.querySelector("#rfMigGo").onclick = function () {
      IL.migrateIdAccount(p.querySelector("#rfIlNid").value, p.querySelector("#rfOldPass").value)
        .then(function (mig) {
          if (!mig || !mig.migrated)
            return pmsg(p.querySelector("#rfIlMsg"), "ما لقيناش حساب قديم يتنقل برقم الهوية ده. تأكد من رقم الهوية وكلمة السر القديمة.", true);
          rfNotice = "تم نقل حسابك القديم وبياناتك لرقم هويتك ✓";
          circlesPanel();
        })
        .catch(function (e) { pmsg(p.querySelector("#rfIlMsg"), IL.errAr(e), true); });
    };
    p.querySelector("#rfIlOut").onclick = function () {
      gateLogout();
    };
  }
  function circlesView(p, ov, mode) {
    var circles = ov.circles || [];
    /* المعلم يعمل حلقته بنفسه (أكثر من حلقة)، وكل حلقة تعرض
       طلابها ونموذج إضافة طالب لها. لا مشرف ولا مجمع في العرض. */
    var html = (rfNotice ? '<div class="rf-card"><p class="rf-msg">' + esc(rfNotice) + "</p></div>" : "") +
      '<p class="rf-note">أهلًا، <b>' + esc(ov.profile.name || "المعلم") + "</b> · رقم الهوية: " +
      '<span dir="ltr">' + esc(ov.profile.national_id) + "</span>" +
      (mode === "trial" ? " — وضع تجريبي محلي" : "") + "</p>" +
      '<div class="rf-card"><h3>إنشاء حلقة جديدة</h3>' +
      '<p class="rf-note">اعمل حلقتك بنفسك، وتقدر تعمل أكثر من حلقة وتضيف طلاب كل حلقة عليها.</p>' +
      '<label class="rf-note">اسم الحلقة</label><input id="rfNewCircleName" autocomplete="off">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfCreateCircle">إنشاء حلقة جديدة</button></div>' +
      '<div class="rf-msg" id="rfCreateCircleMsg"></div></div>';
    if (!circles.length) html += '<div class="rf-card"><p class="rf-note">لسه ما عملتش حلقات. اعمل أول حلقة بنفسك من فوق، وبعدها ضيف طلابك عليها برقم هوية كل طالب.</p></div>';
    circles.forEach(function (c) {
      html += '<div class="rf-card rf-circle-hero" data-circle="' + esc(c.id) + '">' +
        '<p class="rf-hero-label">حلقتك</p><h3 class="rf-hero-name">' + esc(c.name) + "</h3>" +
        '<p class="rf-note">' + c.students.length + " طالب في الحلقة</p>" +
        (c.students.length ? '<ul class="rf-notes">' + c.students.map(function (st) { return "<li>" + esc(st.name) + ' — <span dir="ltr">' + esc(st.national_id) + "</span></li>"; }).join("") + "</ul>" : '<p class="rf-note">لا يوجد طلاب في الحلقة بعد. ضيف أول طالب من تحت برقم هويته.</p>') +
        '<h3>إضافة طالب برقم هويته داخل الحلقة</h3>' +
        '<label class="rf-note">اسم الطالب</label><input class="rfCircleStuName" autocomplete="off">' +
        '<label class="rf-note">رقم هوية الطالب</label><input class="rfCircleStuNid" inputmode="numeric" autocomplete="off">' +
        '<label class="rf-note">رمز سري ٦ أرقام</label><input class="rfCircleStuSecret" inputmode="numeric" maxlength="6" autocomplete="off">' +
        '<div class="rf-row"><button type="button" class="btn btn-primary rfCircleAdd" data-circle-id="' + esc(c.id) + '">إضافة الطالب للحلقة</button></div>' +
        '<div class="rf-msg rfCircleMsg"></div>' +
        "</div>";
    });
    html += '<div class="rf-row"><button type="button" class="btn btn-outline" id="rfIlLogout">تسجيل الخروج</button></div>';
    p.querySelector(".rf-wrap").innerHTML = '<div class="rf-head"><h2>حلقاتي</h2><button type="button" class="btn btn-outline" id="rfClose2">رجوع</button></div>' + html;
    rfNotice = "";
    p.querySelector("#rfClose2").onclick = closePanel;
    var lo = p.querySelector("#rfIlLogout");
    if (lo) lo.onclick = function () {
      if (window.__masarConfirmLogout) window.__masarConfirmLogout(gateLogout);
      else gateLogout();
    };
    var createBtn = p.querySelector("#rfCreateCircle");
    if (createBtn) createBtn.onclick = function () {
      var name = p.querySelector("#rfNewCircleName").value.trim();
      var m = p.querySelector("#rfCreateCircleMsg");
      if (!name) { pmsg(m, "اكتب اسم الحلقة الأول.", true); return; }
      createBtn.disabled = true;
      pmsg(m, "لحظة…");
      window.MasarIdLink.teacherCreateCircle(name)
        .then(function () { rfNotice = "تم إنشاء الحلقة ✓ ضيف طلابك عليها من تحت."; circlesPanel(); })
        .catch(function (e) { createBtn.disabled = false; pmsg(m, window.MasarIdLink.errAr(e), true); });
    };
    p.querySelectorAll(".rfCircleAdd").forEach(function (add) {
      add.onclick = function () {
        var card = add.closest("[data-circle]");
        var m = card.querySelector(".rfCircleMsg");
        add.disabled = true;
        window.MasarIdLink.addStudentToCircle(
          add.dataset.circleId, card.querySelector(".rfCircleStuName").value,
          card.querySelector(".rfCircleStuNid").value, card.querySelector(".rfCircleStuSecret").value)
          .then(function () { rfNotice = "تمت إضافة الطالب للحلقة ✓"; circlesPanel(); refreshTeacher(); })
          .catch(function (e) { add.disabled = false; pmsg(m, window.MasarIdLink.errAr(e), true); });
      };
    });
  }

  /* ================= المشرف =================
     كل مزايا العادي شغالة في الصفحة نفسها، وده قسم الدور الزيادة
     بس: مجمعات ← حلقات ← معلم ← طلاب، تقارير قراءة فقط، وإضافة
     طالب للحلقة مباشرة. لا قسم معلم ولا طالب هنا. */
  var supProfile = null, supData = null, supMode = null;
  var supView = "home", supComplex = null, supCircle = null;
  var supEditId = null, supReportScope = "all", supNotice = null;
  var supPanelEl = null;

  function supIL() { return window.MasarIdLink; }
  function supAgg(students) {
    var IL = supIL();
    var pcts = students.map(function (s) { return IL.progressOf(s.schedules); });
    var withTotal = pcts.filter(function (p) { return p.total > 0; });
    var avg = withTotal.length ? Math.round(withTotal.reduce(function (a, p) { return a + p.pct; }, 0) / withTotal.length) : 0;
    return { n: students.length, avg: avg,
      ok: pcts.filter(function (p) { return p.total && p.pct >= 70; }).length,
      late: pcts.filter(function (p) { return p.total && p.pct < 40; }).length };
  }
  function supComplexStudents(x) {
    var out = []; x.circles.forEach(function (c) { out = out.concat(c.students); }); return out;
  }
  function supPills(a) {
    return '<div class="sup-bar"><i style="width:' + a.avg + '%"></i></div>' +
      '<div class="sup-pills"><span class="sup-pill mid">التقدم ' + a.avg + '٪</span>' +
      '<span class="sup-pill ok">متقدم ' + a.ok + '</span>' +
      '<span class="sup-pill late">متأخر ' + a.late + '</span></div>';
  }
  function supGetComplex() {
    return supData ? supData.complexes.filter(function (x) { return x.id === supComplex; })[0] : null;
  }
  function supGetCircle() {
    var x = supGetComplex(); if (!x) return null;
    return x.circles.filter(function (c) { return c.id === supCircle; })[0];
  }
  function supTeacherLabel(c) {
    var name = c.teacher_name ? esc(c.teacher_name) : "معلم الحلقة";
    return name + ' · رقم الهوية: <span dir="ltr">' + esc(c.teacher_national_id) + "</span>" +
      (c.teacher_claimed ? "" : " · لسه ما عملش حسابه");
  }
  function supStudentPill(st) {
    if (st.archived_at) return '<span class="sup-pill mid">مؤرشف</span>';
    var p = supIL().progressOf(st.schedules);
    if (!p.total) return '<span class="sup-pill mid">لسه مفيش جدول</span>';
    return '<span class="sup-pill ' + (p.pct >= 70 ? "ok" : (p.pct < 40 ? "late" : "mid")) + '">' +
      (p.pct >= 70 ? "متقدم" : (p.pct >= 40 ? "متوسط" : "متأخر")) + " " + p.pct + "٪ (" + p.done + "/" + p.total + ")</span>" +
      (p.lastEval ? '<span class="sup-pill mid">التقييم: ' + esc(p.lastEval) + "</span>" : "");
  }
  function supTrialBar() {
    if (supMode !== "trial") return "";
    return '<div class="rf-card"><p class="rf-note"><b>وضع تجريبي محلي:</b> الربط شغال على هذا الجهاز فقط بنفس القواعد، والربط على الخادم يشتغل بعد تشغيل ملف SQL مرة واحدة في Supabase.</p></div>';
  }
  function supTabs() {
    if (!supProfile || supProfile.role !== "supervisor") return "";
    var tabs = [["home", "الرئيسية"], ["complexes", "المجمعات"], ["reports", "التقارير"], ["more", "حسابي"]];
    var cur = supView;
    if (["complex", "circle", "editComplex", "editCircle", "addStudent"].indexOf(cur) >= 0) cur = "complexes";
    return '<div class="sup-tabs rf-noprint">' + tabs.map(function (t) {
      return '<button type="button" data-sup="tab" data-tab="' + t[0] + '"' +
        (cur === t[0] ? ' class="on"' : "") + ">" + t[1] + "</button>";
    }).join("") + "</div>";
  }
  function supRender(html) {
    if (!supPanelEl) return;
    var notice = supNotice;
    supNotice = null;
    supPanelEl.querySelector(".rf-wrap").innerHTML =
      '<div class="rf-head"><h2>مجمعاتي</h2>' +
      '<button type="button" class="btn btn-outline rf-noprint" data-sup="close">رجوع</button></div>' +
      supTabs() + supTrialBar() +
      (notice ? '<div class="rf-card"><p class="rf-msg' + (notice.ok ? "" : " rf-err") + '">' + esc(notice.text) + "</p></div>" : "") +
      '<div id="supMsg"></div>' + html;
    window.scrollTo(0, 0);
    bindPrefs(supPanelEl);
  }
  function supMsg(text, err) {
    var m = supPanelEl && supPanelEl.querySelector("#supMsg");
    if (m) m.innerHTML = '<div class="rf-card"><p class="rf-msg' + (err ? " rf-err" : "") + '">' + esc(text) + "</p></div>";
  }
  function supBusy(btn, on) {
    if (!btn) return;
    btn.disabled = !!on;
    if (on) { btn.dataset.old = btn.textContent; btn.textContent = "لحظة…"; }
    else if (btn.dataset.old) btn.textContent = btn.dataset.old;
  }
  function supVal(id) {
    var el = supPanelEl && supPanelEl.querySelector("#" + id);
    return el ? el.value : "";
  }

  function supervisorPanel() {
    if (!supIL()) { openPanel("مجمعاتي", '<div class="rf-card"><p class="rf-note">ربط المجمعات غير متاح في هذه النسخة.</p></div>'); return; }
    supPanelEl = openPanel("مجمعاتي", '<div class="rf-card"><p class="rf-note">جاري تحميل مجمعاتك…</p></div>');
    supPanelEl.addEventListener("click", supClick);
    supPanelEl.addEventListener("change", supChange);
    supBoot();
  }
  function supBoot() {
    var IL = supIL();
    IL.detect().then(function (mode) {
      supMode = mode;
      /* جلسة حساب المشرف الحالية (دخول الإعدادات برقم الهوية) تُستخدم
         كما هي من غير دخول ثانٍ، ومن غير أي بيانات دخول زائدة. */
      var s = S() && S().session();
      var ilSess = IL.getSession("supervisor");
      if (mode === "server" && s && s.access_token &&
          (!ilSess || !ilSess.access_token || ilSess.user_id !== (s.user && s.user.id))) {
        try {
          sessionStorage.setItem("masar_il_session_supervisor", JSON.stringify({
            access_token: s.access_token, refresh_token: s.refresh_token || null,
            user_id: s.user && s.user.id,
            national_id: s.national_id || (ilSess && ilSess.national_id) || null
          }));
        } catch (e) {}
      }
      if (!IL.getSession("supervisor")) { supProfile = null; supData = null; return supAuthView(); }
      return IL.myProfile("supervisor").then(function (p) {
        supProfile = p;
        if (!p) return supClaimView();
        if (p.role !== "supervisor") return supWrongRoleView();
        return supRefresh();
      }).catch(function (e) {
        IL.signOut("supervisor").then(function () { supProfile = null; supData = null; supAuthView(IL.errAr(e)); });
      });
    });
  }
  function supRefresh() {
    return supIL().supervisorOverview().then(function (d) {
      supData = d; supProfile = d.profile;
      supDraw();
    }).catch(function (e) {
      supData = null;
      supRender('<div class="rf-card"><p class="rf-note">تعذر تحميل مجمعاتك.</p></div>');
      supMsg(supIL().errAr(e), true);
    });
  }
  function supDraw() {
    if (!supData) { supRender('<div class="rf-card"><p class="rf-note">جارٍ التحميل…</p></div>'); return; }
    if (supView === "complex" && !supGetComplex()) supView = "complexes";
    if ((supView === "circle" || supView === "addStudent") && !supGetCircle()) supView = "complex";
    ({ home: supHomeView, complexes: supComplexesView, complex: supComplexView,
       circle: supCircleView, reports: supReportsView, more: supMoreView,
       editComplex: supEditComplexView, editCircle: supEditCircleView,
       addStudent: supAddStudentView }[supView] || supHomeView)();
  }

  /* ---------- الدخول وربط رقم الهوية ---------- */
  function supAuthView(err) {
    supView = "auth";
    supRender(
      '<div class="rf-card"><h3>دخول المشرف</h3>' +
      (err ? '<p class="rf-msg rf-err">' + esc(err) + "</p>" : "") +
      '<p class="rf-note">الدخول برقم هويتك وكلمة السر فقط.</p>' +
      '<label class="rf-note">رقم هوية المشرف</label><input id="supNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left">' +
      '<label class="rf-note">اسم المشرف (عند إنشاء حساب جديد)</label><input id="supName" autocomplete="off">' +
      '<label class="rf-note">كلمة السر</label><input id="supPass" type="password" autocomplete="current-password">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="login">دخول</button>' +
      '<button type="button" class="btn btn-outline" data-sup="register">إنشاء حساب مشرف جديد</button></div>' +
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="mushafOnly">المصحف بس — قراءة فقط دون دخول</button></div></div>' +
      '<div class="rf-card"><h3>التعليمات</h3><p class="rf-note">' +
      "سجّل برقم هويتك واسمك وكلمة سر، وبعدين أنشئ مجمعاتك وحلقاتها، واكتب اسم معلم كل حلقة ورقم هويته. " +
      "المعلم يسجل برقم هويته فيلاقي حلقته وطلابها، وتقدر تضيف طالبًا لحلقته بنفسك من الحلقة، " +
      "والطالب يدخل برقم هويته فيرى جدوله. المشرف يتابع ويرى التقارير، ولا يعدّل جداول الطلاب ولا علاماتهم ولا تقييمهم." +
      "</p></div>");
  }
  function supClaimView() {
    supView = "claim";
    var sess = supIL().getSession("supervisor") || {};
    supRender(
      '<div class="rf-card"><h3>استكمال بيانات حسابك</h3>' +
      '<p class="rf-note">اكتب اسمك ورقم هويتك عشان نكمل ربط حسابك. رقم هويتك هو مفتاحك في المنظومة، وبيتربط مرة واحدة وما بيتغيّرش.</p>' +
      '<label class="rf-note">اسم المشرف</label><input id="supName" autocomplete="off">' +
      '<label class="rf-note">رقم هوية المشرف</label><input id="supNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left" value="' + esc(sess.national_id || "") + '">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="claim">حفظ والدخول</button>' +
      '<button type="button" class="btn btn-outline" data-sup="logout">تسجيل الخروج</button></div>' +
      '<div id="supMigBox" style="display:none">' +
      '<p class="rf-note">رقم الهوية ده كان مربوط بحساب قديم. اكتب كلمة سر حسابك القديم عشان ننقل حسابك وبياناتك لرقم هويتك.</p>' +
      '<label class="rf-note">كلمة سر الحساب القديم</label><input id="supOldPass" type="password" autocomplete="current-password">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="migrate">نقل حسابي القديم</button></div></div></div>');
  }
  function supWrongRoleView() {
    supView = "wrong";
    supRender(
      '<div class="rf-card"><h3>ده حساب ' + (ROLE_AR_INDEF[supProfile && supProfile.role] || "تاني") +
      '، ادخل من تبويب ' + (ROLE_AR[supProfile && supProfile.role] || "دورك") + '</h3>' +
      '<p class="rf-note">الحساب ده موجود عند ' + (ROLE_AR_PL[supProfile && supProfile.role] || "دور تاني") +
      '، ورقم الهوية فريد فما ينفعش تعمل حساب مشرف تاني بنفس الرقم. يا إما تنشئ حساب مشرف جديد برقم هوية غير مستخدم، يا إما تدخل بدورك الصحيح بتبديل التبويب في صفحة الدخول.</p>' +
      '<div class="rf-row"><a class="btn btn-outline" style="text-align:center;text-decoration:none" href="' +
      roleEntryUrl(supProfile && supProfile.role) + '">الدخول بدوري الصحيح من نفس التطبيق</a></div>' +
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="logout">رجوع لصفحة الدخول</button></div></div>');
  }

  /* ---------- الشاشات ---------- */
  function supStatsRow() {
    var circles = 0, students = 0, late = 0;
    supData.complexes.forEach(function (x) {
      circles += x.circles.length;
      var a = supAgg(supComplexStudents(x)); students += a.n; late += a.late;
    });
    return '<div class="sup-stats">' +
      '<div class="sup-stat"><b>' + supData.complexes.length + "</b><span>مجمع</span></div>" +
      '<div class="sup-stat"><b>' + circles + "</b><span>حلقة</span></div>" +
      '<div class="sup-stat"><b>' + students + "</b><span>طالب</span></div>" +
      '<div class="sup-stat"><b>' + late + "</b><span>متأخر</span></div></div>";
  }
  function supComplexCard(x) {
    var a = supAgg(supComplexStudents(x));
    return '<div class="rf-card sup-click" data-sup="openComplex" data-id="' + esc(x.id) + '">' +
      "<h3>" + esc(x.name) + "</h3>" +
      '<p class="rf-note">' + x.circles.length + " حلقة · " + x.circles.length + " معلم · " + a.n + " طالب</p>" +
      supPills(a) + "</div>";
  }
  function supHomeView() {
    supRender(
      '<p class="rf-note">أهلًا، ' + esc(supProfile.name) + "</p>" + supStatsRow() +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="newComplex">+ إضافة مجمع</button></div>' +
      '<h3 class="sup-h">مجمعاتي</h3>' +
      (supData.complexes.length ? supData.complexes.map(supComplexCard).join("")
        : '<div class="rf-card"><p class="rf-note">لسه ما أضفتش مجمعات.<br>ابدأ بإضافة أول مجمع، وبعده حلقاته برقم هوية معلم كل حلقة.</p></div>'));
  }
  function supComplexesView() {
    supRender(
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="newComplex">+ إضافة مجمع</button></div>' +
      (supData.complexes.length ? supData.complexes.map(supComplexCard).join("")
        : '<div class="rf-card"><p class="rf-note">لا توجد مجمعات بعد.</p></div>'));
  }
  function supEditComplexView() {
    var x = supEditId ? supData.complexes.filter(function (v) { return v.id === supEditId; })[0] : null;
    supRender(
      '<div class="rf-card"><h3>' + (x ? "تعديل مجمع" : "إضافة مجمع") + "</h3>" +
      '<label class="rf-note">اسم المجمع</label><input id="supComplexName" value="' + (x ? esc(x.name) : "") + '" autocomplete="off">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="saveComplex">حفظ</button>' +
      '<button type="button" class="btn btn-outline" data-sup="back">رجوع</button></div>' +
      (x ? '<div class="rf-row"><button type="button" class="btn btn-outline sup-danger" data-sup="deleteComplex" data-id="' + esc(x.id) + '">حذف المجمع</button></div>' : "") +
      "</div>");
  }
  function supCircleCard(c) {
    var a = supAgg(c.students);
    return '<div class="rf-card sup-click" data-sup="openCircle" data-id="' + esc(c.id) + '">' +
      "<h3>" + esc(c.name) + "</h3>" +
      '<p class="rf-note">المعلم: ' + supTeacherLabel(c) + " · " + a.n + " طالب</p>" +
      supPills(a) + "</div>";
  }
  function supComplexView() {
    var x = supGetComplex(); if (!x) { supView = "complexes"; return supDraw(); }
    var a = supAgg(supComplexStudents(x));
    supRender(
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="tab" data-tab="complexes">→ المجمعات</button></div>' +
      '<p class="rf-note">المشرف ← <b>' + esc(x.name) + "</b></p>" +
      '<div class="rf-card"><h3>' + esc(x.name) + "</h3>" +
      '<p class="rf-note">' + x.circles.length + " حلقة · " + a.n + " طالب · التقدم " + a.avg + "٪</p>" +
      supPills(a) + "</div>" +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="newCircle">+ إضافة حلقة</button></div>' +
      '<h3 class="sup-h">حلقات المجمع</h3>' +
      (x.circles.length ? x.circles.map(supCircleCard).join("")
        : '<div class="rf-card"><p class="rf-note">لا توجد حلقات في هذا المجمع بعد.<br>أضف حلقة واكتب رقم هوية معلمها.</p></div>') +
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="reportComplex">تقرير المجمع</button>' +
      '<button type="button" class="btn btn-outline" data-sup="editComplex" data-id="' + esc(x.id) + '">تعديل المجمع</button></div>');
  }
  function supEditCircleView() {
    var x = supGetComplex(); if (!x) { supView = "complexes"; return supDraw(); }
    var c = supEditId ? x.circles.filter(function (v) { return v.id === supEditId; })[0] : null;
    supRender(
      '<p class="rf-note">المشرف ← <b>' + esc(x.name) + "</b> ← حلقة</p>" +
      '<div class="rf-card"><h3>' + (c ? "تعديل حلقة" : "إضافة حلقة") + "</h3>" +
      '<label class="rf-note">اسم الحلقة</label><input id="supCircleName" value="' + (c ? esc(c.name) : "") + '" autocomplete="off">' +
      '<label class="rf-note">رقم هوية معلم الحلقة</label><input id="supCircleTeacherNid" inputmode="numeric" value="' + (c ? esc(c.teacher_national_id) : "") + '" autocomplete="off">' +
      '<p class="rf-note">الربط برقم الهوية: المعلم يسجل بنفس الرقم فيلاقي الحلقة وطلابها، حتى لو لسه ما عملش حسابه.</p>' +
      '<label class="rf-note">اسم المعلم (اختياري، للعرض لحد ما يعمل حسابه)</label><input id="supCircleTeacherName" value="' + (c ? esc(c.teacher_name) : "") + '" autocomplete="off">' +
      (c ? "" : '<label class="rf-note">كود تفعيل للمعلم (اختياري)</label><input id="supCircleActivation" autocomplete="off">' +
        '<p class="rf-note">سلّم الكود للمعلم، وهيسجّل بيه أول مرة مع رقم هويته.</p>') +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="saveCircle">حفظ</button>' +
      '<button type="button" class="btn btn-outline" data-sup="back">رجوع</button></div>' +
      (c ? '<div class="rf-row"><button type="button" class="btn btn-outline sup-danger" data-sup="deleteCircle" data-id="' + esc(c.id) + '">حذف الحلقة</button></div>' : "") +
      "</div>");
  }
  function supCircleView() {
    var x = supGetComplex(), c = supGetCircle();
    if (!x || !c) { supView = "complex"; return supDraw(); }
    var a = supAgg(c.students);
    supRender(
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="backComplex">→ ' + esc(x.name) + "</button></div>" +
      '<p class="rf-note">المشرف ← ' + esc(x.name) + " ← <b>" + esc(c.name) + "</b></p>" +
      '<div class="rf-card"><h3>' + esc(c.name) + "</h3>" +
      '<p class="rf-note">المعلم: ' + supTeacherLabel(c) + " · " + a.n + " طالب · التقدم " + a.avg + "٪</p>" +
      supPills(a) + "</div>" +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="newStudent">+ إضافة طالب</button></div>' +
      '<h3 class="sup-h">طلاب الحلقة</h3>' +
      '<div class="rf-card">' + (c.students.length ? c.students.map(function (s) {
        return '<div class="sup-srow"><span class="sup-nm">' + esc(s.name) +
          (s.added_by_supervisor ? ' <span class="sup-pill mid">أضفته أنت</span>' : "") +
          '<span class="rf-note" style="display:block">رقم الهوية: <span dir="ltr">' + esc(s.national_id) + "</span></span></span>" +
          '<span class="sup-pills" style="margin-top:0">' + supStudentPill(s) + "</span>" +
          (s.added_by_supervisor
            ? '<button type="button" class="btn btn-outline sup-small" data-sup="archiveStudent" data-id="' + esc(s.id) + '" data-archived="' + (s.archived_at ? "0" : "1") + '">' +
              (s.archived_at ? "إلغاء الأرشفة" : "أرشفة") + "</button>"
            : "") +
          "</div>";
      }).join("")
        : '<p class="rf-note">لا يوجد طلاب في هذه الحلقة بعد.<br>أضف طالبًا بنفسك من «إضافة طالب»، أو المعلم يضيف طلابه برقم هوية كل طالب من حسابه.</p>') +
      "</div>" +
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="reportCircle">تقرير الحلقة</button>' +
      '<button type="button" class="btn btn-outline" data-sup="editCircle" data-id="' + esc(c.id) + '">تعديل الحلقة</button></div>' +
      '<p class="rf-note">المتابعة والتقارير فقط: لا يعدّل المشرف جداول الطلاب ولا علاماتهم ولا تقييمهم. الأرشفة للطالب اللي أضفته بنفسك فقط، وقابلة للرجوع.</p>');
  }
  function supAddStudentView() {
    var x = supGetComplex(), c = supGetCircle();
    if (!x || !c) { supView = "complex"; return supDraw(); }
    var projects = ls("masar_projects", []);
    supRender(
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="backCircle">→ ' + esc(c.name) + "</button></div>" +
      '<p class="rf-note">المشرف ← ' + esc(x.name) + " ← <b>" + esc(c.name) + "</b> ← إضافة طالب</p>" +
      '<div class="rf-card"><h3>إضافة طالب للحلقة</h3>' +
      '<p class="rf-note">الطالب هيظهر عند معلم الحلقة (' + supTeacherLabel(c) + ")، ويدخل برقم هويته والرمز السري فيرى جدوله." +
      (c.teacher_claimed ? "" : " المعلم لسه ما عملش حسابه: أول ما يسجل برقم هويته هيلاقي الطالب عنده.") + "</p>" +
      '<label class="rf-note">اسم الطالب</label><input id="supStuName" autocomplete="off">' +
      '<label class="rf-note">رقم هوية الطالب</label><input id="supStuNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left">' +
      '<label class="rf-note">رمز سري ٦ أرقام (سلّمه للطالب)</label><input id="supStuSecret" inputmode="numeric" maxlength="6" autocomplete="off">' +
      '<label class="rf-note">جدول للطالب (اختياري)</label><select id="supStuSchedule">' +
      '<option value="">من غير جدول — المعلم يعمله</option>' +
      projects.map(function (pr, i) {
        return '<option value="' + i + '">مشروع محفوظ: ' + esc(pr.title || "مشروع") + "</option>";
      }).join("") + "</select>" +
      (projects.length ? '<p class="rf-note">الجدول المختار بيتنسخ للطالب من غير علامات ولا تقييم، والمعلم يقدر يعدّله بعدين.</p>'
        : '<p class="rf-note">لا توجد مشاريع محفوظة عندك بعد. اعمل مشروعًا من الرئيسية لو عايز تبعت جدولًا مع الطالب، أو ضيفه من غير جدول والمعلم يعمله.</p>') +
      '<div class="rf-row"><button type="button" class="btn btn-primary" data-sup="saveStudent">إضافة الطالب</button>' +
      '<button type="button" class="btn btn-outline" data-sup="backCircle">رجوع</button></div></div>');
  }

  /* ---------- التقارير ---------- */
  function supReportData() {
    if (supReportScope.indexOf("x:") === 0) {
      var x = supData.complexes.filter(function (v) { return v.id === supReportScope.slice(2); })[0];
      return { title: x ? x.name : "", complexes: x ? [x] : [] };
    }
    if (supReportScope.indexOf("c:") === 0) {
      var parts = supReportScope.slice(2).split("/");
      var cx = supData.complexes.filter(function (v) { return v.id === parts[0]; })[0];
      var c = cx ? cx.circles.filter(function (v) { return v.id === parts[1]; })[0] : null;
      return { title: cx && c ? cx.name + " — " + c.name : "",
        complexes: cx && c ? [{ id: cx.id, name: cx.name, circles: [c] }] : [] };
    }
    return { title: "كل المجمعات", complexes: supData.complexes };
  }
  function supReportLines() {
    var rd = supReportData();
    var students = [];
    rd.complexes.forEach(function (x) { students = students.concat(supComplexStudents(x)); });
    var a = supAgg(students);
    var circles = rd.complexes.reduce(function (n, x) { return n + x.circles.length; }, 0);
    var lines = ["تقرير متابعة المجمعات والحلقات", "مسار · قسم المشرف · " + rd.title,
      "المجمعات: " + rd.complexes.length + " · الحلقات: " + circles + " · الطلاب: " + a.n,
      "متقدم: " + a.ok + " · متأخر: " + a.late + " · متوسط التقدم: " + a.avg + "٪"];
    rd.complexes.forEach(function (x) {
      lines.push("مجمع: " + x.name);
      x.circles.forEach(function (c) {
        var ca = supAgg(c.students);
        lines.push("حلقة: " + c.name + " — " + ca.n + " طالب، التقدم " + ca.avg + "٪");
      });
    });
    lines.push(new Date().toLocaleDateString("ar-EG"));
    return lines;
  }
  function supReportsView() {
    var opts = '<option value="all">كل المجمعات</option>';
    supData.complexes.forEach(function (x) {
      opts += '<option value="x:' + esc(x.id) + '"' + (supReportScope === "x:" + x.id ? " selected" : "") + ">مجمع: " + esc(x.name) + "</option>";
      x.circles.forEach(function (c) {
        opts += '<option value="c:' + esc(x.id) + "/" + esc(c.id) + '"' +
          (supReportScope === "c:" + x.id + "/" + c.id ? " selected" : "") + ">" +
          esc(x.name) + " — حلقة: " + esc(c.name) + "</option>";
      });
    });
    var rd = supReportData();
    var students = [];
    rd.complexes.forEach(function (x) { students = students.concat(supComplexStudents(x)); });
    var a = supAgg(students);
    var circles = rd.complexes.reduce(function (n, x) { return n + x.circles.length; }, 0);
    var rows = "";
    rd.complexes.forEach(function (x) {
      var xa = supAgg(supComplexStudents(x));
      rows += '<tr><th colspan="4">مجمع: ' + esc(x.name) + " (" + x.circles.length +
        " حلقة، " + xa.n + " طالب، التقدم " + xa.avg + "٪)</th></tr>";
      if (!x.circles.length) rows += '<tr><td colspan="4">لا توجد حلقات بعد</td></tr>';
      x.circles.forEach(function (c) {
        var ca = supAgg(c.students);
        rows += '<tr><th colspan="4">حلقة: ' + esc(c.name) + " — المعلم: " +
          esc(c.teacher_name || "—") + " (" + ca.n + " طالب، التقدم " + ca.avg + "٪)</th></tr>";
        if (c.students.length) c.students.forEach(function (s) {
          var p = supIL().progressOf(s.schedules);
          rows += "<tr><td>" + esc(s.name) + (s.archived_at ? " (مؤرشف)" : "") + "</td><td>" +
            (p.total ? p.pct + "٪" : "—") + "</td><td>" +
            (s.archived_at ? "مؤرشف" : p.total ? (p.pct >= 70 ? "متقدم" : p.pct >= 40 ? "متوسط" : "متأخر") : "لسه مفيش جدول") +
            "</td><td>" + esc(p.lastEval || "") + "</td></tr>";
        });
        else rows += '<tr><td colspan="4">لا يوجد طلاب بعد</td></tr>';
      });
    });
    supRender(
      '<div class="rf-card rf-noprint"><label class="rf-note">التقرير عن</label>' +
      '<select id="supReportScope">' + opts + "</select></div>" +
      '<div class="rf-card"><h3>تقرير متابعة المجمعات والحلقات</h3>' +
      '<p class="rf-note">مسار · قسم المشرف · ' + esc(rd.title) + " · " + new Date().toLocaleDateString("ar-EG") + "</p>" +
      '<p class="rf-note">المجمعات: ' + rd.complexes.length + " · الحلقات: " + circles + " · الطلاب: " + a.n +
      " · متقدم: " + a.ok + " · متأخر: " + a.late + " · متوسط التقدم: " + a.avg + "٪</p>" +
      '<table class="rf-table"><tr><th>الطالب</th><th>التقدم</th><th>الحالة</th><th>آخر تقييم</th></tr>' +
      (rows || '<tr><td colspan="4">لا توجد مجمعات بعد</td></tr>') + "</table></div>" +
      '<div class="rf-row rf-noprint"><button type="button" class="btn btn-primary" data-sup="printReport">طباعة / PDF</button>' +
      '<button type="button" class="btn btn-outline" data-sup="imageReport">حفظ كصورة</button></div>');
  }
  function supMoreView() {
    supRender(
      '<div class="rf-card"><h3>' + esc(supProfile.name) + "</h3>" +
      '<p class="rf-note">حساب مشرف · الإصدار 2.1 · رقم الهوية: <span dir="ltr">' + esc(supProfile.national_id) + "</span>" +
      (supMode === "trial" ? " · وضع تجريبي محلي" : "") + "</p></div>" +
      prefsHtml() +
      '<div class="rf-card"><h3>التعليمات</h3>' +
      '<p class="rf-note">التسلسل: المشرف ← مجمعات ← حلقات ← معلم الحلقة ← طلابه، والربط كله برقم الهوية مش بالاسم.</p>' +
      '<p class="rf-note">أول ما تفتح التطبيق تلاقي صفحة الدخول: رقم هويتك ثم كلمة السر فتدخل على مجمعاتك، أو دوس «المصحف بس» لقراءة المصحف فقط دون دخول وارجع لصفحة الدخول. ولو جلستك موجودة تدخل مباشرة، وتسجيل الخروج يرجّعك لصفحة الدخول. وعندك كل مزايا مسار العادي في الرئيسية والمشاريع والمصحف.</p>' +
      '<p class="rf-note">١. أضف مجمعًا، ويمكنك إضافة أكثر من مجمع.</p>' +
      '<p class="rf-note">٢. افتح المجمع وأضف حلقاته، واكتب رقم هوية معلم كل حلقة. المعلم الواحد ممكن يكون له أكثر من حلقة. وتقدر تحط كود تفعيل اختياري تسلّمه للمعلم يسجّل بيه أول مرة.</p>' +
      '<p class="rf-note">٣. المعلم يسجل برقم هويته (وبكود التفعيل لو حطيته) فيلاقي حلقاته، ويضيف طلابه برقم هوية كل طالب ويعمل الجدول ويعلّم ويقيّم.</p>' +
      '<p class="rf-note">٤. تقدر تضيف طالبًا بنفسك من الحلقة: اسم ورقم هوية ورمز سري ٦ أرقام وجدول اختياري من مشاريعك. الطالب يظهر عند المعلم (حتى لو لسه ما عملش حسابه، أول ما يسجل يلاقيه) ويدخل برقم هويته فيرى جدوله. والطالب اللي أضفته تقدر تأرشفه وتلغي أرشفته، من غير تعديل جداول.</p>' +
      '<p class="rf-note">٥. الطالب يدخل برقم هويته ورمزه السري فيرى جدوله وعلاماته وتقييمه فقط، ويقدر يغيّر رمزه السري من حسابه.</p>' +
      '<p class="rf-note">٦. أنت ترى المجمعات والحلقات والمعلمين والطلاب وتقدمهم في التقارير، ولا تعدّل جداول الطلاب ولا علاماتهم.</p>' +
      (supMode === "trial" ? '<p class="rf-note">الوضع التجريبي المحلي: البيانات على هذا الجهاز فقط للتجربة، والربط على الخادم يشتغل بعد تشغيل ملف SQL مرة واحدة في Supabase.</p>' : "") +
      "</div>" +
      '<div class="rf-row"><button type="button" class="btn btn-outline" data-sup="logout">تسجيل الخروج من مجمعاتي</button></div>' +
      (supMode === "trial"
        ? '<div class="rf-row"><button type="button" class="btn btn-outline sup-danger" data-sup="resetTrial">مسح بيانات التجربة</button></div>'
        : ""));
  }

  /* ---------- أفعال المشرف ---------- */
  function supChange(e) {
    if (e.target && e.target.id === "supReportScope") {
      supReportScope = e.target.value;
      supReportsView();
    }
  }
  function supClick(e) {
    var btn = e.target.closest ? e.target.closest("[data-sup]") : null;
    if (!btn) return;
    var IL = supIL();
    var act = btn.dataset.sup;
    function fail(err) { supBusy(btn, false); supMsg(IL.errAr(err), true); }
    if (act === "close") { document.body.classList.remove("rf-printing"); closePanel(); supPanelEl = null; return; }
    if (act === "mushafOnly") { mushafOnly(function () { supervisorPanel(); }); return; }
    if (act === "tab") { supView = btn.dataset.tab; supComplex = null; supCircle = null; supDraw(); return; }
    if (act === "back") { supView = supCircle ? "circle" : supComplex ? "complex" : "complexes"; supDraw(); return; }
    if (act === "backComplex") { supView = "complex"; supCircle = null; supDraw(); return; }
    if (act === "backCircle") { supView = "circle"; supDraw(); return; }
    if (act === "openComplex") { supComplex = btn.dataset.id; supCircle = null; supView = "complex"; supDraw(); return; }
    if (act === "openCircle") { supCircle = btn.dataset.id; supView = "circle"; supDraw(); return; }
    if (act === "newComplex") { supEditId = null; supView = "editComplex"; supDraw(); return; }
    if (act === "editComplex") { supEditId = btn.dataset.id; supView = "editComplex"; supDraw(); return; }
    if (act === "newCircle") { supEditId = null; supView = "editCircle"; supDraw(); return; }
    if (act === "editCircle") { supEditId = btn.dataset.id; supView = "editCircle"; supDraw(); return; }
    if (act === "newStudent") { supView = "addStudent"; supDraw(); return; }
    if (act === "reportComplex") { supReportScope = "x:" + supComplex; supView = "reports"; supDraw(); return; }
    if (act === "reportCircle") { supReportScope = "c:" + supComplex + "/" + supCircle; supView = "reports"; supDraw(); return; }
    if (act === "printReport") { document.body.classList.add("rf-printing"); window.print(); return; }
    if (act === "imageReport") { drawCard(supReportLines(), "تقرير-مسار-للمشرف.png"); return; }
    if (act === "logout") { gateLogout(); return; }
    if (act === "login" || act === "register") {
      supBusy(btn, true);
      var p = act === "register"
        ? IL.registerWithId("supervisor", supVal("supNid"), supVal("supName"), supVal("supPass"))
        : IL.loginWithId("supervisor", supVal("supNid"), supVal("supPass"), supVal("supName"));
      p.then(function (res) {
        supBusy(btn, false);
        if (res && res.migrated)
          supNotice = { text: "تم نقل حسابك القديم وبياناتك لرقم هويتك ✓ ادخل بعد كده برقم هويتك وكلمة السر.", ok: true };
        supProfile = res && res.profile;
        if (supProfile && supProfile.role === "supervisor") { supView = "home"; return supRefresh(); }
        supBoot();
      }).catch(fail);
      return;
    }
    if (act === "claim") {
      supBusy(btn, true);
      IL.claimProfile("supervisor", supVal("supNid"), supVal("supName"))
        .then(function (prof) { supBusy(btn, false); supProfile = prof; supView = "home"; return supRefresh(); })
        .catch(function (err) {
          fail(err);
          if (err && (err.code === "national_id_taken" || err.code === "profile_already_claimed")) {
            var box = supPanelEl.querySelector("#supMigBox");
            if (box) box.style.display = "";
          }
        });
      return;
    }
    if (act === "migrate") {
      supBusy(btn, true);
      IL.migrateIdAccount(supVal("supNid"), supVal("supOldPass"))
        .then(function (mig) {
          supBusy(btn, false);
          if (!mig || !mig.migrated)
            return supMsg("ما لقيناش حساب قديم يتنقل برقم الهوية ده. تأكد من رقم الهوية وكلمة السر القديمة.", true);
          supNotice = { text: "تم نقل حسابك القديم وبياناتك لرقم هويتك ✓", ok: true };
          supView = "home";
          return IL.myProfile("supervisor").then(function (prof) { supProfile = prof; return supRefresh(); });
        }).catch(fail);
      return;
    }
    if (act === "saveComplex") {
      supBusy(btn, true);
      var name = supVal("supComplexName");
      var cp = supEditId ? IL.renameComplex(supEditId, name) : IL.createComplex(name);
      cp.then(function (created) {
        supBusy(btn, false);
        if (!supEditId && created && created.id) { supComplex = created.id; supView = "complex"; }
        else supView = supComplex ? "complex" : "complexes";
        return supRefresh();
      }).catch(fail);
      return;
    }
    if (act === "deleteComplex" || act === "deleteCircle" || act === "resetTrial") {
      if (!btn.dataset.armed) {
        btn.dataset.armed = "1";
        btn.textContent = act === "deleteComplex"
          ? "متأكد؟ حذف المجمع وحلقاته — الطلاب يفضلوا عند معلميهم بلا حلقة. دوس تاني للحذف"
          : act === "deleteCircle"
            ? "متأكد؟ حذف الحلقة — الطلاب يفضلوا عند معلمهم بلا حلقة. دوس تاني للحذف"
            : "متأكد؟ مسح كل بيانات التجربة المحلية (مشرفين ومعلمين وطلاب). دوس تاني للمسح";
        return;
      }
      supBusy(btn, true);
      var dp = act === "deleteComplex" ? IL.deleteComplex(btn.dataset.id)
        : act === "deleteCircle" ? IL.deleteCircle(btn.dataset.id)
        : Promise.resolve(IL.resetTrial());
      dp.then(function () {
        supBusy(btn, false);
        if (act === "resetTrial") { supProfile = null; supData = null; supAuthView(); return; }
        if (act === "deleteComplex") { supComplex = null; supCircle = null; supView = "complexes"; }
        else { supCircle = null; supView = "complex"; }
        return supRefresh();
      }).catch(function (err) { fail(err); supDraw(); });
      return;
    }
    if (act === "saveCircle") {
      supBusy(btn, true);
      var cname = supVal("supCircleName"), tid = supVal("supCircleTeacherNid"),
          tname = supVal("supCircleTeacherName"), actCode = supVal("supCircleActivation");
      var kp = supEditId
        ? IL.updateCircle(supEditId, { name: cname, teacher_national_id: tid, teacher_name: tname })
        : IL.createCircle(supComplex, cname, tid, tname, actCode);
      kp.then(function (created) {
        supBusy(btn, false);
        if (!supEditId && created && created.id) { supCircle = created.id; supView = "circle"; }
        else supView = supCircle ? "circle" : "complex";
        if (!supEditId && actCode.trim() && created && created.activation_saved === false)
          supNotice = { text: "اتعملت الحلقة، لكن كود التفعيل لسه ما اتحفظش لحد ما يتفعّل على الخادم. المعلم يقدر يسجل برقم هويته من غير كود دلوقتي.", ok: false };
        return supRefresh();
      }).catch(fail);
      return;
    }
    if (act === "saveStudent") {
      var c = supGetCircle();
      if (!c) return;
      var sel = supVal("supStuSchedule");
      var schedules = null;
      if (sel !== "") {
        var pr = ls("masar_projects", [])[+sel];
        if (pr) {
          var template = { title: pr.title, kind: pr.kind || "classic",
            data: clone(pr.data || {}), multitrack: clone(pr.multitrack || null),
            showMain: true, showAjza: true };
          template.id = "sc" + Date.now() + Math.floor(Math.random() * 1e6);
          template.at = new Date().toISOString().slice(0, 10);
          if (template.data && template.data.marks) template.data.marks = { checks: {}, evals: {} };
          if (template.data) delete template.data.notes;
          schedules = [template];
        }
      }
      supBusy(btn, true);
      IL.supervisorAddStudent(c.id, supVal("supStuName"), supVal("supStuNid"),
          supVal("supStuSecret"), schedules)
        .then(function (st) {
          supBusy(btn, false);
          supNotice = { text: "تمت إضافة الطالب " + (st && st.name ? st.name : "") + " للحلقة ✓ يدخل برقم هويته والرمز السري، ويظهر عند معلم الحلقة.", ok: true };
          supView = "circle";
          return supRefresh();
        })
        .catch(function (err) {
          supBusy(btn, false);
          if (err && err.code === "national_id_taken")
            return supMsg("رقم الهوية ده مستخدم بالفعل في المنظومة (طالب أو معلم أو مشرف)، والرقم ما يتكررش. لو ده طالب موجود عند معلم تاني، المعلم هو اللي يقدر ينقله لحلقته برمزه السري الحالي.", true);
          supMsg(IL.errAr(err), true);
        });
      return;
    }
    if (act === "archiveStudent") {
      supBusy(btn, true);
      IL.supervisorArchiveStudent(btn.dataset.id, btn.dataset.archived === "1")
        .then(function () {
          supBusy(btn, false);
          supNotice = { text: btn.dataset.archived === "1" ? "تمت أرشفة الطالب ✓ بياناته وجداوله محفوظة، وتقدر تلغي الأرشفة في أي وقت." : "تم إلغاء أرشفة الطالب ✓", ok: true };
          return supRefresh();
        }).catch(fail);
      return;
    }
  }

  /* مدخل قسم المشرف: زر في الرئيسية وزر في الشريط السفلي،
     من غير ما يمس أقسام العادي. */
  function supervisorEntry() {
    return; /* قسم المشرف ملغي حاليًا: لا مدخل له في التنقل أو القوائم، والكود خامد */
    var home = document.querySelector('[data-s="home"]');
    if (home && !document.getElementById("btnSupervisor")) {
      var wrap = document.createElement("div");
      wrap.id = "supEntry"; wrap.style.margin = "10px 0";
      wrap.innerHTML = '<button type="button" class="btn btn-primary" id="btnSupervisor" style="width:100%">مجمعاتي</button>';
      var start = document.getElementById("btnNewProj");
      if (start && start.nextSibling) home.insertBefore(wrap, start.nextSibling);
      else home.appendChild(wrap);
      document.getElementById("btnSupervisor").onclick = supervisorPanel;
    }
    var nav = document.getElementById("bottomNav");
    if (nav && !document.getElementById("btnSupervisorNav")) {
      var nb = document.createElement("button");
      nb.type = "button"; nb.id = "btnSupervisorNav";
      nb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/></svg><span>المجمعات</span>';
      nb.onclick = supervisorPanel;
      nav.insertBefore(nb, nav.children[1] || null);
    }
  }

  /* ================= الطالب ================= */
  var alertedHash = null;
  function hashStr(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return String(h); }
  function studentPanelHtml(st) {
    var sc = lastSc(st), ns = notesOf(sc);
    var key = "masar_stu_sched_hash_" + st.national_id;
    var cur = hashStr(JSON.stringify(st.schedules || []));
    var prev = null; try { prev = localStorage.getItem(key); } catch (e) {}
    var isNew = (prev && prev !== cur) || alertedHash === cur;
    if (prev && prev !== cur) alertedHash = cur;
    try { localStorage.setItem(key, cur); } catch (e) {}
    var lastPage = null; try { lastPage = localStorage.getItem("masar_mushaf_last_page_v1"); } catch (e) {}
    var marks = ls("masar_stu_bookmarks_" + st.national_id, []);
    return (isNew ? '<div class="rf-banner" id="rfNewAlert">وصلك جدول جديد أو تعديل على درسك من معلمك ✓</div>' : "") +
      '<div class="rf-card" id="rfStudentCard"><h3>حلقتك ومعلمك</h3>' +
      '<p class="rf-note">' + (st.circle_name ? "الحلقة: <b>" + esc(st.circle_name) + "</b>" : "الحلقة: —") +
      (st.teacher_name ? " — المعلم: <b>" + esc(st.teacher_name) + "</b>" : "") + "</p>" +
      (ns.length ? "<h3>ملاحظات معلمك</h3><ul class=\"rf-notes\">" + ns.map(function (n) { return "<li>الدرس " + n.lesson + ": " + esc(n.text) + "</li>"; }).join("") + "</ul>"
                 : '<p class="rf-note">لا توجد ملاحظات من معلمك بعد.</p>') +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfTasmee">وضع التسميع</button>' +
      '<button type="button" class="btn btn-outline" id="rfBookmark">علامة عند آخر موضع</button></div>' +
      '<p class="rf-note">آخر موضع في المصحف: ' + (lastPage ? "صفحة " + esc(lastPage) : "—") + "</p>" +
      (marks.length ? '<div class="rf-row">' + marks.map(function (pg, i) {
        return '<button type="button" class="btn btn-outline" data-bookmark="' + esc(pg) + '">علامة: صفحة ' + esc(pg) + "</button>";
      }).join("") + "</div>" : "") +
      prefsHtml() + "</div>";
  }
  function bindStudentCard(root, st) {
    bindPrefs(root);
    var t = root.querySelector("#rfTasmee");
    if (t) t.onclick = function () { tasmeeMode(st); };
    var b = root.querySelector("#rfBookmark");
    if (b) b.onclick = function () {
      var pg = null; try { pg = localStorage.getItem("masar_mushaf_last_page_v1"); } catch (e) {}
      if (!pg) { if (window.showToast) showToast("افتح المصحف الأول عشان نعرف آخر موضع"); return; }
      var key = "masar_stu_bookmarks_" + st.national_id, marks = ls(key, []);
      if (marks.indexOf(pg) === -1) { marks.push(pg); save(key, marks); }
      augmentStudent(true);
    };
    root.querySelectorAll("[data-bookmark]").forEach(function (btn) {
      btn.onclick = function () {
        var navBtn = document.querySelector('#stuBottomNav [data-sec="mushaf"]');
        if (navBtn) navBtn.click();
        setTimeout(function () {
          var inp = document.getElementById("mushafSearch");
          if (inp) { inp.value = btn.dataset.bookmark; inp.dispatchEvent(new Event("input", { bubbles: true })); }
        }, 350);
      };
    });
    if (root.querySelector("#rfNewAlert") && window.Notification && Notification.permission === "granted") {
      try { new Notification("مسار", { body: "وصلك جدول جديد أو تعديل على درسك من معلمك" }); } catch (e) {}
    }
  }
  function tasmeeMode(st) {
    var navBtn = document.querySelector('#stuBottomNav [data-sec="mushaf"]');
    if (navBtn) navBtn.click();
    setTimeout(function () {
      document.body.classList.add("rf-tasmee-hide");
      var old = document.getElementById("rfTasmeeBar"); if (old) old.remove();
      var bar = document.createElement("div");
      bar.className = "rf-tasmee-bar"; bar.id = "rfTasmeeBar";
      var started = Date.now();
      bar.innerHTML = "<span>وضع التسميع: سمّع من حفظك، وبعدين اكشف النص وراجع نفسك. <b id=\"rfTasmeeTime\">٠:٠٠</b></span>" +
        '<button type="button" class="btn btn-light" id="rfTasmeeReveal">اكشف النص</button>' +
        '<button type="button" class="btn btn-light" id="rfTasmeeDone">خلصت التسميع</button>';
      document.body.appendChild(bar);
      var timer = setInterval(function () {
        var el = document.getElementById("rfTasmeeTime"); if (!el) { clearInterval(timer); return; }
        var sec = Math.floor((Date.now() - started) / 1000);
        el.textContent = Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
      }, 1000);
      bar.querySelector("#rfTasmeeReveal").onclick = function () {
        document.body.classList.remove("rf-tasmee-hide");
        this.textContent = "النص ظاهر للمراجعة";
      };
      bar.querySelector("#rfTasmeeDone").onclick = function () {
        clearInterval(timer);
        document.body.classList.remove("rf-tasmee-hide");
        bar.remove();
        var key = "masar_stu_tasmee_" + st.national_id, log = ls(key, []);
        log.push({ at: new Date().toISOString(), seconds: Math.floor((Date.now() - started) / 1000) });
        save(key, log);
        if (window.showToast) showToast("تم تسجيل تسميعك ✓");
      };
    }, 350);
  }
  function augmentStudent(force) {
    var st = window.__masarCurrentStudent; if (!st) return;
    var headEl = document.querySelector(".stu-schedule-head");
    var ovWrap = document.querySelector(".stu-overlay .stu-wrap");
    var host = headEl ? headEl.parentNode : ovWrap;
    if (!host) return;
    var existing = document.getElementById("rfStudentHost");
    if (existing && !force && existing.dataset.nid === String(st.national_id)) return;
    if (existing) existing.remove();
    var div = document.createElement("div");
    div.id = "rfStudentHost"; div.dataset.nid = String(st.national_id);
    div.style.cssText = "max-width:720px;margin:0 auto 12px;width:100%;box-sizing:border-box";
    div.innerHTML = studentPanelHtml(st);
    if (headEl) host.insertBefore(div, headEl.nextSibling); else host.appendChild(div);
    bindStudentCard(div, st);
  }

  /* ================= بوابة الدخول + «المصحف بس» =================
     المعلم: أول شاشة عند الفتح بلا جلسة صالحة هي
     صفحة الدخول برقم الهوية ثم كلمة السر، أو «المصحف بس» للقراءة
     فقط دون حساب. جلسة صالحة = دخول مباشر. الخروج = ترجع البوابة.
     الطالب: صفحة دخوله في students.js، وزر «المصحف بس» فيها يستخدم
     mushafOnly من هنا. */
  var gateEl = null, mushafBackFn = null;
  function gateRoleName() { return ROLE === "supervisor" ? "المشرف" : "المعلم"; }
  function gateAppName() { return "مسار"; }
  var ROLE_AR = { supervisor: "المشرف", teacher: "المعلم", student: "الطالب" };
  var ROLE_AR_PL = { supervisor: "المشرفين", teacher: "المعلمين", student: "الطلاب" };
  var ROLE_AR_INDEF = { supervisor: "مشرف", teacher: "معلم", student: "طالب" };
  var ROLE_APP = { supervisor: "قسم المشرف", teacher: "قسم المعلم", student: "قسم الطالب" };
  /* التطبيق الواحد: الدور الصحيح تبويب في صفحة الدخول الواحدة */
  function roleEntryUrl(role) {
    return "index.html?role=" + (role === "student" ? "student" : "teacher");
  }
  /* اختيارا اختلاف الدور: حساب جديد بدور هذا التطبيق (برقم هوية
     هذا الدور، لأن رقم الهوية فريد فلا ملف ثانٍ بنفس الرقم)،
     أو الدخول بالدور الصحيح بتبديل التبويب. */
  function newAccountNote() {
    if (ROLE === "teacher")
      return "إنشاء حساب معلم جديد يكون برقم هوية غير مستخدم، مع اسمك وكلمة سر جديدة، وبعدها تعمل حلقتك بنفسك. رقم هويتك الحالي مربوط بحسابك التاني، فما ينفعش تعمل بيه حساب معلم تاني.";
    return "إنشاء حساب مشرف جديد يكون برقم هوية غير مستخدم في المنظومة، مع اسمك وكلمة سر جديدة. رقم هويتك الحالي مربوط بحسابك التاني، فما ينفعش تعمل بيه حساب مشرف تاني.";
  }
  function hideGate() { if (gateEl) { gateEl.remove(); gateEl = null; } }
  function gateShell(inner) {
    hideGate();
    gateEl = document.createElement("div");
    gateEl.className = "rf-overlay gate-overlay"; gateEl.id = "masarLoginGate";
    gateEl.innerHTML = '<div class="rf-wrap gate-wrap">' +
      '<div class="gate-brand"><img src="icon-512.png" alt="أيقونة ' + gateAppName() + '">' +
      "<h2>" + gateAppName() + "</h2>" +
      '<p class="rf-note">جداول حفظ ومراجعة القرآن الكريم</p></div>' + inner + "</div>";
    document.body.appendChild(gateEl);
    window.scrollTo(0, 0);
    return gateEl;
  }
  function gateMushafCard() {
    return '<div class="rf-card gate-mushaf"><h3>المصحف بس</h3>' +
      '<p class="rf-note">اقرأ المصحف فقط، دون دخول ودون حساب، وارجع لصفحة الدخول في أي وقت.</p>' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="gateMushaf">المصحف بس — قراءة فقط</button></div></div>';
  }
  function bindGateMushaf(root) {
    var b = root.querySelector("#gateMushaf");
    if (b) b.onclick = function () { mushafOnly(function () { location.replace('index.html?role=' + ROLE); }); };
  }
  function showGate(err, note) {
    var IL = window.MasarIdLink;
    var isSup = ROLE === "supervisor";
    var g = gateShell(
      '<div class="rf-card"><h3>دخول ' + gateRoleName() + "</h3>" +
      (err ? '<p class="rf-msg rf-err">' + esc(err) + "</p>" : "") +
      (note ? '<p class="rf-msg" id="gateNote">' + esc(note) + "</p>" : "") +
      '<p class="rf-note">' + (isSup
        ? "ادخل برقم هويتك وكلمة السر فتلاقي مجمعاتك وحلقاتها. أول مرة: اكتب اسمك كمان ودوس «إنشاء حساب جديد»."
        : "عندك حساب؟ سجل الدخول برقم هويتك وكلمة السر فتلاقي حلقاتك وطلابك. أول مرة: إنشاء حساب باسمك ورقم هويتك وكلمة سر جديدة، وبعدها اعمل حلقتك بنفسك وضيف طلابك.") + "</p>" +
      '<label class="rf-note">رقم هوية ' + gateRoleName() + '</label>' +
      '<input id="gateNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left">' +
      '<label class="rf-note">كلمة السر</label>' +
      '<input id="gatePass" type="password" autocomplete="current-password">' +
      '<label class="rf-note">اسم ' + gateRoleName() + " (عند إنشاء حساب جديد أول مرة)</label>" +
      '<input id="gateName" autocomplete="off">' +
      "" +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="gateIn">دخول</button>' +
      '<button type="button" class="btn btn-outline" id="gateUp">إنشاء حساب جديد</button></div>' +
      '<div class="rf-msg" id="gateMsg"></div>' +
      '<p class="rf-note">احفظ كلمة سرك كويس؛ استعادتها غير متاحة حاليًا لو نسيتها، وبياناتك على الجهاز ده مش هتضيع.</p></div>' +
      gateMushafCard());
    bindGateMushaf(g);
    function go(up) {
      var nid = g.querySelector("#gateNid").value,
          pass = g.querySelector("#gatePass").value,
          name = g.querySelector("#gateName").value,
          actEl = g.querySelector("#gateAct"),
          act = actEl ? actEl.value : "";
      var m = g.querySelector("#gateMsg");
      if (!String(nid).trim()) return pmsg(m, "اكتب رقم هويتك الأول.", true);
      if (String(pass).length < 6) return pmsg(m, "كلمة السر ٦ أحرف على الأقل.", true);
      if (up && !String(name).trim()) return pmsg(m, "اكتب اسمك عشان نعمل حسابك.", true);
      pmsg(m, "لحظة…");
      IL.detect().then(function () {
        return up ? IL.registerWithId(ROLE, nid, name, pass, act)
                  : IL.loginWithId(ROLE, nid, pass, name, act);
      }).then(function (res) {
        if (!res || !res.profile) return showGateClaim();
        if (res.profile.role !== ROLE) return showGateWrong(res.profile.role);
        if (res.migrated) {
          var note = "تم نقل حسابك القديم وبياناتك لرقم هويتك ✓ ادخل بعد كده برقم هويتك وكلمة السر.";
          if (isSup) supNotice = { text: note, ok: true }; else rfNotice = note;
        }
        mirrorAccountSession();
        enterApp();
      }).catch(function (e) {
        var code = e && e.code;
        if (["invalid_login", "id_account_exists", "national_id_taken",
             "profile_already_claimed"].indexOf(code) >= 0) {
          return IL.roleHint(nid, pass).then(function (hint) {
            if (hint && hint.role && hint.role !== ROLE) return showGateWrong(hint.role);
            if (hint && hint.role === ROLE)
              return pmsg(m, "الحساب ده موجود عند " + ROLE_AR_PL[ROLE] +
                " بالفعل. دوس «دخول» برقم هويتك وكلمة سرك، مش إنشاء حساب جديد.", true);
            if (code === "id_account_exists" || code === "national_id_taken" ||
                code === "profile_already_claimed")
              return pmsg(m, "رقم الهوية ده مسجل بالفعل في المنظومة، ورقم الهوية فريد فما ينفعش تعمل حساب تاني بنفس الرقم. " +
                "لو ده حسابك بدّل التبويب لدورك الصحيح (معلم/طالب) وادخل بكلمة سرك، ولو عايز حساب " +
                gateRoleName() + " جديد اعمله برقم هوية " + gateRoleName() + " زي ما هو مكتوب فوق.", true);
            pmsg(m, IL.errAr(e), true);
          });
        }
        pmsg(m, IL.errAr(e), true);
      });
    }
    g.querySelector("#gateIn").onclick = function () { go(false); };
    g.querySelector("#gateUp").onclick = function () { go(true); };
    g.querySelector("#gatePass").addEventListener("keydown", function (e) {
      if (e.key === "Enter") go(false);
    });
  }
  function showGateClaim() {
    var IL = window.MasarIdLink;
    var sess = IL.getSession(ROLE) || {};
    var g = gateShell(
      '<div class="rf-card"><h3>استكمال بيانات حسابك</h3>' +
      '<p class="rf-note">اكتب اسمك ورقم هويتك عشان تكمل حسابك، وبعدها اعمل حلقتك بنفسك وضيف طلابك.</p>' +
      '<label class="rf-note">اسم ' + gateRoleName() + '</label><input id="gateName" autocomplete="off">' +
      '<label class="rf-note">رقم هوية ' + gateRoleName() + '</label>' +
      '<input id="gateNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left" value="' + esc(sess.national_id || "") + '">' +
      "" +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="gateClaim">حفظ والدخول</button>' +
      '<button type="button" class="btn btn-outline" id="gateOut">تسجيل الخروج</button></div>' +
      '<div id="gateMigBox" style="display:none">' +
      '<p class="rf-note">رقم الهوية ده كان مربوط بحساب قديم. اكتب كلمة سر حسابك القديم عشان ننقل حسابك وبياناتك لرقم هويتك.</p>' +
      '<label class="rf-note">كلمة سر الحساب القديم</label><input id="gateOldPass" type="password" autocomplete="current-password">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="gateMigGo">نقل حسابي القديم</button></div></div>' +
      '<div class="rf-msg" id="gateMsg"></div></div>' + gateMushafCard());
    bindGateMushaf(g);
    g.querySelector("#gateClaim").onclick = function () {
      var actEl = g.querySelector("#gateAct");
      IL.claimProfile(ROLE, g.querySelector("#gateNid").value,
          g.querySelector("#gateName").value, actEl ? actEl.value : "")
        .then(function () { mirrorAccountSession(); enterApp(); })
        .catch(function (e) {
          pmsg(g.querySelector("#gateMsg"), IL.errAr(e), true);
          if (e && (e.code === "national_id_taken" || e.code === "profile_already_claimed"))
            g.querySelector("#gateMigBox").style.display = "";
        });
    };
    g.querySelector("#gateMigGo").onclick = function () {
      IL.migrateIdAccount(g.querySelector("#gateNid").value, g.querySelector("#gateOldPass").value)
        .then(function (mig) {
          if (!mig || !mig.migrated)
            return pmsg(g.querySelector("#gateMsg"), "ما لقيناش حساب قديم يتنقل برقم الهوية ده. تأكد من رقم الهوية وكلمة السر القديمة.", true);
          mirrorAccountSession(); enterApp();
        })
        .catch(function (e) { pmsg(g.querySelector("#gateMsg"), IL.errAr(e), true); });
    };
    g.querySelector("#gateOut").onclick = gateLogout;
  }
  function showGateWrong(actualRole) {
    var actual = ROLE_AR[actualRole] ? actualRole : null;
    var isSup = actual === "supervisor";
    var g = gateShell(
      '<div class="rf-card" id="gateRoleMismatch"><h3>' +
      (isSup ? "قسم المشرف غير متاح حاليًا"
              : actual ? "ده حساب " + ROLE_AR_INDEF[actual] + "، ادخل من تبويب " + ROLE_AR[actual]
              : "الحساب ده مش حساب " + gateRoleName()) + "</h3>" +
      '<p class="rf-note">' +
      (isSup ? "الحساب ده حساب مشرف قديم، وقسم المشرف غير متاح حاليًا في التطبيق. "
              : actual ? "الحساب ده موجود عند " + ROLE_AR_PL[actual] + "، وانت مختار تبويب " +
                gateRoleName() + ". " : "الحساب مربوط بدور تاني في المنظومة. ") +
      "رقم الهوية فريد في المنظومة كلها، فما ينفعش تعمل حساب تاني بنفس رقم الهوية هنا، " +
      "وما اتعملش أي حساب جديد. اختار اللي يناسبك:</p>" +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="gateNewAccount">' +
      "إنشاء حساب جديد ك" + ROLE_AR_INDEF[ROLE] + "</button></div>" +
      '<p class="rf-note">' + esc(newAccountNote()) + "</p>" +
      (actual && !isSup
        ? '<div class="rf-row"><a class="btn btn-outline" id="gateCorrectApp" ' +
          'style="text-align:center;text-decoration:none" href="' + roleEntryUrl(actual) + '">' +
          "الدخول بدوري الصحيح (" + ROLE_AR_INDEF[actual] + ") من نفس التطبيق</a></div>" +
          '<p class="rf-note">هنبدّل التبويب لدورك الصحيح في صفحة الدخول الواحدة، وسجّل برقم هويتك وكلمة سرك.</p>'
        : "") +
      '<div class="rf-row"><button type="button" class="btn btn-outline" id="gateOut">رجوع لصفحة الدخول</button></div></div>' +
      gateMushafCard());
    bindGateMushaf(g);
    g.querySelector("#gateOut").onclick = gateLogout;
    g.querySelector("#gateNewAccount").onclick = function () {
      var IL = window.MasarIdLink;
      try { localStorage.removeItem("masar_account_session_v1"); } catch (e) {}
      if (window.MasarOneAppGoogle) window.MasarOneAppGoogle.clearOneAppSession();
      var done = function () {
        location.replace("index.html?role=" + ROLE);
      };
      if (IL) IL.signOut(ROLE).then(done, done); else done();
    };
  }
  function mirrorAccountSession() {
    /* نفس جلسة الدخول برقم الهوية تُستخدم لمزامنة المشاريع والطلاب
       على الخادم، من غير دخول ثانٍ من الإعدادات. */
    var IL = window.MasarIdLink;
    var s = IL && IL.getSession(ROLE);
    if (!s || !s.access_token) return;
    try {
      localStorage.setItem("masar_account_session_v1", JSON.stringify({
        access_token: s.access_token, refresh_token: s.refresh_token || "",
        expires_at: Date.now() + 3600 * 1000,
        user: { id: s.user_id }, national_id: s.national_id || null
      }));
    } catch (e) {}
  }
  function enterApp() {
    hideGate();
    if (ROLE === "supervisor") { supView = "home"; supervisorPanel(); }
    else {
      /* أول ما المعلم يدخل تظهر واجهة التطبيق الأساسية (الرئيسية
         بمشاريعه)، والحلقات والطلاب من تبويب «طلابي». */
      closePanel();
      if (typeof window.go === "function") window.go("home");
      /* جلب بيانات المعلم من السيرفر على طول أول ما يدخل */
      if (ROLE === "teacher" && S() && S().prefetchTeacherData) S().prefetchTeacherData();
      window.scrollTo(0, 0);
    }
  }
  function gateLogout() {
    var IL = window.MasarIdLink;
    closePanel(); supPanelEl = null;
    supProfile = null; supData = null; supComplex = null; supCircle = null;
    if (window.__masarClearAllSessions) window.__masarClearAllSessions();
    try { localStorage.removeItem("masar_account_session_v1"); } catch (e) {}
    if (window.MasarOneAppGoogle) window.MasarOneAppGoogle.clearOneAppSession();
    var done = function () {
      if (window.__masarClearAllSessions) window.__masarClearAllSessions();
      location.replace("index.html?role=" + ROLE);
    };
    if (IL) IL.signOut(ROLE).then(done, done); else done();
  }
  function bridgeAccountSession(mode) {
    /* جلسة حساب حالية (دخول الإعدادات برقم الهوية) تُستخدم كما هي */
    var IL = window.MasarIdLink;
    var s = S() && S().session();
    var ilSess = IL.getSession(ROLE);
    if (mode === "server" && s && s.access_token &&
        (!ilSess || !ilSess.access_token || ilSess.user_id !== (s.user && s.user.id))) {
      try {
        localStorage.setItem("masar_il_session_" + ROLE, JSON.stringify({
          access_token: s.access_token, refresh_token: s.refresh_token || null,
          user_id: s.user && s.user.id,
          national_id: s.national_id || (ilSess && ilSess.national_id) || null
        }));
      } catch (e) {}
    }
  }
  function gateCheck() {
    var IL = window.MasarIdLink;
    if (!IL) return;
    gateShell('<div class="rf-card"><p class="rf-note">جاري التحقق من دخولك…</p></div>');
    IL.detect().then(function (mode) {
      bridgeAccountSession(mode);
      return (IL.ensureFresh ? IL.ensureFresh(ROLE) : Promise.resolve()).then(function () {
      if (!IL.getSession(ROLE)) { location.replace("index.html?role=" + ROLE); return; }
      return IL.myProfile(ROLE).then(function (p) {
        if (p && p.role === ROLE) { hideGate(); if (/[?&]enter=1/.test(location.search)) enterApp(); return; }
        if (p && p.role !== ROLE) return showGateWrong(p.role);
        /* جلسة خادم موجودة والنت مقطوع دلوقتي (الوضع اتكشف تجريبي):
           ما نقفلش التطبيق على صاحبه، وقسم الدور يتحقق أول ما النت يرجع. */
        var s = IL.getSession(ROLE);
        if (mode === "trial" && s && s.access_token) { hideGate(); return; }
        return showGateClaim();
      }).catch(function (e) {
        var s = IL.getSession(ROLE);
        if (s && s.access_token && e && e.code === "network") { hideGate(); return; }
        return IL.signOut(ROLE).then(function () {
          showGate("انتهت جلستك، ادخل تاني برقم هويتك وكلمة السر.");
        });
      });
      });
    }).catch(function () { location.replace("index.html?role=" + ROLE); });
  }
  /* «المصحف بس»: المصحف للقراءة فقط دون حساب، بلا تنقّل لبقية
     التطبيق، وزر رجوع واضح لصفحة الدخول. */
  function mushafOnly(backFn) {
    mushafBackFn = backFn || null;
    hideGate(); closePanel(); supPanelEl = null;
    document.body.classList.add("mushaf-only");
    if (ROLE === "student") document.body.classList.add("student-mushaf");
    var old = document.getElementById("mushafOnlyBar"); if (old) old.remove();
    var bar = document.createElement("div");
    bar.className = "mushaf-only-bar"; bar.id = "mushafOnlyBar";
    bar.innerHTML = "<span><b>المصحف بس</b> — قراءة فقط دون دخول</span>" +
      '<button type="button" class="btn btn-light" id="mushafOnlyBack">رجوع لصفحة الدخول</button>';
    document.body.appendChild(bar);
    bar.querySelector("#mushafOnlyBack").onclick = exitMushafOnly;
    if (typeof window.go === "function") window.go("mushaf");
    window.scrollTo(0, 0);
  }
  function exitMushafOnly() {
    document.body.classList.remove("mushaf-only");
    if (ROLE === "student") document.body.classList.remove("student-mushaf");
    var bar = document.getElementById("mushafOnlyBar"); if (bar) bar.remove();
    var back = mushafBackFn; mushafBackFn = null;
    if (back) back();
  }
  window.__masarMushafOnly = mushafOnly;
  window.__masarLoginGate = { show: showGate, check: gateCheck, logout: gateLogout };

  /* ---------- تشغيل ---------- */
  function init() {
    applyPrefs();
    pingFeatures();
    var timer = null;
    if (/[?&]mushaf=1/.test(location.search)) {
      /* «المصحف بس» من صفحة الدخول الواحدة: قراءة فقط،
         والرجوع لصفحة الدخول. */
      mushafOnly(function () { location.replace("index.html"); });
      return;
    }
    if (ROLE === "supervisor") { location.replace("index.html?role=teacher"); return; }
    if (ROLE === "teacher") {
      window.addEventListener("masar:logout", function () { gateLogout(); });
      gateCheck();
    }
    if (ROLE === "student") {
      /* خروج الطالب من الإعدادات/حسابي يمسح جلسته نهائيًا ويرجع لصفحة الدخول */
      window.addEventListener("masar:logout", function () { gateLogout(); });
    }
    var obs = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (ROLE === "teacher") augmentTeacher(); else if (ROLE === "student") augmentStudent(false);
      }, 250);
    });
    obs.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("masar:student", function () { setTimeout(function () { augmentStudent(true); }, 300); });
    if (ROLE === "teacher") setTimeout(augmentTeacher, 600);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.__masarRolesFeatures = { stats: stats, notesOf: notesOf, pingFeatures: pingFeatures, augmentTeacher: augmentTeacher, augmentStudent: augmentStudent, circlesPanel: circlesPanel, supervisorPanel: supervisorPanel };
})();
