/* مسار (تطبيق واحد) — «حسابي»: رقم الهوية أساسي، وجوجل/الهاتف ربط إضافي.
 *
 * المبدأ:
 *   - رقم الهوية هو معرّف الحساب والدور والربط بين المشرف والمعلم والطالب.
 *     لا ملف دور بلا رقم هوية، ومزايا الحلقات لا تعمل قبل ربطه.
 *   - صاحب حساب رقم الهوية يربط جوجل من «حسابي» وهو مسجّل برقم هويته
 *     (linkIdentity) ويربط هاتفه بـOTP، فيبقى حسابًا واحدًا.
 *   - من دخل بجوجل أولًا حسابه مؤقت: يُطلب منه إضافة رقم هويته وإثباته
 *     (كود تفعيل المعلم إن وُجد / رمز الطالب السري / كلمة سر حساب رقم
 *     الهوية إن كان الرقم مربوطًا أصلًا) قبل أي ميزة دور.
 *   - لا أزرار Apple ولا أزرار ميتة: زر جوجل يظهر فقط عند
 *     MASAR_ACCOUNT_CONFIG.googleLinking === true (بعد تفعيل المزوّد في
 *     Supabase)، وقسم الهاتف فقط عند phoneLinking === true (بعد تفعيل
 *     Phone provider ومزوّد SMS). خطوات الإعداد في
 *     SUPABASE-GOOGLE-PHONE-SETUP.md.
 *
 * الاعتماديات: لا مكتبات. يستخدم نفس إعدادات الحساب الحالية
 * (window.MASAR_ACCOUNT_CONFIG: supabaseUrl + supabaseAnonKey) ونفس أسلوب
 * REST في idlink-core.js. إن وُجد عميل supabase-js جاهز
 * (window.MASAR_SUPABASE_CLIENT أو opts.supabaseClient) تُستخدم دواله
 * signInWithOAuth / linkIdentity / unlinkIdentity بدل الروابط الخام.
 *
 * الخادم: masar-server-google-account.sql (يُشغَّل أخيرًا بعد
 * supervisor-student وrole-hint). قبل تشغيله تخفي الواجهة الربط برسالة
 * واضحة ولا ينكسر الدخول برقم الهوية.
 */
