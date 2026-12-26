(function(){
"use strict";
/* مسار — مسارات متعددة (تجريبي)
   كل مسار قسم قابل للفتح والقفل، والاختيارات كلها من النظام:
   نوع المسار، من سورة وآية أو من جزء إلى جزء، الهدف والأيام.
   الصفحات والأوجه تُحسب من بيانات المصحف، والجدول تحت الإعدادات. */
var KEY='masar_multitrack_v1';
var TYPES=['حفظ','مراجعة','ورد إضافي'];
/* صفحة بداية كل جزء في مصحف المدينة */
var JUZ=[1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
var GOALS=[0.25,0.5,0.75,1,1.5,2,2.5,3,4,5,6,7,8,9,10,12,14,15,20,25,30];
function surahMeta(n){return (typeof MUSHAF_SURAHS_META!=='undefined')?MUSHAF_SURAHS_META[n-1]:null;}
function surahName(n){var m=surahMeta(n);return m?m[0]:('سورة '+n);}
function ayahCount(n){var m=surahMeta(n);return m?m[3]:1;}
function emptyTrack(id){return {id:id,enabled:false,type:'',mode:'',surah:null,ayah:null,fromJuz:null,toJuz:null,ajza:null,days:null};}
function def(){return {tracks:[emptyTrack('t-1'),emptyTrack('t-2'),emptyTrack('t-3')],marks:{},ratings:{},v:2};}
var state=def();
try{var s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.tracks&&s.tracks.length)state=s;}catch(e){}
/* المثال الجاهز القديم اتشال: لو المحفوظ هو المثال نفسه نبدأ فاضي */
(function(){var t=state.tracks;
 if(!state.v&&t.length===3&&t[0].surah===2&&+t[0].ajza===2&&+t[0].days===3&&t[2].surah===88&&+t[2].ajza===0.5){state=def();save();}})();
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
/* ترحيل البيانات القديمة: معرّفات ثابتة، وطريقة الاختيار، وصح/تقييم بالمعرّف */
(function(){
 var changed=false;
 state.tracks.forEach(function(t,i){
  if(!t.id){t.id='t'+Date.now().toString(36)+'-'+i+'-'+Math.random().toString(36).slice(2,7);changed=true;}
  if(t.mode===undefined){t.mode=(t.fromJuz&&t.toJuz)?'juz':(t.surah?'surah':'');changed=true;}
  if(t.fromJuz===undefined){t.fromJuz=null;changed=true;}
  if(t.toJuz===undefined){t.toJuz=null;changed=true;}
  t.surah=t.surah?Math.max(1,Math.min(114,+t.surah)):null;
  t.ayah=(t.surah&&t.ayah)?Math.max(1,Math.min(ayahCount(t.surah),+t.ayah)):null;
  t.days=t.days?Math.max(1,Math.min(60,+t.days)):null;
  t.ajza=(+t.ajza>0)?+t.ajza:null;
  if(t.type===undefined)t.type='';
  if(t.enabled===undefined){t.enabled=!!(t.type&&t.days&&((t.mode==='juz'&&t.fromJuz&&t.toJuz)||(t.mode==='surah'&&t.surah&&t.ayah&&t.ajza)));changed=true;}
 });
 ['marks','ratings'].forEach(function(field){
  var src=state[field]||{},out={};
  Object.keys(src).forEach(function(k){
   var m=k.match(/^(\d+)-(\d+)$/);
   if(m&&state.tracks[+m[2]])out[m[1]+'-'+state.tracks[+m[2]].id]=src[k];
   else out[k]=src[k];
  });
  if(JSON.stringify(out)!==JSON.stringify(src))changed=true;
  state[field]=out;
 });
 state.tracks.forEach(syncTrack);
 if(changed)save();
})();
/* صفحة بداية سورة/آية من بيانات المصحف */
function startPage(surah,ayah){
 if(typeof MUSHAF_1441_PAGES!=='undefined'){
  for(var p=1;p<=604;p++){var e=MUSHAF_1441_PAGES[p];if(!e)continue;
   if(e[2]===surah&&ayah<=e[3]&&(e[0]!==surah||ayah>=e[1]))return p;
   if(e[0]===surah&&ayah>=e[1]&&(e[2]!==surah||ayah<=e[3]))return p;}
 }
 var m=surahMeta(surah);return m?m[1]:1;
}
function pageLabel(p,last){
 p=Math.max(1,Math.min(604,p));
 var e=(typeof MUSHAF_1441_PAGES!=='undefined')?MUSHAF_1441_PAGES[p]:null;
 if(!e)return 'ص '+p;
 return last?(surahName(e[2])+' '+e[3]):(surahName(e[0])+' '+e[1]);
}
/* توحيد بيانات المسار: في وضع الأجزاء تُشتق السورة والآية والهدف من الجزأين */
function syncTrack(t){
 if(t.mode==='juz'&&t.fromJuz&&t.toJuz){
  var a=Math.max(1,Math.min(30,+t.fromJuz||1)),b=Math.max(1,Math.min(30,+t.toJuz||a));
  if(b<a){var x=a;a=b;b=x;}
  t.fromJuz=a;t.toJuz=b;
  var sp=JUZ[a-1],ep=(b<30?JUZ[b]-1:604);
  var e=(typeof MUSHAF_1441_PAGES!=='undefined')?MUSHAF_1441_PAGES[sp]:null;
  if(e){t.surah=e[0];t.ayah=e[1];}
  t.ajza=Math.round(((ep-sp+1)/20)*100)/100;
 }
 return t;
}
/* نطاق المسار كاملًا: صفحة البداية والنهاية وعدد الأوجه */
function trackComplete(t){
 if(t.enabled===false||!t.type||!t.days)return false;
 if(t.mode==='juz')return !!(t.fromJuz&&t.toJuz);
 if(t.mode==='surah')return !!(t.surah&&t.ayah&&t.ajza);
 return false;
}
function trackRange(t){
 if(!trackComplete(t))return null;
 syncTrack(t);
 var sp,ep;
 if(t.mode==='juz'){sp=JUZ[t.fromJuz-1];ep=(t.toJuz<30?JUZ[t.toJuz]-1:604);}
 else{sp=startPage(+t.surah,+t.ayah||1);ep=Math.min(604,sp+Math.round((+t.ajza||0)*20)-1);}
 if(ep<sp)ep=sp;
 return {sp:sp,ep:ep,faces:ep-sp+1};
}
function trackSummary(t){
 if(t.enabled===false)return '';
 var r=trackRange(t);
 if(!r)return '';
 var from=(t.mode==='juz')?('الجزء '+t.fromJuz+' ('+pageLabel(r.sp,false)+')'):('سورة '+surahName(+t.surah)+' آية '+(+t.ayah||1));
 var to=(t.mode==='juz')?('الجزء '+t.toJuz+' ('+pageLabel(r.ep,true)+')'):pageLabel(r.ep,true);
 return 'من '+from+' إلى '+to+' — '+r.faces+' وجه (ص '+r.sp+'–'+r.ep+')، '+
   'نصيب اليوم '+(r.faces/(+t.days||1)).toFixed(1)+' وجه في '+(+t.days||1)+' يوم.';
}
function plan(){
 var done=state.tracks.filter(trackComplete);
 if(!done.length)return [];
 var total=Math.max.apply(null,done.map(function(t){return +t.days||1;}));
 var days=[];
 for(var d=1;d<=total;d++){
  var items=[];
  state.tracks.forEach(function(t){
   if(!trackComplete(t)||d>+t.days)return;
   var r=trackRange(t);
   var from=Math.round(r.faces*(d-1)/t.days),to=Math.round(r.faces*d/t.days);
   if(to<=from)to=from+1;
   var a=Math.min(604,r.sp+from),b=Math.min(604,r.sp+to-1);
   items.push({id:t.id,type:t.type,faces:b-a+1,
     range:pageLabel(a,false)+' ← '+pageLabel(b,true),
     pages:'ص '+a+'–'+b});
  });
  days.push({day:d,items:items});
 }
 return days;
}
function esc(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function opts(list,sel,fmt){
 return '<option value=""'+(!sel?' selected':'')+'>— اختر —</option>'+list.map(function(v){
  return '<option value="'+v+'"'+(String(v)===String(sel)?' selected':'')+'>'+esc(fmt?fmt(v):v)+'</option>';
 }).join('');
}
function range(a,b){var o=[];for(var n=a;n<=b;n++)o.push(n);return o;}
function trackCard(t,i,open){
 var on=t.enabled!==false;
 var head='<div class="mt-track-head-row">'+
  '<button type="button" class="mt-track-head" data-toggle="'+i+'" aria-expanded="'+(open?'true':'false')+'">'+
   '<span class="mt-track-title">الأولوية '+(i+1)+(t.type?' — '+esc(t.type):'')+'</span>'+
  '<span class="mt-track-sub">'+esc(trackSummary(t))+'</span>'+
  '<span class="mt-arrow" aria-hidden="true">'+(open?'▾':'◂')+'</span></button>'+
  '<label class="mt-switch" title="'+(on?'إيقاف المسار':'تفعيل المسار')+'"><input type="checkbox" data-enabled="'+i+'" '+(on?'checked':'')+' aria-label="'+(on?'إيقاف':'تفعيل')+' المسار '+(i+1)+'"><i></i><span>'+(on?'مفعّل':'معطّل')+'</span></label></div>';
 if(!open)return '<div class="mt-track mt-closed'+(on?'':' mt-off')+'" data-ti="'+i+'">'+head+'</div>';
 var body='<div class="mt-grid">'+
  '<label>نوع المسار<select data-f="type"'+(on?'':' disabled')+'>'+opts(TYPES,t.type)+'</select></label>'+
  '<label>طريقة الاختيار<select data-f="mode"'+(on?'':' disabled')+'>'+
   '<option value=""'+(!t.mode?' selected':'')+'>— اختر —</option>'+
   '<option value="surah"'+(t.mode==='surah'?' selected':'')+'>من سورة وآية</option>'+
   '<option value="juz"'+(t.mode==='juz'?' selected':'')+'>من جزء إلى جزء</option></select></label>';
 if(t.mode==='juz'){
  body+='<label>من جزء<select data-f="fromJuz"'+(on?'':' disabled')+'>'+opts(range(1,30),t.fromJuz,function(n){return 'الجزء '+n;})+'</select></label>'+
        '<label>إلى جزء<select data-f="toJuz"'+(on?'':' disabled')+'>'+opts(range(1,30),t.toJuz,function(n){return 'الجزء '+n;})+'</select></label>';
 }else if(t.mode==='surah'){
  body+='<label>يبدأ من سورة<select data-f="surah"'+(on?'':' disabled')+'>'+opts(range(1,114),t.surah,function(n){return n+'. '+surahName(n);})+'</select></label>'+
        '<label>من آية<select data-f="ayah"'+(on?'':' disabled')+'>'+opts(t.surah?range(1,ayahCount(+t.surah)):[],t.ayah,function(n){return 'آية '+n;})+'</select></label>'+
        '<label>الهدف (أجزاء)<select data-f="ajza"'+(on?'':' disabled')+'>'+opts(GOALS,t.ajza,function(v){return v+' جزء';})+'</select></label>';
 }else{
 }
 body+='<label>في كام يوم؟<select data-f="days"'+(on?'':' disabled')+'>'+opts(range(1,30),t.days,function(n){return n+' يوم';})+'</select></label>'+
  '<label>ترتيب الأولوية<span class="mt-prio"><button type="button" data-move="-1">↑ قدّمه</button><button type="button" data-move="1">↓ أخّره</button></span></label>'+
  '</div>';
 return '<div class="mt-track'+(on?'':' mt-off')+'" data-ti="'+i+'">'+head+'<div class="mt-track-body">'+body+'</div></div>';
}
var WEEKDAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var ARD=['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
function arNum(n){return String(n).replace(/\d/g,function(d){return ARD[+d];});}
function ratingHtml(k){
 var r=state.ratings[k]||'';
 var ropts=['','ممتاز','جيد جدًا','جيد','يُعاد'].map(function(x){
  return '<option value="'+x+'"'+(x===r?' selected':'')+'>'+(x||'— اختر —')+'</option>';}).join('');
 return '<select class="mt-rating-sel" data-rating="'+k+'" aria-label="التقييم">'+ropts+'</select>'+
  '<span class="mt-rating-print">'+esc(r)+'</span>';
}
/* ورقة جدول كلاسيكية زي جدول الحفظ/المراجعة: أيام وأعمدة للمسارات،
   صح وتقييم في كل خلية، وألوان الجدول من .sheet-frame، وطباعة A4. */
function renderPlan(title){
 var days=plan();
 var active=state.tracks.map(function(t,i){return {t:t,i:i};}).filter(function(x){return x.t.enabled!==false;});
 var cols=active.length;
 var flex=cols?(63/cols).toFixed(1):0;
 if(!days.length){for(var bd=1;bd<=5;bd++)days.push({day:bd,items:[]});}
 /* تواريخ مرتبة زي الجدول الأساسي: نفس تاريخ البداية والتقويم، وتُتخطى الجمعة والسبت */
 var calDays=(function(n){
  var modeEl=document.getElementById('inCalMode'),dateEl=document.getElementById('inCalDate');
  var mode=modeEl?modeEl.value:'hijri';
  var dt=null;
  if(dateEl&&dateEl.value){var pp=dateEl.value.split('-').map(Number);dt=new Date(Date.UTC(pp[0],pp[1]-1,pp[2],12));}
  if(!dt||isNaN(dt)){var t=new Date();dt=new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate(),12));}
  var out=[];
  while(out.length<n){
   var wd=dt.getUTCDay();
   if(wd!==5&&wd!==6){
    var label;
    if(mode==='greg'){label=(dt.getUTCMonth()+1)+'/'+dt.getUTCDate();}
    else{
     try{var parts=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',timeZone:'UTC'}).formatToParts(dt);
      var o={};parts.forEach(function(x){o[x.type]=+x.value;});label=o.month+'/'+o.day;}
     catch(e){label=(dt.getUTCMonth()+1)+'/'+dt.getUTCDate();}
    }
    out.push({dayName:WEEKDAYS[wd],dateLabel:label});
   }
   dt=new Date(dt.getTime()+86400000);
  }
  return out;
 })(days.length);
 var head='<tr><th class="col-day" style="width:9%">اليوم</th>'+
  '<th class="col-date" style="width:8%">التاريخ</th>'+
  active.map(function(x){
   var t=x.t,i=x.i,r=trackRange(t);
   return '<th class="mt-col-'+i+'" style="width:'+flex+'%">'+esc(t.type||('الأولوية '+(i+1)))+
    (r?' <span class="mt-th-sub">('+(r.faces/(+t.days||1)).toFixed(1)+' وجه/يوم)</span>':'')+'</th>';
  }).join('')+
  '<th class="col-eval" style="width:11%">التقييم</th>'+
  '<th class="col-sig" style="width:9%">التوقيع</th></tr>';
 var body='';
 var weekNo=0;
 days.forEach(function(d,di){
  var cd=calDays[di];
  if(di===0||cd.dayName==='الأحد'){weekNo++;body+='<tr class="week-row"><td colspan="'+(cols+4)+'">الأسبوع '+arNum(weekNo)+'</td></tr>';}
  var byId={};d.items.forEach(function(it){byId[it.id]=it;});
  body+='<tr><td class="col-day">'+cd.dayName+'<span class="mt-day-num">اليوم '+arNum(d.day)+'</span></td>'+
   '<td class="col-date" dir="ltr">'+cd.dateLabel+'</td>'+
   active.map(function(x){
    var t=x.t,i=x.i,it=byId[t.id];
    if(!it)return '<td class="mt-col-'+i+' mt-empty">—</td>';
    var k=d.day+'-'+it.id;
    return '<td class="mt-col-'+i+'"><div class="cell-flex"><span class="cell-text mt-cell-text">'+
     esc(it.range)+'<span class="mt-cell-meta">'+it.faces+' وجه، '+esc(it.pages)+'</span></span>'+
     '<button type="button" class="chk-box'+(state.marks[k]?' on':'')+'" data-mark-btn="'+k+'" aria-label="تأشير بالصح" title="اضغط لوضع علامة صح">'+(state.marks[k]?'✓':'')+'</button></div></td>';
   }).join('')+
   '<td class="col-eval">'+ratingHtml(d.day+'-eval')+'</td>'+
   '<td class="col-sig"><span class="sig-line"></span></td></tr>';
 });
 var metrics=active.length?active.map(function(x){
  var t=x.t,i=x.i,r=trackRange(t);
  return '<div class="metric-cell"><span class="field-label">الأولوية '+arNum(i+1)+(t.type?' — '+esc(t.type):'')+'</span>'+
   (r?'<span class="metric-val mt-metric">'+esc(pageLabel(r.sp,false))+' ← '+esc(pageLabel(r.ep,true))+'</span>'+
   '<span class="mt-metric-sub">'+r.faces+' وجه (ص '+r.sp+'–'+r.ep+') في '+(+t.days||1)+' يوم</span>'
   :'<span class="metric-val mt-metric">— اختر —</span>')+'</div>';
 }).join(''):'<div class="metric-cell"><span class="field-label">المسارات</span><span class="metric-val mt-metric">—</span></div>';
 return '<div class="sheet-scaler mt-sheet-scaler"><div class="sheet-frame mt-sheet">'+
  '<header class="top-header"><div class="header-right"><p class="header-title-main">'+esc(title||'مسارات متعددة')+'</p></div>'+
  '<div class="header-center"><div class="org-name">تطبيق مسار</div></div>'+
  '<div class="header-left"></div></header>'+
  '<section class="info-card"><div class="student-box"><span class="field-label">الجدول</span>'+
  '<div class="student-name mt-student">'+esc(title||'مسارات متعددة')+'</div>'+
  '<div class="teacher-name"><span class="teacher-label">الأيام:</span><span>'+(plan().length?days.length+' يوم':'—')+'</span></div></div>'+
  '<div class="metrics-grid mt-metrics">'+metrics+'</div></section>'+
  '<table class="schedule mt-schedule"><thead>'+head+'</thead><tbody>'+body+'</tbody></table>'+
  '<footer class="hadith-footer"><div class="hadith-text">«خيركم من تعلم القرآن وعلمه» رواه البخاري</div></footer>'+
  '</div></div>';
}
function hijriToday(){
 try{var parts=new Intl.DateTimeFormat('en-u-ca-islamic',{day:'numeric',month:'numeric',year:'numeric'}).formatToParts(new Date());
  var o={};parts.forEach(function(x){o[x.type]=parseInt(x.value,10);});
  if(o.month&&o.day&&o.year)return {month:o.month,day:o.day,monthLen:30,year:o.year};}catch(e){}
 return {month:1,day:1,monthLen:30,year:1448};
}
/* حفظ المسارات كمشروع حقيقي في قائمة المشاريع عشان يظهر في الرئيسية.
   قبل كده كان بيتحفظ في مفتاح masar_multitrack_v1 بس، فالمستخدم يدوس
   «حفظ المشروع» وميشوفش أي مشروع في الرئيسية. */
function saveAsProject(){
 try{
  var projects=[];try{projects=JSON.parse(localStorage.getItem('masar_projects')||'[]')||[];}catch(e){}
  if(!Array.isArray(projects))projects=[];
  var active=state.tracks.filter(function(t){return t.enabled;});
  var types=active.map(function(t){return t.type;}).filter(Boolean);
  var title='مسارات متعددة'+(types.length?' — '+types.join(' + '):'');
  var first=active.length?trackRange(active[0]):null;
  var id=state.projectId||('p'+Date.now());
  var ex=null;projects.forEach(function(x){if(x&&x.id===id)ex=x;});
  var now=new Date().toISOString();
  var snapshot=JSON.parse(JSON.stringify(state));snapshot.projectId=id;snapshot.savedAt=now;
  var entry={id:id,kind:'multitrack',title:title,status:(ex&&ex.status)||'active',
   createdAt:(ex&&ex.createdAt)||now.slice(0,10),updatedAt:now,multitrack:snapshot,
   data:{projectName:title,student:'',startPage:first?first.sp:1,direction:'up',
    newQty:1,minorQty:0,majorQty:0,majorStartPage:1,majorEndPage:604,
    showNew:true,showMinor:false,showMajor:false,hijri:hijriToday(),
    marks:{checks:{},evals:{}}}};
  if(ex){projects[projects.indexOf(ex)]=entry;}else{projects.unshift(entry);}
  localStorage.setItem('masar_projects',JSON.stringify(projects));
  var back=JSON.parse(localStorage.getItem('masar_projects')||'[]');
  if(!back.some(function(x){return x&&x.id===id&&x.kind==='multitrack';}))return false;
  state.projectId=id;state.savedAt=now;save();
  if(window.__masarReloadProjects)window.__masarReloadProjects();
  else{if(typeof renderHome==='function')renderHome();
  if(typeof renderProjects==='function')renderProjects();}
  return true;
 }catch(e){return false;}
}
function open(project){
 if(project&&project.multitrack){
  try{state=JSON.parse(JSON.stringify(project.multitrack));state.projectId=project.id;save();}catch(e){}
 }
 var old=document.getElementById('mtOverlay');if(old)old.remove();
 var ov=document.createElement('div');ov.className='mt-overlay';ov.id='mtOverlay';
 ov.innerHTML='<div class="mt-wrap"><div class="mt-head"><h2>🧪 مسارات متعددة — تجريبي</h2><button class="mt-close" id="mtClose">رجوع</button></div>'+
 '<div class="mt-toolbar"><button type="button" class="mt-edit" id="mtEdit" aria-expanded="true">⚙ تعديل المسارات</button>'+
 '<button type="button" class="mt-ex" id="mtZoom">تكبير الورقة</button></div>'+
 '<div class="mt-toolbar"><button type="button" class="mt-edit" id="mtUpdate">تحديث الجدول</button>'+
 '<button type="button" class="mt-ex" id="mtSaveProj">حفظ المشروع</button></div>'+
 '<div class="mt-toolbar mt-savebar"><button type="button" class="mt-ex" id="mtSaveImage">🖼 حفظ كصورة في المعرض</button>'+
 '<button type="button" class="mt-ex" id="mtPrint">🖨 طباعة</button>'+
 '<button type="button" class="mt-ex" id="mtPdf">📄 حفظ PDF</button></div>'+
 '<div class="mt-save-status" id="mtSaveStatus" role="status"></div>'+
 '<div id="mtTracks"></div>'+
 '<h3 class="mt-plan-title">الجدول</h3><div id="mtPlan"></div></div>';
 document.body.appendChild(ov);
 var editOpen=true;
 var openSet={};openSet[state.tracks[0].id]=true;
 function drawTracks(){
  var box=ov.querySelector('#mtTracks');
  box.style.display=editOpen?'':'none';
  ov.querySelector('#mtEdit').setAttribute('aria-expanded',editOpen?'true':'false');
  ov.querySelector('#mtEdit').textContent=editOpen?'⚙ إخفاء التعديل':'⚙ تعديل المسارات';
  if(!editOpen)return;
  box.innerHTML=state.tracks.map(function(t,i){return trackCard(t,i,!!openSet[t.id]);}).join('');
  bind();
 }
 function fitSheet(){
  var scaler=ov.querySelector('.mt-sheet-scaler'),frame=ov.querySelector('.mt-sheet');
  if(!scaler||!frame)return;
  if(scaler.classList.contains('sheet-zoom')){scaler.style.height='';return;}
  var avail=scaler.clientWidth,natural=frame.offsetWidth;
  if(!avail||!natural)return;
  var scale=Math.min(1,avail/natural);
  scaler.style.setProperty('--sheet-scale',String(scale));
  scaler.style.height=(Math.max(frame.offsetHeight,frame.scrollHeight)*scale)+'px';
 }
 function drawPlan(){
  ov.querySelector('#mtPlan').innerHTML=renderPlan();
  ov.querySelectorAll('[data-mark-btn]').forEach(function(b){
   b.addEventListener('click',function(){
    var k=b.dataset.markBtn;state.marks[k]=!state.marks[k];save();if(state.projectId)saveAsProject();
    b.classList.toggle('on',!!state.marks[k]);b.textContent=state.marks[k]?'✓':'';
   });});
  ov.querySelectorAll('[data-rating]').forEach(function(c){
   c.addEventListener('change',function(){
    state.ratings[c.dataset.rating]=c.value;save();if(state.projectId)saveAsProject();
    var pr=c.parentNode.querySelector('.mt-rating-print');if(pr)pr.textContent=c.value;
   });});
  fitSheet();requestAnimationFrame(fitSheet);
 }
 function refresh(){save();if(state.projectId)saveAsProject();drawTracks();drawPlan();}
 function bind(){
  ov.querySelectorAll('[data-toggle]').forEach(function(b){
   b.addEventListener('click',function(){
    var t=state.tracks[+b.dataset.toggle];
    openSet[t.id]=!openSet[t.id];drawTracks();
   });
  });
  ov.querySelectorAll('[data-enabled]').forEach(function(sw){
   sw.addEventListener('change',function(){
    var t=state.tracks[+sw.dataset.enabled];
    t.enabled=sw.checked;openSet[t.id]=true;refresh();
   });
  });
  ov.querySelectorAll('.mt-track').forEach(function(card){
   var ti=+card.dataset.ti;
   card.querySelectorAll('[data-f]').forEach(function(inp){
    inp.addEventListener('change',function(){
     var f=inp.dataset.f,t=state.tracks[ti];
     if(f==='type')t.type=inp.value;
     else if(f==='mode')t.mode=inp.value;
     else if(f==='ajza')t.ajza=inp.value?+inp.value:null;
     else t[f]=inp.value?+inp.value:null;
     if(f==='fromJuz'&&t.toJuz&&t.fromJuz>t.toJuz)t.toJuz=t.fromJuz;
     if(f==='toJuz'&&t.fromJuz&&t.toJuz<t.fromJuz)t.fromJuz=t.toJuz;
     if(f==='surah')t.ayah=t.surah?Math.min(t.ayah||1,ayahCount(t.surah)):null;
     syncTrack(t);openSet[t.id]=true;refresh();
    });
   });
   card.querySelectorAll('[data-move]').forEach(function(b){
    b.addEventListener('click',function(){
     var j=ti+(+b.dataset.move);if(j<0||j>=state.tracks.length)return;
     var tmp=state.tracks[ti];state.tracks[ti]=state.tracks[j];state.tracks[j]=tmp;
     refresh();
    });
   });
  });
 }
 function statusMsg(m){var st=ov.querySelector('#mtSaveStatus');if(st)st.textContent=m;
  if(typeof showToast==='function')showToast(m);}
 ov.querySelector('#mtUpdate').onclick=function(){refresh();statusMsg('تم تحديث الجدول بنجاح');};
 ov.querySelector('#mtSaveProj').onclick=function(){
  if(saveAsProject()){
   if(window.__masarAccount&&window.__masarAccount.syncNow)window.__masarAccount.syncNow().catch(function(){});
   statusMsg('تم حفظ المشروع — هتلاقيه في الرئيسية');
  }else{
   statusMsg('تعذّر حفظ المشروع على الجهاز، جرّب تاني');
  }};
 ov.querySelector('#mtClose').onclick=function(){ov.remove();};
 ov.querySelector('#mtEdit').onclick=function(){editOpen=!editOpen;drawTracks();};
 ov.querySelector('#mtZoom').onclick=function(){
  var scaler=ov.querySelector('.mt-sheet-scaler');if(!scaler)return;
  var zoomed=scaler.classList.toggle('sheet-zoom');
  this.textContent=zoomed?'تصغير الورقة':'تكبير الورقة';fitSheet();
 };
 ov.querySelector('#mtPrint').onclick=function(){window.__masarSaveButtons?window.__masarSaveButtons.print():window.print();};
 ov.querySelector('#mtPdf').onclick=function(){window.__masarSaveButtons?window.__masarSaveButtons.pdf():window.print();};
 ov.querySelector('#mtSaveImage').onclick=async function(){
  var st=ov.querySelector('#mtSaveStatus'),btn=this;btn.disabled=true;
  try{
   if(!window.__masarSaveButtons)throw new Error('أداة الحفظ غير جاهزة');
   await window.__masarSaveButtons.image(ov.querySelector('.mt-sheet'),'مسار - مسارات متعددة',st);
  }catch(e){console.error(e);if(st)st.textContent='تعذّر حفظ الصورة، جرّب مرة أخرى';}
  finally{btn.disabled=false;}
 };
 window.addEventListener('resize',fitSheet);
 drawTracks();drawPlan();
}

/* ===== مراجعة الأجزاء جوه المشروع اليدوي =====
   زر تحت بيانات الحفظ والمراجعة يفتح المسارات في نفس الصفحة،
   وجدولها يظهر تحت الجدول الأساسي، ويتحفظ مع نفس المشروع
   (data.ajzaReview) فيتبعت للطالب مع الجدول الأساسي. */
var inlineEnabled=false, inlineOpen=false, inlineOpenSet={}, inlineForced=false;
/* تطبيع بيانات قديمة: مسارات من غير mode/enabled/id كانت بتخلي الخطة فاضية
   فجدول الأجزاء يختفي خالص. نستنتج الناقص من البيانات نفسها. */
function normalizeState(src){
 if(Array.isArray(src))src={tracks:src,marks:{},ratings:{}};
 var out=(src&&src.tracks&&src.tracks.length)?JSON.parse(JSON.stringify(src)):def();
 out.marks=out.marks||{};out.ratings=out.ratings||{};
 out.tracks.forEach(function(t,i){
  if(!t.id)t.id='t-legacy-'+i;
  if(!t.mode)t.mode=(t.fromJuz&&t.toJuz)?'juz':(t.surah?'surah':'');
  if(t.fromJuz===undefined)t.fromJuz=null;
  if(t.toJuz===undefined)t.toJuz=null;
  if(t.type===undefined)t.type='';
  if(t.enabled===undefined)t.enabled=!!(t.days&&((t.mode==='juz'&&t.fromJuz&&t.toJuz)||(t.mode==='surah'&&t.surah&&t.ajza)));
  /* الشيخ فعّل الأجزاء واختار الجزأين والأيام ونسي نوع المسار: دي مراجعة أجزاء */
  if(!t.type&&t.enabled!==false&&t.days&&((t.mode==='juz'&&t.fromJuz&&t.toJuz)||(t.mode==='surah'&&t.surah&&t.ajza)))t.type='مراجعة';
  syncTrack(t);
 });
 return out;
}
function showInline(data,openPanel){
 if(data&&(data.tracks||Array.isArray(data))){
  state=normalizeState(data);save();
 }
 inlineEnabled=true;inlineForced=true;inlineOpen=!!openPanel;
 if(inlineOpen&&state.tracks[0])inlineOpenSet[state.tracks[0].id]=true;
 renderInline();
}
/* مفيش خطة أجزاء في الجدول ده: اخفي مكانها خالص من غير ما تمسح حالة الشيخ المحلية */
function hideInline(){
 inlineEnabled=false;inlineForced=false;inlineOpen=false;
 renderInline();
}
function snapshotIfPlan(){
 return plan().length?JSON.parse(JSON.stringify(state)):null;
}
/* هل البيانات دي فيها خطة أجزاء كاملة فعلًا؟ من غير ما نغيّر الحالة الحالية */
function hasPlan(data){
 if(!data||!(data.tracks||Array.isArray(data)))return false;
 var keep=state;
 state=normalizeState(data);
 var ok=plan().length>0;
 state=keep;
 return ok;
}
function inlineSnapshot(){return JSON.parse(JSON.stringify(state));}
function ensureInlineUI(){
 var sec=document.getElementById('secMajor');
 if(sec&&!document.getElementById('mtOpenInline')){
  var b=document.createElement('button');b.type='button';b.className='mt-btn';b.id='mtOpenInline';
  b.textContent='جدول مراجعة الأجزاء';
  b.onclick=function(){
   inlineEnabled=true;inlineOpen=!inlineOpen;
   renderInline();
   if(inlineOpen){var pn=document.getElementById('mtInlinePanel');if(pn)pn.scrollIntoView({behavior:'smooth',block:'start'});}
  };
  sec.parentNode.insertBefore(b,sec.nextSibling);
  var panel=document.createElement('div');panel.id='mtInlinePanel';panel.style.display='none';
  sec.parentNode.insertBefore(panel,b.nextSibling);
 }
 var scaler=document.querySelector('.preview-pane .sheet-scaler');
 if(scaler&&!document.getElementById('mtInlinePlan')){
  var wrap=document.createElement('div');wrap.id='mtInlinePlan';wrap.style.display='none';
  scaler.parentNode.insertBefore(wrap,scaler.nextSibling);
 }
}
function fitInlineSheet(){
 var wrap=document.getElementById('mtInlinePlan');if(!wrap)return;
 var scaler=wrap.querySelector('.mt-sheet-scaler'),frame=wrap.querySelector('.mt-sheet');
 if(!scaler||!frame)return;
 var avail=scaler.clientWidth,natural=frame.offsetWidth;
 if(!avail||!natural)return;
 var scale=Math.min(1,avail/natural);
 scaler.style.setProperty('--sheet-scale',String(scale));
 scaler.style.height=(Math.max(frame.offsetHeight,frame.scrollHeight)*scale)+'px';
}
function renderInlinePlan(){
 ensureInlineUI();
 var wrap=document.getElementById('mtInlinePlan');if(!wrap)return;
 if(!inlineEnabled){wrap.style.display='none';wrap.innerHTML='';return;}
 if(!plan().length){
  var editing=document.body.classList.contains('teacher-editing-student')||inlineOpen;
  if(!editing){wrap.style.display='none';wrap.innerHTML='';return;}
  wrap.style.display='';
  wrap.innerHTML='<h3 class="mt-plan-title">جدول مراجعة الأجزاء</h3>'+
   '<div class="mt-inline-empty"><button type="button" class="mt-btn" id="mtCreateInline">إنشاء جدول مراجعة الأجزاء</button></div>';
  var cb=wrap.querySelector('#mtCreateInline');
  if(cb)cb.onclick=function(){
   inlineEnabled=true;inlineOpen=true;
   if(state.tracks[0])inlineOpenSet[state.tracks[0].id]=true;
   document.body.classList.remove('sheet-first');document.body.classList.add('settings-open');
   renderInline();
   var pn=document.getElementById('mtInlinePanel');if(pn)pn.scrollIntoView({behavior:'smooth',block:'start'});
  };
  return;
 }
 wrap.style.display='';
 /* جدول الحفظ الأساسي يفضل زي ما هو فوق، وجدول الأجزاء تحته كمان */
 wrap.innerHTML='<h3 class="mt-plan-title">جدول مراجعة الأجزاء</h3>'+renderPlan('مراجعة الأجزاء');
 wrap.querySelectorAll('[data-mark-btn]').forEach(function(b){
  b.addEventListener('click',function(){
   var k=b.dataset.markBtn;state.marks[k]=!state.marks[k];save();
   b.classList.toggle('on',!!state.marks[k]);b.textContent=state.marks[k]?'✓':'';
  });});
 wrap.querySelectorAll('[data-rating]').forEach(function(c){
  c.addEventListener('change',function(){
   state.ratings[c.dataset.rating]=c.value;save();
   var pr=c.parentNode.querySelector('.mt-rating-print');if(pr)pr.textContent=c.value;
  });});
 fitInlineSheet();requestAnimationFrame(fitInlineSheet);
}
function renderInline(){
 ensureInlineUI();
 var panel=document.getElementById('mtInlinePanel');
 if(panel){
  panel.style.display=inlineOpen?'':'none';
  if(inlineOpen){
   panel.innerHTML=state.tracks.map(function(t,i){return trackCard(t,i,!!inlineOpenSet[t.id]);}).join('');
   bindInline(panel);
  }
 }
 renderInlinePlan();
}
function bindInline(panel){
 panel.querySelectorAll('[data-toggle]').forEach(function(b){
  b.addEventListener('click',function(){
   var t=state.tracks[+b.dataset.toggle];
   inlineOpenSet[t.id]=!inlineOpenSet[t.id];renderInline();
  });
 });
 panel.querySelectorAll('[data-enabled]').forEach(function(sw){
  sw.addEventListener('change',function(){
   var t=state.tracks[+sw.dataset.enabled];
   t.enabled=sw.checked;inlineOpenSet[t.id]=true;save();renderInline();
  });
 });
 panel.querySelectorAll('.mt-track').forEach(function(card){
  var ti=+card.dataset.ti;
  card.querySelectorAll('[data-f]').forEach(function(inp){
   inp.addEventListener('change',function(){
    var f=inp.dataset.f,t=state.tracks[ti];
    if(f==='type')t.type=inp.value;
    else if(f==='mode')t.mode=inp.value;
    else if(f==='ajza')t.ajza=inp.value?+inp.value:null;
    else t[f]=inp.value?+inp.value:null;
    if(f==='fromJuz'&&t.toJuz&&t.fromJuz>t.toJuz)t.toJuz=t.fromJuz;
    if(f==='toJuz'&&t.fromJuz&&t.toJuz<t.fromJuz)t.fromJuz=t.toJuz;
    if(f==='surah')t.ayah=t.surah?Math.min(t.ayah||1,ayahCount(t.surah)):null;
    syncTrack(t);inlineOpenSet[t.id]=true;save();renderInline();
   });
  });
  card.querySelectorAll('[data-move]').forEach(function(b){
   b.addEventListener('click',function(){
    var j=ti+(+b.dataset.move);if(j<0||j>=state.tracks.length)return;
    var tmp=state.tracks[ti];state.tracks[ti]=state.tracks[j];state.tracks[j]=tmp;
    save();renderInline();
   });
  });
 });
}
/* الحفظ مع المشروع اليدوي نفسه: getData يضمّن مراجعة الأجزاء،
   وsetData يسترجعها عند فتح المشروع (شيخًا كان أو طالبًا). */
if(typeof window.getData==='function'&&typeof window.setData==='function'){
 var _mtGetData=window.getData,_mtSetData=window.setData;
 window.getData=function(){
  var d=_mtGetData();
  if(inlineEnabled)d.ajzaReview=inlineSnapshot();
  return d;
 };
 window.setData=function(d){
  _mtSetData(d);
  if(d&&d.ajzaReview&&d.ajzaReview.tracks){
   state=normalizeState(d.ajzaReview);
   inlineEnabled=true;save();
  }else if(!inlineForced){
   inlineEnabled=false;inlineOpen=false;
  }
  renderInline();
 };
}

function init(){
 var home=document.querySelector('[data-s="home"]');if(!home||document.getElementById('mtOpen'))return;
 var b=document.createElement('button');b.type='button';b.className='mt-btn';b.id='mtOpen';
 b.textContent='مسارات متعددة';
 b.onclick=open;
 var anchor=document.getElementById('btnNewProj');
 if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(b,anchor.nextSibling);else home.appendChild(b);
 ensureInlineUI();
 /* المشروع المسترجع عند الفتح: لو فيه مراجعة أجزاء تظهر تحت الجدول */
 try{
  var cur=JSON.parse(localStorage.getItem('masar_current_project_v1')||'null');
  var projs=JSON.parse(localStorage.getItem('masar_projects')||'[]');
  var cp=cur&&projs.find(function(x){return x.id===cur.id;});
  if(cp&&cp.data&&cp.data.ajzaReview&&cp.data.ajzaReview.tracks){
   state=normalizeState(cp.data.ajzaReview);
   inlineEnabled=true;renderInline();
  }
 }catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
function reloadFromStorage(){ state=def(); try{var s2=JSON.parse(localStorage.getItem(KEY)||'null'); if(s2&&s2.tracks&&s2.tracks.length)state=normalizeState(s2);}catch(e){} renderInline(); }
window.__masarMultitrack={reloadFromStorage:reloadFromStorage,plan:plan,open:open,renderInline:renderInline,showInline:showInline,hideInline:hideInline,snapshotIfPlan:snapshotIfPlan,hasPlan:hasPlan,normalizeState:normalizeState,state:function(){return state;},trackRange:trackRange,trackSummary:trackSummary};
})();
