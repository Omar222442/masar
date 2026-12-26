/* مسار العادي — ميزات v49: وضع التسميع، علامات وآخر موضع، تأجيل الدرس،
   مشاركة الجدول كصورة، خط أكبر وتباين أوضح. بدون أمثلة وبدون ورد يومي. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var ar=function(n){return String(n).replace(/\d/g,function(d){return "٠١٢٣٤٥٦٧٨٩"[d];});};
function toast(m){ if(window.showToast) window.showToast(m); }

/* ---------- خط أكبر وتباين أوضح ---------- */
var A11Y_KEY="masar_a11y_v1";
function loadA11y(){ try{return JSON.parse(localStorage.getItem(A11Y_KEY))||{};}catch(e){return {};} }
function applyA11y(){
  var a=loadA11y(), h=document.documentElement;
  h.classList.toggle("mf-font-big",a.font==="big");
  h.classList.toggle("mf-font-xbig",a.font==="xbig");
  h.classList.toggle("mf-contrast",!!a.contrast);
  var sel=$("mfFontSize"), tog=$("mfContrast");
  if(sel) sel.value=a.font||"normal";
  if(tog) tog.checked=!!a.contrast;
}
function saveA11y(patch){
  var a=loadA11y(); for(var k in patch)a[k]=patch[k];
  try{localStorage.setItem(A11Y_KEY,JSON.stringify(a));}catch(e){}
  applyA11y();
}
function addA11ySettings(){
  var settings=$("sectionSettings"); if(!settings||$("mfA11yGroup"))return;
  var g=document.createElement("div"); g.className="settings-group"; g.id="mfA11yGroup";
  g.innerHTML='<div class="settings-group-title">القراءة المريحة</div>'
   +'<div class="set-row"><span class="set-ic">🔠</span><div class="set-label">حجم خط التطبيق<span class="set-sub" style="display:block;font-size:.78rem;color:#7a6a52">كبّر الخط في كل الشاشات</span></div>'
   +'<select id="mfFontSize" aria-label="حجم خط التطبيق"><option value="normal">عادي</option><option value="big">كبير</option><option value="xbig">أكبر</option></select></div>'
   +'<div class="set-row"><span class="set-ic">◐</span><div class="set-label">تباين أوضح<span class="set-sub" style="display:block;font-size:.78rem;color:#7a6a52">نص أغمق وحدود أوضح على الخلفية العاجية</span></div>'
   +'<label class="switch"><input type="checkbox" id="mfContrast"><i></i></label></div>';
  var search=$("settingsSearchWrap");
  if(search&&search.parentNode===settings) settings.insertBefore(g,search.nextSibling);
  else settings.insertBefore(g,settings.firstChild);
  $("mfFontSize").addEventListener("change",function(){saveA11y({font:this.value});toast("تم ضبط حجم الخط");});
  $("mfContrast").addEventListener("change",function(){saveA11y({contrast:this.checked});toast(this.checked?"تم تفعيل التباين الأوضح":"تم إيقاف التباين الأوضح");});
  applyA11y();
}

/* ---------- المصحف: تسميع + علامات ---------- */
/* علامات الطالب معزولة برقم هويته على الجهاز المشترك؛ العادي/المعلم بالمفتاح العام */
function bmKey(){ try{ var st=JSON.parse(localStorage.getItem("masar_student_session_v1")||"null");
  if(window.MASAR_APP_MODE==="student"&&st&&st.nid) return "masar_bookmarks_stu_"+st.nid; }catch(e){}
  return "masar_bookmarks_v1"; }
