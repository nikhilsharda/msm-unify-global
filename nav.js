(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
/* ---------- the tagline is the navigation ---------- */
(function(){
  var nav=$('.nav'),btns=$$('.sn button'),panels=$$('.mega'),sheet=$('#sheet'),toggle=$('#menu'),open=null,timer;
  function show(id){
    clearTimeout(timer);open=id;
    btns.forEach(function(b){b.setAttribute('aria-expanded',b.dataset.m===id)});
    panels.forEach(function(p){p.hidden=p.id!=='m-'+id});
    nav.classList.toggle('mega-open',!!id);
  }
  panels.forEach(function(p){$$('.mega-cols h3,.mega-cols li,.mega-card,.nat-panels',p).forEach(function(x,i){x.style.setProperty('--i',Math.min(i,24))})});
  function later(id,ms){clearTimeout(timer);timer=setTimeout(function(){show(id)},ms)}
  btns.forEach(function(b){
    b.addEventListener('click',function(e){show(open===b.dataset.m&&!(e.pointerType==='mouse')?null:b.dataset.m)});
    b.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')later(b.dataset.m,open?60:140)});
    b.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){e.preventDefault();show(b.dataset.m);var f=$('#m-'+b.dataset.m+' a');if(f)f.focus()}});
  });
  nav.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse')later(null,220)});
  nav.addEventListener('pointerenter',function(){clearTimeout(timer)});
  panels.forEach(function(p){p.addEventListener('pointerenter',function(){clearTimeout(timer)})});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&open){var b=$('.sn button[data-m="'+open+'"]');show(null);b.focus()}});
  document.addEventListener('click',function(e){if(!nav.contains(e.target)){show(null)}});
  nav.addEventListener('focusout',function(e){if(e.relatedTarget&&!nav.contains(e.relatedTarget))show(null)});

  /* nations: the country in focus shows its partner institutions */
  var natPanels=$$('.nat-panel');
  if(natPanels.length)$$('#m-nations [data-nat]').forEach(function(a){
    function pick(){natPanels.forEach(function(p){p.hidden=p.dataset.nat!==a.dataset.nat});$$('#m-nations .mega-cols a').forEach(function(x){x.classList.toggle('on',x===a)})}
    a.addEventListener('pointerenter',pick);a.addEventListener('focus',pick);
  });

  /* phones: the same four words, stacked, each one opening in place */
  panels.forEach(function(p,i){
    var d=document.createElement('details'),m=document.createElement('summary');
    m.textContent=btns[i].textContent;m.className=i<2?'p':'';d.appendChild(m);
    var line=$('.mega-line',p).cloneNode(true);line.querySelector('b').remove();d.appendChild(line);
    d.appendChild($('.mega-cols',p).cloneNode(true));
    var f=$('.mega-feats',p);if(f)d.appendChild(f.cloneNode(true));
    d.addEventListener('toggle',function(){if(d.open)$$('details',sheet).forEach(function(x){if(x!==d)x.open=false})});
    sheet.appendChild(d);
  });
  var c=document.createElement('a');c.className='btn';c.href='https://www.msmunify.com/contact-us/';c.target='_blank';c.rel='noopener';c.textContent='Work with us';sheet.appendChild(c);
  function mobile(o){sheet.classList.toggle('show',o);toggle.setAttribute('aria-expanded',o)}
  toggle.addEventListener('click',function(){mobile(!sheet.classList.contains('show'))});
  nav.addEventListener('click',function(e){if(e.target.closest('a')){show(null);mobile(false)}});

  /* home page: the menu waits for the story to finish, then the tagline becomes it */
  var root=$('#build');
  if(!root||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;
  var pin=$('.pin',root),words=$$('#b-end h2 b'),waiting=false,ticking=false,flights=[],done;
  function film(){var r=root.getBoundingClientRect();return Math.max(0,Math.min(1,-r.top/Math.max(1,root.offsetHeight-pin.offsetHeight)))}
  function textRect(el){var g=document.createRange();g.selectNodeContents(el.firstChild);return g.getBoundingClientRect()}
  function land(){clearTimeout(done);flights.forEach(function(f){f.remove()});flights=[];nav.classList.remove('landing');btns.forEach(function(b){b.classList.remove('in')})}
  /* each word of the headline travels up into its place in the menu, arriving with the bar,
     and hands over to the real menu word with a short crossfade so the bar is never empty */
  function fly(){
    var from=words.map(function(w){return w.getBoundingClientRect()});
    if(!document.body.animate||innerWidth<=1040||document.hidden||words.length!==btns.length)return;
    if(from.some(function(r){return r.bottom<0||r.top>innerHeight}))return;
    var ink=getComputedStyle(btns[0]).color,size=parseFloat(getComputedStyle(btns[0]).fontSize),left=words.length;
    nav.classList.add('landing');
    words.forEach(function(w,i){
      var cs=getComputedStyle(w),el=document.createElement('span');
      el.className='flyword';el.setAttribute('aria-hidden','true');var dot=/\.$/.test(w.textContent);el.textContent=w.textContent.replace(/\.$/,'');if(dot){var d=document.createElement('i');d.textContent='.';el.appendChild(d)}
      el.style.font=cs.fontWeight+' '+cs.fontSize+'/normal '+cs.fontFamily;el.style.letterSpacing=cs.letterSpacing;
      el.style.left=el.style.top='0';document.body.appendChild(el);flights.push(el);
      var a=textRect(w),own=textRect(el),to=textRect(btns[i]),k=size/parseFloat(cs.fontSize);
      el.style.left=(a.left-own.left)+'px';el.style.top=(a.top-own.top)+'px';
      var dx=to.left-a.left+own.left*(1-k),dy=to.top-a.top+own.top*(1-k),c=cs.color;
      var go=el.animate([
        {transform:'translate(0,0) scale(1)',color:c},
        {color:c,offset:.5},
        {transform:'translate('+dx+'px,'+dy+'px) scale('+k+')',color:ink}
      ],{duration:950,delay:i*70,easing:'cubic-bezier(.65,0,.2,1)',fill:'both'});
      if(dot)el.lastChild.animate([{opacity:1},{opacity:0}],{duration:500,delay:i*70+250,fill:'both'});
      go.onfinish=function(){
        btns[i].classList.add('in');
        el.animate([{opacity:1},{opacity:0}],{duration:220,easing:'ease-out',fill:'both'}).onfinish=function(){el.remove();if(--left===0){nav.classList.remove('landing');btns.forEach(function(b){b.classList.remove('in')})}};
      };
    });
    done=setTimeout(land,2200);
  }
  function wait(o){
    if(o===waiting)return;waiting=o;land();
    if(o){show(null);mobile(false)}
    nav.classList.toggle('wait',o);
    if(!o)fly();
  }
  function check(){ticking=false;if(waiting&&film()>=.9){wait(false);window.removeEventListener('scroll',queue)}}
  function queue(){if(!ticking){ticking=true;requestAnimationFrame(check)}}
  if(film()<.9){waiting=true;nav.classList.add('wait')}
  requestAnimationFrame(function(){requestAnimationFrame(function(){nav.classList.add('ready')})});
  window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',function(){land();if(waiting)queue()});
})();

})();
