// Engine: the evening clock, acts and NPC agendas — characters who live their own evening, walk between scenes through
// doors and do things whether or not the player is watching. Plus the witness log, hiding, keyhole peeking and the
// notebook (N). Inactive unless the game defines GAME.clock and/or GAME.agents.
//
// GAME.clock  = {start:1080,end:1440,rate:.5,travel:2,acts:[{at:1080,n:'Act I — Arrival'}]}
//               minutes after midnight; rate = game minutes per real second (0 = only actions move time);
//               travel = minutes an agent needs per door hop. GAME.onAct(i,act) and GAME.onTimeUp() are optional hooks.
// GAME.agents = {mona:{n:'Mona',scene:'bar',x:500,y:420,face:-1,h:150,look,talk,use,items,plan:[step,...]}}
// step        = {t:'goto',scene,x,y,avoid:['vic']}  walk there (waits while an avoided agent is in that scene)
//               {t:'wait',m:10}                      stay put for m minutes
//               {t:'say',text,private:true,m:20}     ambient line; private lines wait (up to m min) until the player
//                                                    is away or hidden — eavesdropping through a keyhole works too
//               {t:'do',fn,note}                     run code (set flags, move items…); note goes to the witness log
//               any step: at:<minute> (not before), if:()=>bool (skipped when false).
// SCENES[k].doors = {otherScene:[x,y]} — where agents leave toward a neighbouring scene and appear when arriving.

const AG_SPEED=2.2;
const NATURAL_OUTDOOR_NPCS={thomas:1,finch:1};
const INDOOR_FALLBACK_SCENE={clara:'library',mercer:'study',alistair:'study',sterling:'billiard',beatrice:'conservatory',evelyn:'drawing',algernon:'trophy',henry:'billiard',pendelton:'foyer',elisabeth:'sewing',higgins:'kitchen'};
const isRainScene=sc=>!!(typeof SCENES!=='undefined'&&SCENES[sc]&&SCENES[sc].over);
const canNpcWalkOutdoor=(k,a)=>!!(NATURAL_OUTDOOR_NPCS[k]||a&&(a.forced||a.gather));
const clk=()=>S.sim?S.sim.clock:0;
function fmtClock(m){m=Math.floor(m)%1440;const h=m/60|0,mm=String(m%60).padStart(2,'0');
  return LANG==='sv'?String(h).padStart(2,'0')+':'+mm:((h+11)%12+1)+':'+mm+(h<12?' am':' pm')}
const agName=k=>trn(((GAME.agents||{})[k]||{}).n||(SPK[k]||{}).n||k);
const scName=k=>LANG==='sv'&&SCNAME[k]?SCNAME[k]:String(k).replace(/_/g,' ').toUpperCase();

function simInit(){const C=GAME.clock,A=GAME.agents;if(!C&&!A&&!GAME.case){S.sim=null;return}
  const start=C?+C.start||0:0;
  S.sim={clock:start,act:-1,hour:Math.floor(start/60),ag:{},wlog:[],seen:{},npcSeen:{},hidden:false,peek:null,over:false,banner:null};
  for(const k in A||{}){const d=A[k];S.sim.ag[k]={scene:d.scene,x:d.x??480,y:d.y??null,face:d.face||1,i:0,st:null,gather:null,gone:false,moving:false,dir:'side',walk:0}}}
const simRate=()=>GAME.clock?+GAME.clock.rate||0:1;

// ---------- clock ----------
function advance(min){const M=S.sim,C=GAME.clock;if(!M||M.over||!(min>0))return;M.clock+=min;
  if(C){(C.acts||[]).forEach((a,i)=>{if(i>M.act&&M.clock>=a.at){M.act=i;M.banner={n:a.n,i,t:performance.now()};sfx('chime');if(GAME.onAct)GAME.onAct(i,a)}});
    const hr=Math.floor(M.clock/60);if(hr>M.hour){M.hour=hr;if(M.banner==null||performance.now()-M.banner.t>4000)sfx('chime')}
    if(C.end&&M.clock>=C.end){M.clock=C.end;M.over=true;if(GAME.onTimeUp)GAME.onTimeUp();else toast(tr('The night is over.'))}}}