(function (global) {
  'use strict';

  var SESSION_KEY = 'masar_oneapp_session_v1';
  var VERIFIER_KEY = 'masar_oneapp_pkce_verifier';

  var ROLE_AR = { teacher: 'معلم', student: 'طالب' };

  var ERR = {
    not_signed_in: 'سجّل الدخول أولًا.',
    invalid_role: 'اختر نوع الحساب: معلم أو طالب.',
    invalid_national_id: 'رقم الهوية لازم يكون من ٤ إلى ٢٤ رقمًا أو حرفًا إنجليزيًا أو شرطة، من غير مسافات أو رموز.',
    name_required: 'اكتب الاسم.',
    profile_already_claimed: 'الحساب ده مربوط برقم هوية ودور بالفعل، وما ينفعش يتغيّر من هنا.',
    national_id_taken: 'رقم الهوية ده مستخدم بالفعل في المنظومة. لو ده رقمك وعندك حساب برقم الهوية، اكتب كلمة سر حساب رقم الهوية في خانته تحت عشان نتأكد إنه بتاعك، أو ادخل برقم هويتك وكلمة السر واربط جوجل من «حسابي» هناك.',
    activation_required: 'الربط متوقف على كود تفعيل قديم، وكود التفعيل مش مطلوب دلوقتي. جرّب تاني بعد تحديث الخادم.',
    activation_invalid: 'كود التفعيل غير صحيح.',
    activation_locked: 'محاولات كود تفعيل غلط كتير، فالربط موقوف مؤقتًا. جرّب بعد شوية.',
    invalid_student_secret: 'الرمز السري غير صحيح. تأكد منه من معلمك وجرّب تاني.',
    student_locked: 'محاولات رمز سري غلط كتير، فالدخول موقوف مؤقتًا. جرّب بعد شوية أو اسأل معلمك.',
    student_not_registered: 'رقم الهوية ده مش مضاف كطالب عند معلم لسه. اطلب من معلمك يضيفك برقم هويتك الأول، وبعدين اربط حسابك هنا برمزك السري.',
    student_already_linked: 'حساب الطالب ده مربوط بحساب دخول تاني أصلًا. ادخل بنفس الحساب اللي ربطته قبل كده، أو اطلب فك الربط منه الأول.',
    role_mismatch: 'رقم الهوية ده مربوط بدور تاني في المنظومة. اختر الدور الصحيح لرقمك أو تأكد من الرقم.',
    sign_in_with_id_then_link_google: 'رقم الهوية ده بتاعك فعلًا وعنده حساب برقم الهوية. عشان دخولك برقم الهوية ما يتكسرش: اخرج من هنا، وادخل برقم هويتك وكلمة السر، وبعدين اربط جوجل من «حسابي» هناك — هيبقى حساب واحد يدخل بالاتنين.',
    id_password_mismatch: 'كلمة سر حساب رقم الهوية غير صحيحة. تأكد منها وجرّب تاني.',
    id_password_locked: 'محاولات غلط كتير، فالتأكد موقوف مؤقتًا. جرّب بعد شوية.',
    needs_national_id: 'اربط رقم هويتك من «حسابي» الأول عشان تستعمل مزايا الدور والحلقات.',
    google_unavailable: 'الدخول بجوجل لسه ما اتفعّلش على الخادم. ادخل برقم هويتك وكلمة السر دلوقتي.',
    google_link_unavailable: 'ربط جوجل لسه ما اتفعّلش على الخادم (يلزم تفعيل ربط الهويات). دخولك برقم هويتك شغال زي ما هو.',
    phone_unavailable: 'ربط الهاتف لسه ما اتفعّلش على الخادم. دخولك برقم هويتك شغال زي ما هو.',
    invalid_phone: 'اكتب رقم الهاتف بصيغة دولية كاملة تبدأ بـ + وكود الدولة، مثال: +2010xxxxxxxx.',
    invalid_otp: 'كود التأكيد غير صحيح أو انتهت صلاحيته. اطلب كود جديد وجرّب تاني.',
    phone_already_linked: 'رقم الهاتف ده مربوط بحساب تاني أصلًا.',
    oauth_failed: 'ما كملش الدخول بجوجل. جرّب تاني أو ادخل برقم هويتك وكلمة السر.',
    network: 'تعذر الاتصال بالخادم. تأكد من النت وجرّب تاني.',
    server: 'حصل خطأ في الخادم. جرّب تاني.'
  };

  function fail(code, extra) {
    var e = new Error(ERR[code] || ERR.server);
    e.code = code;
    if (extra) for (var k in extra) e[k] = extra[k];
    throw e;
  }
  function errAr(e) {
    if (e && e.code && ERR[e.code]) {
      var msg = ERR[e.code];
      if (e.code === 'role_mismatch' && e.role === 'supervisor') {
        msg = 'الحساب ده حساب مشرف قديم، وقسم المشرف غير متاح حاليًا في التطبيق.';
      } else if (e.code === 'role_mismatch' && e.role && ROLE_AR[e.role]) {
        msg = 'رقم الهوية ده مربوط كـ' + ROLE_AR[e.role] +
          ' في المنظومة. اختر الدور الصحيح أو تأكد من الرقم.';
      }
      return msg;
    }
    return (e && e.message) || ERR.server;
  }

  /* ---------- تطبيع المدخلات ---------- */
  function toLatinDigits(v) {
    return String(v == null ? '' : v)
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); });
  }
  function normalizeNid(v) {
    var nid = toLatinDigits(v).trim().toLowerCase().replace(/\s+/g, '');
    if (!/^[0-9a-z-]{4,24}$/.test(nid)) fail('invalid_national_id');
    return nid;
  }
  function normalizePhone(v) {
    var p = toLatinDigits(v).trim().replace(/[\s()-]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(p)) fail('invalid_phone');
    return p;
  }
  function roleAr(role) { return ROLE_AR[role] || ''; }

  /* ---------- تحليل عودة OAuth ---------- */
  function parseParams(str) {
    var out = {};
    String(str || '').replace(/^[#?]/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf('=');
      var k = i < 0 ? pair : pair.slice(0, i);
      var val = i < 0 ? '' : pair.slice(i + 1);
      try { out[decodeURIComponent(k)] = decodeURIComponent(val.replace(/\+/g, ' ')); }
      catch (e) { out[k] = val; }
    });
    return out;
  }
  function jwtSub(token) {
    try {
      var part = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      var json = typeof atob === 'function'
        ? atob(part)
        : Buffer.from(part, 'base64').toString('utf8');
      return JSON.parse(json).sub || null;
    } catch (e) { return null; }
  }

  /* ---------- المصنع (قابل للحقن في الاختبارات) ---------- */
  function createClient(opts) {
    opts = opts || {};
    var cfg = opts.config ||
      (global && global.MASAR_ACCOUNT_CONFIG) || {};
    var base = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
    var anonKey = cfg.supabaseAnonKey || '';
    var googleEnabled = cfg.googleLinking === true;
    var phoneEnabled = cfg.phoneLinking === true;
    var fetchFn = opts.fetch ||
      (typeof fetch === 'function' ? fetch : null);
    var storage = opts.storage || safeStorage();
    var navigate = opts.navigate || function (url) {
      if (global && global.location) global.location.href = url;
    };
    var sb = opts.supabaseClient ||
      (global && global.MASAR_SUPABASE_CLIENT) || null;
    var redirectTo = opts.redirectTo || cfg.authRedirectTo ||
      (global && global.location
        ? global.location.origin + global.location.pathname
        : '');

    function safeStorage() {
      try {
        var s = global.localStorage;
        s.setItem('__masar_probe__', '1'); s.removeItem('__masar_probe__');
        return s;
      } catch (e) {
        var mem = {};
        return {
          getItem: function (k) { return k in mem ? mem[k] : null; },
          setItem: function (k, v) { mem[k] = String(v); },
          removeItem: function (k) { delete mem[k]; }
        };
      }
    }

    /* الجلسة: رموز فقط، لا إيميل ولا رقم هاتف يتحفظ هنا أبدًا. */
    function saveSession(j) {
      if (!j || !j.access_token) return null;
      var s = {
        access_token: j.access_token,
        refresh_token: j.refresh_token || null,
        expires_at: j.expires_at ||
          (j.expires_in ? Math.floor(Date.now() / 1000) + j.expires_in : null),
        user_id: (j.user && j.user.id) || jwtSub(j.access_token)
      };
      storage.setItem(SESSION_KEY, JSON.stringify(s));
      return s;
    }
    function getSession() {
      try { return JSON.parse(storage.getItem(SESSION_KEY) || 'null'); }
      catch (e) { return null; }
    }
    function clearSession() { storage.removeItem(SESSION_KEY); }

    function api(path, o, token) {
      o = o || {};
      if (!fetchFn) fail('network');
      return fetchFn(base + path, {
        method: o.method || 'GET',
        headers: {
          apikey: anonKey,
          Authorization: 'Bearer ' + (token || anonKey),
          'Content-Type': 'application/json'
        },
        body: o.body != null ? JSON.stringify(o.body) : undefined
      }).then(function (r) {
        return r.text().then(function (t) {
          var data = null;
          try { data = t ? JSON.parse(t) : null; } catch (e) {}
          if (!r.ok) {
            var msg = (data && (data.message || data.msg ||
              data.error_description || data.error)) || '';
            var code = (data && data.code) || '';
            var missing = r.status === 404 || code === 'PGRST202' ||
              code === 'PGRST205' || /could not find/i.test(msg);
            var known = Object.keys(ERR).filter(function (k) {
              return msg.indexOf(k) >= 0;
            })[0];
            if (known) fail(known, { status: r.status, missing: missing });
            if (/manual linking|linking.*disabled|identity.*disabled/i.test(msg)) {
              fail('google_link_unavailable', { status: r.status });
            }
            if (/phone.*disabled|provider.*disabled|sms/i.test(msg) &&
                path.indexOf('/auth/') >= 0) {
              fail('phone_unavailable', { status: r.status });
            }
            if (/already.*(registered|exists|linked)|duplicate/i.test(msg) &&
                /phone/i.test(msg)) {
              fail('phone_already_linked', { status: r.status });
            }
            if (/otp|token.*(expired|invalid)|invalid.*token/i.test(msg)) {
              fail('invalid_otp', { status: r.status });
            }
            fail('server', { status: r.status, missing: missing });
          }
          return data;
        });
      }).catch(function (e) {
        if (e && e.code) throw e;
        fail('network');
      });
    }
    function rpc(name, body, token) {
      return api('/rest/v1/rpc/' + name,
        { method: 'POST', body: body || {} }, token);
    }

    function freshToken() {
      var s = getSession();
      if (!s || !s.access_token) fail('not_signed_in');
      var soon = Math.floor(Date.now() / 1000) + 60;
      if (!s.expires_at || s.expires_at > soon || !s.refresh_token) {
        return Promise.resolve(s.access_token);
      }
      return api('/auth/v1/token?grant_type=refresh_token',
        { method: 'POST', body: { refresh_token: s.refresh_token } })
        .then(function (j) { return saveSession(j).access_token; })
        .catch(function () { clearSession(); fail('not_signed_in'); });
    }

    /* ---------- جوجل: دخول وربط ---------- */
    function googleAuthorizeUrl() {
      return base + '/auth/v1/authorize?provider=google' +
        '&redirect_to=' + encodeURIComponent(redirectTo);
    }
    /* دخول بجوجل (حساب مؤقت حتى يربط رقم هويته من «حسابي»). */
    function signInWithGoogle() {
      if (!googleEnabled && !sb) fail('google_unavailable');
      if (sb && sb.auth && sb.auth.signInWithOAuth) {
        return sb.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: redirectTo }
        }).then(function (r) {
          if (r && r.error) fail('google_unavailable');
          return r;
        });
      }
      navigate(googleAuthorizeUrl());
      return Promise.resolve({ redirecting: true });
    }
    /* ربط جوجل بالحساب الحالي (المسجّل برقم هويته) — الطريق الصحيح
       لصاحب حساب رقم هوية: حساب واحد، دخولان. يلزم تفعيل
       Allow manual linking في Supabase. */
    function linkGoogle() {
      return freshToken().then(function (token) {
        if (sb && sb.auth && sb.auth.linkIdentity) {
          return sb.auth.linkIdentity({
            provider: 'google',
            options: { redirectTo: redirectTo }
          }).then(function (r) {
            if (r && r.error) fail('google_link_unavailable');
            return r;
          });
        }
        return api('/auth/v1/user/identities/authorize?provider=google' +
          '&redirect_to=' + encodeURIComponent(redirectTo), {}, token)
          .then(function (j) {
            if (!j || !j.url) fail('google_link_unavailable');
            navigate(j.url);
            return { redirecting: true };
          });
      });
    }
    /* فك ربط جوجل — لا يُعرض إلا لو فيه طريق دخول تاني
       (رقم هوية أو هاتف) حتى لا يقفل صاحب الحساب على نفسه. */
    function unlinkGoogle() {
      return freshToken().then(function (token) {
        if (sb && sb.auth && sb.auth.getUserIdentities &&
            sb.auth.unlinkIdentity) {
          return sb.auth.getUserIdentities().then(function (r) {
            var list = (r && r.data && r.data.identities) || [];
            var g = list.filter(function (i) {
              return i.provider === 'google';
            })[0];
            if (!g) return { unlinked: false };
            return sb.auth.unlinkIdentity(g).then(function (r2) {
              if (r2 && r2.error) fail('server');
              return { unlinked: true };
            });
          });
        }
        return api('/auth/v1/user/identities', {}, token)
          .then(function (list) {
            var g = (list || []).filter(function (i) {
              return i.provider === 'google';
            })[0];
            if (!g) return { unlinked: false };
            return api('/auth/v1/user/identities/' +
              encodeURIComponent(g.id), { method: 'DELETE' }, token)
              .then(function () { return { unlinked: true }; });
          });
      });
    }

    /* عودة OAuth: رموز في # أو كود PKCE في ?. ترجع الحساب بعد
       الحفظ، أو null لو الصفحة ليست عودة OAuth. */
    function handleOAuthReturn(loc) {
      loc = loc || (global && global.location) || {};
      var hash = parseParams(loc.hash || '');
      var query = parseParams(loc.search || '');
      var errDesc = hash.error_description || query.error_description ||
        hash.error || query.error;
      if (errDesc) {
        cleanUrl(loc);
        fail('oauth_failed');
      }
      if (hash.access_token) {
        saveSession({
          access_token: hash.access_token,
          refresh_token: hash.refresh_token,
          expires_in: hash.expires_in ? Number(hash.expires_in) : null
        });
        cleanUrl(loc);
        return getMyAccount();
      }
      if (query.code) {
        var verifier = null;
        try { verifier = storage.getItem(VERIFIER_KEY); } catch (e) {}
        cleanUrl(loc);
        if (!verifier) fail('oauth_failed');
        return api('/auth/v1/token?grant_type=pkce', {
          method: 'POST',
          body: { auth_code: query.code, code_verifier: verifier }
        }).then(function (j) {
          storage.removeItem(VERIFIER_KEY);
          saveSession(j);
          return getMyAccount();
        });
      }
      return Promise.resolve(null);
    }
    function cleanUrl(loc) {
      try {
        if (global && global.history && global.history.replaceState &&
            loc && loc.pathname) {
          global.history.replaceState(null, '', loc.pathname);
        }
      } catch (e) {}
    }

    /* ---------- الهاتف: ربط بـOTP ودخول به ---------- */
    /* ربط رقم هاتف بالحساب الحالي: يُرسل كود SMS، ثم verifyPhoneLink.
       يلزم Phone provider + مزوّد SMS مدفوع في Supabase. */
    function linkPhone(phone) {
      if (!phoneEnabled) fail('phone_unavailable');
      var p = normalizePhone(phone);
      return freshToken().then(function (token) {
        return api('/auth/v1/user',
          { method: 'PUT', body: { phone: p } }, token)
          .then(function () { return { sent: true, phone: p }; });
      });
    }
    function verifyPhoneLink(phone, otp) {
      var p = normalizePhone(phone);
      return freshToken().then(function (token) {
        return api('/auth/v1/verify', {
          method: 'POST',
          body: { type: 'phone_change', phone: p, token: String(otp || '').trim() }
        }, token).then(function (j) {
          if (j && j.access_token) saveSession(j);
          return getMyAccount();
        });
      });
    }
    /* دخول بالهاتف: create_user=false قصدًا — الهاتف وسيلة ربط
       لحساب رقم هوية موجود، لا باب حسابات بلا رقم هوية. */
    function signInWithPhone(phone) {
      if (!phoneEnabled) fail('phone_unavailable');
      var p = normalizePhone(phone);
      return api('/auth/v1/otp', {
        method: 'POST',
        body: { phone: p, create_user: false }
      }).then(function () { return { sent: true, phone: p }; });
    }
    function verifyPhoneLogin(phone, otp) {
      var p = normalizePhone(phone);
      return api('/auth/v1/verify', {
        method: 'POST',
        body: { type: 'sms', phone: p, token: String(otp || '').trim() }
      }).then(function (j) {
        saveSession(j);
        return getMyAccount();
      });
    }

    /* ---------- «حسابي» والربط برقم الهوية ---------- */
    function ping() {
      return rpc('masar_google_account_ping', {})
        .then(function () { return true; })
        .catch(function () { return false; });
    }
    function getMyAccount() {
      return freshToken().then(function (token) {
        return rpc('masar_my_account', {}, token);
      });
    }
    /* ربط رقم الهوية والدور بالحساب الحالي بعد إثباته.
       opts: {role, nationalId, name, activationCode (معلم),
              studentSecret (طالب), idPassword (رقم مربوط أصلًا)} */
    function linkNationalId(o) {
      o = o || {};
      var nid = normalizeNid(o.nationalId);
      if (!ROLE_AR[o.role]) fail('invalid_role');
      if (o.role !== 'student' && !String(o.name || '').trim()) {
        fail('name_required');
      }
      return freshToken().then(function (token) {
        return rpc('masar_link_national_id', {
          p_role: o.role,
          p_national_id: nid,
          p_name: String(o.name || '').trim(),
          p_activation_code: o.activationCode || null,
          p_student_secret: o.studentSecret || null,
          p_id_password: o.idPassword || null
        }, token);
      }).then(function (r) {
        if (r && r.error) {
          fail(r.error, { role: r.role, locked_until: r.locked_until });
        }
        return r;
      });
    }
    function unlinkStudentAccount() {
      return freshToken().then(function (token) {
        return rpc('masar_unlink_student_account', {}, token);
      });
    }
    function signOut() {
      var s = getSession();
      clearSession();
      if (!s || !s.access_token) return Promise.resolve();
      return api('/auth/v1/logout', { method: 'POST' }, s.access_token)
        .catch(function () {});
    }

    /* بوابة مزايا الدور: لا حلقات ولا طلاب قبل ربط رقم الهوية. */
    function assertRoleReady(account, wantRole) {
      if (!account || account.needs_national_id || !account.role) {
        fail('needs_national_id');
      }
      if (wantRole && account.role !== wantRole) {
        fail('role_mismatch', { role: account.role });
      }
      return account;
    }

    /* ---------- واجهة «حسابي» ---------- */
    function h(tag, text, attrs) {
      var el = document.createElement(tag);
      if (text != null) el.textContent = text;
      if (attrs) for (var k in attrs) el.setAttribute(k, attrs[k]);
      return el;
    }
    function field(labelText, inputAttrs) {
      var wrap = h('label', null, { 'class': 'masar-acct-field' });
      wrap.appendChild(h('span', labelText));
      var input = h('input', null, inputAttrs || {});
      wrap.appendChild(input);
      wrap.input = input;
      return wrap;
    }

    /* renderMyAccount(container, {onIdLogin, onAccount}) —
       onIdLogin: يفتح شاشة الدخول برقم الهوية الحالية في التطبيق.
       onAccount(account): يُستدعى بعد كل تغيير حالة. */
    function renderMyAccount(container, ropts) {
      ropts = ropts || {};
      var msg = h('p', '', { 'class': 'masar-acct-msg', role: 'status' });
      function say(text, ok) {
        msg.textContent = text || '';
        msg.style.color = ok ? '' : '#b3261e';
      }
      function done(account) {
        if (ropts.onAccount) ropts.onAccount(account);
        render(account);
      }
      function guard(p) {
        return p.then(done, function (e) { say(errAr(e)); });
      }

      function render(account) {
        container.textContent = '';
        container.appendChild(h('h2', 'حسابي'));
        container.appendChild(msg);
        say('');

        if (!account) { /* غير مسجّل */
          container.appendChild(h('p',
            'رقم الهوية هو حسابك الأساسي في مسار. ادخل به، ' +
            'وبعدين اربط جوجل أو هاتفك من هنا لو حابب.'));
          if (ropts.onIdLogin) {
            var bId = h('button', 'الدخول برقم الهوية', { type: 'button' });
            bId.onclick = function () { ropts.onIdLogin(); };
            container.appendChild(bId);
          }
          if (googleEnabled) {
            var bG = h('button', 'الدخول بجوجل', { type: 'button' });
            bG.onclick = function () {
              try { signInWithGoogle(); }
              catch (e) { say(errAr(e)); }
            };
            container.appendChild(bG);
            container.appendChild(h('p',
              'لو دخلت بجوجل الأول هنطلب منك تضيف رقم هويتك ' +
              'وتربطه قبل استعمال مزايا الحلقات.'));
          }
          if (phoneEnabled) renderPhoneLogin();
          return;
        }

        var methods = account.login_methods || {};
        var lines = [];
        if (account.role) {
          lines.push('الاسم: ' + (account.name || ''));
          lines.push('الدور: ' + roleAr(account.role));
          lines.push('رقم الهوية: ' + account.national_id);
        } else {
          lines.push('حسابك لسه مش مربوط برقم هوية، فمزايا ' +
            'الحلقات والدور واقفة لحد ما تربطه تحت.');
        }
        var ways = [];
        if (methods.national_id) ways.push('رقم الهوية وكلمة السر');
        if (methods.google) ways.push('جوجل');
        if (methods.phone) ways.push('الهاتف');
        lines.push('طرق الدخول المرتبطة: ' +
          (ways.length ? ways.join('، ') : '—'));
        if (account.email) lines.push('حساب جوجل: ' + account.email);
        if (account.phone_masked) {
          lines.push('الهاتف المرتبط: ' + account.phone_masked);
        }
        lines.forEach(function (t) { container.appendChild(h('p', t)); });

        if (account.needs_national_id) renderLinkForm();
        else {
          if (googleEnabled && !methods.google) {
            var bLink = h('button', 'ربط حساب جوجل', { type: 'button' });
            bLink.onclick = function () {
              linkGoogle().catch(function (e) { say(errAr(e)); });
            };
            container.appendChild(bLink);
          }
          if (methods.google &&
              (methods.national_id || methods.phone)) {
            var bUn = h('button', 'فك ربط جوجل', { type: 'button' });
            bUn.onclick = function () {
              guard(unlinkGoogle().then(getMyAccount));
            };
            container.appendChild(bUn);
          }
          if (account.role === 'student') {
            var bUnS = h('button', 'فك ربط هذا الحساب عن الطالب',
              { type: 'button' });
            bUnS.onclick = function () {
              guard(unlinkStudentAccount().then(getMyAccount));
            };
            container.appendChild(bUnS);
          }
          if (phoneEnabled && !methods.phone) renderPhoneLink();
        }

        var bOut = h('button', 'تسجيل الخروج', { type: 'button' });
        bOut.onclick = function () {
          signOut().then(function () { done(null); });
        };
        container.appendChild(bOut);
      }

      function renderLinkForm() {
        container.appendChild(h('h3', 'إضافة رقم الهوية وربطه'));
        var roleWrap = h('label', null, { 'class': 'masar-acct-field' });
        roleWrap.appendChild(h('span', 'نوع الحساب'));
        var roleSel = h('select');
        [['teacher', 'معلم'],
         ['student', 'طالب']].forEach(function (pair) {
          var op = h('option', pair[1], { value: pair[0] });
          roleSel.appendChild(op);
        });
        roleWrap.appendChild(roleSel);
        container.appendChild(roleWrap);

        var fNid = field('رقم الهوية',
          { inputmode: 'numeric', autocomplete: 'username' });
        var fName = field('الاسم', { autocomplete: 'name' });
        var fSecret = field('الرمز السري (٦ أرقام من معلمك)',
          { inputmode: 'numeric', autocomplete: 'off' });
        var fIdPass = field(
          'كلمة سر حساب رقم الهوية (لو عندك حساب برقم الهوية أصلًا)',
          { type: 'password', autocomplete: 'current-password' });
        [fNid, fName, fSecret, fIdPass].forEach(function (f) {
          container.appendChild(f);
        });
        function syncFields() {
          fName.style.display = roleSel.value === 'student' ? 'none' : '';
          fSecret.style.display = roleSel.value === 'student' ? '' : 'none';
        }
        roleSel.onchange = syncFields;
        syncFields();

        var b = h('button', 'ربط رقم الهوية بحسابي', { type: 'button' });
        b.onclick = function () {
          var p;
          try {
            p = linkNationalId({
              role: roleSel.value,
              nationalId: fNid.input.value,
              name: fName.input.value,
              activationCode: null,
              studentSecret: fSecret.input.value.trim() || null,
              idPassword: fIdPass.input.value || null
            }).then(getMyAccount);
          } catch (e) { say(errAr(e)); return; }
          guard(p.then(function (account) {
            say('اتربط رقم هويتك بحسابك. أهلًا بك في مسار.', true);
            return account;
          }));
        };
        container.appendChild(b);
      }

      function renderPhoneLink() {
        container.appendChild(h('h3', 'ربط رقم الهاتف'));
        var fPhone = field('رقم الهاتف بصيغة دولية',
          { inputmode: 'tel', autocomplete: 'tel', placeholder: '+20…' });
        container.appendChild(fPhone);
        var fOtp = field('كود التأكيد اللي وصلك',
          { inputmode: 'numeric', autocomplete: 'one-time-code' });
        fOtp.style.display = 'none';
        container.appendChild(fOtp);
        var bSend = h('button', 'إرسال كود التأكيد', { type: 'button' });
        var bVerify = h('button', 'تأكيد وربط الهاتف', { type: 'button' });
        bVerify.style.display = 'none';
        bSend.onclick = function () {
          var p;
          try { p = linkPhone(fPhone.input.value); }
          catch (e) { say(errAr(e)); return; }
          p.then(function () {
            fOtp.style.display = '';
            bVerify.style.display = '';
            say('بعتنا كود تأكيد لهاتفك. اكتبه هنا.', true);
          }, function (e) { say(errAr(e)); });
        };
        bVerify.onclick = function () {
          var p;
          try {
            p = verifyPhoneLink(fPhone.input.value, fOtp.input.value);
          } catch (e) { say(errAr(e)); return; }
          guard(p);
        };
        container.appendChild(bSend);
        container.appendChild(bVerify);
      }

      function renderPhoneLogin() {
        container.appendChild(h('h3', 'الدخول بالهاتف المرتبط'));
        var fPhone = field('رقم الهاتف المرتبط بحسابك',
          { inputmode: 'tel', autocomplete: 'tel', placeholder: '+20…' });
        container.appendChild(fPhone);
        var fOtp = field('كود التأكيد اللي وصلك',
          { inputmode: 'numeric', autocomplete: 'one-time-code' });
        fOtp.style.display = 'none';
        container.appendChild(fOtp);
        var bSend = h('button', 'إرسال كود الدخول', { type: 'button' });
        var bVerify = h('button', 'دخول', { type: 'button' });
        bVerify.style.display = 'none';
        bSend.onclick = function () {
          var p;
          try { p = signInWithPhone(fPhone.input.value); }
          catch (e) { say(errAr(e)); return; }
          p.then(function () {
            fOtp.style.display = '';
            bVerify.style.display = '';
            say('بعتنا كود دخول لهاتفك. اكتبه هنا.', true);
          }, function (e) { say(errAr(e)); });
        };
        bVerify.onclick = function () {
          var p;
          try {
            p = verifyPhoneLogin(fPhone.input.value, fOtp.input.value);
          } catch (e) { say(errAr(e)); return; }
          guard(p);
        };
        container.appendChild(bSend);
        container.appendChild(bVerify);
      }

      /* بداية: عودة OAuth إن وُجدت، وإلا الجلسة الحالية. */
      var start;
      try { start = handleOAuthReturn(); }
      catch (e) { start = Promise.reject(e); }
      start.then(function (account) {
        if (account) { done(account); return; }
        if (!getSession()) { render(null); return; }
        getMyAccount().then(done, function () { render(null); });
      }, function (e) {
        render(null);
        say(errAr(e));
      });
    }

    return {
      ping: ping,
      getSession: getSession,
      saveSession: saveSession,
      clearSession: clearSession,
      signInWithGoogle: signInWithGoogle,
      signInWithOAuth: signInWithGoogle,
      linkGoogle: linkGoogle,
      unlinkGoogle: unlinkGoogle,
      handleOAuthReturn: handleOAuthReturn,
      linkPhone: linkPhone,
      verifyPhoneLink: verifyPhoneLink,
      signInWithPhone: signInWithPhone,
      verifyPhoneLogin: verifyPhoneLogin,
      getMyAccount: getMyAccount,
      linkNationalId: linkNationalId,
      unlinkStudentAccount: unlinkStudentAccount,
      signOut: signOut,
      assertRoleReady: assertRoleReady,
      renderMyAccount: renderMyAccount,
      googleAuthorizeUrl: googleAuthorizeUrl,
      googleEnabled: googleEnabled,
      phoneEnabled: phoneEnabled
    };
  }

  var api = {
    createClient: createClient,
    normalizeNid: normalizeNid,
    normalizePhone: normalizePhone,
    parseParams: parseParams,
    errAr: errAr,
    roleAr: roleAr,
    ERR: ERR
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.MasarGoogleAccount = api;
    /* نسخة جاهزة بإعدادات الموقع الحالية عند الدمج في الصفحة. */
    if (global.document) {
      api.defaultClient = createClient({});
    }
  }
})(typeof window !== 'undefined' ? window : null);
