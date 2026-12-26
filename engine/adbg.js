// Animation debug overlay. Open with F4 (or add ?adbg to the URL); close with F4 or the X button. Inert while closed.
// Needs the exported CHARS/PCIMG/pcFrame, so it does nothing in games without sprite animation.
// Hooks: pcChar -> adbgHook (observes/overrides the playing state), core keydown -> adbgKey, core click -> adbgClick, boot loop -> adbgDraw.
// Mouse: "Play as" swaps the player's sprite for any character · "On screen" picks which figure is inspected ·
//        a button per state forces it (click again = restart) · AUTO returns to the normal state machine · click a thumbnail to freeze on that frame.
// Keys:  Tab = next figure · Up/Down + Enter = pick/force state · Backspace = auto · / = pause · , . = step · [ ] = speed · \ = guides
const ADBG={on:false,sel:'player',seen:{},D:{},log:[],guides:true,row:0,page:0,issues:null,btns:[],orig:null,puppet:null,SPD:[.125,.25,.5,1,2]};
try{ADBG.on=/[?&]adbg\b/.test(location.search)}catch(e){}
function adbgD(k){return ADBG.D[k]||(ADBG.D[k]={force:null,paused:false,speed:1,clk:0,name:null,lastT:null,raw:null,px:null,py:null,pT:0,vel:0})}
function adbgHook(k,o,st,x,y,hh,face){
  const needSeen=ADBG.on||(typeof DBG!=='undefined'&&DBG.ov&&DBG.ov.chars);
  if(!needSeen)return o;
  if(!ADBG.on){ADBG.seen[k]={x,y,hh,face,m:ctx.getTransform(),o,st,T,fr:o?pcFrame(o):0};return o}
  const C=CHARS[k],A=C&&C.anim,D=adbgD(k);let r=o;
  if(D.force&&A&&A.st&&A.st[D.force])r={...A.st[D.force],name:D.force,t:0};
  if(o&&D.raw!==o.name){ADBG.log.unshift({T,k,from:D.raw,to:o.name,sig:[st.mode,st.dir,st.moving?'move':'still',st.cause||''].join(' ')});ADBG.log.length=Math.min(ADBG.log.length,40);D.raw=o.name}
  if(r){
    if(D.lastT!==T){const dt=D.lastT==null?0:T-D.lastT;D.lastT=T;
      if(r.name!==D.name){D.name=r.name;D.clk=D.force||D.paused?0:r.t}
      else if(D.force||D.paused||D.speed!==1)D.clk+=D.paused?0:dt*D.speed;else D.clk=r.t;
      if(D.px!=null&&T!==D.pT){const v=Math.hypot(x-D.px,y-D.py)/(T-D.pT)*60;D.vel=D.vel*.8+v*.2}D.px=x;D.py=y;D.pT=T}
    if(D.force||D.paused||D.speed!==1)r={...r,t:D.clk}}
  ADBG.seen[k]={x,y,hh,face,m:ctx.getTransform(),o:r,st,T,fr:r?pcFrame(r):0};
  return r}
// Replace the player's sprite with another character's (null restores the real one).
function adbgPlayAs(key){
  if(!ADBG.orig)ADBG.orig=CHARS[PLAYER];
  CHARS[PLAYER]=key?CHARS[key]:ADBG.orig;ADBG.puppet=key||null;delete PCA[PLAYER];delete ADBG.D[PLAYER];ADBG.sel=PLAYER;ADBG.row=0;ADBG.page=0}
function adbgToggle(on){
  ADBG.on=on===undefined?!ADBG.on:on;
  if(!ADBG.on){if(ADBG.puppet)adbgPlayAs(null);ADBG.orig=null;ADBG.D={};ADBG.seen={};ADBG.log=[];ADBG.btns=[]}
  ADBG.issues=null}
function adbgStep(k,d){const sn=ADBG.seen[k],o=sn&&sn.o,D=adbgD(k);if(!o)return;D.paused=true;const n=o.n,f=sn.fr+d,t=o.mode==='once'?Math.max(0,Math.min(n-1,f)):((f%n)+n)%n;D.clk=(t+.5)*60/o.fps;D.name=o.name}
function adbgSeenKeys(){return Object.keys(ADBG.seen).filter(q=>ADBG.seen[q].T>=T-2).sort((a,b)=>a===PLAYER?-1:b===PLAYER?1:a<b?-1:1)}
function adbgKey(e){
  if(e.key==='F4'){e.preventDefault();adbgToggle();return true}
  if(!ADBG.on||e.ctrlKey||e.altKey||e.metaKey)return false;
  const k=ADBG.sel,D=adbgD(k),A=CHARS[k]&&CHARS[k].anim,names=A&&A.st?Object.keys(A.st):[],sn=ADBG.seen[k],o=sn&&sn.o;
  const perPage=24;
  switch(e.key){
    case'Tab':{const ks=adbgSeenKeys();if(ks.length)ADBG.sel=ks[(ks.indexOf(k)+(e.shiftKey?-1:1)+ks.length)%ks.length];ADBG.row=0;ADBG.page=0;break}
    case'ArrowUp':ADBG.row=Math.max(0,ADBG.row-1);ADBG.page=Math.floor(ADBG.row/perPage);break;
    case'ArrowDown':ADBG.row=Math.min(names.length-1,ADBG.row+1);ADBG.page=Math.floor(ADBG.row/perPage);break;
    case'PageUp':ADBG.page=Math.max(0,ADBG.page-1);ADBG.row=ADBG.page*perPage;break;
    case'PageDown':ADBG.page=Math.min(Math.max(0,Math.ceil(names.length/perPage)-1),ADBG.page+1);ADBG.row=ADBG.page*perPage;break;
    case'Enter':{const n=names[ADBG.row];if(n){D.force=n;D.name=null;D.paused=false}break}
    case'Backspace':D.force=null;D.paused=false;D.speed=1;D.name=null;break;
    case'/':if(o){D.paused=!D.paused;D.clk=o.t}break;
    case',':adbgStep(k,-1);break;case'.':adbgStep(k,1);break;
    case'[':D.speed=ADBG.SPD[Math.max(0,ADBG.SPD.indexOf(D.speed)-1)];if(o)D.clk=o.t;break;
    case']':D.speed=ADBG.SPD[Math.min(ADBG.SPD.length-1,ADBG.SPD.indexOf(D.speed)+1)];if(o)D.clk=o.t;break;
    case'\\':ADBG.guides=!ADBG.guides;break;
    default:return false}
  e.preventDefault();return true}
function adbgClick(x,y){
  if(!ADBG.on||x<W-304)return false;
  for(const b of ADBG.btns)if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h){b.fn();break}
  return true}
// Static sheet checks over already-loaded character states without triggering 804 lazy Image() loads at once.
function adbgCheck(){const out=[];
  for(const k in CHARS){const A=CHARS[k].anim;if(!A||!A.st)continue;
    for(const n in A.st){const s=A.st[n];if(!s||!s.a)continue;const im=PCIMG[s.a],id=k+'.'+n;
      if(!im){out.push(id+': no image');continue}
      if(!im._img||!im._ready)continue;
      const w=im.img.naturalWidth,h=im.img.naturalHeight,rows=Math.ceil(s.n/s.cols),sr=s.cols&&s.cw?Math.max(1,Math.round(w/(s.cols*s.cw))):1;
      if(w!==s.cols*s.cw*sr)out.push(`${id}: sheet ${w}px wide, expected ${s.cols}x${s.cw*sr}=${s.cols*s.cw*sr}`);
      if(h<rows*s.ch*sr)out.push(`${id}: sheet ${h}px tall, needs ${rows}x${s.ch*sr}=${rows*s.ch*sr}`);
      if(!(s.fps>0))out.push(id+': fps is 0')}}
  return out}
