/* Hero: "Nations are built by people." Every point of light is a person.
   Scrolling moves them from a crowd into the things a nation is made of. */
(function(){
'use strict';
var root=document.getElementById('build'),pin=root.querySelector('.pin'),cv=document.getElementById('city'),ctx=cv.getContext('2d');
var intro=document.getElementById('b-intro'),say=document.getElementById('b-say'),sayT=say.querySelector('p'),ticks=say.querySelectorAll('i'),end=document.getElementById('b-end'),hint=document.getElementById('b-hint'),play=document.getElementById('b-play');
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduce)root.classList.add('still');

var BODY='#E9E9EE',RED='#E8252A',YEL='#FCAF17',BLUE='#3C8CDD';
var COLORS=[BODY,RED,YEL,BLUE];
/* each structure is drawn from its bottom-left corner, y going up */
function box(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,-y-h,w,h)}
function poly(c,pts,col){c.fillStyle=col;c.beginPath();pts.forEach(function(p,i){c[i?'lineTo':'moveTo'](p[0],-p[1])});c.closePath();c.fill()}
function wins(c,x,y,cols,rows,w,h,gx,gy,col){for(var i=0;i<cols;i++)for(var j=0;j<rows;j++)box(c,x+i*(w+gx),y+j*(h+gy),w,h,col||YEL)}
var S=[
 {w:220,h:215,say:'Someone learned to teach.',draw:function(c){
   box(c,10,0,200,105,BODY);poly(c,[[0,105],[110,170],[220,105]],RED);box(c,90,150,40,45,BODY);poly(c,[[82,195],[110,215],[138,195]],RED);
   wins(c,28,58,2,1,24,28,12,0);wins(c,132,58,2,1,24,28,12,0);wins(c,28,14,2,1,24,28,12,0);wins(c,132,14,2,1,24,28,12,0);box(c,94,0,32,52,RED);box(c,101,160,18,18,YEL)}},
 {w:250,h:230,say:'Someone learned to make.',draw:function(c){
   box(c,0,0,250,90,BLUE);for(var i=0;i<4;i++)poly(c,[[i*52,90],[i*52,132],[i*52+52,90]],BLUE);
   box(c,214,90,26,130,BODY);box(c,214,206,26,14,RED);wins(c,18,40,5,1,28,24,14,0);box(c,96,0,56,30,BODY)}},
 {w:200,h:280,say:'Someone learned to heal.',draw:function(c){
   box(c,0,0,200,200,BODY);box(c,55,200,90,80,BODY);box(c,76,214,14,54,BLUE);box(c,110,214,14,54,BLUE);box(c,90,234,20,14,BLUE);
   wins(c,20,70,4,4,26,18,18,12,BLUE);box(c,74,0,52,50,RED);wins(c,18,16,1,1,34,22,0,0);wins(c,148,16,1,1,34,22,0,0)}},
 {w:290,h:270,say:'Someone learned to discover.',draw:function(c){
   box(c,0,0,290,22,BODY);box(c,14,22,262,12,RED);for(var i=0;i<6;i++)box(c,28+i*45,34,18,104,BODY);
   box(c,14,138,262,22,BODY);poly(c,[[14,160],[145,208],[276,160]],RED);c.fillStyle=BODY;c.beginPath();c.arc(145,-196,46,Math.PI,0);c.fill();box(c,141,240,8,30,YEL);box(c,133,170,24,20,YEL)}},
 {w:320,h:200,say:'Someone learned to engineer.',draw:function(c){
   box(c,0,58,320,22,BODY);c.strokeStyle=RED;c.lineWidth=18;c.beginPath();c.moveTo(14,-80);c.quadraticCurveTo(160,-295,306,-80);c.stroke();
   [60,110,160,210,260].forEach(function(x){var t=(x-14)/292;box(c,x-4,80,8,Math.max(0,430*t*(1-t)-6),BODY)});
   box(c,40,0,22,58,BODY);box(c,258,0,22,58,BODY);box(c,0,12,320,8,BLUE);box(c,100,86,30,12,YEL);box(c,190,86,22,12,YEL)}},
 {w:300,h:350,say:'Someone learned to build.',draw:function(c){
   box(c,0,0,70,190,BLUE);wins(c,12,22,2,6,18,14,10,14);box(c,84,0,86,320,BODY);box(c,122,320,10,30,RED);wins(c,96,24,3,10,16,16,12,13,RED);
   box(c,184,0,52,150,RED);wins(c,194,20,2,4,12,18,8,14);box(c,246,0,54,62,BODY);poly(c,[[240,62],[273,104],[306,62]],RED);box(c,262,0,18,32,YEL)}}
];

