/* مسار — نواة ربط المنظومة برقم الهوية.
   وضعان بنفس الواجهة والقواعد:
   - server: Supabase (بعد تشغيل masar-server-id-link.sql مرة واحدة).
   - trial : محاكاة محلية كاملة على هذا الجهاز بنفس قواعد العزل،
             حتى يمكن اختبار التدفق كله قبل تفعيل الخادم.
   الجلسة في sessionStorage لكل دور لوحده، وبيانات التجربة في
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
    email_taken: 'الإيميل ده مسجّل بالفعل. سجّل الدخول بدل إنشاء حساب.',
    weak_password: 'كلمة السر قصيرة. اكتب ٦ حروف أو أرقام على الأقل.',
    invalid_login: 'الإيميل أو كلمة السر غير صحيحة.',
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
    try { return JSON.parse(sessionStorage.getItem(skey(role))); } catch (e) { return null; }
  }
  function setSession(role, s) {
    try {
      if (s) sessionStorage.setItem(skey(role), JSON.stringify(s));
      else sessionStorage.removeItem(skey(role));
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
          var known = Object.keys(ERR).filter(function (k) { return msg.indexOf(k) >= 0; })[0];
          if (known) fail(known);
          if (/already registered|already exists/i.test(msg)) fail('email_taken');
          if (/password/i.test(msg) && /short|weak|least/i.test(msg)) fail('weak_password');
          if (/invalid login credentials/i.test(msg)) fail('invalid_login');
          fail('server');
        }
        return data;
      });
    }).catch(function (e) {
      if (e && e.code) throw e;
      fail('network');
    });
  }
  function rpc(name, body, token) {
    return api('/rest/v1/rpc/' + name, { method: 'POST', body: body || {} }, token);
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
    return { id: s.id, name: s.name, national_id: s.national_id, circle_id: s.circle_id || null, schedules: s.schedules || [] };
  }

  /* ---------- واجهة موحدة ---------- */
  var IL = {
    detect: detect,
    mode: function () { return mode; },
    errAr: errAr,
    getSession: getSession,
    signOut: function (role) { setSession(role, null); return Promise.resolve(); },
    resetTrial: function () {
      try { localStorage.removeItem(DBKEY); } catch (e) {}
      ['supervisor', 'teacher', 'student'].forEach(function (r) { setSession(r, null); });
    },

    signUp: function (role, email, password) {
      email = String(email || '').trim().toLowerCase();
      if (!email) fail('invalid_login');
      if (String(password || '').length < 6) fail('weak_password');
      if (mode === 'server') {
        return api('/auth/v1/signup', { method: 'POST', body: { email: email, password: password } })
          .then(function (data) {
            if (data && data.access_token) {
              setSession(role, { access_token: data.access_token, user_id: data.user && data.user.id, email: email });
              return data;
            }
            /* تأكيد الإيميل مفعّل: جرّب الدخول مباشرة */
            return IL.signIn(role, email, password);
          });
      }
      var d = db();
      if (d.accounts.some(function (a) { return a.email === email; })) fail('email_taken');
      var acc = { id: uid(), email: email, pass: hash(password) };
      d.accounts.push(acc); saveDb(d);
      setSession(role, { user_id: acc.id, email: email });
      return Promise.resolve(acc);
    },

    signIn: function (role, email, password) {
      email = String(email || '').trim().toLowerCase();
      if (mode === 'server') {
        return api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: password } })
          .then(function (data) {
            setSession(role, { access_token: data.access_token, user_id: data.user && data.user.id, email: email });
            return data;
          });
      }
      var d = db();
      var acc = d.accounts.filter(function (a) { return a.email === email && a.pass === hash(password); })[0];
      if (!acc) fail('invalid_login');
      setSession(role, { user_id: acc.id, email: email });
      return Promise.resolve(acc);
    },

    claimProfile: function (role, nationalId, name) {
      var nid = String(nationalId || '').trim();
      name = String(name || '').trim();
      if (!nid) fail('national_id_required');
      if (!name) fail('name_required');
      if (mode === 'server') {
        return rpc('masar_claim_profile', { p_role: role, p_national_id: nid, p_name: name }, authToken(role));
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
        mine = { user_id: s.user_id, national_id: nid, role: role, name: name };
        d.profiles.push(mine);
      }
      if (mine.role === 'teacher') {
        d.students.forEach(function (st) {
          if (st.teacher_id === s.user_id) st.teacher_national_id = nid;
        });
      }
      saveDb(d);
      return Promise.resolve({ role: mine.role, national_id: mine.national_id, name: mine.name });
    },

    myProfile: function (role) {
      if (mode === 'server') return rpc('masar_my_profile', {}, authToken(role));
      var p = trialProfile(role);
      return Promise.resolve(p ? { role: p.role, national_id: p.national_id, name: p.name } : null);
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

    createCircle: function (complexId, name, teacherNid, teacherName) {
      name = String(name || '').trim();
      teacherNid = String(teacherNid || '').trim();
      teacherName = String(teacherName || '').trim();
      if (!name) fail('name_required');
      if (!teacherNid) fail('national_id_required');
      if (mode === 'server') {
        var s = getSession('supervisor');
        return api('/rest/v1/masar_circles', {
          method: 'POST',
          body: {
            complex_id: complexId, supervisor_id: s.user_id, name: name,
            teacher_national_id: teacherNid, teacher_name: teacherName
          }
        }, authToken('supervisor')).then(function (rows) { return rows[0]; });
      }
      requireRole('supervisor', 'supervisor');
      var s2 = getSession('supervisor');
      var d = db();
      var x = d.complexes.filter(function (v) { return v.id === complexId && v.supervisor_id === s2.user_id; })[0];
      if (!x) fail('circle_not_found');
      var c = {
        id: uid(), complex_id: complexId, supervisor_id: s2.user_id, name: name,
        teacher_national_id: teacherNid, teacher_name: teacherName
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
        body.teacher_national_id = String(fields.teacher_national_id).trim();
        if (!body.teacher_national_id) fail('national_id_required');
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

    /* ----- المعلم ----- */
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
  ['signUp', 'signIn', 'claimProfile', 'myProfile', 'supervisorOverview',
   'createComplex', 'renameComplex', 'deleteComplex', 'createCircle',
   'updateCircle', 'deleteCircle', 'teacherOverview', 'addStudentToCircle',
   'moveStudent', 'setSchedules', 'changeStudentSecret', 'deleteStudent',
   'studentLogin'].forEach(function (name) {
    var orig = IL[name];
    IL[name] = function () {
      try { return Promise.resolve(orig.apply(IL, arguments)); }
      catch (e) { return Promise.reject(e); }
    };
  });

  window.MasarIdLink = IL;
})();
