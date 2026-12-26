/* مسار — تطبيق واحد: ربط واجهة الدخول و«حسابي» بكود حساب جوجل
   (google-account.js) وتوحيد الجلسة مع دخول رقم الهوية الحالي.

   رقم الهوية هو الأساسي ومعرّف الحساب والدور. جوجل/الهاتف ربط
   إضافي اختياري بعد إثبات رقم الهوية، ولا يلغيانه.
   أعلام التفعيل في MASAR_ACCOUNT_CONFIG مقفولة افتراضيًا
   (googleLinking/phoneLinking = false) حتى يكتمل إعداد Supabase
   وتشغيل SQL؛ قبلها لا يعمل زر جوجل كأنه مفعّل: يظهر باهتًا
   مع رسالة عربية صريحة عند الضغط، ولا زر ميت. الهاتف معطَّل
   برسالة حتى إعداد مزوّد SMS مدفوع.
   خطوات الإعداد بالترتيب: SUPABASE-GOOGLE-PHONE-SETUP.md */
(function () {
  "use strict";
  var CFG = window.MASAR_ACCOUNT_CONFIG || {};
  var GOOGLE_ON = CFG.googleLinking === true;
  var PHONE_ON = CFG.phoneLinking === true;
  var GA = window.MasarGoogleAccount || null;
  var client = (GA && GA.defaultClient) || null;

  var MSG_GOOGLE_OFF =
    "الدخول بجوجل لسه ما اتفعّلش على الخادم. رقم الهوية هو الأساسي: " +
    "ادخل برقم هويتك وكلمة المرور، وبعد الدخول هتلاقي ربط جوجل " +
    "الاختياري في «حسابي» لما يتفعّل.";
  var MSG_LINK_OFF =
    "ربط جوجل لسه ما اتفعّلش على الخادم. حسابك شغال برقم هويتك " +
    "وهو الأساسي، ولما الربط يتفعّل هتقدر تربط جوجل من هنا من " +
    "غير ما يلغي رقم هويتك.";
  var MSG_PHONE_OFF =
    "ربط رقم الهاتف لسه ما اتفعّلش في هذه النسخة (يلزم مزوّد " +
    "رسائل مدفوع). دخولك برقم هويتك شغال زي ما هو وهو الأساسي.";

  /* رفض غير متزامن: المستدعي ينتظر Promise دائمًا */
  function failAr(msg) { return Promise.reject(new Error(msg)); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  /* ---------- توحيد الجلسة ----------
     جلسة واحدة للحساب نفسه: دخول رقم الهوية الحالي (idlink-core)
     يُنسخ لعميل جوجل (masar_oneapp_session_v1، رموز فقط) حتى يرى
     «حسابي» الحساب نفسه، وجلسة جوجل المربوطة برقم هوية تُنسخ
     لقسم الدور حتى يفتح من غير دخول ثانٍ. */
  function syncSessionFromIdLogin(role) {
    var IL = window.MasarIdLink;
    var s = IL && role && IL.getSession(role);
    if (!s || !s.access_token || !client) return false;
    client.saveSession({
      access_token: s.access_token,
      refresh_token: s.refresh_token || null,
      expires_in: 3600,
      user: { id: s.user_id }
    });
    return true;
  }
  function adoptAccountSession(account, studentSecret) {
    if (!account || !account.role || !account.national_id) return false;
    var s = client && client.getSession();
    if (account.role === "student") {
      /* قسم الطالب يفتح برقم الهوية والرمز السري؛ الرمز يُحفظ
         فقط لو كتبه الطالب نفسه إثباتًا أثناء ربط رقم هويته. */
      if (studentSecret) {
        lsSet("masar_student_session_v1", JSON.stringify({
          nid: account.national_id, secret: studentSecret
        }));
        return true;
      }
      return false;
    }
    if (!s || !s.access_token) return false;
    try {
      sessionStorage.setItem("masar_il_session_" + account.role, JSON.stringify({
        access_token: s.access_token,
        refresh_token: s.refresh_token || null,
        user_id: s.user_id,
        national_id: account.national_id
      }));
    } catch (e) { return false; }
    lsSet("masar_account_session_v1", JSON.stringify({
      access_token: s.access_token,
      refresh_token: s.refresh_token || null,
      expires_at: Date.now() + 3600 * 1000,
      user: { id: s.user_id },
      national_id: account.national_id
    }));
    return true;
  }
  function markGoogleLinked(role) {
    if (role) lsSet("masar_google_linked_" + role,
      JSON.stringify({ linked: true, at: Date.now() }));
  }
  function clearOneAppSession() {
    if (client) client.clearSession();
    lsDel("masar_oneapp_session_v1");
    ["supervisor", "teacher", "student"].forEach(function (r) {
      lsDel("masar_google_linked_" + r);
    });
  }

  /* ---------- hooks الواجهة ---------- */
  /* دخول بجوجل من صفحة الدخول: تحويل لصفحة جوجل ثم عودة لنفس
     الصفحة، وhandleOAuthReturn تحت يكمل. الوعد لا يُحسم لأن
     الصفحة بتتغيّر؛ الرفض بس لو التحويل ما بدأش. */
  window.MasarGoogleSignIn = function (role) {
    if (!GOOGLE_ON || !client) return failAr(MSG_GOOGLE_OFF);
    lsSet("masar_google_pending_role", role || "");
    lsDel("masar_google_pending_link");
    return Promise.resolve(client.signInWithGoogle()).then(function () {
      return new Promise(function () {});
    });
  };

  /* من دخل بجوجل أولًا: ربط رقم هويته بعد إثباته (كود تفعيل
     المعلم إن وُجد / رمز الطالب السري / كلمة سر حساب رقم الهوية
     إن كان الرقم مربوطًا أصلًا) قبل أي ميزة حلقات. */
  window.MasarGoogleLinkNationalId = function (role, nationalId, name,
                                               activationCode, proof) {
    if (!GOOGLE_ON || !client) return failAr(MSG_LINK_OFF);
    return client.linkNationalId({
      role: role,
      nationalId: nationalId,
      name: name || "",
      activationCode: activationCode || null,
      studentSecret: role === "student" ? (proof || null) : null,
      idPassword: role !== "student" ? (proof || null) : null
    }).then(function () {
      return client.getMyAccount();
    }).then(function (account) {
      adoptAccountSession(account, role === "student" ? proof : null);
      markGoogleLinked(account.role);
      return account;
    });
  };

  /* ربط جوجل من «حسابي» بحساب مثبت برقم الهوية: حساب واحد
     يدخل برقم الهوية أو جوجل. الطالب اللي دخل برمزه السري بس
     ما عندوش جلسة دخول يربط عليها، فيُوجَّه للطريق الصحيح. */
  window.MasarGoogleLink = function (role) {
    if (!GOOGLE_ON || !client) return failAr(MSG_LINK_OFF);
    syncSessionFromIdLogin(role);
    var s = client.getSession();
    if (!s || !s.access_token) {
      return failAr(role === "student"
        ? "ربط جوجل للطالب بيتم من صفحة الدخول: دوس زر جوجل هناك، " +
          "وبعدين اربط رقم هويتك برمزك السري، فيبقى حسابك مربوطًا " +
          "برقم هويتك وهو الأساسي."
        : "سجّل الدخول برقم هويتك الأول، وبعدين اربط جوجل من «حسابي».");
    }
    lsSet("masar_google_pending_link", role || "");
    lsSet("masar_google_pending_role", role || "");
    return Promise.resolve(client.linkGoogle()).then(function () {
      return new Promise(function () {});
    });
  };

  window.MasarOneAppGoogle = {
    googleEnabled: GOOGLE_ON,
    phoneEnabled: PHONE_ON,
    msgGoogleOff: MSG_GOOGLE_OFF,
    msgLinkOff: MSG_LINK_OFF,
    msgPhoneOff: MSG_PHONE_OFF,
    syncSessionFromIdLogin: syncSessionFromIdLogin,
    adoptAccountSession: adoptAccountSession,
    clearOneAppSession: clearOneAppSession,
    client: client
  };
  /* مرآة جلسة دخول رقم الهوية لعميل جوجل (يستدعيها الدخول) */
  window.MasarOneAppSyncSession = syncSessionFromIdLogin;

  /* ---------- عودة OAuth ----------
     تعمل فقط والعلم مفتوح وفيه رموز/كود/خطأ في الرابط. على صفحة
     الدخول: حساب مربوط برقم هوية يدخل قسم دوره، وحساب مؤقت
     يُطلب منه إضافة رقم هويته قبل مزايا الحلقات. على قسم دور
     (ربط من «حسابي»): يُعلَّم الربط وتتحدّث بطاقة الحساب. */
  function isOAuthReturn() {
    return /[#&](access_token|error)=/.test(location.hash || "") ||
           /[?&](code|error)=/.test(location.search || "");
  }
  function handleReturn() {
    if (!GOOGLE_ON || !client || !isOAuthReturn()) return;
    var pendingLink = lsGet("masar_google_pending_link");
    var pendingRole = lsGet("masar_google_pending_role");
    lsDel("masar_google_pending_link");
    lsDel("masar_google_pending_role");
    Promise.resolve()
      .then(function () { return client.handleOAuthReturn(); })
      .then(function (account) {
        if (!account) return;
        if (account.role && account.national_id) markGoogleLinked(account.role);
        var login = window.__masarOneAppLogin;
        if (login && login.handleGoogleAccount) {
          login.handleGoogleAccount(account, pendingRole);
          return;
        }
        var btn = document.getElementById("oneAppGoogleLink");
        var m = document.getElementById("oneAppAccountMsg");
        if (btn && account.login_methods && account.login_methods.google) {
          btn.textContent = "مربوط ✓";
        }
        if (m) m.textContent = pendingLink
          ? "تم ربط جوجل بحسابك ✓ رقم هويتك هو الأساسي زي ما هو."
          : "أهلًا بك. رقم هويتك هو الأساسي ومعرّف حسابك ودورك.";
      })
      .catch(function (e) {
        var login = window.__masarOneAppLogin;
        var msg = (GA && GA.errAr) ? GA.errAr(e) : MSG_GOOGLE_OFF;
        if (login && login.setMsg) login.setMsg(msg, "err");
        else {
          var m = document.getElementById("oneAppAccountMsg");
          if (m) m.textContent = msg;
        }
      });
  }

  /* على أقسام الأدوار: وحّد الجلسة من دخول رقم الهوية الحالي */
  var pageRole = window.MASAR_APP_MODE || null;
  if (pageRole) syncSessionFromIdLogin(pageRole);
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", handleReturn);
  else handleReturn();
})();
