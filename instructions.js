(function(){
"use strict";
var SEEN='masar_instructions_seen_v1';
var STEPS=[
 {icon:'<img src="icon-192.png" alt="أيقونة مسار" style="width:76px;height:76px;object-fit:contain;display:block;margin:0 auto">',title:'بسم الله الرحمن الرحيم',body:'أهلًا بك في «مسار» من استوديو مِشكاة — تطبيق يساعد المشايخ وطلاب الحفظ وحلقات التحفيظ على عمل جداول الحفظ والتثبيت والمراجعة بسهولة، مع مصحف كامل. هذه تعليمات سريعة، تقدر تتخطاها في أي وقت وترجع لها من الإعدادات.'},
 {icon:'➕',title:'زر «ابدأ مشروع جديد»',body:'ده أول زر في الرئيسية. دوسه عشان تعمل جدول جديد لطالب أو لنفسك، وسمّي المشروع باسم يميّزه عشان تلاقيه بعدين في «المشاريع المحفوظة».'},
 {icon:'✍️',title:'الطريقة اليدوية',body:'اختار «يدوي» وحدّد بنفسك: الحفظ منين وكميته كل يوم، والتثبيت، والمراجعة، واتجاه السير، وتاريخ البداية هجري أو ميلادي. التطبيق بيحسب لك نهاية كل قسم وبيعمل جدول ٢٠ يوم جاهز.'},
 {icon:'📷',title:'تلقائي من صورة',body:'لو عندك لقطة شاشة لجدول جاهز، اختار «تلقائي من صورة» وارفعها، والتطبيق هيقرأ الحفظ والتثبيت والمراجعة على جهازك نفسه، ويعرض كل واحدة عليك للتأكيد أو التعديل قبل ما يعمل الجدول.'},
 {icon:'🧭',title:'مسارات متعددة ومراجعة الأجزاء',body:'زر «مسارات متعددة» في الرئيسية بيجمع حفظ ومراجعة وورد إضافي في جدول واحد مرتب بالأولوية. لكل مسار هدف بالأجزاء ومدة بالأيام، وفي مسار المراجعة تقدر تختار النطاق من جزء إلى جزء، أو جزءًا واحدًا فقط.'},
 {icon:'⏭️',title:'تأجيل درس عند الغياب',body:'لو غاب الطالب يوم، افتح الجدول ودوس «تأجيل درس» واختار اليوم. هيتكتب مكانه «غياب — مؤجل»، وكل الدروس اللي بعده هتترحّل يوم لقدام، وآخر درس هيظهر تحت الجدول عشان يروح للجدول التالي. وتقدر تلغي التأجيل في أي وقت ويرجع كل حاجة زي ما كانت.'},
 {icon:'📤',title:'مشاركة الجدول كصورة',body:'زر «مشاركة الجدول كصورة» جنب أزرار الحفظ بيجهّز صورة الجدول ويفتح لك المشاركة على طول، فتبعتها للطالب أو ولي الأمر من غير ما تحفظها الأول.'},
 {icon:'✅',title:'الصح والتقييم',body:'في الجدول، جنب كل يوم حط علامة صح لما تخلّص، واختار التقييم: ممتاز، جيد جدًا، جيد، أو يُعاد. كل ده بيتحفظ تلقائيًا على جهازك، وبيظهر في الطباعة كمان.'},
 {icon:'🖨️',title:'الطباعة والحفظ',body:'فيه أزرار منفصلة: «حفظ كصورة في المعرض» و«طباعة» و«حفظ PDF» بمقاس A4. وتقدر تكتب اسم الحلقة والمسجد في رأس الجدول من الإعدادات.'},
 {icon:'📖',title:'المصحف والتسميع والعلامات',body:'زر «المصحف» تحت بيفتح مصحف المدينة كاملًا ٦٠٤ صفحات. ابحث باسم السورة أو رقم الصفحة، وبدّل بين السور والأجزاء. التطبيق بيحفظ آخر موضع وصلت له تلقائيًا، وتقدر تضيف علامات لصفحات ترجع لها بسرعة. وزر «وضع التسميع» بيخفي آيات الصفحة ويظهرها لك واحدة واحدة وانت بتسمّع، أو دوس على الآية المخفية عشان تظهر.'},
 {icon:'☁️',title:'الحساب والمزامنة',body:'الحساب اختياري: تقدر تستخدم التطبيق كضيف وبياناتك محفوظة على جهازك. ولو عملت حساب من الإعدادات برقم هويتك وكلمة سر تحفظها كويس (استعادتها غير متاحة حاليًا لو نسيتها)، جداولك والصح والتقييم هيتزامنوا تلقائيًا بين أجهزتك، ولو قطعت النت هيتزامنوا أول ما يرجع. ولو كان عندك حساب قديم، اعمل حسابك برقم الهوية بنفس كلمة سر حسابك القديم عشان بياناتك تتنقل.'},
 {icon:'⚙️',title:'الإعدادات والملاحظات',body:'من «الإعدادات» تحت تقدر تكبّر خط التطبيق وتفعّل تباين أوضح للقراءة المريحة، وتغيّر لون ورقة الجدول ورأس الجدول المطبوع، وتعمل نسخًا احتياطيًا، وتلاقي زر «التعليمات» يعيد عرض الشرح ده أي وقت، و«أرسل ملاحظاتك» لو عندك اقتراح أو مشكلة. بارك الله فيك، وابدأ أول جدول دلوقتي.'}
];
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
 function close(){try{localStorage.setItem(SEEN,'1');}catch(e){}ov.remove();}
 function draw(){
  var s=STEPS[i],last=i===STEPS.length-1;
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
 row.innerHTML='<span class="set-ic">📘</span><div class="set-label">التعليمات<span class="set-sub" style="display:block;font-size:.78rem;color:#7a6a52">شرح كل زر وميزة في التطبيق، خطوة بخطوة</span></div><span class="set-value">اعرضها <span dir="ltr">‹</span></span>';
 row.onclick=open;
 about.parentNode.insertBefore(row,about);
}
function init(){
 addSettingsButton();
 var seen=false;try{seen=!!localStorage.getItem(SEEN);}catch(e){}
 if(!seen)setTimeout(open,4600);
}
window.addEventListener('masar:signup',function(){setTimeout(open,600);});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
window.__masarInstructions={open:open,steps:STEPS.length};
})();
