/* مسار — الشيخ والطالب (تجريبي): زر «الطلاب» للشيخ ودخول الطالب برقم الهوية والرمز.
   السيرفر Supabase (masar-server.sql). إن لم يُفعَّل بعد، يعمل وضع تجريبي محلي
   على نفس الجهاز بنفس القواعد: هوية فريدة، رمز مشفّر، إيقاف بعد 5 محاولات. */
(function () {
  "use strict";
  /* فصل كامل: الشيخ على teacher.html (أو الرئيسية) والطالب على student.html لوحده */
  var PAGE = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var ONEAPP_ENTRY = !!window.MASAR_ONEAPP_ENTRY;
  var ROLE_PARAM = new URLSearchParams(location.search).get("role");
  /* التطبيق الواحد: صفحة الدخول الواحدة (index.html) هي المدخل،
     وأقسام الأدوار داخلية. لا تحويلات بين تطبيقات منفصلة. */
  var IS_STUDENT = window.MASAR_APP_MODE === "student" || PAGE === "student.html";
  var IS_SUPERVISOR = window.MASAR_APP_MODE === "supervisor" || PAGE === "supervisor.html";
  var CFG = window.MASAR_ACCOUNT_CONFIG || {};
  var URL_ = (CFG.supabaseUrl || "").replace(/\/+$/, ""), KEY = CFG.supabaseAnonKey || "";
  var LKEY = "masar_students_local_v1", SKEY = "masar_account_session_v1", STUKEY = "masar_student_session_v1";
  var serverReady = null; // null=غير معروف، true/false
  function ls(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function session() {
    var s = ls(SKEY, null);
    var IL = window.MasarIdLink, il = IL && IL.getSession && IL.getSession("teacher");
    if (il && il.access_token && (!s || s.access_token !== il.access_token))
      s = { access_token: il.access_token, refresh_token: il.refresh_token || null,
            expires_at: il.expires_at || null, user: { id: il.user_id }, national_id: il.national_id };
    return s;
  }
  function teacherId() { var s = session(); return (s && ((s.user && s.user.id) || s.national_id)) || "demo-teacher"; }
  function sha(t) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode("masar:" + t)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
    });
  }
  function api(path, opts, token) {
    opts = opts || {};
    return fetch(URL_ + path, {
      method: opts.method || "GET",
      headers: { apikey: KEY, Authorization: "Bearer " + (token || KEY), "Content-Type": "application/json", Prefer: "return=representation" },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        if (!r.ok) { var e = new Error((j && (j.message || j.hint)) || t || r.status); e.status = r.status; e.code = j && j.code; throw e; }
        return j;
      });
    });
  }
  function isMissing(e) { return e && (e.status === 404 || e.code === "PGRST202" || e.code === "PGRST205" || /could not find/i.test(e.message || "")); }
  function friendly(e) {
    var m = String((e && e.message) || e || "");
    if (/national_id_taken/.test(m)) return "رقم الهوية ده مسجل لطالب تاني، الرقم ما يتكررش.";
    if (/secret_must_be_6/.test(m)) return "الرمز السري لازم يكون 6 أرقام.";
    if (/invalid_credentials/.test(m)) return "رقم الهوية أو الرمز السري غير صحيح.";
    if (/locked/.test(m)) return "الحساب موقوف مؤقتًا بعد محاولات غلط كتير، جرّب بعد 15 دقيقة.";
    if (/secret_change_unavailable/.test(m)) return "تغيير الرمز السري من عندك لسه ما اتفعّلش على الخادم. كلم معلمك يغيّره لك دلوقتي.";
    if (/not_signed_in/.test(m)) return "سجّل دخولك بحساب الشيخ الأول، عشان البيانات تتسجل على السيرفر وتوصل للطالب.";
    if (/server_unavailable/.test(m)) return "السيرفر مش متاح دلوقتي، فما اتسجلش حاجة. تأكد من النت وحاول تاني.";
    if (/failed to fetch|network/i.test(m)) return "لا يوجد اتصال بالإنترنت، حاول مرة أخرى.";
    return "حدث خطأ، حاول مرة أخرى.";
  }

  /* وضع التجربة المحلي صريح فقط (?trial=1): غير كده مصدر بيانات
     الشيخ والطالب هو السيرفر حصرًا، ولا رجوع صامت لبيانات محلية. */
  function trialMode() {
    if (/[?&]trial=1/.test(location.search)) return true;
    try { return localStorage.getItem("masar_il_force_trial") === "1"; } catch (e) { return false; }
  }
  function cloneJson(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  /* جدول واحد يلتقوا عليه الشيخ والطالب: أي جداول متراكمة عند الطالب
     (اتبعت الجدول مرتين مثلًا) تندمج في أحدث جدول مع حفظ الصح
     والتقييم والملاحظات من كل النسخ، فلا تضيع علامة بصمت. */
  function mergeSchedules(list) {
    if (!Array.isArray(list) || !list.length) return [];
    if (list.length === 1) return [cloneJson(list[0])];
    var base = cloneJson(list[list.length - 1]);
    base.data = base.data || {};
    base.data.marks = base.data.marks || { checks: {}, evals: {} };
    base.data.marks.checks = base.data.marks.checks || {};
    base.data.marks.evals = base.data.marks.evals || {};
    base.data.notes = base.data.notes || {};
    function ajzaOf(sc) {
      var d = (sc && sc.data) || {};
      return d.ajzaReview || (sc && sc.multitrack) || null;
    }
    var baseAjza = ajzaOf(base);
    list.forEach(function (sc) {
      var d = (sc && sc.data) || {}, marks = d.marks || sc.marks || {};
      var checks = marks.checks || {}, evals = marks.evals || {};
      Object.keys(checks).forEach(function (i) {
        var row = checks[i]; if (!row || typeof row !== "object") return;
        base.data.marks.checks[i] = base.data.marks.checks[i] || {};
        Object.keys(row).forEach(function (k) { if (row[k]) base.data.marks.checks[i][k] = true; });
      });
      Object.keys(evals).forEach(function (i) { if (evals[i]) base.data.marks.evals[i] = evals[i]; });
      var notes = d.notes || sc.notes || {};
      Object.keys(notes).forEach(function (i) { if (notes[i]) base.data.notes[i] = notes[i]; });
      var aj = ajzaOf(sc);
      if (aj && (aj.marks || aj.ratings)) {
        if (!baseAjza) { baseAjza = cloneJson(aj); }
        baseAjza.marks = baseAjza.marks || {}; baseAjza.ratings = baseAjza.ratings || {};
        Object.keys(aj.marks || {}).forEach(function (k) { if (aj.marks[k]) baseAjza.marks[k] = true; });
        Object.keys(aj.ratings || {}).forEach(function (k) { if (aj.ratings[k]) baseAjza.ratings[k] = aj.ratings[k]; });
      }
    });
    if (baseAjza) {
      base.data.ajzaReview = cloneJson(baseAjza);
      base.multitrack = cloneJson(baseAjza);
    }
    return [base];
  }
  function normalizeStudent(st) {
    if (st && Array.isArray(st.schedules) && st.schedules.length > 1)
      st.schedules = mergeSchedules(st.schedules);
    return st;
  }
  /* حفظ/جلب الشيخ من السيرفر حصرًا خارج وضع التجربة الصريح */
  function requireServer() {
    if (trialMode()) return null;
    var s = session();
    if (!s || !s.access_token) return new Error("not_signed_in");
    if (serverReady === false) return new Error("server_unavailable");
    return null;
  }
  function withTeacherAuth(call) {
    var s = session();
    return call(s.access_token).catch(function (e) {
      if (e && e.status === 401 && window.MasarIdLink && window.MasarIdLink.refreshSession)
        return window.MasarIdLink.refreshSession("teacher").then(function (ns) {
          save(SKEY, { access_token: ns.access_token, refresh_token: ns.refresh_token,
            expires_at: ns.expires_at, user: { id: ns.user_id }, national_id: ns.national_id });
          return call(ns.access_token);
        });
      throw e;
    });
  }

  /* ---------- طبقة البيانات ---------- */
  function localAll() { return ls(LKEY, []); }
  function localSave(a) { save(LKEY, a); }
  function pub(s) { return { id: s.id, name: s.name, national_id: s.national_id, schedules: mergeSchedules(s.schedules || []),
      circle_id: s.circle_id || null, circle_name: s.circle_name || "", teacher_name: s.teacher_name || "",
      teacher_national_id: s.teacher_national_id || "", archived_at: s.archived_at || null }; }

  function listStudents() {
    var s = session();
    if (!trialMode() && s && s.access_token) {
      /* أعمدة الربط/الأرشيف إن وُجدت على الخادم، وإلا رجوع آمن للأساسية */
      var q = function (tok, cols) {
        return api("/rest/v1/masar_students?select=" + cols + "&order=created_at.asc", {}, tok);
      };
      return withTeacherAuth(function (tok) {
        return q(tok, "id,name,national_id,schedules,circle_id,teacher_national_id,archived_at")
          .catch(function (e) {
            if (e && (e.code === "42703" || /column/i.test(e.message || "")))
              return q(tok, "id,name,national_id,schedules");
            throw e;
          });
      }).then(function (rows) { serverReady = true; return rows.map(normalizeStudent); })
        .catch(function (e) { if (isMissing(e)) serverReady = false; throw e; });
    }
    if (!trialMode()) return Promise.reject(new Error("not_signed_in"));
    return Promise.resolve(localList());
  }
  function localList() { return localAll().filter(function (x) { return x.teacher_id === teacherId(); }).map(pub); }

  function addStudent(name, nid, secret) {
    var s = session();
    if (!trialMode()) {
      var err = requireServer(); if (err) return Promise.reject(err);
      return withTeacherAuth(function (tok) {
        return api("/rest/v1/rpc/masar_add_student", { method: "POST", body: { p_name: name, p_national_id: nid, p_secret: secret } }, tok);
      }).then(function (r) { serverReady = true; return normalizeStudent(r); })
        .catch(function (e) { if (isMissing(e)) serverReady = false; throw e; });
    }
    return localAdd(name, nid, secret);
  }
  function localAdd(name, nid, secret) {
    var all = localAll();
    if (all.some(function (x) { return x.national_id === nid; })) return Promise.reject(new Error("national_id_taken"));
    return sha(secret).then(function (h) {
      var st = { id: "st" + Date.now(), teacher_id: teacherId(), name: name, national_id: nid, secret_hash: h, schedules: [], failed: 0, locked_until: 0 };
      all.push(st); localSave(all); return pub(st);
    });
  }
  function setSchedules(student, schedules) {
    /* نقطة الحفظ الوحيدة: دائمًا جدول واحد مدموج، على السيرفر أولًا */
    schedules = mergeSchedules(schedules || []);
    if (!trialMode()) {
      var err = requireServer(); if (err) return Promise.reject(err);
      return withTeacherAuth(function (tok) {
        return api("/rest/v1/rpc/masar_set_student_schedules", { method: "POST", body: { p_student_id: student.id, p_schedules: schedules } }, tok);
      }).then(function (r) { serverReady = true; return r; })
        .catch(function (e) { if (isMissing(e)) serverReady = false; throw e; });
    }
    var all = localAll(), st = all.find(function (x) { return x.id === student.id; });
    if (!st) {
      var tr = trialStudent(student.national_id);
      if (tr) { tr.st.schedules = schedules; trialSave(tr.d); return Promise.resolve(trialPub(tr.d, tr.st)); }
      return Promise.reject(new Error("student_not_found"));
    }
    st.schedules = schedules; localSave(all); return Promise.resolve(pub(st));
  }
  /* الطالب نسي الرمز؟ الشيخ صاحب الطالب هو اللي يغيّره، والقديم ما يشتغلش */
  function changeStudentSecret(student, secret) {
    if (!/^[0-9]{6}$/.test(secret)) return Promise.reject(new Error("secret_must_be_6_digits"));
    if (!trialMode()) {
      var err = requireServer(); if (err) return Promise.reject(err);
      return withTeacherAuth(function (tok) {
        return api("/rest/v1/rpc/masar_change_student_secret", { method: "POST", body: { p_student_id: student.id, p_secret: secret } }, tok);
      });
    }
    var all = localAll(), st = all.find(function (x) { return x.id === student.id && x.teacher_id === teacherId(); });
    if (!st) return Promise.reject(new Error("student_not_found"));
    return sha(secret).then(function (h) {
      st.secret_hash = h; st.failed = 0; st.locked_until = 0; localSave(all); return pub(st);
    });
  }
  function deleteStudent(student) {
    if (!trialMode()) {
      var err = requireServer(); if (err) return Promise.reject(err);
      return withTeacherAuth(function (tok) {
        return api("/rest/v1/masar_students?id=eq." + encodeURIComponent(student.id), { method: "DELETE" }, tok);
      });
    }
    localSave(localAll().filter(function (x) { return x.id !== student.id; }));
    return Promise.resolve();
  }
  /* أرشفة طالب دون مسح بياناته: على الخادم عبر RPC الميزات إن فُعّلت،
     وإلا محليًا على الجهاز (البيانات والجداول تبقى كما هي). */
  function archiveStudent(student, archived) {
    if (!trialMode()) {
      var err = requireServer(); if (err) return Promise.reject(err);
      return withTeacherAuth(function (tok) {
        return api("/rest/v1/rpc/masar_teacher_archive_student", { method: "POST",
          body: { p_student_id: student.id, p_archived: !!archived } }, tok);
      });
    }
    return localArchive(student, archived);
  }
  function localArchive(student, archived) {
    var all = localAll(), st = all.find(function (x) { return x.id === student.id; });
    if (st) { st.archived_at = archived ? new Date().toISOString() : null; localSave(all); }
    var key = "masar_archived_local_v1", ids = ls(key, []);
    ids = ids.filter(function (x) { return x !== student.id; });
    if (archived) ids.push(student.id);
    save(key, ids);
    return Promise.resolve({ id: student.id, archived_at: archived ? new Date().toISOString() : null, local: true });
  }
  function archivedLocalIds() { return ls("masar_archived_local_v1", []); }
  /* نسخة احتياطية للطلاب: تنزيل ملف بالبيانات والجداول واسترجاعه.
     الرمز في الملف مشفّر زي ما هو متخزن، مش مكتوب صريح. */
  function backupStudents() {
    if (!trialMode()) {
      var err = requireServer(); if (err) return Promise.reject(err);
      return withTeacherAuth(function (tok) {
        return api("/rest/v1/masar_students?select=name,national_id,secret_hash,schedules&order=created_at.asc", {}, tok);
      });
    }
    return Promise.resolve(localAll().filter(function (x) { return x.teacher_id === teacherId(); })
      .map(function (x) { return { name: x.name, national_id: x.national_id, secret_hash: x.secret_hash, schedules: x.schedules || [] }; }));
  }
  function restoreStudents(rows) {
    var s = session();
    if (!trialMode()) {
      var err = requireServer(); if (err) return Promise.reject(err);
    }
    if (!trialMode() && s && s.access_token) {
      var done = 0, skipped = 0, chain = Promise.resolve();
      rows.forEach(function (r) {
        chain = chain.then(function () {
          return api("/rest/v1/rpc/masar_restore_student", { method: "POST", body: { p_name: r.name, p_national_id: r.national_id, p_secret_hash: r.secret_hash || "", p_schedules: mergeSchedules(r.schedules || []) } }, s.access_token)
            .then(function () { done++; }, function () { skipped++; });
        });
      });
      return chain.then(function () { return { done: done, skipped: skipped }; });
    }
    var all = localAll(), done2 = 0, skipped2 = 0, jobs = [];
    rows.forEach(function (r) {
      var prep = r.secret_hash ? Promise.resolve(r.secret_hash)
        : (/^[0-9]{6}$/.test(r.secret || "") ? sha(r.secret) : Promise.resolve(""));
      jobs.push(prep.then(function (h) {
        if (!r.name || !r.national_id || !h) { skipped2++; return; }
        var ex = all.find(function (x) { return x.national_id === String(r.national_id); });
        if (ex && ex.teacher_id !== teacherId()) { skipped2++; return; }
        if (ex) { ex.name = r.name; ex.secret_hash = h; ex.schedules = r.schedules || []; ex.failed = 0; ex.locked_until = 0; }
        else all.push({ id: "st" + Date.now() + Math.floor(Math.random() * 1e6), teacher_id: teacherId(), name: r.name, national_id: String(r.national_id), secret_hash: h, schedules: r.schedules || [], failed: 0, locked_until: 0 });
        done2++;
      }));
    });
    return Promise.all(jobs).then(function () { localSave(all); return { done: done2, skipped: skipped2 }; });
  }
  function studentLogin(nid, secret) {
    if (trialMode()) return localLogin(nid, secret);
    /* الطالب يجيب جدوله من السيرفر حصرًا: لا نسخة محلية ولا بيانات مصنوعة */
    return api("/rest/v1/rpc/masar_student_login", { method: "POST", body: { p_national_id: nid, p_secret: secret } })
      .then(function (r) {
        serverReady = true;
        if (r && r.error) throw new Error(r.error);
        return normalizeStudent(r);
      })
      .catch(function (e) { if (isMissing(e)) serverReady = false; throw e; });
  }
  /* وضع التجربة المحلي: الطالب اللي المعلم ضافه داخل حلقة محفوظ في
     قاعدة التجربة المشتركة على الجهاز، فيدخل منها برقم هويته. */
  function trialHash(t) {
    var h = 5381; t = String(t);
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return "h" + h.toString(36);
  }
  function trialDb() { return ls("masar_idlink_trial_db_v1", null); }
  function trialStudent(nid) {
    var d = trialDb();
    if (!d || !Array.isArray(d.students)) return null;
    var st = d.students.find(function (x) { return x.national_id === nid; });
    return st ? { d: d, st: st } : null;
  }
  function trialSave(d) { save("masar_idlink_trial_db_v1", d); }
  function trialPub(d, st) {
    var c = (d.circles || []).find(function (x) { return x.id === st.circle_id; });
    var tp = (d.profiles || []).find(function (x) {
      return x.national_id === st.teacher_national_id && x.role === "teacher";
    });
    var out = pub(st);
    out.circle_name = c ? c.name : "";
    out.teacher_name = tp ? tp.name : "";
    return out;
  }
  function localLogin(nid, secret) {
    var all = localAll(), st = all.find(function (x) { return x.national_id === nid; });
    if (!st) {
      var tr = trialStudent(nid);
      if (!tr) return Promise.reject(new Error("invalid_credentials"));
      var tst = tr.st;
      if (tst.lockedUntil && tst.lockedUntil > Date.now()) return Promise.reject(new Error("locked"));
      if (tst.secret !== trialHash(secret)) {
        tst.failed = (tst.failed || 0) + 1;
        if (tst.failed >= 5) tst.lockedUntil = Date.now() + 15 * 60 * 1000;
        trialSave(tr.d);
        return Promise.reject(new Error(tst.lockedUntil > Date.now() ? "locked" : "invalid_credentials"));
      }
      tst.failed = 0; tst.lockedUntil = null; trialSave(tr.d);
      return Promise.resolve(trialPub(tr.d, tst));
    }
    if (st.locked_until && st.locked_until > Date.now()) return Promise.reject(new Error("locked"));
    return sha(secret).then(function (h) {
      if (h !== st.secret_hash) {
        st.failed = (st.failed || 0) + 1;
        if (st.failed >= 5) st.locked_until = Date.now() + 15 * 60 * 1000;
        localSave(all);
        throw new Error(st.locked_until > Date.now() ? "locked" : "invalid_credentials");
      }
      st.failed = 0; st.locked_until = 0; localSave(all); return pub(st);
    });
  }

  /* كشف اختلاف الدور في تطبيق الطالب: لو رقم الهوية وكلمة السر
     بتوع حساب معلم/مشرف، نقول له ده حساب معلم/مشرف ونعرض
     اختيارين، من غير إنشاء حساب طالب بنفس رقم الهوية (الرقم
     فريد) ومن غير كشف الدور إلا بعد إثبات كلمة السر الصحيحة.
     قبل تشغيل SQL التلميح على الخادم: تدهور آمن للرسالة العامة،
     والتجربة المحلية تكشف من قاعدة التجربة على الجهاز. */
  function roleHintStudent(nid, credential) {
    nid = String(nid || "").trim().toLowerCase();
    credential = String(credential || "");
    function trialHint() {
      var d = trialDb();
      if (!d || !Array.isArray(d.profiles)) return null;
      var prof = d.profiles.find(function (x) { return x.national_id === nid; });
      if (!prof) return null;
      var acc = (d.accounts || []).find(function (x) { return x.id === prof.user_id; });
      return (acc && acc.pass === trialHash(credential)) ? prof.role : null;
    }
    if (!URL_ || !KEY || /[?&]trial=1/.test(location.search))
      return Promise.resolve(trialHint());
    return api("/rest/v1/rpc/masar_role_hint",
        { method: "POST", body: { p_national_id: nid, p_credential: credential } })
      .then(function (r) { return (r && r.role) || trialHint(); })
      .catch(function () { return trialHint(); });
  }

  /* الطالب يغيّر رمزه السري بنفسه برقم هويته والرمز القديم.
     قبل تفعيل الخادم (الدالة غير موجودة): رسالة واضحة وتدهور
     آمن، من غير تغيير محلي وهمي لطالب على الخادم. */
  function studentChangeOwnSecret(nid, oldSecret, newSecret) {
    nid = String(nid || "").trim();
    oldSecret = String(oldSecret || "").trim();
    newSecret = String(newSecret || "").trim();
    if (!/^[0-9]{6}$/.test(newSecret)) return Promise.reject(new Error("secret_must_be_6_digits"));
    if (!trialMode()) {
      return api("/rest/v1/rpc/masar_student_change_secret", {
        method: "POST",
        body: { p_national_id: nid, p_old_secret: oldSecret, p_new_secret: newSecret }
      }).then(function (r) {
        serverReady = true;
        if (r && r.error) throw new Error(r.error);
        return r;
      }).catch(function (e) {
        if (isMissing(e)) throw new Error("secret_change_unavailable");
        throw e;
      });
    }
    return localChangeOwnSecret(nid, oldSecret, newSecret);
  }
  function localChangeOwnSecret(nid, oldSecret, newSecret) {
    var all = localAll(), st = all.find(function (x) { return x.national_id === nid; });
    if (!st) {
      var tr = trialStudent(nid);
      if (!tr) return Promise.reject(new Error("secret_change_unavailable"));
      var tst = tr.st;
      if (tst.lockedUntil && tst.lockedUntil > Date.now()) return Promise.reject(new Error("locked"));
      if (tst.secret !== trialHash(oldSecret)) {
        tst.failed = (tst.failed || 0) + 1;
        if (tst.failed >= 5) tst.lockedUntil = Date.now() + 15 * 60 * 1000;
        trialSave(tr.d);
        return Promise.reject(new Error(tst.lockedUntil > Date.now() ? "locked" : "invalid_credentials"));
      }
      tst.secret = trialHash(newSecret); tst.failed = 0; tst.lockedUntil = null;
      trialSave(tr.d);
      return Promise.resolve(trialPub(tr.d, tst));
    }
    if (st.locked_until && st.locked_until > Date.now()) return Promise.reject(new Error("locked"));
    return sha(oldSecret).then(function (h) {
      if (h !== st.secret_hash) {
        st.failed = (st.failed || 0) + 1;
        if (st.failed >= 5) st.locked_until = Date.now() + 15 * 60 * 1000;
        localSave(all);
        throw new Error(st.locked_until > Date.now() ? "locked" : "invalid_credentials");
      }
      return sha(newSecret).then(function (h2) {
        st.secret_hash = h2; st.failed = 0; st.locked_until = 0; localSave(all);
        return pub(st);
      });
    });
  }

  /* ---------- الواجهة ---------- */
  var style = document.createElement("style");
  style.textContent =
    ".stu-overlay{position:fixed;inset:0;z-index:9000;background:#f7f1e1;overflow:auto;padding:16px 14px 90px}" +
    ".stu-wrap{max-width:640px;margin:0 auto}.stu-head{display:flex;align-items:center;gap:10px;margin:6px 0 14px}" +
    ".stu-head h2{margin:0;color:#5c3d2e;flex:1}.stu-card{background:#fffdf6;border:1px solid #e3d3a8;border-radius:16px;padding:16px;margin:0 0 12px}" +
    ".stu-card input,.stu-card select{width:100%;box-sizing:border-box;padding:11px 12px;margin:6px 0;border:1px solid #d8c9a3;border-radius:10px;background:#fff;font:inherit}" +
    ".stu-row{display:flex;gap:8px;flex-wrap:wrap}.stu-row .btn{flex:1;min-width:120px}" +
    ".stu-msg{font-size:.88rem;font-weight:700;margin:8px 0}.stu-err{color:#a33}.stu-ok{color:#2e7d32}" +
    ".stu-note{font-size:.82rem;color:#7a6a4f;line-height:1.8}.stu-sched{border-top:1px dashed #d8c9a3;padding:10px 0}" +
    /* الطالب: الجدول للعرض فقط — لا أزرار تعديل/حفظ/طباعة ولا شريط أشكال الجدول */
    "body.student-readonly .preview-toolbar,body.student-readonly #lxPanel,body.student-readonly .control-panel," +
    "body.student-readonly .mt-toolbar,body.student-readonly #mtTracks,body.student-readonly #btnPrint,body.student-readonly #hdrLeft{display:none !important}" +
    /* الصح ظاهر كما وضعه الشيخ، لكن الطالب لا يضعه ولا يشيله، والتقييم للعرض فقط */
    "body.student-readonly .chk-box{pointer-events:none !important;cursor:default !important}" +
    "body.student-readonly .eval-sel,body.student-readonly .mt-rating-sel{display:none !important}" +
    "body.student-readonly .eval-print,body.student-readonly .mt-rating-print{display:inline !important}" +
    "body.student-app #btnNewProj,body.student-app #btnNewProj2,body.student-app .mt-entry,body.student-app [data-template],body.student-app #autoChoiceOv,body.student-app #autoUploadOv{display:none !important}" +
    "body.student-app #bottomNav,body.student-app #hdrRight,body.student-app #hdrLeft,body.student-app #hdrBack{display:none !important}" +
    "body.student-app [data-s=\"home\"],body.student-app [data-s=\"projects\"],body.student-app [data-s=\"settings\"],body.student-app [data-s=\"mushaf\"]{display:none !important}" +
    ".stu-teacher-bar{position:fixed;inset-inline:12px;bottom:12px;z-index:9500;background:#5c3d2e;color:#fff8e7;" +
    "border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;box-shadow:0 6px 24px rgba(0,0,0,.25)}" +
    ".stu-teacher-bar span{flex:1;font-weight:700;font-size:.9rem}" +
    /* رأس جدول الطالب: واضح ومحاذى في النص، من غير قص من اليمين ولا بيانات حساب الشيخ عند الطالب */
    "body.student-app #acctChip{display:none !important}" +
    "body.student-readonly,body.teacher-viewing-student{overflow-x:hidden !important}" +
    "body.student-readonly .app-header,body.teacher-viewing-student .app-header{box-sizing:border-box;width:100%;max-width:100vw}" +
    "body.student-readonly .hdr-brand,body.teacher-viewing-student .hdr-brand{min-width:0;max-width:100%}" +
    "body.student-readonly .hdr-brand h1,body.teacher-viewing-student .hdr-brand h1,body.student-readonly .hdr-brand p,body.teacher-viewing-student .hdr-brand p{text-align:center;overflow-wrap:break-word}" +
    "body.student-readonly #screen-editor,body.teacher-viewing-student #screen-editor{box-sizing:border-box;width:100%;max-width:100vw;overflow-x:hidden}" +
    "body.student-readonly .preview-pane,body.teacher-viewing-student .preview-pane{box-sizing:border-box;width:100%;max-width:100%;overflow-x:hidden;padding-bottom:96px}" +
    "body.student-readonly .sheet-scaler,body.teacher-viewing-student .sheet-scaler{box-sizing:border-box;width:100%;max-width:100%}" +
    ".stu-schedule-head{box-sizing:border-box;width:100%;max-width:720px;margin:0 auto 12px;background:#fffdf6;border:1.5px solid #c9a227;border-radius:16px;padding:14px 16px;text-align:center;color:#5c3d2e}" +
    ".stu-schedule-head .stu-student-name{font-size:1.35rem;font-weight:800;line-height:1.5;overflow-wrap:break-word}" +
    ".stu-schedule-head .stu-student-meta{font-size:.92rem;color:#7a6a4f;line-height:1.9;overflow-wrap:break-word}" +
    "#mtInlinePlan{box-sizing:border-box;width:100%;max-width:100%;margin-top:22px}" +
    "#mtInlinePlan .mt-plan-title{text-align:center}" +
    /* أزرار الرأس مخفية عند الطالب: العنوان ياخد العرض كله في النص من غير زحزحة ولا قص */
    "body.student-app .app-header{grid-template-columns:1fr !important;box-sizing:border-box;width:100%;max-width:100vw}" +
    "body.student-app .hdr-brand{width:100%;max-width:100%;justify-content:center;text-align:center}" +
    "body.student-app .hdr-brand>div{min-width:0;max-width:100%}" +
    "body.student-app .hdr-brand h1,body.student-app .hdr-brand p{text-align:center;overflow-wrap:break-word}" +
    /* الشيخ وهو بيعرض جدول الطالب: يوصل للجدول والصح علطول من غير شريط أشكال */
    "body.teacher-viewing-student #lxPanel{display:none !important}" +
    ".acct-chip{max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;text-align:center}" +
    /* إظهار/إخفاء الجدولين عند الطالب بقرار الشيخ، البيانات تفضل محفوظة */
    "body.hide-main-table .preview-pane>.sheet-scaler,body.hide-main-table .preview-pane>.preview-toolbar{display:none !important}" +
    "body.hide-ajza-table #mtInlinePlan{display:none !important}" +
    ".stu-vis{margin-top:10px;border-top:1px dashed #d8c9a3;padding-top:8px}" +
    ".stu-vis-row{display:flex;align-items:center;gap:10px;padding:7px 2px;font-weight:800;color:#5c3d2e}" +
    ".stu-vis-row>span:first-child{flex:1;text-align:right}" +
    ".stu-switch{position:relative;width:52px;height:30px;flex:none}" +
    ".stu-switch input{opacity:0;width:100%;height:100%;margin:0;position:absolute;inset:0;cursor:pointer;z-index:2}" +
    ".stu-switch i{position:absolute;inset:0;background:#cbbd97;border-radius:999px;transition:.2s}" +
    ".stu-switch i:before{content:'';position:absolute;top:3px;inset-inline-start:3px;width:24px;height:24px;background:#fff;border-radius:50%;transition:.2s;box-shadow:0 1px 4px rgba(0,0,0,.25)}" +
    ".stu-switch input:checked+i{background:#5c3d2e}" +
    ".stu-switch input:checked+i:before{transform:translateX(-22px)}" +
    /* صفحة تعديل جدول الطالب: لوحة التعديل ظاهرة والجدولان تحت بعض في نفس الصفحة */
    "body.teacher-editing-student .control-panel{display:block !important}" +
    "body.teacher-editing-student .app-layout{display:flex !important;flex-direction:column}" +
    "body.teacher-editing-student .preview-pane{order:-1;width:100%}" +
    "body.teacher-editing-student .control-panel{order:2;width:100%;box-sizing:border-box}" +
    "body.student-readonly #mtInlinePanel,body.student-readonly #mtOpenInline{display:none !important}" +
    "body.teacher-editing-student #mtInlinePanel{display:block !important}" +
    /* تنقّل الطالب تحت: خطتي / الوقتي / اللي فات / التزامي / المصحف / حسابي */
    "#stuBottomNav{position:fixed;inset:auto 0 0 0;z-index:9600;background:rgba(255,253,246,.98);border-top:1.5px solid #e3d3a8;display:flex;padding-bottom:env(safe-area-inset-bottom,0px);box-shadow:0 -4px 18px rgba(92,61,46,.12)}" +
    "#stuBottomNav button{flex:1;border:0;background:none;font:inherit;font-size:.72rem;font-weight:700;color:#7a6a4f;padding:8px 1px 7px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;border-top:3px solid transparent}" +
    "#stuBottomNav button .stu-nav-ic{font-size:1.15rem;line-height:1}" +
    "#stuBottomNav button.on{color:#5c3d2e;border-top-color:#c9a227}" +
    "body.student-app .stu-overlay{padding-bottom:104px}" +
    "body.student-app.student-mushaf [data-s=\"mushaf\"]{display:block !important;padding-bottom:96px}" +
    /* مشاريعي: مزايا العادي كاملة للطالب في مشاريعه الخاصة، وجدول معلمه للعرض فقط */
    "body.student-app.student-own [data-s=\"home\"].on,body.student-app.student-own [data-s=\"projects\"].on,body.student-app.student-own [data-s=\"settings\"].on,body.student-app.student-own [data-s=\"mushaf\"].on{display:block !important;padding-bottom:110px}" +
    "body.student-app.student-own #screen-editor{padding-bottom:110px}" +
    "body.student-readonly #mfPostponePanel{display:none !important}" +
    ".stu-lesson-row{display:flex;gap:8px;align-items:flex-start;padding:9px 2px;border-top:1px dashed #e3d3a8}" +
    ".stu-lesson-row:first-of-type{border-top:0}" +
    ".stu-lesson-row b{flex:0 0 104px;color:#5c3d2e}" +
    ".stu-lesson-row span{flex:1;line-height:1.8}" +
    ".stu-check{flex:0 0 auto !important;font-weight:800;color:#2e7d32}" +
    ".stu-check.no{color:#a33}" +
    ".stu-progress{height:18px;background:#efe3c2;border-radius:999px;overflow:hidden;margin:12px 0}" +
    ".stu-progress i{display:block;height:100%;background:#5c3d2e;border-radius:999px}" +
    ".stu-big-pct{font-size:2.4rem;font-weight:800;color:#5c3d2e;text-align:center;line-height:1.2}" +
    "#stuNotify{position:fixed;inset:12px 12px auto 12px;z-index:9800;background:#5c3d2e;color:#fff8e7;border-radius:14px;padding:12px 14px;box-shadow:0 8px 28px rgba(0,0,0,.3);font-weight:800;line-height:1.7;text-align:center}" +
    ".stu-eval-grid{display:flex;gap:8px;flex-wrap:wrap}.stu-eval-grid>div{flex:1;min-width:140px;background:#fffdf6;border:1px solid #e3d3a8;border-radius:14px;padding:12px;text-align:center}" +
    ".stu-eval-grid b{display:block;color:#5c3d2e;margin-bottom:6px}.stu-eval-pct{font-size:1.6rem;font-weight:800;color:#5c3d2e}";
  document.head.appendChild(style);

  var overlay = null;
  function openOverlay(html) {
    closeOverlay();
    overlay = document.createElement("div");
    overlay.className = "stu-overlay"; overlay.id = "stuOverlay";
    overlay.innerHTML = '<div class="stu-wrap">' + html + "</div>";
    document.body.appendChild(overlay);
    overlay.querySelectorAll("[data-stu-close]").forEach(function (b) { b.onclick = closeOverlay; });
    return overlay;
  }
  function closeOverlay() { if (overlay) { overlay.remove(); overlay = null; } }
  function head(title, noBack) {
    return '<div class="stu-head"><h2>' + esc(title) + '</h2>' + (noBack ? "" : '<button type="button" class="btn btn-outline" data-stu-close>رجوع</button>') + '</div>';
  }

  /* تحذير الخروج: تأكيد وإلغاء، والخروج يدوي فقط ويمسح الجلسة نهائيًا */
  function confirmLogout(cb) {
    if (window.__masarLogoutConfirmed) { window.__masarLogoutConfirmed = false; cb(); return; }
    var old = document.getElementById("masarLogoutConfirm"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "masarLogoutConfirm";
    ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-label", "تأكيد تسجيل الخروج");
    ov.style.cssText = "position:fixed;inset:0;z-index:9900;background:rgba(59,42,28,.55);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box";
    ov.innerHTML = '<div style="background:#fffdf6;border:2px solid #c9a227;border-radius:18px;max-width:420px;width:100%;padding:22px;text-align:center;box-sizing:border-box">' +
      '<h3 style="margin:0 0 10px;color:#5c3d2e">تسجيل الخروج؟</h3>' +
      '<p style="margin:0 0 18px;line-height:1.9;color:#5b4020">سيتم إرجاعك إلى صفحة تسجيل الدخول.</p>' +
      '<div class="stu-row"><button type="button" class="btn btn-primary" id="masarLogoutYes">تأكيد الخروج</button>' +
      '<button type="button" class="btn btn-outline" id="masarLogoutNo">إلغاء</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector("#masarLogoutNo").onclick = function () { ov.remove(); };
    ov.querySelector("#masarLogoutYes").onclick = function () { ov.remove(); cb(); };
  }
  window.__masarConfirmLogout = confirmLogout;
  /* مسح كل مفاتيح الجلسة حتى لا يحدث دخول تلقائي بعد الخروج */
  function clearAllSessions() {
    ["masar_account_session_v1","masar_student_session_v1","masar_il_session_teacher",
     "masar_il_session_student","masar_il_session_supervisor"].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
      try { sessionStorage.removeItem(k); } catch (e) {}
    });
    if (window.MasarOneAppGoogle) window.MasarOneAppGoogle.clearOneAppSession();
  }
  window.__masarClearAllSessions = clearAllSessions;
  /* نوع الحساب تحت الحساب في الإعدادات */
  function accountTypeRow() {
    var group = document.getElementById("acctGroup");
    if (!group || document.getElementById("acctTypeRow")) return;
    var row = document.createElement("div");
    row.id = "acctTypeRow"; row.className = "set-row";
    row.innerHTML = '<div class="set-label">نوع الحساب</div><span class="set-value"><b>' + (IS_STUDENT ? "حساب طالب" : "حساب شيخ") + '</b></span>';
    group.appendChild(row);
    if (!IS_STUDENT) {
      var nrow = document.createElement("div"); nrow.className = "set-row";
      nrow.innerHTML = '<div class="set-label">الإشعارات</div><button type="button" class="btn btn-outline" id="stuNotifyBtn">تفعيل الإشعارات</button>';
      group.appendChild(nrow);
      nrow.querySelector("#stuNotifyBtn").onclick = function () { enableNotifications(); };
      var lrow = document.createElement("div"); lrow.className = "set-row"; lrow.id = "stuLogoutRow";
      lrow.innerHTML = '<div class="set-label">الحساب</div><button type="button" class="btn btn-outline" id="stuTeacherLogout">تسجيل خروج</button>';
      group.appendChild(lrow);
      lrow.querySelector("#stuTeacherLogout").onclick = function () {
        confirmLogout(function () {
          window.__masarLogoutConfirmed = true;
          var out = document.getElementById("acctOut");
          if (out) out.click();
          else { clearAllSessions(); location.replace("index.html?role=teacher"); }
        });
      };
    }
  }
  function msg(el, t, ok) { if (el) { el.textContent = t || ""; el.className = "stu-msg " + (ok ? "stu-ok" : "stu-err"); } }
  /* إشعارات: تنبيه داخل التطبيق دائمًا، وإشعار متصفح/جهاز لو مسموح */
  function notify(title, body) {
    var old = document.getElementById("stuNotify"); if (old) old.remove();
    var n = document.createElement("div"); n.id = "stuNotify";
    n.textContent = title + (body ? " — " + body : "");
    document.body.appendChild(n);
    setTimeout(function () { if (n.parentNode) n.remove(); }, 6000);
    try {
      if (window.A && typeof window.A.showWirdNotificationNow === "function") window.A.showWirdNotificationNow(title, body || "");
      else if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body: body || "", icon: "icon-192.png", dir: "rtl", lang: "ar" });
    } catch (e) {}
  }
  function enableNotifications(done) {
    if (!("Notification" in window)) { notify("الإشعارات داخل التطبيق شغالة ✓"); if (done) done(); return; }
    if (Notification.permission === "granted") { notify("الإشعارات مفعّلة ✓"); if (done) done(); return; }
    Notification.requestPermission().then(function (p) {
      notify(p === "granted" ? "الإشعارات مفعّلة ✓" : "الإشعارات داخل التطبيق شغالة ✓");
      if (done) done();
    }, function () { notify("الإشعارات داخل التطبيق شغالة ✓"); if (done) done(); });
  }
  function projects() { return ls("masar_projects", []); }
  /* عزل الطالب: أي بيانات محلية من حساب/طالب قبله تتمسح، الطالب يشوف جداوله هو بس */
  function purgeStudentLocal() {
    ["masar_projects","masar_current_project_v1","masar_multitrack_v1","masar_deleted_projects_v1",
     "masar_account_session_v1","masar_sync_pending_v1","masar_students_local_v1","masar_local_updated_at_v1","masar_student_draft_v1"]
     .forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    if (window.__masarReloadProjects) window.__masarReloadProjects();
  }
  /* مشاريع الطالب الخاصة (مزايا العادي كاملة) معزولة برقم هويته:
     تُحمَّل في مفاتيح التطبيق المشتركة وقت قسم «مشاريعي» فقط، وتُحفظ
     راجعة لمفتاحها الخاص وتتمسح من المشتركة عند الخروج للقسم أو تسجيل
     الخروج، فلا تختلط بجدول المعلم ولا بمشاريع طالب آخر على نفس الجهاز. */
  var OWN_KEYS = ["masar_projects", "masar_current_project_v1", "masar_multitrack_v1", "masar_deleted_projects_v1"];
  var ownActiveNid = null;
  function ownBlobKey(nid) { return "masar_own_stu_" + nid; }
  function saveOwnBack() {
    if (!ownActiveNid) return;
    var blob = {};
    OWN_KEYS.forEach(function (k) { try { blob[k] = localStorage.getItem(k); } catch (e) { blob[k] = null; } });
    /* نسخة جدول المعلم للعرض لا تدخل مشاريع الطالب الخاصة أبدًا */
    try {
      var projs = JSON.parse(blob["masar_projects"] || "[]");
      if (Array.isArray(projs)) blob["masar_projects"] = JSON.stringify(projs.filter(function (x) { return !/^student-view-/.test(x.id || ""); }));
    } catch (e) {}
    try { localStorage.setItem(ownBlobKey(ownActiveNid), JSON.stringify(blob)); } catch (e) {}
  }
  function exitOwn() {
    if (!ownActiveNid) { document.body.classList.remove("student-own"); return; }
    saveOwnBack(); ownActiveNid = null;
    document.body.classList.remove("student-own");
    OWN_KEYS.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    if (window.__masarReloadProjects) window.__masarReloadProjects();
    if (window.__masarMultitrack && window.__masarMultitrack.reloadFromStorage) window.__masarMultitrack.reloadFromStorage();
  }
  function enterOwn(st) {
    if (ownActiveNid !== st.national_id) {
      exitOwn();
      var blob = ls(ownBlobKey(st.national_id), {}) || {};
      OWN_KEYS.forEach(function (k) {
        try { if (blob[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, blob[k]); } catch (e) {}
      });
      ownActiveNid = st.national_id;
      if (window.__masarReloadProjects) window.__masarReloadProjects();
      if (window.__masarMultitrack && window.__masarMultitrack.reloadFromStorage) window.__masarMultitrack.reloadFromStorage();
    }
    document.body.classList.add("student-own");
    document.body.classList.remove("student-readonly", "student-mushaf");
    clearScheduleHead();
    /* وصول للإعدادات والمشاريع داخل «مشاريعي» (شريط العادي مخفي عند الطالب) */
    var home = document.querySelector('[data-s="home"]');
    if (home && !document.getElementById("stuOwnLinks")) {
      var row = document.createElement("div");
      row.id = "stuOwnLinks"; row.className = "stu-row"; row.style.margin = "10px 0";
      row.innerHTML = '<button type="button" class="btn btn-outline" data-go="projects">مشاريعي المحفوظة</button>' +
        '<button type="button" class="btn btn-outline" data-go="settings">الإعدادات</button>';
      home.appendChild(row);
    }
  }
  window.addEventListener("beforeunload", saveOwnBack);
  document.addEventListener("visibilitychange", function () { if (document.hidden) saveOwnBack(); });

  /* الصح والتقييم للشيخ فقط: عند الطالب يظهران ولا يتغيّران */
  document.addEventListener("click", function (e) {
    if (!document.body.classList.contains("student-readonly")) return;
    if (e.target.closest && e.target.closest("[data-mark],[data-mark-btn]")) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener("change", function (e) {
    if (!document.body.classList.contains("student-readonly")) return;
    if (e.target.closest && e.target.closest("[data-eval],[data-rating]")) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ----- الشيخ ----- */
  var teacherView = null, teacherSyncTimer = null;
  function teacherBar(st) {
    var old = document.getElementById("stuTeacherBar"); if (old) old.remove();
    var bar = document.createElement("div");
    bar.className = "stu-teacher-bar"; bar.id = "stuTeacherBar";
    bar.innerHTML = "<span>" + esc(st.name) + "</span>" +
      '<button type="button" class="btn btn-light" id="stuTeacherBack">رجوع لطلابي</button>';
    document.body.appendChild(bar);
    bar.querySelector("#stuTeacherBack").onclick = function () {
      syncTeacherMarks(true); teacherView = null; bar.remove(); clearScheduleHead();
      var mt = document.getElementById("mtOverlay"); if (mt) mt.remove();
      teacherScreen();
    };
  }
  /* رأس واضح فوق جدول الطالب عند الشيخ والطالب، وجدول الأجزاء تحت الأساسي قبل الشريط السفلي */
  function scheduleHead(st, sc, mode) {
    var old = document.getElementById("stuScheduleHead"); if (old) old.remove();
    var pane = document.querySelector(".preview-pane"); if (!pane) return;
    var headEl = document.createElement("div");
    headEl.className = "stu-schedule-head"; headEl.id = "stuScheduleHead";
    headEl.innerHTML =  '<div class="stu-student-name">الطالب: ' + esc(st.name) + '</div>' +
      ((st.circle_name || st.teacher_name) ? '<div class="stu-student-meta">' + (st.circle_name ? 'الحلقة: ' + esc(st.circle_name) : '') + (st.circle_name && st.teacher_name ? ' — ' : '') + (st.teacher_name ? 'المعلم: ' + esc(st.teacher_name) : '') + '</div>' : '') +
      '<div class="stu-student-meta">رقم الهوية / البطاقة: <span dir="ltr">' + esc(st.national_id) + '</span></div>' +
      '<div class="stu-student-meta">' + esc((sc && sc.title) || "جدول الحفظ والمراجعة") + '</div>' +
      '<div style="margin-top:10px">' + evalCardsHtml(sc) + '</div>' +
      (teacherView && teacherView.student === st ? visTogglesHtml(sc, "stuHead") : "");
    pane.insertBefore(headEl, pane.firstChild);
    if (teacherView && teacherView.student === st) bindVisToggles(headEl, st, teacherView.index, "stuHead", function () {
      /* المفاتيح لعرض الطالب، والشيخ شايف الجدولين دائمًا */
      document.body.classList.remove("hide-main-table", "hide-ajza-table");
    });
    placeAjzaBelowMain();
    /* إعدادات الأجزاء بين الجدولين في نفس الصفحة، مش مستخبية في لوحة التعديل */
    var panel = document.getElementById("mtInlinePanel"), wrap = document.getElementById("mtInlinePlan");
    if (panel && wrap && panel.nextElementSibling !== wrap) wrap.parentNode.insertBefore(panel, wrap);
    if (mode === "student") applyTableVis(sc);
    else document.body.classList.remove("hide-main-table", "hide-ajza-table");
  }
  function placeAjzaBelowMain() {
    var scaler = document.querySelector(".preview-pane .sheet-scaler");
    var wrap = document.getElementById("mtInlinePlan");
    if (scaler && wrap && wrap.previousElementSibling !== scaler) scaler.parentNode.insertBefore(wrap, scaler.nextSibling);
    if (window.__masarMultitrack && window.__masarMultitrack.renderInline) window.__masarMultitrack.renderInline();
    var wrap2 = document.getElementById("mtInlinePlan");
    if (scaler && wrap2 && wrap2.previousElementSibling !== scaler) scaler.parentNode.insertBefore(wrap2, scaler.nextSibling);
  }
  function withAjza(sc) {
    var data = JSON.parse(JSON.stringify((sc && sc.data) || {}));
    var legacy = sc && (sc.multitrack || sc.ajzaReview || sc.ajza);
    if (Array.isArray(legacy)) legacy = { tracks: legacy, marks: {}, ratings: {} };
    if (!data.ajzaReview && legacy && legacy.tracks) data.ajzaReview = JSON.parse(JSON.stringify(legacy));
    return data;
  }
  /* الجدولان في نفس الصفحة تحت بعض دائمًا عند الشيخ (تعديل/عرض)،
     وعند الطالب حسب مفاتيح الشيخ. حتى لو الأجزاء لسه فاضية مكانها ظاهر. */
  function ensureBothTables(st, sc, mode) {
    var data = withAjza(sc);
    var mt = window.__masarMultitrack;
    if (mt && mt.showInline) {
      if (mt.hasPlan && mt.hasPlan(data.ajzaReview)) mt.showInline(data.ajzaReview, mode === "edit");
      else if (mode === "edit") mt.showInline(data.ajzaReview || null, true);
      else if (mt.hideInline) mt.hideInline();
    }
    placeAjzaBelowMain();
    if (mode === "student") applyTableVis(sc);
    else document.body.classList.remove("hide-main-table", "hide-ajza-table");
  }
  function clearScheduleHead() {
    var old = document.getElementById("stuScheduleHead"); if (old) old.remove();
    document.body.classList.remove("teacher-viewing-student", "teacher-editing-student", "hide-main-table", "hide-ajza-table");
  }
  /* الشيخ يتحكم: جدول الحفظ والمراجعة / جدول مراجعة الأجزاء / الاتنين.
     الإخفاء بس، البيانات والصح والتقييم ما يتمسحوش. */
  function tableVis(sc) { return { main: !sc || sc.showMain !== false, ajza: !sc || sc.showAjza !== false }; }
  function applyTableVis(sc) {
    var v = tableVis(sc);
    document.body.classList.toggle("hide-main-table", !v.main);
    document.body.classList.toggle("hide-ajza-table", !v.ajza);
    return v;
  }
  function visTogglesHtml(sc, prefix) {
    var v = tableVis(sc);
    function row(key, label, on) {
      return '<label class="stu-vis-row"><span>' + label + '</span>' +
        '<span class="stu-switch"><input type="checkbox" data-vis="' + key + '" data-prefix="' + prefix + '"' + (on ? " checked" : "") + '><i></i></span></label>';
    }
    return '<div class="stu-vis">' + row("main", "جدول الحفظ والمراجعة", v.main) + row("ajza", "جدول مراجعة الأجزاء", v.ajza) +
      '<div class="stu-msg" id="' + prefix + 'VisMsg"></div></div>';
  }
  function bindVisToggles(root, st, index, prefix, onApplied) {
    root.querySelectorAll('[data-vis][data-prefix="' + prefix + '"]').forEach(function (sw) {
      sw.onchange = function () {
        var schedules = JSON.parse(JSON.stringify(st.schedules || []));
        var sc = schedules[index]; if (!sc) return;
        /* ما نمسحش صح لسه ما اتزامنش وانت بتعرض الجدول */
        if (teacherView && teacherView.student === st && teacherView.index === index) {
          clearTimeout(teacherSyncTimer);
          var proj = projects().find(function (x) { return x.id === teacherView.copyId; });
          if (proj) {
            sc.data = JSON.parse(JSON.stringify(proj.data || {}));
            if (proj.multitrack) sc.multitrack = JSON.parse(JSON.stringify(proj.multitrack));
          }
        }
        if (sw.dataset.vis === "main") sc.showMain = sw.checked; else sc.showAjza = sw.checked;
        var m = root.querySelector("#" + sw.dataset.prefix + "VisMsg");
        if (sc.showMain === false && sc.showAjza === false) {
          sw.checked = true;
          if (sw.dataset.vis === "main") sc.showMain = true; else sc.showAjza = true;
          msg(m, "لازم جدول واحد على الأقل.");
          return;
        }
        msg(m, "جاري الحفظ على السيرفر…", true);
        setSchedules(st, schedules).then(function () {
          st.schedules = mergeSchedules(schedules);
          msg(m, "اتسجل على السيرفر ✓", true);
          if (onApplied) onApplied(schedules[index]);
        }, function (e) { sw.checked = !sw.checked; msg(m, "ما اتسجلش على السيرفر: " + friendly(e)); });
      };
    });
  }
  function syncTeacherMarks(now, silent) {
    if (!teacherView) return;
    clearTimeout(teacherSyncTimer);
    var run = function () {
      if (!teacherView) return;
      var tv = teacherView, proj = projects().find(function (x) { return x.id === tv.copyId; });
      if (!proj) return;
      var schedules = mergeSchedules(JSON.parse(JSON.stringify(tv.student.schedules || [])));
      if (!schedules.length) schedules = [{ title: proj.title, data: {}, showMain: true, showAjza: true }];
      schedules[0].data = JSON.parse(JSON.stringify(proj.data || {}));
      /* دمج صح/تقييم/ملاحظات أي نسخة قديمة مع النسخة الحالية قبل الحفظ */
      schedules = mergeSchedules((tv.student.schedules || []).concat(schedules));
      if (proj.data && proj.data.ajzaReview) schedules[0].multitrack = JSON.parse(JSON.stringify(proj.data.ajzaReview));
      else if (proj.multitrack) schedules[0].multitrack = JSON.parse(JSON.stringify(proj.multitrack));
      /* قبل الحفظ نجيب أحدث نسخة من السيرفر وندمجها، عشان صح/ملاحظة
         اتسجلت من شاشة أو جهاز تاني ما تتكتبش فوقها نسخة قديمة */
      var freshP = trialMode() ? Promise.resolve(null)
        : listStudents().then(function (list) {
            return (list || []).find(function (x) { return String(x.id) === String(tv.student.id); }) || null;
          });
      freshP.then(function (fresh) {
        if (fresh && fresh.schedules && fresh.schedules.length) {
          /* الصح/التقييم اللي المعلم عدّله هنا هو الأحدث ويفضل زي ما هو
             (عشان إلغاء صح يشتغل)، لكن ملاحظة/تقييم اتسجل من شاشة تانية
             بعد ما فتح الجدول ما يضيعش: نكمّل الناقص من نسخة السيرفر */
          var fsc = mergeSchedules(fresh.schedules)[0] || {};
          var fd = fsc.data || {}, td = schedules[0].data = schedules[0].data || {};
          td.notes = td.notes || {};
          Object.keys(fd.notes || {}).forEach(function (k) {
            if (!td.notes[k] && fd.notes[k]) td.notes[k] = fd.notes[k];
          });
          td.marks = td.marks || { checks: {}, evals: {} };
          td.marks.evals = td.marks.evals || {};
          var fev = (fd.marks && fd.marks.evals) || {};
          Object.keys(fev).forEach(function (k) {
            if (!td.marks.evals[k] && fev[k]) td.marks.evals[k] = fev[k];
          });
        }
        return setSchedules(tv.student, schedules);
      }).then(function () {
        tv.student.schedules = schedules; tv.index = 0;
        autosaveBadge("اتحفظ تلقائيًا ✓ على السيرفر الساعة " + timeNow() + " وهتظهر عند " + tv.student.name, true);
        if (!silent && window.showToast) showToast("اتسجلت على السيرفر ✓ وهتظهر عند الطالب");
      }, function (e) {
        /* فشل الحفظ على السيرفر: الصح ما يفضلش ظاهر كأنه اتسجل،
           نرجع لآخر نسخة جت من السيرفر ونقول بوضوح */
        autosaveBadge("ما اتحفظتش على السيرفر: " + friendly(e) + " — الصح والتقييم لسه ما وصلوش للطالب", false,
          "حاول تاني", function () { syncTeacherMarks(true); });
        if (window.showToast) showToast("ما اتسجلتش على السيرفر: " + friendly(e));
        notify("ما اتسجلتش على السيرفر", friendly(e) + " الصح اللي حطيته ما وصلش للطالب، حاول تاني لما النت يرجع.");
        if (teacherView === tv) {
          var sc0 = (tv.student.schedules || [])[0];
          if (sc0) {
            openScheduleCopy({ id: tv.copyId, title: sc0.title, status: "active", kind: "classic", createdAt: sc0.at, data: withAjza(sc0), multitrack: sc0.multitrack ? JSON.parse(JSON.stringify(sc0.multitrack)) : null });
            ensureBothTables(tv.student, sc0, document.body.classList.contains("teacher-editing-student") ? "edit" : "view");
            scheduleHead(tv.student, sc0, "view");
            teacherBar(tv.student);
          }
        }
      });
    };
    if (now) run(); else teacherSyncTimer = setTimeout(run, 450);
  }
  document.addEventListener("click", function (e) {
    if (teacherView && e.target.closest && e.target.closest("[data-mark],[data-mark-btn]")) {
      var btn = e.target.closest("[data-mark],[data-mark-btn]");
      syncTeacherMarks(false);
      setTimeout(function () {
        if (btn.classList.contains("on") && teacherView) {
          var cell = btn.closest("td");
          var txt = cell ? cell.textContent.replace(/✓/g, "").replace(/\s+/g, " ").trim() : "";
          notify(teacherView.student.name + " أنجز ✓", txt.slice(0, 90));
        }
      }, 60);
    }
  });
  document.addEventListener("change", function (e) {
    if (teacherView && e.target.closest && e.target.closest("[data-eval],[data-rating]")) syncTeacherMarks(false);
  });
  /* أي تعديل في صفحة تعديل جدول الطالب يتحفظ عند الطالب تلقائيًا */
  ["input", "change"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (teacherView && document.body.classList.contains("teacher-editing-student") &&
          e.target.closest && e.target.closest("#screen-editor")) {
        clearTimeout(teacherSyncTimer);
        teacherSyncTimer = setTimeout(function () { syncTeacherMarks(true, true); }, 800);
      }
    });
  });

  /* ===== الحفظ التلقائي لجدول الطالب =====
     لو المعلم عمل جدول جديد لطالب ونسي يدوس حفظ/إرسال، المسودة
     بتتحفظ على الجهاز فورًا وبتتزامن للسيرفر لوحدها، مع مؤشر
     واضح بوقت الحفظ. إعادة المزامنة تمر بنفس setSchedules/mergeSchedules
     فالصح والتقييم والملاحظات ما يضيعوش، والفشل يظهر صراحة. */
  var DRAFT_KEY = "masar_student_draft_v1", draftTimer = null, draftBusy = false;
  function draftGet() { return ls(DRAFT_KEY, null); }
  function draftSet(d) { if (d) save(DRAFT_KEY, d); else { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} } }
  function timeNow() {
    try { return new Date().toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }); }
    catch (e) { return new Date().toISOString().slice(11, 16); }
  }
  function autosaveBadge(text, ok, btnText, btnFn) {
    var el = document.getElementById("masarAutosaveBadge");
    if (!el) {
      el = document.createElement("div"); el.id = "masarAutosaveBadge";
      el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;inset-inline:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:9998;" +
        "background:#fffdf7;border:1px solid #c9a24b;color:#5b3a1e;border-radius:14px;padding:10px 14px;" +
        "font-weight:700;box-shadow:0 8px 24px rgba(91,58,30,.18);display:flex;gap:10px;align-items:center;justify-content:space-between";
      document.body.appendChild(el);
    }
    el.style.borderColor = ok ? "#c9a24b" : "#c0392b";
    el.style.color = ok ? "#5b3a1e" : "#9c2b2b";
    el.innerHTML = "<span>" + esc(text) + "</span>" +
      (btnText ? '<button type="button" class="btn btn-primary" id="masarAutosaveBtn" style="flex:none">' + esc(btnText) + "</button>" : "");
    if (btnText && btnFn) el.querySelector("#masarAutosaveBtn").onclick = btnFn;
    el.style.display = "flex";
    return el;
  }
  function currentProject() {
    var ptr = ls("masar_current_project_v1", null);
    var list = projects();
    if (ptr && ptr.id) { var p = list.find(function (x) { return x.id === ptr.id; }); if (p) return p; }
    return list[0] || null;
  }
  function draftSync(force) {
    var d = draftGet(); if (!d || draftBusy) return;
    var proj = currentProject();
    if (!proj || (d.projectId && proj.id !== d.projectId && !force)) {
      /* لسه ما اتعملش مشروع للمسودة دي */
      if (!proj) return;
    }
    if (!d.projectId) { d.projectId = proj.id; draftSet(d); }
    var data = JSON.parse(JSON.stringify(proj.data || {}));
    var meaningful = !!(data.student || data.projectName ||
      (data.marks && (Object.keys(data.marks.checks || {}).length || Object.keys(data.marks.evals || {}).length)));
    if (!meaningful && !force) return;
    draftBusy = true;
    autosaveBadge("مسودة جدول " + d.studentName + " محفوظة على الجهاز… جاري الحفظ التلقائي على السيرفر", true);
    listStudents().then(function (list) {
      var st = (list || []).find(function (x) { return String(x.id) === String(d.studentId); });
      if (!st) throw new Error("student_not_found");
      var existing = st.schedules || [];
      if (existing.length && !d.confirmedReplace && !d.syncedOnce) {
        draftBusy = false;
        autosaveBadge("مسودة جدول " + d.studentName + " محفوظة على الجهاز. عنده جدول حاليًا على السيرفر؛ الحفظ التلقائي هيستبدله مع الحفاظ على الصح والتقييم والملاحظات.",
          true, "تأكيد الاستبدال والحفظ", function () {
            var dd = draftGet(); if (dd) { dd.confirmedReplace = true; draftSet(dd); }
            draftSync(true);
          });
        return null;
      }
      var sendData = data;
      var sendAjza = sendData.ajzaReview || proj.multitrack || null;
      if (sendAjza) sendData.ajzaReview = JSON.parse(JSON.stringify(sendAjza));
      var schedules = existing.concat([{
        id: d.scheduleId || ("sc" + Date.now()), title: proj.title, kind: proj.kind || "classic",
        data: sendData, multitrack: sendAjza ? JSON.parse(JSON.stringify(sendAjza)) : null,
        showMain: true, showAjza: true, at: new Date().toISOString().slice(0, 10)
      }]);
      return setSchedules(st, schedules).then(function () { return st; });
    }).then(function (st) {
      draftBusy = false;
      if (!st) return;
      var dd = draftGet() || d;
      dd.syncedOnce = true; dd.syncedAt = new Date().toISOString(); dd.confirmedReplace = true;
      draftSet(dd);
      autosaveBadge("اتحفظ تلقائيًا ✓ جدول " + dd.studentName + " وصل للسيرفر الساعة " + timeNow() + "، حتى لو نسيت تدوس حفظ", true,
        "خلصت", function () { draftSet(null); var el = document.getElementById("masarAutosaveBadge"); if (el) el.remove(); });
    }, function (e) {
      draftBusy = false;
      autosaveBadge("المسودة محفوظة على الجهاز بس لسه ما وصلتش للسيرفر: " + friendly(e), false,
        "حاول تاني", function () { draftSync(true); });
    });
  }
  function queueDraftSync() {
    if (!draftGet() || teacherView) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () { draftSync(false); }, 1200);
  }
  ["input", "change"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (e.target.closest && e.target.closest("#screen-editor")) queueDraftSync();
    });
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) draftSync(false); });
  window.addEventListener("online", function () { draftSync(false); });
  /* استرجاع مسودة ما كملتش بعد قفل وفتح */
  function draftResumeCheck() {
    var d = draftGet(); if (!d || IS_STUDENT || IS_SUPERVISOR) return;
    autosaveBadge("عندك مسودة جدول " + d.studentName + " محفوظة تلقائيًا" +
      (d.syncedOnce ? " ووصلت للسيرفر" : " على الجهاز") + ".", true,
      d.syncedOnce ? "خلصت" : "كمّل وحفظها", function () {
        if (d.syncedOnce) { draftSet(null); var el = document.getElementById("masarAutosaveBadge"); if (el) el.remove(); }
        else draftSync(true);
      });
  }
  setTimeout(draftResumeCheck, 2500);

  function openScheduleCopy(copy) {
    var all = projects().filter(function (p) { return p.id !== copy.id; });
    all.unshift(copy); save("masar_projects", all);
    if (window.__masarReloadProjects) window.__masarReloadProjects();
    closeOverlay();
    var cardBtn = document.querySelector('[data-a="open"][data-id="' + copy.id + '"]');
    if (cardBtn) cardBtn.click();
  }
  function teacherScreen() {
    document.body.classList.remove("student-readonly"); clearScheduleHead();
    var s = session();
    var ov = openOverlay(head("طلابي") +
      '<div class="stu-card"><b>تسجيل طالب جديد</b>' +
      '<input id="stuName" placeholder="اسم الطالب">' +
      '<input id="stuNid" placeholder="رقم الهوية / البطاقة" inputmode="numeric" dir="ltr" style="text-align:left">' +
      '<input id="stuSecret" placeholder="رمز سري 6 أرقام" inputmode="numeric" maxlength="6" dir="ltr" style="text-align:left">' +
      '<div class="stu-row"><button type="button" class="btn btn-primary" id="stuAdd">إنشاء طالب</button></div>' +
      '<div class="stu-msg" id="stuMsg"></div>' +
      (s ? "" : '<p class="stu-note">أنت غير مسجل الدخول: سجّل دخولك بحساب الشيخ الأول، لأن الطلاب والجداول والصح بيتسجلوا على السيرفر عشان يوصلوا للطالب.</p>') +
      '<p class="stu-note" id="stuServerNote"></p></div>' +
      '<div class="stu-card"><b>بحث ونسخة احتياطية</b>' +
      '<input id="stuSearch" placeholder="ابحث بالاسم أو رقم الهوية">' +
      '<div class="stu-row"><button type="button" class="btn btn-outline" id="stuBackup">تنزيل نسخة احتياطية للطلاب</button>' +
      '<button type="button" class="btn btn-outline" id="stuRestore">استرجاع نسخة احتياطية</button></div>' +
      '<input type="file" id="stuRestoreFile" accept=".json,application/json" style="display:none">' +
      '<div class="stu-msg" id="stuBackupMsg"></div>' +
      '<p class="stu-note">الملف فيه بيانات طلابك وجداولهم، والرمز السري مشفّر. احتفظ بيه في مكان آمن وما تبعتهوش لحد.</p></div>' +
      '<div id="stuList"></div>');
    var m = ov.querySelector("#stuMsg");
    ov.querySelector("#stuAdd").onclick = function () {
      var name = ov.querySelector("#stuName").value.trim(),
          nid = ov.querySelector("#stuNid").value.trim(),
          secret = ov.querySelector("#stuSecret").value.trim();
      if (!name) return msg(m, "اكتب اسم الطالب.");
      if (!nid) return msg(m, "اكتب رقم الهوية / البطاقة.");
      if (!/^[0-9]{6}$/.test(secret)) return msg(m, "الرمز السري لازم يكون 6 أرقام.");
      msg(m, "جاري إنشاء الطالب…", true);
      addStudent(name, nid, secret).then(function () {
        msg(m, "تم إنشاء الطالب ✓ اديله رقم هويته والرمز السري عشان يدخل من تبويب «طالب» في صفحة دخول مسار.", true);
        ov.querySelector("#stuName").value = ""; ov.querySelector("#stuNid").value = ""; ov.querySelector("#stuSecret").value = "";
        renderStudents(ov);
      }, function (e) { msg(m, friendly(e)); });
    };
    var bm = ov.querySelector("#stuBackupMsg");
    ov.querySelector("#stuSearch").addEventListener("input", function () { renderStudents(ov); });
    ov.querySelector("#stuBackup").onclick = function () {
      msg(bm, "جاري تجهيز النسخة…", true);
      backupStudents().then(function (rows) {
        if (!rows.length) return msg(bm, "لا يوجد طلاب لعمل نسخة احتياطية لهم بعد.");
        var data = { app: "masar", type: "students-backup", version: 1, exported_at: new Date().toISOString(), students: rows };
        var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "مسار - نسخة احتياطية للطلاب - " + new Date().toISOString().slice(0, 10) + ".json";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        msg(bm, "تم تنزيل النسخة الاحتياطية ✓ فيها " + rows.length + " طالب. احتفظ بالملف في مكان آمن.", true);
      }, function (e) { msg(bm, friendly(e)); });
    };
    var fileInp = ov.querySelector("#stuRestoreFile");
    ov.querySelector("#stuRestore").onclick = function () { fileInp.click(); };
    fileInp.onchange = function () {
      var f = fileInp.files && fileInp.files[0]; fileInp.value = "";
      if (!f) return;
      msg(bm, "جاري استرجاع النسخة…", true);
      f.text().then(function (t) {
        var data = JSON.parse(t);
        var rows = Array.isArray(data) ? data : data.students;
        if (!Array.isArray(rows) || !rows.length) throw new Error("bad_backup");
        return restoreStudents(rows);
      }).then(function (r) {
        msg(bm, "تم الاسترجاع ✓ " + r.done + " طالب" + (r.skipped ? "، واتخطى " + r.skipped + " (بيانات ناقصة أو رقم هوية لشيخ تاني)" : "") + ".", true);
        renderStudents(ov);
      }, function () { msg(bm, "الملف ده مش نسخة احتياطية صحيحة لطلاب مسار."); });
    };
    renderStudents(ov);
  }
  function renderStudents(ov) {
    var list = ov.querySelector("#stuList"), note = ov.querySelector("#stuServerNote");
    list.innerHTML = '<p class="stu-note">جاري تحميل الطلاب…</p>';
    listStudents().then(function (allStudents) {
      if (note) note.textContent = trialMode() ? "وضع تجريبي محلي على هذا الجهاز فقط."
        : "متصل بالسيرفر: طلابك وجداولهم والصح محفوظين على السيرفر، وكل شيخ يشوف طلابه بس.";
      var qEl = ov.querySelector("#stuSearch"), q = qEl ? qEl.value.trim() : "";
      var students = q ? allStudents.filter(function (st) {
        return String(st.name || "").indexOf(q) !== -1 || String(st.national_id || "").indexOf(q) !== -1;
      }) : allStudents;
      if (!allStudents.length) { list.innerHTML = '<div class="stu-card stu-note">لا يوجد طلاب بعد. أنشئ أول طالب من فوق.</div>'; return; }
      if (!students.length) { list.innerHTML = '<div class="stu-card stu-note">مفيش طالب بالاسم أو رقم الهوية ده.</div>'; return; }
      list.innerHTML = students.map(function (st, i) {
        var scheds = (st.schedules || []).map(function (sc, j) {
          return '<div class="stu-sched"><b>' + esc(sc.title || "جدول") + '</b> <span class="stu-note">' + esc(sc.at || "") + '</span>' +
            '<div class="stu-row" style="margin-top:6px">' +
            '<button type="button" class="btn btn-primary" data-act="view-sched" data-i="' + i + '" data-j="' + j + '">عرض الجدول</button>' +
            '<button type="button" class="btn btn-outline" data-act="edit-sched" data-i="' + i + '" data-j="' + j + '">تعديل جدوله</button>' +
            '<button type="button" class="btn btn-outline" data-act="del-sched" data-i="' + i + '" data-j="' + j + '">حذف الجدول</button></div>' +
            '<div style="margin-top:8px">' + evalCardsHtml(sc) + '</div>' +
            visTogglesHtml(sc, "stuList" + i + "-" + j) + '</div>';
        }).join("");
        var opts = projects().map(function (p, k) { return '<option value="' + k + '">' + esc(p.title || "مشروع") + "</option>"; }).join("");
        return '<div class="stu-card"><b>' + esc(st.name) + '</b> <span class="stu-note" dir="ltr">' + esc(st.national_id) + '</span>' +
          (scheds || '<p class="stu-note">لسه ما اتبعتش له جدول.</p>') +
          '<select id="stuProj' + i + '">' + (opts || '<option value="">لا توجد جداول محفوظة</option>') + "</select>" +
          '<div class="stu-row">' +
          '<button type="button" class="btn btn-primary" data-act="send" data-i="' + i + '">إرسال جدول محفوظ</button>' +
          '<button type="button" class="btn btn-outline" data-act="new" data-i="' + i + '">إضافة جدول جديد</button>' +
          '<button type="button" class="btn btn-outline" data-act="change-secret" data-i="' + i + '">تغيير الرمز السري</button>' +
          '<button type="button" class="btn btn-outline" data-act="del" data-i="' + i + '">حذف الطالب</button></div>' +
          '<div id="stuSecretBox' + i + '" style="display:none;margin-top:8px">' +
          '<input id="stuNewSecret' + i + '" placeholder="رمز سري جديد 6 أرقام" inputmode="numeric" maxlength="6" dir="ltr" style="text-align:left">' +
          '<div class="stu-row"><button type="button" class="btn btn-primary" data-act="save-secret" data-i="' + i + '">حفظ الرمز الجديد</button></div>' +
          '<p class="stu-note">لو الطالب نسي رمزه، حط رمز جديد هنا واديهوله. القديم ما عادش هيشتغل.</p></div>' +
          '<div class="stu-msg" id="stuMsg' + i + '"></div></div>';
      }).join("");
      list.querySelectorAll("[data-act]").forEach(function (b) {
        b.onclick = function () { studentAction(ov, students, b); };
      });
      students.forEach(function (st, i) {
        mergeSchedules(st.schedules || []).forEach(function (sc, j) { bindVisToggles(list, st, j, "stuList" + i + "-" + j, null); });
      });
    }, function (e) { list.innerHTML = '<div class="stu-card stu-msg stu-err">' + esc(friendly(e)) + "</div>"; });
  }
  function studentAction(ov, students, b) {
    var st = students[+b.dataset.i], act = b.dataset.act;
    /* أي إجراء على جدول الطالب يبدأ من أحدث نسخة على السيرفر،
       لا من قائمة قديمة ممكن تكون قبل ملاحظة/صح اتسجلت من شاشة تانية */
    if (!trialMode() && ["send", "view-sched", "edit-sched", "del-sched"].indexOf(act) >= 0 && !b.dataset.fresh) {
      b.dataset.fresh = "1";
      listStudents().then(function (list) {
        var fresh = (list || []).find(function (x) { return String(x.id) === String(st.id); });
        if (fresh) students[+b.dataset.i] = fresh;
        studentAction(ov, students, b);
      }, function (e) {
        delete b.dataset.fresh;
        msg(ov.querySelector("#stuMsg" + b.dataset.i),
            "ما قدرناش نجيب بيانات الطالب من السيرفر: " + friendly(e) + " ما اتعملش أي تغيير.");
      });
      return;
    }
    var m = ov.querySelector("#stuMsg" + b.dataset.i);
    if (act === "send") {
      var sel = ov.querySelector("#stuProj" + b.dataset.i), p = projects()[+sel.value];
      if (!p) return msg(m, "احفظ جدولًا الأول من الرئيسية وبعدين ابعته.");
      var sendData = JSON.parse(JSON.stringify(p.data || {}));
      var sendAjza = sendData.ajzaReview || p.multitrack || null;
      var mtApi = window.__masarMultitrack;
      if (!(mtApi && mtApi.hasPlan && mtApi.hasPlan(sendAjza)) && mtApi && mtApi.snapshotIfPlan) {
        /* الشيخ فعّل مراجعة الأجزاء على الجهاز: تتبعت مع الجدول ما تضيعش */
        var snap = mtApi.snapshotIfPlan();
        if (snap) sendAjza = snap;
      }
      if (sendAjza) { sendData.ajzaReview = JSON.parse(JSON.stringify(sendAjza)); }
      if ((st.schedules || []).length && !b.dataset.sureSend) {
        b.dataset.sureSend = "1"; b.textContent = "تأكيد استبدال جدول الطالب؟";
        msg(m, st.name + " عنده جدول حاليًا على السيرفر. الإرسال هيستبدله بالجدول الجديد مع الحفاظ على الصح والتقييم والملاحظات، وهيبقى جدول واحد بس عندك وعنده. دوس تأكيد الاستبدال للإرسال.", true);
        return;
      }
      var schedules = (st.schedules || []).concat([{ id: "sc" + Date.now(), title: p.title, kind: p.kind || "classic", data: sendData, multitrack: sendAjza ? JSON.parse(JSON.stringify(sendAjza)) : null, showMain: true, showAjza: true, at: new Date().toISOString().slice(0, 10) }]);
      msg(m, "جاري الإرسال والحفظ على السيرفر…", true);
      setSchedules(st, schedules).then(function () {
        st.schedules = mergeSchedules(schedules);
        if (window.showToast) showToast("اتسجل الجدول على السيرفر ✓ وهيظهر عند " + st.name);
        renderStudents(ov);
      }, function (e) { msg(m, "ما اتسجلش على السيرفر: " + friendly(e)); });
    } else if (act === "change-secret") {
      var box = ov.querySelector("#stuSecretBox" + b.dataset.i);
      if (box) {
        box.style.display = box.style.display === "none" ? "" : "none";
        if (box.style.display !== "none") { var inp = box.querySelector("input"); if (inp) inp.focus(); }
      }
    } else if (act === "save-secret") {
      var secretInp = ov.querySelector("#stuNewSecret" + b.dataset.i);
      var newSecret = secretInp ? secretInp.value.trim() : "";
      if (!/^[0-9]{6}$/.test(newSecret)) return msg(m, "الرمز السري الجديد لازم يكون 6 أرقام.");
      msg(m, "جاري تغيير الرمز…", true);
      changeStudentSecret(st, newSecret).then(function () {
        if (secretInp) secretInp.value = "";
        var box2 = ov.querySelector("#stuSecretBox" + b.dataset.i); if (box2) box2.style.display = "none";
        msg(m, "تم تغيير الرمز السري على السيرفر ✓ ادي " + st.name + " الرمز الجديد، والقديم ما عادش يشتغل.", true);
      }, function (e) { msg(m, "ما اتغيّرش على السيرفر: " + friendly(e)); });
    } else if (act === "new") {
      draftSet({ studentId: st.id, studentName: st.name, projectId: null, scheduleId: "sc" + Date.now(),
        confirmedReplace: false, syncedOnce: false, at: new Date().toISOString() });
      closeOverlay();
      var nb = document.getElementById("btnNewProj"); if (nb) nb.click();
      autosaveBadge("جدول " + st.name + ": الحفظ التلقائي شغال، اكتب وسيب الباقي علينا", true);
      if (window.showToast) showToast("اعمل جدول " + st.name + "، والحفظ التلقائي هيحفظه ويوصله للطالب حتى لو نسيت تدوس حفظ");
    } else if (act === "del") {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "تأكيد حذف الطالب؟"; return; }
      deleteStudent(st).then(function () { renderStudents(ov); }, function (e) { msg(m, "ما اتحذفش من السيرفر: " + friendly(e)); });
    } else if (act === "del-sched") {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "تأكيد حذف الجدول؟"; return; }
      var schedules2 = (st.schedules || []).filter(function (_, j) { return j !== +b.dataset.j; });
      setSchedules(st, schedules2).then(function () { renderStudents(ov); }, function (e) { msg(m, "ما اتسجلش على السيرفر: " + friendly(e)); });
    } else if (act === "view-sched") {
      var scv = (st.schedules || [])[+b.dataset.j]; if (!scv) return;
      document.body.classList.remove("student-readonly");
      var copyId = "teacher-view-" + st.id + "-" + (scv.id || b.dataset.j);
      teacherView = { student: st, index: +b.dataset.j, copyId: copyId };
      document.body.classList.add("teacher-viewing-student");
      openScheduleCopy({ id: copyId, title: scv.title, status: "active", kind: "classic", createdAt: scv.at, data: withAjza(scv), multitrack: scv.multitrack ? JSON.parse(JSON.stringify(scv.multitrack)) : null });
      var subT = document.getElementById("hdrSub"); if (subT) subT.textContent = "";
      ensureBothTables(st, scv, "view");
      scheduleHead(st, scv, "view");
      teacherBar(st);
      window.scrollTo(0, 0);
    } else if (act === "edit-sched") {
      var sc = (st.schedules || [])[+b.dataset.j]; if (!sc) return;
      document.body.classList.remove("student-readonly");
      var editId = "teacher-edit-" + st.id + "-" + (sc.id || b.dataset.j);
      teacherView = { student: st, index: +b.dataset.j, copyId: editId };
      document.body.classList.add("teacher-viewing-student", "teacher-editing-student");
      openScheduleCopy({ id: editId, title: sc.title, status: "active", kind: "classic", createdAt: sc.at, data: withAjza(sc), multitrack: sc.multitrack ? JSON.parse(JSON.stringify(sc.multitrack)) : null });
      /* صفحة التعديل: الإعدادات ظاهرة، وجدول الحفظ وجدول الأجزاء تحت بعض في نفس الصفحة */
      document.body.classList.remove("sheet-first");
      document.body.classList.add("settings-open");
      ensureBothTables(st, sc, "edit");
      scheduleHead(st, sc, "edit");
      teacherBar(st);
      window.scrollTo(0, 0);
    }
  }

  /* ----- الطالب ----- */
  var studentCreds = null;
  function studentScreen() {
    var ov = openOverlay(head("دخول الطالب", true) +
      '<div class="stu-card"><b>ادخل برقم هويتك والرمز السري</b>' +
      '<label class="stu-note" style="display:block;margin-top:10px">رقم هويتك</label>' +
      '<input id="stuLoginNid" placeholder="رقم الهوية / البطاقة" inputmode="numeric" dir="ltr" style="text-align:left">' +
      '<label class="stu-note" style="display:block;margin-top:10px">الرمز السري (٦ أرقام)</label>' +
      '<input id="stuLoginSecret" placeholder="الرمز السري 6 أرقام" type="password" dir="ltr" style="text-align:left">' +
      '<div class="stu-row"><button type="button" class="btn btn-primary" id="stuLogin">دخول</button></div>' +
      '<div class="stu-msg" id="stuLoginMsg"></div>' +
      '<p class="stu-note">معلمك يضيف رقم هويتك الأول على حلقته، وبعدين تدخل برقم هويتك والرمز السري اللي سلّمه لك فتلاقي جدولك.</p>' +
      '<p class="stu-note">نسيت الرمز السري؟ كلم الشيخ وهو يغيّره لك من عنده.</p></div>' +
      '<div class="stu-card" style="text-align:center"><b>المصحف بس</b>' +
      '<p class="stu-note">اقرأ المصحف فقط، دون دخول ودون حساب، وارجع لصفحة الدخول في أي وقت.</p>' +
      '<div class="stu-row"><button type="button" class="btn btn-primary" id="stuMushafOnly" style="width:100%;padding:14px">المصحف بس — قراءة فقط</button></div></div>');
    var m = ov.querySelector("#stuLoginMsg");
    ov.querySelector("#stuMushafOnly").onclick = function () {
      closeOverlay(); hideStudentNav();
      if (window.__masarMushafOnly) window.__masarMushafOnly(function () { studentScreen(); });
    };
    function showStudentMismatch(role) {
      var isSup = role === "supervisor";
      var ar = "معلم";
      var arDef = "المعلم";
      var arPl = "المعلمين";
      var oldCard = ov.querySelector("#stuRoleMismatch");
      if (oldCard) oldCard.remove();
      var card = document.createElement("div");
      card.className = "stu-card"; card.id = "stuRoleMismatch";
      card.innerHTML = (isSup ? "<b>قسم المشرف غير متاح حاليًا</b>" : "<b>ده حساب " + ar + "، ادخل من تبويب " + arDef + "</b>") +
        '<p class="stu-note">' + (isSup ? "الحساب ده حساب مشرف قديم، وقسم المشرف غير متاح حاليًا في التطبيق. " : "الحساب ده موجود عند " + arPl) +
        "، وانت مختار تبويب الطالب. رقم الهوية فريد في المنظومة كلها، " +
        "فما ينفعش تعمل حساب طالب تاني بنفس رقم الهوية، وما اتعملش أي حساب جديد. اختار اللي يناسبك:</p>" +
        '<div class="stu-row"><button type="button" class="btn btn-primary" id="stuNewAccount">' +
        "إنشاء حساب جديد كطالب</button></div>" +
        '<p class="stu-note">حساب الطالب الجديد يكون برقم هوية الطالب اللي معلمه أضافه بيه على حلقته، ' +
        "وبالرمز السري اللي سلّمه له. لو لسه ما أضافكش طالبًا، كلم معلمك يضيف رقم هويتك على الحلقة الأول.</p>" +
        (isSup ? "" : '<div class="stu-row"><button type="button" class="btn btn-outline" id="stuCorrectTab">' +
        "الدخول بدوري الصحيح (" + ar + ") من نفس التطبيق</button></div>");
      var wrap = ov.querySelector(".stu-wrap");
      wrap.insertBefore(card, wrap.children[1] || null);
      card.querySelector("#stuNewAccount").onclick = function () {
        card.remove();
        var nidEl = ov.querySelector("#stuLoginNid");
        var secEl = ov.querySelector("#stuLoginSecret");
        if (nidEl) { nidEl.value = ""; nidEl.focus(); }
        if (secEl) secEl.value = "";
        msg(m, "اكتب رقم هوية الطالب اللي معلمك أضافه على الحلقة، والرمز السري اللي سلّمه لك، ودوس «دخول».", true);
      };
      var correctBtn = card.querySelector("#stuCorrectTab");
      if (correctBtn) correctBtn.onclick = function () {
        location.replace("index.html?role=teacher");
      };
      msg(m, "");
      card.scrollIntoView();
    }
    ov.querySelector("#stuLogin").onclick = function () {
      var nid = ov.querySelector("#stuLoginNid").value.trim(), secret = ov.querySelector("#stuLoginSecret").value.trim();
      if (!nid) return msg(m, "اكتب رقم الهوية / البطاقة.");
      if (!secret) return msg(m, "اكتب الرمز السري.");
      if (!/^[0-9]{6}$/.test(secret)) {
        /* ممكن تكون كلمة سر معلم دخل بيها تطبيق الطالب */
        msg(m, "لحظة…", true);
        return roleHintStudent(nid, secret).then(function (role) {
          if (role === "teacher" || role === "supervisor") showStudentMismatch(role);
          else msg(m, "الرمز السري للطالب 6 أرقام. لو ده حساب معلم، بدّل التبويب لدورك الصحيح في صفحة الدخول.");
        });
      }
      msg(m, "جاري الدخول…", true);
      studentLogin(nid, secret).then(function (st) {
        purgeStudentLocal();
        studentCreds = { nid: nid, secret: secret };
        save(STUKEY, studentCreds); /* الدخول يفضل محفوظ على الجهاز لحد ما يعمل خروج بنفسه */
        studentHome(st);
      }, function (e) {
        if (/invalid_credentials/.test(String((e && e.message) || ""))) {
          return roleHintStudent(nid, secret).then(function (role) {
            if (role === "teacher" || role === "supervisor") {
              showStudentMismatch(role);
              return;
            }
            msg(m, friendly(e));
          });
        }
        msg(m, friendly(e));
      });
    };
  }
  /* ----- أقسام الطالب: خطتي / الدرس الوقتي / الدرس اللي فات / مدى التزامي / المصحف / حسابي ----- */
  var studentSection = "plan";
  var WEEKDAYS_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  function isoOf(dt) { return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0"); }
  function schoolDays(startIso, count) {
    var out = [], p = String(startIso || "").split("-").map(Number);
    var dt = (p.length === 3 && p[0]) ? new Date(p[0], p[1] - 1, p[2], 12) : new Date();
    var guard = 0;
    while (out.length < count && guard++ < 200) {
      var wd = dt.getDay();
      if (wd !== 5 && wd !== 6) out.push({ iso: isoOf(dt), dayName: WEEKDAYS_AR[wd] });
      dt = new Date(dt.getTime() + 86400000);
    }
    return out;
  }
  /* تجهيز بيانات آخر جدول: صفوف الحفظ من نفس محرك الجدول، وخطة الأجزاء، والصح */
  function primeStudentSchedule(st) {
    var scheds = st.schedules || [];
    if (!scheds.length) return null;
    var sc = scheds[scheds.length - 1];
    document.body.classList.add("student-readonly");
    openScheduleCopy({ id: "student-view-" + st.national_id, title: sc.title, status: "active", kind: "classic", createdAt: sc.at, data: withAjza(sc), multitrack: sc.multitrack ? JSON.parse(JSON.stringify(sc.multitrack)) : null });
    ensureBothTables(st, sc, "student");
    var rows = (window.__masarSheetData && window.__masarSheetData.rows) || [];
    var data = withAjza(sc);
    var days = schoolDays(data.inCalDate || sc.at || isoOf(new Date()), Math.max(rows.length, 20));
    var ajzaPlan = (window.__masarMultitrack && window.__masarMultitrack.plan) ? window.__masarMultitrack.plan() : [];
    var ajzaState = (window.__masarMultitrack && window.__masarMultitrack.state) ? window.__masarMultitrack.state() : { marks: {}, ratings: {} };
    return { sc: sc, data: data, rows: rows, days: days, ajzaPlan: ajzaPlan, ajzaState: ajzaState,
             checks: (data.marks && data.marks.checks) || {}, evals: (data.marks && data.marks.evals) || {} };
  }
  function lessonAt(P, idx) {
    if (!P || idx < 0 || idx >= P.rows.length) return null;
    var r = P.rows[idx], d = P.days[idx] || {}, ck = P.checks[idx] || {};
    var parts = [];
    if (r.newText && r.newText !== "—") parts.push({ label: "الحفظ", text: r.newText, done: !!ck.new });
    if (r.minorText && r.minorText !== "—") parts.push({ label: "المراجعة الصغرى", text: r.minorText, done: !!ck.minor });
    if (r.majorText && r.majorText !== "—") parts.push({ label: "المراجعة الكبرى", text: r.majorText, done: !!ck.major });
    var aj = P.ajzaPlan[idx];
    if (aj && aj.items) aj.items.forEach(function (it) {
      parts.push({ label: "مراجعة الأجزاء", text: it.type + ": " + it.range + " (" + it.pages + ")",
                   done: !!(P.ajzaState.marks && P.ajzaState.marks[(idx + 1) + "-" + it.id]) });
    });
    return { idx: idx, dayName: r.dayName || d.dayName || "", dateLabel: r.dateLabel || "", iso: d.iso || "",
             parts: parts, eval: P.evals[idx] || "",
             ajzaEval: (P.ajzaState.ratings && (P.ajzaState.ratings[(idx + 1) + "-eval"] || P.ajzaState.ratings[idx + 1])) || "" };
  }
  function lessonCardHtml(title, L, emptyText) {
    if (!L) return '<div class="stu-card"><b>' + esc(title) + '</b><p class="stu-note">' + esc(emptyText) + '</p></div>';
    var rows = L.parts.map(function (pt) {
      return '<div class="stu-lesson-row"><b>' + esc(pt.label) + '</b><span>' + esc(pt.text) + '</span>' +
        '<span class="stu-check' + (pt.done ? "" : " no") + '">' + (pt.done ? "✓" : "لسه") + '</span></div>';
    }).join("");
    var ev = L.eval || L.ajzaEval;
    return '<div class="stu-card"><b>' + esc(title) + '</b>' +
      '<p class="stu-note">' + esc(L.dayName) + (L.dateLabel ? " — " + esc(L.dateLabel) : "") + '</p>' +
      (rows || '<p class="stu-note">لا يوجد درس في هذا اليوم.</p>') +
      (ev ? '<div class="stu-lesson-row"><b>التقييم</b><span>' + esc(ev) + '</span></div>' : "") + '</div>';
  }
  function commitment(P) {
    var today = isoOf(new Date()), done = 0, total = 0;
    if (!P) return { done: 0, total: 0, pct: 0 };
    P.rows.forEach(function (r, idx) {
      if (!P.days[idx] || P.days[idx].iso >= today) return;
      var L = lessonAt(P, idx);
      L.parts.forEach(function (pt) { total++; if (pt.done) done++; });
    });
    return { done: done, total: total, pct: total ? Math.round(done * 100 / total) : 0 };
  }
  var EVAL_SCORE = { "ممتاز": 4, "جيد جدًا": 3, "جيد": 2, "يُعاد": 1 };
  function evalLabel(avg) {
    if (!avg) return "";
    return avg >= 3.5 ? "ممتاز" : avg >= 2.5 ? "جيد جدًا" : avg >= 1.5 ? "جيد" : "يُعاد";
  }
  /* التقييم الأسبوعي والشهري: نسبة الصح + متوسط تقييم الشيخ، من بيانات الجدول نفسه */
  function periodEval(sc, fromIdx, toIdx) {
    var data = withAjza(sc), marks = data.marks || {}, checks = marks.checks || {}, evals = marks.evals || {};
    var aj = data.ajzaReview || {}, ajMarks = aj.marks || {}, ajRatings = aj.ratings || {};
    var kinds = [];
    if (data.showNew !== false && +data.newQty > 0) kinds.push("new");
    if (data.showMinor && +data.minorQty > 0) kinds.push("minor");
    if (data.showMajor && +data.majorQty > 0) kinds.push("major");
    if (!kinds.length) kinds = ["new"];
    var ajTracks = (aj.tracks || []).filter(function (t) { return t.enabled !== false && t.type && t.days; });
    var done = 0, total = 0, score = 0, scoreN = 0;
    for (var i = fromIdx; i <= toIdx; i++) {
      kinds.forEach(function (k) { total++; if (checks[i] && checks[i][k]) done++; });
      ajTracks.forEach(function (t) {
        if (i + 1 <= +t.days) { total++; if (ajMarks[(i + 1) + "-" + t.id]) done++; }
      });
      if (EVAL_SCORE[evals[i]]) { score += EVAL_SCORE[evals[i]]; scoreN++; }
      var ar = ajRatings[(i + 1) + "-eval"] || ajRatings[i + 1];
      if (EVAL_SCORE[ar]) { score += EVAL_SCORE[ar]; scoreN++; }
    }
    return { done: done, total: total, pct: total ? Math.round(done * 100 / total) : 0,
             label: scoreN ? evalLabel(score / scoreN) : "" };
  }
  function weeklyMonthly(sc) {
    var data = withAjza(sc);
    var days = schoolDays(data.inCalDate || sc.at || isoOf(new Date()), 20);
    var today = isoOf(new Date()), lastIdx = -1;
    days.forEach(function (d, i) { if (d.iso <= today) lastIdx = i; });
    if (lastIdx < 0) lastIdx = 0;
    var weekStart = Math.floor(lastIdx / 5) * 5;
    return { week: periodEval(sc, weekStart, Math.min(weekStart + 4, 19)),
             month: periodEval(sc, 0, 19), weekNo: Math.floor(lastIdx / 5) + 1 };
  }
  function evalCardsHtml(sc) {
    if (!sc) return "";
    var wm = weeklyMonthly(sc);
    function card(title, e) {
      return '<div><b>' + title + '</b><div class="stu-eval-pct">' + e.pct + '٪</div>' +
        '<div class="stu-note">أنجز ' + e.done + ' من ' + e.total + (e.label ? ' — التقييم: <b>' + esc(e.label) + '</b>' : '') + '</div></div>';
    }
    return '<div class="stu-eval-grid">' + card("التقييم الأسبوعي", wm.week) + card("التقييم الشهري", wm.month) + '</div>';
  }
  function showStudentNav(st, active) {
    studentSection = active || studentSection;
    var nav = document.getElementById("stuBottomNav");
    if (!nav) {
      nav = document.createElement("nav"); nav.id = "stuBottomNav";
      nav.innerHTML =
        '<button type="button" data-sec="plan"><span class="stu-nav-ic">🗂️</span><span>خطتي</span></button>' +
        '<button type="button" data-sec="today"><span class="stu-nav-ic">📖</span><span>الوقتي</span></button>' +
        '<button type="button" data-sec="prev"><span class="stu-nav-ic">↩️</span><span>اللي فات</span></button>' +
        '<button type="button" data-sec="commit"><span class="stu-nav-ic">🎯</span><span>التزامي</span></button>' +
        '<button type="button" data-sec="mushaf"><span class="stu-nav-ic">🕌</span><span>المصحف</span></button>' +
        '<button type="button" data-sec="account"><span class="stu-nav-ic">⚙️</span><span>حسابي</span></button>';
      document.body.appendChild(nav);
      nav.querySelectorAll("[data-sec]").forEach(function (b) {
        b.onclick = function () {
          if (!currentStudent) return;
          var sec = b.dataset.sec;
          if (sec === "mushaf" || !studentCreds) { studentSectionScreen(currentStudent, sec); return; }
          /* كل فتح لقسم يجيب أحدث نسخة من السيرفر، لا نسخة محلية قديمة */
          studentLogin(studentCreds.nid, studentCreds.secret).then(function (fresh) {
            currentStudent = fresh; studentSectionScreen(fresh, sec);
          }, function (e) {
            if (/invalid_credentials|locked/.test(String((e && e.message) || ""))) {
              notify("انتهى دخولك", "رمزك السري اتغيّر أو الحساب موقوف. سجّل دخولك من جديد بالرمز الحالي.");
              studentLogout(); return;
            }
            notify("تعذّر جلب أحدث نسخة من السيرفر", friendly(e));
          });
        };
      });
    }
    nav.style.display = "";
    nav.querySelectorAll("[data-sec]").forEach(function (b) { b.classList.toggle("on", b.dataset.sec === studentSection); });
  }
  function hideStudentNav() {
    var nav = document.getElementById("stuBottomNav"); if (nav) nav.style.display = "none";
    document.body.classList.remove("student-mushaf");
  }
  function studentSectionScreen(st, sec) {
    currentStudent = st;
    var bar = document.getElementById("stuStudentBar"); if (bar) bar.remove();
    if (sec === "own") { sec = "plan"; }
    if (false) {
      closeOverlay(); enterOwn(st); showStudentNav(st, "own");
      var t2 = document.getElementById("hdrTitle"); if (t2) t2.textContent = "مشاريعي";
      var s2 = document.getElementById("hdrSub"); if (s2) s2.textContent = "مشاريعك الخاصة — كل مزايا مسار";
      if (typeof go === "function") go("home");
      return;
    }
    exitOwn();
    if (sec === "mushaf") {
      closeOverlay(); clearScheduleHead();
      document.body.classList.remove("student-readonly");
      document.body.classList.add("student-mushaf");
      showStudentNav(st, "mushaf");
      var ttl = document.getElementById("hdrTitle"); if (ttl) ttl.textContent = "المصحف";
      var sub = document.getElementById("hdrSub"); if (sub) sub.textContent = "مصحف المدينة ١٤٤١ هـ";
      if (typeof go === "function") go("mushaf");
      return;
    }
    document.body.classList.remove("student-mushaf");
    if (sec === "plan") return studentHome(st);
    if (sec === "account") return studentSettings(st);
    var P = primeStudentSchedule(st);
    var today = isoOf(new Date());
    var todayIdx = -1, prevIdx = -1, nextIdx = -1;
    if (P) P.days.forEach(function (d, i) {
      if (i >= P.rows.length) return;
      if (d.iso === today) todayIdx = i;
      if (d.iso < today) prevIdx = i;
      if (d.iso > today && nextIdx === -1) nextIdx = i;
    });
    var html = "";
    if (sec === "today") {
      html = head("الدرس الوقتي", true) +
        (todayIdx >= 0 ? lessonCardHtml("درس النهاردة", lessonAt(P, todayIdx), "")
          : lessonCardHtml("الدرس الجاي", lessonAt(P, nextIdx), "لسه الشيخ ما بعتش جدول، أو الخطة خلصت."));
    } else if (sec === "prev") {
      html = head("الدرس اللي فات", true) +
        lessonCardHtml("آخر درس فات", lessonAt(P, prevIdx), "لسه مفيش درس فات في خطتك.");
    } else if (sec === "commit") {
      var c = commitment(P);
      html = head("مدى التزامي بالخطة", true) +
        '<div class="stu-card"><div class="stu-big-pct">' + c.pct + '٪</div>' +
        '<div class="stu-progress"><i style="width:' + c.pct + '%"></i></div>' +
        '<p class="stu-note" style="text-align:center">' +
        (c.total ? ("أنجزت " + c.done + " من " + c.total + " في اللي فات من خطتك")
                 : "لسه مفيش أيام فاتت في خطتك عشان نحسب التزامك.") + '</p></div>' +
        (P ? '<div class="stu-card">' + evalCardsHtml(P.sc) + '</div>' : "") +
        lessonCardHtml("الدرس اللي فات", lessonAt(P, prevIdx), "لسه مفيش درس فات في خطتك.");
    }
    openOverlay(html);
    showStudentNav(st, sec);
  }
  function studentHome(st) {
    exitOwn();
    currentStudent = st; window.__masarCurrentStudent = st; document.dispatchEvent(new CustomEvent("masar:student", { detail: st })); document.body.classList.remove("student-mushaf");
    var scheds = st.schedules || [];
    if (scheds.length) { viewSchedule(st, scheds[scheds.length - 1]); return; }
    var ov = openOverlay(head("خطتي — أهلًا " + st.name, true) +
      '<div class="stu-card stu-note">لسه الشيخ ما بعتش جدول. دوس «تحديث» بعد شوية.</div>' +
      '<div class="stu-row"><button type="button" class="btn btn-outline" id="stuRefresh">تحديث</button>' +
      '<button type="button" class="btn btn-outline" id="stuSettings">الإعدادات</button>' +
      '<button type="button" class="btn btn-outline" id="stuLogout">تسجيل خروج</button></div>' +
      '<div class="stu-msg" id="stuHomeMsg"></div>');
    ov.querySelector("#stuRefresh").onclick = function () {
      var m = ov.querySelector("#stuHomeMsg"); msg(m, "جاري التحديث…", true);
      studentLogin(studentCreds.nid, studentCreds.secret).then(studentHome, function (e) { msg(m, friendly(e)); });
    };
    ov.querySelector("#stuLogout").onclick = studentLogout;
    ov.querySelector("#stuSettings").onclick = function () { studentSettings(st); };
    showStudentNav(st, "plan");
  }
  function studentLogout() {
    confirmLogout(function () { doStudentLogout(); });
  }
  function doStudentLogout() {
    exitOwn();
    studentCreds = null; currentStudent = null; purgeStudentLocal();
    clearAllSessions();
    document.body.classList.remove("student-readonly"); clearScheduleHead(); hideStudentNav();
    location.replace("index.html?role=student");
  }
  /* تنبيه الطالب بدرس النهاردة مرة واحدة في اليوم، من الجدول المعروض نفسه */
  function notifyStudentToday(st, sc) {
    try {
      var today = isoOf(new Date());
      var key = "masar_stu_notify_" + today;
      if (localStorage.getItem(key)) return;
      var data = withAjza(sc);
      var rows = (window.__masarSheetData && window.__masarSheetData.rows) || [];
      var days = schoolDays(data.inCalDate || sc.at || today, Math.max(rows.length, 20));
      var idx = -1;
      days.forEach(function (d, i) { if (d.iso === today && i < rows.length) idx = i; });
      if (idx < 0) return;
      var ajPlan = (window.__masarMultitrack && window.__masarMultitrack.plan) ? window.__masarMultitrack.plan() : [];
      var ajState = (window.__masarMultitrack && window.__masarMultitrack.state) ? window.__masarMultitrack.state() : { marks: {} };
      var P = { rows: rows, days: days, ajzaPlan: ajPlan, ajzaState: ajState,
                checks: (data.marks && data.marks.checks) || {}, evals: (data.marks && data.marks.evals) || {} };
      var L = lessonAt(P, idx);
      if (!L || !L.parts.length) return;
      localStorage.setItem(key, "1");
      var left = L.parts.filter(function (p) { return !p.done; });
      if (!left.length) notify("أنجزت درس النهاردة ✓", L.parts.map(function (p) { return p.label + ": " + p.text; }).join("، "));
      else notify("أنجز درس النهاردة", left.map(function (p) { return p.label + ": " + p.text; }).join("، "));
    } catch (e) {}
  }
  var currentStudent = null;
  function studentSettings(st) {
    currentStudent = st;
    var ov = openOverlay(head("حسابي", true) +
      '<div class="stu-card"><b>الحساب</b>' +
      '<div class="set-row" id="stuAcctTypeRow"><div class="set-label">نوع الحساب</div><span class="set-value"><b>حساب طالب</b></span></div>' +
      '<p class="stu-note">الاسم: ' + esc(st.name) + '</p>' +
      '<p class="stu-note">رقم الهوية / البطاقة: <span dir="ltr">' + esc(st.national_id) + '</span></p>' +
      '<p class="stu-note">عدد جداولي: ' + ((st.schedules || []).length) + '</p>' +
      '<p class="stu-note">رقم الإصدار: <b>2.1</b></p></div>' +
      '<div class="stu-card"><b>تغيير الرمز السري</b>' +
      '<label class="stu-note" style="display:block;margin-top:10px">الرمز السري الحالي</label>' +
      '<input id="stuSecretOld" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" dir="ltr" style="text-align:left">' +
      '<label class="stu-note" style="display:block;margin-top:10px">الرمز السري الجديد (٦ أرقام)</label>' +
      '<input id="stuSecretNew" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" dir="ltr" style="text-align:left">' +
      '<label class="stu-note" style="display:block;margin-top:10px">تأكيد الرمز السري الجديد</label>' +
      '<input id="stuSecretNew2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" dir="ltr" style="text-align:left">' +
      '<div class="stu-row"><button type="button" class="btn btn-primary" id="stuSecretChange">تغيير الرمز السري</button></div>' +
      '<div class="stu-msg" id="stuSecretMsg"></div></div>' +
      '<div class="stu-card"><b>الإعدادات</b>' +
      '<div class="stu-row"><button type="button" class="btn btn-outline" id="stuInstructions">التعليمات</button>' +
      '<button type="button" class="btn btn-outline" id="stuNotifyBtn2">تفعيل الإشعارات</button>' +
      '<button type="button" class="btn btn-outline" id="stuRefresh2">تحديث</button>' +
      '<button type="button" class="btn btn-outline" id="stuLogout2">تسجيل خروج</button></div></div>' +
      '<div class="stu-msg" id="stuAcctMsg"></div>');
    ov.querySelector("#stuRefresh2").onclick = function () {
      var m = ov.querySelector("#stuAcctMsg"); msg(m, "جاري التحديث…", true);
      studentLogin(studentCreds.nid, studentCreds.secret).then(function (st2) { currentStudent = st2; studentSettings(st2); },
        function (e) { msg(m, friendly(e)); });
    };
    ov.querySelector("#stuSecretChange").onclick = function () {
      var sm = ov.querySelector("#stuSecretMsg");
      var oldS = ov.querySelector("#stuSecretOld").value.trim();
      var newS = ov.querySelector("#stuSecretNew").value.trim();
      var newS2 = ov.querySelector("#stuSecretNew2").value.trim();
      if (!/^[0-9]{6}$/.test(oldS)) return msg(sm, "اكتب رمزك السري الحالي (٦ أرقام).");
      if (!/^[0-9]{6}$/.test(newS)) return msg(sm, "الرمز السري الجديد لازم يكون ٦ أرقام.");
      if (newS !== newS2) return msg(sm, "تأكيد الرمز الجديد مش زي الرمز الجديد. اكتبه تاني.");
      if (newS === oldS) return msg(sm, "الرمز الجديد زي الحالي. اختار رمزًا مختلفًا.");
      msg(sm, "جاري التغيير…", true);
      studentChangeOwnSecret(st.national_id, oldS, newS).then(function () {
        /* تحديث بيانات الدخول المحفوظة على الجهاز بالرمز الجديد */
        studentCreds = { nid: st.national_id, secret: newS };
        save(STUKEY, studentCreds);
        ov.querySelector("#stuSecretOld").value = "";
        ov.querySelector("#stuSecretNew").value = "";
        ov.querySelector("#stuSecretNew2").value = "";
        msg(sm, "تم تغيير الرمز السري ✓ ادخل بعد كده برقم هويتك والرمز الجديد.", true);
      }, function (e) {
        var m2 = String((e && e.message) || e || "");
        if (/invalid_credentials/.test(m2)) return msg(sm, "الرمز السري الحالي غير صحيح.");
        msg(sm, friendly(e));
      });
    };
    ov.querySelector("#stuInstructions").onclick = function () { if (window.__masarInstructions) window.__masarInstructions.open(); };
    ov.querySelector("#stuNotifyBtn2").onclick = function () { enableNotifications(); };
    ov.querySelector("#stuLogout2").onclick = studentLogout;
    showStudentNav(st, "account");
  }
  function studentBar(st, sc) {
    var old = document.getElementById("stuStudentBar"); if (old) old.remove();
    var bar = document.createElement("div");
    bar.className = "stu-teacher-bar"; bar.id = "stuStudentBar";
    bar.innerHTML = "<span>" + esc((sc && sc.title) || "جدول الحفظ والمراجعة") + "</span>" +
      '<button type="button" class="btn btn-light" id="stuStudentRefresh">تحديث</button>';
    document.body.appendChild(bar);
    bar.querySelector("#stuStudentRefresh").onclick = function () {
      if (studentCreds) studentLogin(studentCreds.nid, studentCreds.secret).then(studentHome, function (e) {
        if (/invalid_credentials|locked/.test(String((e && e.message) || ""))) {
          notify("انتهى دخولك", "رمزك السري اتغيّر أو الحساب موقوف. سجّل دخولك من جديد بالرمز الحالي.");
          studentLogout(); return;
        }
        notify("تعذّر جلب أحدث نسخة من السيرفر", friendly(e));
      });
      else studentHome(st);
    };
  }
  function viewSchedule(st, sc) {
    if (!sc) return;
    teacherView = null;
    document.body.classList.add("student-readonly");
    currentStudent = st; window.__masarCurrentStudent = st; document.dispatchEvent(new CustomEvent("masar:student", { detail: st }));
    openScheduleCopy({ id: "student-view-" + st.national_id, title: sc.title, status: "active", kind: "classic", createdAt: sc.at, data: withAjza(sc), multitrack: sc.multitrack ? JSON.parse(JSON.stringify(sc.multitrack)) : null });
    var ttl = document.getElementById("hdrTitle"); if (ttl) ttl.textContent = "جدول الحفظ والمراجعة";
    var sub = document.getElementById("hdrSub"); if (sub) sub.textContent = "";
    var chip = document.getElementById("acctChip"); if (chip) chip.style.display = "none";
    ensureBothTables(st, sc, "student");
    scheduleHead(st, sc, "student");
    studentBar(st, sc);
    showStudentNav(st, "plan");
    window.scrollTo(0, 0);
    notifyStudentToday(st, sc);
  }

  /* ----- خطط الطلاب في صفحة المشاريع -----
     قسم منفصل تحت مشاريع المعلم الخاصة: كل طالب خطة باسمه من
     بيانات السيرفر الحالية (حلقات المعلم وطلابه وجداولهم)، قابلة
     للفتح، ولا تُكتب في masar_projects فلا تختلط بمشاريع المعلم
     ولا تكسر عزل الطلاب (المعلم يرى طلابه هو فقط من عرضه). */
  var studentPlansCache = null, studentPlansLoading = false, teacherOverviewCache = null;
  function studentPlansData() {
    var IL = window.MasarIdLink;
    function fromStudents(students, circleOf) {
      var out = [];
      (students || []).forEach(function (st) {
        if (st.archived_at) return;
        (st.schedules || []).forEach(function (sc, j) {
          out.push({ student: st, circle: circleOf ? circleOf(st) : (st.circle_name || ""),
                     schedule: sc, index: j });
        });
      });
      return out;
    }
    if (IL && IL.teacherOverview) {
      return IL.detect().then(function () {
        if (!IL.getSession("teacher")) throw new Error("no_teacher_session");
        return IL.teacherOverview();
      }).then(function (ov) {
        teacherOverviewCache = ov;
        var out = [];
        (ov.circles || []).forEach(function (c) {
          out = out.concat(fromStudents(c.students, function () { return c.name; }));
        });
        out = out.concat(fromStudents(ov.unassigned_students, function () { return ""; }));
        return out;
      }).catch(function () {
        return listStudents().then(function (rows) { return fromStudents(rows, null); });
      });
    }
    return listStudents().then(function (rows) { return fromStudents(rows, null); });
  }
  function ensureStudentPlansSection() {
    var screen = document.querySelector('[data-s="projects"]');
    if (!screen) return null;
    var sec = document.getElementById("stuPlansSection");
    if (!sec) {
      sec = document.createElement("div");
      sec.id = "stuPlansSection";
      sec.innerHTML = '<div class="row-h" style="margin-top:22px"><h3>خطط الطلاب ' +
        '<span class="count-badge" id="stuPlansCount">٠</span></h3></div>' +
        '<div id="stuPlansList"><div class="empty-m">جاري تحميل خطط الطلاب…</div></div>';
      screen.appendChild(sec);
    }
    return sec;
  }
  function planLessons(sc) { return (sc && Array.isArray(sc.lessons)) ? sc.lessons : []; }
  function renderStudentPlans(force) {
    if (IS_STUDENT || IS_SUPERVISOR) return Promise.resolve([]);
    var sec = ensureStudentPlansSection();
    if (!sec) return Promise.resolve([]);
    var list = sec.querySelector("#stuPlansList");
    var count = sec.querySelector("#stuPlansCount");
    function paint(plans) {
      var qEl = document.getElementById("projSearch");
      var q = qEl ? qEl.value.trim() : "";
      var shown = plans.filter(function (it) {
        if (!q) return true;
        var hay = it.student.name + " " + it.student.national_id + " " +
          (it.schedule.title || "") + " " + (it.circle || "");
        return hay.indexOf(q) !== -1;
      });
      if (count) count.textContent = String(plans.length);
      if (!plans.length) {
        list.innerHTML = '<div class="empty-m">لا توجد خطط طلاب بعد. ضيف طلابك وجداولهم من «طلابي».</div>';
        return;
      }
      if (!shown.length) {
        list.innerHTML = '<div class="empty-m">لا توجد خطط طلاب مطابقة للبحث.</div>';
        return;
      }
      list.innerHTML = shown.map(function (it) {
        var i = plans.indexOf(it), sc = it.schedule, lessons = planLessons(sc);
        var done = lessons.filter(function (l) { return l && l.done; }).length;
        var meta = it.student.name + " • " + it.student.national_id +
          (it.circle ? " • " + it.circle : "") +
          (lessons.length ? " • " + done + "/" + lessons.length + " درس" : "");
        return '<div class="stu-card stu-plan-card"><b>' +
          esc(sc.title || ("خطة " + it.student.name)) + '</b>' +
          '<p class="stu-note">' + esc(meta) + '</p>' +
          '<div class="stu-row"><button type="button" class="btn btn-primary" data-stu-plan="' + i + '">فتح الخطة</button></div></div>';
      }).join("");
      list.querySelectorAll("[data-stu-plan]").forEach(function (b) {
        b.onclick = function () { openStudentPlan(plans[+b.dataset.stuPlan]); };
      });
    }
    if (studentPlansCache && !force) { paint(studentPlansCache); return Promise.resolve(studentPlansCache); }
    if (studentPlansLoading) return Promise.resolve(studentPlansCache || []);
    studentPlansLoading = true;
    if (!studentPlansCache) list.innerHTML = '<div class="empty-m">جاري تحميل خطط الطلاب…</div>';
    return studentPlansData().then(function (plans) {
      studentPlansCache = plans; studentPlansLoading = false; paint(plans);
      return plans;
    }, function () {
      studentPlansLoading = false;
      list.innerHTML = '<div class="empty-m">تعذّر جلب خطط الطلاب من السيرفر دلوقتي. تأكد من النت وحاول تاني.' +
        '<div class="stu-row" style="justify-content:center;margin-top:8px"><button type="button" class="btn btn-primary" id="stuPlansRetry">إعادة المحاولة</button></div></div>';
      var rb = list.querySelector("#stuPlansRetry");
      if (rb) rb.onclick = function () { renderStudentPlans(true); };
      return [];
    });
  }
  function openStudentPlan(it) {
    if (!it) return;
    var st = it.student, sc = it.schedule, lessons = planLessons(sc);
    var done = lessons.filter(function (l) { return l && l.done; }).length;
    var body = '<div class="stu-card"><b>' + esc(sc.title || ("خطة " + st.name)) + '</b>' +
      '<p class="stu-note">الطالب: ' + esc(st.name) +
      ' • رقم الهوية: <span dir="ltr">' + esc(st.national_id) + '</span>' +
      (it.circle ? ' • الحلقة: ' + esc(it.circle) : '') + '</p>';
    if (lessons.length) {
      body += '<p class="stu-note">أنجز ' + done + ' من ' + lessons.length + ' درس</p>' +
        lessons.map(function (l) {
          return '<div class="stu-lesson-row"><span>' + esc((l && l.label) || "") + '</span>' +
            '<span class="stu-check' + (l && l.done ? '' : ' no') + '">' +
            (l && l.done ? '✓ تم' : 'لسه') + '</span></div>';
        }).join("");
    } else if (sc.data) {
      body += '<p class="stu-note">جدول حفظ ومراجعة كامل للطالب.</p>' +
        '<div class="stu-row"><button type="button" class="btn btn-primary" id="stuPlanFull">عرض الجدول كاملًا</button></div>';
    } else {
      body += '<p class="stu-note">الخطة دي لسه فاضية.</p>';
    }
    body += '</div>';
    var ov = openOverlay(head("خطة " + st.name) + body);
    var full = ov.querySelector("#stuPlanFull");
    if (full) full.onclick = function () {
      document.body.classList.remove("student-readonly");
      var copyId = "teacher-view-" + st.id + "-" + (sc.id || it.index);
      teacherView = { student: st, index: it.index, copyId: copyId };
      document.body.classList.add("teacher-viewing-student");
      openScheduleCopy({ id: copyId, title: sc.title, status: "active", kind: "classic",
        createdAt: sc.at, data: withAjza(sc),
        multitrack: sc.multitrack ? JSON.parse(JSON.stringify(sc.multitrack)) : null });
      ensureBothTables(st, sc, "view");
      scheduleHead(st, sc, "view");
      teacherBar(st);
      window.scrollTo(0, 0);
    };
  }

  /* ----- أول دخول للمعلم -----
     معلم جديد بلا أي حلقة: شاشة بسيطة تطلب اسم الحلقة واسم
     المعلم بس، وبها تتعمل حلقته الأولى. من عنده حلقة لا تظهر له. */
  var firstCircleShown = false;
  function maybeFirstCircle() {
    var ov = teacherOverviewCache;
    if (firstCircleShown || !ov || (ov.circles || []).length) return;
    firstCircleShown = true;
    var IL = window.MasarIdLink;
    var body = '<div class="stu-card" id="firstCircleCard">' +
      '<h3 style="margin:0 0 8px;color:#5c3d2e">أهلًا بك في مسار</h3>' +
      '<p class="stu-note">سجل اسم الحلقة واسم المعلم بس، وحلقتك الأولى هتتعمل على طول.</p>' +
      '<label class="stu-note">اسم الحلقة</label>' +
      '<input id="fcCircleName" autocomplete="off" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #c9a227;border-radius:12px;font:inherit;margin:4px 0 12px">' +
      '<label class="stu-note">اسم المعلم</label>' +
      '<input id="fcTeacherName" autocomplete="off" value="' + esc((ov.profile && ov.profile.name) || "") + '" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #c9a227;border-radius:12px;font:inherit;margin:4px 0 12px">' +
      '<div class="stu-row"><button type="button" class="btn btn-primary" id="fcCreate" style="width:100%">إنشاء حلقتي</button></div>' +
      '<div class="stu-msg" id="fcMsg" style="margin-top:8px"></div></div>';
    var ovEl = openOverlay(head("أول دخول", true) + body);
    var btn = ovEl.querySelector("#fcCreate");
    btn.onclick = function () {
      var cname = ovEl.querySelector("#fcCircleName").value.trim();
      var tname = ovEl.querySelector("#fcTeacherName").value.trim();
      var m = ovEl.querySelector("#fcMsg");
      if (!cname) { m.textContent = "اكتب اسم الحلقة الأول."; m.className = "stu-msg stu-err"; return; }
      if (!tname) { m.textContent = "اكتب اسم المعلم."; m.className = "stu-msg stu-err"; return; }
      btn.disabled = true; m.textContent = "لحظة…"; m.className = "stu-msg";
      var nid = ov.profile && ov.profile.national_id;
      var saveName = (IL && IL.claimProfile && nid)
        ? IL.claimProfile("teacher", nid, tname, "") : Promise.resolve();
      saveName.then(function () { return IL.teacherCreateCircle(cname); })
        .then(function () {
          ovEl.querySelector("#firstCircleCard").innerHTML =
            '<h3 style="margin:0 0 8px;color:#5c3d2e">تم إنشاء حلقتك ✓</h3>' +
            '<p class="stu-note">حلقة «' + esc(cname) + '» جاهزة يا ' + esc(tname) +
            '. ضيف طلابك عليها من «طلابي» برقم هوية كل طالب.</p>' +
            '<div class="stu-row"><button type="button" class="btn btn-primary" id="fcDone" style="width:100%">تمام</button></div>';
          ovEl.querySelector("#fcDone").onclick = function () {
            closeOverlay(); studentPlansCache = null; prefetchTeacherData();
          };
        })
        .catch(function (e) {
          btn.disabled = false;
          m.textContent = (IL && IL.errAr) ? IL.errAr(e) : "حدث خطأ، حاول مرة أخرى.";
          m.className = "stu-msg stu-err";
        });
    };
  }

  /* ----- جلب تلقائي فور الدخول -----
     أول ما المعلم يدخل تُجلب حلقاته وطلابه وخططهم من السيرفر على
     طول دون زر تحديث أو فتح صفحة، مع حالة تحميل واضحة في الرئيسية
     وخطأ واضح وزر إعادة محاولة إن فشل الجلب. */
  var prefetchPromise = null;
  function fetchBanner(html) {
    var home = document.querySelector('[data-s="home"]');
    if (!home) return null;
    var b = document.getElementById("stuFetchBanner");
    if (!b) {
      b = document.createElement("div");
      b.id = "stuFetchBanner"; b.className = "stu-card"; b.setAttribute("aria-live", "polite");
      var entry = document.getElementById("stuEntry");
      if (entry && entry.nextSibling) home.insertBefore(b, entry.nextSibling);
      else home.appendChild(b);
    }
    if (html == null) { b.remove(); return null; }
    b.innerHTML = html;
    return b;
  }
  function prefetchTeacherData() {
    if (IS_STUDENT || IS_SUPERVISOR) return Promise.resolve([]);
    if (prefetchPromise) return prefetchPromise;
    fetchBanner('<p class="stu-note" style="margin:0">جاري جلب حلقاتك وطلابك وخططهم من السيرفر…</p>');
    prefetchPromise = renderStudentPlans(true).then(function (plans) {
      prefetchPromise = null;
      /* renderStudentPlans ترجع [] عند الفشل وتعرض إعادة المحاولة في
         قسم الخطط؛ هنا نميّز: كاش موجود = نجاح، وإلا خطأ واضح. */
      if (studentPlansCache) {
        fetchBanner('<p class="stu-note" style="margin:0">تم جلب بياناتك من السيرفر ✓ ' +
          plans.length + ' خطة طالب جاهزة في «المشاريع».</p>');
        setTimeout(function () { fetchBanner(null); }, 4000);
        maybeFirstCircle();
      } else {
        var b = fetchBanner('<p class="stu-msg stu-err" style="margin:0">تعذّر جلب بياناتك من السيرفر دلوقتي. تأكد من النت وحاول تاني.</p>' +
          '<div class="stu-row" style="margin-top:8px"><button type="button" class="btn btn-primary" id="stuFetchRetry">إعادة المحاولة</button></div>');
        var rb = b && b.querySelector("#stuFetchRetry");
        if (rb) rb.onclick = function () { prefetchTeacherData(); };
      }
      return plans;
    });
    return prefetchPromise;
  }

  /* ----- أزرار الدخول في الرئيسية ----- */
  function init() {
    accountTypeRow();
    if (IS_SUPERVISOR) {
      /* قسم المشرف ملغي حاليًا وكوده خامد: لا مدخل له، والفتح
         المباشر يرجع لصفحة الدخول بتبويب المعلم. */
      location.replace("index.html?role=teacher");
      return;
    }
    if (IS_STUDENT) {
      /* موقع الطالب منفصل خالص: لا رئيسية شيخ ولا أزرار شيخ، والرجوع/السحب يفضل جوه الطالب */
      document.body.classList.add("student-app");
      /* الطالب ما عندوش «ابدأ مشروع جديد» ولا «قالب فارغ» خالص:
         نشيل الأزرار من الصفحة ونمنع أي وصول مباشر لإنشاء مشروع */
      ["btnNewProj", "btnNewProj2"].forEach(function (id) {
        var b = document.getElementById(id); if (b) b.remove();
      });
      var stuLockStyle = document.createElement("style");
      stuLockStyle.textContent = '[data-s="home"],[data-s="projects"]{display:none!important}';
      document.head.appendChild(stuLockStyle);
      document.addEventListener("click", function (e) {
        if (e.target.closest && e.target.closest("#btnNewProj,#btnNewProj2,[data-template]")) {
          e.preventDefault(); e.stopImmediatePropagation();
        }
      }, true);
      if (typeof window.go === "function" && !window.go.__stuBlockWrapped) {
        var origGoStu = window.go;
        window.go = function (sc) {
          if (sc === "home" || sc === "projects") {
            if (currentStudent) { studentHome(currentStudent); return; }
            return;
          }
          if (sc === "settings" && currentStudent) { studentSettings(currentStudent); return; }
          return origGoStu(sc);
        };
        window.go.__stuBlockWrapped = true;
      }
      var title = document.getElementById("hdrTitle"); if (title) title.textContent = "مسار";
      var sub2 = document.getElementById("hdrSub"); if (sub2) sub2.textContent = "جداولي — الإصدار 2.1";
      try {
        history.replaceState({ masarStudent: 1 }, "", location.href);
        history.pushState({ masarStudent: 1 }, "", location.href);
      } catch (e) {}
      window.addEventListener("popstate", function () {
        try { history.pushState({ masarStudent: 1 }, "", location.href); } catch (e) {}
        var bar = document.getElementById("stuStudentBar");
        if (document.body.classList.contains("student-mushaf") && currentStudent) { studentHome(currentStudent); }
        else if (bar && currentStudent) { bar.remove(); clearScheduleHead(); studentHome(currentStudent); }
        else if (!overlay) { if (currentStudent && studentCreds) studentHome(currentStudent); else location.replace("index.html?role=student"); }
      });
      var savedStu = ls(STUKEY, null);
      if (savedStu && savedStu.nid && savedStu.secret) {
        studentCreds = savedStu;
        var ovWait = openOverlay(head("دخول الطالب", true) + '<div class="stu-card"><div class="stu-msg stu-ok">جاري جلب جدولك من السيرفر…</div></div>');
        var tryStudentFetch = function () {
          ovWait.querySelector(".stu-card").innerHTML = '<div class="stu-msg stu-ok">جاري جلب جدولك من السيرفر…</div>';
          studentLogin(savedStu.nid, savedStu.secret).then(function (st) {
            currentStudent = st; studentHome(st);
          }, function (e) {
            if (/invalid_credentials|locked/.test(String((e && e.message) || ""))) {
              studentCreds = null; try { localStorage.removeItem(STUKEY); } catch (err) {}
              location.replace("index.html?role=student");
              return;
            }
            ovWait.querySelector(".stu-card").innerHTML =
              '<div class="stu-msg stu-err">تعذّر جلب جدولك من السيرفر دلوقتي. تأكد من النت وحاول تاني.</div>' +
              '<div class="stu-row" style="margin-top:8px"><button type="button" class="btn btn-primary" id="stuFetchRetry">إعادة المحاولة</button>' +
              '<button type="button" class="btn btn-outline" id="stuFetchBack">رجوع لصفحة الدخول</button></div>' +
              '<p class="stu-note"><a href="https://chat.whatsapp.com/KJldQEsdBGzIllCwg0umft?s=qt&p=a&iam=2" target="_blank" rel="noopener">مجموعة واتساب «تطبيق مسار»</a></p>';
            ovWait.querySelector("#stuFetchRetry").onclick = tryStudentFetch;
            ovWait.querySelector("#stuFetchBack").onclick = function () { location.replace("index.html?role=student"); };
          });
        };
        tryStudentFetch();
      } else location.replace("index.html?role=student");
      return;
    }
    var home = document.querySelector('[data-s="home"]');
    if (!home || document.getElementById("stuEntry")) return;
    var wrap = document.createElement("div");
    wrap.id = "stuEntry"; wrap.className = "stu-row"; wrap.style.margin = "10px 0";
    /* لا زر دخول طالب عند الشيخ: الطالب له موقعه المنفصل student.html */
    wrap.innerHTML = '<button type="button" class="btn btn-primary" id="btnStudents">طلابي</button>' +
      '<a class="btn btn-outline" id="btnWhatsAppGroup" href="https://chat.whatsapp.com/KJldQEsdBGzIllCwg0umft?s=qt&p=a&iam=2" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">مجموعة واتساب «تطبيق مسار»</a>';
    var start = document.getElementById("btnNewProj");
    if (start && start.nextSibling) home.insertBefore(wrap, start.nextSibling); else home.appendChild(wrap);
    document.getElementById("btnStudents").onclick = teacherScreen;
    var nav = document.getElementById("bottomNav");
    if (nav && !document.getElementById("btnStudentsNav")) {
      var nb = document.createElement("button");
      nb.type = "button"; nb.id = "btnStudentsNav";
      nb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 5.6M18.5 14.9c1.7.8 2.5 2.4 2.5 5.1"/></svg><span>طلابي</span>';
      nb.onclick = teacherScreen;
      nav.insertBefore(nb, nav.children[1] || null);
    }
    /* خطط الطلاب في صفحة المشاريع: تُحمَّل عند فتحها وتتفلتر بالبحث */
    ensureStudentPlansSection();
    if (typeof window.go === "function" && !window.go.__stuPlansWrapped) {
      var origGo = window.go;
      window.go = function (sc) {
        var r = origGo(sc);
        if (sc === "projects") setTimeout(function () { renderStudentPlans(true); }, 60);
        return r;
      };
      window.go.__stuPlansWrapped = true;
    }
    document.addEventListener("click", function (e) {
      var g = e.target.closest && e.target.closest('[data-go="projects"]');
      if (g) setTimeout(function () { renderStudentPlans(true); }, 60);
    });
    var ps = document.getElementById("projSearch");
    if (ps) ps.addEventListener("input", function () { renderStudentPlans(false); });
    /* جلب تلقائي على طول: جلسة معلم موجودة أو دخول لسه حاصل */
    if (session() && session().access_token) prefetchTeacherData();
  }
  if (!ONEAPP_ENTRY) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  }
  window.__masarStudents = { mergeSchedules: mergeSchedules, trialMode: trialMode, prefetchTeacherData: prefetchTeacherData, renderStudentPlans: renderStudentPlans, studentPlansData: studentPlansData, teacherScreen: teacherScreen, studentScreen: studentScreen, addStudent: addStudent, studentLogin: studentLogin, roleHintStudent: roleHintStudent, listStudents: listStudents, setSchedules: setSchedules, deleteStudent: deleteStudent, archiveStudent: archiveStudent, archivedLocalIds: archivedLocalIds, changeStudentSecret: changeStudentSecret, studentChangeOwnSecret: studentChangeOwnSecret, backupStudents: backupStudents, restoreStudents: restoreStudents, session: session, api: api, friendly: friendly, isStudent: IS_STUDENT, isSupervisor: IS_SUPERVISOR };
})();