function adbgGuides(s,sel){
  const r=s.o;ctx.save();ctx.setTransform(s.m);ctx.lineWidth=1;ctx.font='bold 9px monospace';ctx.textAlign='center';
  if(sel){
    ctx.strokeStyle='rgba(255,60,60,.95)';ctx.beginPath();ctx.moveTo(s.x-14,s.y);ctx.lineTo(s.x+14,s.y);ctx.moveTo(s.x,s.y-6);ctx.lineTo(s.x,s.y+6);ctx.stroke();
    ctx.strokeStyle='rgba(255,220,60,.8)';ctx.beginPath();ctx.moveTo(s.x-30,s.y-s.hh);ctx.lineTo(s.x+30,s.y-s.hh);ctx.stroke();
    if(r&&r.cw){const k2=s.hh/r.ch,w=r.cw*k2,ax=(r.ax??r.cw/2)*k2,f=s.face*(r.flip?-1:1),l=f<0?s.x-(w-ax):s.x-ax,t=s.y-(r.ay??r.ch)*k2;
      ctx.setLineDash([4,3]);ctx.strokeStyle='rgba(60,230,255,.9)';ctx.strokeRect(l,t,w,r.ch*k2);ctx.setLineDash([])}}
  if(r){const t=`${s.k} ${r.name} ${s.fr+1}/${r.n}`;ctx.fillStyle='rgba(0,0,0,.7)';const w=ctx.measureText(t).width+6;ctx.fillRect(s.x-w/2,s.y-s.hh-16,w,12);
    ctx.fillStyle=sel?'#ffe36a':'#bfe6ff';ctx.fillText(t,s.x,s.y-s.hh-7)}
  ctx.restore()}
function adbgDraw(){
  if(!ADBG.on)return;
  for(const k in ADBG.seen){ADBG.seen[k].k=k;if(ADBG.seen[k].T>=T-2&&ADBG.guides)adbgGuides(ADBG.seen[k],k===ADBG.sel)}
  const k=ADBG.sel,sn=ADBG.seen[k],D=adbgD(k),A=CHARS[k]&&CHARS[k].anim,names=A&&A.st?Object.keys(A.st):[],r=sn&&sn.T>=T-2?sn.o:null;
  ADBG.issues=adbgCheck();
  const B=ADBG.btns=[];
  ctx.save();ctx.setTransform(K,0,0,K,0,0);ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const px=W-300,pw=294;let y=14;ctx.fillStyle='rgba(6,8,16,.92)';ctx.fillRect(px-4,0,pw+8,H);
  const L=(t,c,sz)=>{ctx.font=(sz||10)+'px monospace';ctx.fillStyle=c||'#cfd8e8';ctx.fillText(t,px,y);y+=(sz||10)+3};
  // Button: label, box, handler; on = highlighted, dim = greyed (e.g. a state with no sheet).
  const btn=(t,x,yy,w,h,fn,on,dim)=>{const hv=inside({x,y:yy,w,h},mx,my);B.push({x,y:yy,w,h,fn});
    ctx.fillStyle=on?'rgba(255,227,106,.28)':hv?'rgba(255,255,255,.2)':'rgba(255,255,255,.08)';ctx.fillRect(x,yy,w,h);
    ctx.strokeStyle=on?'#ffe36a':'rgba(255,255,255,.22)';ctx.strokeRect(x+.5,yy+.5,w-1,h-1);
    ctx.font='9px monospace';ctx.fillStyle=dim?'#6f7890':on?'#ffe36a':'#dfe8f6';ctx.textAlign='center';ctx.fillText(t,x+w/2,yy+h-3);ctx.textAlign='left'};
  const grid=(items,cols,h,fn)=>{const w=Math.floor((pw-(cols-1)*3)/cols);items.forEach((it,i)=>btn(it.t,px+(i%cols)*(w+3),y+Math.floor(i/cols)*(h+2),w,h,()=>fn(it),it.on,it.dim));y+=Math.ceil(items.length/cols)*(h+2)+3};
  L('ANIMATION DEBUG','#ffe36a',11);y-=13;btn('X',px+pw-18,2,18,14,()=>adbgToggle(),false);btn('F4',px+pw-42,2,22,14,()=>adbgToggle(),false);y+=13;
  L('Play as (swaps player sprite):','#9fe0ff',9);
  const chars=Object.keys(CHARS).filter(c=>c!==PLAYER&&CHARS[c].anim&&CHARS[c].anim.st&&CHARS[c].anim.entry);
  grid([{t:'(original)',on:!ADBG.puppet,k:null},...chars.map(c=>({t:c.replace(/^@/,'@').slice(0,10),on:ADBG.puppet===c,k:c}))],4,13,it=>adbgPlayAs(it.k));
  const seen=adbgSeenKeys();L('Inspect (figures on screen):','#9fe0ff',9);
  grid(seen.map(c=>({t:c===PLAYER&&ADBG.puppet?'player='+ADBG.puppet:c,on:c===k,k:c})),3,13,it=>{ADBG.sel=it.k;ADBG.row=0;ADBG.page=0});
  if(r){const st=sn.st,cyc=r.n/r.fps;
    L(`${k}: ${r.name}  frame ${sn.fr+1}/${r.n}  ${r.fps}fps ${r.mode||'loop'}`,'#fff',9);
    L(`auto: ${D.raw||'-'}${D.force?'  FORCED: '+D.force:''}`,D.force?'#ff9a6a':'#cfd8e8',9);
    L(`ctx: ${st.mode} ${st.dir} ${st.moving?'moving':'still'} cause=${st.cause||'-'} · ${D.vel.toFixed(0)}px/s (${r.cw||'?'}x${r.ch||'?'})`,'#cfd8e8',9)}
  else L(k in ADBG.seen?'(not drawn this frame)':'(not on screen)','#ff8a8a',9);
  L(`loaded sheet issues: ${ADBG.issues.length}${ADBG.issues.length?'  e.g. '+ADBG.issues[0]:''}`,ADBG.issues.length?'#ff8a8a':'#8fe38f',9);y+=1;
  grid([{t:'AUTO',on:!D.force&&!D.paused&&D.speed===1},{t:D.paused?'PLAY':'PAUSE',on:D.paused},{t:'< step'},{t:'step >'},{t:'slower'},{t:'x'+D.speed,on:D.speed!==1},{t:'faster'},{t:'guides',on:ADBG.guides}],4,13,it=>{
    if(it.t==='AUTO'){D.force=null;D.paused=false;D.speed=1;D.name=null}
    else if(it.t==='PLAY'||it.t==='PAUSE'){if(r){D.paused=!D.paused;D.clk=r.t}}
    else if(it.t==='< step')adbgStep(k,-1);else if(it.t==='step >')adbgStep(k,1);
    else if(it.t==='slower'){D.speed=ADBG.SPD[Math.max(0,ADBG.SPD.indexOf(D.speed)-1)];if(r)D.clk=r.t}
    else if(it.t==='faster'){D.speed=ADBG.SPD[Math.min(ADBG.SPD.length-1,ADBG.SPD.indexOf(D.speed)+1)];if(r)D.clk=r.t}
    else if(it.t==='guides')ADBG.guides=!ADBG.guides});
  const perPage=24,totalPages=Math.max(1,Math.ceil(names.length/perPage));
  ADBG.page=Math.max(0,Math.min(totalPages-1,ADBG.page||0));
  const pStart=ADBG.page*perPage,pageNames=names.slice(pStart,pStart+perPage);
  L(`States (${names.length} total — page ${ADBG.page+1}/${totalPages}):`,'#9fe0ff',9);
  if(totalPages>1){
    y-=12;
    btn('◀ Prev',px+pw-88,y-1,42,12,()=>{ADBG.page=(ADBG.page+totalPages-1)%totalPages},false);
    btn('Next ▶',px+pw-42,y-1,42,12,()=>{ADBG.page=(ADBG.page+1)%totalPages},false);
    y+=12;
  }
  grid(pageNames.map(n=>({t:`${n.slice(0,13)} ${A.st[n].n}`,on:D.force===n||!D.force&&r&&r.name===n,dim:!A.st[n].a,n})),3,13,it=>{D.force=it.n;D.name=null;D.paused=false;ADBG.row=names.indexOf(it.n)});
  if(r){const im=PCIMG[r.a];
    if(im&&im.ready){const cw=r.cw||im.img.naturalWidth/r.cols,ch=r.ch||im.img.naturalHeight,rows=Math.max(1,Math.ceil((r.n||1)/(r.cols||1))),
      srX=im.img.naturalWidth&&r.cols&&cw?im.img.naturalWidth/(r.cols*cw):1,srY=im.img.naturalHeight&&ch?im.img.naturalHeight/(rows*ch):1,
      th=40,tw=Math.max(16,Math.min(28,Math.floor(th*cw/ch))),per=Math.max(1,Math.floor(pw/(tw+2)));
      for(let i=0;i<r.n;i++){const cx=px+(i%per)*(tw+2),cy=y+Math.floor(i/per)*(th+2);
        B.push({x:cx,y:cy,w:tw,h:th,fn:()=>{D.paused=true;D.clk=(i+.5)*60/r.fps;D.name=r.name}});
        ctx.fillStyle=i===sn.fr?'rgba(255,227,106,.35)':'rgba(255,255,255,.05)';ctx.fillRect(cx,cy,tw,th);
        ctx.drawImage(im.img,(i%r.cols)*cw*srX,Math.floor(i/r.cols)*ch*srY,cw*srX,ch*srY,cx,cy,tw,th);
        ctx.strokeStyle=i===sn.fr?'#ffe36a':'rgba(255,255,255,.18)';ctx.strokeRect(cx+.5,cy+.5,tw-1,th-1);
        ctx.strokeStyle='rgba(255,60,60,.7)';const ax=cx+(r.ax??cw/2)/cw*tw;ctx.beginPath();ctx.moveTo(ax,cy);ctx.lineTo(ax,cy+th);ctx.stroke()}
      y+=Math.ceil(r.n/per)*(th+2)+3}
    else L('(loading sprite sheet…)','#ff8a8a',9)}
  if(typeof CINE_EMOS!=='undefined'&&typeof CINE_DBG!=='undefined'){
    L('Close-Up Emotion & Step Machine (override):','#9fe0ff',9);
    grid([{t:'AUTO',on:!CINE_DBG.emo,e:null},...CINE_EMOS.map(e=>({t:e.slice(0,6),on:CINE_DBG.emo===e,e}))],4,12,it=>{CINE_DBG.emo=it.e});
    grid([{t:'STEP AUTO',on:CINE_DBG.vis==null,v:null},{t:'STEP IDLE',on:CINE_DBG.vis===0,v:0},{t:'STEP TALK',on:CINE_DBG.vis===1,v:1}],3,12,it=>{CINE_DBG.vis=it.v});
  }
  L('state changes (newest first):','#9fe0ff',9);
  for(const e of ADBG.log.filter(e=>e.k===k).slice(0,3))L(`${String(e.T).padStart(6)} ${e.from||'-'} > ${e.to}  [${e.sig}]`,'#cfd8e8',8);
  y=H-6;L('keys: Tab · Up/Down+Enter · PgUp/PgDn · Bksp auto · / pause · , . step · [ ] speed · F4','#8893aa',8);
  ctx.restore()}

