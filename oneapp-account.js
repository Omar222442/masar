/* مسار — قسم «حسابي» في التطبيق الواحد.
   رقم الهوية هو الأساسي والمعرّف للحساب والدور والربط بين
   المعلم والطالب. جوجل/الجيميل ورقم الهاتف ربط إضافي
   اختياري من هنا بعد إثبات رقم الهوية، ولا بديل يلغيه.
   - ربط جوجل: hook اختياري window.MasarGoogleLink(role) يرجع
     Promise؛ إن لم يوجد تظهر رسالة صريحة أنه لم يُفعَّل بعد.
   - ربط الهاتف: غير مفعَّل، فيظهر معطَّلًا برسالة صريحة،
     لا زر ميت. */
(function () {
  "use strict";
  var ROLE = window.MASAR_APP_MODE === "student" ||
    /student\.html/.test(location.pathname) ? "student" : "teacher";
  var ROLE_AR = { teacher: "شيخ / معلم", student: "طالب" };

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function nationalId() {
    try {
      if (ROLE === "student") {
        var stu = JSON.parse(localStorage.getItem("masar_student_session_v1") || "null");
        if (stu && stu.nid) return String(stu.nid);
      }
      var IL = window.MasarIdLink;
      var s = IL && IL.getSession(ROLE);
      if (s && s.national_id) return String(s.national_id);
      var acct = JSON.parse(localStorage.getItem("masar_account_session_v1") || "null");
      if (acct && acct.national_id) return String(acct.national_id);
    } catch (e) {}
    return "";
  }
  function googleLinked() {
    try {
      var v = JSON.parse(localStorage.getItem("masar_google_linked_" + ROLE) || "null");
      return !!(v && v.linked);
    } catch (e) { return false; }
  }

  function cardHtml() {
    var nid = nationalId();
    return '<div class="settings-group" id="oneAppAccountGroup">' +
      '<div class="settings-group-title">حسابي</div>' +
      '<div class="acct-box" style="padding:14px 16px">' +
      '<p class="acct-note" style="margin-top:0">رقم الهوية هو الأساسي ومعرّف حسابك ودورك وربطك بالحلقات، وما بيتغيّرش. جوجل ورقم الهاتف ربط إضافي اختياري، ولا بديل يلغيه.</p>' +
      '<div class="set-row"><div class="set-label">رقم الهوية الأساسي</div>' +
      '<span class="set-value" style="color:#5b4020"><b dir="ltr" id="oneAppNid">' +
      (nid ? esc(nid) : "—") + "</b></span></div>" +
      '<div class="set-row"><div class="set-label">الدور</div>' +
      '<span class="set-value" style="color:#5b4020"><b>' + ROLE_AR[ROLE] + "</b></span></div>" +
      '<div class="set-row"><div class="set-label">ربط جوجل / الجيميل' +
      '<span class="set-sub" style="display:block;font-size:.78rem;color:#7a6a52;line-height:1.7">' +
      (googleLinked() ? "مربوط بحسابك ✓"
        : (window.MasarOneAppGoogle && window.MasarOneAppGoogle.googleEnabled)
          ? "غير مربوط — اختياري، بعد إثبات رقم هويتك"
          : "قريبًا — لسه ما اتفعّلش على الخادم، اختياري لما يتفعّل، بعد إثبات رقم هويتك") +
      "</span></div>" +
      '<button type="button" class="btn btn-outline" id="oneAppGoogleLink"' +
      ((window.MasarOneAppGoogle && window.MasarOneAppGoogle.googleEnabled) || googleLinked()
        ? "" : ' aria-disabled="true" style="opacity:.55" title="ربط جوجل لسه ما اتفعّلش على الخادم"') + ">" +
      (googleLinked() ? "مربوط ✓" : ((window.MasarOneAppGoogle && window.MasarOneAppGoogle.googleEnabled) ? "ربط جوجل" : "قريبًا")) + "</button></div>" +
      '<div class="set-row"><div class="set-label">ربط رقم الهاتف' +
      '<span class="set-sub" style="display:block;font-size:.78rem;color:#7a6a52;line-height:1.7">' +
      "قريبًا — ربط رقم الهاتف لسه ما اتفعّلش في هذه النسخة.</span></div>" +
      '<button type="button" class="btn btn-outline" id="oneAppPhoneLink" disabled ' +
      'aria-disabled="true" title="ربط رقم الهاتف قريبًا">قريبًا</button></div>' +
      '<div class="acct-note" id="oneAppAccountMsg" role="status" aria-live="polite"></div>' +
      "</div></div>";
  }
  function bind(root) {
    var btn = root.querySelector("#oneAppGoogleLink");
    var m = root.querySelector("#oneAppAccountMsg");
    if (!btn) return;
    btn.onclick = function () {
      if (googleLinked()) {
        if (m) m.textContent = "جوجل مربوط بحسابك بالفعل، ورقم هويتك هو الأساسي زي ما هو.";
        return;
      }
      if (typeof window.MasarGoogleLink !== "function") {
        if (m) m.textContent = "ربط جوجل لسه ما اتفعّلش في هذه النسخة. حسابك شغال برقم هويتك وهو الأساسي، ولما الربط يتفعّل هتقدر تربط جوجل من هنا من غير ما يلغي رقم هويتك.";
        return;
      }
      btn.disabled = true;
      if (m) m.textContent = "لحظة… بنربط جوجل بحسابك.";
      Promise.resolve(window.MasarGoogleLink(ROLE)).then(function () {
        try {
          localStorage.setItem("masar_google_linked_" + ROLE,
            JSON.stringify({ linked: true, at: Date.now() }));
        } catch (e) {}
        btn.disabled = false;
        btn.textContent = "مربوط ✓";
        if (m) m.textContent = "تم ربط جوجل بحسابك ✓ رقم هويتك هو الأساسي زي ما هو.";
      }, function (e) {
        btn.disabled = false;
        if (m) m.textContent = (e && e.message) ||
          "تعذّر ربط جوجل. حسابك شغال برقم هويتك وهو الأساسي.";
      });
    };
  }

  function mountStaff() {
    var settings = document.getElementById("sectionSettings");
    if (!settings || document.getElementById("oneAppAccountGroup")) return false;
    var wrap = document.createElement("div");
    wrap.innerHTML = cardHtml();
    var card = wrap.firstChild;
    var acct = document.getElementById("acctGroup");
    if (acct && acct.nextSibling) settings.insertBefore(card, acct.nextSibling);
    else if (acct) settings.appendChild(card);
    else settings.insertBefore(card, settings.firstChild);
    bind(card);
    return true;
  }
  function mountStudent() {
    /* حساب الطالب شاشة «حسابي» داخل students.js؛ نضيف بطاقة
       الربط تحت بطاقة الحساب أول ما تظهر. */
    var row = document.getElementById("stuAcctTypeRow");
    if (!row || document.getElementById("oneAppAccountGroup")) return false;
    var hostCard = row.closest(".stu-card");
    if (!hostCard || !hostCard.parentNode) return false;
    var wrap = document.createElement("div");
    wrap.innerHTML = cardHtml();
    var card = wrap.firstChild;
    card.className = "stu-card";
    card.querySelector(".settings-group-title").outerHTML = "<b>وسائل الربط</b>";
    hostCard.parentNode.insertBefore(card, hostCard.nextSibling);
    bind(card);
    return true;
  }
  function init() {
    if (ROLE === "student") {
      var obs = new MutationObserver(function () { mountStudent(); });
      obs.observe(document.body, { childList: true, subtree: true });
      mountStudent();
    } else {
      /* acctGroup بيتبني من account-roles.js؛ نستنى ظهوره */
      var tries = 0;
      var t = setInterval(function () {
        tries++;
        if (mountStaff() || tries > 40) clearInterval(t);
      }, 250);
      mountStaff();
    }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
  window.__masarOneAppAccount = { role: ROLE, nationalId: nationalId };
})();
