/* Masar TEST layouts v2 — faithful full-page layouts, experimental copy only.
   Each layout is drawn with real HTML/CSS/SVG from the 20 schedule rows,
   matching its preview's structure (not generic cards, not static images). */
(function(){
const NAMES=["الكلاسيكي (الأصلي)","الخط الزمني العمودي","بطاقات الأيام","التقويم الشهري","القوسي بعمود جانبي","المسار المتعرج","حلقات الأسابيع","أعمدة الأسابيع","المخطوطة","شجرة النمو","سلّم الدرجات","قطار الأسابيع","مسبحة الأيام","نهر الوادي","خريطة الكنز","منارات الأسابيع","الكتاب المفتوح"];
const SUBS={5:"المسار المتعرج",6:"حلقات الأسابيع",9:"كل ورقة يوم، والشجرة تكبر مع حفظك",11:"قطار الأسابيع، كل عربة يوم",13:"نهر الوادي",14:"خريطة الكنز",15:"منارات الأسابيع",16:"الكتاب المفتوح"};
const FOOT={1:"«خيركم من تعلّم القرآن وعلّمه»",5:"كل محطة يوم — امشِ على المسار حتى الختام",6:"أغلق حلقة كل أسبوع بإتمام أيامه الخمسة",9:"ابدأ من الأوراق اللي تحت واطلع لفوق، ورقة بعد ورقة",10:"درجة كل يوم، ومن يواصل يصل إلى الراية",11:"اركب من أول عربة، وكل أسبوع قطار جديد",12:"عدّ الحبات واحدة واحدة لحد ما تخلص المسبحة",13:"يتدفق الحفظ يومًا بعد يوم حتى يصل إلى المصبّ",14:"الكنز في آخر الطريق: إتمام الحفظ والمراجعة",15:"كل أسبوع منارة تهديك إلى الذي بعده",16:"افتح المصحف كل يوم، واقلب صفحة بعد صفحة"};
const WNAME=["الأول","الثاني","الثالث","الرابع"];
let cur=parseInt(localStorage.getItem('masar_test_layout')||'0',10)||0;
if(cur>0){cur=0;localStorage.setItem('masar_test_layout','0');} /* all 16 layouts coming soon; classic only */
const esc=s=>String(s||'').replace(/\s+/g,' ').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ar=n=>String(n).replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);

function extract(){
  /* Primary source: the exact rows app.js used to build the classic sheet
     (window.__masarSheetData). Never re-parse DOM text when this exists —
     DOM extraction is what produced «—» حفظ/تثبيت and mangled ranges. */
  const HIJRI=['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة'];
  const GREG=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const fmtDate=(label,isH)=>{
    const m=String(label||'').match(/(\d+)\s*\/\s*(\d+)/);
    if(!m) return String(label||'');
    const mon=(isH?HIJRI:GREG)[+m[1]-1]||'';
    return ar(m[2])+(mon?' '+mon:'');
  };
  const src=window.__masarSheetData;
  if(src&&!src.blank&&Array.isArray(src.rows)&&src.rows.length){
    const meta=Object.assign({student:'',teacher:'',project:'',complex:'',halaqah:'',from:'',to:''},src.meta||{});
    if(meta.teacher&&!/^المعلم/.test(meta.teacher)) meta.teacher='المعلم: '+meta.teacher;
    const isH=/هـ/.test(meta.from);
    const rows=src.rows.map((r,i)=>({
      n:i+1, day:r.dayName||'', date:fmtDate(r.dateLabel,isH),
      nw:(r.newText||'').trim(), mn:(r.minorText||'').trim(), mj:(r.majorText||'').trim()
    }));
    return {rows,meta};
  }
  if(src&&src.blank) return null; /* blank template: keep classic blank sheet */
  /* Fallback (older cached app.js): read only .cell-text, by exact class. */
  const f=document.getElementById('sheetFrame');
  const t=f&&f.querySelector('table.schedule'); if(!t) return null;
  const cell=(tr,c)=>{const td=tr.querySelector('td.'+c); if(!td) return '';
    const s=td.querySelector('.cell-text'); return (s?s.textContent:td.textContent).trim();};
  const rows=[...t.querySelectorAll('tbody tr:not(.week-row)')].map((tr,i)=>({
    n:i+1, day:cell(tr,'col-day'), date:cell(tr,'col-date'),
    nw:cell(tr,'col-new'), mn:cell(tr,'col-minor'), mj:cell(tr,'col-major')
  }));
  if(!rows.length||rows.every(r=>!r.nw&&!r.mn&&!r.mj)) return null;
  const txt=s=>{const e=f.querySelector(s);return e?e.textContent.trim():''};
  const subs=[...f.querySelectorAll('.header-left .header-sub')].map(e=>e.textContent.trim());
  const meta={
    student:txt('.student-name'), teacher:txt('.teacher-name'),
    project:txt('.header-project-name'), complex:txt('.header-right .header-title-main'),
    halaqah:txt('.header-right .header-sub'),
    from:subs[0]||'', to:subs[1]||''
  };
  const isH=/هـ/.test(meta.from);
  rows.forEach(r=>{r.date=fmtDate(r.date,isH);});
  return {rows,meta};
}
/* ---- small building blocks ---- */
const L=(label,v,chk)=>v?`<div class="d-line${v.length>20?' long':''}"><b>${label}:</b><span>${esc(v)}</span>${chk?'<i class="d-chk"></i>':''}</div>`:'';
const lines=(r,chk)=>L('حفظ',r.nw,chk)+L('تثبيت',r.mn,chk)+L('مراجعة',r.mj,chk);
const num=(r,cls)=>`<span class="d-num ${cls||''}">${ar(r.n)}</span>`;
const wk=(rows,w)=>rows.slice(w*5,w*5+5);
const snake=(rows)=>[0,1,2,3].map(w=>w%2?[...wk(rows,w)].reverse():wk(rows,w));

function shell(n,meta,body,opts){
  opts=opts||{};
  const sub=[meta.halaqah||meta.complex,meta.project,meta.student&&meta.student!=='اسم الطالب'?('الطالب: '+meta.student):'',(meta.from||meta.to)?(meta.from+' '+meta.to).trim():''].filter(Boolean).join('  -  ');
  return `<div class="lx-sheet lx-${n}" data-layout="${n}">
    ${opts.noHead?'':`<header class="lx-head">
      <h2>${n===1?'مسار الحفظ والمراجعة':'جدول الحفظ والمراجعة'}</h2>
      ${sub?`<p class="lx-sub">${esc(sub)}</p>`:''}
      <div class="lx-rule"><i></i></div>
      ${SUBS[n]?`<div class="lx-layout-name">${SUBS[n]}</div>`:''}
    </header>`}
    <div class="lx-body">${body}</div>
    <footer class="lx-foot">${FOOT[n]||'«خيركم من تعلّم القرآن وعلّمه» رواه البخاري'}</footer>
  </div>`;
}

/* 1 — vertical timeline: rail on the right, numbered circles, 3 beige capsules */
function b1(rows){
  return `<div class="tl">${rows.map(r=>`<div class="tl-row">
    <div class="tl-day">${num(r)}<div><b>${esc(r.day)}</b><small>${esc(r.date)}</small></div></div>
    ${[['حفظ',r.nw],['تثبيت',r.mn],['مراجعة',r.mj]].map(([l,v])=>`<div class="tl-cap"><b>${l}</b><span>${esc(v||'—')}</span></div>`).join('')}
  </div>`).join('')}</div>`;
}
/* 2 — day cards 4x5, brown header strip, checkboxes */
function b2(rows){
  return `<div class="cards">${rows.map(r=>`<div class="card">
    <div class="card-h"><span>${esc(r.day)} ${ar(r.n)}</span><small>${esc(r.date)}</small></div>
    ${lines(r,true)}</div>`).join('')}</div>`;
}
/* 3 — monthly calendar: weekday columns, week rows, gold date circles */
function b3(rows){
  const days=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'];
  return `<div class="cal"><div class="cal-head">${days.map(d=>`<span>${d}</span>`).join('')}</div>
  ${rows.map(r=>`<div class="cal-cell"><div class="cal-top">${num(r,'gold')}<small>${esc(r.date)}</small></div>${lines(r)}<div class="cal-eval"><i></i><i></i><i></i></div></div>`).join('')}</div>`;
}
/* 4 — arch banner + dark side column + week-grouped rows */
function b4(rows,meta){
  const side=[['الطالب',meta.student],['المعلم',(meta.teacher||'').replace(/^المعلم:\s*/,'')],['البداية',meta.from.replace(/^من\s*/,'')],['النهاية',meta.to.replace(/^إلى\s*/,'')],['الحفظ اليومي',rows[0].nw],['الهدف','إتمام الجدول كاملًا']];
  return `<div class="arch-banner">جدول الحفظ والمراجعة<small>${esc(meta.halaqah||meta.complex||'')}</small></div>
  <div class="arch-wrap"><aside class="arch-side">${side.map(([k,v])=>`<div><b>${k}</b><span>${esc(v||'—')}</span></div>`).join('')}<div class="arch-studio">استوديو مِشكاة</div></aside>
  <div class="arch-main">${[0,1,2,3].map(w=>`<div class="arch-week">الأسبوع ${WNAME[w]}</div>`+wk(rows,w).map(r=>`<div class="arch-row"><span class="arch-day">${esc(r.day)} ${ar(r.n)}</span><span>${esc(r.nw)}</span><span>${esc(r.mn)}</span><span>${esc(r.mj)}</span><i class="d-chk"></i></div>`).join('')).join('')}</div></div>`;
}
/* 5 — winding path: snake stations, brown circles on a connected path */
function b5(rows){
  return `<div class="wind">${snake(rows).map((g,w)=>`<div class="wind-row${w%2?' rev':''}">${g.map(r=>`<div class="wind-st">${num(r,'brown big')}<div class="wind-card">${lines(r)}</div></div>`).join('')}</div>`).join('')}</div>`;
}
/* 6 — week rings: 4 big double rings, brown centre, 5 ovals around */
function b6(rows){
  const pos=[[50,9],[84,40],[71,85],[29,85],[16,40]];
  return `<div class="rings">${[0,1,2,3].map(w=>`<div class="ring"><div class="ring-c">الأسبوع<b>${WNAME[w]}</b></div>${wk(rows,w).map((r,i)=>`<div class="ring-oval" style="left:${pos[i][0]}%;top:${pos[i][1]}%"><b>${esc(r.day)} ${esc(r.date)}</b>${lines(r)}</div>`).join('')}</div>`).join('')}</div>`;
}
/* 7 — weekly columns */
function b7(rows){
  return `<div class="cols">${[0,1,2,3].map(w=>`<div class="col"><div class="col-h">الأسبوع ${WNAME[w]}</div>${wk(rows,w).map(r=>`<div class="col-cell"><div class="col-top">${num(r,'gold sm')}<b>${esc(r.day)}</b><small>${esc(r.date)}</small></div>${lines(r)}</div>`).join('')}</div>`).join('')}</div>`;
}
/* 8 — manuscript scroll */
function b8(rows){
  return `<div class="scroll"><div class="scroll-edge right"></div><div class="scroll-edge left"></div>
  <div class="scroll-in"><div class="basmala">بسم الله الرحمن الرحيم</div>
  <div class="scroll-cols"><span>اليوم</span><span>الحفظ</span><span>التثبيت</span><span>المراجعة</span></div>
  ${[0,1,2,3].map(w=>wk(rows,w).map(r=>`<div class="scroll-row"><span><b>${esc(r.day)} ${ar(r.n)}</b><small>${esc(r.date)}</small></span><span>${esc(r.nw)}</span><span>${esc(r.mn)}</span><span>${esc(r.mj)}</span></div>`).join('')+(w<3?'<div class="scroll-sep">✦ ✦ ✦</div>':'')).join('')}
  </div></div>`;
}

/* 9 — growth tree: branches per week (week 4 on top), green leaf ellipses, trunk */
function b9(rows){
  const branch=w=>`<div class="tree-branch"><div class="tree-wname">الأسبوع ${WNAME[w]}</div>
    <div class="tree-leaves">${wk(rows,w).map(r=>`<div class="leaf">${num(r,'gold sm')}${lines(r)}</div>`).join('')}</div>
    <svg class="tree-limb" viewBox="0 0 700 26" preserveAspectRatio="none"><path d="M350 24 C 260 8, 140 4, 20 10 M350 24 C 440 8, 560 4, 680 10" fill="none" stroke="#6b4423" stroke-width="5" stroke-linecap="round"/></svg></div>`;
  return `<div class="tree">${[3,2,1,0].map(branch).join('')}
    <svg class="tree-trunk" viewBox="0 0 200 150"><path d="M92 0 L108 0 L122 150 L78 150 Z" fill="#6b4423"/><ellipse cx="100" cy="146" rx="98" ry="10" fill="#e7d9b8"/></svg></div>`;
}
/* 10 — staircase: two ascending flights with flags */
function b10(rows){
  const flight=(g,label)=>`<div class="stair-col"><div class="stair-flag">⚑</div><div class="stair-steps">${[...g].reverse().map((r,i)=>`<div class="step" style="margin-inline-start:${(9-i)*7}px">${num(r,'gold sm')}<div><b>${esc(r.day)} ${ar(r.n)}</b>${lines(r)}</div></div>`).join('')}</div><div class="stair-label">${label}</div></div>`;
  return `<div class="stairs">${flight(rows.slice(0,10),'الدرجات ١ - ١٠')}${flight(rows.slice(10,20),'الدرجات ١١ - ٢٠')}</div>`;
}
/* 11 — week trains: locomotive + 5 wagons on rails */
const LOCO=`<svg class="loco" viewBox="0 0 120 110"><rect x="58" y="6" width="34" height="26" rx="3" fill="#8a6a34"/><rect x="66" y="14" width="18" height="12" fill="#f3e8cf"/><path d="M14 96 L14 52 Q14 42 26 42 L104 42 Q114 42 114 54 L114 96 Z" fill="#4a2c14"/><rect x="24" y="54" width="80" height="26" rx="4" fill="#c9a227"/><circle cx="34" cy="100" r="9" fill="#3a2a18"/><circle cx="94" cy="100" r="9" fill="#3a2a18"/></svg>`;
function b11(rows){
  return `<div class="trains">${[0,1,2,3].map(w=>`<div class="train-wname">الأسبوع ${WNAME[w]}</div>
    <div class="train">${LOCO}${wk(rows,w).map(r=>`<div class="wagon"><div class="wagon-h">${num(r,'gold sm')}<b>${esc(r.day)}</b></div>${lines(r)}<div class="wheels"><i></i><i></i></div></div>`).join('')}</div>`).join('')}</div>`;
}
/* 12 — misbaha: brown beads on a golden string, tassel */
function b12(rows){
  return `<div class="misbaha">${[0,1,2,3].map(w=>`<div class="mis-row"><span class="mis-wname">الأسبوع ${WNAME[w]}</span><div class="mis-beads">${wk(rows,w).map(r=>`<div class="bead">${num(r,'gold sm')}${lines(r)}</div>`).join('')}</div></div>`).join('')}
  <div class="tassel"></div></div>`;
}
/* 13 — river valley: wavy week bands, gold pin markers, flow arrow */
function b13(rows){
  return `<div class="river">${[0,1,2,3].map(w=>`<div class="river-band">
    <div class="river-top"><b>الأسبوع ${WNAME[w]}</b><span class="river-flow">مجرى النهر ⟵</span></div>
    <div class="river-cards">${wk(rows,w).map(r=>`<div class="river-card"><span class="pin">${ar(r.n)}</span><b>${esc(r.day)} ${esc(r.date)}</b>${lines(r)}</div>`).join('')}</div>
  </div>`).join('')}</div>`;
}
/* 14 — treasure map: parchment, compass, mountains, dashed path, X */
const COMPASS=`<svg class="compass" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#fff8e6" stroke="#a97c14" stroke-width="2"/><path d="M40 6 L47 33 L74 40 L47 47 L40 74 L33 47 L6 40 L33 33 Z" fill="#5b3a1e"/><circle cx="40" cy="40" r="5" fill="#c9a227"/></svg>`;
function b14(rows){
  return `<div class="treasure"><div class="treasure-top"><span class="treasure-hint">اتبع الخط المتقطع من محطة إلى محطة</span><span class="mountains">▲▲</span><span class="compass-box"><b>شمال</b>${COMPASS}<small>البوصلة</small></span></div>
  ${snake(rows).map((g,w)=>`<div class="treasure-row"><span class="treasure-wname">الأسبوع ${WNAME[w]}</span>${g.map(r=>`<div class="treasure-card"><span class="pin brown">${ar(r.n)}</span><b>${esc(r.day)} ${esc(r.date)}</b>${lines(r)}</div>`).join('')}</div>`).join('')}
  <div class="treasure-x">✕</div></div>`;
}
/* 15 — lighthouses: 4 towers with domes, arched cells, brown bases */
const DOME=`<svg class="dome" viewBox="0 0 120 74"><line x1="60" y1="2" x2="60" y2="16" stroke="#a97c14" stroke-width="3"/><circle cx="60" cy="5" r="4" fill="#c9a227"/><path d="M22 44 Q60 2 98 44 Z" fill="#4a2c14"/><rect x="14" y="44" width="92" height="7" fill="#8a6a34"/><rect x="38" y="51" width="44" height="20" fill="#f6d98a" stroke="#a97c14"/><line x1="60" y1="51" x2="60" y2="71" stroke="#a97c14" stroke-width="2"/></svg>`;
function b15(rows){
  return `<div class="lights">${[0,1,2,3].map(w=>`<div class="tower">${DOME}<div class="tower-cells">${wk(rows,w).map(r=>`<div class="tower-cell">${num(r,'gold sm')}<b>${esc(r.day)} ${esc(r.date)}</b>${lines(r)}</div>`).join('')}</div><div class="tower-base">الأسبوع ${WNAME[w]}</div></div>`).join('')}</div>`;
}
/* 16 — open book: two pages, centre spine */
function b16(rows){
  const page=ws=>`<div class="book-page">${ws.map(w=>`<div class="book-week">الأسبوع ${WNAME[w]}</div>`+wk(rows,w).map(r=>`<div class="book-row">${num(r,'gold sm')}<div><b>${esc(r.day)} ${esc(r.date)}</b>${lines(r)}</div></div>`).join('')).join('')}</div>`;
  return `<div class="book">${page([0,1])}<div class="book-spine"></div>${page([2,3])}</div>`;
}

const BUILDERS={1:b1,2:b2,3:b3,4:b4,5:b5,6:b6,7:b7,8:b8,9:b9,10:b10,11:b11,12:b12,13:b13,14:b14,15:b15,16:b16};
function build(n,rows,meta){
  const body=BUILDERS[n](rows,meta);
  return shell(n,meta,body,{noHead:n===4});
}

function fitText(){
  const sheet=document.querySelector('.lx-sheet'); if(!sheet) return;
  const cells=sheet.querySelectorAll('.card,.cal-cell,.col-cell,.wind-card,.ring-oval,.leaf,.step,.wagon,.bead,.river-card,.treasure-card,.tower-cell,.book-row,.tl-cap,.arch-row,.scroll-row');
  cells.forEach(cell=>{
    const linesEls=cell.querySelectorAll('.d-line,.tl-cap span');
    let guard=0;
    while(guard++<14 && (cell.scrollHeight>cell.clientHeight+1 || cell.scrollWidth>cell.clientWidth+1)){
      let changed=false;
      (linesEls.length?linesEls:[cell]).forEach(el=>{
        const fs=parseFloat(getComputedStyle(el).fontSize);
        if(fs>7.5){el.style.fontSize=(fs-0.5)+'px';changed=true;}
      });
      if(!changed) break;
    }
  });
  // if whole sheet still overflows, shrink all day lines a touch
  let guard=0;
  while(guard++<10 && sheet.scrollHeight>sheet.clientHeight+1){
    let changed=false;
    sheet.querySelectorAll('.d-line').forEach(el=>{
      const fs=parseFloat(getComputedStyle(el).fontSize);
      if(fs>7.5){el.style.fontSize=(fs-0.5)+'px';changed=true;}
    });
    if(!changed) break;
  }
}
function apply(){
  if(!cur) return;
  const data=extract(); if(!data) return;
  const f=document.getElementById('sheetFrame'); if(!f) return;
  f.classList.add('lx-frame');
  f.innerHTML=build(cur,data.rows,data.meta);
  fitText();
}
function panel(){
  const scaler=document.querySelector('.sheet-scaler'); if(!scaler||document.getElementById('lxPanel')) return;
  const p=document.createElement('div'); p.id='lxPanel';
  p.innerHTML=`<div class="lx-panel-t">🧪 نسخة تجريبية — شكل الجدول <small>(اختر شكلًا فيُطبق على جدولك هنا فقط، الموقع المنشور لا يتغير)</small></div>
  <div class="lx-thumbs">${NAMES.map((nm,i)=>{const soon=i>=1;return `<button type="button" class="lx-thumb${i===cur?' sel':''}${soon?' lx-soon':''}" data-lx="${i}"${soon?' aria-disabled="true" title="قريبًا بإذن الله"':''}>${i?`<img src="layout-thumbs/${i}.jpg" alt="">`:'<span class="lx-classic">▦</span>'}${soon?'<span class="lx-soon-badge">قريبًا</span>':''}<span>${i?i+'. ':''}${nm}</span></button>`;}).join('')}</div>
  <div class="lx-soon-msg" id="lxSoonMsg" role="status" hidden>هذا الشكل قريبًا بإذن الله</div>`;
  scaler.parentNode.insertBefore(p,scaler);
  p.addEventListener('click',e=>{
    const b=e.target.closest('[data-lx]'); if(!b) return;
    const n=parseInt(b.dataset.lx,10);
    const msg=document.getElementById('lxSoonMsg');
    if(n>=1){ if(msg){msg.hidden=false;} return; }
    if(msg) msg.hidden=true;
    cur=n; localStorage.setItem('masar_test_layout',String(cur));
    p.querySelectorAll('.lx-thumb').forEach(x=>x.classList.toggle('sel',x===b));
    const f=document.getElementById('sheetFrame'); if(f&&!cur) f.classList.remove('lx-frame');
    if(typeof renderSheet==='function') renderSheet();
    setTimeout(apply,30);
  });
  const banner=document.createElement('div'); banner.id='lxBanner'; banner.style.display='none';
  document.body.prepend(banner);
}
const obs=new MutationObserver(()=>{ if(cur&&document.querySelector('#sheetFrame table.schedule')) apply(); });
function init(){ panel(); const f=document.getElementById('sheetFrame'); if(f) obs.observe(f,{childList:true}); apply(); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
window.__lxApply=apply; window.__lxNames=NAMES; window.__lxExtract=extract;
window.__lxSet=n=>{if(n>=1){const m=document.getElementById('lxSoonMsg');if(m)m.hidden=false;return;}cur=n;localStorage.setItem('masar_test_layout',String(n));if(typeof renderSheet==='function')renderSheet();setTimeout(apply,30);};
})();