// ============================================================================
// F5 DEBUG & DRAW MODE MENU (All Draw Modes, Overlays, Env/Lighting, Teleport, Sim)
// ============================================================================
const DBG={
  on:false,
  tab:0, // 0: Draw & Overlays, 1: Env & Lighting, 2: Scene Teleport, 3: Sim & Case, 4: Sprites (F4)
  ov:{walk:false,masks:false,hs:false,path:false,lights:false,chars:false,depth:false,grid:false},
  maskFilter:0, // 0 = all layers (1..8), 1..8 = only layer L
  render:{bg:true,masks:true,lit:true,fx:true,rain:true,ui:true},
  simPaused:false,
  simSpeed:1,
  revealCase:false,
  btns:[]
};
try{if(/[?&]dbg\b/.test(location.search)){DBG.on=true;DBG.ov.walk=true;DBG.ov.masks=true;DBG.ov.hs=true}}catch(e){}

const DBG_MASK_COLS=['#f43f5e','#fb923c','#facc15','#4ade80','#2dd4bf','#38bdf8','#818cf8','#e879f9'];
const DBG_WALK_COLS={
  floor:['rgba(74,222,128,.20)','#4ade80'],
  stairs:['rgba(250,204,21,.22)','#facc15'],
  water:['rgba(56,189,248,.22)','#38bdf8'],
  deep:['rgba(99,102,241,.24)','#818cf8'],
  hole:['rgba(244,63,94,.26)','#f43f5e'],
  block:['rgba(251,146,60,.26)','#fb923c']
};

function dbgToggle(on){
  DBG.on=on===undefined?!DBG.on:!!on;
  if(!DBG.on)DBG.btns=[];
}
if(typeof window!=='undefined'){window.DBG=DBG;window.dbgToggle=dbgToggle}

function dbgAllOverlaysOn(){
  return DBG.ov.walk&&DBG.ov.masks&&DBG.ov.hs&&DBG.ov.path&&DBG.ov.lights&&DBG.ov.chars&&DBG.ov.depth;
}
function dbgSetAllOverlays(v){
  DBG.ov.walk=DBG.ov.masks=DBG.ov.hs=DBG.ov.path=DBG.ov.lights=DBG.ov.chars=DBG.ov.depth=!!v;
}

function dbgKey(e){
  if(e.key==='F5'&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    e.preventDefault();dbgToggle();return true;
  }
  if(!DBG.on||e.ctrlKey||e.altKey||e.metaKey)return false;
  if(e.key==='Escape'){
    e.preventDefault();dbgToggle(false);return true;
  }
  if(e.key>='1'&&e.key<='5'){
    const ti=parseInt(e.key,10)-1;
    if(ti===4){adbgToggle(true);DBG.tab=0}else DBG.tab=ti;
    e.preventDefault();return true;
  }
  return false;
}

function dbgClick(x,y,right){
  if(!DBG.on)return false;
  for(const b of DBG.btns){
    if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h){b.fn(right);return true}
  }
  // Consume clicks inside the debug panel box so they don't walk the player
  if(DBG.box&&inside(DBG.box,x,y))return true;
  return false;
}

// Normalise either flat [x0, y0, x1, y1, ...] or paired [[x0, y0], ...] polygon vertex arrays into [[x, y], ...].
function dbgPolyPts(p){
  if(!p||!p.length)return[];
  if(typeof p[0]==='number'){
    const out=[];
    for(let i=0;i+1<p.length;i+=2)out.push([p[i],p[i+1]]);
    return out;
  }
  return p;
}

function dbgPolyCentroid(p){
  const pts=dbgPolyPts(p);
  if(!pts.length)return[0,0];
  let sx=0,sy=0;
  for(const[x,y]of pts){sx+=x;sy+=y}
  return[sx/pts.length,sy/pts.length];
}

