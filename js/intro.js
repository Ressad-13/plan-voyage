/* Animation d'ouverture Plan Voyage. PVIntro.due() / PVIntro.play({ tagline, skipLabel, onDone })
   0. Dès l'ouverture : écran de nuit (pas d'éclair de l'app) et téléchargement du logo 3D.
   1. Ciel de nuit : une nuée d'avions dorés tourbillonne et converge (départ dès que la 3D est prête, 2,5 s au plus).
   2. Éclat : le logo 3D (js/logo3d.js) surgit en tournant, le cercle ivoire s'ouvre.
   3. Le logo monte, « Plan Voyage » puis la devise s'écrivent dessous.
   4. Un vrai avion traverse l'écran et dévoile l'app.
   Sans WebGL : image fixe du logo. Rien si l'appareil demande moins d'animations.
   La 3D est libérée (contexte WebGL rendu) à la fin, pour la mémoire de l'iPhone. */
(function(){
const PLANE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6c.9 0 1.4 1 1.4 2.2v5.1l8.2 4.8v2.1l-8.2-2.5v4.6l2.5 1.9v1.7L12 20.6l-3.9.9v-1.7l2.5-1.9v-4.6l-8.2 2.5v-2.1l8.2-4.8V3.8c0-1.2.5-2.2 1.4-2.2z"/></svg>';;
const S=1.2; // vitesse globale (1 = rapide, plus grand = plus lent)
// Jour local du téléphone (pas l'heure de Londres : toISOString() est en UTC)
const KEY='pv_intro_day', today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function due(){try{return !reduced()&&localStorage.getItem(KEY)!==today()}catch(e){return false}}
const root=document.documentElement;
let lib=null;
function load3d(){
  if(!lib&&window.WebGLRenderingContext) lib=import(new URL('js/logo3d.js',document.baseURI).href)
    .then(m=>{if(!m.supported())return null;m.preload().catch(()=>{});return m}).catch(()=>null);
  return lib||Promise.resolve(null);
}
// Textes : clés intro_tag / intro_skip de js/i18n.js ; copie de secours tant que i18n.js n'est pas encore téléchargé (3G)
const FB={fr:['le monde vous attend','Passer'],en:['the world awaits','Skip'],es:['el mundo te espera','Saltar'],de:['die Welt wartet','Überspringen'],it:['il mondo ti aspetta','Salta'],ar:['العالم بانتظارك','تخطَّ']};
const lang=()=>{let l='fr';try{l=localStorage.getItem('pv_lang')||'fr'}catch(e){}return FB[l]?l:'fr'};
const txt=k=>{const L=window.I18N&&I18N[lang()];return (L&&L[k])||FB[lang()][k==='intro_tag'?0:1]};
let current=null;
// Ce script est chargé dans <head> : la nuit couvre l'app, la 3D se télécharge, et l'animation démarre
// dès que la page existe, sans attendre le reste de l'app (qui continue de se charger dessous).
if(due()){
  root.classList.add('pvi-wait');load3d();
  const boot=()=>{if(current)return;if(document.body)play({auto:true});else setTimeout(boot,15)};boot();
}

function play(o){
  o=o||{};
  if(current&&!current.done){if(o.onDone)current.onDone=o.onDone;return current.api}
  if(reduced()){root.classList.remove('pvi-wait');o.onDone&&o.onDone();return null}
  try{localStorage.setItem(KEY,today())}catch(e){}
  const el=document.createElement('div');el.className='pvi';
  el.setAttribute('role','img');el.setAttribute('aria-label','Plan Voyage');
  const NB=16,TR=4;
  let sky='';for(let i=0;i<46;i++)sky+='<span class="pvi-star"></span>';
  let fl='';for(let i=0;i<NB;i++){for(let k=TR;k>0;k--)fl+='<span class="pvi-dot" data-b="'+i+'" data-k="'+k+'"></span>';fl+='<span class="pvi-bird">'+PLANE+'</span>';}
  let sp='';for(let i=0;i<14;i++)sp+='<span class="pvi-spark"></span>';
  el.innerHTML='<div class="pvi-night"></div><div class="pvi-sky">'+sky+'</div><div class="pvi-glow"></div><div class="pvi-flock">'+fl+'</div>'+
   '<div class="pvi-ivory"><div class="pvi-circle"></div><div class="pvi-lock"><div class="pvi-word">Plan Voyage</div><div class="pvi-tag"></div></div></div>'+
   '<div class="pvi-lock2"><div class="pvi-ring"></div>'+sp+'<div class="pvi-mark"><img class="pvi-still" src="assets/brand/logo-3d.webp" alt=""></div></div>'+
   '<div class="pvi-plane"><img class="pvi-shadow" src="assets/intro/plane-shadow.webp" alt=""><img style="position:relative" src="assets/intro/plane.webp" alt=""></div>'+
   '<button class="pvi-skip" type="button"></button>';
  const skip=el.querySelector('.pvi-skip'), setText=()=>{skip.textContent=txt('intro_skip');el.querySelector('.pvi-tag').textContent=txt('intro_tag');};setText();
  document.body.appendChild(el);root.classList.remove('pvi-wait');
  // Taille réelle de la couche plein écran (sur iPhone, innerHeight peut être plus petit que la zone affichée)
  const r=el.getBoundingClientRect(), W=Math.max(r.width,innerWidth), H=Math.max(r.height,innerHeight);
  const cx=W/2, cy=Math.round(H*(W>H*1.25?.5:.42)), T=ms=>ms*S;
  // Paysage : logo à gauche, nom et devise à droite (inversé en arabe) ; portrait : nom sous le logo
  const land=W>H*1.25, rtlL=lang()==='ar';
  const M=Math.round(land?Math.min(H*.68,W*.42,340):Math.min(W*.8,H*.38,330)), MH=Math.round(M/1.1), UP=land?0:Math.round(MH*.2), SX=land?Math.round(M*.42)*(rtlL?-1:1):0;
  el.style.setProperty('--cy',cy+'px');el.style.setProperty('--m',M+'px');el.style.setProperty('--mh',MH+'px');el.style.setProperty('--up',UP+'px');
  const $=s=>el.querySelector(s),$$=s=>el.querySelectorAll(s),A=[];
  if(land){
    const word=el.querySelector('.pvi-word'), tag=el.querySelector('.pvi-tag'), edge=Math.round(M*.45);
    [[word,-30],[tag,16]].forEach(([n,y])=>{n.style.top=y+'px';n.style.textAlign='start';n.style.width='max-content';
      if(rtlL){n.style.left='auto';n.style.right=Math.round(W-(cx-SX-edge))+'px'}else{n.style.right='auto';n.style.left=Math.round(cx-SX+edge)+'px'}});
  }
  const an=(n,k,t)=>{t=Object.assign({fill:'both'},t);t.duration=T(t.duration);t.delay=T(t.delay||0);const a=n.animate(k,t);A.push(a);return a};
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const ARR=2300, C0=ARR+260, L0=C0+900, t0=L0+2700, dur=1300, mark=$('.pvi-mark');
  let done=false, logo=null, started=false, wipeAt=Infinity;

  // En attendant la 3D (2,5 s au plus) : étoiles et lueur dorée qui respire
  $$('.pvi-star').forEach(s=>{s.style.left=(rnd()*100)+'%';s.style.top=(rnd()*100)+'%';const z=.6+rnd()*1.4;s.style.transform='scale('+z+')';
    an(s,[{opacity:0},{opacity:.2+rnd()*.7},{opacity:.15},{opacity:.8}],{duration:1800+rnd()*900,delay:rnd()*500,iterations:1,fill:'forwards'})});
  const wait=an($('.pvi-glow'),[{opacity:.12,transform:'scale(.45)'},{opacity:.38,transform:'scale(.6)'}],{duration:900,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  an(skip,[{opacity:0},{opacity:1}],{duration:400,delay:600});
  const go=()=>{if(started||done)return;started=true;wait.cancel();run()};
  load3d().then(m=>m&&m.mount(mark,{interactive:true,halo:false})).then(l=>{
    if(!l)return go();
    if(done||performance.now()>wipeAt){l.dispose();return}
    logo=l;l.canvas.classList.add('pvi-3d');requestAnimationFrame(()=>mark.classList.add('live'));go();
  }).catch(go);
  setTimeout(go,2500);

  function run(){
    wipeAt=performance.now()+T(t0)-200;
    // 1. envol : une nuée d'avions dorés tourbillonne puis converge
    const birds=$$('.pvi-bird'), paths=[], R=Math.hypot(W,H)*.52;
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
    an($('.pvi-glow'),[{opacity:.3,transform:'scale(.6)'},{opacity:.9,transform:'scale(1)',offset:.75},{opacity:0,transform:'scale(1.6)'}],{duration:1500,delay:1200,easing:'ease-out'});
    // 2. éclat : le logo 3D surgit en tournant, étincelles, puis cercle ivoire
    an(mark,[{opacity:0,transform:'scale(.15) rotate(-25deg)'},{opacity:1,transform:'scale(1.08) rotate(3deg)',offset:.6},{opacity:1,transform:'scale(1) rotate(0)'}],{duration:900,delay:ARR-60,easing:'cubic-bezier(.2,.8,.3,1)'});
    an($('.pvi-ring'),[{opacity:.95,transform:'scale(.3)'},{opacity:0,transform:'scale(4)'}],{duration:900,delay:ARR,easing:'cubic-bezier(.2,.7,.3,1)',fill:'forwards'});
    $$('.pvi-spark').forEach((s,i)=>{const a=i/14*Math.PI*2+.2,r2=M*.45+(i%3)*30;
      an(s,[{opacity:1,transform:'translate(0,0) scale(1)'},{opacity:0,transform:'translate('+(Math.cos(a)*r2).toFixed(1)+'px,'+(Math.sin(a)*r2).toFixed(1)+'px) scale(.3)'}],{duration:800,delay:ARR+20,easing:'cubic-bezier(.1,.6,.3,1)',fill:'forwards'})});
    const big=Math.hypot(Math.max(cx,W-cx),Math.max(cy,H-cy))+40;
    an($('.pvi-circle'),[{clipPath:'circle(0px at 50% '+cy+'px)'},{clipPath:'circle('+big+'px at 50% '+cy+'px)'}],{duration:850,delay:C0,easing:'cubic-bezier(.7,0,.2,1)'});
    // 3. le logo monte, le nom puis la signature s'écrivent dessous
    setText();setTimeout(setText,T(L0));
    const rtl=lang()==='ar', hid=rtl?'inset(0 0 0 100%)':'inset(0 100% 0 0)';
    an(mark,[{translate:'0 0'},{translate:(-SX)+'px '+(-UP)+'px'}],{duration:700,delay:L0,easing:'cubic-bezier(.6,0,.2,1)'});
    an($('.pvi-word'),[{clipPath:hid,transform:'translateY(14px)',opacity:0},{clipPath:'inset(0 0 0 0)',transform:'none',opacity:1}],{duration:800,delay:L0+450,easing:'cubic-bezier(.2,.6,.2,1)'});
    an($('.pvi-tag'),[{clipPath:hid},{clipPath:'inset(0 0 0 0)'}],{duration:1300,delay:L0+1000,easing:'cubic-bezier(.4,0,.6,1)'});
    // 4. un vrai avion traverse l'écran et dévoile l'app (caché sous l'écran jusque-là)
    const ph=300*999/720, ez='cubic-bezier(.45,.05,.55,.95)';
    const y0=H+ph*.2+80, y1=-ph-160, wing=ph*.47;
    an($('.pvi-plane'),[{visibility:'visible',transform:'translateY('+y0+'px) scale(1.2)'},{visibility:'visible',transform:'translateY('+y1+'px) scale(1)'}],{duration:dur,delay:t0,easing:ez,fill:'forwards'});
    const clip=y=>'inset(0 0 '+Math.max(H-(y+wing),0)+'px 0)';
    [$('.pvi-ivory'),$('.pvi-lock2'),$('.pvi-night'),$('.pvi-sky'),$('.pvi-flock'),$('.pvi-glow')].forEach(n=>an(n,[{clipPath:clip(y0)},{clipPath:clip(y1)}],{duration:dur,delay:t0,easing:ez}));
    an(skip,[{opacity:1},{opacity:0}],{duration:250,delay:t0,fill:'forwards'});
    const last=an(el,[{opacity:1},{opacity:1}],{duration:10,delay:t0+dur});last.finished.then(end).catch(()=>{});
  }
  function end(){if(done)return;done=true;cur.done=true;A.forEach(a=>a.cancel());try{logo&&logo.dispose()}catch(e){}el.remove();root.classList.remove('pvi-wait');cur.onDone&&cur.onDone()}
  skip.addEventListener('click',end);
  const api={el,end,animations:A,get started(){return started},get logo(){return logo},total:T(t0+dur)};
  const cur=current={api,done:false,onDone:o.onDone};
  return api;
}
// Sur iPhone, l'app de l'écran d'accueil est souvent reprise sans rechargement : on rejoue l'ouverture
// quand on y revient un nouveau jour.
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>{if(!document.hidden&&document.body&&due())play({})},400)});
window.PVIntro={play,due};
})();
