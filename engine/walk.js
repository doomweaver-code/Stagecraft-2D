// Engine: 2D walking (floors, stairs, water, holes, ladders), pathfinding, falling, and the scene camera.
// A scene opts in with `walk:[...]`. Scenes without it keep the classic floor line (fy/minX/maxX).
const AREA_PRI={floor:0,stairs:1,water:2,deep:3,hole:4,block:5},AREA_MODE={floor:'walk',stairs:'stairs',water:'swim',deep:'dive',hole:'fall',block:'walk'};
const MOVE_SPEED={walk:1,stairs:.7,swim:.6,dive:.5,climb:.55},VW=1.4; // VW: vertical distance costs more (depth)
// Steepness needed before a step counts as up/down: only switch on genuinely vertical steps so horizontal room traversal stays side-facing.
function dirK(k){const c=typeof CHARS!=='undefined'&&CHARS[k],s=c&&c.anim&&c.anim.st;return s&&(s.walk_up||s.walk_down)?1.15:1.5}
// Direction with hysteresis: once up/down, stay until the step is clearly flatter (avoids flicker on zigzag paths).
function dirOf(prev,dx,dy,k){const r=Math.abs(dy)*VW/(Math.abs(dx)||.01),K=dirK(k);return(prev==='up'||prev==='down'?r>K*.75:r>K)?(dy<0?'up':'down'):'side'}
const is2D=s=>!!(s&&s.walk&&s.walk.length);
const worldOf=s=>s&&s.world||[W,SH];
const areaOn=a=>!a.show||a.show();
function inPoly(p,x,y){let c=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const xi=p[i],yi=p[i+1],xj=p[j],yj=p[j+1];
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
// Overlapping areas: the higher type wins (floor < stairs < water < deep < hole); hidden areas are ignored (a covered hole).
function areaAt(s,x,y){let b=null;for(const a of s.walk||[])if(areaOn(a)&&(!b||AREA_PRI[a.t]>=AREA_PRI[b.t])&&inPoly(a.p,x,y))b=a;return b}
const passable=a=>!!a&&a.t!=='block'&&(a.t!=='hole'||!!a.trap);
const solid=a=>!!a&&a.t!=='hole'&&a.t!=='block';
// Scenery masks (8 depth layers, 1 = Front … 8 = Back): runs fn() with every mask in front of an actor standing at feet-y `y` cut out.
// Each mask is clipped individually (ordered from back Layer 8 to front Layer 1) so overlapping masks across depth layers never cancel each other out.
function maskRun(s,y,fn){if(typeof DBG!=='undefined'&&DBG.render&&!DBG.render.masks){fn();return}
  const M=s&&s.masks;if(!M||!M.length){fn();return}
  const hide=M.filter(m=>m.p.length>=6&&(m.base==null?Math.max(...m.p.filter((_,i)=>i%2))>y:m.base>y)).sort((a,b)=>(+b.layer||1)-(+a.layer||1));
  if(!hide.length){fn();return}ctx.save();const wd=s.world||[960,480];
  for(const m of hide){ctx.beginPath();ctx.rect(-4e3,-4e3,8e3+wd[0],8e3+wd[1]);ctx.moveTo(m.p[0],m.p[1]);for(let i=2;i<m.p.length;i+=2)ctx.lineTo(m.p[i],m.p[i+1]);ctx.closePath();ctx.clip('evenodd')}
  try{fn()}finally{ctx.restore()}}
function scaleAt(s,x,y){const a=areaAt(s,x,y);if(a&&+a.sc)return+a.sc;
  if(s.depth){const[y0,s0,y1,s1]=s.depth,t=(y-y0)/((y1-y0)||1);return Math.max(.05,s0+(s1-s0)*t)}return s.psc||1}

// Cost of walking a straight segment; Infinity if it leaves the walkable areas. Endpoints are not checked.
function segCost(s,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/4)),w=Math.hypot(dx,dy*VW)/n;let c=0;
  for(let i=0;i<n;i++){const a=areaAt(s,ax+dx*(i+.5)/n,ay+dy*(i+.5)/n);if(i&&i<n-1&&!passable(a))return Infinity;c+=w/(a&&MOVE_SPEED[AREA_MODE[a.t]]||1)*(a&&a.kill&&!+a.ks?40:1)}return c}
function ladderCost(a,b){return Math.hypot(b.x-a.x,(b.y-a.y)*VW)/MOVE_SPEED.climb}

