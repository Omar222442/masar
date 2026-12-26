/* مسار — تطبيق واحد، صفحة دخول واحدة بتبويبين: شيخ معلم وطالب.
   قسم المشرف ملغي حاليًا وكوده خامد غير معروض، وكل معلم يعمل
   حلقته بنفسه ويضيف طلابه. رقم الهوية هو الأساسي والمعرّف للحساب
   والدور والربط بين المعلم والطالب. جوجل/الهاتف ربط إضافي اختياري من
   «حسابي» بعد إثبات رقم الهوية، ولا يلغيانه أبدًا.

   عقد ربط جوجل لاحقًا (لا يوجد زر ميت):
   - window.MasarGoogleSignIn(role) اختياري. إن وُجد يُستدعى عند
     ضغط زر جوجل، ويُنتظر منه Promise يرجع واحدًا من:
       { role, national_id }            -> مربوط بهوية: توجيه لقسم الدور
       { needsNationalId: true, ... }   -> سجّل بجوجل أولًا: تُطلب
                                            إضافة رقم هويته وربطه قبل
                                            مزايا الدور المرتبطة بالحلقات
       { role: otherRole, national_id } -> اختلاف دور: اختيارا التبويب
   - window.MasarGoogleLinkNationalId(role, nationalId, name, activationCode)
     اختياري: يربط هوية من سجّل بجوجل أولًا بحسابه. إن لم يوجد،
     تظهر رسالة صريحة ولا يدخل مزايا الحلقات.
   - window.MasarGoogleLink(role) اختياري في «حسابي» لربط جوجل
     بحساب مثبت برقم الهوية (انظر oneapp-account.js).
   إن لم يوجد أي hook تظهر رسالة عربية صريحة أن الربط لم يُفعَّل بعد. */
