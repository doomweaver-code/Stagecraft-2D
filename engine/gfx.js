// Engine: canvas, drawing helpers, rain/FX, painted-background baking, scene lighting, sprite sheets.
const W=960,H=600,SH=480,VH=480;
const cv=document.getElementById('c');let ctx=cv.getContext('2d');
let T=0,mx=-1,my=-1;

// ---------- render scale (2K / 4K / TV) ----------
// Game logic always works in W×H logical pixels; the canvas backing store is K× larger so big screens get crisp output.
let K=1;
const RES=[{k:'auto',t:'AUTO'},{k:'1080',t:'1080p',h:1080},{k:'1440',t:'1440p',h:1440},{k:'2160',t:'4K',h:2160}];
let RESK='auto';try{RESK=localStorage.getItem('pce_res')||'auto'}catch(e){}
function fitK(){const r=RES.find(o=>o.k===RESK)||RES[0];if(r.h)return r.h/H;
  const b=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;return Math.max(3.6,Math.min(4,(b.height||H)*d/H))}
function applyRes(){K=fitK();const w=Math.round(W*K),h=Math.round(H*K);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  for(const c of[pcv,mcv]){const pw=Math.round(520*K),ph=Math.round(560*K);if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}}
  for(const g of[ctx,typeof pctx!=='undefined'&&pctx,typeof mctx!=='undefined'&&mctx])if(g){g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'}
  initFX()}
function setRes(k){RESK=k;try{localStorage.setItem('pce_res',k)}catch(e){}applyRes()}
// shadowBlur and filter blur radii ignore the transform, so scale them by K on the hi-res contexts.
function hiDpi(c){const P=CanvasRenderingContext2D.prototype,sb=Object.getOwnPropertyDescriptor(P,'shadowBlur'),fl=Object.getOwnPropertyDescriptor(P,'filter');
  Object.defineProperty(c,'shadowBlur',{get(){return sb.get.call(this)/K},set(v){sb.set.call(this,v*K)}});
  if(fl)Object.defineProperty(c,'filter',{get(){return fl.get.call(this)},set(v){fl.set.call(this,K===1?v:String(v).replace(/blur\(([\d.]+)px\)/g,(m,n)=>`blur(${n*K}px)`))}});
  return c}
hiDpi(ctx);
let FONT='"Courier New",monospace';

