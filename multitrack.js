(function(){
"use strict";
var KEY='masar_multitrack_v1';
var TYPES=['حفظ','مراجعة','ورد إضافي'];
var JUZ=[1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
function applyJuz(t){var a=+t.fromJuz,b=+t.toJuz;if(!a||!b)return;if(b<a){var x=a;a=b;b=x;t.fromJuz=a;t.toJuz=b;}var sp=JUZ[a-1],ep=(b<30?JUZ[b]-1:604);var e=(typeof MUSHAF_1441_PAGES!=='undefined')?MUSHAF_1441_PAGES[sp]:null;if(e){t.surah=e[0];t.ayah=e[1];}t.ajza=Math.round(((ep-sp+1)/20)*100)/100;}
function def(){return {tracks:[
 {id:'t-hifz',type:'حفظ',surah:2,ayah:1,ajza:2,days:3},
 {id:'t-review',type:'مراجعة',surah:4,ayah:1,ajza:1,days:4},
 {id:'t-wird',type:'ورد إضافي',surah:88,ayah:1,ajza:0.5,days:4}],
 marks:{},ratings:{}};}
var state=def();
try{var s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.tracks)state=s;}catch(e){}
// Stable per-track ids: marks/ratings keyed by track id, not priority index,
// so reordering tracks keeps each track's checks/ratings. Migrate old keys.
(function(){
 var changed=false;
 state.tracks.forEach(function(t,i){ if(!t.id){ t.id='t'+Date.now().toString(36)+'-'+i+'-'+Math.random().toString(36).slice(2,7); changed=true; } });
 ['marks','ratings'].forEach(function(field){
  var src=state[field]||{},out={};
  Object.keys(src).forEach(function(k){
   var m=k.match(/^(\d+)-(\d+)$/);
   if(m&&state.tracks[+m[2]]) out[m[1]+'-'+state.tracks[+m[2]].id]=src[k];
   else out[k]=src[k];
  });
  if(JSON.stringify(out)!==JSON.stringify(src)) changed=true;
  state[field]=out;
 });
 if(changed) save();
})();
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
function surahName(n){var m=(typeof MUSHAF_SURAHS_META!=='undefined')?MUSHAF_SURAHS_META[n-1]:null;return m?m[0]:('سورة '+n);}
function startPage(surah,ayah){
 if(typeof MUSHAF_1441_PAGES!=='undefined'){
  for(var p=1;p<=604;p++){var e=MUSHAF_1441_PAGES[p];if(!e)continue;
   if(e[2]===surah&&ayah<=e[3]&&(e[0]!==surah||ayah>=e[1]))return p;
   if(e[0]===surah&&ayah>=e[1]&&(e[2]!==surah||ayah<=e[3]))return p;}
 }
 var m=MUSHAF_SURAHS_META[surah-1];return m?m[1]:1;
}
function pageLabel(p,last){
 p=Math.max(1,Math.min(604,p));var e=MUSHAF_1441_PAGES[p];
 if(!e)return 'ص '+p;
 return last?(surahName(e[2])+' '+e[3]):(surahName(e[0])+' '+e[1]);
}
function plan(){
 var total=Math.max.apply(null,state.tracks.map(function(t){return +t.days||1;}));
 var days=[];
 for(var d=1;d<=total;d++){
  var items=[];
  state.tracks.forEach(function(t,ti){
   if(d>+t.days)return;
   var faces=Math.round((+t.ajza||0)*20);
   var from=Math.round(faces*(d-1)/t.days),to=Math.round(faces*d/t.days);
   var sp=startPage(+t.surah,+t.ayah||1);
   items.push({ti:ti,id:t.id,type:t.type,faces:to-from,
     range:(from===0?(surahName(+t.surah)+' '+(+t.ayah||1)):pageLabel(sp+from,false))+' ← '+pageLabel(sp+to-1,true),
     pages:'ص '+(sp+from)+'–'+(sp+to-1)});
  });
  days.push({day:d,items:items});
 }
 return days;
}
function esc(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function juzOpts(sel){var o='';for(var n=1;n<=30;n++)o+='<option value="'+n+'"'+(n===+sel?' selected':'')+'>الجزء '+n+'</option>';return o;}
function trackCard(t,i){
 var opts='';for(var n=1;n<=114;n++)opts+='<option value="'+n+'"'+(n===+t.surah?' selected':'')+'>'+n+'. '+esc(surahName(n))+'</option>';
 var types=TYPES.map(function(x){return '<option'+(x===t.type?' selected':'')+'>'+x+'</option>';}).join('');
 return '<div class="mt-track" data-ti="'+i+'"><h3>الأولوية '+(i+1)+' — '+esc(t.type)+'</h3>'+
 '<div class="mt-grid">'+
 '<label>نوع المسار<select data-f="type">'+types+'</select></label>'+
 '<label>يبدأ من سورة<select data-f="surah">'+opts+'</select></label>'+
 '<label>من آية<input type="number" min="1" data-f="ayah" value="'+t.ayah+'"></label>'+
 (t.type==='مراجعة'?'<label>مراجعة من جزء<select data-f="fromJuz"><option value="">— اختر —</option>'+juzOpts(t.fromJuz)+'</select></label><label>إلى جزء<select data-f="toJuz"><option value="">— اختر —</option>'+juzOpts(t.toJuz)+'</select></label>':'')+
 '<label>الهدف (أجزاء)<input type="number" min="0.25" step="0.25" data-f="ajza" value="'+t.ajza+'"></label>'+
 '<label>في كام يوم؟<input type="number" min="1" step="1" data-f="days" value="'+t.days+'"></label>'+
 '<label>ترتيب الأولوية<span class="mt-prio"><button type="button" data-move="-1">↑ قدّمه</button><button type="button" data-move="1">↓ أخّره</button></span></label>'+
 '</div><p class="mt-note">نصيب اليوم: '+(((+t.ajza*20)/(+t.days||1)).toFixed(1))+' وجه تقريبًا. غيّر الأجزاء أو الأيام والخطة تتعدل.</p></div>';
}
function renderPlan(){
 var days=plan();
 return days.map(function(d){
  return '<div class="mt-day"><h3>اليوم '+d.day+'</h3>'+d.items.map(function(it,idx){
   var k=d.day+'-'+it.id;
   var r=state.ratings[k]||'';
   var ropts=['','ممتاز','جيد جدًا','جيد','يُعاد'].map(function(x){return '<option value="'+x+'"'+(x===r?' selected':'')+'>'+(x||'التقييم')+'</option>';}).join('');
   return '<div class="mt-item"><div class="mt-item-main"><span class="mt-num">'+(idx+1)+'</span>'+
   '<div class="mt-item-text"><b>'+esc(it.type)+':</b> '+esc(it.range)+
   '<span class="mt-meta">'+it.faces+' وجه، '+it.pages+'</span></div></div>'+
   '<div class="mt-controls"><label class="mt-check"><input type="checkbox" data-mark="'+k+'"'+(state.marks[k]?' checked':'')+'> صح</label>'+
   '<select data-rating="'+k+'" aria-label="التقييم">'+ropts+'</select></div></div>';
  }).join('')+'</div>';
 }).join('');
}
function open(){
 var ov=document.createElement('div');ov.className='mt-overlay';ov.id='mtOverlay';
 ov.innerHTML='<div class="mt-wrap"><div class="mt-head"><h2>مسارات متعددة</h2><button class="mt-close" id="mtClose">رجوع</button></div>'+
 '<p class="mt-note">حفظ ومراجعة وورد في جدول واحد، مرتّبين بالأولوية ١،٢،٣. حدّد لكل مسار مكانه وهدفه بالأجزاء وعدد الأيام.</p>'+
 '<div id="mtTracks"></div>'+
 '<div class="mt-actions"><button class="mt-ex" id="mtExample">المثال الجاهز</button><button class="mt-gen" id="mtGen">اعمل الجدول كامل</button></div>'+
 '<div id="mtPlan"></div></div>';
 document.body.appendChild(ov);
 function drawTracks(){ov.querySelector('#mtTracks').innerHTML=state.tracks.map(trackCard).join('');bind();}
 function drawPlan(){ov.querySelector('#mtPlan').innerHTML=renderPlan();bindPlan();}
 function bind(){
  ov.querySelectorAll('.mt-track').forEach(function(card){
   var ti=+card.dataset.ti;
   card.querySelectorAll('[data-f]').forEach(function(inp){
    inp.addEventListener('change',function(){
     var f=inp.dataset.f;
     state.tracks[ti][f]=(f==='type')?inp.value:(inp.value===''?null:(+inp.value||1));if(f==='fromJuz'||f==='toJuz')applyJuz(state.tracks[ti]);
     save();drawTracks();drawPlan();
    });
   });
   card.querySelectorAll('[data-move]').forEach(function(b){
    b.addEventListener('click',function(){
     var j=ti+(+b.dataset.move);if(j<0||j>=state.tracks.length)return;
     var tmp=state.tracks[ti];state.tracks[ti]=state.tracks[j];state.tracks[j]=tmp;
     save();drawTracks();drawPlan();
    });
   });
  });
 }
 function bindPlan(){
  ov.querySelectorAll('[data-mark]').forEach(function(c){c.addEventListener('change',function(){state.marks[c.dataset.mark]=c.checked;save();});});
  ov.querySelectorAll('[data-rating]').forEach(function(c){c.addEventListener('change',function(){state.ratings[c.dataset.rating]=c.value;save();});});
 }
 ov.querySelector('#mtClose').onclick=function(){ov.remove();};
 ov.querySelector('#mtExample').onclick=function(){state=def();save();drawTracks();drawPlan();};
 ov.querySelector('#mtGen').onclick=function(){save();drawPlan();ov.querySelector('#mtPlan').scrollIntoView({behavior:'smooth'});};
 drawTracks();drawPlan();
}
function init(){
 var home=document.querySelector('[data-s="home"]');if(!home||document.getElementById('mtOpen'))return;
 var b=document.createElement('button');b.type='button';b.className='mt-btn';b.id='mtOpen';
 b.textContent='مسارات متعددة: حفظ + مراجعة + ورد في جدول واحد';
 b.onclick=open;
 var anchor=document.getElementById('btnNewProj');
 if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(b,anchor.nextSibling);else home.appendChild(b);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
window.__masarMultitrack={plan:plan,state:function(){return state;}};
})();
