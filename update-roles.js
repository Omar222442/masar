/* مسار — تنبيه تحديث داخل التطبيق/الموقع.
   يقرأ version.json من الموقع الرئيسي؛ عند وجود إصدار أحدث تظهر رسالة
   بزر يفتح صفحة التحميل المحدّثة. لا يفرض التحديث إلا إذا mandatory=true. */
(function () {
  "use strict";
  var CFG = window.MASAR_UPDATE_CONFIG || {};
  var CURRENT_VERSION = CFG.currentVersion || "1.0";
  var CURRENT_CODE = Number(CFG.currentCode || 47);
  function role() {
    if (window.MASAR_APP_MODE === "teacher" || window.MASAR_APP_MODE === "student") return window.MASAR_APP_MODE;
    if (/student\.html/.test(location.pathname)) return "student";
    if (/teacher\.html/.test(location.pathname)) return "teacher";
    return "";
  }
  function manifestUrl() {
    if (CFG.manifestUrl) return CFG.manifestUrl;
    var r = role();
    return r ? "https://masar-3tt.pages.dev/version-" + r + ".json"
             : "https://masar-3tt.pages.dev/version.json";
  }
  function downloadUrl() {
    if (CFG.downloadUrl) return CFG.downloadUrl;
    var r = role();
    return r ? "https://masar-3tt.pages.dev/download-" + r + ".html"
             : "https://masar-3tt.pages.dev/download.html";
  }
  var SNOOZE_KEY = "masar_update_snooze_v1";
  var lastInfo = null;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function cmpVersion(a, b) {
    var pa = String(a || "0").split("."), pb = String(b || "0").split(".");
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var d = (parseInt(pa[i] || "0", 10) || 0) - (parseInt(pb[i] || "0", 10) || 0);
      if (d) return d;
    }
    return 0;
  }
  function isNewer(info) {
    if (!info) return false;
    var code = Number(info.versionCode || info.code || 0);
    if (code) return code > CURRENT_CODE;
    return cmpVersion(info.version, CURRENT_VERSION) > 0;
  }
  function demoInfo() {
    return {
      version: "1.1", versionCode: CURRENT_CODE + 1, mandatory: false,
      title: "فيه تحديث جديد لمسار 🌿",
      notes: "رسالة تجريبية: لما ينزل إصدار جديد هتظهر الرسالة دي، ودوس «حدّث الآن» يوديك لصفحة التحميل المحدّثة.",
      downloadUrl: downloadUrl()
    };
  }
  function fetchManifest() {
    var q = new URLSearchParams(location.search);
    if (q.get("demoUpdate") === "1") return Promise.resolve(demoInfo());
    var urls = [manifestUrl()];
    if (!role() && /^https?:$/.test(location.protocol)) urls.push(location.origin + "/version.json");
    var i = 0;
    function next() {
      if (i >= urls.length) return Promise.reject(new Error("no manifest"));
      var u = urls[i++];
      return fetch(u + (u.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now(), { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .catch(next);
    }
    return next();
  }
  function snoozed(info) {
    try {
      var s = JSON.parse(lsGet(SNOOZE_KEY) || "null");
      return s && s.version === String(info.version) && Date.now() < Number(s.until || 0);
    } catch (e) { return false; }
  }
  function show(info) {
    lastInfo = info;
    var old = document.getElementById("masarUpdateModal");
    if (old) old.remove();
    var modal = document.createElement("div");
    modal.id = "masarUpdateModal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.style.cssText = "position:fixed;inset:0;z-index:10000;background:rgba(60,40,20,.55);display:flex;align-items:center;justify-content:center;padding:18px";
    var card = document.createElement("div");
    card.style.cssText = "background:#fffaf0;border:2px solid #c9a227;border-radius:20px;max-width:420px;width:100%;padding:24px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.25);color:#4a3428";
    var img = document.createElement("img");
    img.src = "icon-512.png"; img.alt = "أيقونة مسار";
    img.style.cssText = "width:76px;height:76px;border-radius:18px;object-fit:cover";
    var h = document.createElement("h3");
    h.textContent = info.title || "فيه تحديث جديد لمسار 🌿";
    h.style.cssText = "margin:12px 0 6px;color:#5c3d2e";
    var ver = document.createElement("div");
    ver.textContent = "الإصدار " + (info.version || "") + " متاح الآن — إصدارك الحالي " + CURRENT_VERSION;
    ver.style.cssText = "font-weight:800;color:#8a6d1f;margin-bottom:8px";
    var p = document.createElement("p");
    p.textContent = info.notes || "حدّث التطبيق عشان توصلك أحدث المميزات والإصلاحات.";
    p.style.cssText = "line-height:1.9;margin:0 0 16px";
    var row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
    var go = document.createElement("a");
    go.textContent = "حدّث الآن";
    go.href = info.downloadUrl || downloadUrl();
    go.target = "_blank"; go.rel = "noopener";
    go.style.cssText = "flex:1;min-width:140px;background:#5c3d2e;color:#fffaf0;text-decoration:none;font-weight:800;border-radius:12px;padding:12px";
    row.appendChild(go);
    if (!info.mandatory) {
      var later = document.createElement("button");
      later.type = "button"; later.textContent = "لاحقًا";
      later.style.cssText = "flex:1;min-width:110px;background:#fffdf6;color:#5c3d2e;border:1px solid #c9a227;font:inherit;font-weight:800;border-radius:12px;padding:12px;cursor:pointer";
      later.onclick = function () {
        lsSet(SNOOZE_KEY, JSON.stringify({ version: String(info.version), until: Date.now() + 24 * 60 * 60 * 1000 }));
        modal.remove();
      };
      row.appendChild(later);
    }
    card.appendChild(img); card.appendChild(h); card.appendChild(ver);
    card.appendChild(p); card.appendChild(row);
    modal.appendChild(card);
    document.body.appendChild(modal);
    return modal;
  }
  function check(opts) {
    opts = opts || {};
    return fetchManifest().then(function (info) {
      lastInfo = info;
      var newer = isNewer(info);
      var demo = new URLSearchParams(location.search).get("demoUpdate") === "1";
      if (newer && (demo || opts.force || info.mandatory || !snoozed(info))) {
        if (opts.force) show(info);
        else setTimeout(function () { if (!document.getElementById("masarUpdateModal")) show(info); }, demo ? 600 : 5200);
      }
      return { info: info, newer: newer, currentVersion: CURRENT_VERSION, currentCode: CURRENT_CODE };
    });
  }
  function addSettingsButton() {
    var settings = document.getElementById("sectionSettings");
    if (!settings || document.getElementById("masarUpdateGroup")) return;
    var group = document.createElement("div");
    group.className = "settings-group"; group.id = "masarUpdateGroup";
    group.innerHTML = '<div class="settings-group-title">تحديث التطبيق</div>' +
      '<p style="line-height:1.9;color:#7a6a4f">إصدارك الحالي <b>' + CURRENT_VERSION + '</b>. ' +
      'لما ينزل إصدار جديد هتظهر لك رسالة هنا توديك لصفحة التحميل المحدّثة.</p>' +
      '<button type="button" class="btn btn-primary" id="masarCheckUpdate" style="width:100%">التحقق من وجود تحديث</button>' +
      '<div id="masarUpdateNote" style="margin-top:8px;color:#7a6a4f"></div>';
    settings.appendChild(group);
    document.getElementById("masarCheckUpdate").onclick = function () {
      var note = document.getElementById("masarUpdateNote");
      note.textContent = "جاري التحقق…";
      check({ force: true }).then(function (r) {
        note.textContent = r.newer ? "فيه إصدار أحدث متاح." : "أنت على أحدث إصدار ✓";
      }).catch(function () {
        note.textContent = "تعذّر التحقق الآن، تأكد من الإنترنت وحاول مرة أخرى.";
      });
    };
  }
  function init() {
    addSettingsButton();
    if (navigator.onLine !== false) check().catch(function () {});
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && navigator.onLine !== false) check().catch(function () {});
    });
    window.addEventListener("online", function () { check().catch(function () {}); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.__masarUpdate = {
    check: check, show: show, isNewer: isNewer, cmpVersion: cmpVersion,
    currentVersion: CURRENT_VERSION, currentCode: CURRENT_CODE,
    get lastInfo() { return lastInfo; }
  };
})();
