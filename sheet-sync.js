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
