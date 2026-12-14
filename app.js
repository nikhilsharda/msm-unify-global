(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var hasIO='IntersectionObserver' in window;

/* ---------- scroll: reading progress, belief words, creed ---------- */
(function(){
  var creed=$$('#creed li'),bar=$('#progress'),ticking=false;
  function update(){
    ticking=false;
    var vh=window.innerHeight,doc=document.documentElement;
    bar.style.transform='scaleX('+Math.min(1,(window.scrollY||0)/Math.max(1,doc.scrollHeight-vh))+')';
    var mid=vh*.62;creed.forEach(function(li){li.classList.toggle('on',li.getBoundingClientRect().top<mid)});
  }
  /* rAF-throttled and passive: reads layout once per frame at most */
  window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(update)}},{passive:true});
  update();
})();

/* ---------- chain: the picture follows the step you are reading ---------- */
(function(){
  var steps=$$('#steps li'),imgs=$$('.frame img'),trail=$$('#trail li');
  function set(i){steps.forEach(function(s,k){s.classList.toggle('on',k===i)});imgs.forEach(function(m,k){m.classList.toggle('on',k===i)});trail.forEach(function(t,k){t.classList.toggle('on',k<=i)})}
  set(0);
  if(!hasIO){steps.forEach(function(s){s.classList.add('on')});return}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)set(+e.target.dataset.i)})},{rootMargin:'-48% 0px -48% 0px'});
  steps.forEach(function(s){io.observe(s)});
})();

/* ---------- work columns ---------- */
(function(){
  var cols=$$('#cols .col');
  function open(c){cols.forEach(function(x){x.classList.toggle('open',x===c)})}
  cols.forEach(function(c){c.addEventListener('mouseenter',function(){open(c)});c.addEventListener('focus',function(){open(c)});c.addEventListener('click',function(){open(c)})});
})();

/* ---------- audiences: one sentence, five ways in ---------- */
(function(){
  var f=$('#intent');
  if(f)f.addEventListener('submit',function(e){
    e.preventDefault();
    var li=$('#aud-'+$('#i-who').value);
    if(lenis)lenis.scrollTo(li,{offset:-(window.innerHeight-li.offsetHeight)/2,immediate:true});else li.scrollIntoView({behavior:'auto',block:'center'});
    var a=$('li[data-aud="'+$('#i-who').value+'"] a')||$('a',li);if(a)a.focus({preventScroll:true});
  });
})();

/* ---------- depth: pictures turn toward you, the "together" line travels ---------- */
(function(){
  if(reduce)return;
  var tilts=$$('.tilt'),tog=$('#tog'),line=$('#tog-line'),ticking=false;
  function update(){
    ticking=false;
    var vh=window.innerHeight;
    tilts.forEach(function(el){
      var r=el.getBoundingClientRect();if(r.bottom<0||r.top>vh)return;
      var k=Math.max(-1,Math.min(1,(r.top+r.height/2-vh/2)/vh));
      el.style.setProperty('--k',k.toFixed(3));
    });
    var r=tog.getBoundingClientRect(),span=r.height-vh;
    if(r.bottom>0&&r.top<vh){
      var t=Math.max(0,Math.min(1,-r.top/Math.max(1,span)));
      line.style.transform='translate3d('+(-t*Math.max(0,line.scrollWidth-window.innerWidth))+'px,0,0)';
    }
  }
  function queue(){if(!ticking){ticking=true;requestAnimationFrame(update)}}
  window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
  update();
})();

/* ---------- smooth scroll ---------- */
var lenis=null;
if(!reduce&&window.Lenis){
  lenis=new Lenis({lerp:.085,wheelMultiplier:.9});
  document.documentElement.classList.add('smooth');
  (function raf(t){lenis.raf(t);requestAnimationFrame(raf)})(0);
  $$('a[href^="#"]').forEach(function(a){a.addEventListener('click',function(e){
    var id=a.getAttribute('href');if(id.length<2)return;
    var el=id==='#top'?document.body:$(id);if(!el)return;
    e.preventDefault();lenis.scrollTo(el,{offset:id==='#top'?0:id.indexOf('#aud-')===0?-Math.max(72,(window.innerHeight-el.offsetHeight)/2):-72,duration:1.6});
  })});
}