function simTime(m){advance(+m||0)}
function simTick(dt){const M=S.sim;if(!M)return;
  if(typeof DBG!=='undefined'&&DBG.simPaused)return;
  const spdMult=typeof DBG!=='undefined'&&DBG.simSpeed||1;
  dt*=spdMult;
  const hold=S.dialog||S.talkTo||S.speech.length||S.input||S.p.mode==='dead'||S.cam&&S.cam.intro||S.cine&&S.cine.on;
  if(!hold&&M.act<0&&GAME.clock)advance(1e-6);
  const gFast=S.case&&S.case.gather&&S.case.gather.active&&!S.case.gather.arrivedAll?2.2:1;
  if(!hold)advance(simRate()*(M.hidden||M.peek?4:gFast)*dt/1000);
  for(const k in M.ag)agTick(k,M.ag[k]);
  M.npcSeen=M.npcSeen||{};
  for(const k in M.ag){
    const a=M.ag[k];if(a.gone)continue;
    if(watching(a.scene))M.seen[k]={t:M.clock,scene:a.scene};
    for(const o in M.ag){
      if(o===k)continue;
      const b=M.ag[o];if(b.gone||b.scene!==a.scene)continue;
      const ns=M.npcSeen[k]||(M.npcSeen[k]={});
      const rSt=typeof npcRoomStatus==='function'?npcRoomStatus(o,a.scene):'social';
      ns[o]={t:M.clock,scene:a.scene,status:rSt,to:ns[o]&&ns[o].scene===a.scene?ns[o].to:null};
      if((rSt==='out_of_norm'||rSt==='forbidden')&&S.case){
        S.case.outOfNormSeen=S.case.outOfNormSeen||{};
        S.case.outOfNormSeen[o]={scene:a.scene,by:k,t:Math.floor(M.clock),status:rSt};
      }
    }
  }
  if(typeof caseTick==='function')caseTick();if(typeof chaseTick==='function')chaseTick(dt)}
const watching=sc=>S.mode==='play'&&(sc===S.scene||S.sim.peek===sc);

// ---------- witness log ----------
function wlog(k,scene,what,v,seen){const M=S.sim;M.wlog.push({t:M.clock,who:k,scene,what,v:v||'',seen:!!seen});if(M.wlog.length>300)M.wlog.shift()}
function wlogText(e){const n=agName(e.who);switch(e.what){
  case'said':return`${n}: "${tr(e.v)}"`;case'arrived':return tr('{n} came in.').replace('{n}',n);
  case'left':return tr('{n} left for {s}.').replace('{n}',n).replace('{s}',scName(e.v));case'blocked':return tr('{n} turned back.').replace('{n}',n);
  case'alibi':return typeof detAlibiText==='function'?detAlibiText(e):n+': "'+caseAlibi(e.who)+'"';case'clue':return'» '+tr(e.v);
  default:return n+': '+tr(e.v)}}

// ---------- agents ----------
function sceneRoute(from,to,blk){if(from===to)return[];const prev={[from]:null},q=[from];
  while(q.length){const c=q.shift();for(const n in(SCENES[c]||{}).doors||{})if(!(n in prev)&&SCENES[n]&&!(blk&&blk(c,n))){prev[n]=c;if(n===to){const r=[];for(let x=to;x!==from;x=prev[x])r.unshift(x);return r}q.push(n)}}
  return blk?sceneRoute(from,to):[to]}
const agPresent=(k,sc)=>{const a=S.sim&&S.sim.ag[k];return!!a&&!a.gone&&a.scene===sc};
const agentIn=(k,sc)=>agPresent(k,sc);
function agHeld(k,a){if(S.cine&&S.cine.on){if(!(S.cine.agwalk&&S.cine.agwalk.k===k)){a.moving=false;a.dir='side'}return true}
  const talking=S.talkTo===k||S.speech.some(c=>c.who===k)||S.dialog&&S.dialog.who===k,pend=S.pending&&S.pending.h&&S.pending.h.agent===k;
  if(talking&&a.scene===S.scene&&Math.abs(S.p.x-a.x)>4)a.face=Math.sign(S.p.x-a.x);
  if(talking||pend){a.moving=false;a.dir='side';return true}return false}
