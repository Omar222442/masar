(function(){
"use strict";
function mode(){return window.MASAR_APP_MODE||(/student\.html/.test(location.pathname)?'student':/teacher\.html/.test(location.pathname)?'teacher':'');}
function seenKey(){return 'masar_instructions_seen_'+(mode()||'main')+'_v4';}
var ICON='<img src="icon-192.png" alt="أيقونة مسار" style="width:76px;height:76px;object-fit:contain;display:block;margin:0 auto">';
var TEACHER=[
 {icon:ICON,title:'مسار للمعلم',body:'تعليمات سريعة للمعلم. تقدر تتخطاها وترجع لها من الإعدادات ← التعليمات.'},
 {icon:'🔑',title:'الدخول برقم الهوية',body:'دخولك برقم هويتك وكلمة السر فقط. أول مرة: المشرف بيضيف رقم هويتك على حلقتك، وانت تسجل برقم هويتك واسمك وكلمة سر — ولو المشرف سلّمك كود تفعيل اكتبه في خانته — فتلاقي حلقاتك جاهزة في «حلقاتي».'},
 {icon:'👥',title:'إنشاء طالب',body:'من «طلابي» ← «تسجيل طالب جديد»: اكتب اسم الطالب ورقم الهوية / البطاقة ورمزًا سريًا من ٦ أرقام، ودوس «إنشاء طالب».'},
 {icon:'📤',title:'إرسال جدول',body:'عند الطالب: «إرسال جدول محفوظ» أو جدول جديد. الجدول يوصل للطالب بجدول الحفظ والمراجعة وجدول مراجعة الأجزاء، وتقدر تظهر واحدًا منهما أو الاتنين بمفاتيح الجدولين.'},
 {icon:'✅',title:'الصح والتقييم',body:'«عرض الجدول» عند الطالب يفتح جدوله على طول: حط الصح واختار التقييم، وبيتحفظوا ويظهروا للطالب. الطالب يشوف بس، ما يقدرش يغيّر الصح.'},
 {icon:'🔑',title:'تغيير الرمز السري',body:'لو الطالب نسي رمزه، عند اسمه في «طلابي» دوس «تغيير الرمز السري» وحط رمزًا جديدًا من ٦ أرقام، والقديم يقف.'},
 {icon:'🔎',title:'البحث والنسخة الاحتياطية',body:'في «طلابي» ابحث بالاسم أو رقم الهوية. ومن نفس الصفحة تقدر تنزّل نسخة احتياطية لطلابك وجداولهم وتسترجعها وقت ما تحتاج.'},
 {icon:'📝',title:'ملاحظات وتقييم سريع',body:'عند كل طالب: «ملاحظة على درس» تظهر للطالب، و«تقييم سريع» بأزرار جاهزة، و«تقرير ولي الأمر» صورة أو طباعة/PDF، و«مشاركة الجدول كصورة»، و«أرشفة الطالب» دون مسح بياناته.'},
 {icon:'👥',title:'الحلقات والأدوات',body:'«حلقاتي» توريك حلقاتك المربوطة برقم هويتك من المشرف والمجمعات، وتضيف الطالب برقم هويته داخل حلقة فيدخل الطالب برقم هويته ورمزه السري ويلاقي جدوله. ومن «أدوات الحلقة»: نسخ جدول واحد لعدة طلاب، وكشف حلقة للطباعة، واستيراد الطلاب من ملف، وحجم الخط والتباين.'},
 {icon:'⚙️',title:'الإعدادات',body:'حسابك «حساب شيخ» في الإعدادات: ادخل برقم هويتك وكلمة السر، واحفظ كلمة سرك كويس لأن استعادتها غير متاحة حاليًا لو نسيتها. ولو كان عندك حساب قديم، اعمل حسابك برقم الهوية بنفس كلمة سر حسابك القديم عشان بياناتك وطلابك يتنقلوا. ومن الإعدادات «التعليمات» تعيد الشرح ده، وتفعيل الإشعارات، والتحقق من وجود تحديث.'}
];
var STUDENT=[
 {icon:ICON,title:'مسار للطالب',body:'تعليمات سريعة للطالب. تقدر تتخطاها وترجع لها من «حسابي» ← التعليمات.'},
 {icon:'🔑',title:'تسجيل الدخول',body:'المعلم يضيف رقم هويتك الأول، وبعدين تدخل برقم هويتك / البطاقة والرمز السري اللي سلّمه لك فتلاقي جدولك. هتفضل مسجل دخولك لحد ما تسجل خروج بنفسك.'},
 {icon:'📋',title:'جدولك ودرسك',body:'«خطتي» هي جدولك، و«الوقتي» درس النهاردة، و«اللي فات» آخر درس. دوس على أي درس يفتح لك المصحف على صفحته. الصح بيحطه الشيخ وبيظهر عندك.'},
 {icon:'📖',title:'المصحف والبحث',body:'«المصحف» يفتح على آخر صفحة قريتها. ابحث باسم السورة أو الآية أو رقم الصفحة أو بنص الآية.'},
 {icon:'⭐',title:'التقييم والالتزام',body:'تقييم الشيخ بيظهر في جدولك، والتقييم الأسبوعي والشهري فوق الجدول. و«التزامي» بيوريك نسبة إنجازك من خطتك.'},
 {icon:'❓',title:'نسيت الرمز السري؟',body:'كلم الشيخ، وهو يغيّره لك من عنده. بعدها ادخل بالرمز الجديد.'},
 {icon:'📝',title:'ملاحظات معلمك والتسميع',body:'ملاحظات معلمك على دروسك تظهر فوق جدولك مع اسم حلقتك ومعلمك. «وضع التسميع» يخفي نص المصحف عشان تسمّع من حفظك وبعدين تكشفه وتراجع، وتقدر تحط علامة عند آخر موضع وترجع لها.'},
 {icon:'🔔',title:'جدول جديد',body:'لو وصلك جدول جديد أو تعديل على درسك من معلمك، هيظهر لك تنبيه فوق جدولك. ومن نفس المكان تقدر تكبّر الخط وتوضح التباين.'},
 {icon:'⚙️',title:'حسابي',body:'من «حسابي» تشوف بياناتك و«حساب طالب»، وتقدر تغيّر رمزك السري بنفسك بالرمز الحالي ورمز جديد من ٦ أرقام، وتفتح «التعليمات» تاني، وتفعّل الإشعارات، وتسجل خروج.'}
];
var MAIN=[
 {icon:ICON,title:'بسم الله الرحمن الرحيم',body:'أهلًا بك في «مسار». تعليمات سريعة، تقدر تتخطاها وترجع لها من الإعدادات ← التعليمات.'},
 {icon:'➕',title:'ابدأ مشروع جديد',body:'من الرئيسية اعمل جدول حفظ وتثبيت ومراجعة، يدوي أو تلقائي من صورة، وحط الصح والتقييم في الجدول.'},
 {icon:'📖',title:'المصحف',body:'مصحف المدينة كاملًا، وابحث بالسورة أو الآية أو الصفحة أو نص الآية.'}
];
function steps(){var m=mode();return m==='teacher'?TEACHER:m==='student'?STUDENT:MAIN;}
var css='.mi-overlay{position:fixed;inset:0;z-index:9999;background:rgba(59,42,28,.55);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}'
+'.mi-card{background:#fdfaf2;color:#3b2a1c;border:2px solid #c9a227;border-radius:20px;max-width:440px;width:100%;max-height:92vh;overflow:auto;padding:26px 22px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.35);box-sizing:border-box}'
+'.mi-icon{font-size:2.6rem;line-height:1}.mi-card h2{margin:12px 0 10px;font-size:1.35rem;color:#5c3d2e}'
+'.mi-card p{margin:0;font-size:1.02rem;line-height:1.9}'
+'.mi-dots{display:flex;gap:6px;justify-content:center;margin:18px 0 4px}.mi-dots i{width:8px;height:8px;border-radius:50%;background:#e3d5b8}.mi-dots i.on{background:#c9a227}'
+'.mi-step{color:#7a6a52;font-size:.85rem;margin-top:6px}'
+'.mi-actions{display:flex;gap:10px;margin-top:18px}.mi-actions button{flex:1;padding:13px;border-radius:12px;font-size:1rem;font-weight:700;cursor:pointer;font-family:inherit}'
+'.mi-skip{background:transparent;border:2px solid #c9a227;color:#5c3d2e}.mi-next{background:#5c3d2e;border:2px solid #5c3d2e;color:#fdfaf2}'
+'.mi-back{flex:0 0 auto!important;background:#f1e6cb;border:2px solid #e3d5b8!important;color:#5c3d2e}';
function open(){
 if(document.getElementById('miOverlay'))return;
 if(!document.getElementById('miStyle')){var st=document.createElement('style');st.id='miStyle';st.textContent=css;document.head.appendChild(st);}
 var i=0;
 var ov=document.createElement('div');ov.className='mi-overlay';ov.id='miOverlay';
 ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','تعليمات تطبيق مسار');
 document.body.appendChild(ov);
 function close(){try{localStorage.setItem(seenKey(),'1');}catch(e){}ov.remove();}
 function draw(){
  var STEPS=steps();var s=STEPS[i],last=i===STEPS.length-1;
  ov.innerHTML='<div class="mi-card"><div class="mi-icon">'+s.icon+'</div><h2>'+s.title+'</h2><p>'+s.body+'</p>'
   +'<div class="mi-dots">'+STEPS.map(function(_,j){return '<i class="'+(j===i?'on':'')+'"></i>';}).join('')+'</div>'
   +'<div class="mi-step">خطوة '+(i+1)+' من '+STEPS.length+'</div>'
   +'<div class="mi-actions">'
   +(i>0?'<button type="button" class="mi-back" id="miBack">رجوع</button>':'')
   +'<button type="button" class="mi-skip" id="miSkip">تخطي</button>'
   +'<button type="button" class="mi-next" id="miNext">'+(last?'ابدأ الآن':'متابعة')+'</button>'
   +'</div></div>';
  ov.querySelector('#miSkip').onclick=close;
  ov.querySelector('#miNext').onclick=function(){if(last)close();else{i++;draw();}};
  var b=ov.querySelector('#miBack');if(b)b.onclick=function(){i--;draw();};
 }
 draw();
}
function addSettingsButton(){
 var about=document.getElementById('aboutRow');
 if(!about||document.getElementById('instructionsRow'))return;
 var row=document.createElement('div');row.className='set-row';row.id='instructionsRow';row.style.cursor='pointer';
 row.innerHTML='<span class="set-ic">📘</span><div class="set-label">التعليمات</div><span class="set-value">اعرضها <span dir="ltr">‹</span></span>';
 row.onclick=open;
 about.parentNode.insertBefore(row,about);
}
function init(){
 addSettingsButton();
 var seen=false;try{seen=!!localStorage.getItem(seenKey());}catch(e){}
 if(!seen)setTimeout(open,4600);
}
window.addEventListener('masar:signup',function(){setTimeout(open,600);});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
window.__masarInstructions={open:open,steps:function(){return steps().length;},mode:mode,titles:function(){return steps().map(function(x){return x.title;});}};
})();
