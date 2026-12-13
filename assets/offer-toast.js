/* إشعار عرض الباقات: بيظهر مرة واحدة كل يوم لكل زائر، وبيفضل مخفي بعد ما يقفله */
(function(){
  var KEY = 'murelle_offer_toast_v1';
  var DAY = 24 * 60 * 60 * 1000;
  var DELAY = 4000;

  function dismissedRecently(){
    try {
      var t = parseInt(localStorage.getItem(KEY) || '0', 10);
      return t > 0 && (Date.now() - t) < DAY;
    } catch(e){ return false; }
  }
  function remember(){
    try { localStorage.setItem(KEY, String(Date.now())); } catch(e){}
  }
  function offerHref(){
    if (/order\.html$/i.test(location.pathname)) return '#offer';
    return /\/p\/[^\/]+\.html$/i.test(location.pathname) ? '../order.html#offer' : 'order.html#offer';
  }

  function build(){
    var wrap = document.createElement('div');
    wrap.className = 'offer-toast';
    wrap.setAttribute('role', 'complementary');
    wrap.setAttribute('aria-label', 'عرض الباقات');
    wrap.innerHTML =
      '<button class="offer-toast-x" type="button" aria-label="إغلاق">&times;</button>' +
      '<div class="offer-toast-label">عرض الباقات</div>' +
      '<p class="offer-toast-text">' +
        '<span class="offer-toast-line">٥٠ مل: ٣٠٠ · ٥٤٠ · ٦٦٦</span>' +
        '<span class="offer-toast-line">١٠٠ مل: ٦٠٠ · ١٠٨٠ · ١٣٣٢</span>' +
      '</p>' +
      '<a class="offer-toast-btn" href="' + offerHref() + '">شوف العرض</a>';

    wrap.querySelector('.offer-toast-x').addEventListener('click', function(){
      remember();
      wrap.classList.remove('on');
      setTimeout(function(){ if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 260);
    });
    wrap.querySelector('.offer-toast-btn').addEventListener('click', remember);
    return wrap;
  }

  function show(){
    if (document.querySelector('.offer-toast')) return;
    var el = build();
    document.body.appendChild(el);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ el.classList.add('on'); }); });
  }

  function init(){
    if (dismissedRecently()) return;
    setTimeout(show, DELAY);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