function dbgTag(x,y,txt,col,bgCol){
  ctx.save();
  ctx.font='bold 9px monospace';
  const w=ctx.measureText(txt).width+6;
  ctx.fillStyle=bgCol||'rgba(4,6,14,.82)';
  ctx.fillRect(x-w/2,y-9,w,12);
  ctx.strokeStyle=col||'#fff';
  ctx.lineWidth=.75;
  ctx.strokeRect(x-w/2+.5,y-9+.5,w-1,11);
  ctx.fillStyle=col||'#fff';
  ctx.textAlign='center';ctx.textBaseline='alphabetic';
  ctx.fillText(txt,x,y);
  ctx.restore();
}

// World-space overlays (drawn inside render() while camera translation is active)
function dbgDrawWorld(s){
  if(!s)return;
  const o=DBG.ov;
  if(!o.walk&&!o.masks&&!o.hs&&!o.path&&!o.lights&&!o.chars&&!o.depth&&!o.grid)return;
  const[ww,wh]=s.world||[W,SH];
  ctx.save();

  // 0. Coordinate Grid
  if(o.grid){
    ctx.strokeStyle='rgba(255,255,255,.10)';ctx.lineWidth=1;ctx.font='8px monospace';ctx.fillStyle='rgba(255,255,255,.38)';
    for(let gx=0;gx<=ww;gx+=50){
      ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,wh);ctx.stroke();
      if(gx%100===0)ctx.fillText(String(gx),gx+2,10);
    }
    for(let gy=0;gy<=wh;gy+=50){
      ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(ww,gy);ctx.stroke();
      if(gy%100===0)ctx.fillText(String(gy),2,gy-2);
    }
  }

  // 1. Depth-scale horizon lines (s.depth)
  if(o.depth){
    const[y0,s0,y1,s1]=s.depth||[185,.78,325,1.05];
    ctx.save();ctx.setLineDash([6,4]);ctx.lineWidth=1.2;
    ctx.strokeStyle='#38bdf8';ctx.beginPath();ctx.moveTo(0,y0);ctx.lineTo(ww,y0);ctx.stroke();
    dbgTag(68,y0-4,`DEPTH FAR y=${y0} (${s0.toFixed(2)}x)`,'#38bdf8');
    ctx.strokeStyle='#a78bfa';ctx.beginPath();ctx.moveTo(0,y1);ctx.lineTo(ww,y1);ctx.stroke();
    dbgTag(72,y1-4,`DEPTH NEAR y=${y1} (${s1.toFixed(2)}x)`,'#a78bfa');
    if(S&&S.p){
      const psc=typeof scaleAt==='function'?scaleAt(s,S.p.x,S.p.y):(S.p.sc||1);
      ctx.strokeStyle='rgba(255,227,106,.6)';ctx.beginPath();ctx.moveTo(0,S.p.y);ctx.lineTo(ww,S.p.y);ctx.stroke();
      dbgTag(ww-80,S.p.y-4,`PLAYER y=${S.p.y|0} (${psc.toFixed(2)}x)`,'#ffe36a');
    }
    ctx.restore();
  }

  // 2. Walkable Areas (s.walk)
  if(o.walk&&s.walk){
    s.walk.forEach((w,wi)=>{
      const pts=dbgPolyPts(w.p);if(pts.length<3)return;
      const on=!w.show||w.show();
      const t=w.t||'floor',[fill,stroke]=DBG_WALK_COLS[t]||DBG_WALK_COLS.floor;
      ctx.save();
      if(!on)ctx.globalAlpha=.35;
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.closePath();
      ctx.fillStyle=fill;ctx.fill();
      ctx.strokeStyle=stroke;ctx.lineWidth=1.4;
      if(t==='hole'||t==='block')ctx.setLineDash([4,3]);
      ctx.stroke();ctx.setLineDash([]);
      for(const[vx,vy]of pts){ctx.fillStyle=stroke;ctx.fillRect(vx-2,vy-2,4,4)}
      const[cx,cy]=dbgPolyCentroid(pts);
      dbgTag(cx,cy,`W${wi+1}:${t}${on?'':' (off)'}`,stroke);
      ctx.restore();
    });
  }

  // 3. Depth & Foreground Occlusion Masks (s.masks, 8 layers L1..L8)
  if(o.masks&&s.masks){
    const py=S&&S.p?S.p.y:0;
    s.masks.forEach((m,mi)=>{
      const pts=dbgPolyPts(m.p);if(pts.length<3)return;
      const lv=typeof maskLayerNum==='function'?maskLayerNum(m):(m.layer||1);
      if(DBG.maskFilter>0&&lv!==DBG.maskFilter)return;
      const col=DBG_MASK_COLS[(lv-1)%8]||'#f43f5e';
      const active=py<(m.base??999);
      ctx.save();
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.closePath();
      ctx.fillStyle=col+(active?'44':'1f');ctx.fill();
      ctx.strokeStyle=col;ctx.lineWidth=active?1.8:1.1;
      if(!active)ctx.setLineDash([3,3]);
      ctx.stroke();ctx.setLineDash([]);
      for(const[vx,vy]of pts){ctx.fillStyle=col;ctx.fillRect(vx-1.5,vy-1.5,3,3)}
      // Draw horizontal base y-cutoff line spanning polygon X bounds
      let minX=1e9,maxX=-1e9;
      for(const[vx]of pts){if(vx<minX)minX=vx;if(vx>maxX)maxX=vx}
      if(m.base!=null){
        ctx.strokeStyle=col;ctx.lineWidth=1;ctx.setLineDash([2,2]);
        ctx.beginPath();ctx.moveTo(minX,m.base);ctx.lineTo(maxX,m.base);ctx.stroke();ctx.setLineDash([]);
        ctx.fillStyle=col;ctx.fillRect((minX+maxX)/2-2,m.base-2,4,4);
      }
      const[cx,cy]=dbgPolyCentroid(pts);
      const nm=(m.n||m.id||m.name||`M${mi+1}`).replace(/^mask_\d+_/,'');
      dbgTag(cx,cy,`L${lv} ${nm.slice(0,14)} (y<${m.base|0})${active?' [OCCL]':''}`,col);
      ctx.restore();
    });
  }

  // 4. Hotspots, Exits, Light Switches & Hollow Walls (s.hs, HOLLOW_WALLS)
  if(o.hs){
    const hwObj=typeof HOLLOW_WALLS!=='undefined'&&HOLLOW_WALLS[S.scene];
    const allHs=[...(s.hs||[]),...(typeof caseHs==='function'?caseHs():[])];
    for(const h of allHs){
      if(h.show&&!h.show())continue;
      if(h.cond&&!h.cond())continue;
      const hn=h.n||h.name||h.id||'?';
      let toScene=h.to||'';
      if(!toScene&&typeof h.exit==='function'){
        const m=/go\(\s*["']([^"']+)["']/.exec(String(h.exit));
        if(m)toScene=m[1];
      }
      const isToggle=!!h.toggle,isExit=!!(h.exit||h.to);
      const isWall=!!(hwObj&&(hwObj.re?hwObj.re.test(hn):Array.isArray(hwObj)&&hwObj.some(w=>w.id===h.id)));
      const col=isToggle?'#facc15':isWall?'#e879f9':isExit?'#38bdf8':'#fb923c';
      ctx.save();
      let cx=0,cy=0;
      const pts=dbgPolyPts(h.p);
      if(pts.length>=3){
        ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
        for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
        ctx.closePath();
        ctx.fillStyle=col+'24';ctx.fill();
        ctx.strokeStyle=col;ctx.lineWidth=1.3;ctx.stroke();
        [cx,cy]=dbgPolyCentroid(pts);
      }else if(h.r){
        const rx=Array.isArray(h.r)?h.r[0]:h.r.x,ry=Array.isArray(h.r)?h.r[1]:h.r.y;
        const rw=Array.isArray(h.r)?h.r[2]:h.r.w,rh=Array.isArray(h.r)?h.r[3]:h.r.h;
        ctx.fillStyle=col+'24';ctx.fillRect(rx,ry,rw,rh);
        ctx.strokeStyle=col;ctx.lineWidth=1.3;ctx.strokeRect(rx+.5,ry+.5,rw-1,rh-1);
        cx=rx+rw/2;cy=ry+rh/2;
      }
      if(h.wx!=null||h.wy!=null){
        const wx=h.wx??cx,wy=h.wy??(s.fy||cy);
        ctx.strokeStyle=col;ctx.setLineDash([2,2]);
        ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(wx,wy);ctx.stroke();ctx.setLineDash([]);
        ctx.beginPath();ctx.arc(wx,wy,3.5,0,7);ctx.fillStyle=col;ctx.fill();
      }
      const tag=((isToggle?'💡 ':isExit?'🚪 ':isWall?'🧱 ':'')+hn+(toScene?` → ${toScene}`:'')).slice(0,28);
      dbgTag(cx,cy,tag,col);
      ctx.restore();
    }
  }

  // 5. Pathfinding Graph & Active Paths (walkGraph(s), s.links, S.p.path)
  if(o.path){
    ctx.save();
    if(s.walk&&typeof walkGraph==='function'){
      const G=walkGraph(s);
      if(G&&G.N){
        for(const n of G.N){
          ctx.fillStyle='rgba(56,189,248,.75)';ctx.fillRect(n.x-2,n.y-2,4,4);
        }
      }
    }
    if(s.links){
      ctx.strokeStyle='#facc15';ctx.lineWidth=1.5;ctx.setLineDash([3,2]);
      for(const l of s.links){
        const ax=l.a?l.a[0]:l.ax,ay=l.a?l.a[1]:l.ay,bx=l.b?l.b[0]:l.bx,by=l.b?l.b[1]:l.by;
        if(ax==null||ay==null||bx==null||by==null)continue;
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
        dbgTag((ax+bx)/2,(ay+by)/2,'LINK','#facc15');
      }
      ctx.setLineDash([]);
    }
    if(S&&S.p&&S.p.path&&S.p.path.length){
      ctx.strokeStyle='#4ade80';ctx.lineWidth=2.2;
      ctx.beginPath();ctx.moveTo(S.p.x,S.p.y);
      for(const pt of S.p.path){
        const px=Array.isArray(pt)?pt[0]:pt.x,py=Array.isArray(pt)?pt[1]:pt.y;
        ctx.lineTo(px,py);
      }
      ctx.stroke();
      const last=S.p.path[S.p.path.length-1];
      const lx=Array.isArray(last)?last[0]:last.x,ly=Array.isArray(last)?last[1]:last.y;
      ctx.beginPath();ctx.arc(lx,ly,4,0,7);ctx.fillStyle='#4ade80';ctx.fill();
    }
    ctx.restore();
  }

  // 6. Lighting & Weather Rig (FRAME_ENV[S.scene], s.plights)
  if(o.lights){
    const b=typeof envBaseKey==='function'?envBaseKey(S&&S.scene||'foyer'):String(S&&S.scene||'foyer').split('__')[0],fe=typeof FRAME_ENV!=='undefined'&&FRAME_ENV[b];
    ctx.save();
    if(fe){
      const drawRects=(arr,col,lbl)=>{
        for(const[rx,ry,rw,rh]of arr||[]){
          ctx.fillStyle=col+'22';ctx.fillRect(rx,ry,rw,rh);
          ctx.strokeStyle=col;ctx.lineWidth=1.3;ctx.strokeRect(rx+.5,ry+.5,rw-1,rh-1);
          dbgTag(rx+rw/2,ry+rh/2,lbl,col);
        }
      };
      drawRects(fe.wn,'#38bdf8','WIN');
      drawRects(fe.el,'#facc15','ELEC');
      drawRects(fe.fl,'#fb923c','FIRE');
      drawRects(fe.cd,'#fde047','CANDLE');
      if(fe.st){
        const[sx,sy,dx,dy]=fe.st;
        ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+dx*55,sy+dy*55);ctx.stroke();
        dbgTag(sx,sy-8,`STORM (${dx.toFixed(2)},${dy.toFixed(2)})`,'#38bdf8');
      }
    }
    const pls=typeof envPointLights==='function'?envPointLights(s):(s.plights||[]);
    for(const pl of pls){
      const lx=Array.isArray(pl)?pl[0]:pl.x,ly=Array.isArray(pl)?pl[1]:pl.y;
      const lr=Array.isArray(pl)?pl[2]:pl.r,lc=Array.isArray(pl)?pl[3]:(pl.c||'255,200,120'),la=Array.isArray(pl)?pl[4]:(pl.a||.2);
      const colStr=String(lc).startsWith('#')||String(lc).startsWith('rgb')?lc:`rgb(${lc})`;
      ctx.strokeStyle=colStr;
      ctx.lineWidth=1.2;ctx.setLineDash([4,4]);
      ctx.beginPath();ctx.arc(lx,ly,lr,0,7);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle=colStr;ctx.beginPath();ctx.arc(lx,ly,3,0,7);ctx.fill();
      dbgTag(lx,ly-8,`PL r=${lr}`,colStr);
    }
    ctx.restore();
  }

  // 7. Character Sprite Boxes, Ground-Contact Crosshairs & Anchors (works without F4 open)
  if(o.chars){
    for(const k in ADBG.seen){
      const sn=ADBG.seen[k];if(!sn||sn.T<T-2)continue;
      sn.k=k;adbgGuides(sn,true);
    }
  }

  ctx.restore();
}

