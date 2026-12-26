// Engine: chase and flee. Inactive unless the game defines GAME.chase.
// A hunter (one of the sim agents, usually the murderer) can be set on the player. While the chase is on, the hunter drops its plan
// and follows the player: through doors (scene by scene), and in the player's scene with the same pathfinding the player uses.
// Catching the player kills them with the chosen cause. The player can hide (sim.js), barricade doors, pull up ladders and set traps.
//
// GAME.chase = {k, cause, text, spd, reach, hide, bash}
//   k: the default hunter (agent key); cause/text: how the player dies (a DEATHS key, e.g. 'stab'; text optional);
//   spd: speed relative to a walking agent (default 1.2, the player is a little faster); reach: catch distance in px (default 34);
//   hide: seconds the hunter searches for a hidden player before giving up (default 8); bash: default barricade strength in seconds (12).
// State in S.chase = {on,k,bar:{'a|b':seconds},cut:['scene:i'],trap:[{s,x}],stun,hid,bash}, saved with the game.
// Actions call chaseStart(k), chaseStop(), chaseBar(scene,seconds), chaseCut(), chaseTrap(); the condition is chaseOn().

const chaseCfg=()=>GAME.chase||null;
const chaseOn=()=>!!(S.chase&&S.chase.on);
const chaseHolds=k=>!!(S.chase&&S.chase.on&&S.chase.k===k);
const chaseKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
function chaseSt(){return S.chase||(S.chase={on:false,k:'',bar:{},cut:[],trap:[],stun:0,hid:0,bash:0})}
function chaseCutAll(on){for(const k in SCENES)(SCENES[k].links||[]).forEach(L=>{if(on===false)delete L.cut})}
function chaseInit(){S.chase=null;chaseCutAll(false);WALKC=null}
function chaseLoad(d){S.chase=d?JSON.parse(JSON.stringify(d)):null;chaseCutAll(false);WALKC=null;
  for(const e of(S.chase&&S.chase.cut)||[]){const[sc,i]=e.split(':'),L=((SCENES[sc]||{}).links||[])[+i];if(L)L.cut=true}}

// Doors: a barricaded door blocks the player and every agent route until the hunter has bashed it down.
function chaseBarred(a,b){return!!(S.chase&&S.chase.bar&&S.chase.bar[chaseKey(a,b)]>0)}
function chaseBlock(to){if(!S.chase||to===S.scene||!chaseBarred(S.scene,to))return false;S.pending=null;me('The door is barricaded.');sfx('select');return true}
function chaseBar(to,sec){if(!SCENES[to]||!SCENES[S.scene]||to===S.scene)return;const C=chaseSt(),g=chaseCfg(),k=chaseKey(S.scene,to);
  if(sec!=null&&+sec<=0){delete C.bar[k];return}
  C.bar[k]=+sec>0?+sec:g&&+g.bash>0?+g.bash:12;toast(tr('You barricade the door.'));sfx('door')}
function chaseCut(only){const s=SCN(),C=chaseSt();let n=0;(s.links||[]).forEach((L,i)=>{if(L.cut||only!=null&&only!==i)return;L.cut=true;C.cut.push(S.scene+':'+i);n++});
  if(n){WALKC=null;toast(tr('You pull the ladder up.'));sfx('door')}}
function chaseTrap(){const C=chaseSt();C.trap.push({s:S.scene,x:Math.round(S.p.x)});if(C.trap.length>8)C.trap.shift();toast(tr('You set a trap.'));sfx('select')}

// ---------- the chase ----------
function chaseStart(k){const g=chaseCfg(),M=S.sim;if(!g||!M)return;if(S.case&&S.case.gather&&S.case.gather.active)return;k=k||g.k;const a=M.ag[k];if(!a||typeof caseDead==='function'&&caseDead(k))return;
  const C=chaseSt();if(C.on&&C.k===k)return;
  if(C.on&&M.ag[C.k]&&M.ag[C.k].st&&!M.ag[C.k].gone)M.ag[C.k].st=null;
  Object.assign(C,{on:true,k,stun:0,hid:0,bash:0});
  if(a.gone&&a.st&&a.st.tr!=null){a.ct=a.st.tr;a.cn=a.st.next;a.from=a.scene}else a.ct=null;
  a.st={};a.moving=false;wlog(k,a.scene,'note','Chases you',!a.gone&&watching(a.scene));
  me("Someone is after me. I'd better run!");sfx('chime')}
function chaseStop(){const C=S.chase;if(!C||!C.on)return;const a=S.sim&&S.sim.ag[C.k];C.on=false;
  if(a){if(a.ct!=null){a.scene=a.cn;a.gone=false;a.ct=null}a.st=null;a.moving=false}}
