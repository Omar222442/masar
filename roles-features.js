/* مسار 1.2 — ميزات المعلم والطالب.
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
  function lastSc(st) { var a = (st && st.schedules) || []; return a.length ? a[a.length - 1] : null; }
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
      serverEvent("masar_teacher_notify_student", { p_student_id: st.id, p_kind: "schedule", p_text: okText });
      pmsg(msgEl, okText + " ✓");
    }, function (e) { pmsg(msgEl, S().friendly(e), true); });
  }
  function teacherAction(act, staleSt) {
    /* بيانات حديثة دائمًا (ملاحظة/تقييم حُفظا للتو لا يضيعان) */
    S().listStudents().then(function (all) {
      var st = all.filter(function (x) { return x.id === staleSt.id; })[0] || staleSt;
      teacherActionFresh(act, st);
    }).catch(function () { teacherActionFresh(act, staleSt); });
  }
  function teacherActionFresh(act, st) {
    if (act === "archive") {
      var arch = !isArchived(st);
      S().archiveStudent(st, arch).then(function () {
        serverEvent("masar_teacher_archive_student", { p_student_id: st.id, p_archived: arch });
        refreshTeacher();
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
        '<div class="rf-card"><label class="rf-note">الجدول اللي هيتنسخ</label>' +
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
            if (copy.data && copy.data.marks) copy.data.marks = { checks: {}, evals: {} };
            if (copy.data) delete copy.data.notes;
            return S().setSchedules(st, (st.schedules || []).concat([copy])).then(function () {
              done++;
              serverEvent("masar_teacher_notify_student", { p_student_id: st.id, p_kind: "schedule", p_text: "وصلك جدول جديد من معلمك" });
            });
          });
        });
        pmsg(m, "جاري النسخ…");
        chain.then(function () { pmsg(m, "تم نسخ الجدول إلى " + done + " طالب ✓"); refreshTeacher(); },
          function (e) { pmsg(m, S().friendly(e), true); });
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

  /* حلقات المعلم عبر ربط رقم الهوية (المشرف/المجمعات):
     الدخول والتسجيل برقم هوية المعلم فقط، في خطوة واحدة. */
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
          p.querySelector(".rf-card").innerHTML =
            '<h3>الحساب ده مش حساب معلم</h3><p class="rf-note">الحساب مربوط بدور تاني في المنظومة. سجّل الخروج وادخل برقم هوية المعلم.</p>' +
            '<div class="rf-row"><button type="button" class="btn btn-outline" id="rfIlOut">تسجيل الخروج</button></div>';
          p.querySelector("#rfIlOut").onclick = function () {
            IL.signOut("teacher").then(function () { circlesPanel(); });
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
      '<p class="rf-note">المشرف بيضيف رقم هويتك على حلقتك الأول، وانت تسجل برقم هويتك فتلاقي حلقاتك جاهزة.</p>' +
      '<label class="rf-note">رقم هوية المعلم</label><input id="rfIlNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left">' +
      '<label class="rf-note">اسم المعلم (عند التسجيل أول مرة)</label><input id="rfIlName" autocomplete="off">' +
      '<label class="rf-note">كود التفعيل (لو المشرف سلّمه لك)</label><input id="rfIlAct" autocomplete="off">' +
      '<p class="rf-note">لو المشرف حط كود تفعيل لحلقتك، اكتبه هنا وانت بتسجل أول مرة. لو ما سلّمكش كود، سيبه فاضي.</p>' +
      '<label class="rf-note">كلمة السر</label><input id="rfIlPass" type="password" autocomplete="current-password">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfIlIn">دخول</button>' +
      '<button type="button" class="btn btn-outline" id="rfIlUp">تسجيل حساب معلم جديد</button></div>' +
      '<div class="rf-msg" id="rfIlMsg"></div>';
    function go(up) {
      var nid = p.querySelector("#rfIlNid").value,
          name = p.querySelector("#rfIlName").value,
          act = p.querySelector("#rfIlAct").value,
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
  }
  function circlesClaim(p) {
    /* استكمال فقط: جلسة موجودة ولسه ما اتربطتش برقم هوية */
    var IL = window.MasarIdLink;
    var sess = IL.getSession("teacher") || {};
    p.querySelector(".rf-card").innerHTML =
      "<h3>استكمال بيانات حسابك</h3>" +
      '<p class="rf-note">اكتب اسمك ورقم هويتك زي ما المشرف كتبه على حلقتك، وهتلاقي حلقاتك وطلابها جاهزين.</p>' +
      '<label class="rf-note">اسم المعلم</label><input id="rfIlName" autocomplete="off">' +
      '<label class="rf-note">رقم هوية المعلم</label><input id="rfIlNid" inputmode="numeric" autocomplete="off" dir="ltr" style="text-align:left" value="' + esc(sess.national_id || "") + '">' +
      '<label class="rf-note">كود التفعيل (لو المشرف سلّمه لك)</label><input id="rfIlAct" autocomplete="off">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfIlClaim">حفظ والدخول</button>' +
      '<button type="button" class="btn btn-outline" id="rfIlOut">تسجيل الخروج</button></div>' +
      '<div id="rfMigBox" style="display:none">' +
      '<p class="rf-note">رقم الهوية ده كان مربوط بحساب قديم. اكتب كلمة سر حسابك القديم عشان ننقل حسابك وبياناتك لرقم هويتك.</p>' +
      '<label class="rf-note">كلمة سر الحساب القديم</label><input id="rfOldPass" type="password" autocomplete="current-password">' +
      '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfMigGo">نقل حسابي القديم</button></div></div>' +
      '<div class="rf-msg" id="rfIlMsg"></div>';
    p.querySelector("#rfIlClaim").onclick = function () {
      IL.claimProfile("teacher", p.querySelector("#rfIlNid").value,
          p.querySelector("#rfIlName").value, p.querySelector("#rfIlAct").value)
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
      IL.signOut("teacher").then(function () { circlesPanel(); });
    };
  }
  function circlesView(p, ov, mode) {
    var circles = ov.circles || [];
    var html = (rfNotice ? '<div class="rf-card"><p class="rf-msg">' + esc(rfNotice) + "</p></div>" : "") +
      '<div class="rf-card"><h3>' + esc(ov.profile.name || "المعلم") + '</h3>' +
      '<p class="rf-note">رقم الهوية: <span dir="ltr">' + esc(ov.profile.national_id) + "</span>" +
      (mode === "trial" ? " — وضع تجريبي محلي" : "") + "</p>" +
      '<div class="rf-row"><button type="button" class="btn btn-outline" id="rfIlLogout">تسجيل الخروج من حلقاتي</button></div></div>';
    if (!circles.length) html += '<div class="rf-card"><p class="rf-note">لا توجد حلقات مربوطة برقم هويتك بعد. المشرف ينشئ الحلقة ويكتب رقم هويتك عليها.</p></div>';
    circles.forEach(function (c) {
      html += '<div class="rf-card"><h3>' + esc(c.name) + "</h3>" +
        '<p class="rf-note">' + (c.complex_name ? "المجمع: " + esc(c.complex_name) + " — " : "") +
        (c.supervisor_name ? "المشرف: " + esc(c.supervisor_name) + " — " : "") + c.students.length + " طالب</p>" +
        (c.students.length ? '<ul class="rf-notes">' + c.students.map(function (st) { return "<li>" + esc(st.name) + ' — <span dir="ltr">' + esc(st.national_id) + "</span></li>"; }).join("") + "</ul>" : '<p class="rf-note">لا يوجد طلاب في الحلقة بعد.</p>') +
        "</div>";
    });
    if (circles.length) {
      html += '<div class="rf-card"><h3>إضافة طالب برقم هويته داخل حلقة</h3>' +
        '<label class="rf-note">الحلقة</label><select id="rfCircleSel">' +
        circles.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>"; }).join("") + "</select>" +
        '<label class="rf-note">اسم الطالب</label><input id="rfCircleStuName">' +
        '<label class="rf-note">رقم هوية الطالب</label><input id="rfCircleStuNid" inputmode="numeric">' +
        '<label class="rf-note">رمز سري ٦ أرقام</label><input id="rfCircleStuSecret" inputmode="numeric" maxlength="6">' +
        '<div class="rf-row"><button type="button" class="btn btn-primary" id="rfCircleAdd">إضافة الطالب للحلقة</button></div>' +
        '<div class="rf-msg" id="rfCircleMsg"></div></div>';
    }
    p.querySelector(".rf-wrap").innerHTML = '<div class="rf-head"><h2>حلقاتي</h2><button type="button" class="btn btn-outline" id="rfClose2">رجوع</button></div>' + html;
    rfNotice = "";
    p.querySelector("#rfClose2").onclick = closePanel;
    var lo = p.querySelector("#rfIlLogout");
    if (lo) lo.onclick = function () {
      window.MasarIdLink.signOut("teacher").then(function () { circlesPanel(); });
    };
    var add = p.querySelector("#rfCircleAdd");
    if (add) add.onclick = function () {
      window.MasarIdLink.addStudentToCircle(
        p.querySelector("#rfCircleSel").value, p.querySelector("#rfCircleStuName").value,
        p.querySelector("#rfCircleStuNid").value, p.querySelector("#rfCircleStuSecret").value)
        .then(function () { pmsg(p.querySelector("#rfCircleMsg"), "تمت إضافة الطالب للحلقة ✓"); circlesPanel(); refreshTeacher(); })
        .catch(function (e) { pmsg(p.querySelector("#rfCircleMsg"), window.MasarIdLink.errAr(e), true); });
    };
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
      try { new Notification("مسار للطالب", { body: "وصلك جدول جديد أو تعديل على درسك من معلمك" }); } catch (e) {}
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

  /* ---------- تشغيل ---------- */
  function init() {
    applyPrefs();
    pingFeatures();
    var timer = null;
    var obs = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (ROLE === "teacher") augmentTeacher(); else augmentStudent(false);
      }, 250);
    });
    obs.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("masar:student", function () { setTimeout(function () { augmentStudent(true); }, 300); });
    if (ROLE === "teacher") setTimeout(augmentTeacher, 600);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.__masarRolesFeatures = { stats: stats, notesOf: notesOf, pingFeatures: pingFeatures, augmentTeacher: augmentTeacher, augmentStudent: augmentStudent };
})();