function agRecordLeave(k,sc,next){
  const M=S.sim;if(!M)return;M.npcSeen=M.npcSeen||{};
  for(const o in M.ag){
    if(o===k)continue;
    const b=M.ag[o];if(b.gone||b.scene!==sc)continue;
    const ns=M.npcSeen[o]||(M.npcSeen[o]={});
    ns[k]={t:M.clock,scene:sc,to:next};
  }
}
function agGatherRun(k,a){
  const g=a.gather,M=S.sim;if(!g||!M)return false;
  if(g.tr!=null){
    if(clk()<g.tr)return false;
    const prev=a.scene;a.scene=g.next;g.tr=null;a.gone=false;g.path=null;g.goal=null;
    const door=(SCENES[a.scene]&&SCENES[a.scene].doors||{})[prev];
    if(door){a.x=door[0];a.y=door[1]}
    else if(a.scene===g.scene){a.x=g.x??a.x;a.y=g.y??a.y}
    wlog(k,a.scene,'arrived','',watching(a.scene));
  }
  if(a.scene===g.scene){
    if(g.arrived){
      a.moving=false;a.dir='side';
      if(a.scene===S.scene&&Math.abs(S.p.x-a.x)<150&&Math.abs(S.p.x-a.x)>4)a.face=Math.sign(S.p.x-a.x);
      return false;
    }
    if(agWalkIn(SCENES[a.scene],a,g,g.x,g.y,1.35)){
      g.arrived=true;a.face=g.face||1;a.moving=false;a.dir='side';
    }
    return false;
  }
  if(!g.route||!g.route.length)g.route=sceneRoute(a.scene,g.scene);
  const next=g.route[0];
  if(!next){g.arrived=true;a.moving=false;return false}
  const scObj=SCENES[a.scene],door=(scObj&&scObj.doors||{})[next];
  if(door&&!agWalkIn(scObj,a,g,door[0],door[1],1.35))return false;
  agRecordLeave(k,a.scene,next);
  wlog(k,a.scene,'left',next,watching(a.scene));if(a.scene===S.scene)sfx('door');
  g.prev=a.scene;g.route.shift();g.next=next;g.tr=clk()+.75;a.gone=true;a.moving=false;return false;
}
function agForcedRun(k,a){
  const f=a.forced,M=S.sim;if(!f||!M)return false;
  if(f.tr!=null){
    if(clk()<f.tr)return false;
    const prev=a.scene;a.scene=f.next;f.tr=null;a.gone=false;f.path=null;f.goal=null;
    const door=(SCENES[a.scene]&&SCENES[a.scene].doors||{})[prev];
    if(door){a.x=door[0];a.y=door[1]}
    else if(a.scene===f.scene){a.x=f.x??a.x;a.y=f.y??a.y}
    wlog(k,a.scene,'arrived','',watching(a.scene));
  }
  if(a.scene===f.scene){
    if(f.arrived){
      a.moving=false;a.dir='side';a.moveMode=null;
      if(f.onTick)try{f.onTick(k,a,f)}catch(e){console.error(e)}
      if(clk()>=(f.until||0)){
        const prevF=a.forced;
        a.actAnim=null;a.actUntil=null;a.moveMode=null;
        if(f.onDone)try{f.onDone(k,a,f)}catch(e){console.error(e)}
        if(a.forced===prevF)a.forced=null;
      }
      return false;
    }
    a.moveMode=f.moveMode||'walk';
    const spd=f.speed||(f.moveMode==='run'?1.42:f.moveMode==='sneak'?0.86:1.12);
    if(agWalkIn(SCENES[a.scene],a,f,f.x??a.x,f.y??a.y,spd)){
      f.arrived=true;a.face=f.face||a.face||1;a.moving=false;a.dir='side';a.moveMode=null;
      if(f.actAnim){a.actAnim=f.actAnim;a.actStartT=T;a.actUntil=clk()+(f.m||4)}
      if(f.mood&&S.charMood)S.charMood[k]=f.mood;
      if(f.note)wlog(k,a.scene,'note',f.note,watching(a.scene));
      if(f.bub&&watching(a.scene)&&!playerInConvo()){a.bub={text:f.bub,t:performance.now(),hearsay:!f.private};if(f.private)logLine(k,f.bub)}
      f.until=clk()+(f.m||4);
      if(f.onArrive)try{f.onArrive(k,a,f)}catch(e){console.error(e)}
    }
    return false;
  }
  if(!f.route||!f.route.length)f.route=sceneRoute(a.scene,f.scene,!f.allowOutdoor&&!NATURAL_OUTDOOR_NPCS[k]?(_,n)=>isRainScene(n): null);
  const next=f.route[0];
  if(!next||!SCENES[next]){f.arrived=true;a.moving=false;f.until=clk()+(f.m||2);return false}
  a.moveMode=f.moveMode||'walk';
  const scObj=SCENES[a.scene],door=(scObj&&scObj.doors||{})[next];
  const spd=f.speed||(f.moveMode==='run'?1.42:f.moveMode==='sneak'?0.86:1.12);
  if(door&&!agWalkIn(scObj,a,f,door[0],door[1],spd))return false;
  agRecordLeave(k,a.scene,next);
  wlog(k,a.scene,'left',next,watching(a.scene));if(a.scene===S.scene)sfx('door');
  f.prev=a.scene;f.route.shift();f.next=next;f.tr=clk()+(f.moveMode==='run'?0.7:1.1);a.gone=true;a.moving=false;return false;
}
function agTick(k,a){const plan=(GAME.agents[k]||{}).plan||[];
  if(typeof chaseHolds==='function'&&chaseHolds(k)){if(a.bub&&performance.now()-a.bub.t>speechMs(a.bub.text))a.bub=null;return}
  if(a.bub&&performance.now()-a.bub.t>speechMs(a.bub.text))a.bub=null;
  if(a.gone&&(a.st&&a.st.tr!=null||a.gather&&a.gather.tr!=null||a.forced&&a.forced.tr!=null)){}else if(agHeld(k,a))return;
  if(a.gather){a.sub=null;a.actAnim=null;agGatherRun(k,a);return}
  if(a.forced){a.sub=null;agForcedRun(k,a);return}
  for(let guard=0;guard<8;guard++){
    if(a.i>=plan.length){a.moving=false;return}
    const s=plan[a.i];
    if(!a.st){if(s.at!=null&&clk()<s.at){a.moving=false;return}
      if(s.if&&!s.if()){a.i++;continue}
      let tgtScene=s.scene;
      if(s.t==='goto'&&tgtScene&&!s.forced){
        if((isRainScene(tgtScene)&&!canNpcWalkOutdoor(k,a))||(typeof npcRoomStatus==='function'&&npcRoomStatus(k,tgtScene)==='forbidden')){
          tgtScene=INDOOR_FALLBACK_SCENE[k]||'drawing';
        }
      }
      a.st=s.t==='wait'?{until:clk()+(+s.m||0)}:s.t==='goto'?{tgtScene,route:sceneRoute(a.scene,tgtScene,!canNpcWalkOutdoor(k,a)&&!s.forced?(_,n)=>isRainScene(n):null)}:{}}
    if(!agRun(k,a,s))return;
    a.sub=null;a.actAnim=null;a.moveMode=null;
    a.st=null;a.i++;if(a.scene===S.scene&&!a.gone)return}}
