// إشعار التحديث جوه التطبيق + روابط وQRات صفحة التحميل والدخول.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('/home/hatch/workspace/masar-update/test-tools/node_modules/playwright-core');
const SITE=__dirname, SHOTS=path.join(__dirname,'screenshots-student-plans');
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(SITE,p);if(!f.startsWith(SITE)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('nf');}res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);});
let pass=0,fail=0;function check(n,ok,d){console.log((ok?'PASS ':'FAIL ')+n+(d?' — '+d:''));ok?pass++:fail++;}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:'/home/hatch/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome'});
 const ctx=await browser.newContext({viewport:{width:412,height:915}});
 await ctx.route('**/*',route=>{const u=route.request().url();
   if(u.includes('masar-3tt.pages.dev/version.json'))return route.fulfill({contentType:'application/json',body:JSON.stringify({version:'2.0',versionCode:59,title:'فيه تحديث جديد لمسار',notes:'أول دخول للمعلم وإشعار التحديث وQRات الواتساب والتحميل.',downloadUrl:'https://masar-3tt.pages.dev/download.html'})});
   if(u.startsWith(base)||u.startsWith('data:')||u.startsWith('blob:'))return route.continue();return route.abort();});
 await ctx.addInitScript(()=>{try{localStorage.setItem('masar_il_force_trial','1');}catch(e){}});
 const page=await ctx.newPage();page.on('pageerror',e=>console.log('PAGEERR',String(e).slice(0,300)));page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,200));});
 // إشعار تحديث عند المعلم
 await page.goto(base+'/',{waitUntil:'load'});await page.waitForTimeout(6500);
 let ui=await page.evaluate(()=>{const m=document.getElementById('masarUpdateModal');return m?{text:m.innerText,href:m.querySelector('a')?.href}:null;});
 check('إشعار التحديث يظهر جوه التطبيق بزر لصفحة التحميل',ui&&ui.text.includes('تحديث جديد')&&ui.href==='https://masar-3tt.pages.dev/download.html',JSON.stringify(ui));
 await page.screenshot({path:path.join(SHOTS,'05-update-notice.png')});
 await page.evaluate(()=>{[...document.querySelectorAll('#masarUpdateModal button')].find(b=>b.textContent.includes('لاحقًا')).click();});
 await page.reload({waitUntil:'load'});await page.waitForTimeout(6500);
 ui=await page.evaluate(()=>!!document.getElementById('masarUpdateModal'));
 check('إغلاق الإشعار لا يعيده لنفس النسخة',!ui);
 // صفحة التحميل: روابط وQR
 await page.goto(base+'/download.html',{waitUntil:'load'});await page.waitForTimeout(800);
 ui=await page.evaluate(()=>({links:[...document.querySelectorAll('a')].map(a=>a.href),
   imgs:[...document.querySelectorAll('#qr-card img')].map(i=>i.getAttribute('src')+':'+i.complete+':'+i.naturalWidth),
   text:document.body.innerText, app:window.__masarDownload.app}));
 check('صفحة التحميل: QR التحميل وQR الواتساب ظاهرين بوضوح',
   ui.imgs.length===2&&ui.imgs.every(x=>x.includes(':true:')&&!x.endsWith(':0'))&&ui.text.includes('مجموعة واتساب'),JSON.stringify(ui.imgs));
 check('روابط التحميل: واتساب وفيسبوك الصحيح والموقع والخصوصية والملاحظات',
   ui.links.some(h=>h.includes('chat.whatsapp.com/KJldQEsdBGzIllCwg0umft'))&&
   ui.links.includes('https://www.facebook.com/share/1FgjKMwbrE/')&&
   ui.links.some(h=>h.endsWith('/feedback.html'))&&ui.links.some(h=>h.endsWith('/privacy.html')),ui.links.join(' | '));
 check('لا روابط قديمة لنسخ/تطبيقات منفصلة في صفحة التحميل',
   !/teacher|student|supervisor|v5[0-7]\b/.test(ui.links.join(' '))&&ui.app.dir==='apk-oneapp-v58',JSON.stringify(ui.app));
 await page.screenshot({path:path.join(SHOTS,'06-download-qr.png'),fullPage:true});
 // الروابط القديمة تحوّل
 for(const old of ['download-teacher.html','download-student.html','download-supervisor.html']){
   await page.goto(base+'/'+old,{waitUntil:'load'});await page.waitForTimeout(600);
   check('رابط قديم '+old+' يحوّل لصفحة التحميل الواحدة',page.url().endsWith('/download.html'),page.url());
 }
 // صفحة الدخول QR واتساب
 await page.goto(base+'/',{waitUntil:'load'});await page.waitForTimeout(800);
 ui=await page.evaluate(()=>{const i=document.querySelector('img[src="qr-whatsapp.png"]');return i&&i.complete&&i.naturalWidth>0;});
 check('صفحة الدخول فيها QR مجموعة الواتساب',!!ui);
 console.log('TOTAL '+(pass)+'/'+(pass+fail));
 await browser.close();server.close();process.exit(fail?1:0);
})();