(function () {
  "use strict";
  var ROLES = {
    supervisor: {
      badge: "بوابة المشرف / الإدارة",
      title: "تسجيل دخول المشرف",
      desc: "إدارة الحلقات ومتابعة الإنجاز",
      enter: "دخول كمشرف",
      createEnter: "إنشاء حساب مشرف والدخول",
      bottom: "تسجيل جهة / جمعية قرآنية جديدة",
      nameLabel: "اسم المشرف",
      nidHint: "رقم هويتك هو معرّف حسابك ومجمعاتك في المنظومة.",
      passHint: "",
      page: "teacher.html", section: "supervisor.html",
      indef: "مشرف", def: "المشرف", pl: "المشرفين",
      newNote: "إنشاء حساب مشرف جديد يكون برقم هوية غير مستخدم في المنظومة، مع اسمك وكلمة سر جديدة. رقم هويتك الحالي مربوط بحسابك التاني، فما ينفعش تعمل بيه حساب مشرف تاني."
    },
    teacher: {
      badge: "بوابة الشيخ / المعلم",
      title: "تسجيل دخول الشيخ / المعلم",
      desc: "أهلًا بك يا شيخنا الفاضل",
      enter: "دخول كمعلم",
      createEnter: "إنشاء حساب معلم والدخول",
      bottom: "إنشاء حساب معلم جديد",
      nameLabel: "اسم الشيخ / المعلم",
      nidHint: "رقم هويتك هو معرّف حسابك. أول مرة أنشئ حسابك، وبعدها اعمل حلقتك بنفسك وضيف طلابك.",
      passHint: "",
      page: "teacher.html", section: "teacher.html",
      indef: "معلم", def: "المعلم", pl: "المعلمين",
      newNote: "إنشاء حساب معلم جديد يكون برقم هوية غير مستخدم، مع اسمك وكلمة سر جديدة، وبعدها تعمل حلقتك بنفسك. رقم هويتك الحالي مربوط بحسابك التاني، فما ينفعش تعمل بيه حساب معلم تاني."
    },
    student: {
      badge: "بوابة الطالب",
      title: "تسجيل دخول الطالب",
      desc: "مرحبًا بك في حلقتك القرآنية",
      enter: "دخول كطالب",
      createEnter: "دخول كطالب",
      bottom: "ليس لديك حساب؟ معلمك يضيفك على حلقته",
      nameLabel: "اسم الطالب",
      nidHint: "معلمك يضيف رقم هويتك على حلقته الأول، وانت تدخل بيه فتلاقي جدولك.",
      passHint: "كلمة مرور الطالب هي الرمز السري (٦ أرقام) اللي سلّمه لك معلمك.",
      page: "student.html", section: "student.html",
      indef: "طالب", def: "الطالب", pl: "الطلاب",
      newNote: "حساب الطالب الجديد يكون برقم هوية الطالب اللي معلمه أضافه بيه على حلقته، وبالرمز السري اللي سلّمه له. لو لسه ما أضافكش طالبًا، كلم معلمك يضيف رقم هويتك على الحلقة الأول."
    }
  };
  ROLES.supervisor.page = "supervisor.html";

  var role = "teacher";
  var createMode = false;
  var googleNeedsId = false;
  var busy = false;

  function $(id) { return document.getElementById(id); }
  var badge = $("roleBadge"), title = $("loginTitle"), desc = $("loginDesc"),
      enterBtn = $("enterBtn"), bottom = $("bottomLink"), msgEl = $("loginMsg"),
      mismatch = $("mismatchBox"), nidEl = $("inNid"), passEl = $("inPass"),
      nameEl = $("inName"), actEl = $("inAct");

  function setMsg(text, kind) {
    msgEl.textContent = text || "";
    msgEl.className = "msg" + (text ? " " + (kind || "info") : "");
  }
  function iconFor(r) {
    var tab = document.querySelector('[data-role="' + r + '"] svg');
    return tab ? tab.outerHTML : "";
  }
  function setRole(r, keepMsg) {
    if (r !== "teacher" && r !== "student") r = "teacher"; /* المشرف خامد: أي دور آخر يرجع للمعلم */
    role = r;
    createMode = false;
    googleNeedsId = false;
    var R = ROLES[r];
    document.querySelectorAll(".tabs [data-role]").forEach(function (b) {
      b.setAttribute("aria-selected", b.dataset.role === r ? "true" : "false");
    });
    badge.innerHTML = iconFor(r) + "<span></span>";
    badge.querySelector("span").textContent = R.badge;
    title.textContent = R.title;
    desc.textContent = R.desc;
    $("nidHint").textContent = R.nidHint;
    $("passHint").textContent = R.passHint;
    $("nameLabel").textContent = R.nameLabel;
    $("nameField").hidden = true;
    $("actField").hidden = true;
    syncModeUI();
    enterBtn.textContent = R.enter;
    bottom.textContent = R.bottom;
    passEl.placeholder = r === "student" ? "أدخل الرمز السري (٦ أرقام)" : "أدخل كلمة المرور";
    mismatch.hidden = true;
    mismatch.innerHTML = "";
    if (!keepMsg) setMsg("");
    try { localStorage.setItem("masar_oneapp_last_role", r); } catch (e) {}
    try {
      var u = new URL(location.href);
      u.searchParams.set("role", r);
      history.replaceState(null, "", u.toString());
    } catch (e) {}
  }
  function syncModeUI() {
    /* الطالب لا ينشئ حسابه بنفسه: معلمه يضيفه على الحلقة،
       فلا وضع إنشاء ولا خانة اسم عنده. */
    $("modeSwitch").hidden = role === "student";
    $("modeLogin").setAttribute("aria-selected", createMode ? "false" : "true");
    $("modeCreate").setAttribute("aria-selected", createMode ? "true" : "false");
    $("modeNote").textContent = role === "student"
      ? "حساب الطالب يعمله المعلم ويضيفه على الحلقة، وانت تدخل برقم هويتك والرمز السري بس."
      : createMode
        ? "حساب جديد: اكتب اسمك ورقم هويتك وكلمة سر جديدة."
        : "عندك حساب؟ سجل الدخول برقم هويتك وكلمة المرور بس، من غير اسم.";
  }
  function setCreateMode(on) {
    if (role === "student") on = false;
    createMode = !!on;
    var R = ROLES[role];
    syncModeUI();
    $("nameField").hidden = !createMode;
    $("actField").hidden = true; /* كود التفعيل لا يظهر أبدًا: المعلم ينشئ حسابه دون أي شرط مسبق */
    enterBtn.textContent = createMode ? R.createEnter : R.enter;
    title.textContent = createMode ? "إنشاء حساب شيخ / معلم جديد" : R.title;
    desc.textContent = createMode
      ? "أنشئ حسابك برقم هويتك واسمك وكلمة سر جديدة، وبعدها اعمل حلقتك بنفسك وضيف طلابك."
      : R.desc;
    bottom.textContent = createMode ? "عندك حساب؟ سجل الدخول" : R.bottom;
    setMsg("");
    if (createMode) nameEl.focus();
  }

  document.querySelectorAll(".tabs [data-role]").forEach(function (b) {
    b.addEventListener("click", function () { setRole(b.dataset.role); });
  });
  $("modeLogin").addEventListener("click", function () { setCreateMode(false); nidEl.focus(); });
  $("modeCreate").addEventListener("click", function () { setCreateMode(true); });
  $("togglePass").addEventListener("click", function () {
    var show = passEl.type === "password";
    passEl.type = show ? "text" : "password";
    this.setAttribute("aria-label", show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
    passEl.focus();
  });
  $("forgotBtn").addEventListener("click", function () {
    setMsg(role === "student"
      ? "نسيت الرمز السري؟ كلم شيخك وهو يغيّره لك من عنده. رقم هويتك هو معرّف حسابك وما بيتغيّرش."
      : "استعادة كلمة المرور غير متاحة حاليًا لو نسيتها، وبياناتك على الجهاز ده مش هتضيع. احفظ كلمة سرك كويس، ورقم هويتك هو معرّف حسابك وما بيتغيّرش.",
      "info");
  });
  $("mushafBtn").addEventListener("click", function () {
    location.href = "teacher.html?mushaf=1";
  });
  bottom.addEventListener("click", function () {
    if (role === "student") {
      setMsg("الطالب ما بيعملش حسابه بنفسه: المعلم يضيف رقم هويتك على الحلقة ويسلّمك الرمز السري، وبعدها تدخل من تبويب «طالب» برقم هويتك. ولو عايز تقرأ بس، دوس «المصحف بس».", "info");
      return;
    }
    setCreateMode(!createMode);
  });

  function mirrorAccountSession(r) {
    if (typeof window.MasarOneAppSyncSession === "function")
      window.MasarOneAppSyncSession(r);
    var IL = window.MasarIdLink;
    var s = IL && IL.getSession(r);
    if (!s || !s.access_token) return;
    try {
      localStorage.setItem("masar_account_session_v1", JSON.stringify({
        access_token: s.access_token,
        refresh_token: s.refresh_token || null,
        expires_at: s.expires_at || (Date.now() + 3600 * 1000),
        user: { id: s.user_id }, national_id: s.national_id || null
      }));
    } catch (e) {}
  }
  function goSection(r) {
    try { localStorage.setItem("masar_oneapp_last_role", r); } catch (e) {}
    location.href = ROLES[r].section + (r === "student" ? "" : "?enter=1");
  }

  /* اختلاف الدور: اختياران فقط داخل نفس التطبيق —
     إنشاء حساب جديد بالدور المختار، أو الدخول بالدور الصحيح
     بتبديل التبويب. رقم الهوية فريد فلا حساب ثانٍ بنفس الرقم. */
  function showMismatch(actualRole) {
    var actual = ROLES[actualRole] ? actualRole : null;
    var isSup = actual === "supervisor"; /* حساب مشرف قديم: القسم غير متاح حاليًا، بلا تبويب مشرف */
    var R = ROLES[role];
    mismatch.hidden = false;
    mismatch.innerHTML =
      "<h2></h2><p></p>" +
      '<button type="button" class="choice primary" id="mmNew"></button>' +
      (actual && !isSup ? '<button type="button" class="choice outline" id="mmCorrect"></button>' : "");
    mismatch.querySelector("h2").textContent = isSup
      ? "قسم المشرف غير متاح حاليًا"
      : actual
        ? "ده حساب " + ROLES[actual].indef + "، ادخل من تبويب " + ROLES[actual].def
        : "الحساب ده مش حساب " + R.def;
    mismatch.querySelector("p").textContent = isSup
      ? "الحساب ده حساب مشرف قديم، وقسم المشرف غير متاح حاليًا في التطبيق. " +
        "رقم الهوية فريد في المنظومة كلها، فما ينفعش تعمل حساب تاني بنفس رقم الهوية، وما اتعملش أي حساب جديد. " +
        "لو عايز تشتغل ك" + R.indef + " اعمل حسابًا جديدًا برقم هوية غير مستخدم:"
      : (actual ? "الحساب ده موجود عند " + ROLES[actual].pl + "، وانت مختار تبويب " + R.def + ". "
                : "الحساب مربوط بدور تاني في المنظومة. ") +
        "رقم الهوية فريد في المنظومة كلها، فما ينفعش تعمل حساب تاني بنفس رقم الهوية، وما اتعملش أي حساب جديد. اختار اللي يناسبك:";
    var newBtn = mismatch.querySelector("#mmNew");
    newBtn.textContent = "إنشاء حساب جديد ك" + R.indef;
    newBtn.addEventListener("click", function () {
      mismatch.hidden = true;
      nidEl.value = ""; passEl.value = "";
      if (role === "student") {
        setMsg(R.newNote, "info");
        nidEl.focus();
      } else {
        setCreateMode(true);
        setMsg(R.newNote, "info");
      }
    });
    if (actual && !isSup) {
      var okBtn = mismatch.querySelector("#mmCorrect");
      okBtn.textContent = "الدخول بدوري الصحيح (" + ROLES[actual].indef + ") من نفس التطبيق";
      okBtn.addEventListener("click", function () {
        var nid = nidEl.value, pass = passEl.value;
        setRole(actual, true);
        nidEl.value = nid; passEl.value = pass;
        setMsg("بدّلنا التبويب لدورك الصحيح. دوس «" + ROLES[actual].enter + "» عشان تدخل.", "ok");
        enterBtn.focus();
      });
    }
    setMsg("");
    mismatch.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function validNid(nid) { return /^[0-9a-z-]{4,24}$/.test(nid); }

  function studentEnter(nid, secret) {
    var S = window.__masarStudents;
    if (!S || !S.studentLogin) {
      setMsg("دخول الطالب غير متاح في هذه النسخة. جرّب «المصحف بس» للقراءة.", "err");
      return Promise.resolve();
    }
    if (!/^[0-9]{6}$/.test(secret)) {
      /* ممكن تكون كلمة سر معلم دخل بيها تبويب الطالب */
      return hintThen(nid, secret, function () {
        setMsg("الرمز السري للطالب ٦ أرقام. لو ده حساب معلم، بدّل التبويب لدورك الصحيح.", "err");
      });
    }
    return S.studentLogin(nid, secret).then(function () {
      try {
        localStorage.setItem("masar_student_session_v1",
          JSON.stringify({ nid: nid, secret: secret }));
      } catch (e) {}
      goSection("student");
    }, function (e) {
      if (/invalid_credentials/.test(String((e && e.message) || ""))) {
        return hintThen(nid, secret, function () {
          setMsg(S.friendly ? S.friendly(e) : "رقم الهوية أو الرمز السري غير صحيح.", "err");
        });
      }
      setMsg(S.friendly ? S.friendly(e) : "حدث خطأ، حاول مرة أخرى.", "err");
    });
  }
  function hintThen(nid, credential, fallback) {
    var IL = window.MasarIdLink;
    if (!IL || !IL.roleHint) { fallback(); return Promise.resolve(); }
    return IL.detect().then(function () {
      return IL.roleHint(nid, credential);
    }).then(function (hint) {
      if (hint && hint.role && hint.role !== role) showMismatch(hint.role);
      else if (hint && hint.role === role)
        setMsg("الحساب ده موجود عند " + ROLES[role].pl + " بالفعل. دوس «" +
               ROLES[role].enter + "» برقم هويتك وكلمة سرك.", "err");
      else fallback();
    }).catch(function () { fallback(); });
  }

  function staffEnter(nid, pass, up) {
    var IL = window.MasarIdLink;
    if (!IL) { setMsg("الدخول غير متاح في هذه النسخة.", "err"); return Promise.resolve(); }
    var name = nameEl.value.trim(), act = ""; /* لا كود تفعيل ولا شرط مسبق لإنشاء حساب المعلم */
    return IL.detect().then(function () {
      return up ? IL.registerWithId(role, nid, name, pass, act)
                : IL.loginWithId(role, nid, pass, name, act);
    }).then(function (res) {
      if (res && res.profile && res.profile.role !== role) {
        showMismatch(res.profile.role);
        return;
      }
      /* profile=null: جلسة موجودة ولسه استكمال الربط برقم الهوية
         داخل قسم الدور (شاشة استكمال البيانات الحالية). */
      mirrorAccountSession(role);
      goSection(role);
    }, function (e) {
      var code = e && e.code;
      /* حساب موجود لكن لسه ما اكتملش ربطه باسم: نظهر خانة الاسم
         بدل رسالة «اكتب الاسم» من غير خانة. */
      if (code === "name_required" && !createMode) {
        setCreateMode(true);
        setMsg("حسابك برقم الهوية ده لسه ما اكتملش. اكتب اسمك في الخانة اللي ظهرت فوق ودوس «" +
               ROLES[role].createEnter + "» عشان تكمل حسابك وتدخل.", "info");
        nameEl.focus();
        return;
      }
      /* دخول بحساب مش موجود أو كلمة سر غلط: رسالة واضحة وتوجيه
         لوضع الإنشاء، من غير طلب اسم في وضع الدخول. */
      if (code === "invalid_login" && !createMode) {
        return hintThen(nid, pass, function () {
          setMsg("رقم الهوية أو كلمة المرور غير صحيحة، أو لسه ما عندكش حساب. " +
                 "لو دي أول مرة، دوس «إنشاء حساب» فوق واكتب اسمك ورقم هويتك وكلمة سر جديدة.", "err");
          $("modeCreate").focus();
        });
      }
      if (["invalid_login", "id_account_exists", "national_id_taken",
           "profile_already_claimed"].indexOf(code) >= 0) {
        return hintThen(nid, pass, function () {
          if (code === "id_account_exists" || code === "national_id_taken" ||
              code === "profile_already_claimed") {
            setMsg("رقم الهوية ده مسجل بالفعل في المنظومة، ورقم الهوية فريد فما ينفعش تعمل حساب تاني بنفس الرقم. " +
                   "لو ده حسابك بدّل التبويب لدورك الصحيح وادخل بكلمة سرك، ولو عايز حساب " +
                   ROLES[role].def + " جديد اعمله برقم هوية غير مستخدم.", "err");
          } else setMsg(IL.errAr(e), "err");
        });
      }
      setMsg(IL.errAr(e), "err");
    });
  }

  $("loginForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (busy) return;
    var nid = nidEl.value.trim().toLowerCase(), pass = passEl.value;
    if (googleNeedsId) return finishGoogleId(nid);
    if (!nid) { setMsg("اكتب رقم هويتك الأول.", "err"); nidEl.focus(); return; }
    if (!validNid(nid)) {
      setMsg("رقم الهوية لازم يكون من ٤ إلى ٢٤ رقمًا أو حرفًا إنجليزيًا أو شرطة، من غير مسافات أو رموز.", "err");
      nidEl.focus(); return;
    }
    if (role !== "student" && pass.length < 6) {
      setMsg("كلمة المرور ٦ أحرف على الأقل.", "err"); passEl.focus(); return;
    }
    if (role === "student" && !pass) {
      setMsg("اكتب الرمز السري (٦ أرقام).", "err"); passEl.focus(); return;
    }
    if (createMode && role !== "student" && !nameEl.value.trim()) {
      setMsg("اكتب اسمك عشان نعمل حسابك.", "err"); nameEl.focus(); return;
    }
    busy = true; enterBtn.disabled = true;
    setMsg("لحظة…", "info");
    var done = function () { busy = false; enterBtn.disabled = false; };
    var p = role === "student" ? studentEnter(nid, pass.trim())
                               : staffEnter(nid, pass, createMode);
    Promise.resolve(p).then(done, done);
  });

  /* من سجّل بجوجل أولًا: إضافة رقم هويته وربطه شرط قبل مزايا
     الدور المرتبطة بالحلقات. */
  function askGoogleNationalId() {
    googleNeedsId = true;
    $("nameField").hidden = role === "student";
    $("actField").hidden = true;
    enterBtn.textContent = "ربط رقم هويتي والدخول ك" + ROLES[role].indef;
    $("passHint").textContent = role === "student"
      ? "اكتب رمزك السري (٦ أرقام) اللي سلّمه لك معلمك إثباتًا لرقم هويتك."
      : "لو عندك حساب برقم الهوية أصلًا اكتب كلمة سره هنا إثباتًا، وسيبها فاضية لو رقمك جديد.";
    setMsg("سجّلت بجوجل، وده ربط إضافي بس. رقم الهوية هو الأساسي ومعرّف حسابك ودورك: اكتب رقم هويتك" +
           (role === "student" ? "" : " واسمك") +
           " عشان نربطه بحسابك، وبعدها تدخل مزايا " + ROLES[role].def + " المرتبطة بالحلقات.", "info");
    nidEl.focus();
  }
  function finishGoogleId(nid) {
    if (!nid || !validNid(nid)) {
      setMsg("اكتب رقم هويتك صحيحًا عشان نربطه بحسابك قبل الدخول.", "err");
      nidEl.focus(); return;
    }
    if (typeof window.MasarGoogleLinkNationalId !== "function") {
      setMsg("ربط رقم الهوية بحساب جوجل لسه ما اتفعّلش في هذه النسخة، فمش هتدخل مزايا الحلقات بجوجل وحده. ادخل برقم هويتك وكلمة المرور من فوق، وبعد الدخول اربط جوجل من «حسابي».", "err");
      return;
    }
    busy = true; enterBtn.disabled = true;
    setMsg("لحظة… بنربط رقم هويتك بحسابك.", "info");
    Promise.resolve(window.MasarGoogleLinkNationalId(
      role, nid, nameEl.value.trim(), "", passEl.value
    )).then(function (res) {
      busy = false; enterBtn.disabled = false;
      if (res && res.role && res.role !== role) { googleNeedsId = false; showMismatch(res.role); return; }
      googleNeedsId = false;
      mirrorAccountSession(role);
      goSection(role);
    }, function (e) {
      busy = false; enterBtn.disabled = false;
      setMsg((e && e.message) || "تعذّر ربط رقم الهوية. جرّب تاني أو ادخل برقم هويتك وكلمة المرور.", "err");
    });
  }
  $("googleBtn").addEventListener("click", function () {
    if (busy) return;
    if (typeof window.MasarGoogleSignIn !== "function") {
      setMsg("الدخول بجوجل لسه ما اتربطش في هذه النسخة. رقم الهوية هو الأساسي: ادخل برقم هويتك وكلمة المرور، وبعد الدخول هتلاقي ربط جوجل الاختياري في «حسابي».", "info");
      return;
    }
    busy = true; enterBtn.disabled = true;
    setMsg("لحظة… بنفتح الدخول بجوجل.", "info");
    Promise.resolve(window.MasarGoogleSignIn(role)).then(function (res) {
      busy = false; enterBtn.disabled = false;
      if (res && res.role && res.role !== role && res.national_id) {
        showMismatch(res.role); return;
      }
      if (res && res.national_id) {
        mirrorAccountSession(role);
        goSection(role);
        return;
      }
      askGoogleNationalId();
    }, function (e) {
      busy = false; enterBtn.disabled = false;
      setMsg((e && e.message) || "تعذّر الدخول بجوجل. ادخل برقم هويتك وكلمة المرور.", "err");
    });
  });

  /* الدور الابتدائي: ?role= (معلم/طالب فقط) ثم آخر دور على الجهاز،
     والافتراضي المعلم. ?role=supervisor أو آخر دور مشرف يرجع للمعلم. */
  var initial = null;
  try { initial = new URLSearchParams(location.search).get("role"); } catch (e) {}
  if (initial !== "teacher" && initial !== "student") {
    if (initial === "supervisor") initial = "teacher";
    else {
      try { initial = localStorage.getItem("masar_oneapp_last_role"); } catch (e) {}
    }
  }
  setRole(initial === "student" ? "student" : "teacher");
  /* عودة الدخول بجوجل (oneapp-google-hooks.js): حساب مربوط برقم
     هوية يدخل قسم دوره، وحساب مؤقت يُطلب منه إضافة رقم هويته
     وربطه قبل مزايا الحلقات، واختلاف الدور باختيارَي التبويب. */
  function handleGoogleAccount(account, pendingRole) {
    if (!account) return;
    if (account.role === "supervisor") { showMismatch("supervisor"); return; }
    if (account.role && ROLES[account.role] && account.role !== role)
      setRole(account.role, true);
    if (account.needs_national_id || !account.national_id) {
      askGoogleNationalId();
      return;
    }
    if (account.role === "student") {
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem("masar_student_session_v1") || "null"); } catch (e) {}
      if (!saved || saved.nid !== account.national_id) {
        nidEl.value = account.national_id;
        setMsg("حساب جوجل مربوط برقم هويتك ✓ اكتب رمزك السري (٦ أرقام) ودوس «دخول كطالب» عشان تفتح جدولك. رقم هويتك هو الأساسي.", "ok");
        passEl.focus();
        return;
      }
    }
    mirrorAccountSession(role);
    goSection(role);
  }

  /* زر جوجل قبل تفعيل الخادم: باهت ومعلَّم غير مفعَّل، والضغط
     عليه يشرح برسالة صريحة — لا يظهر كأنه مفعَّل ولا زر ميت. */
  (function googleOffState() {
    var on = window.MasarOneAppGoogle && window.MasarOneAppGoogle.googleEnabled;
    var btn = $("googleBtn"), note = $("googleNote");
    if (!btn || on) return;
    btn.classList.add("google-off");
    btn.setAttribute("aria-disabled", "true");
    btn.title = "الدخول بجوجل قريبًا"; btn.textContent = "الدخول بجوجل — قريبًا";
    if (note) note.textContent =
      "رقم الهوية هو الأساسي ومعرّف حسابك ودورك. الدخول بجوجل قريبًا — لسه ما اتفعّلش على الخادم، " +
      "وهيكون ربطًا إضافيًا اختياريًا من «حسابي» بعد إثبات رقم هويتك، ولا يلغيه.";
  })();

  /* الدخول متذكّر: جلسة موجودة تدخل مباشرة، والخروج يدوي فقط */
  (function autoEnter() {
    if (/[?&]stay=1/.test(location.search)) return;
    var last = null;
    try { last = localStorage.getItem("masar_oneapp_last_role"); } catch (e) {}
    var IL = window.MasarIdLink;
    if (last === "student") {
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem("masar_student_session_v1") || "null"); } catch (e) {}
      if (saved && saved.nid && saved.secret) { goSection("student"); return; }
    }
    if (IL && IL.getSession("teacher") && IL.getSession("teacher").access_token) goSection("teacher");
  })();
  window.__masarOneAppLogin = { setRole: setRole, showMismatch: showMismatch,
    setMsg: setMsg, askGoogleNationalId: askGoogleNationalId,
    handleGoogleAccount: handleGoogleAccount,
    role: function () { return role; } };
})();