// Waypoints: area corners nudged to the walkable side, plus both ends of every ladder. Cached until an area shows/hides.
let WALKC=null;
function walkGraph(s){const sig=S.scene+'|'+(s.walk||[]).map(a=>areaOn(a)?1:0).join('')+'|'+(s.links||[]).map(L=>L.cut?1:0).join('');if(WALKC&&WALKC.sig===sig)return WALKC;
  const N=[],ok=(x,y)=>passable(areaAt(s,x,y));
  for(const a of s.walk){if(!areaOn(a))continue;const p=a.p,n=p.length/2;
    for(let i=0;i<n;i++){const x=p[i*2],y=p[i*2+1],pi=(i+n-1)%n,ni=(i+1)%n;
      const ux=p[pi*2]-x,uy=p[pi*2+1]-y,ul=Math.hypot(ux,uy)||1,vx=p[ni*2]-x,vy=p[ni*2+1]-y,vl=Math.hypot(vx,vy)||1;
      let bx=ux/ul+vx/vl,by=uy/ul+vy/vl,bl=Math.hypot(bx,by);if(bl<1e-3){bx=-uy/ul;by=ux/ul;bl=1}
      for(const k of[6,-6]){const qx=x+bx/bl*k,qy=y+by/bl*k;if(ok(qx,qy))N.push({x:qx,y:qy,l:null})}}}
  (s.links||[]).forEach((L,i)=>{if(!L.cut)N.push({x:L.a[0],y:L.a[1],l:i},{x:L.b[0],y:L.b[1],l:i})});
  return WALKC={sig,N,c:new Map()}}

function findPath(s,sx,sy,gx,gy){const G=walkGraph(s),st={x:sx,y:sy,l:null};
  (s.links||[]).forEach((L,i)=>{for(const e of[L.a,L.b])if(Math.hypot(e[0]-sx,e[1]-sy)<4)st.l=i});
  const N=[st,{x:gx,y:gy,l:null},...G.N],n=N.length;
  const edge=(a,b)=>a.l!=null&&a.l===b.l&&a!==b?ladderCost(a,b):segCost(s,a.x,a.y,b.x,b.y);
  const cost=(i,j)=>{if(i<2||j<2)return edge(N[i],N[j]);const k=i<j?i+','+j:j+','+i;let c=G.c.get(k);if(c===undefined)G.c.set(k,c=edge(N[i],N[j]));return c};
  const d=new Array(n).fill(Infinity),pr=new Array(n).fill(-1),done=new Array(n).fill(false);d[0]=0;
  for(;;){let u=-1;for(let i=0;i<n;i++)if(!done[i]&&d[i]<Infinity&&(u<0||d[i]<d[u]))u=i;if(u<0||u===1)break;done[u]=true;
    for(let v=1;v<n;v++)if(!done[v]){const c=d[u]+cost(u,v);if(c<d[v]){d[v]=c;pr[v]=u}}}
  if(d[1]===Infinity)return null;
  const out=[];for(let i=1;i>0;i=pr[i]){const a=N[pr[i]],b=N[i];out.unshift({x:b.x,y:b.y,lad:a.l!=null&&a.l===b.l?b.l:null})}return out}

// Closest point (ring search) that passes `test` (default: walkable).
function nearestWalk(s,x,y,test=passable){if(test(areaAt(s,x,y)))return[x,y];
  for(let r=3;r<800;r+=3){const k=Math.max(12,r*1.6|0);for(let i=0;i<k;i++){const a=i/k*Math.PI*2,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;if(test(areaAt(s,px,py)))return[px,py]}}return null}

function cantGo(){S.pending=null;me("I can't get there from here.");return false}
// Click target in world space. Clicking into a visible hole walks to its edge and jumps in.
function walkTo2D(x,y,noJump){const s=SCN(),p=S.p;if(busy())return false;const a=areaAt(s,x,y),jump=!noJump&&a&&a.t==='hole'&&!a.trap;
  const g=nearestWalk(s,x,y,jump?solid:passable);if(!g)return cantGo();
  const path=findPath(s,p.x,p.y,g[0],g[1]);if(!path)return cantGo();
  if(jump)path.push({x,y,lad:null});p.path=path;p.tx=g[0];p.ty=g[1];return true}

function wkArrive(){const p=S.p;if(!S.pending)return;const{h,verb,item}=S.pending;S.pending=null;const c=h.r[0]+h.r[2]/2,cy=h.r[1]+(h.r[3]||0)/2;
  if(Math.abs(c-p.x)>10)p.face=Math.sign(c-p.x);
  if(h.agent||Math.abs(c-p.x)>Math.max(42,(h.r[2]||0)*.55))p.dir='side';
  else if(p.y!=null&&p.y-cy>45)p.dir='up';
  act(h,verb,item)}
