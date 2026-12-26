/* مسار — نواة ربط المنظومة والدخول برقم الهوية فقط.
   الدخول والتسجيل برقم الهوية وكلمة السر فقط، ولا تظهر
   للمستخدم أي بيانات دخول أخرى في أي شاشة أو رسالة أو إعدادات.
   وضعان بنفس الواجهة والقواعد:
   - server: Supabase (بعد تشغيل masar-server-id-link.sql مرة واحدة).
   - trial : محاكاة محلية كاملة على هذا الجهاز بنفس قواعد العزل،
             حتى يمكن اختبار التدفق كله قبل تفعيل الخادم.
   الجلسة في localStorage لكل دور لوحده (تفضل بعد قفل التطبيق)، وبيانات التجربة في
   localStorage كأنها الخادم المشترك بين الأدوار على نفس الجهاز. */
(function () {
  'use strict';
  var CFG = window.MASAR_ACCOUNT_CONFIG || {};
  var URL_ = (CFG.supabaseUrl || '').replace(/\/+$/, '');
  var KEY = CFG.supabaseAnonKey || '';
  var DBKEY = 'masar_idlink_trial_db_v1';
  var mode = null; // 'server' | 'trial'

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
  function hash(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 'h' + h.toString(36); }
  function fail(code) { var e = new Error(code); e.code = code; throw e; }

  /* رقم الهوية هو اسم الدخول الوحيد: يُطبَّع (trim + حروف صغيرة)
     ويُقبل فقط [0-9a-z-]{4,24}. الحساب الداخلي على الخادم يتبني
     منه تلقائيًا ولا يظهر للمستخدم أبدًا. */
  function normNid(v) {
    var nid = String(v == null ? '' : v).trim().toLowerCase();
    if (!/^[0-9a-z-]{4,24}$/.test(nid)) fail('invalid_national_id');
    return nid;
  }
  function internalAccount(nid) { return 'id.' + nid + '@id.masar.app'; }

  /* قفل محاولات محلي على هذا الجهاز فقط: ٥ محاولات فاشلة توقف
     الدخول ١٥ دقيقة لنفس الدور ورقم الهوية على هذا الجهاز. */
  var LOCKKEY = 'masar_il_login_lock_v1';
  function lockAll() {
    try { return JSON.parse(localStorage.getItem(LOCKKEY)) || {}; } catch (e) { return {}; }
  }
  function lockSave(all) { try { localStorage.setItem(LOCKKEY, JSON.stringify(all)); } catch (e) {} }
  function checkLocalLock(role, nid) {
    var st = lockAll()[role + ':' + nid];
    if (st && st.until > Date.now()) fail('local_locked');
  }
  function noteLoginFail(role, nid) {
    var all = lockAll(), k = role + ':' + nid, st = all[k] || { n: 0, until: 0 };
    st.n = (st.n || 0) + 1;
    if (st.n >= 5) { st.until = Date.now() + 15 * 60 * 1000; st.n = 0; }
    all[k] = st; lockSave(all);
    return st.until > Date.now();
  }
  function clearLoginFails(role, nid) {
    var all = lockAll();
    if (all[role + ':' + nid]) { delete all[role + ':' + nid]; lockSave(all); }
  }

  var ERR = {
    not_signed_in: 'سجّل الدخول أولًا.',
    invalid_role: 'نوع الحساب غير صحيح.',
    national_id_required: 'اكتب رقم الهوية.',
    name_required: 'اكتب الاسم.',
    national_id_taken: 'رقم الهوية ده مستخدم بالفعل في المنظومة. لو ده طالب عند معلم تاني وعايز تنقله لحلقتك، اكتب رمزه السري الحالي الصح.',
    profile_already_claimed: 'الحساب ده مربوط برقم هوية ودور بالفعل، وما ينفعش يتغيّر.',
    supervisor_only: 'الصفحة دي للمشرف فقط.',
    teacher_only: 'الصفحة دي للمعلم فقط.',
    circle_not_found: 'الحلقة دي مش من حلقاتك أو مش موجودة.',
    student_not_found: 'الطالب ده مش من طلابك أو مش موجود.',
    secret_must_be_6_digits: 'الرمز السري لازم يكون ٦ أرقام.',
    invalid_credentials: 'رقم الهوية أو الرمز السري غير صحيح.',
    locked: 'الدخول موقوف مؤقتًا بعد محاولات غلط كتير. جرّب بعد شوية أو اسأل معلمك.',
    local_locked: 'محاولات دخول غلط كتير على الجهاز ده، فالدخول موقوف مؤقتًا على هذا الجهاز فقط لمدة ١٥ دقيقة. جرّب بعدها.',
    invalid_national_id: 'رقم الهوية لازم يكون من ٤ إلى ٢٤ رقمًا أو حرفًا إنجليزيًا أو شرطة، من غير مسافات أو رموز.',
    id_account_exists: 'رقم الهوية ده مسجل بالفعل، سجّل الدخول.',
    weak_password: 'كلمة السر قصيرة. اكتب ٦ حروف أو أرقام على الأقل.',
    invalid_login: 'رقم الهوية أو كلمة السر غير صحيحة.',
    activation_required: 'إنشاء الحساب متوقف على كود تفعيل قديم على حلقة مربوطة برقم هويتك، وكود التفعيل مش مطلوب دلوقتي. جرّب تاني بعد تحديث الخادم.',
    activation_invalid: 'كود التفعيل غير صحيح.',
    invalid_activation_code: 'كود التفعيل غير صحيح.',
    circle_name_required: 'اكتب اسم الحلقة.',
    teacher_circle_unavailable: 'إنشاء الحلقة لسه ما اتفعّلش على الخادم، فالحلقة ما اتعملتش دلوقتي. جرّب تاني بعد تفعيل إنشاء حلقات المعلم على الخادم.',
    migration_password_mismatch: 'رقم الهوية ده كان مربوط بحساب قديم، وكلمة السر اللي كتبتها مش هي كلمة سر الحساب القديم. سجّل الدخول بكلمة السر اللي أنشأت بيها الحساب دلوقتي، وبعدين اكتب كلمة سر حسابك القديم في شاشة استكمال البيانات عشان حسابك وبياناتك يتنقلوا لرقم هويتك.',
    secret_change_unavailable: 'تغيير الرمز السري من عندك لسه ما اتفعّلش على الخادم. كلم معلمك يغيّره لك دلوقتي.',
    supervisor_student_unavailable: 'إضافة طالب من المشرف لسه ما اتفعّلتش على الخادم. المعلم يقدر يضيف طلابه من حسابه دلوقتي، وإضافة المشرف تشتغل بعد تفعيلها على الخادم.',
    invalid_schedules: 'الجدول المختار غير صالح، جرّب من غير جدول أو اختر مشروعًا محفوظًا تاني.',
    network: 'تعذر الاتصال بالخادم. تأكد من النت وجرّب تاني.',
    server: 'حصل خطأ في الخادم. جرّب تاني.'
  };
  function errAr(e) {
    var c = (e && e.code) || '';
    return ERR[c] || 'حصل خطأ. جرّب تاني.';
  }

  /* ---------- كشف الوضع ---------- */
  function forcedTrial() {
    try {
      if (/[?&]trial=1/.test(location.search)) return true;
      if (localStorage.getItem('masar_il_force_trial') === '1') return true;
    } catch (e) {}
    return false;
  }
  function detect() {
    if (mode) return Promise.resolve(mode);
    if (forcedTrial() || !URL_ || !KEY) { mode = 'trial'; return Promise.resolve(mode); }
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 5000) : null;
    return fetch(URL_ + '/rest/v1/rpc/masar_idlink_ping', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: '{}', signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      mode = r.ok ? 'server' : 'trial';
      return mode;
    }).catch(function () {
      if (timer) clearTimeout(timer);
      mode = 'trial';
      return mode;
    });
  }

  /* ---------- جلسات الأدوار (منفصلة تمامًا) ---------- */
  function skey(role) { return 'masar_il_session_' + role; }
  function getSession(role) {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(skey(role))); } catch (e) { s = null; }
    if (!s) { /* ترحيل جلسة قديمة من sessionStorage */
      try { s = JSON.parse(sessionStorage.getItem(skey(role))); } catch (e) { s = null; }
      if (s) setSession(role, s);
    }
    /* جلسات قديمة قد تحمل بيانات دخول زائدة: تُحذف ولا تظهر أبدًا */
    if (s && s.email) { delete s.email; setSession(role, s); }
    return s;
  }
  function setSession(role, s) {
    try {
      if (s) localStorage.setItem(skey(role), JSON.stringify(s));
      else localStorage.removeItem(skey(role));
      try { sessionStorage.removeItem(skey(role)); } catch (e2) {}
    } catch (e) {}
  }

  /* ---------- خادم Supabase ---------- */
  function api(path, opts, token) {
    opts = opts || {};
    return fetch(URL_ + path, {
      method: opts.method || 'GET',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + (token || KEY),
        'Content-Type': 'application/json',
        Prefer: opts.prefer || 'return=representation'
      },
      body: opts.body != null ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var msg = (data && (data.message || data.msg || data.error_description || data.error)) || '';
          var code = (data && data.code) || '';
          var missing = r.status === 404 || code === 'PGRST202' || code === 'PGRST205' ||
            /could not find/i.test(msg);
          var known = Object.keys(ERR).filter(function (k) { return msg.indexOf(k) >= 0; })[0];
          if (known) { var ke = new Error(known); ke.code = known; ke.status = r.status; ke.missing = missing; throw ke; }
          if (/already registered|already exists/i.test(msg)) fail('id_account_exists');
          if (/password/i.test(msg) && /short|weak|least/i.test(msg)) fail('weak_password');
          if (/invalid login credentials/i.test(msg)) fail('invalid_login');
          var se = new Error('server'); se.code = 'server'; se.status = r.status; se.missing = missing;
          throw se;
        }
        return data;
      });
    }).catch(function (e) {
      if (e && e.code) throw e;
      fail('network');
    });
  }
  function rpc(name, body, token) {
    return api('/rest/v1/rpc/' + name, { method: 'POST', body: body || {} }, token)
      .catch(function (e) {
        if (!e || e.status !== 401) throw e;
        var roles = ['teacher', 'student', 'supervisor'], chain = Promise.reject(e);
        roles.forEach(function (r) {
          var sess = getSession(r);
          if (sess && sess.access_token === token && sess.refresh_token)
            chain = refreshSession(r).then(function (ns) {
              return api('/rest/v1/rpc/' + name, { method: 'POST', body: body || {} }, ns.access_token);
            });
        });
        return chain;
      });
  }
  function refreshSession(role) {
    var s = getSession(role);
    if (!s || !s.refresh_token) return Promise.reject(new Error('not_signed_in'));
    return api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } })
      .then(function (d) {
        var ns = { access_token: d.access_token, refresh_token: d.refresh_token || s.refresh_token,
          expires_at: Date.now() + ((d.expires_in || 3600) * 1000),
          user_id: (d.user && d.user.id) || s.user_id, national_id: s.national_id };
        setSession(role, ns); return ns;
      });
  }
  function ensureFresh(role) {
    var s = getSession(role);
    if (!s || !s.access_token) return Promise.resolve(null);
    if (s.expires_at && s.expires_at > Date.now() + 60000) return Promise.resolve(s);
    if (!s.refresh_token) return Promise.resolve(s);
    return refreshSession(role).catch(function () { return getSession(role); });
  }
  function authToken(role) {
    var s = getSession(role);
    if (!s || !s.access_token) fail('not_signed_in');
    return s.access_token;
  }

  /* ---------- قاعدة التجربة المحلية (محاكاة الخادم) ---------- */
  function db() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(DBKEY)); } catch (e) {}
    if (!d || typeof d !== 'object') {
      d = { accounts: [], profiles: [], complexes: [], circles: [], students: [] };
    }
    ['accounts', 'profiles', 'complexes', 'circles', 'students'].forEach(function (k) {
      if (!Array.isArray(d[k])) d[k] = [];
    });
    return d;
  }
  function saveDb(d) { try { localStorage.setItem(DBKEY, JSON.stringify(d)); } catch (e) {} }
  function trialProfile(role) {
    var s = getSession(role);
    if (!s || !s.user_id) fail('not_signed_in');
    var d = db();
    return d.profiles.filter(function (p) { return p.user_id === s.user_id; })[0] || null;
  }
  function requireRole(role, want) {
    var p = trialProfile(role);
    if (!p || p.role !== want) fail(want === 'supervisor' ? 'supervisor_only' : 'teacher_only');
    return p;
  }
  function studentOut(s) {
    var sup = getSession('supervisor');
    return { id: s.id, name: s.name, national_id: s.national_id, circle_id: s.circle_id || null,
      archived_at: s.archived_at || null,
      added_by_supervisor: !!(s.added_by_supervisor_id && sup && s.added_by_supervisor_id === sup.user_id),
      teacher_claimed: !!s.teacher_id,
      schedules: s.schedules || [] };
  }

  /* ---------- واجهة موحدة ---------- */
  var IL = {
    detect: detect,
    normalizeNationalId: normNid,
    mode: function () { return mode; },
    errAr: errAr,
    getSession: getSession,
    refreshSession: refreshSession,
    ensureFresh: ensureFresh,
    signOut: function (role) { setSession(role, null); return Promise.resolve(); },
    resetTrial: function () {
      try { localStorage.removeItem(DBKEY); } catch (e) {}
      ['supervisor', 'teacher', 'student'].forEach(function (r) { setSession(r, null); });
    },

    /* التسجيل برقم الهوية: ينشئ الحساب الداخلي، ثم يحاول ترحيل
       أي حساب قديم مربوط بنفس رقم الهوية (بنفس كلمة السر القديمة)
       قبل الربط. غياب دالة الترحيل على الخادم لا يكسر التسجيل. */
    signUp: function (role, nationalId, password) {
      var nid = normNid(nationalId);
      if (String(password || '').length < 6) fail('weak_password');
      var created;
      if (mode === 'server') {
        created = api('/auth/v1/signup', { method: 'POST', body: { email: internalAccount(nid), password: password } })
          .then(function (data) {
            if (data && data.access_token) {
              setSession(role, { access_token: data.access_token, refresh_token: data.refresh_token || null, expires_at: Date.now() + ((data.expires_in || 3600) * 1000), user_id: data.user && data.user.id, national_id: nid });
              return data;
            }
            /* لا جلسة فورية: جرّب الدخول مباشرة بنفس البيانات */
            return api('/auth/v1/token?grant_type=password', {
              method: 'POST', body: { email: internalAccount(nid), password: password }
            }).then(function (d2) {
              setSession(role, { access_token: d2.access_token, refresh_token: d2.refresh_token || null, expires_at: Date.now() + ((d2.expires_in || 3600) * 1000), user_id: d2.user && d2.user.id, national_id: nid });
              return d2;
            });
          });
      } else {
        var d = db();
        if (d.accounts.some(function (a) { return a.national_id === nid; })) fail('id_account_exists');
        var acc = { id: uid(), national_id: nid, pass: hash(password) };
        d.accounts.push(acc); saveDb(d);
        setSession(role, { user_id: acc.id, national_id: nid });
        created = Promise.resolve(acc);
      }
      return created.then(function (data) {
        return IL.migrateIdAccount(nid, password).then(function (mig) {
          data = data || {};
          data.national_id = nid;
          data.migrated = !!(mig && mig.migrated);
          data.migration_unavailable = !!(mig && mig.unavailable);
          return data;
        });
      });
    },

    signIn: function (role, nationalId, password) {
      var nid = normNid(nationalId);
      checkLocalLock(role, nid);
      var attempt;
      try {
      if (mode === 'server') {
        attempt = api('/auth/v1/token?grant_type=password', {
          method: 'POST', body: { email: internalAccount(nid), password: password }
        }).then(function (data) {
          setSession(role, { access_token: data.access_token, refresh_token: data.refresh_token || null, expires_at: Date.now() + ((data.expires_in || 3600) * 1000), user_id: data.user && data.user.id, national_id: nid });
          return data;
        });
      } else {
        var d = db();
        var acc = d.accounts.filter(function (a) {
          return a.national_id === nid && a.pass === hash(password);
        })[0];
        if (!acc) fail('invalid_login');
        setSession(role, { user_id: acc.id, national_id: nid });
        attempt = Promise.resolve(acc);
      }
      } catch (e) { attempt = Promise.reject(e); }
      return attempt.then(function (data) {
        clearLoginFails(role, nid);
        return data;
      }, function (e) {
        if (e && e.code === 'invalid_login' && noteLoginFail(role, nid)) fail('local_locked');
        throw e;
      });
    },

    /* ترحيل حساب قديم (كان دخوله ببيانات أخرى) لنفس رقم الهوية،
       بشرط كلمة سر الحساب القديم. يرجع {migrated:true/false}،
       أو {migrated:false, unavailable:true} قبل تفعيل الخادم،
       أو خطأ migration_password_mismatch. */
    migrateIdAccount: function (nationalId, password) {
      var nid = normNid(nationalId);
      if (mode === 'server') {
        var s = getSession('supervisor'), t = getSession('teacher');
        var token = (s && s.national_id === nid && s.access_token) ||
          (t && t.national_id === nid && t.access_token) || null;
        return rpc('masar_migrate_id_account', {
          p_national_id: nid, p_password: password
        }, token || undefined).then(function (r) {
          if (r && r.error) fail(r.error);
          return { migrated: !!(r && r.migrated) };
        }).catch(function (e) {
          if (e && e.code === 'migration_password_mismatch') throw e;
          if (e && (e.missing || e.code === 'server')) return { migrated: false, unavailable: true };
          throw e;
        });
      }
      var sess = ['supervisor', 'teacher'].map(getSession).filter(function (x) {
        return x && x.national_id === nid && x.user_id;
      })[0];
      if (!sess) return Promise.resolve({ migrated: false });
      var d = db();
      var oldProfile = d.profiles.filter(function (p) {
        return p.national_id === nid && p.user_id !== sess.user_id;
      })[0];
      if (!oldProfile) return Promise.resolve({ migrated: false });
      var oldAcc = d.accounts.filter(function (a) { return a.id === oldProfile.user_id; })[0];
      if (!oldAcc || oldAcc.pass !== hash(password)) fail('migration_password_mismatch');
      var oldId = oldProfile.user_id;
      oldProfile.user_id = sess.user_id;
      d.complexes.forEach(function (x) { if (x.supervisor_id === oldId) x.supervisor_id = sess.user_id; });
      d.circles.forEach(function (c) { if (c.supervisor_id === oldId) c.supervisor_id = sess.user_id; });
      d.students.forEach(function (st) { if (st.teacher_id === oldId) st.teacher_id = sess.user_id; });
      saveDb(d);
      return Promise.resolve({ migrated: true });
    },

    /* كشف تفعيل عقد الدخول برقم الهوية على الخادم (تدهور آمن) */
    idLoginPing: function () {
      if (mode !== 'server') return Promise.resolve(false);
      return rpc('masar_idlogin_ping', {}).then(function () { return true; })
        .catch(function () { return false; });
    },

    claimProfile: function (role, nationalId, name, activationCode) {
      var nid = normNid(nationalId);
      name = String(name || '').trim();
      var code = String(activationCode || '').trim();
      if (!name) fail('name_required');
      if (mode === 'server') {
        return rpc('masar_claim_profile', {
          p_role: role, p_national_id: nid, p_name: name,
          p_activation_code: code || null
        }, authToken(role)).then(function (r) {
          if (r && r.error) fail(r.error);
          return r;
        }).catch(function (e) {
          /* قبل تفعيل العقد الجديد: الربط الأساسي يشتغل بالصيغة القديمة */
          if (e && e.missing) {
            return rpc('masar_claim_profile', {
              p_role: role, p_national_id: nid, p_name: name
            }, authToken(role)).then(function (r) {
              if (r && r.error) fail(r.error);
              return r;
            });
          }
          throw e;
        });
      }
      var s = getSession(role);
      if (!s || !s.user_id) fail('not_signed_in');
      var d = db();
      var mine = d.profiles.filter(function (p) { return p.user_id === s.user_id; })[0];
      if (mine) {
        if (mine.role !== role || mine.national_id !== nid) fail('profile_already_claimed');
        mine.name = name;
      } else {
        if (d.profiles.some(function (p) { return p.national_id === nid; })) fail('national_id_taken');
        if (d.students.some(function (st) { return st.national_id === nid; })) fail('national_id_taken');
        /* المعلم ينشئ حسابه برقم هويته واسمه وكلمة مروره دون أي شرط
           مسبق ولا كود تفعيل (قسم المشرف ملغي حاليًا وكوده خامد). */
        mine = { user_id: s.user_id, national_id: nid, role: role, name: name };
        d.profiles.push(mine);
      }
      if (mine.role === 'teacher') {
        d.students.forEach(function (st) {
          if (st.teacher_id === s.user_id) st.teacher_national_id = nid;
          /* طالب أضافه المشرف لحلقة المعلم قبل ما يعمل حسابه:
             يتربط بحسابه أول ما يسجل برقم هويته (زي trigger الخادم). */
          if (!st.teacher_id && st.teacher_national_id === nid) st.teacher_id = s.user_id;
        });
      }
      saveDb(d);
      return Promise.resolve({ role: mine.role, national_id: mine.national_id, name: mine.name });
    },

    /* خطوة واحدة: تسجيل برقم الهوية + الاسم (+ كود التفعيل إن وُجد)
       فيجد المستخدم حلقاته/مجمعاته بعدها مباشرة. */
    registerWithId: function (role, nationalId, name, password, activationCode) {
      var nid = normNid(nationalId);
      name = String(name || '').trim();
      if (!name) fail('name_required');
      return IL.signUp(role, nid, password).then(function (data) {
        var migrated = !!(data && data.migrated);
        return IL.myProfile(role).then(function (p) {
          if (p && p.role === role && p.national_id === nid) {
            return { profile: p, migrated: migrated };
          }
          return IL.claimProfile(role, nid, name, activationCode).then(function (prof) {
            return { profile: prof, migrated: migrated };
          });
        });
      });
    },

    /* خطوة واحدة: دخول برقم الهوية. لو الحساب لسه ما اتربطش
       (أول مرة أو ترحيل اتأخر تفعيله) يكمل الربط بالاسم والكود. */
    loginWithId: function (role, nationalId, password, name, activationCode) {
      var nid = normNid(nationalId);
      return IL.signIn(role, nid, password).then(function () {
        return IL.myProfile(role);
      }).then(function (p) {
        if (p) return { profile: p, migrated: false };
        return IL.migrateIdAccount(nid, password).catch(function (e) {
          /* كلمة سر الدخول الجديدة مش هي القديمة: نكمل لشاشة
             الاستكمال، وهناك يقدر يكتب كلمة سر حسابه القديم */
          if (e && e.code === 'migration_password_mismatch') return { migrated: false };
          throw e;
        }).then(function (mig) {
          return IL.myProfile(role).then(function (p2) {
            if (p2) return { profile: p2, migrated: !!(mig && mig.migrated) };
            return IL.claimProfile(role, nid, name, activationCode).then(function (prof) {
              return { profile: prof, migrated: !!(mig && mig.migrated) };
            }).catch(function (e) {
              /* رقم الهوية مربوط بحساب قديم: شاشة الاستكمال
                 تعرض نقل الحساب القديم بكلمة سره */
              if (e && (e.code === 'national_id_taken' || e.code === 'profile_already_claimed'))
                return { profile: null, migrated: false, needsCompletion: true };
              throw e;
            });
          });
        });
      });
    },

    myProfile: function (role) {
      if (mode === 'server') return rpc('masar_my_profile', {}, authToken(role));
      var p = trialProfile(role);
      return Promise.resolve(p ? { role: p.role, national_id: p.national_id, name: p.name } : null);
    },

    /* كشف اختلاف الدور: رقم الهوية فريد في المنظومة كلها
       (مشرف/معلم/طالب)، فلا يُنشأ ملف دور ثانٍ بنفس الرقم.
       الدور لا يُكشف إلا بعد إثبات كلمة السر/الرمز الصحيحين،
       عشان ما حدش يجرّب أرقام هوية الناس ويعرف دورهم.
       يرجع {role:'supervisor'|'teacher'|'student'} أو null.
       قبل تشغيل SQL التلميح على الخادم يرجع null وتظهر
       الرسالة العامة، من غير كسر أي دخول. */
    roleHint: function (nationalId, credential) {
      var nid = String(nationalId || '').trim().toLowerCase();
      var cred = String(credential || '');
      if (!nid || !cred) return Promise.resolve(null);
      if (mode === 'server') {
        return rpc('masar_role_hint', { p_national_id: nid, p_credential: cred })
          .then(function (r) {
            return (r && r.role) ? { role: r.role } : null;
          })
          .catch(function () { return null; });
      }
      var d = db();
      var prof = d.profiles.filter(function (p) { return p.national_id === nid; })[0];
      if (prof) {
        var acc = d.accounts.filter(function (a) { return a.id === prof.user_id; })[0];
        if (acc && acc.pass === hash(cred)) return Promise.resolve({ role: prof.role });
        return Promise.resolve(null);
      }
      var st = d.students.filter(function (v) { return v.national_id === nid; })[0];
      if (st && st.secret === hash(cred)) return Promise.resolve({ role: 'student' });
      return Promise.resolve(null);
    },

    /* ----- المشرف ----- */
    supervisorOverview: function () {
      if (mode === 'server') return rpc('masar_supervisor_overview', {}, authToken('supervisor'));
      var me = requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      var complexes = d.complexes
        .filter(function (x) { return x.supervisor_id === s.user_id; })
        .map(function (x) {
          return {
            id: x.id, name: x.name,
            circles: d.circles
              .filter(function (c) { return c.complex_id === x.id && c.supervisor_id === s.user_id; })
              .map(function (c) {
                var tp = d.profiles.filter(function (p) {
                  return p.national_id === c.teacher_national_id && p.role === 'teacher';
                })[0];
                return {
                  id: c.id, name: c.name,
                  teacher_national_id: c.teacher_national_id,
                  teacher_name: (tp && tp.name) || c.teacher_name || '',
                  teacher_claimed: !!tp,
                  students: d.students
                    .filter(function (st) { return st.circle_id === c.id; })
                    .map(studentOut)
                };
              })
          };
        });
      return Promise.resolve({
        profile: { role: me.role, national_id: me.national_id, name: me.name },
        complexes: complexes
      });
    },

    createComplex: function (name) {
      name = String(name || '').trim();
      if (!name) fail('name_required');
      if (mode === 'server') {
        return IL.myProfile('supervisor').then(function (p) {
          if (!p || p.role !== 'supervisor') fail('supervisor_only');
          var s = getSession('supervisor');
          return api('/rest/v1/masar_complexes', {
            method: 'POST',
            body: { supervisor_id: s.user_id, supervisor_national_id: p.national_id, name: name }
          }, authToken('supervisor')).then(function (rows) { return rows[0]; });
        });
      }
      var me = requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      var x = { id: uid(), supervisor_id: s.user_id, supervisor_national_id: me.national_id, name: name };
      d.complexes.push(x); saveDb(d);
      return Promise.resolve(x);
    },

    renameComplex: function (id, name) {
      name = String(name || '').trim();
      if (!name) fail('name_required');
      if (mode === 'server') {
        return api('/rest/v1/masar_complexes?id=eq.' + encodeURIComponent(id), {
          method: 'PATCH', body: { name: name, updated_at: new Date().toISOString() }
        }, authToken('supervisor'));
      }
      requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      var x = d.complexes.filter(function (v) { return v.id === id && v.supervisor_id === s.user_id; })[0];
      if (!x) fail('circle_not_found');
      x.name = name; saveDb(d);
      return Promise.resolve(x);
    },

    deleteComplex: function (id) {
      if (mode === 'server') {
        return api('/rest/v1/masar_complexes?id=eq.' + encodeURIComponent(id), {
          method: 'DELETE', prefer: 'return=minimal'
        }, authToken('supervisor'));
      }
      requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      var circleIds = d.circles
        .filter(function (c) { return c.complex_id === id && c.supervisor_id === s.user_id; })
        .map(function (c) { return c.id; });
      d.students.forEach(function (st) {
        if (circleIds.indexOf(st.circle_id) >= 0) st.circle_id = null;
      });
      d.circles = d.circles.filter(function (c) { return circleIds.indexOf(c.id) < 0; });
      d.complexes = d.complexes.filter(function (x) { return !(x.id === id && x.supervisor_id === s.user_id); });
      saveDb(d);
      return Promise.resolve();
    },

    createCircle: function (complexId, name, teacherNid, teacherName, activationCode) {
      name = String(name || '').trim();
      teacherNid = normNid(teacherNid);
      teacherName = String(teacherName || '').trim();
      var code = String(activationCode || '').trim();
      if (!name) fail('name_required');
      if (mode === 'server') {
        var s = getSession('supervisor');
        var insert = function () {
          return api('/rest/v1/masar_circles', {
            method: 'POST',
            body: {
              complex_id: complexId, supervisor_id: s.user_id, name: name,
              teacher_national_id: teacherNid, teacher_name: teacherName
            }
          }, authToken('supervisor')).then(function (rows) {
            var row = rows[0] || {};
            /* الكود لا يُحفظ بحساب ضعيف في العميل: قبل تفعيل الخادم
               تنشأ الحلقة من غير كود، والواجهة تنبّه المشرف. */
            row.activation_saved = !code;
            return row;
          });
        };
        if (!code) return insert();
        return rpc('masar_supervisor_create_circle', {
          p_complex_id: complexId, p_name: name,
          p_teacher_national_id: teacherNid, p_teacher_name: teacherName,
          p_activation_code: code
        }, authToken('supervisor')).then(function (r) {
          if (r && r.error) fail(r.error);
          var row = (Array.isArray(r) ? r[0] : r) || {};
          row.activation_saved = true;
          return row;
        }).catch(function (e) {
          if (e && e.missing) return insert();
          throw e;
        });
      }
      requireRole('supervisor', 'supervisor');
      var s2 = getSession('supervisor');
      var d = db();
      var x = d.complexes.filter(function (v) { return v.id === complexId && v.supervisor_id === s2.user_id; })[0];
      if (!x) fail('circle_not_found');
      var c = {
        id: uid(), complex_id: complexId, supervisor_id: s2.user_id, name: name,
        teacher_national_id: teacherNid, teacher_name: teacherName,
        teacher_activation_hash: code ? hash('masar-act:' + code) : null,
        activation_saved: true
      };
      d.circles.push(c); saveDb(d);
      return Promise.resolve(c);
    },

    updateCircle: function (id, fields) {
      var body = {};
      if (fields.name != null) {
        body.name = String(fields.name).trim();
        if (!body.name) fail('name_required');
      }
      if (fields.teacher_national_id != null) {
        body.teacher_national_id = normNid(fields.teacher_national_id);
      }
      if (fields.teacher_name != null) body.teacher_name = String(fields.teacher_name).trim();
      if (mode === 'server') {
        body.updated_at = new Date().toISOString();
        return api('/rest/v1/masar_circles?id=eq.' + encodeURIComponent(id), {
          method: 'PATCH', body: body
        }, authToken('supervisor'));
      }
      requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      var c = d.circles.filter(function (v) { return v.id === id && v.supervisor_id === s.user_id; })[0];
      if (!c) fail('circle_not_found');
      Object.keys(body).forEach(function (k) { c[k] = body[k]; });
      saveDb(d);
      return Promise.resolve(c);
    },

    deleteCircle: function (id) {
      if (mode === 'server') {
        return api('/rest/v1/masar_circles?id=eq.' + encodeURIComponent(id), {
          method: 'DELETE', prefer: 'return=minimal'
        }, authToken('supervisor'));
      }
      requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      d.students.forEach(function (st) { if (st.circle_id === id) st.circle_id = null; });
      d.circles = d.circles.filter(function (c) { return !(c.id === id && c.supervisor_id === s.user_id); });
      saveDb(d);
      return Promise.resolve();
    },

    /* المشرف يضيف طالبًا لحلقة من حلقاته مباشرة (اسم + رقم هوية
       فريد + رمز سري ٦ أرقام + جدول اختياري بنفس شكل جداول المعلم).
       الطالب يتربط بمعلم الحلقة: بحسابه لو موجود، وإلا برقم هويته
       لحد ما يسجل فيلاقيه عنده. رقم مكرر يُرفض، مفيش انتقال من
       عند المشرف. قبل تفعيل الخادم: رسالة واضحة من غير كسر. */
    supervisorAddStudent: function (circleId, name, nationalId, secret, schedules) {
      name = String(name || '').trim();
      var nid = normNid(nationalId);
      secret = String(secret || '').trim();
      if (!name) fail('name_required');
      if (!/^[0-9]{6}$/.test(secret)) fail('secret_must_be_6_digits');
      if (schedules != null && !Array.isArray(schedules)) fail('invalid_schedules');
      if (mode === 'server') {
        return rpc('masar_supervisor_add_student', {
          p_circle_id: circleId, p_name: name, p_national_id: nid,
          p_secret: secret, p_schedules: schedules || null
        }, authToken('supervisor')).then(function (r) {
          if (r && r.error) fail(r.error);
          return r;
        }).catch(function (e) {
          if (e && e.missing) fail('supervisor_student_unavailable');
          throw e;
        });
      }
      var me = requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      var c = d.circles.filter(function (v) {
        return v.id === circleId && v.supervisor_id === s.user_id;
      })[0];
      if (!c) fail('circle_not_found');
      if (d.profiles.some(function (p) { return p.national_id === nid; })) fail('national_id_taken');
      if (d.students.some(function (st) { return st.national_id === nid; })) fail('national_id_taken');
      var tp = d.profiles.filter(function (p) {
        return p.national_id === c.teacher_national_id && p.role === 'teacher';
      })[0];
      var st = {
        id: uid(), teacher_id: tp ? tp.user_id : null,
        teacher_national_id: c.teacher_national_id, circle_id: c.id,
        name: name, national_id: nid, secret: hash(secret),
        schedules: schedules || [], failed: 0, lockedUntil: null,
        added_by_supervisor_id: s.user_id,
        added_by_supervisor_national_id: me.national_id,
        archived_at: null
      };
      d.students.push(st);
      saveDb(d);
      return Promise.resolve(studentOut(st));
    },

    /* أرشفة/إلغاء أرشفة طالب أضافه المشرف الحالي بنفسه فقط.
       ما بتعدّلش جداول ولا علامات ولا تقييم، وقابلة للرجوع. */
    supervisorArchiveStudent: function (studentId, archived) {
      if (mode === 'server') {
        return rpc('masar_supervisor_archive_student', {
          p_student_id: studentId, p_archived: !!archived
        }, authToken('supervisor')).then(function (r) {
          if (r && r.error) fail(r.error);
          return r;
        }).catch(function (e) {
          if (e && e.missing) fail('supervisor_student_unavailable');
          throw e;
        });
      }
      requireRole('supervisor', 'supervisor');
      var s = getSession('supervisor');
      var d = db();
      var st = d.students.filter(function (v) {
        if (v.id !== studentId || v.added_by_supervisor_id !== s.user_id) return false;
        var c = d.circles.filter(function (x) { return x.id === v.circle_id; })[0];
        return !!c && c.supervisor_id === s.user_id;
      })[0];
      if (!st) fail('student_not_found');
      st.archived_at = archived ? new Date().toISOString() : null;
      saveDb(d);
      return Promise.resolve(studentOut(st));
    },

    /* كشف تفعيل إضافة طالب من المشرف على الخادم (تدهور آمن) */
    supervisorStudentPing: function () {
      if (mode !== 'server') return Promise.resolve(true);
      return rpc('masar_supervisor_student_ping', {}).then(function () { return true; })
        .catch(function () { return false; });
    },

    /* ----- المعلم ----- */
    /* المعلم يعمل حلقته بنفسه: بلا مجمع وبلا مشرف. محليًا تنشأ
       مربوطة برقم هويته فتظهر في teacherOverview ويضيف طلابه
       عليها، وخادميًا عبر RPC masar_teacher_create_circle؛ وإن غاب
       الـRPC تظهر رسالة عربية واضحة أن الإنشاء يحتاج تفعيلًا على
       الخادم، لا فشل صامت ولا حلقة وهمية. */
    teacherCreateCircle: function (name) {
      name = String(name || '').trim();
      if (!name) fail('circle_name_required');
      if (mode === 'server') {
        return rpc('masar_teacher_create_circle', {
          p_name: name
        }, authToken('teacher')).then(function (r) {
          if (r && r.error) fail(r.error);
          return Array.isArray(r) ? (r[0] || {}) : (r || {});
        }).catch(function (e) {
          if (e && e.missing) fail('teacher_circle_unavailable');
          throw e;
        });
      }
      var me = requireRole('teacher', 'teacher');
      var s = getSession('teacher');
      var d = db();
      var c = {
        id: uid(), complex_id: null, supervisor_id: null, name: name,
        teacher_national_id: me.national_id, teacher_name: me.name,
        teacher_activation_hash: null, created_by_teacher_id: s.user_id
      };
      d.circles.push(c); saveDb(d);
      var out = {}; Object.keys(c).forEach(function (k) { out[k] = c[k]; });
      out.students = [];
      return Promise.resolve(out);
    },

    teacherOverview: function () {
      if (mode === 'server') return rpc('masar_teacher_overview', {}, authToken('teacher'));
      var me = requireRole('teacher', 'teacher');
      var s = getSession('teacher');
      var d = db();
      var circles = d.circles
        .filter(function (c) { return c.teacher_national_id === me.national_id; })
        .map(function (c) {
          var x = d.complexes.filter(function (v) { return v.id === c.complex_id; })[0];
          var sp = d.profiles.filter(function (p) { return p.user_id === c.supervisor_id && p.role === 'supervisor'; })[0];
          return {
            id: c.id, name: c.name, complex_id: c.complex_id,
            complex_name: x ? x.name : '', supervisor_name: sp ? sp.name : '',
            teacher_national_id: c.teacher_national_id,
            students: d.students.filter(function (st) { return st.circle_id === c.id; }).map(studentOut)
          };
        });
      var unassigned = d.students
        .filter(function (st) { return st.teacher_id === s.user_id && !st.circle_id; })
        .map(studentOut);
      return Promise.resolve({
        profile: { role: me.role, national_id: me.national_id, name: me.name },
        circles: circles, unassigned_students: unassigned
      });
    },

    addStudentToCircle: function (circleId, name, nationalId, secret) {
      name = String(name || '').trim();
      var nid = String(nationalId || '').trim();
      secret = String(secret || '').trim();
      if (!name) fail('name_required');
      if (!nid) fail('national_id_required');
      if (!/^[0-9]{6}$/.test(secret)) fail('secret_must_be_6_digits');
      if (mode === 'server') {
        return rpc('masar_add_student_to_circle', {
          p_circle_id: circleId, p_name: name, p_national_id: nid, p_secret: secret
        }, authToken('teacher'));
      }
      var me = requireRole('teacher', 'teacher');
      var s = getSession('teacher');
      var d = db();
      var c = d.circles.filter(function (v) {
        return v.id === circleId && v.teacher_national_id === me.national_id;
      })[0];
      if (!c) fail('circle_not_found');
      if (d.profiles.some(function (p) { return p.national_id === nid; })) fail('national_id_taken');
      var st = d.students.filter(function (v) { return v.national_id === nid; })[0];
      if (st) {
        if (st.secret !== hash(secret)) fail('national_id_taken');
        st.teacher_id = s.user_id;
        st.teacher_national_id = me.national_id;
        st.circle_id = circleId;
        st.name = name;
        st.failed = 0; st.lockedUntil = null;
      } else {
        st = {
          id: uid(), teacher_id: s.user_id, teacher_national_id: me.national_id,
          circle_id: circleId, name: name, national_id: nid,
          secret: hash(secret), schedules: [], failed: 0, lockedUntil: null
        };
        d.students.push(st);
      }
      saveDb(d);
      return Promise.resolve(studentOut(st));
    },

    moveStudent: function (studentId, circleId) {
      if (mode === 'server') {
        return rpc('masar_move_student', {
          p_student_id: studentId, p_circle_id: circleId || null
        }, authToken('teacher'));
      }
      var me = requireRole('teacher', 'teacher');
      var s = getSession('teacher');
      var d = db();
      if (circleId) {
        var c = d.circles.filter(function (v) {
          return v.id === circleId && v.teacher_national_id === me.national_id;
        })[0];
        if (!c) fail('circle_not_found');
      }
      var st = d.students.filter(function (v) {
        return v.id === studentId && v.teacher_id === s.user_id;
      })[0];
      if (!st) fail('student_not_found');
      st.circle_id = circleId || null;
      st.teacher_national_id = me.national_id;
      saveDb(d);
      return Promise.resolve(studentOut(st));
    },

    setSchedules: function (studentId, schedules) {
      if (mode === 'server') {
        return rpc('masar_set_student_schedules', {
          p_student_id: studentId, p_schedules: schedules
        }, authToken('teacher'));
      }
      requireRole('teacher', 'teacher');
      var s = getSession('teacher');
      var d = db();
      var st = d.students.filter(function (v) {
        return v.id === studentId && v.teacher_id === s.user_id;
      })[0];
      if (!st) fail('student_not_found');
      st.schedules = schedules || [];
      saveDb(d);
      return Promise.resolve(studentOut(st));
    },

    changeStudentSecret: function (studentId, secret) {
      secret = String(secret || '').trim();
      if (!/^[0-9]{6}$/.test(secret)) fail('secret_must_be_6_digits');
      if (mode === 'server') {
        return rpc('masar_change_student_secret', {
          p_student_id: studentId, p_secret: secret
        }, authToken('teacher'));
      }
      requireRole('teacher', 'teacher');
      var s = getSession('teacher');
      var d = db();
      var st = d.students.filter(function (v) {
        return v.id === studentId && v.teacher_id === s.user_id;
      })[0];
      if (!st) fail('student_not_found');
      st.secret = hash(secret); st.failed = 0; st.lockedUntil = null;
      saveDb(d);
      return Promise.resolve(studentOut(st));
    },

    deleteStudent: function (studentId) {
      if (mode === 'server') {
        return api('/rest/v1/masar_students?id=eq.' + encodeURIComponent(studentId), {
          method: 'DELETE', prefer: 'return=minimal'
        }, authToken('teacher'));
      }
      requireRole('teacher', 'teacher');
      var s = getSession('teacher');
      var d = db();
      var before = d.students.length;
      d.students = d.students.filter(function (v) {
        return !(v.id === studentId && v.teacher_id === s.user_id);
      });
      if (d.students.length === before) fail('student_not_found');
      saveDb(d);
      return Promise.resolve();
    },

    /* ----- الطالب ----- */
    studentLogin: function (nationalId, secret) {
      var nid = String(nationalId || '').trim();
      secret = String(secret || '').trim();
      if (!nid || !secret) fail('invalid_credentials');
      if (mode === 'server') {
        /* الخادم بيرجع {"error":"invalid_credentials"|"locked"} بدل خطأ
           HTTP، عشان عدّاد المحاولات والقفل يتحفظوا (الـraise كان
           بيتراجع بالتحديث). لازم نفحص error ونرفض الدخول هنا. */
        return rpc('masar_student_login', { p_national_id: nid, p_secret: secret })
          .then(function (r) {
            if (r && r.error) fail(r.error);
            return r;
          });
      }
      var d = db();
      var st = d.students.filter(function (v) { return v.national_id === nid; })[0];
      if (!st) fail('invalid_credentials');
      if (st.lockedUntil && st.lockedUntil > Date.now()) fail('locked');
      if (st.secret !== hash(secret)) {
        st.failed = (st.failed || 0) + 1;
        if (st.failed >= 5) st.lockedUntil = Date.now() + 15 * 60 * 1000;
        saveDb(d);
        fail('invalid_credentials');
      }
      st.failed = 0; st.lockedUntil = null; saveDb(d);
      var c = d.circles.filter(function (v) { return v.id === st.circle_id; })[0];
      var tp = d.profiles.filter(function (p) {
        return p.national_id === st.teacher_national_id && p.role === 'teacher';
      })[0];
      var out = studentOut(st);
      out.circle_name = c ? c.name : '';
      out.teacher_name = tp ? tp.name : '';
      return Promise.resolve(out);
    },

    /* الطالب يغيّر رمزه السري بنفسه (القديم + جديد ٦ أرقام).
       قبل تفعيل الخادم: رسالة واضحة من غير كسر أي شيء. */
    studentChangeSecret: function (nationalId, oldSecret, newSecret) {
      var nid = String(nationalId || '').trim();
      oldSecret = String(oldSecret || '').trim();
      newSecret = String(newSecret || '').trim();
      if (!nid) fail('invalid_credentials');
      if (!/^[0-9]{6}$/.test(newSecret)) fail('secret_must_be_6_digits');
      if (mode === 'server') {
        return rpc('masar_student_change_secret', {
          p_national_id: nid, p_old_secret: oldSecret, p_new_secret: newSecret
        }).then(function (r) {
          if (r && r.error) fail(r.error);
          return r;
        }).catch(function (e) {
          if (e && e.missing) fail('secret_change_unavailable');
          throw e;
        });
      }
      var d = db();
      var st = d.students.filter(function (v) { return v.national_id === nid; })[0];
      if (!st) fail('invalid_credentials');
      if (st.lockedUntil && st.lockedUntil > Date.now()) fail('locked');
      if (st.secret !== hash(oldSecret)) {
        st.failed = (st.failed || 0) + 1;
        if (st.failed >= 5) st.lockedUntil = Date.now() + 15 * 60 * 1000;
        saveDb(d);
        fail('invalid_credentials');
      }
      st.secret = hash(newSecret); st.failed = 0; st.lockedUntil = null;
      saveDb(d);
      return Promise.resolve(studentOut(st));
    },

    /* تقدم الطالب من جداوله: يدعم جدول التجربة (lessons) وجدول
       التطبيق الحالي (marks.checks / marks.evals). */
    progressOf: function (schedules) {
      var done = 0, total = 0, lastEval = '';
      (Array.isArray(schedules) ? schedules : []).forEach(function (sc) {
        if (!sc || typeof sc !== 'object') return;
        if (Array.isArray(sc.lessons)) {
          sc.lessons.forEach(function (l) {
            total++;
            if (l && l.check) done++;
            if (l && l.eval) lastEval = l.eval;
          });
          return;
        }
        var marks = sc.marks || {};
        var checks = marks.checks || {};
        Object.keys(checks).forEach(function (k) {
          var row = checks[k];
          if (row && typeof row === 'object') {
            Object.keys(row).forEach(function (kind) {
              total++;
              if (row[kind]) done++;
            });
          }
        });
        var evals = marks.evals || {};
        Object.keys(evals).sort().forEach(function (k) {
          if (evals[k]) lastEval = evals[k];
        });
      });
      return {
        done: done, total: total,
        pct: total ? Math.round(done * 100 / total) : 0,
        lastEval: lastEval
      };
    }
  };

  /* كل الدوال غير المتزامنة ترجع Promise دائمًا: أخطاء التحقق
     المتزامنة تتحول لرفض يتلقط بـ catch ويظهر رسالة داخل الصفحة. */
  ['signUp', 'signIn', 'migrateIdAccount', 'idLoginPing', 'claimProfile',
   'registerWithId', 'loginWithId', 'myProfile', 'roleHint', 'supervisorOverview',
   'createComplex', 'renameComplex', 'deleteComplex', 'createCircle',
   'updateCircle', 'deleteCircle', 'supervisorAddStudent',
   'supervisorArchiveStudent', 'supervisorStudentPing',
   'teacherCreateCircle', 'teacherOverview', 'addStudentToCircle',
   'moveStudent', 'setSchedules', 'changeStudentSecret', 'deleteStudent',
   'studentLogin', 'studentChangeSecret'].forEach(function (name) {
    var orig = IL[name];
    IL[name] = function () {
      try { return Promise.resolve(orig.apply(IL, arguments)); }
      catch (e) { return Promise.reject(e); }
    };
  });

  window.MasarIdLink = IL;
})();