function loadBookmarks(){ try{var v=JSON.parse(localStorage.getItem(bmKey()));return Array.isArray(v)?v:[];}catch(e){return [];} }
function saveBookmarks(v){ try{localStorage.setItem(bmKey(),JSON.stringify(v));}catch(e){} }
var tasmee={on:false,order:[],revealed:0};
function currentPage(){ return window.__masarMushafCurrent||parseInt(localStorage.getItem("masar_mushaf_last_page_v1"),10)||1; }
function ayahOrder(){
  var seen={},order=[];
  document.querySelectorAll("#mpView .mw[data-vk]").forEach(function(s){
    if(!seen[s.dataset.vk]){seen[s.dataset.vk]=1;order.push(s.dataset.vk);}
  });
  return order;
}
function paintTasmee(){
  var view=$("mpView"); if(!view)return;
  view.classList.toggle("tasmee-on",tasmee.on);
  var shown={}; tasmee.order.slice(0,tasmee.revealed).forEach(function(k){shown[k]=1;});
  view.querySelectorAll(".mw[data-vk]").forEach(function(s){
    s.classList.toggle("ayah-hidden",tasmee.on&&!shown[s.dataset.vk]);
  });
  var st=$("mfTasmeeStatus");
  if(st) st.textContent=tasmee.on
    ? ("ظهرت "+ar(tasmee.revealed)+" من "+ar(tasmee.order.length)+" آية في الصفحة — سمّع، ودوس «أظهر الآية التالية» أو دوس على الآية المخفية نفسها.")
    : "";
  var next=$("mfTasmeeNext");
  if(next) next.disabled=!tasmee.on||tasmee.revealed>=tasmee.order.length;
}
function startTasmee(){
  tasmee.on=true; tasmee.order=ayahOrder(); tasmee.revealed=0;
  var c=$("mfTasmeeControls"); if(c)c.classList.add("on");
  var b=$("mfTasmeeToggle"); if(b){b.classList.add("on");b.textContent="إنهاء وضع التسميع";}
  paintTasmee();
}
function stopTasmee(){
  tasmee.on=false; tasmee.revealed=tasmee.order.length;
  var c=$("mfTasmeeControls"); if(c)c.classList.remove("on");
  var b=$("mfTasmeeToggle"); if(b){b.classList.remove("on");b.textContent="وضع التسميع: إخفاء الآيات";}
  paintTasmee();
}
function renderBookmarks(){
  var wrap=$("mfBookmarkList"); if(!wrap)return;
  var list=loadBookmarks();
  if(!list.length){wrap.innerHTML='<div class="mf-status">لا توجد علامات محفوظة بعد.</div>';return;}
  wrap.innerHTML="";
  list.forEach(function(bm,i){
    var chip=document.createElement("span"); chip.className="mf-chip";
    var go=document.createElement("button"); go.type="button"; go.className="mf-chip";
    go.style.border="none"; go.style.background="transparent"; go.style.padding="0";
    go.textContent="🔖 صفحة "+ar(bm.page)+(bm.label?" — "+bm.label:"");
    go.addEventListener("click",function(){ var f=window.showMushafPage||window.__masarShowMushafPage; if(f)f(bm.page); });
    var x=document.createElement("button"); x.type="button"; x.className="mf-x"; x.textContent="✕";
    x.setAttribute("aria-label","حذف العلامة");
    x.addEventListener("click",function(ev){ev.stopPropagation();
      var v=loadBookmarks(); v.splice(i,1); saveBookmarks(v); renderBookmarks(); toast("تم حذف العلامة");});
    chip.appendChild(go); chip.appendChild(x); wrap.appendChild(chip);
  });
}
function addMushafTools(){
  var card=$("mushafPageCard"); if(!card||$("mfMushafTools"))return;
  var box=document.createElement("div"); box.id="mfMushafTools";
  box.innerHTML=
    '<div class="mf-bar"><button type="button" class="mf-btn" id="mfTasmeeToggle">وضع التسميع: إخفاء الآيات</button></div>'
   +'<div class="mf-bar mf-tasmee-controls" id="mfTasmeeControls">'
   +'<button type="button" class="mf-btn" id="mfTasmeeNext">أظهر الآية التالية</button>'
   +'<button type="button" class="mf-btn" id="mfTasmeeAll">أظهر الكل</button>'
   +'<button type="button" class="mf-btn" id="mfTasmeeReset">إخفاء من الأول</button></div>'
   +'<div class="mf-status" id="mfTasmeeStatus" role="status"></div>'
   +'<div class="mf-panel"><h4>علاماتي</h4>'
   +'<div class="mf-status" id="mfLastPos"></div>'
   +'<div class="mf-bar"><button type="button" class="mf-btn" id="mfAddBookmark">أضف علامة عند هذه الصفحة</button></div>'
   +'<div class="mf-chips" id="mfBookmarkList"></div></div>';
  var view=$("mpView");
  if(view&&view.parentNode===card) card.insertBefore(box,view.nextSibling);
  else card.appendChild(box);
  $("mfTasmeeToggle").addEventListener("click",function(){ tasmee.on?stopTasmee():startTasmee(); });
  $("mfTasmeeNext").addEventListener("click",function(){
    if(tasmee.revealed<tasmee.order.length){tasmee.revealed++;paintTasmee();}
  });
  $("mfTasmeeAll").addEventListener("click",function(){tasmee.revealed=tasmee.order.length;paintTasmee();});
  $("mfTasmeeReset").addEventListener("click",function(){tasmee.revealed=0;paintTasmee();});
  $("mpView").addEventListener("click",function(e){
    if(!tasmee.on)return;
    var s=e.target.closest(".mw[data-vk]"); if(!s)return;
    var idx=tasmee.order.indexOf(s.dataset.vk);
    if(idx>=tasmee.revealed){tasmee.revealed=idx+1;paintTasmee();}
  });
  $("mfAddBookmark").addEventListener("click",function(){
    var page=currentPage(), list=loadBookmarks();
    if(list.some(function(b){return b.page===page;})){toast("فيه علامة محفوظة عند الصفحة دي بالفعل");return;}
    var title=($("mpSurahTitle")||{}).textContent||"";
    list.push({page:page,label:title,at:new Date().toISOString()});
    list.sort(function(a,b){return a.page-b.page;});
    saveBookmarks(list); renderBookmarks();
    toast("تمت إضافة علامة عند صفحة "+ar(page));
  });
  renderBookmarks(); updateLastPos();
}
function updateLastPos(){
  var el=$("mfLastPos"); if(!el)return;
  el.textContent="آخر موضع محفوظ تلقائيًا: صفحة "+ar(currentPage())+" — التطبيق هيفتح المصحف عليها.";
}
window.addEventListener("masar:mushaf-page",function(){
  updateLastPos();
  if(tasmee.on){tasmee.order=[];tasmee.revealed=0;}
});
window.addEventListener("masar:mushaf-drawn",function(){
  if(tasmee.on){tasmee.order=ayahOrder();tasmee.revealed=0;paintTasmee();}
});