function wkSettle(s,p){const a=areaAt(s,p.x,p.y);p.mode=a&&a.t!=='hole'&&!(typeof actRowing==='function'&&actRowing(p))?AREA_MODE[a.t]:'walk';p.sc=scaleAt(s,p.x,p.y)}

function walkUpdate(){const s=SCN(),p=S.p;
  if(p.mode==='fall'){fallUpdate(s,p);return}
  hazards(s,p);if(p.mode==='dead')return;
  const t=p.path[0];if(!t){p.moving=false;p.walk=0;wkSettle(s,p);wkArrive();return}
  const L=t.lad!=null&&s.links&&s.links[t.lad],a=L?null:areaAt(s,p.x,p.y),mode=L?'climb':a&&a.t!=='hole'?AREA_MODE[a.t]:'walk';
  if(L){const ax=L.a[0],ay=L.a[1],bx=L.b[0]-ax,by=L.b[1]-ay,u=Math.max(0,Math.min(1,((p.x-ax)*bx+(p.y-ay)*by)/((bx*bx+by*by)||1)));
    const sa=scaleAt(s,ax,ay),sb=scaleAt(s,L.b[0],L.b[1]);p.sc=sa+(sb-sa)*u}else p.sc=scaleAt(s,p.x,p.y);
  const row=!L&&typeof actRowing==='function'&&actRowing(p),runK=S.run&&!row&&mode==='walk'?1.85:1,dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy*VW),sp=3*runK*p.sc*(row?0.8:MOVE_SPEED[mode]||1);
  if(d<=sp){p.x=t.x;p.y=t.y;p.path.shift()}else{p.x+=dx*sp/d;p.y+=dy*sp/d}
  p.mode=row?'walk':mode;p.moving=true;p.dir=L?(dy<0?'up':'down'):dirOf(p.dir,dx,dy,PLAYER);
  if(!L&&Math.abs(dx)>.5)p.face=Math.sign(dx);
  const ph=Math.sin(p.walk);p.walk+=GAME.walkPhase(sp);if(Math.sign(ph)!==Math.sign(Math.sin(p.walk)))sfx(mode==='swim'||mode==='dive'?'swim':mode==='climb'?'climb':'step');
  if(!L){const b=areaAt(s,p.x,p.y);if(b&&b.t==='hole')startFall(b);else if(b)p.safe=[p.x,p.y]}}

function startFall(a){const p=S.p;Object.assign(p,{mode:'fall',fall:{t:0,a},path:[],moving:false});S.pending=null;sfx('fall')}
// Hole options: fatal:'fall' (dies falling), 'impact' (dies on landing); drop:false lands without dropping in from above.
function fallUpdate(s,p){const f=p.fall;f.t++;p.oy=f.t*f.t*.14;p.alpha=Math.max(0,1-f.t/36);if(f.t<36)return;
  const a=f.a,def=v=>v!==''&&v!=null;p.fall=null;
  if(a.fatal==='fall'){die('fall',a.kt);return}
  const then=a.fatal==='impact'?'impact':null,drop=a.drop!==false&&!!(a.to&&SCENES[a.to]||def(a.x)||then);
  if(a.to&&SCENES[a.to]){S.noCk=!!then;go(a.to,def(a.x)?+a.x:p.x,def(a.y)?+a.y:undefined);S.noCk=false}
  else{const g=def(a.x)?[+a.x,def(a.y)?+a.y:p.y]:p.safe||[p.x,p.y];p.x=p.tx=g[0];walkEnter(g[1]);S.fade=1}
  if(drop)startDrop({then,text:a.kt,on:a.on});else if(then)die(then,a.kt);else if(a.on)run(a.on)}

// ---------- dropping in from above ----------
// The player falls from above the top of the view onto their current spot, then plays a short 'land' state.
const busy=()=>{const m=S.p.mode;return m==='fall'||m==='land'||m==='dead'||!!S.p.drop};
function startDrop(o={}){const p=S.p,top=S.cam?S.cam.y:0;
  Object.assign(p,{mode:'fall',drop:{t:0,h:Math.max(120,(p.y??SH)-top+170*(p.sc||1)),...o},path:[],moving:false,alpha:1});p.oy=-p.drop.h;S.pending=null;sfx('fall')}