// Screen-space F5 Debug Menu UI + top-left HUD badge when overlays are active
function dbgDrawMenu(){
  const anyOv=DBG.ov.walk||DBG.ov.masks||DBG.ov.hs||DBG.ov.path||DBG.ov.lights||DBG.ov.chars||DBG.ov.depth||DBG.ov.grid;
  const anyRenderOff=!DBG.render.bg||!DBG.render.masks||!DBG.render.lit||!DBG.render.fx||!DBG.render.rain||!DBG.render.ui;
  if(!DBG.on&&!anyOv&&!anyRenderOff&&!DBG.simPaused&&DBG.simSpeed===1&&!DBG.revealCase)return;

  ctx.save();ctx.setTransform(K,0,0,K,0,0);ctx.textAlign='left';ctx.textBaseline='alphabetic';

  // Compact active-status pill when F5 menu is closed but debug modes are active
  if(!DBG.on){
    const flags=[];
    if(DBG.ov.walk)flags.push('WALK');
    if(DBG.ov.masks)flags.push(DBG.maskFilter?`MASKS:L${DBG.maskFilter}`:'MASKS');
    if(DBG.ov.hs)flags.push('HS');
    if(DBG.ov.path)flags.push('PATH');
    if(DBG.ov.lights)flags.push('LIGHTS');
    if(DBG.ov.chars)flags.push('CHARS');
    if(DBG.ov.depth)flags.push('DEPTH');
    if(DBG.simPaused)flags.push('SIM:PAUSED');
    else if(DBG.simSpeed!==1)flags.push(`SIM:${DBG.simSpeed}x`);
    if(DBG.revealCase)flags.push('CASE:REVEALED');
    const txt=`[F5 DBG] ${flags.join(' · ')||'RENDER OVERRIDE'}`;
    ctx.font='bold 9px monospace';
    const w=ctx.measureText(txt).width+10;
    ctx.fillStyle='rgba(8,10,20,.82)';ctx.fillRect(6,6,w,15);
    ctx.strokeStyle='#ffe36a';ctx.strokeRect(6.5,6.5,w-1,14);
    ctx.fillStyle='#ffe36a';ctx.fillText(txt,11,17);
  }

  // Optional Case Solution Banner along top of screen
  if(DBG.revealCase&&typeof S!=='undefined'&&S&&S.case){
    const c=S.case,wObj=typeof caseMe==='function'?caseMe(c.w):null,mObj=typeof caseMo==='function'?caseMo(c.m):null;
    const sol=`SOL: Killer=${c.k||'?'} · Victim=${c.v||'?'} · Means=${wObj&&wObj.n||c.w||'?'} · Motive=${mObj&&mObj.n||c.m||'?'} · Room=${c.s||'?'}`;
    ctx.font='bold 9px monospace';
    const sw=ctx.measureText(sol).width+12;
    ctx.fillStyle='rgba(40,8,16,.88)';ctx.fillRect(W/2-sw/2,4,sw,15);
    ctx.strokeStyle='#f43f5e';ctx.strokeRect(W/2-sw/2+.5,4.5,sw-1,14);
    ctx.fillStyle='#fda4af';ctx.textAlign='center';ctx.fillText(sol,W/2,15);ctx.textAlign='left';
  }

  if(!DBG.on){ctx.restore();return}

  const B=DBG.btns=[];
  const px=10,py=10,pw=ADBG.on?W-318:W-20,ph=H-20;
  DBG.box={x:px,y:py,w:pw,h:ph};

  // Backdrop panel
  ctx.fillStyle='rgba(7,10,18,.93)';ctx.fillRect(px,py,pw,ph);
  ctx.strokeStyle='rgba(255,227,106,.55)';ctx.lineWidth=1;ctx.strokeRect(px+.5,py+.5,pw-1,ph-1);

  const btn=(t,x,yy,w,h,fn,on,col)=>{
    const hv=inside({x,y:yy,w,h},mx,my);
    B.push({x,y:yy,w,h,fn});
    ctx.fillStyle=on?(col?col+'44':'rgba(255,227,106,.28)'):hv?'rgba(255,255,255,.18)':'rgba(255,255,255,.07)';
    ctx.fillRect(x,yy,w,h);
    ctx.strokeStyle=on?(col||'#ffe36a'):'rgba(255,255,255,.22)';
    ctx.strokeRect(x+.5,yy+.5,w-1,h-1);
    ctx.font='bold 9px monospace';
    ctx.fillStyle=on?(col||'#ffe36a'):'#e2e8f0';
    ctx.textAlign='center';ctx.fillText(t,x+w/2,yy+h-4);ctx.textAlign='left';
  };
  const hdr=(t,x,yy,c)=>{ctx.font='bold 10px monospace';ctx.fillStyle=c||'#9fe0ff';ctx.fillText(t,x,yy)};

  // Title bar + Tabs
  ctx.fillStyle='rgba(255,227,106,.10)';ctx.fillRect(px+1,py+1,pw-2,22);
  hdr('🛠 ASHWORTH DEBUG & DRAW MODE MENU (F5)',px+8,py+15,'#ffe36a');
  btn('F4 SPRITES',px+pw-114,py+4,64,15,()=>adbgToggle(),ADBG.on,'#38bdf8');
  btn('CLOSE [F5]',px+pw-46,py+4,42,15,()=>dbgToggle(false),false);

  const tabs=['1. Draw & Overlays','2. Env & Lighting','3. Scene Teleport (35)','4. Sim / Case / NPCs'];
  const tw=Math.floor((pw-16-(tabs.length-1)*4)/tabs.length);
  tabs.forEach((t,i)=>btn(t,px+8+i*(tw+4),py+26,tw,16,()=>{DBG.tab=i},DBG.tab===i));

  let y=py+54;
  const x0=px+10,cw=pw-20;
  const sc=typeof S!=='undefined'&&S&&S.scene||'foyer',sObj=typeof SCENES!=='undefined'&&SCENES[sc];

  // ==========================================================================
  // TAB 0: DRAW MODE & VISUAL OVERLAYS
  // ==========================================================================
  if(DBG.tab===0){
    const[wx,wy]=typeof toWorld==='function'?toWorld(mx,my):[mx,my];
    hdr(`ACTIVE SCENE: ${sc} (${typeof scName==='function'?scName(sc):sc}) · Cursor: (${mx|0}, ${my|0}) · World: (${wx|0}, ${wy|0})`,x0,y,'#ffe36a');
    y+=8;
    const oItems=[
      {t:'ALL OVERLAYS (MASTER)',on:dbgAllOverlaysOn(),col:'#ffe36a',fn:()=>dbgSetAllOverlays(!dbgAllOverlaysOn())},
      {t:`Walk Areas (${sObj&&sObj.walk?sObj.walk.length:0})`,on:DBG.ov.walk,col:'#4ade80',fn:()=>{DBG.ov.walk=!DBG.ov.walk}},
      {t:`Depth Masks 8L (${sObj&&sObj.masks?sObj.masks.length:0})`,on:DBG.ov.masks,col:'#f43f5e',fn:()=>{DBG.ov.masks=!DBG.ov.masks}},
      {t:`Hotspots & Exits (${sObj&&sObj.hs?sObj.hs.length:0})`,on:DBG.ov.hs,col:'#fb923c',fn:()=>{DBG.ov.hs=!DBG.ov.hs}},
      {t:'Nav Graph & Paths',on:DBG.ov.path,col:'#38bdf8',fn:()=>{DBG.ov.path=!DBG.ov.path}},
      {t:'Lighting & Storm Rig',on:DBG.ov.lights,col:'#facc15',fn:()=>{DBG.ov.lights=!DBG.ov.lights}},
      {t:'Character Boxes & Anchors',on:DBG.ov.chars,col:'#e879f9',fn:()=>{DBG.ov.chars=!DBG.ov.chars}},
      {t:'Depth Horizon Lines',on:DBG.ov.depth,col:'#a78bfa',fn:()=>{DBG.ov.depth=!DBG.ov.depth}},
      {t:'50px World Grid',on:DBG.ov.grid,col:'#94a3b8',fn:()=>{DBG.ov.grid=!DBG.ov.grid}}
    ];
    const cols=3,bw=Math.floor((cw-(cols-1)*4)/cols);
    oItems.forEach((it,i)=>btn(it.t,x0+(i%cols)*(bw+4),y+Math.floor(i/cols)*20,bw,17,it.fn,it.on,it.col));
    y+=Math.ceil(oItems.length/cols)*20+10;

    hdr('MASK DEPTH LAYER FILTER (L1 FRONT .. L8 BACK):',x0,y);y+=6;
    const mCounts=[0,0,0,0,0,0,0,0,0];
    for(const m of sObj&&sObj.masks||[]){const lv=typeof maskLayerNum==='function'?maskLayerNum(m):(m.layer||1);mCounts[0]++;mCounts[lv]=(mCounts[lv]||0)+1}
    const mw=Math.floor((cw-8*4)/9);
    btn(`ALL (${mCounts[0]})`,x0,y,mw,17,()=>{DBG.ov.masks=true;DBG.maskFilter=0},DBG.ov.masks&&DBG.maskFilter===0,'#ffe36a');
    for(let lv=1;lv<=8;lv++){
      btn(`L${lv} (${mCounts[lv]||0})`,x0+lv*(mw+4),y,mw,17,()=>{DBG.ov.masks=true;DBG.maskFilter=DBG.maskFilter===lv?0:lv},DBG.ov.masks&&DBG.maskFilter===lv,DBG_MASK_COLS[lv-1]);
    }
    y+=28;

    hdr('RENDER PIPELINE PASS TOGGLES (ISOLATE LAYERS):',x0,y);y+=6;
    const rItems=[
      {t:'1. Room Background (bg)',k:'bg'},
      {t:'2. Foreground Masks (maskRun)',k:'masks'},
      {t:'3. Character Lighting (litFig)',k:'lit'},
      {t:'4. 1920s Film Grain & Vignette',k:'fx'},
      {t:'5. Rain & Wind Particles',k:'rain'},
      {t:'6. Bottom Verbs & UI Panel',k:'ui'}
    ];
    rItems.forEach((it,i)=>btn((DBG.render[it.k]?'✓ ':'✗ ')+it.t,x0+(i%3)*(bw+4),y+Math.floor(i/3)*20,bw,17,()=>{DBG.render[it.k]=!DBG.render[it.k]},DBG.render[it.k],'#38bdf8'));
    y+=48;

    hdr('SCENE MASKS IN CURRENT ROOM (CLICK TO TOGGLE LOCK / INSPECT):',x0,y);y+=6;
    const masks=sObj&&sObj.masks||[];
    if(!masks.length){
      hdr('(No foreground occlusion masks in this scene)',x0,y+10,'#94a3b8');
    }else{
      const mc=4,mbw=Math.floor((cw-(mc-1)*4)/mc);
      masks.slice(0,24).forEach((m,i)=>{
        const lv=typeof maskLayerNum==='function'?maskLayerNum(m):(m.layer||1);
        const nm=(m.n||m.id||m.name||`mask_${i+1}`).replace(/^mask_\d+_/,'');
        btn(`L${lv}: ${nm.slice(0,16)} (y<${m.base|0})`,x0+(i%mc)*(mbw+4),y+Math.floor(i/mc)*17,mbw,15,()=>{DBG.ov.masks=true;DBG.maskFilter=DBG.maskFilter===lv?0:lv},DBG.maskFilter===lv,DBG_MASK_COLS[lv-1]);
      });
    }
  }

  // ==========================================================================
  // TAB 1: ENVIRONMENT & LIGHTING (LIVE VARIANT SWITCHER)
  // ==========================================================================
  else if(DBG.tab===1){
    const b=typeof envBaseKey==='function'?envBaseKey(sc):String(sc).split('__')[0],env=typeof getFrameEnv==='function'?getFrameEnv(b):{};
    const ak=typeof envActiveBgKey==='function'?envActiveBgKey(sc):sc;
    hdr(`SCENE: ${b} · ACTIVE BG CANVAS KEY: [ ${ak} ]${S&&S.env&&S.env.forceBgKey?' (FORCED OVERRIDE)':''}`,x0,y,'#ffe36a');
    y+=6;

    const cols=4,bw=Math.floor((cw-(cols-1)*4)/cols);
    const sw=typeof envSleeperWho==='function'?envSleeperWho(b):null;
    const dr=typeof envDoorsState==='function'?envDoorsState(b):null;
    const eBtns=[
      {t:env.lightsOut?'💡 Lights: OUT (Power Off)':'💡 Lights: ON (Lit)',on:env.lightsOut,col:'#facc15',fn:()=>setFrameEnv({lightsOut:!env.lightsOut})},
      {t:`🌙 Time: ${env.tod==='night'?'NIGHT':'EARLY EVENING'}`,on:env.tod==='night',col:'#818cf8',fn:()=>setFrameEnv({tod:env.tod==='night'?'early_evening':'night'})},
      {t:`🔥 Fireplace: ${env.fireplace?'BURNING':'OFF'}`,on:env.fireplace,col:'#fb923c',fn:()=>setFrameEnv({fireplace:!env.fireplace})},
      {t:`🛏 Bed: ${env.sleeping?`SLEEPING (${sw||'resident'})`:'EMPTY BED'}`,on:env.sleeping,col:'#e879f9',fn:()=>typeof envToggleSleeping==='function'?envToggleSleeping(b):setFrameEnv({sleeping:!env.sleeping})},
      {t:`⛈ Storm Variant: ${env.lightning?'ON':'OFF'}`,on:env.lightning,col:'#38bdf8',fn:()=>setFrameEnv({lightning:!env.lightning})},
      {t:'⚡ TRIGGER LIGHTNING BOLT',on:false,col:'#fde047',fn:()=>setFrameEnv({triggerBolt:true})},
      {t:`🚪 Doors: ${(dr||'default').toUpperCase()}`,on:!!dr,col:'#a3e635',fn:()=>typeof envToggleDoors==='function'?envToggleDoors(b):null},
      {t:'↺ Reset Env to Auto',on:false,col:'#94a3b8',fn:()=>setFrameEnv({tod:null,lightsOut:null,fireplace:null,sleeping:null,sleepWho:null,doors:null,lightning:null,wind:null,forceBgKey:null})}
    ];
    eBtns.forEach((it,i)=>btn(it.t,x0+(i%cols)*(bw+4),y+Math.floor(i/cols)*19,bw,16,it.fn,it.on,it.col));
    y+=44;

    hdr(`WIND: ${env.wind?'ON':'OFF'} (gust ${(env.gust||0).toFixed(2)}) · PRESETS:`,x0,y);y+=5;
    const wPresets=[{t:env.wind?'Wind: ON':'Wind: OFF',fn:()=>setFrameEnv({wind:!env.wind}),on:env.wind},{t:'Calm (0.15)',fn:()=>setFrameEnv({wind:.15}),on:Math.abs((env.gust||0)-.15)<.08},{t:'Breeze (0.35)',fn:()=>setFrameEnv({wind:.35}),on:Math.abs((env.gust||0)-.35)<.08},{t:'Tempest (1.0)',fn:()=>setFrameEnv({wind:1.0}),on:Math.abs((env.gust||0)-1.0)<.08}];
    wPresets.forEach((wp,i)=>btn(wp.t,x0+i*(bw+4),y,bw,15,wp.fn,wp.on,'#2dd4bf'));
    y+=22;

    // List all available BG keys for this room (base + BGALT variants + baked procedural)
    const keySet=new Set(Object.keys(typeof BG!=='undefined'?BG:{}).filter(k=>k===b||k.startsWith(b+'__')));
    keySet.add(b);
    if(typeof BGALT!=='undefined'&&BGALT[b])for(const v in BGALT[b])keySet.add(`${b}__${v}`);
    const allKeys=[...keySet].sort();
    hdr(`AVAILABLE BACKGROUND VARIANTS FOR "${b}" (${allKeys.length} TOTAL — CLICK TO FORCE PREVIEW):`,x0,y);y+=5;
    const vc=3,vbw=Math.floor((cw-(vc-1)*4)/vc);
    btn('AUTO (Follow Toggles)',x0,y,vbw,15,()=>setFrameEnv({forceBgKey:null}),!(S&&S.env&&S.env.forceBgKey),'#4ade80');
    allKeys.forEach((k,idx)=>{
      const i=idx+1;
      const c=typeof BG!=='undefined'&&BG[k],shortK=k===b?`${b} (base)`:k.slice(b.length+2);
      btn(`${shortK}${c?'':' …'}`,x0+(i%vc)*(vbw+4),y+Math.floor(i/vc)*17,vbw,15,()=>{if(typeof envEnsureBgAlt==='function')envEnsureBgAlt(k);setFrameEnv({forceBgKey:k})},ak===k,'#ffe36a');
    });
  }

  // ==========================================================================
  // TAB 2: SCENE TELEPORT GRID (ALL 35 SCENES)
  // ==========================================================================
  else if(DBG.tab===2){
    const keys=Object.keys(typeof SCENES!=='undefined'?SCENES:{});
    hdr(`CLICK ANY SCENE TO TELEPORT (${keys.length} SCENES — ★ = HAS LOSSLESS PNG LIGHTING VARIANTS):`,x0,y,'#ffe36a');
    y+=6;
    const cols=4,bw=Math.floor((cw-(cols-1)*4)/cols),bh=15;
    keys.forEach((k,i)=>{
      const hasAlt=typeof BGALT!=='undefined'&&!!BGALT[k]||Object.keys(typeof BG!=='undefined'?BG:{}).some(bk=>bk.startsWith(k+'__'));
      const isExt=typeof FRAME_ENV!=='undefined'&&FRAME_ENV[k]&&FRAME_ENV[k].ext;
      const altCnt=typeof BGALT!=='undefined'&&BGALT[k]?Object.keys(BGALT[k]).length:0;
      const lbl=(hasAlt?'★ ':'')+(isExt?'[EXT] ':'')+k+(altCnt?` (${altCnt+1})`:'');
      btn(lbl,x0+(i%cols)*(bw+4),y+Math.floor(i/cols)*(bh+3),bw,bh,()=>{
        if(typeof S!=='undefined'&&S){
          S.mode='play';if(typeof UI!=='undefined')UI.menu=null;
          if(S.env)delete S.env.forceBgKey;
          if(typeof go==='function')go(k,480);
        }
      },sc===k,hasAlt?'#4ade80':isExt?'#38bdf8':'#ffe36a');
    });
  }

  // ==========================================================================
  // TAB 3: SIMULATION / CASE / DETECTIVE / NPCS
  // ==========================================================================
  else if(DBG.tab===3){
    const sim=typeof S!=='undefined'&&S&&S.sim,cs=typeof S!=='undefined'&&S&&S.case;
    const clkTxt=sim&&typeof fmtClock==='function'?fmtClock(sim.clock):'--:--';
    const detKey=S&&S.det&&S.det.k||S&&typeof S.det==='string'&&S.det||'nora';
    const actIdx=sim?sim.act:-1,actName=actIdx>=0&&GAME.clock&&GAME.clock.acts&&GAME.clock.acts[actIdx]?GAME.clock.acts[actIdx].n:'Arrival';
    hdr(`SIM CLOCK: ${clkTxt} (${actName}) · Detective: ${detKey.toUpperCase()} · Inv: ${S&&S.inv?S.inv.length:0} items`,x0,y,'#ffe36a');
    y+=8;
    const cols=4,bw=Math.floor((cw-(cols-1)*4)/cols);
    const allLightsOff=!!(S&&S.act&&S.act.off&&S.act.off[sc]);
    const sBtns=[
      {t:DBG.simPaused?'▶ Resume Sim Clock':'⏸ Pause Sim Clock',on:DBG.simPaused,col:'#facc15',fn:()=>{DBG.simPaused=!DBG.simPaused}},
      {t:'Sim Speed: 1×',on:DBG.simSpeed===1,col:'#4ade80',fn:()=>{DBG.simSpeed=1}},
      {t:'Sim Speed: 4×',on:DBG.simSpeed===4,col:'#38bdf8',fn:()=>{DBG.simSpeed=4}},
      {t:'Sim Speed: 10×',on:DBG.simSpeed===10,col:'#e879f9',fn:()=>{DBG.simSpeed=10}},
      {t:'⏪ -15 Min',on:false,fn:()=>{if(sim){sim.clock=Math.max(0,sim.clock-15);sim.over=false}}},
      {t:'⏩ +15 Min',on:false,fn:()=>{if(typeof simTime==='function')simTime(15)}},
      {t:'⏭ +1 Hour',on:false,fn:()=>{if(typeof simTime==='function')simTime(60)}},
      {t:allLightsOff?'💡 Room Power: OFF':'⚡ Cut Room Power',on:allLightsOff,col:'#fb923c',fn:()=>{if(typeof actLight==='function')actLight(allLightsOff?1:0,sc)}},
      {t:`🕵 Detective: ${detKey==='tom'?'TOM':'NORA'}`,on:detKey==='tom',col:'#38bdf8',fn:()=>{const nk=detKey==='tom'?'nora':'tom';if(typeof detStart==='function')detStart(nk)}},
      {t:DBG.revealCase?'🔒 Hide Case Solution':'🔓 Reveal Case Solution',on:DBG.revealCase,col:'#f43f5e',fn:()=>{DBG.revealCase=!DBG.revealCase}},
      {t:'🎒 Give Next 7 Items',on:false,col:'#4ade80',fn:()=>{if(S&&typeof ITEMS!=='undefined'){S.inv=[];const ks=Object.keys(ITEMS);DBG.itemPage=((DBG.itemPage||0)+1)%Math.ceil(ks.length/7);ks.slice(DBG.itemPage*7,DBG.itemPage*7+7).forEach(k=>S.inv.push(k));sfx('pickup')}}},
      {t:'👥 Gather All Guests Here',on:false,col:'#a78bfa',fn:()=>{if(sim&&sim.ag){let i=0;for(const k in sim.ag){const n=sim.ag[k];if(n.gone)continue;n.scene=sc;n.x=180+(i%7)*85;n.y=sObj&&sObj.fy||380;n.moving=false;i++}}}}
    ];
    sBtns.forEach((it,i)=>btn(it.t,x0+(i%cols)*(bw+4),y+Math.floor(i/cols)*20,bw,17,it.fn,it.on,it.col));
    y+=68;

    hdr('PLAYER DEATH ANIMATION TESTER & REVIVE:',x0,y);y+=6;
    const causes=['blunt','poison','burn','drown','shot','stab','fall'];
    const dw=Math.floor((cw-7*4)/8);
    const isDead=S&&S.p&&S.p.mode==='dead';
    btn('✨ REVIVE',x0,y,dw,16,()=>{if(S&&S.p){S.p.mode='walk';S.p.dead=null;S.p.cause=null;S.p.alpha=1;S.p.oy=0;S.mode='play'}},!isDead,'#4ade80');
    causes.forEach((c,i)=>btn(`💀 ${c}`,x0+(i+1)*(dw+4),y,dw,16,()=>{if(S&&S.p){S.mode='play';S.p.mode='walk';if(typeof die==='function')die(c,'Debug test: '+c)}},isDead&&S.p.cause===c,'#f43f5e'));
    y+=26;

    hdr('NPCS & SUSPECTS (CLICK TO TELEPORT TO THEIR ROOM):',x0,y);y+=6;
    const npcs=sim&&sim.ag?Object.keys(sim.ag):Object.keys(typeof GAME!=='undefined'&&GAME.agents||{});
    const nc=3,nbw=Math.floor((cw-(nc-1)*4)/nc);
    npcs.forEach((k,i)=>{
      const n=sim&&sim.ag&&sim.ag[k]||GAME.agents[k]||{};
      const rm=n.scene||'foyer';
      const role=DBG.revealCase&&cs?(k===cs.k?' [KILLER]':k===cs.v?' [VICTIM]':''):'';
      const st=n.gone?'DEAD/GONE':n.moving?'walk':'idle';
      btn(`${k}: ${rm} (${st})${role}`,x0+(i%nc)*(nbw+4),y+Math.floor(i/nc)*17,nbw,15,()=>{if(rm&&typeof go==='function'){S.mode='play';if(typeof UI!=='undefined')UI.menu=null;go(rm,480)}},rm===sc,cs&&k===cs.k&&DBG.revealCase?'#f43f5e':rm===sc?'#4ade80':null);
    });
  }

  ctx.restore();
}

