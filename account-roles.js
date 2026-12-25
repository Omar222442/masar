/* مسار — حسابات ومزامنة Supabase (خفيف، بدون مكتبات).
   وضع الضيف والحفظ المحلي يعملان دائمًا دون حساب.
   عند تسجيل الدخول: دمج المحلي والسحابي بالأحدث دون فقدان، ثم رفع الناتج. */
(function () {
  "use strict";
  if (window.MASAR_APP_MODE === "student") { window.__masarAccount = { configured: false, session: function () { return null; } }; return; }
  var CFG = window.MASAR_ACCOUNT_CONFIG || {};
  var URL_ = (CFG.supabaseUrl || "").replace(/\/+$/, "");
  var KEY = CFG.supabaseAnonKey || "";
  var configured = !!(URL_ && KEY);
  var SKEY = "masar_account_session_v1";
  var LKEY = "masar_local_updated_at_v1";
  var PKEY = "masar_sync_pending_v1";
  var applying = false;
  function isPending() { return lsGet(PKEY) === "1"; }
  function markPending() { if (session()) lsSet(PKEY, "1"); updateStatus(); }
  function clearPending() { lsDel(PKEY); updateStatus(); }
  function isOnline() { return navigator.onLine !== false; }
  var DATA_KEYS = {
    projects: "masar_projects",
    settings: "masar_table_settings_v1",
    current: "masar_current_project_v1",
    mushafPage: "masar_mushaf_last_page_v1",
    ui: "masar_ui_v11",
    deleted: "masar_deleted_projects_v1",
    multitrack: "masar_multitrack_v1"
  };

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function parse(v, d) { try { var x = JSON.parse(v); return x == null ? d : x; } catch (e) { return d; } }
  function session() { return parse(lsGet(SKEY), null); }
  function nowISO() { return new Date().toISOString(); }
  function touchLocal() { lsSet(LKEY, nowISO()); }

  /* رصد أي حفظ محلي لتحديث وقت التعديل (للمزامنة بالأحدث) */
  try {
    var origSet = localStorage.setItem.bind(localStorage);
    localStorage.setItem = function (k, v) {
      if (k === DATA_KEYS.projects && !applying) {
        try {
          var oldIds = {}, newIds = {};
          (parse(lsGet(k), []) || []).forEach(function (p) { if (p && p.id != null) oldIds[String(p.id)] = 1; });
          (parse(v, []) || []).forEach(function (p) { if (p && p.id != null) newIds[String(p.id)] = 1; });
          var removed = Object.keys(oldIds).filter(function (id) { return !newIds[id]; });
          if (removed.length) {
            var del = parse(lsGet(DATA_KEYS.deleted), {}) || {};
            removed.forEach(function (id) { del[id] = nowISO(); });
            origSet(DATA_KEYS.deleted, JSON.stringify(del));
          }
        } catch (e) {}
      }
      origSet(k, v);
      for (var name in DATA_KEYS) if (DATA_KEYS[name] === k) {
        origSet(LKEY, nowISO());
        if (!applying) { if (session()) origSet(PKEY, "1"); schedulePush(); }
        break;
      }
    };
  } catch (e) {}

  function collectLocal() {
    return {
      projects: parse(lsGet(DATA_KEYS.projects), []),
      settings: parse(lsGet(DATA_KEYS.settings), null),
      current: parse(lsGet(DATA_KEYS.current), null),
      mushafPage: lsGet(DATA_KEYS.mushafPage),
      ui: parse(lsGet(DATA_KEYS.ui), null),
      deleted: parse(lsGet(DATA_KEYS.deleted), {}) || {},
      multitrack: parse(lsGet(DATA_KEYS.multitrack), null),
      updated_at: lsGet(LKEY) || nowISO()
    };
  }
  function applyLocal(d) {
    if (!d) return;
    applying = true;
    if (d.deleted && typeof d.deleted === "object") lsSet(DATA_KEYS.deleted, JSON.stringify(d.deleted));
    if (Array.isArray(d.projects)) lsSet(DATA_KEYS.projects, JSON.stringify(filterDeleted(d.projects, d.deleted)));
    if (d.settings) lsSet(DATA_KEYS.settings, JSON.stringify(d.settings));
    if (d.current) lsSet(DATA_KEYS.current, JSON.stringify(d.current));
    if (d.mushafPage != null) lsSet(DATA_KEYS.mushafPage, String(d.mushafPage));
    if (d.ui) lsSet(DATA_KEYS.ui, JSON.stringify(d.ui));
    if (d.multitrack) lsSet(DATA_KEYS.multitrack, JSON.stringify(d.multitrack));
    if (d.updated_at) lsSet(LKEY, d.updated_at);
    applying = false;
  }
  function projTime(p) {
    return Date.parse((p && (p.updatedAt || p.updated_at || p.at || p.createdAt)) || "") || 0;
  }
  function mergeDeleted(a, b) {
    var out = {};
    [a, b].forEach(function (m) {
      if (!m || typeof m !== "object") return;
      Object.keys(m).forEach(function (id) {
        if (!out[id] || Date.parse(m[id] || "") > Date.parse(out[id] || "")) out[id] = m[id];
      });
    });
    return out;
  }
  function filterDeleted(projects, deleted) {
    if (!deleted || typeof deleted !== "object") return projects || [];
    return (projects || []).filter(function (p) {
      if (!p || p.id == null) return true;
      var at = deleted[String(p.id)];
      if (!at) return true;
      return projTime(p) > (Date.parse(at) || 0);
    });
  }
  /* دمج المشاريع بالمعرّف: الأحدث يفوز، والمحذوف بشاهدة حذف لا يعود */
  function mergeData(local, cloud) {
    if (!cloud) return local;
    if (!local) return cloud;
    var byId = {}, order = [];
    function add(p, isCloud) {
      if (!p || typeof p !== "object") return;
      var id = p.id != null ? String(p.id) : ("noid-" + order.length + "-" + (isCloud ? "c" : "l"));
      if (!(id in byId)) { byId[id] = p; order.push(id); }
      else if (projTime(p) > projTime(byId[id])) byId[id] = p;
    }
    (cloud.projects || []).forEach(function (p) { add(p, true); });
    (local.projects || []).forEach(function (p) { add(p, false); });
    var cloudNewer = (Date.parse(cloud.updated_at || "") || 0) > (Date.parse(local.updated_at || "") || 0);
    var base = cloudNewer ? cloud : local, other = cloudNewer ? local : cloud;
    var deleted = mergeDeleted(local.deleted, cloud.deleted);
    return {
      projects: filterDeleted(order.map(function (id) { return byId[id]; }), deleted),
      deleted: deleted,
      settings: base.settings || other.settings || null,
      current: base.current || other.current || null,
      mushafPage: base.mushafPage != null ? base.mushafPage : other.mushafPage,
      ui: base.ui || other.ui || null,
      multitrack: base.multitrack || other.multitrack || null,
      updated_at: nowISO()
    };
  }

  function api(path, opts, token) {
    opts = opts || {};
    var headers = { "apikey": KEY, "Content-Type": "application/json" };
    headers["Authorization"] = "Bearer " + (token || KEY);
    if (opts.prefer) headers["Prefer"] = opts.prefer;
    return fetch(URL_ + path, {
      method: opts.method || "GET", headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var msg = (j && (j.msg || j.message || j.error_description || j.error)) || ("HTTP " + r.status);
          var err = new Error(msg); err.status = r.status; throw err;
        }
        return j;
      });
    });
  }
  function saveSession(j, email) {
    if (!j || !j.access_token) return null;
    var s = {
      access_token: j.access_token, refresh_token: j.refresh_token || "",
      expires_at: Date.now() + ((j.expires_in || 3600) * 1000),
      user: j.user || null, email: (j.user && j.user.email) || email || ""
    };
    lsSet(SKEY, JSON.stringify(s)); return s;
  }
  function freshToken() {
    var s = session();
    if (!s) return Promise.reject(new Error("غير مسجل"));
    if (Date.now() < (s.expires_at || 0) - 60000) return Promise.resolve(s);
    if (!s.refresh_token) return Promise.reject(new Error("انتهت الجلسة"));
    return api("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: s.refresh_token } })
      .then(function (j) { return saveSession(j, s.email) || s; });
  }

  var pushTimer = null, pushing = false;
  function schedulePush() {
    updateStatus();
    if (!configured || !session()) return;
    if (!isOnline()) { markPending(); return; }
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushCloud().catch(function () { markPending(); });
    }, 1200);
  }
  function pullCloud() {
    return freshToken().then(function (s) {
      return api("/rest/v1/masar_sync?select=data,updated_at&user_id=eq." + encodeURIComponent(s.user.id), {}, s.access_token)
        .then(function (rows) { return rows && rows[0] ? rows[0].data : null; });
    });
  }
  function pushCloud(data) {
    if (!configured || pushing) return Promise.resolve(false);
    pushing = true;
    return freshToken().then(function (s) {
      var payload = data || collectLocal();
      return api("/rest/v1/masar_sync", {
        method: "POST", prefer: "resolution=merge-duplicates,return=minimal",
        body: [{ user_id: s.user.id, data: payload, updated_at: payload.updated_at || nowISO() }]
      }, s.access_token).then(function () { return true; });
    }).then(function (ok) {
      pushing = false;
      var payloadAt = Date.parse((data && data.updated_at) || lsGet(LKEY) || "") || 0;
      var localAt = Date.parse(lsGet(LKEY) || "") || 0;
      if (localAt <= payloadAt + 1000) clearPending(); else schedulePush();
      setSyncNote("متزامن ✓ " + new Date().toLocaleTimeString("ar-EG"));
      return ok;
    }, function (e) { pushing = false; markPending(); throw e; });
  }
  /* عند الدخول: اسحب السحابي، ادمج مع المحلي بالأحدث، طبّق محليًا، ارفع الناتج */
  function syncNow() {
    if (!configured) return Promise.reject(new Error("الحسابات غير مفعّلة بعد"));
    if (!isOnline()) { markPending(); return Promise.reject(new Error("offline")); }
    setSyncNote("جاري المزامنة…");
    return pullCloud().then(function (cloud) {
      var merged = mergeData(collectLocal(), cloud);
      applyLocal(merged);
      return pushCloud(merged).then(function () { return merged; });
    });
  }

  /* ---------- الواجهة ---------- */
  var style = document.createElement("style");
  style.textContent =
    ".acct-chip{display:inline-flex;align-items:center;gap:5px;background:#f3e8cf;color:#5c3d2e;border:1px solid #c9a227;" +
    "border-radius:999px;padding:3px 10px;font-size:.72rem;font-weight:700;cursor:pointer;margin-top:3px}" +
    ".acct-box{display:flex;flex-direction:column;gap:8px}" +
    ".acct-box input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d8c9a3;border-radius:10px;background:#fffdf6;font:inherit}" +
    ".acct-row{display:flex;gap:8px;flex-wrap:wrap}.acct-row .btn{flex:1}" +
    ".acct-note{font-size:.82rem;color:#7a6a4f}.acct-err{font-size:.85rem;color:#a33;font-weight:700}" +
    ".acct-ok{font-size:.85rem;color:#2e7d32;font-weight:700}" +
    ".acct-forgot{align-self:flex-start;background:none;border:0;color:#8a6d1f;font:inherit;font-weight:700;cursor:pointer;padding:2px 0;text-decoration:underline}" +
    ".acct-modal{position:fixed;inset:0;z-index:9999;background:rgba(60,40,20,.55);display:flex;align-items:center;justify-content:center;padding:18px}" +
    ".acct-card{background:#fffaf0;border:2px solid #c9a227;border-radius:18px;max-width:420px;width:100%;padding:22px;box-shadow:0 18px 50px rgba(0,0,0,.25)}" +
    ".acct-card h3{margin:0 0 8px;color:#5c3d2e}.acct-card input{width:100%;box-sizing:border-box;padding:11px 12px;margin:6px 0;border:1px solid #d8c9a3;border-radius:10px;background:#fffdf6;font:inherit}";
  document.head.appendChild(style);

  var box, chip;
  function el(id) { return document.getElementById(id); }
  function setSyncNote(t) { var n = el("acctSyncNote"); if (n) n.textContent = t || ""; }
  function statusText() {
    var s = session();
    if (!s) return "ضيف — بياناتك محفوظة على جهازك";
    if (!isOnline()) return isPending() ? "بانتظار النت ⏳ — تعديلاتك محفوظة على جهازك وستتزامن تلقائيًا" : "غير متصل — بياناتك محفوظة على جهازك";
    return isPending() ? "بانتظار المزامنة ⏳" : "متزامن ✓";
  }
  function updateStatus() {
    var s = session();
    if (chip) chip.textContent = s
      ? ("👤 " + (s.email || "حسابي") + (isPending() ? " • بانتظار النت ⏳" : " • متزامن ✓"))
      : "👤 ضيف — سجّل الدخول";
    setSyncNote(statusText());
  }
  function setMsg(t, ok) {
    var m = el("acctMsg"); if (!m) return;
    m.textContent = t || ""; m.className = ok ? "acct-ok" : "acct-err";
  }
  function friendly(e) {
    var m = String((e && e.message) || e || "");
    if (/invalid login|invalid credentials/i.test(m)) return "الإيميل أو كلمة السر غير صحيحة.";
    if (/already registered|already exists/i.test(m)) return "هذا الإيميل مسجل من قبل، جرّب تسجيل الدخول.";
    if (/password/i.test(m) && /6|short|least/i.test(m)) return "كلمة السر قصيرة، اجعلها 6 أحرف على الأقل.";
    if (/email/i.test(m) && /confirm/i.test(m)) return "فعّل حسابك من رابط التأكيد في إيميلك ثم سجّل الدخول.";
    if (/rate limit|too many/i.test(m)) return "حاولت كثيرًا، انتظر قليلًا ثم اطلب رابطًا جديدًا.";
    if (/otp.*expired|token.*expired|expired.*link|invalid.*token/i.test(m)) return "انتهت صلاحية رابط إعادة التعيين، اطلب رابطًا جديدًا من «نسيت كلمة السر؟».";
    if (/failed to fetch|network|load failed/i.test(m)) return isOnline()
      ? "تعذّر الوصول إلى خادم الحسابات، تأكد من اتصالك بالإنترنت وحاول مرة أخرى. بياناتك محفوظة على جهازك."
      : "لا يوجد اتصال بالإنترنت حاليًا، بياناتك محفوظة على جهازك وستتزامن عند عودة الاتصال.";
    if (/invalid.*email|email.*invalid|unable to validate/i.test(m)) return "الإيميل غير صحيح، تأكد منه وحاول مرة أخرى.";
    if (/weak|pwned|compromised/i.test(m)) return "كلمة السر ضعيفة، اختر كلمة سر أقوى.";
    if (/signups? (are )?disabled|not allowed/i.test(m)) return "إنشاء الحسابات غير متاح حاليًا، تابع كضيف وبياناتك محفوظة على جهازك.";
    if (/database|server error|internal|unexpected|500|502|503/i.test(m)) return "حدث خطأ في خادم الحسابات، حاول مرة أخرى بعد قليل. بياناتك محفوظة على جهازك.";
    return "حدث خطأ غير متوقع، حاول مرة أخرى بعد قليل. بياناتك محفوظة على جهازك.";
  }
  function render() {
    if (!box) return;
    var s = session();
    updateStatus();
    if (!configured) {
      box.innerHTML = '<p class="acct-note">الحسابات والمزامنة بين الأجهزة <b>قريبًا بإذن الله</b>. ' +
        'حاليًا أنت في وضع الضيف وبياناتك محفوظة على جهازك وتعمل دون حساب.</p>';
      return;
    }
    if (s) {
      box.innerHTML =
        '<p class="acct-note">مسجل الدخول بـ <b dir="ltr" id="acctEmailVal"></b><br>' +
        'جداولك وعلامات الصح والتقييم وإعداداتك تُزامَن تلقائيًا.</p>' +
        '<div class="acct-row"><button type="button" class="btn btn-primary" id="acctSync">مزامنة الآن</button>' +
        '<button type="button" class="btn btn-outline" id="acctOut">تسجيل الخروج</button></div>' +
        '<div class="acct-note" id="acctSyncNote"></div><div id="acctMsg"></div>';
      el("acctEmailVal").textContent = s.email || "";
      el("acctSync").onclick = function () {
        setMsg("");
        syncNow().then(function () { setMsg("تمت المزامنة، أعد فتح المشروع لرؤية أحدث نسخة.", true); },
          function (e) { setMsg(friendly(e)); });
      };
      updateStatus();
      el("acctOut").onclick = function () {
        var t = s.access_token;
        lsDel(SKEY); render();
        api("/auth/v1/logout", { method: "POST" }, t).catch(function () {});
        setMsg("تم تسجيل الخروج، وبياناتك باقية على هذا الجهاز.", true);
      };
    } else {
      box.innerHTML =
        '<p class="acct-note">سجّل الدخول لمزامنة جداولك بين أجهزتك، أو تابع كضيف وبياناتك محفوظة على جهازك.</p>' +
        '<input type="email" id="acctEmail" placeholder="الإيميل" autocomplete="email" dir="ltr" style="text-align:left">' +
        '<input type="password" id="acctPass" placeholder="كلمة السر (6 أحرف على الأقل)" autocomplete="current-password">' +
        '<div class="acct-row"><button type="button" class="btn btn-primary" id="acctIn">تسجيل الدخول</button>' +
        '<button type="button" class="btn btn-outline" id="acctUp">إنشاء حساب</button></div>' +
        '<button type="button" class="acct-forgot" id="acctForgot">نسيت كلمة السر؟</button>' +
        '<div class="acct-note" id="acctSyncNote"></div><div id="acctMsg"></div>';
      updateStatus();
      function creds() {
        var email = (el("acctEmail").value || "").trim(), pass = el("acctPass").value || "";
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setMsg("اكتب إيميلًا صحيحًا."); return null; }
        if (pass.length < 6) { setMsg("كلمة السر 6 أحرف على الأقل."); return null; }
        return { email: email, password: pass };
      }
      function afterAuth(j, email, isNew) {
        if (!saveSession(j, email)) {
          setMsg("تم إنشاء الحساب. فعّله من رابط التأكيد في إيميلك ثم سجّل الدخول.", true); return;
        }
        render();
        if (isNew) { try { window.dispatchEvent(new CustomEvent('masar:signup')); } catch (e) {} }
        syncNow().then(function () { setMsg("أهلًا بك، تمت مزامنة بياناتك ✓", true); },
          function (e) { setMsg("دخلت بنجاح، وستتم المزامنة عند توفر الاتصال. " + friendly(e)); });
      }
      el("acctIn").onclick = function () {
        var c = creds(); if (!c) return; setMsg("جاري تسجيل الدخول…", true);
        api("/auth/v1/token?grant_type=password", { method: "POST", body: c })
          .then(function (j) { afterAuth(j, c.email); }, function (e) { setMsg(friendly(e)); });
      };
      el("acctForgot").onclick = function () {
        var email = (el("acctEmail").value || "").trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setMsg("اكتب إيميل حسابك أولًا ثم دوس «نسيت كلمة السر؟»."); el("acctEmail").focus(); return; }
        setMsg("جاري إرسال رابط إعادة التعيين…", true);
        requestReset(email).then(function () {
          setMsg("لو الإيميل ده مسجل عندنا، هيوصلك رابط إعادة تعيين كلمة السر. افتح إيميلك ودوس الرابط، وبص في الرسائل غير المرغوبة (Spam) لو ما وصلش.", true);
        }, function (e) { setMsg(friendly(e)); });
      };
      el("acctUp").onclick = function () {
        var c = creds(); if (!c) return; setMsg("جاري إنشاء الحساب…", true);
        api("/auth/v1/signup", { method: "POST", body: c })
          .then(function (j) { afterAuth(j, c.email, true); }, function (e) { setMsg(friendly(e)); });
      };
    }
  }

  function redirectTarget() {
    if (/^https?:$/.test(location.protocol)) return location.origin + location.pathname;
    return "https://masar-3tt.pages.dev/";
  }
  function requestReset(email) {
    return api("/auth/v1/recover?redirect_to=" + encodeURIComponent(redirectTarget()),
      { method: "POST", body: { email: email } });
  }
  function recoveryFromUrl() {
    var out = {};
    [location.hash.replace(/^#/, ""), location.search.replace(/^\?/, "")].forEach(function (q) {
      q.split("&").forEach(function (pair) {
        if (!pair) return;
        var i = pair.indexOf("=");
        var k = decodeURIComponent(i < 0 ? pair : pair.slice(0, i));
        var v = i < 0 ? "" : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
        if (!(k in out)) out[k] = v;
      });
    });
    return out;
  }
  function cleanUrl() {
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
  }
  function showResetForm(accessToken, refreshToken) {
    var old = el("acctResetModal"); if (old) old.remove();
    var modal = document.createElement("div");
    modal.className = "acct-modal"; modal.id = "acctResetModal";
    modal.innerHTML =
      '<div class="acct-card" role="dialog" aria-modal="true" aria-label="تعيين كلمة سر جديدة">' +
      '<h3>تعيين كلمة سر جديدة</h3>' +
      '<p class="acct-note">اكتب كلمة سر جديدة لحسابك. بياناتك وجداولك على هذا الجهاز لن تضيع.</p>' +
      '<input type="password" id="acctNewPass" placeholder="كلمة السر الجديدة (6 أحرف على الأقل)" autocomplete="new-password">' +
      '<input type="password" id="acctNewPass2" placeholder="أعد كتابة كلمة السر الجديدة" autocomplete="new-password">' +
      '<div class="acct-row"><button type="button" class="btn btn-primary" id="acctResetSave">حفظ كلمة السر والدخول</button></div>' +
      '<div id="acctResetMsg" style="margin-top:8px"></div></div>';
    document.body.appendChild(modal);
    var msg = el("acctResetMsg");
    function rmsg(t, ok) { msg.textContent = t || ""; msg.className = ok ? "acct-ok" : "acct-err"; }
    setTimeout(function () { var i = el("acctNewPass"); if (i) i.focus(); }, 50);
    el("acctResetSave").onclick = function () {
      var p1 = el("acctNewPass").value || "", p2 = el("acctNewPass2").value || "";
      if (p1.length < 6) { rmsg("كلمة السر 6 أحرف على الأقل."); return; }
      if (p1 !== p2) { rmsg("كلمتا السر غير متطابقتين."); return; }
      rmsg("جاري حفظ كلمة السر الجديدة…", true);
      api("/auth/v1/user", { method: "PUT", body: { password: p1 } }, accessToken)
        .then(function (user) {
          saveSession({ access_token: accessToken, refresh_token: refreshToken || "",
            expires_in: 3600, user: user }, user && user.email);
          cleanUrl(); modal.remove(); render(); goSettings();
          setMsg("تم تعيين كلمة السر الجديدة ودخلت حسابك ✓", true);
          return syncNow().then(function () {
            setMsg("تم تعيين كلمة السر الجديدة وتمت مزامنة بياناتك ✓", true);
          }, function () {
            setMsg("تم تعيين كلمة السر الجديدة ودخلت حسابك، وستتم المزامنة عند توفر الاتصال.", true);
          });
        }, function (e) { rmsg(friendly(e)); });
    };
  }
  function handleRecoveryReturn() {
    var q = recoveryFromUrl();
    if (q.error || q.error_code) {
      cleanUrl();
      setTimeout(function () {
        goSettings();
        setMsg("رابط إعادة التعيين منتهي أو غير صالح. اكتب إيميلك ودوس «نسيت كلمة السر؟» ليصلك رابط جديد.");
      }, 400);
      return true;
    }
    if (q.type === "recovery" && q.access_token) {
      showResetForm(q.access_token, q.refresh_token || "");
      return true;
    }
    return false;
  }
  function goSettings() {
    var b = document.querySelector('.bottom-nav [data-go="settings"]');
    if (b) b.click();
    setTimeout(function () { if (box) box.scrollIntoView({ behavior: "smooth", block: "center" }); }, 350);
  }
  function init() {
    var settings = document.getElementById("sectionSettings");
    if (!settings || el("acctGroup")) return;
    var group = document.createElement("div");
    group.className = "settings-group"; group.id = "acctGroup";
    group.innerHTML = '<div class="settings-group-title">الحساب والمزامنة</div><div class="acct-box" id="acctBox"></div>';
    var search = document.getElementById("settingsSearchWrap");
    if (search && search.nextSibling) settings.insertBefore(group, search.nextSibling);
    else settings.insertBefore(group, settings.firstChild);
    box = el("acctBox");
    var brand = document.querySelector(".hdr-brand div");
    if (brand) {
      chip = document.createElement("button");
      chip.type = "button"; chip.className = "acct-chip"; chip.id = "acctChip";
      chip.onclick = goSettings;
      brand.appendChild(chip);
    }
    render();
    var recovering = configured && handleRecoveryReturn();
    window.addEventListener("online", function () {
      updateStatus();
      if (configured && session()) syncNow().then(function () { render(); }).catch(function () { updateStatus(); });
    });
    window.addEventListener("offline", function () { if (session()) markPending(); updateStatus(); });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && isOnline() && configured && session() && isPending())
        syncNow().then(function () { render(); }).catch(function () { updateStatus(); });
    });
    if (configured && session() && !recovering) {
      if (isOnline()) syncNow().then(function () { render(); }).catch(function () { updateStatus(); });
      else updateStatus();
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.__masarAccount = {
    configured: configured, session: session, syncNow: syncNow,
    collectLocal: collectLocal, mergeData: mergeData, mergeDeleted: mergeDeleted, filterDeleted: filterDeleted, render: render,
    isPending: isPending, statusText: statusText,
    requestReset: requestReset, handleRecoveryReturn: handleRecoveryReturn
  };
})();