function dropIn(scene,x,y){go(scene,x,y);startDrop()}
function dropUpdate(){const p=S.p,d=p.drop;d.t++;
  if(!d.land){p.oy=Math.min(0,-d.h+.3*d.t*d.t);if(p.oy<0)return;d.land=1;d.t=0;p.mode='land';sfx('land');
    if(d.then){p.drop=null;die(d.then,d.text)}return}
  if(d.t<20)return;p.drop=null;const s=SCN();if(is2D(s))wkSettle(s,p);else p.mode='walk';if(d.on)run(d.on)}

// ---------- deaths ----------
// die(cause,text) from actions, deadly areas (kill/ks/kt) and fatal holes. Shows a game-over screen with Try again (last scene entry).
const DEATHS={fall:'You fell to your death.',drown:'You drowned.',shot:'You were shot.',stab:'You were stabbed.',poison:'You were poisoned.',strangle:'You were strangled.',impact:'The fall killed you.',
  burn:'You burned to death.',blunt:'You were beaten to death.',car:'You were hit by a car.'};
function die(cause,text){const p=S.p;if(S.mode!=='play'||p.mode==='dead')return;if(!DEATHS[cause])cause='blunt';
  Object.assign(p,{mode:'dead',cause,dead:{t:0,text:text||DEATHS[cause]},path:[],moving:false,fall:null,drop:null,haz:null,oy:0,dir:'side'});
  if(cause!=='fall')p.alpha=1;S.pending=null;S.dialog=null;S.speech=[];S.item=null;S.verb='Walk';sfx('die');if(GAME.onDeath)GAME.onDeath(cause)}
// Deadly areas: kill = cause, ks = seconds before it kills (0 = at once, e.g. 8 for drowning), kt = custom text.
function hazards(s,p){const a=areaAt(s,p.x,p.y);if(!a||!a.kill||typeof actRowing==='function'&&actRowing(p)){p.haz=null;return}
  if(!p.haz||p.haz.a!==a)p.haz={a,t:0};if(++p.haz.t>(+a.ks||0)*60)die(a.kill,a.kt)}
const HAZLBL={drown:'AIR',burn:'HEAT'};
function drawHazard(){const p=S.p,z=p.haz;if(!z||!+z.a.ks||p.mode==='dead')return;const k=Math.max(0,1-z.t/(z.a.ks*60)),q=toScreen(p.x,p.y-170*(p.sc||1));
  const x=Math.round(q.x-32),y=Math.max(8,Math.round(q.y));R(x-1,y-1,66,8,'rgba(0,0,0,.6)');R(x,y,64*k,6,k>.3?'#7df':'#f45');txt(tr(HAZLBL[z.a.kill]||'DANGER'),x+32,y-8,9,'#fff')}
const ease01=t=>(t=Math.max(0,Math.min(1,t)))<.5?2*t*t:1-(-2*t+2)**2/2;
// Placeholder death/landing animation as a transform of the whole figure (feet are the pivot).
function playerPose(p){const h=150*(p.sc||1),f=p.face||1,P={rot:0,ox:0,oy:p.oy||0,sx:1,sy:1,alpha:p.alpha??1,filter:''};
  if(p.mode==='land'){const k=p.drop?Math.sin(Math.min(1,p.drop.t/20)*Math.PI):0;P.sy=1-.18*k;P.sx=1+.1*k;return P}
  if(p.mode!=='dead')return p.drop?P:null;const t=p.dead.t,e=n=>Math.min(1,t/n);P.oy=0;
  switch(p.cause){
    case'fall':P.alpha=0;break;
    case'drown':{const k=e(150);P.oy=k*h*.9+Math.sin(t*.15)*3*(1-k);P.alpha=1-k;P.filter=`sepia(1) hue-rotate(170deg) saturate(${1+k*2}) brightness(${1-k*.3})`;break}
    case'shot':{const k=ease01(t/22);P.rot=-f*Math.PI/2*k;P.ox=-f*h*.14*k;if(t<6)P.filter='brightness(2.2) sepia(1) hue-rotate(-40deg)';break}
    case'stab':case'strangle':{const k=e(80);P.sy=1-.3*Math.min(1,k*2);P.rot=f*Math.PI/2*ease01((k-.5)*2);P.ox=f*h*.05*k;break}
    case'poison':{const k=e(90);P.sy=1-.35*Math.min(1,k*1.8);P.rot=f*Math.PI/2*ease01((k-.45)*1.8);P.filter=`hue-rotate(75deg) saturate(${1+k}) brightness(${1-k*.25})`;break}
    case'impact':{const k=e(8);P.sy=1-.62*k;P.sx=1+.4*k;break}
    case'burn':{const k=e(130);P.filter=`sepia(1) saturate(${1+k*3}) brightness(${1-k*.85})`;P.sy=1-.7*Math.max(0,k-.35)/.65;P.ox=Math.sin(t*.7)*3*(1-k);break}
    case'blunt':{const k=t/28,b=k>1?Math.abs(Math.sin((k-1)*5))*Math.max(0,1-(k-1)*1.5)*.12:0;P.rot=f*(Math.PI/2*ease01(k)-b);break}
    case'car':{const k=e(42);P.ox=-f*h*1.3*(1-(1-k)**2);P.oy=-Math.sin(Math.PI*k)*h*.55;P.rot=-f*Math.PI*2.5*ease01(k);break}}
  return P}