function agRun(k,a,s){const st=a.st,M=S.sim;
  switch(s.t){
    case'wait':{
      if(clk()>=st.until){a.moving=false;a.sub=null;a.actAnim=null;a.moveMode=null;return true}
      if(a.sub){
        const sub=a.sub;
        if(!sub.arrived){
          a.moveMode=sub.moveMode||'walk';
          if(agWalkIn(SCENES[a.scene],a,sub,sub.x??a.x,sub.y??a.y,sub.moveMode==='sneak'?0.82:0.92)){
            sub.arrived=true;a.moving=false;a.dir=sub.dir||'side';a.moveMode=null;
            if(sub.face!=null)a.face=sub.face;
            if(sub.actAnim){a.actAnim=sub.actAnim;a.actStartT=T;a.actUntil=sub.until}
            if(sub.mood&&S.charMood)S.charMood[k]=sub.mood;
            if(sub.note)wlog(k,a.scene,'note',sub.note,watching(a.scene));
            if(sub.bub&&watching(a.scene)&&!a.bub&&!playerInConvo())a.bub={text:sub.bub,t:performance.now(),hearsay:true};
          }
          return false;
        }
        a.moving=false;a.dir=sub.dir||'side';a.moveMode=null;
        if(clk()>=(sub.until||0)){a.actAnim=null;a.actUntil=null;a.sub=null}
        return false;
      }
      a.moving=false;return false;
    }
    case'do':{try{s.fn&&s.fn()}catch(e){console.error(e)}if(s.note)wlog(k,a.scene,'note',s.note,!a.gone&&watching(a.scene));return true}
    case'say':{if(a.gone)return false;const here=a.scene===S.scene,seen=watching(a.scene);
      if(!st.said){if(s.private&&here&&!M.hidden){st.w=st.w??clk()+(+s.m||20);a.moving=false;return clk()>=st.w}
        st.said=1;if(s.private)wlog(k,a.scene,'said',s.text,seen);if(!seen||playerInConvo())return true;a.bub={text:s.text,t:performance.now(),hearsay:!s.private};if(s.private)logLine(k,s.text)}
      return!a.bub}
    case'goto':{
      const destScene=st.tgtScene||s.scene;
      if(st.tr!=null){if(clk()<st.tr)return false;const prev=a.scene;a.scene=st.next;st.tr=null;a.gone=false;st.path=null;
        const door=((SCENES[a.scene]||{}).doors||{})[prev];
        if(a.scene!==S.scene&&a.scene===destScene||!door){a.x=s.x??a.x;a.y=s.y??a.y;wlog(k,a.scene,'arrived','',watching(a.scene));if(a.scene===destScene)return true}
        else{a.x=door[0];a.y=door[1];wlog(k,a.scene,'arrived','',watching(a.scene))}}
      if(!destScene||!SCENES[destScene]||a.scene===destScene){if(a.scene!==S.scene){a.x=s.x??a.x;a.y=s.y??a.y;a.moving=false;return true}return agWalk(a,s.x??a.x,s.y??a.y)}
      const next=st.route&&st.route[0];
      if(!next||!SCENES[next]){a.moving=false;return true}
      if(next===destScene&&(s.avoid||[]).some(o=>o!==k&&agPresent(o,destScene))){if(!st.blk){st.blk=1;wlog(k,a.scene,'blocked',destScene,watching(a.scene))}a.moving=false;return false}
      st.blk=0;
      if(a.scene===S.scene){const door=(SCN().doors||{})[next];if(door&&!agWalk(a,door[0],door[1]))return false}
      agRecordLeave(k,a.scene,next);
      wlog(k,a.scene,'left',next,watching(a.scene));if(a.scene===S.scene)sfx('door');
      st.route.shift();st.next=next;st.tr=clk()+(GAME.clock&&GAME.clock.travel!=null?+GAME.clock.travel:2);a.gone=true;a.moving=false;return false}}
  return true}
