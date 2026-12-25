/* Masar daily wird notifications (test build).
   Web/PWA: Notification API + ServiceWorkerRegistration.showNotification.
   Scheduling is local: a timer while the app is open, plus a catch-up check
   on open/return if today's time already passed. Browsers do not guarantee
   waking a fully closed PWA at an exact time without a push server.
   Android APK: if the native bridge A.scheduleWirdNotification exists, it is
   used instead (AlarmManager in the wrapper), which works while closed. */
(function () {
  "use strict";
  var KEY = "masar_wird_notify_v1";
  var prefs = { enabled: false, time: "06:00", lastFired: "" };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  var timer = null;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function toast(msg) { if (typeof window.showToast === "function") window.showToast(msg); }
  function nativeBridge() {
    return (window.A && typeof window.A.scheduleWirdNotification === "function") ? window.A : null;
  }
  function supported() { return !!nativeBridge() || ("Notification" in window); }
  function permission() {
    if (nativeBridge()) return "granted"; // native side requests POST_NOTIFICATIONS itself
    return ("Notification" in window) ? Notification.permission : "unsupported";
  }

  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function fireDate(from) {
    var p = String(prefs.time || "06:00").split(":");
    var d = new Date(from || Date.now());
    d.setHours(+p[0] || 6, +p[1] || 0, 0, 0);
    return d;
  }

  /* ---- today's wird text from the current project / multitrack ---- */
  function currentProject() {
    var projects = [];
    try { projects = JSON.parse(localStorage.getItem("masar_projects") || "[]") || []; } catch (e) {}
    if (!projects.length) return null;
    var curId = null;
    try { curId = (JSON.parse(localStorage.getItem("masar_current_project_v1") || "null") || {}).id; } catch (e) {}
    return projects.find(function (p) { return p.id === curId; }) ||
      projects.slice().sort(function (a, b) {
        return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
      })[0];
  }
  function scheduleDayIndex(startISO) {
    // Schedule runs 20 days, Sunday..Thursday (Fri/Sat skipped), as in app.js.
    if (!startISO) return null;
    var start = new Date(startISO + "T12:00:00");
    if (isNaN(start)) return null;
    var today = new Date(); today.setHours(12, 0, 0, 0);
    if (today < start) return null;
    var idx = 0, d = new Date(start);
    while (d <= today) {
      var wd = d.getDay(); // 5=Fri 6=Sat
      if (wd !== 5 && wd !== 6) idx++;
      if (d.getTime() === today.getTime()) return (wd === 5 || wd === 6) ? 0 : idx;
      d.setDate(d.getDate() + 1);
      if (idx > 60) return null;
    }
    return null;
  }
  function wirdText() {
    var parts = [];
    var p = currentProject();
    if (p && p.data) {
      var d = p.data, idx = scheduleDayIndex(d.inCalDate);
      if (idx === 0) parts.push("اليوم إجازة من الجدول (جمعة/سبت)، راجع وردك براحتك");
      else if (idx && idx <= 20) {
        if (d.showNew !== false && +d.newQty > 0) parts.push("حفظ " + d.newQty + " وجه");
        if (d.showMinor && +d.minorQty > 0) parts.push("تثبيت " + d.minorQty + " وجه");
        if (d.showMajor && +d.majorQty > 0) parts.push("مراجعة " + d.majorQty + " وجه");
        if (parts.length) parts = ["اليوم " + idx + " من جدولك: " + parts.join("، ")];
      }
    }
    if (!parts.length) {
      try {
        var mt = JSON.parse(localStorage.getItem("masar_multitrack_v1") || "null");
        if (mt && mt.tracks && mt.tracks.length) {
          parts = mt.tracks.filter(function (t) { return t.enabled !== false && t.type && +t.days > 0; }).map(function (t) {
            var faces = ((+t.ajza || 0) * 20 / (+t.days || 1));
            return t.type + " " + (Math.round(faces * 10) / 10) + " وجه";
          });
          parts = ["ورد اليوم من مساراتك: " + parts.join("، ")];
        }
      } catch (e) {}
    }
    if (!parts.length) parts = ["افتح مسار وشوف حفظ ومراجعة النهاردة، وعلّم صح بعد ما تخلص"];
    return { title: "وردك اليوم في مسار 🌿", body: parts.join(" ") };
  }

  function showNow() {
    var msg = wirdText();
    var bridge = nativeBridge();
    if (bridge && typeof bridge.showWirdNotificationNow === "function") {
      bridge.showWirdNotificationNow(msg.title, msg.body);
      return Promise.resolve(true);
    }
    if (!("Notification" in window) || Notification.permission !== "granted") return Promise.resolve(false);
    var opts = {
      body: msg.body, icon: "icon-192.png", badge: "icon-192.png",
      tag: "masar-wird-" + todayKey(), dir: "rtl", lang: "ar",
      data: { url: "./" }
    };
    if ("serviceWorker" in navigator) {
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.showNotification(msg.title, opts);
      }).then(function () { return true; }).catch(function () {
        try { new Notification(msg.title, opts); return true; } catch (e) { return false; }
      });
    }
    try { new Notification(msg.title, opts); return Promise.resolve(true); }
    catch (e) { return Promise.resolve(false); }
  }

  function arm() {
    if (timer) { clearTimeout(timer); timer = null; }
    var bridge = nativeBridge();
    if (!prefs.enabled) {
      if (bridge && typeof bridge.cancelWirdNotification === "function") bridge.cancelWirdNotification();
      return;
    }
    var msg = wirdText();
    if (bridge) { bridge.scheduleWirdNotification(prefs.time, msg.title, msg.body); return; }
    if (permission() !== "granted") return;
    var now = new Date(), at = fireDate(now);
    if (at <= now) {
      // Catch-up: opened after today's time and not fired yet today.
      if (prefs.lastFired !== todayKey(now)) {
        prefs.lastFired = todayKey(now); save();
        showNow();
      }
      at.setDate(at.getDate() + 1);
    }
    timer = setTimeout(function () {
      prefs.lastFired = todayKey(); save();
      showNow().then(arm);
    }, Math.min(at - now, 2147483647));
  }

  function statusText() {
    if (!supported()) return "المتصفح ده مش بيدعم الإشعارات. جرّب تثبيت مسار على الشاشة الرئيسية أو متصفحًا أحدث.";
    if (nativeBridge()) return prefs.enabled
      ? "مفعّلة في التطبيق كل يوم الساعة " + prefs.time + "، حتى لو التطبيق مقفول."
      : "فعّلها وهيوصلك تذكير الورد كل يوم في الوقت اللي تختاره.";
    var perm = permission();
    if (perm === "denied") return "الإشعارات محظورة من المتصفح. افتح إعدادات الموقع في المتصفح واسمح بالإشعارات، وبعدين فعّلها هنا.";
    if (!prefs.enabled) return "فعّلها وهيطلب منك المتصفح السماح بالإشعارات مرة واحدة.";
    if (perm !== "granted") return "مفعّلة هنا، لكن لسه محتاجين سماح المتصفح بالإشعارات.";
    return "مفعّلة كل يوم الساعة " + prefs.time + ". على الويب يصلك التذكير ومسار مفتوح أو مثبّت على الشاشة الرئيسية؛ ولو فتحت مسار بعد الوقت هيظهر لك على طول.";
  }
  function render() {
    var t = $("setNotify"), time = $("setNotifyTime"), st = $("notifyStatus"), test = $("btnNotifyTest");
    if (!t) return;
    t.disabled = false;
    t.checked = !!prefs.enabled;
    if (time) { time.value = prefs.time || "06:00"; time.disabled = !prefs.enabled; }
    if (test) test.disabled = !prefs.enabled;
    if (st) st.textContent = statusText();
    var bell = $("hdrRight");
    if (bell) bell.setAttribute("aria-label", "إشعارات الورد");
  }

  function requestPermission() {
    if (nativeBridge()) return Promise.resolve("granted");
    if (!("Notification" in window)) return Promise.resolve("unsupported");
    if (Notification.permission !== "default") return Promise.resolve(Notification.permission);
    try {
      var r = Notification.requestPermission();
      return (r && r.then) ? r : Promise.resolve(Notification.permission);
    } catch (e) { return Promise.resolve(Notification.permission); }
  }

  function bind() {
    var t = $("setNotify"), time = $("setNotifyTime"), test = $("btnNotifyTest");
    if (!t || t.dataset.wirdBound) return;
    t.dataset.wirdBound = "1";
    // Replace the old "soon" change handler effect by handling in capture phase
    // is unnecessary: the legacy handler only toasts; we stop it via clone.
    var clone = t.cloneNode(true);
    t.parentNode.replaceChild(clone, t);
    t = clone; t.dataset.wirdBound = "1";
    t.addEventListener("change", function () {
      if (!t.checked) {
        prefs.enabled = false; save(); arm(); render();
        toast("إشعارات الورد اتوقفت");
        return;
      }
      if (!supported()) {
        prefs.enabled = false; save(); render();
        toast("المتصفح ده مش بيدعم الإشعارات");
        return;
      }
      requestPermission().then(function (perm) {
        if (perm === "granted") {
          prefs.enabled = true; if (fireDate() <= new Date()) prefs.lastFired = todayKey(); save(); arm(); render();
          toast("إشعارات الورد اتفعّلت كل يوم " + prefs.time);
        } else {
          prefs.enabled = false; save(); render();
          toast(perm === "denied"
            ? "الإشعارات محظورة من المتصفح، اسمح بيها من إعدادات الموقع"
            : "محتاجين سماحك بالإشعارات عشان التذكير يوصلك");
        }
      });
    });
    if (time) time.addEventListener("change", function () {
      if (/^\d{2}:\d{2}$/.test(time.value)) {
        prefs.time = time.value; prefs.lastFired = (fireDate() <= new Date()) ? todayKey() : ""; save(); arm(); render();
        toast("وقت تذكير الورد: " + prefs.time);
      }
    });
    if (test) test.addEventListener("click", function () {
      requestPermission().then(function (perm) {
        if (perm !== "granted") { render(); toast("اسمح بالإشعارات الأول عشان التجربة توصلك"); return; }
        showNow().then(function (ok) { toast(ok ? "بعتنا إشعار تجريبي، شوفه فوق" : "معرفناش نبعت الإشعار التجريبي"); });
      });
    });
    render();
  }

  function init() {
    bind();
    arm();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { render(); arm(); } });
    // Bell on home opens notification settings instead of the old "soon" toast.
    var bell = $("hdrRight");
    if (bell) bell.addEventListener("click", function (e) {
      if (document.body.dataset.screen === "home" && typeof window.go === "function") {
        e.stopImmediatePropagation(); e.preventDefault();
        setTimeout(function () {
          var row = $("notifyRow");
          if (row) row.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 80);
        window.go("settings");
      }
    }, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.__masarNotify = {
    prefs: function () { return Object.assign({}, prefs); },
    wirdText: wirdText, showNow: showNow, arm: arm, render: render,
    permission: permission, supported: supported
  };
})();