// Blood pool (shot/stab/blunt/car), flames (burn) and bubbles (drown). back = under the body.
function deathFX(p,P,back){if(p.mode!=='dead')return;const t=p.dead.t,h=150*(p.sc||1),x=p.x+P.ox,y=p.y??SCN().fy;ctx.save();
  if(back&&/shot|stab|blunt|car/.test(p.cause)&&t>20){const r=Math.min(1,(t-20)/140)*h*.3,hasDead=typeof CHARS!=='undefined'&&CHARS[PLAYER]&&CHARS[PLAYER].anim&&CHARS[PLAYER].anim.st&&CHARS[PLAYER].anim.st.dead,cx=x+(hasDead?(p.face||1)*h*.08:Math.sin(P.rot)*h*.38);
    ctx.fillStyle='rgba(120,0,10,.75)';ctx.beginPath();ctx.ellipse(cx,y+2,r,r*.3,0,0,7);ctx.fill()}
  if(!back&&p.cause==='burn'&&t<170){const a=Math.min(1,(170-t)/40),top=h*P.sy;for(let i=0;i<7;i++){const ph=T*.25+i*1.7,fx=x+Math.sin(ph)*h*.1+(i-3)*h*.035,fy=y-(i%3)*top*.28-Math.abs(Math.sin(ph*1.3))*h*.08;
      ctx.globalAlpha=a*(.55+.35*Math.sin(ph*2));ctx.fillStyle=i%2?'#ffb020':'#ff4a10';ctx.beginPath();ctx.ellipse(fx,fy-h*.08,h*.05,h*.13,0,0,7);ctx.fill()}}
  if(!back&&p.cause==='drown'&&t<200){ctx.strokeStyle='rgba(210,235,255,.7)';ctx.lineWidth=1.2;for(let i=0;i<4;i++){const u=(t*1.5+i*30)%90;
      ctx.globalAlpha=1-u/90;ctx.beginPath();ctx.arc(p.x+Math.sin(t*.1+i)*8,y-u,2+i%2,0,7);ctx.stroke()}}
  ctx.restore()}
// Called by render(): the game draws the player; the engine wraps it with the drop/landing/death transform unless GAME.ownPose.
function drawPlayerPosed(s){if(s&&s.masks&&s.masks.length){maskRun(s,S.p.y??s.fy,()=>drawPlayerPosed0(s));return}drawPlayerPosed0(s)}
function drawPlayerPosed0(s){const p=S.p,P=playerPose(p);if(typeof actDrawBoat==='function')actDrawBoat(s);if(!P){GAME.drawPlayer(p,s);return}deathFX(p,P,true);
  if(GAME.ownPose)GAME.drawPlayer(p,s);
  else if(P.alpha>0){const fy=p.y??s.fy;ctx.save();ctx.globalAlpha*=P.alpha;if(P.filter)ctx.filter=P.filter;
    ctx.translate(p.x+P.ox,fy+P.oy);ctx.rotate(P.rot);ctx.scale(P.sx,P.sy);ctx.translate(-p.x,-fy);GAME.drawPlayer(p,s);ctx.restore()}
  deathFX(p,P,false)}

// Called by go(): place the player for the current scene (2D: nearest solid ground to x,y).
function walkEnter(y){const s=SCN(),p=S.p;Object.assign(p,{path:[],mode:'walk',dir:'side',moving:false,oy:0,alpha:1,fall:null,drop:null,dead:null,haz:null,walk:0});
  if(is2D(s)){const g=nearestWalk(s,p.x,y??s.fy??SH-40,solid)||[p.x,y??s.fy??SH-40];p.x=p.tx=g[0];p.y=p.ty=g[1];p.safe=[p.x,p.y];wkSettle(s,p)}
  else{p.y=p.ty=s.fy??SH-40;p.sc=s.psc||1}}