// Visible walking in any scene (player's scene or offscreen during gathering), using walk areas and pathfinding.
function agWalkIn(s,a,st,x,y,m){if(!s)return true;const two=is2D(s);if(!two)y=s.fy;else if(y==null)y=a.y??s.fy;if(a.y==null)a.y=y;
  st=st||a.st||(a.st={});const key=x+','+y;
  if(two){if(st.goal!==key||!st.path){st.goal=key;st.path=findPath(s,a.x,a.y,x,y)||[{x,y}]}}else st.path=[{x,y}];
  const t=st.path[0];if(!t){a.moving=false;a.dir='side';return true}
  const sc=two?scaleAt(s,a.x,a.y):s.psc||1,dx=t.x-a.x,dy=t.y-a.y,d=Math.hypot(dx,dy*VW),sp=AG_SPEED*sc*(m||1);
  if(d<=sp){a.x=t.x;a.y=t.y;st.path.shift()}else{a.x+=dx*sp/d;a.y+=dy*sp/d}
  a.moving=true;a.dir=two?dirOf(a.dir,dx,dy,Object.keys(S.sim.ag).find(n=>S.sim.ag[n]===a)):'side';if(Math.abs(dx)>.5)a.face=Math.sign(dx);a.walk+=.3;
  if(!st.path.length){a.moving=false;a.dir='side';return true}return false}
function agWalk(a,x,y,m){return agWalkIn(SCN(),a,a.st||(a.st={}),x,y,m)}

// Agents present in the player's scene act as NPC hotspots (look / talk / use / items).
const AGHS={};
function agentHs(){const M=S.sim;if(!M)return[];const out=[],s=SCN();
  for(const k in M.ag){const a=M.ag[k],d=GAME.agents[k];if(a.gone||a.scene!==S.scene)continue;
    const y=a.y??s.fy,hh=(d.h||150)*(is2D(s)?scaleAt(s,a.x,y):s.psc||1),w=hh*.42,o=AGHS[k]||(AGHS[k]={agent:k});
    Object.assign(o,{n:d.n||k,r:[a.x-w/2,y-hh,w,hh],look:d.look,talk:d.talk||(typeof caseTalkFn==='function'?caseTalkFn(k):undefined),use:d.use,items:d.items,wx:a.x+(S.p.x<a.x?-1:1)*Math.max(30,w*.9),wy:y});out.push(o)}
  return out}

// ---------- drawing ----------
function agLightWalkAnim(k,a,s){
  if(a.walkAnim)return a.walkAnim;
  const sc=a.scene,dark=(typeof actDark==='function'&&actDark(sc))||sc==='crypt'||sc==='cellar'||sc==='boiler';
  if(s&&s.over){
    return(k==='finch'||k==='clara'||k==='mercer')?'walk_flashlight':'walk_lantern';
  }
  if(dark){
    if(k==='pendelton'||k==='thomas'||k==='higgins')return'walk_lantern';
    if(k==='clara'||k==='mercer'||k==='finch')return'walk_flashlight';
    return'walk_candle';
  }
  return null;
}
function agResolveActAnim(k,a){
  if(a.moving||!a.actAnim)return null;
  if(a.actUntil!=null&&clk()>=a.actUntil){a.actAnim=null;a.actUntil=null;return null}
  if(a.actAnim==='hide_seq'){
    const el=Math.max(0,T-(a.actStartT||T));
    if(el<72)return'hide_enter';
    if(a.actUntil!=null&&(a.actUntil-clk())<0.6)return'hide_exit';
    return'hide';
  }
  return a.actAnim;
}
function agFig(k,a,s){const y=a.y??s.fy,cSt=typeof CHARS!=='undefined'&&CHARS[k]&&CHARS[k].anim&&CHARS[k].anim.st||{},
    mMode=typeof chaseHolds==='function'&&chaseHolds(k)&&a.moving&&cSt.stalk?'stalk':is2D(s)&&(areaAt(s,a.x,y)||{}).t==='stairs'?'stairs':a.moving&&a.moveMode==='sneak'&&cSt.sneak?'sneak':a.moving&&a.moveMode==='run'&&cSt.run?'run':'walk',
    st={moving:a.moving,dir:a.dir,talking:typeof pcTalking==='function'?pcTalking(k):S.speech[0]&&S.speech[0].who===k,
    sc:is2D(s)?scaleAt(s,a.x,y):s.psc||1,mode:mMode,walk:a.walk,
    walkAnim:a.moving&&mMode==='walk'?agLightWalkAnim(k,a,s):null,
    actAnim:agResolveActAnim(k,a)};
  if(GAME.drawAgent)GAME.drawAgent(k,a,s,st);
  else{const h=(GAME.agents[k].h||150)*st.sc,c=(SPK[k]||{}).c||'#ccc';ctx.fillStyle='#14121c';ctx.beginPath();ctx.roundRect(a.x-h*.12,y-h*.8,h*.24,h*.8,h*.05);ctx.fill();
    ctx.fillStyle=c;ctx.fillRect(a.x-h*.12,y-h*.7,h*.24,h*.04);circ(a.x,y-h*.88,h*.08,'#b89478')}}