var W=0,H=0,P=[],CROWD=[],boxes=[],size=4,t0=0,p=0,mx=-999,my=-999,hover=-1,live=true,lastSay=-2;
function rnd(){return Math.random()}
function clamp(v){return v<0?0:v>1?1:v}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}

var LAYERS=[];
/* one soft-edged light per colour, drawn once and reused */
var SPR=[];
function sprite(col,dpr){
  var c=document.createElement('canvas'),n=Math.ceil(size*2.3*dpr),g=c.getContext('2d'),m=n/2;c.width=c.height=n;
  var rg=g.createRadialGradient(m,m,0,m,m,m);rg.addColorStop(0,col);rg.addColorStop(.42,col);rg.addColorStop(.46,col+'55');rg.addColorStop(1,col+'00');
  g.fillStyle=rg;g.fillRect(0,0,n,n);return c;
}
/* d is the solid diameter; the halo extends beyond it */
function dot(c,x,y,d){var z=d*2.3;ctx.drawImage(SPR[c],x-z/2,y-z/2,z,z)}
function layout(){
  var r=pin.getBoundingClientRect(),dpr=Math.min(1.5,window.devicePixelRatio||1);
  if(!r.width||!r.height)return;
  W=r.width;H=r.height;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
  var narrow=W/H<1.05,gap=14,rows=narrow?[[0,1,2],[3,4,5]]:[[0,1,2,3,4,5]];
  var rowW=rows.map(function(ids){return ids.reduce(function(a,i){return a+S[i].w+gap},-gap)});
  var rowH=rows.map(function(ids){return Math.max.apply(0,ids.map(function(i){return S[i].h}))});
  var totalH=rowH.reduce(function(a,b){return a+b+20},-20);
  var sc=Math.min(W*.95/Math.max.apply(0,rowW),H*(narrow?.48:.5)/totalH);
  var step=sc<.5?3.3:sc<.75?3.8:4.4;size=step*.98;SPR=COLORS.concat(['#FFD36B']).map(function(h){return sprite(h,dpr)});
  var ground=H-(narrow?70:56),off=document.createElement('canvas'),o=off.getContext('2d',{willReadFrequently:true});
  P=[];boxes=[];
  var y=ground;
  for(var k=rows.length-1;k>=0;k--){
    var x=(W-rowW[k]*sc)/2;
    rows[k].forEach(function(i){
      var s=S[i],bw=Math.ceil(s.w*sc),bh=Math.ceil(s.h*sc);
      off.width=bw;off.height=bh;o.setTransform(sc,0,0,sc,0,bh);s.draw(o);
      var d=o.getImageData(0,0,bw,bh).data;
      boxes[i]={x:x,y:y-bh,w:bw,h:bh};
      for(var py=bh-1.5;py>0;py-=step)for(var px=1.5;px<bw;px+=step){
        var n=(Math.floor(py)*bw+Math.floor(px))*4;if(d[n+3]<140)continue;
        var best=0,bd=1e9;COLORS.forEach(function(h,c){var v=parseInt(h.slice(1),16),dr=d[n]-(v>>16),dg=d[n+1]-(v>>8&255),db=d[n+2]-(v&255),q=dr*dr+dg*dg+db*db;if(q<bd){bd=q;best=c}});
        var hf=1-py/bh;
        P.push({s:i,tx:x+px,ty:y-bh+py,c:best,hx:rnd()*W,hy:H*(narrow?.6:.62)+Math.pow(rnd(),.8)*H*(narrow?.4:.38),d:hf*.75+rnd()*.25,r:rnd(),e:0});
      }
      x+=(s.w+gap)*sc;
    });
    y-=rowH[k]*sc+20*sc;
  }
  LAYERS=boxes.map(function(b,i){
    var pad=Math.ceil(size*2),c=document.createElement('canvas');c.width=Math.ceil((b.w+pad*2)*dpr);c.height=Math.ceil((b.h+pad*2)*dpr);
    var g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);var z=size*2.3;
    P.forEach(function(q){if(q.s===i&&q.c!==2)g.drawImage(SPR[q.c],q.tx-b.x+pad-z/2,q.ty-b.y+pad-z/2,z,z)});
    return{img:c,x:b.x-pad,y:b.y-pad,w:b.w+pad*2,h:b.h+pad*2};
  });
  CROWD=[];var n=Math.round(W*H/2600);
  for(var j=0;j<n;j++)CROWD.push({hx:rnd()*W,hy:H*.56+Math.pow(rnd(),.7)*H*.44,r:rnd(),e:0});
}