// ---------- camera ----------
// cam:{type:'wide',z,follow,intro:'none'|'pan'|'tilt'|'reveal',dur,caption}. z<1 shows more of a large world (wide angle).
const clampC=(v,w,vw)=>vw>=w?(w-vw)/2:Math.max(0,Math.min(w-vw,v));
function camTarget(s,z){const[ww,wh]=worldOf(s),vw=W/z,vh=SH/z,f=!s.cam||s.cam.follow!==false,p=S.p;
  return{x:clampC(f?p.x-vw/2:(ww-vw)/2,ww,vw),y:clampC(f?(p.y??SH)-vh*.66:(wh-vh)/2,wh,vh),z}}
const camZ=s=>s.cam&&+s.cam.z||1;
function camEnter(noIntro){const s=SCN(),z=camZ(s),t=camTarget(s,z),c=s.cam,k='_cam_'+S.scene;S.cam={...t,intro:null};
  if(noIntro||!c||!c.intro||c.intro==='none'||S.f[k])return;S.f[k]=1;
  const[ww,wh]=worldOf(s);let from;
  if(c.intro==='pan'){const vw=W/z;from={...t,x:clampC(S.p.x<ww/2?ww-vw:0,ww,vw)}}
  else if(c.intro==='tilt')from={...t,y:clampC(0,wh,SH/z)};
  else from=camTarget(s,z*2.2);
  S.cam={...from,intro:{t:0,dur:Math.max(.5,+c.dur||3)*60,from}}}
const ease=t=>t<.5?2*t*t:1-(-2*t+2)**2/2;
function camUpdate(){const s=SCN();if(!S.cam)S.cam={x:0,y:0,z:1,intro:null};const c=S.cam,z=camZ(s);
  if(c.intro){const I=c.intro;I.t++;const e=ease(Math.min(1,I.t/I.dur)),zz=I.from.z+(z-I.from.z)*e,t=camTarget(s,zz);
    c.z=zz;c.x=I.from.x+(t.x-I.from.x)*e;c.y=I.from.y+(t.y-I.from.y)*e;
    if(I.from.z!==z){c.x=t.x;c.y=t.y}if(I.t>=I.dur+30)c.intro=null;return}
  const t=camTarget(s,z);c.z=z;c.x+=(t.x-c.x)*.12;c.y+=(t.y-c.y)*.12;if(Math.abs(t.x-c.x)<.05)c.x=t.x;if(Math.abs(t.y-c.y)<.05)c.y=t.y}
function camApply(){
  const c=S.cam;
  const sh=S&&S.shake&&S.shake.until>(T||0)?Math.min(1,(S.shake.until-(T||0))/Math.max(1,S.shake.dur||48)):0;
  const sx=sh?Math.sin((T||0)*1.9)*(S.shake.amp||7)*sh:0;
  const sy=sh?Math.cos((T||0)*2.3)*(S.shake.amp||7)*.7*sh:0;
  if((!c||c.z===1&&!c.x&&!c.y)&&!sh)return;
  if(c&&(c.z!==1||c.x||c.y)){ctx.scale(c.z,c.z);ctx.translate(-c.x,-c.y)}
  if(sh)ctx.translate(sx,sy);
}
function toWorld(sx,sy){const c=S.cam;return c?[sx/c.z+c.x,sy/c.z+c.y]:[sx,sy]}
function toScreen(x,y){const c=S.cam;return c?{x:(x-c.x)*c.z,y:(y-c.y)*c.z}:{x,y}}
function camSkip(){if(S.cam&&S.cam.intro){S.cam.intro=null;return true}return false}
// Letterbox bars and the scene caption while an intro shot plays.
function camOverlay(){const c=S.cam,s=SCN();if(!c||!c.intro)return;const I=c.intro,e=I.t/(I.dur+30),k=e<.8?Math.min(1,e*8):Math.max(0,(1-e)/.2),h=44*k;
  R(0,0,W,h,'#000');R(0,SH-h,W,h,'#000');
  if(s.cam&&s.cam.caption){ctx.save();ctx.globalAlpha=k;ctx.shadowColor='#000';ctx.shadowBlur=8;txt(tr(s.cam.caption).toUpperCase(),W/2,SH-h-26,22,'#fff');ctx.restore()}}
