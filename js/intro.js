/* Intro animée Plan Voyage. PVIntro.play({tagline, skipLabel, onDone}) */
(function(){
const PLANE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6c.9 0 1.4 1 1.4 2.2v5.1l8.2 4.8v2.1l-8.2-2.5v4.6l2.5 1.9v1.7L12 20.6l-3.9.9v-1.7l2.5-1.9v-4.6l-8.2 2.5v-2.1l8.2-4.8V3.8c0-1.2.5-2.2 1.4-2.2z"/></svg>';
const MONO_L='<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="pviL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7E7BE"/><stop offset=".5" stop-color="#D8B26E"/><stop offset="1" stop-color="#9E7333"/></linearGradient></defs><circle cx="50" cy="50" r="46" fill="none" stroke="url(#pviL)" stroke-width="1.6"/><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#pviL)" stroke-width=".6" opacity=".7"/><path fill="url(#pviL)" stroke="none" d="M36.64 63.58Q36.64 65.14 37 65.95Q37.37 66.75 38.55 67.06Q39.72 67.38 42.04 67.38Q42.2 67.38 42.2 67.69Q42.2 68 42.04 68Q40.38 68 38.43 67.95Q36.48 67.9 34.19 67.9Q32.38 67.9 30.72 67.95Q29.07 68 27.74 68Q27.6 68 27.6 67.69Q27.6 67.38 27.74 67.38Q29.46 67.38 30.29 67.12Q31.13 66.86 31.41 66.08Q31.69 65.3 31.69 63.79V39.71Q31.69 38.2 31.41 37.45Q31.13 36.7 30.29 36.41Q29.46 36.12 27.74 36.12Q27.6 36.12 27.6 35.81Q27.6 35.5 27.74 35.5Q29.07 35.5 30.7 35.58Q32.32 35.66 34.14 35.66Q35.41 35.66 37.41 35.5Q39.41 35.34 41.27 35.34Q44.43 35.34 46.9 36.21Q49.37 37.07 50.85 38.95Q52.32 40.82 52.39 43.87Q52.47 46.55 51.48 48.53Q50.5 50.5 48.81 51.8Q47.12 53.09 45.07 53.73Q43.03 54.38 41.01 54.38Q40.45 54.38 39.8 54.32Q39.15 54.27 38.54 54.12Q38.37 54.06 38.43 53.73Q38.49 53.39 38.68 53.44Q39.11 53.54 39.63 53.6Q40.14 53.65 40.48 53.65Q42.2 53.65 43.66 52.71Q45.13 51.78 46.04 49.84Q46.94 47.91 46.94 45.03Q46.94 42.24 46.07 40.32Q45.2 38.4 43.59 37.38Q41.98 36.36 39.73 36.36Q38.54 36.36 37.86 36.6Q37.19 36.84 36.91 37.58Q36.64 38.32 36.64 39.82Z"/><path fill="url(#pviL)" stroke="none" d="M54.23 67.95 47.9 39.82Q47.47 37.79 46.76 36.96Q46.06 36.12 44.7 36.12Q44.58 36.12 44.58 35.81Q44.58 35.5 44.7 35.5Q45.71 35.5 46.85 35.58Q47.99 35.66 48.99 35.66Q50.83 35.66 52.16 35.58Q53.5 35.5 54.61 35.5Q54.79 35.5 54.79 35.81Q54.79 36.12 54.61 36.12Q52.96 36.12 52.12 36.77Q51.28 37.42 51.69 39.3L57.23 63.75L54.71 66.93L68.39 40.36Q69.48 38.22 68.82 37.17Q68.15 36.12 65.8 36.12Q65.64 36.12 65.64 35.81Q65.64 35.5 65.8 35.5Q66.97 35.5 68.08 35.58Q69.19 35.66 70.98 35.66Q72.3 35.66 73.15 35.58Q74 35.5 75.22 35.5Q75.42 35.5 75.42 35.81Q75.42 36.12 75.22 36.12Q74.28 36.12 73.37 36.45Q72.46 36.77 71.55 37.71Q70.64 38.65 69.63 40.6L55.43 67.95Q55.28 68.18 54.78 68.17Q54.28 68.16 54.23 67.95Z"/><path fill="#F7E7BE" stroke="none" d="M50 2.5l1.6 4.2 4.2 1.6-4.2 1.6L50 14.1l-1.6-4.2-4.2-1.6 4.2-1.6z"/></svg>';
const MONO_D='<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="pviD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C99A4E"/><stop offset=".5" stop-color="#A97C35"/><stop offset="1" stop-color="#7A5522"/></linearGradient></defs><circle cx="50" cy="50" r="46" fill="none" stroke="url(#pviD)" stroke-width="1.6"/><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#pviD)" stroke-width=".6" opacity=".7"/><path fill="url(#pviD)" stroke="none" d="M36.64 63.58Q36.64 65.14 37 65.95Q37.37 66.75 38.55 67.06Q39.72 67.38 42.04 67.38Q42.2 67.38 42.2 67.69Q42.2 68 42.04 68Q40.38 68 38.43 67.95Q36.48 67.9 34.19 67.9Q32.38 67.9 30.72 67.95Q29.07 68 27.74 68Q27.6 68 27.6 67.69Q27.6 67.38 27.74 67.38Q29.46 67.38 30.29 67.12Q31.13 66.86 31.41 66.08Q31.69 65.3 31.69 63.79V39.71Q31.69 38.2 31.41 37.45Q31.13 36.7 30.29 36.41Q29.46 36.12 27.74 36.12Q27.6 36.12 27.6 35.81Q27.6 35.5 27.74 35.5Q29.07 35.5 30.7 35.58Q32.32 35.66 34.14 35.66Q35.41 35.66 37.41 35.5Q39.41 35.34 41.27 35.34Q44.43 35.34 46.9 36.21Q49.37 37.07 50.85 38.95Q52.32 40.82 52.39 43.87Q52.47 46.55 51.48 48.53Q50.5 50.5 48.81 51.8Q47.12 53.09 45.07 53.73Q43.03 54.38 41.01 54.38Q40.45 54.38 39.8 54.32Q39.15 54.27 38.54 54.12Q38.37 54.06 38.43 53.73Q38.49 53.39 38.68 53.44Q39.11 53.54 39.63 53.6Q40.14 53.65 40.48 53.65Q42.2 53.65 43.66 52.71Q45.13 51.78 46.04 49.84Q46.94 47.91 46.94 45.03Q46.94 42.24 46.07 40.32Q45.2 38.4 43.59 37.38Q41.98 36.36 39.73 36.36Q38.54 36.36 37.86 36.6Q37.19 36.84 36.91 37.58Q36.64 38.32 36.64 39.82Z"/><path fill="url(#pviD)" stroke="none" d="M54.23 67.95 47.9 39.82Q47.47 37.79 46.76 36.96Q46.06 36.12 44.7 36.12Q44.58 36.12 44.58 35.81Q44.58 35.5 44.7 35.5Q45.71 35.5 46.85 35.58Q47.99 35.66 48.99 35.66Q50.83 35.66 52.16 35.58Q53.5 35.5 54.61 35.5Q54.79 35.5 54.79 35.81Q54.79 36.12 54.61 36.12Q52.96 36.12 52.12 36.77Q51.28 37.42 51.69 39.3L57.23 63.75L54.71 66.93L68.39 40.36Q69.48 38.22 68.82 37.17Q68.15 36.12 65.8 36.12Q65.64 36.12 65.64 35.81Q65.64 35.5 65.8 35.5Q66.97 35.5 68.08 35.58Q69.19 35.66 70.98 35.66Q72.3 35.66 73.15 35.58Q74 35.5 75.22 35.5Q75.42 35.5 75.42 35.81Q75.42 36.12 75.22 36.12Q74.28 36.12 73.37 36.45Q72.46 36.77 71.55 37.71Q70.64 38.65 69.63 40.6L55.43 67.95Q55.28 68.18 54.78 68.17Q54.28 68.16 54.23 67.95Z"/><path fill="#B98A3E" stroke="none" d="M50 2.5l1.6 4.2 4.2 1.6-4.2 1.6L50 14.1l-1.6-4.2-4.2-1.6 4.2-1.6z"/></svg>';
const S=1.2; // vitesse globale (1 = rapide, plus grand = plus lent)
function play(o){
  o=o||{};
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){o.onDone&&o.onDone();return null}
  const W=innerWidth,H=innerHeight,cx=W/2,cy=Math.round(H*.45),T=ms=>ms*S;
  const el=document.createElement('div');el.className='pvi';el.style.setProperty('--cy',cy+'px');
  el.setAttribute('role','img');el.setAttribute('aria-label','Plan Voyage');
  const NB=16,TR=4;
  let sky='';for(let i=0;i<46;i++)sky+='<span class="pvi-star"></span>';
  let fl='';for(let i=0;i<NB;i++){for(let k=TR;k>0;k--)fl+='<span class="pvi-dot" data-b="'+i+'" data-k="'+k+'"></span>';fl+='<span class="pvi-bird">'+PLANE+'</span>';}
  let sp='';for(let i=0;i<14;i++)sp+='<span class="pvi-spark"></span>';
  el.innerHTML='<div class="pvi-night"></div><div class="pvi-sky">'+sky+'</div><div class="pvi-glow"></div><div class="pvi-flock">'+fl+'</div>'+
   '<div class="pvi-ivory"><div class="pvi-circle"></div><div class="pvi-lock"><div class="pvi-word"><span class="pvi-ghost"></span><span class="pvi-wordtxt">Plan Voyage</span></div><div class="pvi-tag"></div></div></div>'+
   '<div class="pvi-lock2"><div class="pvi-ring"></div>'+sp+'<div class="pvi-mark"><span class="pvi-mk pvi-mk-l">'+MONO_L+'</span><span class="pvi-mk pvi-mk-d">'+MONO_D+'</span></div></div>'+
   '<div class="pvi-plane"><img class="pvi-shadow" src="assets/intro/plane-shadow.webp" alt=""><img style="position:relative" src="assets/intro/plane.webp" alt=""></div>'+
   '<button class="pvi-skip" type="button"></button>';
  el.querySelector('.pvi-tag').textContent=o.tagline||'';
  const skip=el.querySelector('.pvi-skip');skip.textContent=o.skipLabel||'Passer';
  document.body.appendChild(el);
  const $=s=>el.querySelector(s),$$=s=>el.querySelectorAll(s),A=[];
  const an=(n,k,t)=>{t=Object.assign({fill:'both'},t);t.duration=T(t.duration);t.delay=T(t.delay||0);const a=n.animate(k,t);A.push(a);return a};
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  // ciel étoilé qui scintille
  $$('.pvi-star').forEach(s=>{s.style.left=(rnd()*100)+'%';s.style.top=(rnd()*100)+'%';const z=.6+rnd()*1.4;s.style.transform='scale('+z+')';
    an(s,[{opacity:0},{opacity:.2+rnd()*.7},{opacity:.15},{opacity:.8}],{duration:1800+rnd()*900,delay:rnd()*500,iterations:1,fill:'forwards'})});
  // 1. envol : une nuée d'avions dorés tourbillonne puis converge
  const ARR=2300, birds=$$('.pvi-bird');
  const paths=[],R=Math.hypot(W,H)*.52;
  for(let i=0;i<NB;i++){
    const ang=(i/NB)*Math.PI*2+rnd()*.3, sx=cx+Math.cos(ang)*R, sy=cy+Math.sin(ang)*R*.9;
    const sw=(i%2?1:-1), r1=120+rnd()*90, a1=ang+sw*1.3, a2=ang+sw*2.6, r2=46+rnd()*30;
    const c1x=cx+Math.cos(a1)*r1*1.4, c1y=cy+Math.sin(a1)*r1*1.2, c2x=cx+Math.cos(a2)*r2*1.8, c2y=cy+Math.sin(a2)*r2*1.8;
    paths.push("path('M"+sx.toFixed(1)+" "+sy.toFixed(1)+"C"+c1x.toFixed(1)+" "+c1y.toFixed(1)+" "+c2x.toFixed(1)+" "+c2y.toFixed(1)+" "+cx+" "+cy+"')");
  }
  birds.forEach((b,i)=>{
    const d=(i*97)%420, z=.6+((i*53)%10)/10*.75, op=.55+z*.35;
    b.style.offsetPath=paths[i];b.style.width=b.style.height=Math.round(16*z)+'px';
    an(b,[{offsetDistance:'0%',opacity:0},{opacity:op,offset:.06},{offsetDistance:'100%',opacity:op}],{duration:ARR-d,delay:d,easing:'cubic-bezier(.3,.05,.35,1)'});
    an(b,[{opacity:op},{opacity:0}],{duration:140,delay:ARR,fill:'forwards'});
    b._d=d;b._z=z;
  });
  $$('.pvi-dot').forEach(dn=>{
    const b=birds[+dn.dataset.b],k=+dn.dataset.k;dn.style.offsetPath=paths[+dn.dataset.b];
    const lag=k*55;dn.style.transform='scale('+(b._z*(1.2-k*.2))+')';
    an(dn,[{offsetDistance:'0%',opacity:0},{opacity:.7-k*.13,offset:.08},{offsetDistance:'100%',opacity:.5-k*.1}],{duration:ARR-b._d,delay:b._d+lag,easing:'cubic-bezier(.3,.05,.35,1)'});
    an(dn,[{opacity:.4},{opacity:0}],{duration:160,delay:ARR+lag,fill:'forwards'});
  });
  an($('.pvi-glow'),[{opacity:0,transform:'scale(.4)'},{opacity:.9,transform:'scale(1)',offset:.75},{opacity:0,transform:'scale(1.6)'}],{duration:1500,delay:1200,easing:'ease-out'});
  // 2. fusion : éclat, étincelles, puis cercle ivoire
  const mark=$('.pvi-mark');
  an(mark,[{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1.3)',offset:.55},{opacity:1,transform:'scale(1)'}],{duration:480,delay:ARR-40,easing:'ease-out'});
  an($('.pvi-mk-d'),[{opacity:0},{opacity:1}],{duration:500,delay:ARR+420});
  an($('.pvi-ring'),[{opacity:.95,transform:'scale(.3)'},{opacity:0,transform:'scale(3)'}],{duration:800,delay:ARR,easing:'cubic-bezier(.2,.7,.3,1)',fill:'forwards'});
  $$('.pvi-spark').forEach((s,i)=>{const a=i/14*Math.PI*2+.2,r=70+(i%3)*28;
    an(s,[{opacity:1,transform:'translate(0,0) scale(1)'},{opacity:0,transform:'translate('+(Math.cos(a)*r).toFixed(1)+'px,'+(Math.sin(a)*r).toFixed(1)+'px) scale(.3)'}],{duration:700,delay:ARR+20,easing:'cubic-bezier(.1,.6,.3,1)',fill:'forwards'})});
  const big=Math.hypot(Math.max(cx,W-cx),Math.max(cy,H-cy))+4, C0=ARR+220;
  an($('.pvi-circle'),[{clipPath:'circle(0px at 50% '+cy+'px)'},{clipPath:'circle('+big+'px at 50% '+cy+'px)'}],{duration:800,delay:C0,easing:'cubic-bezier(.7,0,.2,1)'});
  // 3. le nom sort de derrière l'avion, puis la signature s'écrit
  const rtl=getComputedStyle(el).direction==='rtl', hid=rtl?'inset(0 0 0 100%)':'inset(0 100% 0 0)';
  const ghost=$('.pvi-ghost').getBoundingClientRect(), shift=(ghost.left+ghost.width/2)-cx, L0=C0+720;
  an(mark,[{transform:'translateX(0)'},{transform:'translateX('+shift+'px)'}],{duration:600,delay:L0,easing:'cubic-bezier(.6,0,.2,1)',composite:'add'});
  an($('.pvi-wordtxt'),[{clipPath:hid,transform:'translateX('+(rtl?30:-30)+'px)',opacity:0},{clipPath:'inset(0 0 0 0)',transform:'none',opacity:1}],{duration:750,delay:L0+400,easing:'cubic-bezier(.2,.6,.2,1)'});
  an($('.pvi-tag'),[{clipPath:hid},{clipPath:'inset(0 0 0 0)'}],{duration:1300,delay:L0+950,easing:'cubic-bezier(.4,0,.6,1)'});
  an(skip,[{opacity:0},{opacity:1}],{duration:400,delay:600});
  // 4. un vrai avion traverse l'écran et dévoile l'app
  const ph=300*999/720, t0=L0+2550, dur=1300, ez='cubic-bezier(.45,.05,.55,.95)';
  const y0=H+60, y1=-ph-120, wing=ph*.47;
  an($('.pvi-plane'),[{transform:'translateY('+y0+'px) scale(1.2)'},{transform:'translateY('+y1+'px) scale(1)'}],{duration:dur,delay:t0,easing:ez});
  const clip=y=>'inset(0 0 '+(H-(y+wing))+'px 0)';
  [$('.pvi-ivory'),$('.pvi-lock2'),$('.pvi-night'),$('.pvi-sky'),$('.pvi-flock'),$('.pvi-glow')].forEach(n=>an(n,[{clipPath:clip(y0)},{clipPath:clip(y1)}],{duration:dur,delay:t0,easing:ez}));
  an(skip,[{opacity:1},{opacity:0}],{duration:250,delay:t0,fill:'forwards'});
  let done=false;
  const end=()=>{if(done)return;done=true;A.forEach(a=>a.cancel());el.remove();o.onDone&&o.onDone()};
  skip.addEventListener('click',end);
  const last=an(el,[{opacity:1},{opacity:1}],{duration:10,delay:t0+dur});last.finished.then(end).catch(()=>{});
  return {el,end,animations:A,total:T(t0+dur)};
}
window.PVIntro={play};
})();