var WIN=.12,FIRST=.07;
function frame(ts){
  if(!live){requestAnimationFrame(frame);return}
  if(!t0)t0=ts;
  var el=(ts-t0)/1000,time=ts/1000;
  var rr=root.getBoundingClientRect(),span=Math.max(1,root.offsetHeight-pin.offsetHeight),nav=pin.offsetTop===0?rr.top:0;
  var top=parseFloat(getComputedStyle(pin).top)||0;
  p=reduce?1:clamp((top-rr.top)/span);
  var arrive=reduce?1:ease(clamp(el/1.8));
  ctx.clearRect(0,0,W,H);
  var reach=Math.max(60,W*.07),paths=[[],[],[],[]],crowdDim=[],crowdLit=[];
  function stir(q,x,y){
    var dx=x-mx,dy=y-my,d=Math.sqrt(dx*dx+dy*dy),f=d<reach?1-d/reach:0;
    q.e=Math.max(q.e*.985,f);
    return f?[x+dx/(d||1)*f*16,y+dy/(d||1)*f*16-f*10]:[x,y];
  }
  CROWD.forEach(function(q){
    var x=q.hx+Math.sin(time*.6+q.r*40)*3,y=q.hy+Math.cos(time*.5+q.r*60)*2+(1-arrive)*(80+q.r*200),xy=stir(q,x,y);
    var woke=q.r<(p-.1)*.9;
    (q.e>.12||woke?crowdLit:crowdDim).push([xy[0],xy[1],q.e]);
  });
  var done=p>.8;
  /* a building that is complete and untouched is one drawImage, not a thousand */
  var rest=boxes.map(function(b,i){
    var near=mx>b.x-reach&&mx<b.x+b.w+reach&&my>b.y-reach&&my<b.y+b.h+reach;
    return !near&&p>=FIRST+i*WIN+.14;
  });
  rest.forEach(function(r,i){if(!r)return;var l=LAYERS[i];ctx.globalAlpha=done&&hover>=0&&i!==hover?.25:1;ctx.drawImage(l.img,l.x,l.y,l.w,l.h)});
  ctx.globalAlpha=1;
  P.forEach(function(q){
    if(rest[q.s]&&q.c!==2)return;
    var a=FIRST+q.s*WIN,t=ease(clamp((p-a-q.d*.07)/.065));
    var hx=q.hx+Math.sin(time*.6+q.r*40)*3,hy=q.hy+Math.cos(time*.5+q.r*60)*2+(1-arrive)*(80+q.r*220);
    var x=hx+(q.tx-hx)*t,y=hy+(q.ty-hy)*t-Math.sin(t*Math.PI)*(40+q.r*90);
    var xy=stir(q,x,y);
    if(t===0){(q.e>.12?crowdLit:crowdDim).push([xy[0],xy[1],q.e]);return}
    paths[t<.92?1:q.c].push([xy[0],xy[1],q,t]);
  });
  var s=size;
  /* nearer people are larger: a little depth in the crowd */
  function depth(y){return .55+.75*clamp((y-H*.56)/(H*.44))}
  ctx.fillStyle=YEL;ctx.globalAlpha=.24+.32*arrive;crowdDim.forEach(function(a){var z=s*.85*depth(a[1]);ctx.fillRect(a[0]-z/2,a[1]-z/2,z,z)});
  ctx.globalAlpha=1;crowdLit.forEach(function(a){dot(4,a[0],a[1],s*(1+a[2]*1.1))});
  paths.forEach(function(list,c){
    list.forEach(function(a){
      var q=a[2],al=1;
      if(done&&hover>=0&&q.s!==hover)al=.25;
      else if(c===2&&a[3]>=.92)al=.65+.35*Math.sin(time*2.2+q.r*30);
      ctx.globalAlpha=al;dot(c,a[0],a[1],q.e>.3?s*1.45:s);
    });
  });
  ctx.globalAlpha=1;
  ui();
  requestAnimationFrame(frame);
}
function show(el,o){el.style.opacity=o;el.style.visibility=o<.02?'hidden':'visible'}
function ui(){
  show(intro,clamp(1-(p-.025)/.05));
  show(say,Math.min(clamp((p-FIRST)/.03),clamp((.82-p)/.03)));
  show(end,clamp((p-.82)/.07));
  hint.style.opacity=p<.03?1:0;
  var i=Math.max(0,Math.min(5,Math.floor((p-FIRST)/WIN)));
  if(i!==lastSay){lastSay=i;sayT.textContent=S[i].say;sayT.classList.remove('in');void sayT.offsetWidth;sayT.classList.add('in');[].forEach.call(ticks,function(t,k){t.classList.toggle('on',k<=i)})}
}
var tip=document.getElementById('b-tip');
function point(e){
  var r=cv.getBoundingClientRect();mx=e.clientX-r.left;my=e.clientY-r.top;
  hover=-1;if(p>.8)boxes.forEach(function(b,i){if(mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h)hover=i});
  if(hover>=0){tip.textContent=S[hover].say;tip.style.opacity=1;var half=tip.offsetWidth/2;tip.style.left=Math.max(half+8,Math.min(W-half-8,boxes[hover].x+boxes[hover].w/2))+'px';tip.style.top=(boxes[hover].y-14)+'px'}else tip.style.opacity=0;
}
pin.addEventListener('pointermove',point,{passive:true});
pin.addEventListener('pointerdown',point,{passive:true});
pin.addEventListener('pointerleave',function(){mx=my=-999;hover=-1;tip.style.opacity=0});

/* for people who would rather watch than scroll */
var auto=0;
function stop(){cancelAnimationFrame(auto);auto=0}
['wheel','touchstart','keydown'].forEach(function(n){window.addEventListener(n,stop,{passive:true})});
play.addEventListener('click',function(){
  stop();var from=window.scrollY,to=from+root.getBoundingClientRect().top-(parseFloat(getComputedStyle(pin).top)||0)+root.offsetHeight-pin.offsetHeight,start=0;
  (function step(ts){if(ts){if(!start)start=ts;var k=clamp((ts-start)/11000);window.scrollTo({top:from+(to-from)*k,behavior:'instant'});if(k>=1)return}auto=requestAnimationFrame(step)})();
});

if('IntersectionObserver' in window)new IntersectionObserver(function(e){live=e[0].isIntersecting}).observe(root);
var rt,lw=0,lh=0;
window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(Math.abs(pin.offsetWidth-lw)>2||Math.abs(pin.offsetHeight-lh)>90){lw=pin.offsetWidth;lh=pin.offsetHeight;layout()}},150)});
layout();lw=pin.offsetWidth;lh=pin.offsetHeight;
requestAnimationFrame(frame);
})();