function drawAgents(sc,front){const M=S.sim;if(!M)return;const s=SCENES[sc],py=sc===S.scene?S.p.y??s.fy:-1e9;
  const curBg=sc==='master'&&typeof envBgCanvas==='function'&&envBgCanvas('master');
  const sleepAlistair=sc==='master'&&typeof BG!=='undefined'&&curBg&&(curBg===BG['master__lights_out_night_sleeping']||curBg===BG['master__lights_out_night_sleeping_storm']);
  Object.entries(M.ag).filter(([k,a])=>!a.gone&&a.scene===sc&&!(sleepAlistair&&k==='alistair')&&(front==null||((a.y??s.fy)>py)===!!front)).sort((p,q)=>(p[1].y??0)-(q[1].y??0)).forEach(([k,a])=>s&&s.masks&&typeof maskRun==='function'?maskRun(s,a.y??s.fy,()=>agFig(k,a,s)):agFig(k,a,s))}
function playerInConvo(){
  if(!S)return false;
  if(S.dialog||S.talkTo||(S.speech&&S.speech.length)||S.input||(S.cine&&S.cine.on))return true;
  if(S.pending&&S.pending.h&&S.pending.h.agent&&(S.pending.verb==='Talk'||S.pending.item))return true;
  return false;
}
function clearNpcBubbles(){
  const M=S&&S.sim;if(!M||!M.ag)return;
  for(const k in M.ag){
    if(M.ag[k]){M.ag[k].bub=null;M.ag[k].pendingBub=null}
  }
  if(S.case)S.case.pendingReply=null;
}
function agentAt(k){const a=S.sim&&S.sim.ag[k];if(!a||a.gone||a.scene!==S.scene)return null;const s=SCN(),y=a.y??s.fy;
  return{x:a.x,y:y-(GAME.agents[k].h||150)*(is2D(s)?scaleAt(s,a.x,y):s.psc||1)-10}}
function drawBubbles(){const M=S.sim;if(!M)return;
  if(playerInConvo()){clearNpcBubbles();return}
  const boxes=window.UI_BUB_BOXES||(window.UI_BUB_BOXES=[]);
  // Phase ambient speech bubbles: sort by earliest start time so only one ambient speaker talks at a time,
  // holding any queued speaker's timer until the current speaker finishes, and resolving vertical overlap.
  const active=[];
  for(const k in M.ag){
    const a=M.ag[k];
    if(!a||a.gone||a.scene!==S.scene)continue;
    if(!a.bub&&a.pendingBub){
      a.bub={text:a.pendingBub.text,t:performance.now(),hearsay:a.pendingBub.hearsay};
      a.pendingBub=null;
    }
    if(a.bub)active.push([k,a]);
  }
  active.sort((p,q)=>(p[1].bub.t||0)-(q[1].bub.t||0));
  for(let idx=0;idx<active.length;idx++){
    const [k,a]=active[idx];
    if(idx>0){
      // Hold subsequent speaker's bubble timer so lines phase one after another without simultaneous overlap
      a.bub.t=performance.now();
      continue;
    }
    const p0=agentAt(k);if(!p0)continue;const p=toScreen(p0.x,p0.y);
    ctx.font=fnt(15,'dlg');const L=[];let cur='';
    for(const w of tr(a.bub.text).split(' ')){const t=cur?cur+' '+w:w;if(cur&&ctx.measureText(t).width>300){L.push(cur);cur=w}else cur=t}
    L.push(cur);
    const mw=Math.max(...L.map(l=>ctx.measureText(l).width)),bh=L.length*19+8,bw=mw+18;
    const x=Math.max(bw/2+12,Math.min(W-bw/2-12,p.x));
    let y=Math.max(18,Math.min(SH-bh-14,p.y-L.length*19-6));
    for(let pass=0;pass<4;pass++){
      let hit=false;
      for(const b of boxes){
        if(Math.abs(x-b.x)<(bw+b.w)/2+8&&y<b.y+b.h+6&&y+bh+6>b.y){
          y=Math.max(14,b.y-bh-8);hit=true;
        }
      }
      if(!hit)break;
    }
    boxes.push({x,y,w:bw,h:bh});
    ctx.save();ctx.globalAlpha=.94;
    ctx.fillStyle='rgba(10,8,14,.74)';
    if(typeof rrPath==='function'){rrPath(x-bw/2,y-4,bw,bh,6);ctx.fill()}
    ctx.textAlign='center';ctx.textBaseline='top';ctx.lineWidth=4;ctx.strokeStyle='#000';ctx.lineJoin='round';
    L.forEach((l,i)=>{ctx.strokeText(l,x,y+i*19);ctx.fillStyle=(SPK[k]||{}).c||'#ddd';ctx.fillText(l,x,y+i*19)});
    ctx.restore();
  }}