/* ---------- تأجيل الدرس + مشاركة الجدول ---------- */
function dayLabel(i){
  var rows=(window.__masarSheetData&&window.__masarSheetData.rows)||[];
  var r=rows[i];
  return "اليوم "+ar(i+1)+(r?(" — "+r.dayName+" "+r.dateLabel):"");
}
function renderPostponePanel(){
  var list=$("mfPostponedList"), sel=$("mfPostponeDay"); if(!list||!sel)return;
  var postponed=window.__masarPostpone?window.__masarPostpone.list():[];
  sel.innerHTML="";
  for(var i=0;i<20;i++){
    if(postponed.indexOf(i)>=0)continue;
    var o=document.createElement("option"); o.value=i; o.textContent=dayLabel(i); sel.appendChild(o);
  }
  if(!postponed.length){list.innerHTML='<div class="mf-status">لا توجد أيام مؤجلة في هذا الجدول.</div>';return;}
  list.innerHTML="";
  postponed.forEach(function(d){
    var chip=document.createElement("span"); chip.className="mf-chip";
    chip.appendChild(document.createTextNode("⏭️ "+dayLabel(d)+" — غياب مؤجل"));
    var x=document.createElement("button"); x.type="button"; x.className="mf-x"; x.textContent="إلغاء التأجيل";
    x.addEventListener("click",function(){
      if(window.__masarPostpone.remove(d)){renderPostponePanel();toast("تم إلغاء التأجيل ورجع الجدول زي ما كان");}
    });
    chip.appendChild(x); list.appendChild(chip);
  });
}
function addEditorTools(){
  var tb=document.querySelector(".preview-toolbar"); if(!tb||$("mfShareBtn"))return;
  var share=document.createElement("button");
  share.type="button"; share.id="mfShareBtn"; share.className="btn btn-primary";
  share.textContent="📤 مشاركة الجدول كصورة";
  share.addEventListener("click",shareSheet);
  var img=$("btnSaveImageToolbar");
  if(img&&img.parentNode===tb) tb.insertBefore(share,img.nextSibling); else tb.appendChild(share);

  var post=document.createElement("button");
  post.type="button"; post.id="mfPostponeBtn"; post.className="btn btn-light";
  post.textContent="⏭️ تأجيل درس (غياب)";
  tb.appendChild(post);

  var panel=document.createElement("div");
  panel.className="mf-panel"; panel.id="mfPostponePanel"; panel.style.display="none";
  panel.innerHTML='<h4>تأجيل درس عند الغياب</h4>'
   +'<div class="mf-status">اختار يوم الغياب: هيتكتب مكانه «غياب — مؤجل»، وكل الدروس اللي بعده هتترحّل يوم، وآخر درس هيظهر تحت الجدول للجدول التالي. الصح والتقييم بيترحّلوا مع دروسهم.</div>'
   +'<select class="mf-select" id="mfPostponeDay" aria-label="يوم الغياب"></select>'
   +'<div class="mf-bar"><button type="button" class="mf-btn on" id="mfPostponeConfirm">تأجيل هذا اليوم وترحيل الجدول</button></div>'
   +'<div class="mf-chips" id="mfPostponedList"></div>';
  tb.parentNode.insertBefore(panel,tb.nextSibling);
  post.addEventListener("click",function(){
    var open=panel.style.display!=="none";
    panel.style.display=open?"none":"block";
    if(!open)renderPostponePanel();
  });
  $("mfPostponeConfirm").addEventListener("click",function(){
    var d=parseInt($("mfPostponeDay").value,10);
    if(window.__masarPostpone&&window.__masarPostpone.add(d)){
      renderPostponePanel(); toast("تم تأجيل "+dayLabel(d)+" وترحيل باقي الجدول");
    } else toast("تعذّر تأجيل هذا اليوم");
  });
}
async function shareSheet(){
  var btn=$("mfShareBtn"); if(btn)btn.disabled=true;
  try{
    if(!window.__masarSaveButtons)throw new Error("أداة الصورة غير جاهزة");
    var mt=document.querySelector("#mtOverlay .mt-sheet");
    var sheet=mt||$("sheetFrame");
    var canShareFiles=!!(navigator.share&&navigator.canShare);
    if(canShareFiles){
      var r=await window.__masarSaveButtons.image(sheet,null,null,{shareOnly:true});
      var file=new File([r.blob],r.fileName,{type:"image/png"});
      if(navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:"جدول مسار",text:"جدول الحفظ والمراجعة من تطبيق مسار"});
        toast("تمت مشاركة صورة الجدول");
        return;
      }
    }
    /* لا توجد مشاركة ملفات هنا (مثلًا داخل التطبيق): نحفظ الصورة في المعرض
       ليشاركها المستخدم من هناك، ونقول ذلك بوضوح. */
    await window.__masarSaveButtons.image(sheet);
    toast("المشاركة المباشرة غير متاحة هنا — اتحفظت الصورة، شاركها من المعرض أو التنزيلات");
  }catch(e){
    if(e&&e.name==="AbortError")return;
    console.error(e); toast("تعذّرت مشاركة الصورة، جرّب «حفظ كصورة»");
  }finally{ if(btn)btn.disabled=false; }
}

function init(){ applyA11y(); addA11ySettings(); addMushafTools(); addEditorTools(); }
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
window.__masarFeatures={tasmee:function(){return {on:tasmee.on,order:tasmee.order.slice(),revealed:tasmee.revealed};},
  bookmarks:loadBookmarks,applyA11y:applyA11y,renderPostponePanel:renderPostponePanel,shareSheet:shareSheet};
})();