/* ---------- audiences: the sentence plays as a motion scroll ---------- */
(function(){
  var sec=$('#serve');if(reduce||!sec)return;
  var ol=$('ol',sec),items=$$('ol>li',sec),n=items.length;if(n<2)return;
  var labels=['Learners','Employers','Institutions','Governments','Channel partners'];
  var track=document.createElement('div'),stage=document.createElement('div'),rail=document.createElement('nav');
  track.className='aud-track';stage.className='aud-stage';rail.className='aud-rail';rail.setAttribute('aria-label','Who this is for');
  ol.parentNode.insertBefore(track,ol);stage.appendChild(ol);stage.appendChild(rail);track.appendChild(stage);
  var ids=items.map(function(li){return li.id});
  /* the ids move to markers in the scroll track, so every link still lands on its part of the sentence */
  var marks=ids.map(function(id,i){var m=document.createElement('span');m.className='aud-mark';m.style.top='calc('+i+' * 100svh)';track.appendChild(m);return m});
  items.forEach(function(li,i){li.dataset.aud=i});
  rail.innerHTML=items.map(function(li,i){return '<a href="#'+ids[i]+'"><i></i><span>'+(labels[i]||'')+'</span></a>'}).join('');
  var dots=$$('a',rail),parts=items.map(function(li){return{li:li,clause:$('.clause',li),say:$('.say',li),sub:$('.sub',li),fig:$('figure',li),img:$('img',li)}});
  var on=false,ticking=false;
  function clamp(v){return v<0?0:v>1?1:v}
  function ease(t){t=clamp(t);return t*t*(3-2*t)}
  function set(m){
    on=m;sec.classList.toggle('motion',m);
    track.style.height=m?'calc('+(n-1)+' * 100svh + 40svh + 100svh - var(--nav) - 2px)':'';
    items.forEach(function(li,i){
      if(m){li.id='';marks[i].id=ids[i]}else{marks[i].id='';li.id=ids[i]}
      var p=parts[i];[p.li,p.clause,p.say,p.sub,p.fig,p.img].forEach(function(el){if(el)el.style.cssText=''});
    });
  }
  /* only when every part of the sentence fits the screen; otherwise the plain list stays */
  function fit(){
    set(true);
    var room=stage.clientHeight-rail.offsetHeight;
    items.forEach(function(li){li.style.visibility='visible'});
    var ok=items.every(function(li){var g=li.firstElementChild,f=li.lastElementChild;return Math.max(g.offsetTop+g.offsetHeight,f.offsetTop+f.offsetHeight)<=room+2});
    if(!ok)set(false);else update();
  }
  function paint(i,s){
    var p=parts[i],a=Math.abs(s),inc=s<0;
    if(a>=1){p.li.style.visibility='hidden';return}
    p.li.style.visibility='visible';p.li.style.zIndex=10+i;
    p.clause.style.opacity=1-ease(a*2.1);
    p.say.style.transform='translate3d(0,'+(-s*(inc?110:60)).toFixed(1)+'px,0)';
    p.sub.style.transform='translate3d(0,'+(-s*(inc?170:40)).toFixed(1)+'px,0)';
    p.sub.style.opacity=1-ease(a*2.5);
    if(inc){
      p.fig.style.clipPath='inset('+(ease(a)*100).toFixed(2)+'% 0 0 0 round 8px 40px 8px 40px)';
      p.fig.style.transform='translate3d(0,'+(a*60).toFixed(1)+'px,0)';p.fig.style.opacity=1;
      p.img.style.transform='scale('+(1.06+a*.22).toFixed(4)+') translate3d(0,'+(-a*4).toFixed(2)+'%,0)';
    }else{
      p.fig.style.clipPath='inset(0 0 0 0 round 8px 40px 8px 40px)';
      p.fig.style.transform='translate3d(0,'+(-a*40).toFixed(1)+'px,0) scale('+(1-a*.08).toFixed(4)+')';p.fig.style.opacity=1-ease(a*1.1)*.85;
      p.img.style.transform='scale('+(1.06-a*.04).toFixed(4)+') translate3d(0,'+(a*5).toFixed(2)+'%,0)';
    }
  }
  function update(){
    ticking=false;if(!on)return;
    var vh=window.innerHeight,r=track.getBoundingClientRect();if(r.bottom<0||r.top>vh)return;
    var top=parseFloat(getComputedStyle(stage).top)||0,unit=marks[1].offsetTop||vh;
    var x=(top-r.top)/unit,eff;
    if(x<0)eff=-(1-ease(clamp((vh-r.top)/Math.max(1,vh-top))));
    else{x=Math.min(x,n-1);var k=Math.floor(x),f=x-k;eff=k+ease((f-.42)/.58)}
    for(var i=0;i<n;i++)paint(i,eff-i);
    var cur=Math.max(0,Math.min(n-1,Math.round(eff)));
    dots.forEach(function(d,i){d.classList.toggle('on',i===cur);d.style.setProperty('--f',clamp(eff-i+1).toFixed(3))});
  }
  function queue(){if(!ticking){ticking=true;requestAnimationFrame(update)}}
  window.addEventListener('scroll',queue,{passive:true});
  var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(fit,150)});
  fit();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
  window.addEventListener('load',fit);
})();