// ---------- hide & peek ----------
function hide(){if(!S.sim)return;S.sim.hidden=true;S.p.moving=false;sfx('select')}
function unhide(){if(!S.sim||!S.sim.hidden)return;S.sim.hidden=false}
function peek(sc){if(!S.sim||!SCENES[sc])return;S.sim.peek=sc;sfx('select')}
// Any click or key ends hiding/peeking (and is swallowed).
function simInterrupt(){const M=S.sim;if(!M||!(M.hidden||M.peek))return false;if(M.peek)M.peek=null;else unhide();sfx('select');return true}
function keyholePath(){const cx=W/2,cy=SH*.42;ctx.beginPath();ctx.arc(cx,cy,96,0,Math.PI*2);ctx.moveTo(cx-34,cy+60);ctx.lineTo(cx-72,cy+218);ctx.lineTo(cx+72,cy+218);ctx.lineTo(cx+34,cy+60);ctx.closePath()}
function drawPeek(){const M=S.sim;if(!M||!M.peek)return;const s=SCENES[M.peek],wd=worldOf(s);
  R(0,0,W,SH,'#020104');ctx.save();keyholePath();ctx.clip();
  const k=Math.max(W/wd[0],SH/wd[1]);ctx.save();ctx.translate((W-wd[0]*k)/2,(SH-wd[1]*k)/2);ctx.scale(k,k);s.draw();if(typeof caseDraw==='function')caseDraw(M.peek);drawAgents(M.peek);if(s.fg)s.fg();ctx.restore();
  const g=ctx.createRadialGradient(W/2,SH*.5,60,W/2,SH*.5,260);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.75)');ctx.fillStyle=g;ctx.fillRect(0,0,W,SH);ctx.restore();
  ctx.save();keyholePath();ctx.strokeStyle='#3a2a18';ctx.lineWidth=6;ctx.stroke();ctx.restore();
  M.wlog.filter(e=>e.scene===M.peek&&e.seen&&M.clock-e.t<8).slice(-2).reverse().forEach((e,i)=>{ctx.save();ctx.shadowColor='#000';ctx.shadowBlur=6;txt(wlogText(e).slice(0,96),W/2,SH-30-i*22,i?12:15,i?'#a89c80':'#f2e6c8');ctx.restore()});
  txt(tr('Peeking into')+' '+scName(M.peek)+'  ·  '+tr('click to stop'),W/2,22,13,'#c8b48a')}
function drawHidden(){if(S.sim&&S.sim.hidden){ctx.save();ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(0,0,W,SH);ctx.restore();txt(tr('Hiding — time passes faster  ·  click to come out'),W/2,22,13,'#c8b48a')}}

// ---------- HUD: clock + act banner ----------
function drawClockHud(){const M=S.sim;if(!M||!GAME.clock||S.mode!=='play')return;
  if(typeof decoOn==='function'&&decoOn())return decoClockHud();
  const t=fmtClock(M.clock),a=GAME.clock.acts&&GAME.clock.acts[M.act],an=a?tr(a.n).split(/\s+[—–-]\s+/).pop().slice(0,28):'';
  ctx.font=fnt(11);const pw=a?Math.min(330,124+ctx.measureText(an).width):104;
  rrFill(10,10,pw,30,15,'rgba(20,14,30,.85)','rgba(8,5,14,.85)');rrStroke(10.5,10.5,pw-1,29,15,M.over?'#f45':'#5a4a78',1.2);
  const cx=27,cy=25,h=(M.clock%720)/720*Math.PI*2,m=(M.clock%60)/60*Math.PI*2;ctx.save();ctx.strokeStyle='#d8c8a0';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(cx,cy,8,0,7);ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.sin(h)*4.5,cy-Math.cos(h)*4.5);ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.sin(m)*6.5,cy-Math.cos(m)*6.5);ctx.stroke();ctx.restore();
  txt(t,42,26,14,'#f2e6c8','left');if(a)txt(an,114,26,11,'#a898c8','left');
  const b=M.banner;if(b){const age=performance.now()-b.t;if(age>4200)M.banner=null;else{const k=Math.min(1,age/500,(4200-age)/600);
    ctx.save();ctx.globalAlpha=k;R(0,SH*.36,W,SH*.22,'rgba(0,0,0,.6)');if(!/^(act|akt)\b/i.test(tr(b.n)))txt(tr('ACT')+' '+(['I','II','III','IV','V','VI','VII','VIII','IX','X'][b.i]||b.i+1),W/2,SH*.42,16,'#c8b48a');
    ctx.shadowColor='#000';ctx.shadowBlur=8;txt(tr(b.n),W/2,SH*.5,28,'#fff4dc');ctx.restore()}}}