// ---------- drawing helpers ----------
function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function R(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function circ(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
function ell(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fill()}
function poly(p,c){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill()}
// Font roles (set by engine/deco.js): ui = small UI text, dlg = in-game dialogue, menu = menus/buttons, title = titles. Unset → classic bold FONT.
let FONTS=null;
function fnt(size,role){const f=FONTS&&FONTS[role||'ui'];return f?`${f.w} ${size}px ${f.f}`:`bold ${size}px ${FONT}`}
function txt(t,x,y,size,c,align='center',role){ctx.font=fnt(size,role);ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=c;ctx.fillText(t,x,y)}
function strokeR(x,y,w,h,c,lw=1){ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.strokeRect(x,y,w,h)}
function line(x1,y1,x2,y2,c,lw=1){ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function gradR(x,y,w,h,c0,c1,vert=true){
  const g=vert?ctx.createLinearGradient(0,y,0,y+h):ctx.createLinearGradient(x,0,x+w,0);
  g.addColorStop(0,c0);g.addColorStop(1,c1);ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
}
function cone(x,y,wTop,wBot,h,col,a=0.14){
  const g=ctx.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.save();ctx.globalAlpha=a;ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(x-wTop/2,y);ctx.lineTo(x+wTop/2,y);
  ctx.lineTo(x+wBot/2,y+h);ctx.lineTo(x-wBot/2,y+h);ctx.closePath();ctx.fill();ctx.restore();
}
function neon(t,x,y,size,col,on=true){
  ctx.save();ctx.font=`bold ${size}px ${FONT}`;ctx.textAlign='center';ctx.textBaseline='middle';
  if(on){
    ctx.shadowColor=col;ctx.shadowBlur=22;ctx.fillStyle=col;ctx.fillText(t,x,y);
    ctx.shadowBlur=10;ctx.fillText(t,x,y);
    ctx.shadowBlur=0;ctx.globalAlpha=.72;ctx.fillStyle='#fff';ctx.fillText(t,x,y);
  }else{
    ctx.fillStyle='#25202e';ctx.fillText(t,x,y);
    ctx.strokeStyle='#15101c';ctx.lineWidth=1;ctx.strokeText(t,x,y);
  }
  ctx.restore();
}
const flick=k=>((T+k*13)/6|0)%53!==0&&((T+k*7)/4|0)%71!==0;
function glow(x,y,r,col,a){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');ctx.globalAlpha=a;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.globalAlpha=1}
function sky(x,y,w,h){
  const g=ctx.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'#04010c');g.addColorStop(.5,'#160728');g.addColorStop(.85,'#351046');g.addColorStop(1,'#521957');
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
  // distant stars / smog haze
  const sr=rng(99);ctx.fillStyle='rgba(255,210,255,.35)';
  for(let i=0;i<24;i++){const sx=x+sr()*w,sy=y+sr()*(h*.45);ctx.fillRect(sx,sy,1.5,1.5)}
}
const BLD={};
function buildings(key,x0,base,w,maxH,seed,col,dim){
  if(!BLD[key]){const r=rng(seed),a=[];let x=0;
    while(x<w){const bw=32+r()*68,bh=maxH*(.32+r()*.68),wins=[],ant=r()<.45?(8+r()*22):0,roof=r()<.35,spire=r()<.25;
      for(let wy=10;wy<bh-12;wy+=12)for(let wx=5;wx<bw-8;wx+=10)if(r()<.34){
        const wc=r()<.62?'#ffd56a':r()<.78?'#5ce1ff':r()<.9?'#ff52b8':'#9effb0';
        wins.push([wx,wy,wc,r()<.15]);
      }
      a.push({x,bw,bh,wins,ant,roof,spire});x+=bw+r()*5}
    BLD[key]=a}
  for(const b of BLD[key]){
    const bx=x0+b.x,by=base-b.bh;
    R(bx,by,b.bw,b.bh,col);
    R(bx,by,2,b.bh,'rgba(160,110,220,.1)');
    R(bx+b.bw-2,by,2,b.bh,'rgba(0,0,0,.3)');
    if(b.roof)R(bx+6,by-6,b.bw-12,6,col);
    if(b.ant){R(bx+b.bw*.5,by-b.ant,1.5,b.ant,col);if(((T+b.x|0)/25|0)%2===0)circ(bx+b.bw*.5+.7,by-b.ant,1.8,'#f35')}
    if(b.spire)poly([bx+b.bw*.3,by,bx+b.bw*.7,by,bx+b.bw*.5,by-16],col);
    for(const[wx,wy,c,bl]of b.wins){
      if(bl&&((T+(wx*17)+wy)/40|0)%5===0)continue;
      ctx.globalAlpha=dim;R(bx+wx,by+wy,5,6,c);
      ctx.globalAlpha=dim*.35;R(bx+wx,by+wy,5,2,'#fff');
    }
    ctx.globalAlpha=1;
  }
}
const drops=[...Array(260)].map(()=>({x:Math.random()*W,y:Math.random()*SH,s:9+Math.random()*8,l:11+Math.random()*16,z:.5+Math.random()*.8}));
const ripples=[...Array(28)].map(()=>({x:Math.random()*W,y:390+Math.random()*85,p:Math.random()*40}));
const windWisps=[...Array(18)].map((_,i)=>({x:Math.random()*W,y:60+Math.random()*360,w:55+Math.random()*90,s:2.2+Math.random()*2.8,p:i*19}));
const windLeaves=[...Array(14)].map((_,i)=>({x:Math.random()*W,y:40+Math.random()*380,vx:2.6+Math.random()*2.2,vy:.6+Math.random()*1.1,r:2.2+Math.random()*1.8,p:i*23}));

// 40-frame lighting, window aperture, and directional storm/wind specification (960×480 logical world space)
const FRAME_ENV={
  foyer:{ext:0,st:[430,110,-0.15,1],el:[[405,0,145,130],[95,250,50,65]],fl:[],cd:[],wn:[[326,112,212,32],[328,162,24,104],[512,162,24,104],[704,0,116,84]]},
  foyer_ext:{ext:0,st:[480,100,-0.15,1],el:[[425,0,120,120],[232,250,48,60]],fl:[],cd:[],wn:[[346,112,152,32],[652,112,90,32],[845,62,93,45]]},
  sterling_bed:{ext:0,st:[515,95,-0.25,0.94],el:[[240,180,45,55],[720,180,45,55]],fl:[[810,230,110,130]],cd:[[820,140,16,24]],wn:[[440,60,180,190]]},
  drawing:{ext:0,st:[665,85,-0.45,0.9],el:[[370,205,48,68],[725,175,75,125]],fl:[[845,260,105,125]],cd:[[835,130,16,26],[945,130,16,26]],wn:[[615,45,125,235],[810,25,35,145]]},
  dining:{ext:0,st:[910,120,-0.75,0.65],el:[[435,5,115,140]],fl:[[445,235,105,95],[615,230,95,65]],cd:[],wn:[[765,55,195,255]]},
  library:{ext:0,st:[560,115,-0.25,0.95],el:[[378,205,52,68],[738,195,42,58]],fl:[[835,255,95,120],[822,140,20,35],[900,140,20,35]],cd:[],wn:[[445,65,240,210]]},
  parlor:{ext:0,st:[415,85,0.25,0.95],el:[[165,125,42,52],[698,210,48,65]],fl:[[915,270,65,110]],cd:[[905,185,16,26]],wn:[[290,45,235,255]]},
  kitchen:{ext:0,st:[610,80,-0.35,0.92],el:[[455,0,70,55]],fl:[[835,275,85,95]],cd:[[480,265,18,28]],wn:[[535,50,175,190]]},
  scullery:{ext:0,st:[395,105,0.15,0.98],el:[[485,0,90,50]],fl:[],cd:[[455,225,18,26]],wn:[[335,85,145,140]]},
  servants:{ext:0,st:[665,95,-0.45,0.88],el:[[455,0,75,70]],fl:[[880,265,80,110]],cd:[[890,165,16,25]],wn:[[565,55,210,225]]},
  westcorr:{ext:0,st:[480,140,0,1],el:[[205,120,48,65],[552,150,42,60],[710,120,48,65]],fl:[],cd:[[635,240,18,28]],wn:[[430,145,100,35]]},
  cellar:{ext:0,st:[615,75,-0.35,0.92],el:[],fl:[[770,140,55,75]],cd:[[445,245,18,28]],wn:[[560,55,115,85]]},
  boiler:{ext:0,st:[715,65,-0.45,0.88],el:[[198,115,48,70]],fl:[[345,255,115,65],[275,215,28,40]],cd:[],wn:[[680,30,75,135]]},
  vault:{ext:0,st:[45,160,0.85,0.52],el:[[725,15,55,135]],fl:[],cd:[[730,235,18,28]],wn:[[5,95,65,220]]},
  crypt:{ext:0,st:[65,150,0.78,0.62],el:[],fl:[[530,195,55,155],[405,210,42,48],[722,200,40,48],[920,190,32,42]],cd:[],wn:[[20,140,95,180]]},
  landing:{ext:0,st:[480,95,0,1],el:[[25,165,55,45],[155,185,40,35],[555,255,45,65],[595,185,150,130],[825,180,45,38]],fl:[],cd:[[562,272,18,28]],wn:[[405,45,150,245]]},
  eastcorr:{ext:0,st:[400,125,0.1,0.98],el:[[228,215,45,45],[830,128,42,40]],fl:[],cd:[[235,232,18,26]],wn:[[330,90,140,185]]},
  henry_bed:{ext:0,st:[485,105,-0.25,0.92],el:[[240,195,45,55],[720,195,45,55]],fl:[[120,220,110,140]],cd:[[130,145,16,24]],wn:[[430,65,180,185]]},
  master:{ext:0,st:[545,115,-0.35,0.92],el:[[258,210,45,55],[768,178,60,155]],fl:[[325,200,120,80]],cd:[[330,148,16,24]],wn:[[480,95,125,155],[655,95,135,160]]},
  guest1:{ext:0,st:[635,95,-0.45,0.88],el:[[238,210,42,50]],fl:[[780,195,120,170]],cd:[[840,138,16,24]],wn:[[558,60,170,175]]},
  westcorr2:{ext:0,st:[745,120,-0.55,0.82],el:[[258,195,40,35],[495,195,35,35]],fl:[],cd:[[555,250,18,26]],wn:[[640,95,220,210]]},
  guest2:{ext:0,st:[695,110,-0.45,0.88],el:[[262,215,42,45],[512,212,38,42]],fl:[[810,180,150,210]],cd:[[885,122,16,24]],wn:[[595,85,215,170]]},
  nursery:{ext:0,st:[705,105,-0.45,0.88],el:[[235,220,40,55]],fl:[[830,185,110,160]],cd:[[228,250,18,26]],wn:[[640,80,130,180]]},
  billiard:{ext:0,st:[860,95,-0.7,0.7],el:[[375,125,205,58],[55,125,40,48],[715,122,42,48]],fl:[[205,180,130,125]],cd:[[210,132,16,24]],wn:[[790,40,150,260]]},
  attic:{ext:0,st:[480,175,0,1],el:[],fl:[[545,245,40,45]],cd:[],wn:[[410,160,140,100]]},
  sewing:{ext:0,st:[165,115,0.65,0.75],el:[],fl:[[710,200,55,90]],cd:[],wn:[[80,60,180,270]]},
  study:{ext:0,st:[780,95,-0.55,0.82],el:[[505,190,62,85]],fl:[[315,270,90,85]],cd:[[302,180,18,28],[422,180,18,28]],wn:[[640,45,300,235]]},
  trophy:{ext:0,st:[670,105,-0.45,0.88],el:[],fl:[[580,215,60,65],[0,240,80,165]],cd:[],wn:[[540,75,265,180]]},
  chapel:{ext:0,st:[480,110,0,1],el:[],fl:[[425,225,110,55]],cd:[],wn:[[395,85,170,145]]},
  conservatory:{ext:0,st:[560,75,-0.25,0.95],el:[[592,132,48,62],[722,248,60,65]],fl:[],cd:[[738,268,20,30]],wn:[[250,10,680,280]]},
  workshop:{ext:0,st:[520,95,-0.35,0.9],el:[[460,20,75,60]],fl:[[780,220,90,110]],cd:[[480,230,18,26]],wn:[[420,55,210,165]]},
  tackroom:{ext:0,st:[480,95,-0.25,0.92],el:[[460,20,75,60]],fl:[[790,225,90,110]],cd:[[460,235,18,26]],wn:[[410,60,190,160]]},
  boathouse:{ext:0,st:[480,95,0.35,0.9],el:[[450,25,70,55]],fl:[[780,220,90,110]],cd:[[450,230,18,26]],wn:[[380,55,220,175]]},
  jetty:{ext:1,st:[180,25,0.65,0.76],el:[[842,145,32,42],[305,270,28,32],[480,0,180,195]],fl:[[798,170,38,45],[885,155,42,95]],cd:[],wn:[]},
  rosegarden:{ext:1,st:[645,30,-0.55,0.83],el:[[795,115,50,75],[580,15,120,145]],fl:[[685,180,95,65]],cd:[],wn:[]},
  terrace:{ext:1,st:[860,25,-0.72,0.69],el:[],fl:[[20,120,410,210],[480,105,215,190]],cd:[],wn:[]},
  stable:{ext:1,st:[160,20,0.68,0.73],el:[[493,145,55,50],[892,160,35,38]],fl:[[470,80,48,65],[412,205,48,55],[542,205,48,55]],cd:[],wn:[]},
  woodland:{ext:1,st:[820,25,-0.68,0.73],el:[[780,10,150,180]],fl:[[175,165,115,75]],cd:[],wn:[]},
  gates:{ext:1,st:[680,20,-0.38,0.92],el:[[245,155,52,65],[715,155,48,65],[640,5,140,160]],fl:[[530,175,165,95]],cd:[],wn:[]},
  facade:{ext:1,st:[140,18,0.68,0.73],el:[[320,245,110,32],[95,5,110,180],[810,5,130,210]],fl:[[180,235,90,80],[345,250,60,65],[465,240,190,70],[190,130,455,75]],cd:[],wn:[]}
};

const ENV_STATE={gust:.4,wx:1.4,boltUntil:0,lastThunder:0};
function envTod(sc){
  if(sc==='early_evening'||sc==='night'||sc==='midnight'){
    const next=sc==='midnight'?'night':sc;
    setFrameEnv({tod:next});
    return next;
  }
  if(typeof S!=='undefined'&&S){
    if(S.env&&S.env.tod)return S.env.tod==='night'||S.env.tod==='midnight'?'night':'early_evening';
    const ce=S.case&&S.case.env;
    if(ce==='all_out'||ce==='midnight_storm')return'night';
    const clk=S.sim&&S.sim.clock;
    if(clk!=null&&clk>=1350)return'night';
  }
  return'early_evening';
}
function envToggleTod(){
  if(typeof S==='undefined'||!S)return'early_evening';
  S.env=S.env||{};
  const next=envTod(S.scene)==='early_evening'?'night':'early_evening';
  S.env.tod=next;
  if(S.sim)S.sim.clock=next==='night'?Math.max(1350,S.sim.clock||1350):Math.min(1305,S.sim.clock||1275);
  if(typeof sfx==='function')sfx('click');
  if(typeof toast==='function')toast(tr(next==='night'?'Time of day: Night (exterior almost pitch black)':'Time of day: Early Evening (exterior twilight through windows)'));
  return next;
}
function envLightsOut(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  if(typeof S!=='undefined'&&S&&S.env&&S.env.lightsOut!=null)return!!S.env.lightsOut;
  if(typeof actDark==='function'&&actDark(sc))return true;
  return false;
}
function envFireplaceOn(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  if(typeof S!=='undefined'&&S&&S.env){
    if(S.env.fp&&sc in S.env.fp)return!!S.env.fp[sc];
    if(S.env.fireplace!=null)return!!S.env.fireplace;
  }
  const ce=typeof S!=='undefined'&&S&&S.case&&S.case.env;
  if(ce==='all_out'||ce==='midnight_storm')return false;
  return true;
}
function envToggleFireplace(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  const next=!envFireplaceOn(sc);
  setFrameEnv({fireplace:next});
  if(typeof sfx==='function')sfx('click');
  if(typeof toast==='function')toast(tr(next?'Fireplace: burning':'Fireplace: extinguished'));
  return next;
}
const ENV_SLEEPERS={sterling_bed:['sterling'],parlor:['algernon'],henry_bed:['henry'],master:['alistair'],guest1:['evelyn'],guest2:['clara'],nursery:['beatrice','algernon'],sewing:['elisabeth'],study:['higgins'],trophy:['pendelton'],chapel:['mercer'],workshop:['finch'],tackroom:['thomas'],boathouse:['thomas','nora','tom']};
function envSleeperWho(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'master';
  const list=ENV_SLEEPERS[sc];if(!list||!list.length)return null;
  if(typeof S!=='undefined'&&S&&S.env&&S.env.sleepWho&&S.env.sleepWho[sc])return S.env.sleepWho[sc];
  return list[0];
}
function envSleepingOn(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  if(typeof S!=='undefined'&&S&&S.env){
    if(S.env.sleep&&sc in S.env.sleep)return!!S.env.sleep[sc];
    if(S.env.sleeping!=null)return!!S.env.sleeping;
  }
  const ce=typeof S!=='undefined'&&S&&S.case&&S.case.env;
  if(ce==='all_out'||ce==='midnight_storm'){
    const res=envSleeperWho(sc);
    const ag=res&&typeof S!=='undefined'&&S&&S.sim&&S.sim.ag&&S.sim.ag[res];
    return!!res&&(!ag||!ag.gone);
  }
  return false;
}
function envToggleSleeping(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'master';
  const list=ENV_SLEEPERS[sc]||['alistair'];
  const curOn=envSleepingOn(sc),curWho=envSleeperWho(sc),idx=list.indexOf(curWho);
  if(!curOn){
    setFrameEnv({lightsOut:true,fireplace:false,tod:'night',sleeping:true,sleepWho:list[0]});
  }else if(idx>=0&&idx<list.length-1){
    setFrameEnv({lightsOut:true,fireplace:false,tod:'night',sleeping:true,sleepWho:list[idx+1]});
  }else{
    setFrameEnv({sleeping:false});
  }
  const nextOn=envSleepingOn(sc),nextWho=envSleeperWho(sc);
  if(typeof sfx==='function')sfx('click');
  if(typeof toast==='function')toast(tr(nextOn?`Resident in bed: ${nextWho} sleeping (All Lights Out — Night)`:'Resident in bed: empty bed'));
  return nextOn;
}
function envDoorsState(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  if(typeof S!=='undefined'&&S&&S.env){
    if(S.env.doorsByScene&&sc in S.env.doorsByScene)return S.env.doorsByScene[sc];
    if(S.env.doors)return S.env.doors;
  }
  return null;
}
function envToggleDoors(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  const cur=envDoorsState(sc);
  const avail=['open','closet_open','safe_open','secret_open','case_open','broken_window','fusebox_destroyed','closed'].filter(v=>v==='open'||v==='closed'||typeof BGALT!=='undefined'&&BGALT[sc]&&BGALT[sc][v]);
  const idx=cur?avail.indexOf(cur):-1;
  const next=idx<0?avail[0]:idx<avail.length-1?avail[idx+1]:null;
  setFrameEnv({doors:next});
  if(typeof sfx==='function')sfx('click');
  if(typeof toast==='function')toast(tr(next?`Doors / state: ${next}`:'Doors / state: default'));
  return next;
}
function envLightningOn(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  if(typeof S!=='undefined'&&S&&S.env&&S.env.lightning!=null)return!!S.env.lightning;
  const ce=typeof S!=='undefined'&&S&&S.case&&S.case.env;
  return ce==='storm'||ce==='dark_storm'||ce==='midnight_storm';
}
function envWindOn(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  if(typeof S!=='undefined'&&S&&S.env&&S.env.wind!=null)return!!S.env.wind;
  const fe=FRAME_ENV[sc],ce=typeof S!=='undefined'&&S&&S.case&&S.case.env;
  return!!(fe&&fe.ext||envLightningOn(sc)||ce&&ce!=='standard');
}
function envLightningFlash(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  const now=typeof performance!=='undefined'?performance.now():0;
  if(ENV_STATE.boltUntil>now)return Math.min(1,(ENV_STATE.boltUntil-now)/420);
  if(!envLightningOn(sc))return 0;
  const cyc=(T||0)%320;
  const fl=cyc===12||cyc===13?.82:cyc===17||cyc===18?.54:cyc>18&&cyc<32?(32-cyc)/14*.22:0;
  if(cyc===12&&now-ENV_STATE.lastThunder>900&&typeof sfx==='function'){ENV_STATE.lastThunder=now;sfx('low')}
  return fl;
}
function envWindStep(){
  const sc=typeof S!=='undefined'&&S&&S.scene||'foyer',fe=FRAME_ENV[sc];
  const base=envWindOn(sc)?(fe&&fe.ext?.75:.48):.22;
  const g=.5+.32*Math.sin((T||0)*.019)+.18*Math.sin((T||0)*.051+1.7);
  const ov=typeof S!=='undefined'&&S&&S.env&&typeof S.env.windLevel==='number'?S.env.windLevel:null;
  ENV_STATE.gust=ov!=null?ov:Math.max(.1,Math.min(1,base*(.65+.7*g)));
  // Keep storm wind blowing consistently from upper-right to lower-left across all frames to match painted rain
  ENV_STATE.wx=1.0+ENV_STATE.gust*2.6;
  for(const w of windWisps){w.x-=ENV_STATE.wx*(.7+w.s*.25);w.y+=Math.sin((T+w.p)*.04)*.25;if(w.x<-120)w.x=W+80;else if(w.x>W+120)w.x=-80}
  for(const l of windLeaves){l.x-=ENV_STATE.wx*(.85+l.vx*.22);l.y+=l.vy+Math.sin((T+l.p)*.08)*.7;if(l.y>SH+20||l.x<-40||l.x>W+40){l.x=W+20;l.y=30+Math.random()*320}}
  return ENV_STATE.wx;
}
function setFrameEnv(opts){
  if(typeof S==='undefined'||!S)return null;
  S.env=S.env||{};
  if(opts){
    if('tod' in opts){if(opts.tod==null)delete S.env.tod;else S.env.tod=opts.tod}
    if('lightsOut' in opts){
      if(opts.lightsOut==null)delete S.env.lightsOut;
      else{S.env.lightsOut=!!opts.lightsOut;if(S.act&&S.act.off){if(opts.lightsOut)S.act.off[S.scene]=1;else delete S.act.off[S.scene]}}
    }
    if('fireplace' in opts){
      if(opts.fireplace==null){delete S.env.fireplace;if(S.env.fp)delete S.env.fp[S.scene]}
      else{S.env.fireplace=!!opts.fireplace;S.env.fp=S.env.fp||{};S.env.fp[S.scene]=!!opts.fireplace}
    }
    if('sleeping' in opts){
      if(opts.sleeping==null){delete S.env.sleeping;if(S.env.sleep)delete S.env.sleep[S.scene]}
      else{S.env.sleeping=!!opts.sleeping;S.env.sleep=S.env.sleep||{};S.env.sleep[S.scene]=!!opts.sleeping}
    }
    if('sleepWho' in opts){
      S.env.sleepWho=S.env.sleepWho||{};
      if(!opts.sleepWho)delete S.env.sleepWho[S.scene];
      else S.env.sleepWho[S.scene]=opts.sleepWho;
    }
    if('doors' in opts){
      S.env.doorsByScene=S.env.doorsByScene||{};
      if(!opts.doors){delete S.env.doors;delete S.env.doorsByScene[S.scene]}
      else{S.env.doors=opts.doors;S.env.doorsByScene[S.scene]=opts.doors}
    }
    if('lightning' in opts){if(opts.lightning==null)delete S.env.lightning;else S.env.lightning=!!opts.lightning}
    if('wind' in opts){if(opts.wind==null){delete S.env.wind;delete S.env.windLevel}else if(typeof opts.wind==='number'){S.env.wind=opts.wind>0;S.env.windLevel=opts.wind}else S.env.wind=!!opts.wind}
    if('forceBgKey' in opts){if(!opts.forceBgKey)delete S.env.forceBgKey;else S.env.forceBgKey=opts.forceBgKey}
    else if(opts.tod!==undefined||opts.lightsOut!==undefined||opts.fireplace!==undefined||opts.sleeping!==undefined||opts.sleepWho!==undefined||opts.doors!==undefined||opts.lightning!==undefined)delete S.env.forceBgKey;
    if(opts.triggerBolt||opts.flash){ENV_STATE.boltUntil=(typeof performance!=='undefined'?performance.now():0)+460;if(typeof sfx==='function')sfx('low')}
  }
  return getFrameEnv();
}
function getFrameEnv(sc){
  sc=sc||typeof S!=='undefined'&&S&&S.scene||'foyer';
  return{scene:sc,tod:envTod(sc),lightsOut:envLightsOut(sc),fireplace:envFireplaceOn(sc),sleeping:envSleepingOn(sc),sleepWho:envSleeperWho(sc),doors:envDoorsState(sc),lightning:envLightningOn(sc),wind:envWindOn(sc),gust:ENV_STATE.gust,wx:ENV_STATE.wx};
}
if(typeof window!=='undefined'){window.setFrameEnv=setFrameEnv;window.getFrameEnv=getFrameEnv;window.envToggleTod=envToggleTod;window.envFireplaceOn=envFireplaceOn;window.envToggleFireplace=envToggleFireplace;window.envSleepingOn=envSleepingOn;window.envToggleSleeping=envToggleSleeping;window.envSleeperWho=envSleeperWho;window.envDoorsState=envDoorsState;window.envToggleDoors=envToggleDoors}

function rain(a,splashes=false){
  if(typeof DBG!=='undefined'&&DBG.render&&!DBG.render.rain)return;
  ctx.save();
  const gust=ENV_STATE.gust||.4,slant=-(.19+gust*.08);
  for(const d of drops){
    const dy=d.l*d.z*(.92+gust*.22),dx=dy*slant;
    ctx.strokeStyle=`rgba(175,205,255,${a*d.z})`;ctx.lineWidth=d.z>.9?1.3:.9;
    ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x+dx,d.y+dy);ctx.stroke();
  }
  if(splashes){
    for(const rp of ripples){
      const t=((T+rp.p)%32)/32;
      ctx.strokeStyle=`rgba(190,220,255,${(1-t)*a*.9})`;ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(rp.x+t*slant*12,rp.y,2+t*14,.6+t*3,0,0,7);ctx.stroke();
      if(t<.25){ctx.fillStyle=`rgba(220,240,255,${a})`;ctx.fillRect(rp.x-1,rp.y-3*(1-t*4),1.5,2)}
    }
  }
  ctx.restore();
}

// Pre-rendered scanlines & vignette overlay for crisp noir atmosphere
const fxCv=document.createElement('canvas');let fxK=0;
function initFX(){if(fxK===K)return;fxK=K;fxCv.width=Math.round(W*K);fxCv.height=Math.round(SH*K);
  const fc=fxCv.getContext('2d');fc.setTransform(K,0,0,K,0,0);
  // subtle CRT scanlines
  fc.fillStyle='rgba(0,0,0,.16)';
  for(let y=0;y<SH;y+=3)fc.fillRect(0,y,W,1);
  // subtle film grain speckles
  const gr=rng(777);
  for(let i=0;i<1800;i++){
    fc.fillStyle=gr()<.5?'rgba(255,255,255,.018)':'rgba(0,0,0,.028)';
    fc.fillRect(gr()*W|0,gr()*SH|0,2,2);
  }
  // cinematic vignette
  const vg=fc.createRadialGradient(W/2,SH*.48,SH*.38,W/2,SH*.5,W*.65);
  vg.addColorStop(0,'rgba(0,0,0,0)');
  vg.addColorStop(.7,'rgba(4,2,12,.18)');
  vg.addColorStop(1,'rgba(2,0,8,.68)');
  fc.fillStyle=vg;fc.fillRect(0,0,W,SH);
}
function drawFX(){if(typeof DBG!=='undefined'&&DBG.render&&!DBG.render.fx)return;if(typeof decoOn==='function'&&decoOn())return decoFX(SH);initFX();ctx.drawImage(fxCv,0,0,W,SH)}
const BGVAR={};
const BG={};
// Backgrounds are baked at the painting's own resolution (up to 4× the logical size) and drawn scaled to it.
// Patch and extra coordinates stay in logical pixels. c.lw/c.lh = logical size, c.bk = bake scale.
function patchBg(g,src,[sx,sy,dx,dy,w,h,f]){const b=src.bk||1;
  const t=document.createElement('canvas');t.width=Math.round(w*b);t.height=Math.round(h*b);const tg=t.getContext('2d');
  tg.drawImage(src,sx*b,sy*b,w*b,h*b,0,0,t.width,t.height);tg.scale(b,b);tg.globalCompositeOperation='destination-in';
  for(const vert of[false,true]){const L=vert?h:w,gr=vert?tg.createLinearGradient(0,0,0,h):tg.createLinearGradient(0,0,w,0);
    gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(f/L,'#000');gr.addColorStop(1-f/L,'#000');gr.addColorStop(1,'rgba(0,0,0,0)');
    tg.fillStyle=gr;tg.fillRect(0,0,w,h)}
  g.drawImage(t,dx,dy,w,h);
}
function envBaseKey(k){return String(k||'foyer').split('__')[0].replace(/_dark$/,'')}
function bakeBg(key,from,patches,extra,opt){
  const sc=SCENES[key]||SCENES[envBaseKey(key)],isC=from instanceof HTMLCanvasElement;
  const[w,h]=from.lw?[from.lw,from.lh]:isC?[from.width,from.height]:sc&&sc.world||[W,SH];
  const bk=from.lw?from.bk:isC?1:Math.max(1,Math.min(4,(from.naturalWidth||w)/w));
  if(!(patches&&patches.length)&&!extra&&(opt&&opt.raw||!(typeof GAME!=='undefined'&&GAME.deco))){
    from.lw=w;from.lh=h;from.bk=bk;BG[key]=from;return;
  }
  const c=document.createElement('canvas');c.width=Math.round(w*bk);c.height=Math.round(h*bk);c.lw=w;c.lh=h;c.bk=bk;const g=c.getContext('2d');g.scale(bk,bk);
  g.drawImage(from,0,0,w,h);(patches||[]).forEach(p=>patchBg(g,c,p));if(extra)extra(g);
  if(typeof GAME!=='undefined'&&GAME.deco&&!(opt&&opt.raw)){
    // Bake only the warm sepia-noir radial vignette into the room background canvas (0 ms runtime cost),
    // leaving 100% of the film grain dynamic in decoFX() so the grain never looks static.
    const vg=g.createRadialGradient(w/2,h*.48,h*.38,w/2,h*.5,w*.65);
    vg.addColorStop(0,'rgba(0,0,0,0)');
    vg.addColorStop(.7,'rgba(12,8,6,.16)');
    vg.addColorStop(1,'rgba(6,4,3,.64)');
    g.fillStyle=vg;g.fillRect(0,0,w,h);
  }
  BG[key]=c;
}
function envBakeLightsOut(k,tod){
  const src=BG[k],fe=FRAME_ENV[k];if(!src||!fe)return src;
  const gk=`${k}__gen_${tod}`;if(BG[gk])return BG[gk];
  const w=src.lw||W,h=src.lh||SH,bk=src.bk||1;
  const c=document.createElement('canvas');c.width=src.naturalWidth||src.width||Math.round(w*bk);c.height=src.naturalHeight||src.height||Math.round(h*bk);c.lw=w;c.lh=h;c.bk=bk;
  const g=c.getContext('2d');g.scale(bk,bk);
  g.drawImage(src,0,0,w,h);
  const isNight=tod==='night';
  // 1. Extinguish electric fixtures smoothly
  for(const[ex,ey,ew,eh]of fe.el||[]){
    const cx=ex+ew/2,cy=ey+eh/2,r=Math.max(ew,eh)*1.35;
    const gr=g.createRadialGradient(cx,cy,r*.08,cx,cy,r);
    gr.addColorStop(0,isNight?'rgba(4,5,10,.88)':'rgba(8,11,20,.82)');
    gr.addColorStop(.55,isNight?'rgba(4,5,10,.52)':'rgba(8,11,20,.44)');
    gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr;g.fillRect(cx-r,cy-r,r*2,r*2);
  }
  // 2. Overall lights-out tonal grade (Early Evening keeps cool window twilight; Night is deeper pitch dark)
  g.fillStyle=fe.ext?(isNight?'rgba(3,5,12,.64)':'rgba(6,10,22,.36)'):(isNight?'rgba(3,4,9,.72)':'rgba(6,9,18,.54)');
  g.fillRect(0,0,w,h);
  // 3. In Early Evening, exterior windows act as the primary cool twilight light source
  if(!isNight&&!fe.ext){
    g.save();g.globalCompositeOperation='screen';
    for(const[wx,wy,ww,wh]of fe.wn||[]){
      const cx=wx+ww/2,cy=wy+wh/2,r=Math.max(ww,wh)*1.9;
      const wg=g.createRadialGradient(cx,cy,Math.min(ww,wh)*.15,cx,cy,r);
      wg.addColorStop(0,'rgba(115,150,210,.26)');
      wg.addColorStop(.48,'rgba(70,100,155,.12)');
      wg.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=wg;g.fillRect(cx-r,cy-r,r*2,r*2);
    }
    g.restore();
  }else if(isNight&&!fe.ext){
    // At Night, exterior seen through windows is almost pitch black
    for(const[wx,wy,ww,wh]of fe.wn||[]){
      g.fillStyle='rgba(2,3,7,.62)';
      g.fillRect(wx,wy,ww,wh);
    }
  }
  // 4. Preserve warm hearth / lantern glow where present in Early Evening
  if(!isNight){
    g.save();g.globalCompositeOperation='screen';
    for(const[fx,fy,fw,fh]of[...(fe.fl||[]),...(fe.cd||[])]){
      const cx=fx+fw/2,cy=fy+fh/2,r=Math.max(95,Math.max(fw,fh)*1.8);
      const fg=g.createRadialGradient(cx,cy,4,cx,cy,r);
      fg.addColorStop(0,'rgba(255,175,85,.32)');
      fg.addColorStop(.5,'rgba(215,115,45,.12)');
      fg.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=fg;g.fillRect(cx-r,cy-r,r*2,r*2);
    }
    g.restore();
  }
  BG[gk]=c;return c;
}
const _BGALT_LOADING={};
function envHasAlt(b,v){
  const fk=`${b}__${v}`;
  if(BG[fk])return true;
  if(typeof BGALT!=='undefined'&&BGALT[b]&&BGALT[b][v]){envEnsureBgAlt(fk);return true;}
  return false;
}
function envEnsureBgAlt(fk){
  if(BG[fk]||_BGALT_LOADING[fk])return!!BG[fk];
  const i=fk.indexOf('__');if(i<0||typeof BGALT==='undefined')return false;
  const b=fk.slice(0,i),v=fk.slice(i+2),src=BGALT[b]&&BGALT[b][v];
  if(!src)return false;
  _BGALT_LOADING[fk]=true;
  const im=new Image();
  im.onload=()=>{delete _BGALT_LOADING[fk];bakeBg(fk,im,null,null,{raw:true})};
  im.onerror=()=>{delete _BGALT_LOADING[fk]};
  im.src=src;
  return false;
}
function envPreloadScene(b){
  if(!b||typeof BGALT==='undefined')return;
  b=envBaseKey(b);
  if(!BGALT[b])return;
}
if(typeof window!=='undefined'){window.envEnsureBgAlt=envEnsureBgAlt;window.envPreloadScene=envPreloadScene}
function envHasStormCanvas(b){
  const lo=envLightsOut(b),tod=envTod(b),fp=envFireplaceOn(b),fe=FRAME_ENV[b];
  if(fe&&fe.ext&&envHasAlt(b,'storm_1dir'))return!!BG[`${b}__storm_1dir`];
  if(lo){
    if(fp&&envHasAlt(b,`lights_out_fireplace_${tod}_storm`))return!!BG[`${b}__lights_out_fireplace_${tod}_storm`];
    const sw=envSleeperWho(b);
    if(tod==='night'&&envSleepingOn(b)&&(sw&&envHasAlt(b,`sleep_storm_${sw}`)||envHasAlt(b,'lights_out_night_sleeping_storm')))return!!(sw&&BG[`${b}__sleep_storm_${sw}`]||BG[`${b}__lights_out_night_sleeping_storm`]);
    if(envHasAlt(b,`lights_out_${tod}_storm`))return!!BG[`${b}__lights_out_${tod}_storm`];
  }else if(envHasAlt(b,'lit_storm')){
    return!!BG[`${b}__lit_storm`];
  }
  return false;
}
function envActiveBgKey(k){
  const b=envBaseKey(k);
  if(typeof S!=='undefined'&&S&&S.env&&S.env.forceBgKey){
    envEnsureBgAlt(S.env.forceBgKey);
    if(BG[S.env.forceBgKey])return S.env.forceBgKey;
  }
  const pick=v=>{if(envHasAlt(b,v)&&BG[`${b}__${v}`])return`${b}__${v}`;return null;};
  const dr=envDoorsState(b);
  if(dr==='open'){const r=pick('doors_open');if(r)return r;}
  if(dr==='closed'){const r=pick('doors_closed');if(r)return r;}
  if(dr){const r=pick(dr);if(r)return r;}
  const lo=envLightsOut(b),tod=envTod(b),fp=envFireplaceOn(b),fe=FRAME_ENV[b];
  const st=envLightningOn(b)||envLightningFlash(b)>0;
  if(fe&&fe.ext){
    if(st){const r=pick('storm_1dir');if(r)return r;}
    if(tod==='night'||lo){const r=pick('deep_night');if(r)return r;}
    if(tod==='night'&&BG[b]){envBakeLightsOut(b,'night');return`${b}__gen_night`}
    return BG[k]?k:b;
  }
  if(lo){
    if(fp){
      if(st){
        const r=pick(`lights_out_fireplace_${tod}_storm`)||pick('lights_out_fireplace_early_evening_storm');
        if(r)return r;
      }
      const r=pick(`lights_out_fireplace_${tod}`)||pick('lights_out_fireplace_early_evening');
      if(r)return r;
    }
    if(tod==='night'&&envSleepingOn(b)){
      const sw=envSleeperWho(b);
      if(st){
        const r=sw&&pick(`sleep_storm_${sw}`)||pick('lights_out_night_sleeping_storm');
        if(r)return r;
      }
      const r=sw&&pick(`sleep_dark_${sw}`)||pick('lights_out_night_sleeping');
      if(r)return r;
    }
    if(st){
      const r=pick(`lights_out_${tod}_storm`)||pick('lights_out_early_evening_storm');
      if(r)return r;
    }
    const r=pick(`lights_out_${tod}`)||pick('lights_out_early_evening');
    if(r)return r;
    if(BG[b]&&fe){envBakeLightsOut(b,tod);return`${b}__gen_${tod}`}
  }else{
    if(st){const r=pick('lit_storm');if(r)return r;}
  }
  return BG[k]?k:b;
}
function envBgCanvas(k){
  const ak=envActiveBgKey(k);
  return BG[ak]||BG[k]||BG[envBaseKey(k)];
}
function drawBoltPath(x0,y0,dx,dy,len,seed){
  const r=rng(seed);
  ctx.beginPath();ctx.moveTo(x0,y0);
  let x=x0,y=y0;const steps=7;
  for(let i=1;i<=steps;i++){
    x+=dx*(len/steps)+(r()-.5)*18;
    y+=dy*(len/steps)+(r()-.2)*8;
    ctx.lineTo(x,y);
    if(i===3||i===5){
      ctx.moveTo(x,y);
      ctx.lineTo(x+(r()>.5?18:-18)+dx*16,y+22+r()*14);
      ctx.moveTo(x,y);
    }
  }
  ctx.stroke();
}
function envWorldDraw(k){
  const fe=FRAME_ENV[k];if(!fe)return;
  const lo=envLightsOut(k),tod=envTod(k),fl=envLightningFlash(k),windOn=envWindOn(k),gust=ENV_STATE.gust||.4,wx=ENV_STATE.wx||1.4;
  ctx.save();
  // 1. Subtle flame flicker & wind-draft guttering on active hearth/candle sources
  if(!lo||tod==='early_evening'){
    const srcs=lo?[...(fe.fl||[]),...(fe.cd||[])]:(fe.fl||[]);
    const sway=windOn?Math.sin((T||0)*.22)*wx*.9:0;
    for(let i=0;i<srcs.length;i++){
      const[fx,fy,fw,fh]=srcs[i],cx=fx+fw/2+sway,cy=fy+fh/2,r=Math.max(45,Math.max(fw,fh)*1.15);
      const pulse=.06+.03*Math.sin((T||0)*.17+i*2.1);
      glow(cx,cy,r,'rgba(255,185,95,1)',pulse);
    }
  }
  // 2. Wind effects: window casement rain/draft streaks (interiors) & wind-swept mist/leaves (exteriors)
  if(windOn){
    if(fe.ext){
      for(const w of windWisps){
        const a=(.04+gust*.06)*(tod==='night'?.65:1);
        const gr=ctx.createLinearGradient(w.x,w.y,w.x+w.w,w.y);
        gr.addColorStop(0,'rgba(175,200,235,0)');
        gr.addColorStop(.5,`rgba(175,200,235,${a})`);
        gr.addColorStop(1,'rgba(175,200,235,0)');
        ctx.fillStyle=gr;ctx.fillRect(w.x,w.y,w.w,6);
      }
      for(const l of windLeaves){
        ctx.save();ctx.translate(l.x,l.y);ctx.rotate(((T||0)+l.p)*.09);
        ctx.fillStyle=tod==='night'?'rgba(45,38,30,.65)':'rgba(95,68,38,.72)';
        ctx.beginPath();ctx.ellipse(0,0,l.r*1.5,l.r*.7,0,0,7);ctx.fill();ctx.restore();
      }
    }else if(fe.wn&&fe.wn.length&&gust>.35){
      const slant=-(.19+gust*.08);
      for(const[x0,y0,ww,wh]of fe.wn){
        ctx.save();ctx.beginPath();ctx.rect(x0,y0,ww,wh);ctx.clip();
        ctx.strokeStyle=`rgba(180,210,250,${.08+gust*.1})`;ctx.lineWidth=.9;
        const spanH=Math.max(16,wh+16),spanW=Math.max(16,ww+16);
        for(let i=0;i<5;i++){
          const ty=((T||0)*6+i*29)%spanH-8;
          const cyc=(((T||0)*6+i*29)/spanH)|0;
          const bx=x0+8+((i*47+cyc*31)%spanW);
          const rx=bx+ty*slant,ry=y0+ty;
          ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx+12*slant,ry+12);ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
  // 4. Directional weather "lighting" (lightning bolts + window light shafts + mullion shadows)
  if(fl>0&&!envHasStormCanvas(k)){
    const[bx,by,dx,dy]=fe.st||[480,80,-.35,.9];
    if(fe.ext){
      const sg=ctx.createLinearGradient(bx,0,bx+dx*320,SH);
      sg.addColorStop(0,`rgba(210,232,255,${fl*.78})`);
      sg.addColorStop(.55,`rgba(135,180,245,${fl*.38})`);
      sg.addColorStop(1,`rgba(50,80,135,${fl*.14})`);
      ctx.fillStyle=sg;ctx.fillRect(0,0,W,SH);
      ctx.save();
      ctx.strokeStyle=`rgba(235,248,255,${Math.min(1,fl*1.25)})`;ctx.lineWidth=2.2;
      ctx.shadowColor='#8ec5ff';ctx.shadowBlur=14;
      drawBoltPath(bx,by,dx*.35,1,155,((T||0)/4|0)+17);
      ctx.restore();
    }else if(fe.wn&&fe.wn.length){
      ctx.save();ctx.globalCompositeOperation='screen';
      for(let wi=0;wi<fe.wn.length;wi++){
        const[wx0,wy0,ww,wh]=fe.wn[wi],wcx=wx0+ww/2,wcy=wy0+wh/2,wr=Math.max(ww,wh)*.95;
        // Soft screen-blended window bloom (preserves mullions, leaded glass, and banister silhouettes)
        const wg=ctx.createRadialGradient(wcx,wcy,2,wcx,wcy,wr);
        wg.addColorStop(0,`rgba(215,235,255,${fl*.65})`);
        wg.addColorStop(.65,`rgba(155,195,245,${fl*.32})`);
        wg.addColorStop(1,'rgba(90,130,200,0)');
        ctx.fillStyle=wg;ctx.fillRect(wcx-wr,wcy-wr,wr*2,wr*2);
        // Lightning bolt in primary exterior window
        if(wi===fe.wn.length-1){
          ctx.save();ctx.beginPath();ctx.rect(wx0+4,wy0+2,ww-8,wh-6);ctx.clip();
          ctx.strokeStyle=`rgba(235,248,255,${Math.min(1,fl*1.05)})`;ctx.lineWidth=1.5;
          drawBoltPath(wx0+ww*.58,wy0+2,dx*.22,1,Math.min(wh-8,72),((T||0)/4|0)+wi*31);
          ctx.restore();
        }
        // Soft angled volumetric window shaft (feathered top & bottom so there is no hard edge)
        const sx=dx*220,sy=Math.max(110,dy*210);
        const sg=ctx.createLinearGradient(wcx,wy0+wh*.7,wcx+sx,wy0+wh+sy);
        sg.addColorStop(0,'rgba(185,218,255,0)');
        sg.addColorStop(.22,`rgba(185,218,255,${fl*.24})`);
        sg.addColorStop(.65,`rgba(125,170,235,${fl*.1})`);
        sg.addColorStop(1,'rgba(70,110,180,0)');
        ctx.fillStyle=sg;
        ctx.beginPath();
        ctx.moveTo(wx0+4,wy0+wh*.7);ctx.lineTo(wx0+ww-4,wy0+wh*.7);
        ctx.lineTo(wx0+ww+sx*1.15,wy0+wh+sy);ctx.lineTo(wx0+sx*.75,wy0+wh+sy);
        ctx.closePath();ctx.fill();
      }
      // Subtle room bounce flash
      ctx.fillStyle=`rgba(155,195,250,${fl*(lo?.18:.1)})`;
      ctx.fillRect(0,0,W,SH);
      ctx.restore();
    }
  }
  ctx.restore();
}
function bg(k){
  if(typeof DBG!=='undefined'&&DBG.render&&!DBG.render.bg){
    R(0,0,W,SH,'#070910');
    ctx.save();ctx.strokeStyle='rgba(90,120,170,.14)';ctx.lineWidth=1;
    for(let x=0;x<=W;x+=48){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,SH);ctx.stroke()}
    for(let y=0;y<=SH;y+=48){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
    ctx.restore();
    return;
  }
  const c=envBgCanvas(k);if(c)ctx.drawImage(c,0,0,c.lw||c.width,c.lh||c.height);else R(0,0,W,SH,'#000');
  if(!(typeof DBG!=='undefined'&&DBG.render&&!DBG.render.rain))envWorldDraw(envBaseKey(k));
}

// Draws a vector figure offscreen (at render scale K), then grades it to the scene's light so it sits in the painting.
const pcv=document.createElement('canvas');pcv.width=520;pcv.height=560;const pctx=hiDpi(pcv.getContext('2d'));pctx.imageSmoothingEnabled=true;pctx.imageSmoothingQuality='high';const mcv=document.createElement('canvas');mcv.width=520;mcv.height=560;const mctx=mcv.getContext('2d');mctx.imageSmoothingEnabled=true;mctx.imageSmoothingQuality='high';
function litFig(x,y,s,fn,refl){
  const rawLit=typeof DBG!=='undefined'&&DBG.render&&!DBG.render.lit;
  const scKey=typeof S!=='undefined'&&S&&S.scene||'foyer',lo=envLightsOut(scKey),tod=envTod(scKey),fl=envLightningFlash(scKey);
  const main=ctx;ctx=pctx;
  pctx.setTransform(K,0,0,K,0,0);pctx.imageSmoothingEnabled=true;pctx.imageSmoothingQuality='high';pctx.globalCompositeOperation='source-over';pctx.globalAlpha=1;pctx.clearRect(110,180,300,380);
  fn(260,540);
  if(!rawLit){
  pctx.globalCompositeOperation='source-atop';
  const effTint=fl>.15?`rgba(175,210,255,${Math.min(.42,fl*.48)})`:lo?(tod==='night'?'rgba(10,16,32,.46)':'rgba(24,40,72,.34)'):s.tint;
  if(effTint){pctx.fillStyle=effTint;pctx.fillRect(110,180,300,380)}
  if(s.lights){let best=null;for(const l of s.lights)if(!best||Math.abs(l[0]-x)<Math.abs(best[0]-x))best=l;
    const right=best[0]>x,gr=pctx.createLinearGradient(right?250:270,0,right?290:230,0);
    gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,lo?(tod==='night'?'rgba(90,120,175,.22)':'rgba(130,170,230,.38)'):best[1]);pctx.globalAlpha=.7;pctx.fillStyle=gr;pctx.fillRect(110,180,300,380);pctx.globalAlpha=1}
  if(s.plights){const sx=Math.round(110*K),sy=Math.round(180*K),sw=Math.round(300*K),sh=Math.round(380*K);
    mctx.globalCompositeOperation='copy';mctx.drawImage(pcv,sx,sy,sw,sh,sx,sy,sw,sh);
    if(s.shade){const g=pctx.createLinearGradient(0,540-s.shade[0],0,540);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,s.shade[1]);pctx.globalCompositeOperation='source-atop';pctx.fillStyle=g;pctx.fillRect(110,180,300,380)}
    pctx.globalCompositeOperation='screen';
    for(const L of s.plights){const lx=260+L.x-x,ly=540+L.y-y,g=pctx.createRadialGradient(lx,ly,0,lx,ly,L.r);g.addColorStop(0,L.c);g.addColorStop(1,'rgba(0,0,0,0)');pctx.fillStyle=g;pctx.fillRect(110,180,300,380)}
    pctx.globalCompositeOperation='destination-in';pctx.drawImage(mcv,sx,sy,sw,sh,110,180,300,380)}
  let dk=s.dark||1;
  if(lo)dk=Math.min(dk,tod==='night'?.42:.58);
  if(fl>0)dk=Math.min(1,dk+fl*.45);
  if(dk<1){pctx.globalCompositeOperation='source-atop';pctx.fillStyle=`rgba(0,0,0,${1-dk})`;pctx.fillRect(110,180,300,380)}
  }
  pctx.globalCompositeOperation='source-over';
  ctx=main;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  const sx=Math.round(110*K),sy=Math.round(180*K),sw=Math.round(300*K),sh=Math.round(380*K);
  if(refl){ctx.save();ctx.globalAlpha=refl;ctx.translate(x,y);ctx.scale(1,-.8);ctx.drawImage(pcv,sx,sy,sw,sh,-150,-360,300,380);ctx.restore()}
  ctx.drawImage(pcv,sx,sy,sw,sh,x-150,y-360,300,380);
}


const _SPR_ACTIVE=new Set(),SPR_MAX_ACTIVE=56;
let _sprLastWarmScene='',_sprLastWarmT=-999;
function _sprEvict(){
  if(_SPR_ACTIVE.size<=SPR_MAX_ACTIVE)return;
  const pin=new Set();
  if(typeof PLAYER!=='undefined')for(const st of['idle','walk','walk_up','walk_down','talk','run'])pin.add(PLAYER+'_'+st);
  if(typeof S!=='undefined'&&S&&S.scene&&typeof ACTORS!=='undefined'){
    for(const a of(ACTORS[S.scene]||[]))for(const st of['idle','walk','talk'])pin.add(a.c+'_'+st);
  }
  const cand=[..._SPR_ACTIVE].filter(o=>!pin.has(o._key)&&(T-(o._lastT||0))>180).sort((a,b)=>(a._lastT||0)-(b._lastT||0));
  while(_SPR_ACTIVE.size>SPR_MAX_ACTIVE&&cand.length){
    const v=cand.shift();_SPR_ACTIVE.delete(v);
    if(v._img){v._img.onload=null;v._img.src='';v._img=null;v._ready=false}
  }
}
function sprWarmScene(sc){
  if(!sc||typeof PCIMG==='undefined'||typeof ACTORS==='undefined')return;
  if(sc===_sprLastWarmScene&&T-_sprLastWarmT<120)return;
  _sprLastWarmScene=sc;_sprLastWarmT=T;
  const touch=k=>{const o=PCIMG[k];if(o){o._key=k;void o.ready}};
  if(typeof PLAYER!=='undefined')for(const st of['idle','walk','walk_up','walk_down','talk'])touch(PLAYER+'_'+st);
  for(const a of(ACTORS[sc]||[]))for(const st of['idle','walk','talk'])touch(a.c+'_'+st);
}
function SPR(src,m){const o={...m,src,_img:null,_ready:false,_lastT:0,_key:''};
  const ensure=()=>{o._lastT=typeof T==='number'?T:0;if(!o._img){const im=new Image();im.onload=()=>{o._ready=true;_SPR_ACTIVE.add(o);_sprEvict()};im.onerror=()=>{o._img=null};im.src=src;o._img=im}};
  Object.defineProperty(o,'img',{get(){ensure();return o._img}});
  Object.defineProperty(o,'ready',{get(){ensure();return o._ready},set(v){o._ready=v}});
  return o}
function drawSheet(o,x,y,face,h,fr){const k=h/(o.ch-2),im=o.img,
  rows=Math.max(1,Math.ceil((o.n||1)/(o.cols||1))),srY=im.naturalHeight&&o.ch?im.naturalHeight/(rows*o.ch):1,
  cols=rows===1&&im.naturalWidth&&o.cw&&srY?Math.max(1,Math.round(im.naturalWidth/(o.cw*srY))):(o.cols||1),
  N=rows===1?cols:(o.n||1);
  let i=fr!=null?fr:Math.floor(T/(o.sp||5))%(o.pp&&N>1?2*N-2:N);if(o.pp&&N>1&&i>=N)i=2*N-2-i;
  const srX=im.naturalWidth&&cols&&o.cw?im.naturalWidth/(cols*o.cw):1;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(x,y);ctx.scale(face*k,k);ctx.drawImage(im,(i%cols)*o.cw*srX,Math.floor(i/cols)*o.ch*srY,o.cw*srX,o.ch*srY,-o.ax,-o.ay,o.cw,o.ch);ctx.restore()}