/* ---------- colour moves with the story: white, blush, red, deep ---------- */
(function(){
  var wash=$('#wash');if(!wash)return;
  var dark=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches;
  var C=dark?{start:[16,16,18],soft:[34,14,16],blush:[62,18,22],red:[209,31,36],deep:[30,6,8]}
            :{start:[255,255,255],soft:[255,238,235],blush:[251,205,200],red:[209,31,36],deep:[38,7,9]};
  var stops=[],ticking=false;
  function mid(el){var r=el.getBoundingClientRect();return r.top+window.scrollY+r.height/2}
  function top(el){return el.getBoundingClientRect().top+window.scrollY}
  function measure(){
    var vh=window.innerHeight,tog=$('#tog'),work=$('#work');
    stops=[[top(wash)+vh*.3,C.start],[mid($('#aud-1')),C.soft],[mid($('#aud-4')),C.blush],
      [top(tog)+vh*.2,C.red],[top(work)-vh*.45,C.red],[top(work)+vh*.35,C.deep],
      [top(wash)+wash.offsetHeight-vh*.15,C.deep]];
  }
  function update(){
    ticking=false;
    var y=window.scrollY+window.innerHeight/2,i=0;
    while(i<stops.length-1&&y>stops[i+1][0])i++;
    var a=stops[i],b=stops[Math.min(i+1,stops.length-1)];
    var t=b===a?0:Math.max(0,Math.min(1,(y-a[0])/Math.max(1,b[0]-a[0])));
    t=t*t*(3-2*t);
    var c=a[1].map(function(v,k){return Math.round(v+(b[1][k]-v)*t)});
    /* pick the text colour that reads better on the current background */
    var L=c.map(function(v){v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});
    var lum=.2126*L[0]+.7152*L[1]+.0722*L[2];
    wash.style.backgroundColor='rgb('+c.join(',')+')';
    wash.classList.toggle('inv',lum<.2);
  }
  function queue(){if(!ticking){ticking=true;requestAnimationFrame(update)}}
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',function(){measure();queue()});
  window.addEventListener('load',function(){measure();queue()});
  measure();update();
})();

/* ---------- sections arrive as you reach them; headline fills word by word ---------- */
(function(){
  if(reduce||!hasIO)return;
  var els=$$('.sec-h,.who:not(.motion) .clause,.who:not(.motion) figure,.cols,.ladder>div,.india-card,.open-copy>*');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('seen');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(el){el.classList.add('rv');io.observe(el)});
  var h=$('.who h2'),photo=$('.open-photo'),ticking=false;
  var words=h.textContent.trim().split(/\s+/);
  h.setAttribute('aria-label',h.textContent.trim());
  h.innerHTML=words.map(function(w){return '<span aria-hidden="true">'+w+'</span>'}).join(' ');
  var spans=$$('span',h);
  function update(){
    ticking=false;
    var vh=window.innerHeight,r=h.getBoundingClientRect();
    var t=Math.max(0,Math.min(1,(vh*.88-r.top)/(vh*.55)));
    spans.forEach(function(s,i){s.classList.toggle('on',i<t*spans.length)});
    /* the portrait opens out as the chapter arrives */
    var p=photo.getBoundingClientRect(),k=Math.max(0,Math.min(1,(vh-p.top)/(vh*.8)));
    photo.style.setProperty('--open',k.toFixed(3));
  }
  window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(update)}},{passive:true});
  update();
})();

/* ---------- ending: "together" lifts out of the quote and becomes "Unify" ---------- */
(function(){
  var sec=$('#finale');if(!sec||reduce)return;
  sec.classList.add('play');
  var pin=$('.fin-pin',sec),fig=$('#fin-fig'),tg=$('#tg'),fly=$('#flyer'),from=$('.from',fly),letters=$$('.to i',fly),ticking=false;
  function clamp(v){return v<0?0:v>1?1:v}
  function ease(t){return t*t*(3-2*t)}
  function update(){
    ticking=false;
    var r=sec.getBoundingClientRect(),vh=window.innerHeight;
    if(r.top>vh||r.bottom<0)return;
    var p=clamp((72-r.top)/Math.max(1,sec.offsetHeight-pin.offsetHeight));
    var move=ease(clamp((p-.16)/.34)),turn=clamp((p-.54)/.26);
    var P=pin.getBoundingClientRect(),T=tg.getBoundingClientRect();
    var size=parseFloat(getComputedStyle(fly).fontSize),start=parseFloat(getComputedStyle(tg).fontSize)/size;
    var x=(T.left+T.width/2-P.left-P.width/2)*(1-move),y=(T.top+T.height/2-P.top-P.height/2)*(1-move);
    var k=start+(1-start)*move;
    fly.style.transform='translate(-50%,-50%) translate('+x+'px,'+(y-Math.sin(move*Math.PI)*40)+'px) scale('+k+')';
    fly.style.opacity=p>.16?1:0;
    tg.style.opacity=p>.16?0:1;
    fig.style.opacity=1-clamp((p-.17)/.2);
    from.style.opacity=1-clamp(turn*2.2);
    from.style.transform='translate(-50%,'+(-turn*.45)+'em)';
    letters.forEach(function(l,i){var t=ease(clamp((turn-.2-i*.09)/.4));l.style.opacity=t;l.style.transform='translateY('+(1-t)*.5+'em)'});
  }
  function queue(){if(!ticking){ticking=true;requestAnimationFrame(update)}}
  window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
  update();
})();

})();