// ---------- notebook (N) ----------
const NBP={x:70,y:40,w:820,h:510};
function drawNotebook(){const M=S.sim,P=NBP,dc=typeof decoOn==='function'&&decoOn();panel(P,tr('NOTEBOOK'));if(!M)return;
  const cHdr=dc?'#f7df94':('#d8b4fe'),cTime=dc?'#fde68a':('#a5f3fc'),cBody=dc?'#f8f5ec':('#f3f4f6'),cSub=dc?'#ebe3cf':'#e2e8f0',cMute=dc?'#c4b89e':'#a898c8';
  txt((GAME.clock?fmtClock(M.clock)+'  ·  ':'')+tr('WHEREABOUTS'),P.x+30,P.y+76,11,cHdr,'left','menu');txt(tr('OBSERVATIONS'),P.x+330,P.y+76,11,cHdr,'left','menu');
  const cs=S.case;if(cs)txt(tr('CASE')+' #'+cs.seed,P.x+P.w-30,P.y+34,10,cTime,'right','menu');
  const dt=typeof detCur==='function'&&detCur();if(dt)txt(dt.n,P.x+30,P.y+34,11,dc?'#fde68a':(dt.g==='f'?'#fbcfe8':'#bfdbfe'),'left','menu');
  const ks=[...new Set([...Object.keys(M.ag),...(cs?[...Object.keys(cs.al),cs.v]:[])])];
  ks.forEach((k,i)=>{const y=P.y+102+i*30,sn=M.seen[k];if(y>P.y+P.h-60)return;
    txt(agName(k),P.x+30,y,14,(SPK[k]||{}).c||'#f8fafc','left');
    const bodyFound=cs&&((k===cs.v&&cs.found&&cs.found.body)||(typeof caseKills==='function'&&caseKills().some(m=>m.k===k&&m.found)));
    if(bodyFound){const o=caseKills().find(m=>m.k===k);txt('✝ '+tr('dead')+(o?' · '+tr('killed around {t}').replace('{t}',caseTod(o)):''),P.x+30,y+14,10,'#fca5a5','left');return}
    if(cs&&cs.presumedDead&&cs.presumedDead[k]){txt('✝ '+tr('presumed dead — did not join gathering'),P.x+30,y+14,10,'#fda4af','left');return}
    if(cs&&typeof caseDeadKnown==='function'&&caseDeadKnown(k)){txt('✝ '+tr('dead'),P.x+30,y+14,10,'#fca5a5','left');return}
    txt(sn?scName(sn.scene)+' · '+fmtClock(sn.t):tr('not seen yet'),P.x+30,y+14,10,sn?cSub:cMute,'left')});
  const E=M.wlog.filter(e=>e.seen),rows=[];ctx.font=fnt(12);
  for(const e of E){const s=wlogText(e);let cur='',first=true;for(const w of s.split(' ')){const t=cur?cur+' '+w:w;if(cur&&ctx.measureText(t).width>400){rows.push([first?e:null,cur]);first=false;cur=w}else cur=t}rows.push([first?e:null,cur])}
  if(!rows.length)txt(tr('Nothing observed yet.'),P.x+330,P.y+104,12,cMute,'left');
  rows.slice(-19).forEach(([e,l],i)=>{const y=P.y+102+i*19;if(e)txt(fmtClock(e.t),P.x+330,y,10,cTime,'left');txt(l,P.x+400,y,12,cBody,'left')});
  if(GAME.ded&&cs)btn({x:P.x+P.w-190,y:P.y+P.h-48,w:160,h:34,t:tr('SUSPECTS BOARD')});btn({x:P.x+P.w/2-80,y:P.y+P.h-48,w:160,h:34,t:tr('BACK')});txt(tr('N = notebook  ·  Esc = close'),P.x+P.w/2,P.y+P.h-58,9,cMute)}
function notebookClick(x,y){const P=NBP;if(GAME.ded&&S.case&&inside({x:P.x+P.w-190,y:P.y+P.h-48,w:160,h:34},x,y)){UI.menu=null;dedBoard();return true}if(inside({x:P.x+P.w/2-80,y:P.y+P.h-48,w:160,h:34},x,y)||!inside(P,x,y)){UI.menu=null;sfx('select')}return true}

// ---------- saves ----------
function simSave(){if(!S.sim)return null;const o=JSON.parse(JSON.stringify(S.sim));o.peek=null;o.hidden=false;o.banner=null;for(const k in o.ag)delete o.ag[k].bub;return o}
function simLoad(d){if(d&&S.sim)S.sim=JSON.parse(JSON.stringify(d))}
