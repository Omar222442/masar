/* Masar general notifications: update notices only. */
(function(){"use strict";
function $(id){return document.getElementById(id)}
function toast(m){if(typeof window.showToast==="function")window.showToast(m)}
function supported(){return "Notification" in window}
function status(){var el=$("notifyStatus");if(!el)return;
 if(!supported()){el.textContent="المتصفح ده لا يدعم الإشعارات.";return}
 if(Notification.permission==="granted")el.textContent="الإشعارات العامة مفعّلة، وهيوصلك تنبيه عند نزول تحديث جديد.";
 else if(Notification.permission==="denied")el.textContent="الإشعارات محظورة من المتصفح. فعّلها من إعدادات الموقع عشان توصلك تنبيهات التحديث.";
 else el.textContent="فعّلها وهيوصلك تنبيه عند نزول تحديث جديد لمسار."}
function sync(){var c=$("setNotify");if(c)c.checked=supported()&&Notification.permission==="granted"&&localStorage.getItem("masar_general_notify_v1")==="1";status()}
document.addEventListener("DOMContentLoaded",function(){
 var c=$("setNotify"),btn=$("btnNotifyTest"),time=$("setNotifyTime");
 if(time){var lab=document.querySelector('label[for="setNotifyTime"]');if(lab)lab.style.display="none";time.style.display="none"}
 if(btn)btn.textContent="جرّب إشعار";
 if(c)c.addEventListener("change",function(){
   if(!c.checked){localStorage.setItem("masar_general_notify_v1","0");toast("الإشعارات العامة اتوقفت");sync();return}
   if(!supported()){toast("المتصفح ده لا يدعم الإشعارات");c.checked=false;sync();return}
   Notification.requestPermission().then(function(p){
     localStorage.setItem("masar_general_notify_v1",p==="granted"?"1":"0");
     toast(p==="granted"?"الإشعارات العامة اتفعّلت":"الإشعارات محظورة من المتصفح");
     sync();});
 });
 if(btn){btn.disabled=false;btn.addEventListener("click",function(){
   if(!supported()||Notification.permission!=="granted"){toast("فعّل الإشعارات الأول");return}
   try{new Notification("مسار",{body:"ده إشعار تجريبي من مسار 🌿",icon:"icon-192.png"})}catch(e){toast("تعذّر إرسال الإشعار التجريبي")}
 })}
 var bell=$("hdrRight");if(bell)bell.setAttribute("aria-label","الإشعارات");
 sync();
});
})();