function chaseLose(why){const C=S.chase,k=C.k;chaseStop();toast(tr(why||'You lost them.'));wlog(k,S.scene,'note','Lost track of you',false)}
function chaseCatch(){const g=chaseCfg(),C=S.chase,k=C.k;wlog(k,S.scene,'note','Caught you',true);C.on=false;
  const a=S.sim.ag[k];if(a){a.st=null;a.moving=false}if(typeof pcPlay==='function')pcPlay(k,'attack');die(g.cause||'stab',g.text||undefined)}

function chaseTick(dt){const C=S.chase,M=S.sim,g=chaseCfg();if(!g||!C||!C.on||!M)return;
  if(S.case&&S.case.gather&&S.case.gather.active){chaseStop();return}
  const a=M.ag[C.k],p=S.p,s=dt/1000;if(!a||typeof caseDead==='function'&&caseDead(C.k)){C.on=false;return}
  if(S.mode!=='play'||p.mode==='dead')return;
  if(C.stun>0){C.stun-=s;a.moving=false;return}
  if(a.ct!=null){if(clk()<a.ct)return;a.scene=a.cn;a.gone=false;a.ct=null;const door=((SCENES[a.scene]||{}).doors||{})[a.from];
    if(door){a.x=door[0];a.y=door[1]}a.st={};wlog(C.k,a.scene,'arrived','',watching(a.scene));if(a.scene===S.scene)sfx('door');return}
  if(a.scene===S.scene){
    const sc=SCN(),two=is2D(sc),y=a.y??(a.y=sc.fy),py=two?p.y:sc.fy,z=two?scaleAt(sc,a.x,y):sc.psc||1;
    for(let i=C.trap.length-1;i>=0;i--){const t=C.trap[i];if(t.s===S.scene&&Math.abs(t.x-a.x)<24){C.trap.splice(i,1);C.stun=6;a.moving=false;toast(tr('The hunter is caught in your trap!'));sfx('select');return}}
    if(M.hidden){C.hid+=s;a.moving=false;if(C.hid>(+g.hide>0?+g.hide:8))chaseLose('You lost them.');return}
    C.hid=0;
    if(Math.hypot(p.x-a.x,(py-y)*VW)<(+g.reach>0?+g.reach:34)*z){chaseCatch();return}
    if(!a.st)a.st={};agWalk(a,p.x,two?p.y:undefined,+g.spd>0?+g.spd:1.2);return}
  // Another scene: head for the player's scene by the first route that is not barricaded, bashing a barricade if there is no other way.
  const route=sceneRoute(a.scene,S.scene,chaseBarred),next=route[0];if(!next){a.moving=false;return}
  if(chaseBarred(a.scene,next)){const k=chaseKey(a.scene,next);C.bash+=s;a.moving=false;if(typeof pcPlay==='function')pcPlay(C.k,'attack');
    if(C.bash>=C.bar[k]){delete C.bar[k];C.bash=0;wlog(C.k,a.scene,'note','Broke through the barricade',watching(a.scene));
      if(S.scene===a.scene||S.scene===next){toast(tr('The barricade gives way!'));sfx('door')}}
    else if(S.scene===next&&(T%100)===0)sfx('door');return}
  C.bash=0;wlog(C.k,a.scene,'left',next,watching(a.scene));if(a.scene===S.scene)sfx('door');
  a.from=a.scene;a.gone=true;a.ct=clk()+(GAME.clock&&GAME.clock.travel!=null?+GAME.clock.travel:2);a.cn=next;a.moving=false}

// ---------- drawing ----------
function chaseDraw(sc){const C=S.chase;if(!C)return;const s=SCENES[sc];if(!s)return;
  for(const k in C.bar){if(!(C.bar[k]>0))continue;const[a,b]=k.split('|'),o=a===sc?b:b===sc?a:null,d=o&&(s.doors||{})[o];if(!d)continue;
    ctx.save();ctx.translate(d[0],(d[1]??s.fy)-70);ctx.fillStyle='#5a3d22';ctx.strokeStyle='#2a1a0c';ctx.lineWidth=2;
    for(let i=0;i<3;i++){ctx.save();ctx.rotate((i-1)*.22);ctx.fillRect(-46,-8+i*20-20,92,14);ctx.strokeRect(-46,-8+i*20-20,92,14);ctx.restore()}ctx.restore()}
  for(const t of C.trap)if(t.s===sc){const y=is2D(s)?(S.p.y??s.fy):s.fy;ctx.save();ctx.strokeStyle='rgba(255,60,60,.55)';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(t.x-20,y-3);ctx.lineTo(t.x+20,y-3);ctx.stroke();ctx.restore()}}
function chaseHud(){if(!chaseOn()||S.mode!=='play')return;const a=.18+.12*Math.sin(T*.12);ctx.save();ctx.strokeStyle=`rgba(255,40,40,${a})`;ctx.lineWidth=14;ctx.strokeRect(0,0,W,SH);ctx.restore()}
