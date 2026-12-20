/* Murelle: prices and availability from the Google Sheet (published CSV).
   If the sheet can't be read, the prices already written in the page stay as they are. */
(function(){
  var CSV='https://docs.google.com/spreadsheets/d/e/2PACX-1vQIQFOQ8GA1pZ6BM7GdDp3iZR9AXH9_i4_3_k2jlnkGsvCYsQ-nVvrFFfCJtgcBOmqr6rZUO7UJh9s8/pub?output=csv';
  var AR='٠١٢٣٤٥٦٧٨٩';
  function ar(n){ return String(n).replace(/\d/g,function(d){return AR[d];}); }
  function num(v){ v=String(v||'').replace(/[٠-٩]/g,function(d){return AR.indexOf(d);}).replace(/[^\d]/g,''); return v?parseInt(v,10):NaN; }
  function parseCSV(t){
    var rows=[],r=[],c='',q=false;
    for(var i=0;i<t.length;i++){
      var ch=t[i];
      if(q){ if(ch=='"'){ if(t[i+1]=='"'){c+='"';i++;} else q=false; } else c+=ch; }
      else if(ch=='"') q=true;
      else if(ch==','){ r.push(c); c=''; }
      else if(ch=='\n'){ r.push(c); rows.push(r); r=[]; c=''; }
      else if(ch!='\r') c+=ch;
    }
    if(c||r.length){ r.push(c); rows.push(r); }
    return rows;
  }
  function load(){
    return fetch(CSV+'&t='+Date.now()).then(function(r){ if(!r.ok) throw 0; return r.text(); }).then(function(t){
      var rows=parseCSV(t), map={};
      rows.slice(1).forEach(function(r){
        var slug=(r[0]||'').trim(); if(!slug) return;
        var a=(r[5]||'').trim().toLowerCase();
        map[slug]={p50:num(r[3]),p100:num(r[4]),quarter:num(r[6]),
          o50:num(r[8]),o100:num(r[9]),slug:slug,
          ok:!(a==='لا'||a==='no'||a==='n'||a==='false'||a==='0')};
      });
      return map;
    });
  }
  function priceFor(row,label){
    var v = label.indexOf('100')>-1 ? row.p100 : label.indexOf('50')>-1 ? row.p50 : label.indexOf('ربع')>-1 ? row.quarter : NaN;
    return isNaN(v)?null:v;
  }
  /* سعر العرض: من عمود سعر العرض في الشيت، ولو فاضي يرجع لسعر العرض الأساسي (٥٠ مل ٣٠٠ / ١٠٠ مل ٦٠٠) */
  function offerFor(row,label){
    if(row.slug==='black-afgano') return null;
    var is100=label.indexOf('100')>-1, is50=!is100&&label.indexOf('50')>-1;
    if(!is100&&!is50) return null;
    var v=is100?row.o100:row.o50;
    if(isNaN(v)) v=is100?600:300;
    return v||null;
  }
  function fixLink(a,price){
    var h=a.getAttribute('href')||'';
    var m=h.match(/^(.*[?&]text=)([^&]*)(.*)$/); if(!m) return;
    var t; try{ t=decodeURIComponent(m[2].replace(/\+/g,' ')); }catch(e){ return; }
    var n=t.replace(/(بسعر\s*)[\d٠-٩]+/, '$1'+ar(price));
    if(n!==t) a.setAttribute('href', m[1]+encodeURIComponent(n).replace(/%20/g,'+')+m[3]);
  }
  function sizes(scope,row,withOffer){
    var any=false;
    scope.querySelectorAll('.btn-order').forEach(function(a){
      var s=a.querySelector('.size'), p=a.querySelector('.price'); if(!s||!p) return;
      if(!row.ok){
        a.removeAttribute('href'); a.style.pointerEvents='none'; a.style.opacity='.45';
        var w=a.querySelector('.wa'); if(w) w.textContent='غير متاح حاليا';
        return;
      }
      var v=priceFor(row,s.textContent);
      if(v){
        var off=withOffer?offerFor(row,s.textContent):null;
        if(off && off<v){ p.innerHTML='<s>'+ar(v)+'</s> '+ar(off)+' جنيه'; fixLink(a,off); }
        else { p.textContent=ar(v)+' جنيه'; fixLink(a,v); }
      }
    });
  }
  function order(map){
    if(typeof PRODUCTS==='undefined'||!document.getElementById('product')) return;
    var sel=document.getElementById('product'), keep=sel.value;
    for(var i=PRODUCTS.length-1;i>=0;i--){
      var p=PRODUCTS[i], row=map[p.slug]; if(!row) continue;
      if(!row.ok){ PRODUCTS.splice(i,1); continue; }
      p.sizes.forEach(function(s){ var v=priceFor(row,s.size); if(v) s.price=v; });
    }
    sel.innerHTML='';
    PRODUCTS.forEach(function(p){ var o=document.createElement('option'); o.value=p.slug; o.textContent=p.name; sel.appendChild(o); });
    if(PRODUCTS.some(function(p){return p.slug===keep;})) sel.value=keep;
    if(typeof fillSizes==='function') fillSizes();
  }

  function sizeCode(label){
    if(label.indexOf('ربع')>-1) return 'quarter';
    if(label.indexOf('100')>-1) return '100';
    if(label.indexOf('50')>-1) return '50';
    return null;
  }
  function buyLinks(ok){
    var b=document.getElementById('buy-now'); if(!b) return;
    var m=(b.getAttribute('href')||'').match(/order\.html\?p=([^&]+)/); if(!m) return;
    var slug=m[1], items=[];
    document.querySelectorAll('.btn-order').forEach(function(a){
      var s=a.querySelector('.size'); if(!s) return;
      var label=s.textContent.trim(), code=sizeCode(label); if(!code) return;
      items.push({code:code,label:label});
    });
    if(!items.length) return;
    if(!ok){
      var off=document.createElement('div');
      off.className='btn buy-now';
      off.style.cssText='width:100%;margin:0 0 12px;font-size:1rem;opacity:.55;pointer-events:none;text-align:center';
      off.textContent='غير متاح حاليا';
      b.parentNode.replaceChild(off,b);
      return;
    }
    var wrap=document.createElement('div');
    wrap.className='buy-row';
    wrap.style.cssText='display:flex;gap:8px;margin:0 0 12px';
    items.forEach(function(it){
      var a=document.createElement('a');
      a.className='btn btn-gold buy-now';
      a.style.cssText='flex:1;font-size:1rem;padding:12px 6px;text-align:center';
      a.href='../order.html?p='+encodeURIComponent(slug)+'&s='+it.code;
      a.textContent='اشتري '+it.label;
      wrap.appendChild(a);
    });
    b.parentNode.replaceChild(wrap,b);
    var hint=document.querySelector('.p-order .hint');
    if(hint) hint.textContent='اختار المقاس واضغط "اشتري" لتكمل الطلب من الموقع، أو اضغط "اطلب واتساب" لتحويلك على واتساب برسالة جاهزة.';
  }
  function run(){
    load().then(function(map){
      var cards=document.querySelectorAll('#grid .card');
      if(cards.length){
        cards.forEach(function(c){
          var a=c.querySelector('a[href*="p/"]'); if(!a) return;
          var m=a.getAttribute('href').match(/p\/([^\/]+)\.html/); if(!m||!map[m[1]]) return;
          sizes(c,map[m[1]],false);
          if(!map[m[1]].ok) c.classList.add('sold-out');
        });
      } else if(/\/p\/[^\/]+\.html/.test(location.pathname)){
        var m2=location.pathname.match(/\/p\/([^\/]+)\.html/);
        if(m2&&map[m2[1]]){ sizes(document,map[m2[1]],true); buyLinks(map[m2[1]].ok); }
      } else order(map);
    }).catch(function(){});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',run); else run();
})();


/* ===== شريط «ثبت التطبيق» — إضافة صغيرة (نفس الملف بيحمّله كل الصفحات) ===== */
/* شريط «ثبت التطبيق» — إضافة صغيرة على موقع موريل (ملف واحد، من غير أي مكتبات) */
(function () {
  'use strict';

  /* مسار الموقع: بناخده من مسار الملف نفسه، فيشتغل على الجذر أو على أي مجلد */
  var BASE = (function () {
    try {
      var s = document.currentScript || document.querySelector('script[src*="install-bar"]');
      if (s && s.src) return s.src.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    } catch (e) {}
    return '/';
  })();

  var KEY = 'murelle_install_bar_v2';   // 'done' = خلاص، أو وقت آخر ظهور
  var COOLDOWN = 7 * 24 * 60 * 60 * 1000; // لو تجاهله من غير ما يقفل: منظهرش تاني لمدة أسبوع
  var deferred = null;      // حدث beforeinstallprompt على أندرويد
  var el = null, sheet = null, shown = false;

  /* ---------- التخزين (لو المتصفح مانع الستوريدج، الشريط يشتغل عادي في الصفحة الحالية) ---------- */
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.navigator.standalone === true) return true;   // آيفون
    } catch (e) {}
    return false;
  }

  function alreadyHandled() {
    var v = read();
    if (!v) return false;
    if (v === 'done') return true;
    var t = parseInt(v, 10);
    return t > 0 && (Date.now() - t) < COOLDOWN;
  }

  function ua() { return navigator.userAgent || ''; }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(ua()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function isAndroid() { return /Android/i.test(ua()); }

  /* ---------- الاستايل ---------- */
  var CSS =
    '.mib{position:fixed;inset-inline:10px;bottom:calc(66px + env(safe-area-inset-bottom));z-index:57;' +
    'display:flex;align-items:center;gap:10px;direction:rtl;text-align:right;' +
    'background:#fff;border:1px solid rgba(0,0,0,.10);border-radius:16px;padding:8px 10px;' +
    'box-shadow:0 10px 30px rgba(0,0,0,.16);font-family:inherit;' +
    'opacity:0;transform:translateY(14px);pointer-events:none;transition:opacity .22s ease,transform .22s ease}' +
    '.mib.on{opacity:1;transform:none;pointer-events:auto}' +
    '.mib-ico{width:34px;height:34px;border-radius:10px;flex:0 0 auto;display:block}' +
    '.mib-txt{flex:1 1 auto;min-width:0;line-height:1.25}' +
    '.mib-txt strong{display:block;font-size:13px;font-weight:600;color:#0f0f0f}' +
    '.mib-txt span{display:block;font-size:10.5px;color:#8a8a84;margin-top:2px}' +
    '.mib-btn{flex:0 0 auto;border:0;border-radius:999px;background:#0f0f0f;color:#fff;' +
    'font-family:inherit;font-size:12px;font-weight:600;padding:9px 16px;cursor:pointer}' +
    '.mib-btn:active{opacity:.85}' +
    '.mib-x{flex:0 0 auto;border:0;background:none;color:#9a9a94;font-size:20px;line-height:1;' +
    'padding:0 2px;cursor:pointer;font-family:inherit}' +
    /* مش بنغطي الزرار العايم ولا إشعار العرض: بنطلعهم لفوق شوية وطول ما الشريط ظاهر */
    'body.mib-on .float-wa{bottom:calc(132px + env(safe-area-inset-bottom))}' +
    'body.mib-on .offer-toast{bottom:calc(184px + env(safe-area-inset-bottom))}' +
    '@media (min-width:760px){.mib{display:none}}' +
    /* شيت شرح الآيفون */
    '.mib-ov{position:fixed;inset:0;z-index:140;background:rgba(0,0,0,.45);display:flex;align-items:flex-end}' +
    '.mib-ov[hidden]{display:none}' +
    '.mib-sh{width:100%;background:#fff;border-radius:20px 20px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));' +
    'direction:rtl;text-align:right;font-family:inherit;box-shadow:0 -10px 40px rgba(0,0,0,.25)}' +
    '.mib-sh h2{margin:0 0 4px;font-size:15px;font-weight:700;color:#0f0f0f}' +
    '.mib-sh p{margin:0 0 14px;font-size:11.5px;color:#8a8a84}' +
    '.mib-sh ol{margin:0 0 16px;padding:0;list-style:none;display:grid;gap:12px}' +
    '.mib-sh li{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:#1b1b1b;line-height:1.5}' +
    '.mib-sh li b{flex:0 0 22px;height:22px;border-radius:50%;background:#0f0f0f;color:#fff;' +
    'font-size:11px;display:flex;align-items:center;justify-content:center;margin-top:1px}' +
    '.mib-sh li svg{width:17px;height:17px;vertical-align:-3px;margin:0 2px}' +
    '.mib-sh .mib-ok{width:100%;border:0;border-radius:999px;background:#0f0f0f;color:#fff;' +
    'font-family:inherit;font-size:13px;font-weight:600;padding:13px;cursor:pointer}' +
    '.mib-sh .mib-step-demo{display:block;margin-top:6px;font-size:11px;color:#8a8a84}';

  function injectCSS() {
    var s = document.createElement('style');
    s.id = 'mib-css';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }


  /* بعض الصفحات (زي صفحات العطور) ناقصها ربط المانيفست، ومن غيره كروم مش هيعرض برومبت التثبيت.
     نضيفه هنا بهدوء لو مش موجود. */
  function ensureManifest() {
    try {
      if (document.querySelector('link[rel="manifest"]')) return;
      var l = document.createElement('link');
      l.rel = 'manifest';
      l.href = BASE + 'manifest.webmanifest';
      (document.head || document.documentElement).appendChild(l);
    } catch (e) {}
  }

  /* بعض الصفحات (زي صفحات العطور) مش بتسجل الـ service worker، ومن غيره كروم مش هيعرض برومبت التثبيت.
     نسجله هنا مرة واحدة بهدوء، ولو فشل مفيش أي أثر على الصفحة. */
  function ensureSW() {
    try {
      if (!('serviceWorker' in navigator)) return;
      if (navigator.serviceWorker.controller) return;
      navigator.serviceWorker.register(BASE + 'sw.js').catch(function () {});
    } catch (e) {}
  }

  /* ---------- الشريط ---------- */
  function build() {
    var d = document.createElement('div');
    d.className = 'mib';
    d.setAttribute('role', 'complementary');
    d.setAttribute('aria-label', 'تثبيت تطبيق موريل');
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML =
      '<img class="mib-ico" src="' + BASE + 'img/icon-192.png" alt="" width="34" height="34" loading="lazy" decoding="async">' +
      '<div class="mib-txt"><strong>ثبت التطبيق</strong><span>موريل على شاشتك، أسرع وأسهل</span></div>' +
      '<button class="mib-btn" type="button">تثبيت</button>' +
      '<button class="mib-x" type="button" aria-label="إغلاق">&times;</button>';

    d.querySelector('.mib-x').addEventListener('click', function () {
      write('done');            // قفل الشريط = مبيظهرش تاني على الجهاز دا
      hide();
    });
    d.querySelector('.mib-btn').addEventListener('click', onTap);
    document.body.appendChild(d);
    return d;
  }

  function show() {
    if (shown || !document.body) return;
    if (alreadyHandled() || isStandalone()) return;
    if (!el) el = build();
    shown = true;
    write(String(Date.now()));               // اتفرض عليه مرة، مش هنكررها كل صفحة
    document.body.classList.add('mib-on');
    el.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(function () { el.classList.add('on'); });
  }

  function hide() {
    document.body.classList.remove('mib-on');
    if (el) {
      el.classList.remove('on');
      el.setAttribute('aria-hidden', 'true');
    }
    shown = false;
  }

  /* ---------- الضغط على «تثبيت» ---------- */
  function onTap() {
    if (deferred) {
      var d = deferred;
      deferred = null;
      hide();
      try {
        d.prompt();
        d.userChoice.then(function (c) {
          if (c && c.outcome === 'accepted') write('done');  // اتثبت
          else write('done');                                 // رفض البرومبت = مبنزنش تاني
        });
      } catch (e) { write('done'); }
      return;
    }
    if (isIOS()) { openSheet(); return; }
    if (isAndroid()) { openSheet(); return; }
    hide();  // أي حالة تانية: منعملش حاجة
  }

  /* ---------- شيت شرح الآيفون ---------- */
  function openSheet() {
    if (sheet) { sheet.hidden = false; return; }
    var ov = document.createElement('div');
    ov.className = 'mib-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'طريقة تثبيت التطبيق');
    ov.innerHTML =
      '<div class="mib-sh">' +
        '<h2>ثبت موريل على شاشتك</h2>' +
        '<p>خطوتين بس من سفاري:</p>' +
        '<ol>' +
          '<li><b>1</b><span>اضغط زرار المشاركة ' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="#0f0f0f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>' +
            ' تحت في الشريط</span></li>' +
          '<li><b>2</b><span>اختار «إضافة إلى الشاشة الرئيسية»</span></li>' +
          '<li><b>3</b><span>اضغط «إضافة»</span></li>' +
        '</ol>' +
        '<button class="mib-ok" type="button">تمام</button>' +
      '</div>';
    if (isAndroid()) {
      ov.innerHTML =
        '<div class="mib-sh">' +
          '<h2>ثبت موريل على شاشتك</h2>' +
          '<p>من قائمة المتصفح:</p>' +
          '<ol>' +
            '<li><b>1</b><span>افتح قائمة المتصفح «⋮»</span></li>' +
            '<li><b>2</b><span>اختار «Install app / تثبيت التطبيق» أو «Add to Home screen / إضافة إلى الشاشة الرئيسية»</span></li>' +
            '<li><b>3</b><span>أكد الاختيار بالضغط على «Install / تثبيت» أو «Add / إضافة»</span></li>' +
          '</ol>' +
          '<button class="mib-ok" type="button">تمام</button>' +
        '</div>';
    }
    ov.addEventListener('click', function (e) { if (e.target === ov) closeSheet(); });
    ov.querySelector('.mib-ok').addEventListener('click', function () {
      write('done');  // شاف الخطوات، خلاص
      closeSheet();
      hide();
    });
    document.body.appendChild(ov);
    sheet = ov;
  }
  function closeSheet() { if (sheet) sheet.hidden = true; }

  /* ---------- الأحداث ---------- */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
  });

  window.addEventListener('appinstalled', function () { write('done'); hide(); });

  function androidInit() {
    if (!isAndroid() || alreadyHandled() || isStandalone()) return;
    setTimeout(show, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', androidInit);
  else androidInit();

  // آيفون: مفيش حدث تثبيت، فبنعرض الشريط بعد ما الصفحة تهدى
  function iosInit() {
    if (!isIOS() || alreadyHandled() || isStandalone()) return;
    setTimeout(show, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iosInit);
  else iosInit();

  injectCSS();
  ensureManifest();
  ensureSW();
})();
