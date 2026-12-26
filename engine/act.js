// Engine: interaction actions. Inactive unless the game defines GAME.act.
// Lockable doors, light switches, smashing a window to climb out, pushing furniture, and a rowing boat.
//
// GAME.act = {lock:[[sceneA,sceneB],...], lamp:120}
//   lock: doors that start locked (either direction); lamp: how far the player sees in a dark scene (px, default 120).
// A scene can start with the lights off: SCENES[k].off=true.
// State in S.act = {lock:{'a|b':1}, off:{scene:1}, boat:false}, saved with the game.
// Actions call actLock(to,on), actLight(on,scene), actSmash(scene,x,y), actPush(id,on), actBoat(on); conditions use actIs(kind,arg).
// NPCs have keys: locks only stop the player. Pushing furniture sets the flag 'push_<id>', which walk areas and hotspots can test (a covered hole, a freed door).

const actCfg=()=>GAME.act||null;
const actKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
function actSt(){return S.act||(S.act={lock:{},off:{},boat:false})}
function actInit(){const g=actCfg();if(!g){S.act=null;return}const A=S.act={lock:{},off:{},boat:false};
  for(const[a,b]of g.lock||[])if(SCENES[a]&&SCENES[b])A.lock[actKey(a,b)]=1;
  for(const k in SCENES)if(SCENES[k].off)A.off[k]=1}
function actLoad(d){const g=actCfg();if(!g){S.act=null;return}S.act=d?JSON.parse(JSON.stringify(d)):null;if(!S.act)actInit()}

// ---------- doors ----------
function actLocked(to){return!!(S.act&&to!==S.scene&&S.act.lock[actKey(S.scene,to)])}
function actBlock(to){if(!S.act||!actLocked(to))return false;S.pending=null;me('The door is locked.');sfx('select');return true}
function actLock(to,on){if(!actCfg()||!SCENES[to]||to===S.scene)return;const A=actSt(),k=actKey(S.scene,to),was=!!A.lock[k],want=on==null||on===''?!was:+on!==0;
  if(want===was)return;if(want)A.lock[k]=1;else delete A.lock[k];toast(tr(want?'You lock the door.':'You unlock the door.'));sfx('click')}

// ---------- light switches ----------
function actDark(sc){sc=sc||S.scene;return!!(S.act&&S.act.off[sc]||S.env&&S.env.lightsOut)}
function actLight(on,sc){if(!actCfg())return;sc=sc||S.scene;if(!SCENES[sc])return;const A=actSt(),was=!A.off[sc],want=on==null||on===''?!was:+on!==0;
  if(want===was)return;if(want)delete A.off[sc];else A.off[sc]=1;if(S.env)delete S.env.lightsOut;sfx('click');
  if(sc===S.scene){const tod=typeof envTod==='function'?envTod(sc):'early_evening';
    toast(tr(want?'You switch the light on.':tod==='night'?'You switch the light off (Night — pitch-dark exterior).':'You switch the light off (Early Evening — window twilight).'))}}
function actDraw(){if(!actDark()||S.mode!=='play')return;
  if(typeof FRAME_ENV!=='undefined'&&FRAME_ENV[S.scene]){
    const fe=FRAME_ENV[S.scene];
    if((typeof BGALT!=='undefined'&&BGALT[S.scene])||fe.wn.length||fe.fl.length||fe.ext)return;
    const p=S.p,q=toScreen(p.x,(p.y??SCN().fy)-70*(p.sc||1)),r=150*(p.sc||1)*(S.cam?S.cam.z:1);
    ctx.save();const k=ctx.createRadialGradient(q.x,q.y,r*.3,q.x,q.y,r*1.8);
    k.addColorStop(0,'rgba(0,0,6,0)');k.addColorStop(.65,'rgba(0,0,6,.28)');k.addColorStop(1,'rgba(0,0,8,.55)');
    ctx.fillStyle=k;ctx.fillRect(0,0,W,SH);ctx.restore();return}
  const p=S.p,g=actCfg(),r=(+g.lamp>=0&&g.lamp!==''&&g.lamp!=null?+g.lamp:120)*(p.sc||1)*(S.cam?S.cam.z:1),
  q=toScreen(p.x,(p.y??SCN().fy)-70*(p.sc||1));ctx.save();
  if(r<=0)ctx.fillStyle='rgba(0,0,8,.96)';
  else{const k=ctx.createRadialGradient(q.x,q.y,r*.25,q.x,q.y,r*1.6);k.addColorStop(0,'rgba(0,0,8,0)');k.addColorStop(.55,'rgba(0,0,8,.7)');k.addColorStop(1,'rgba(0,0,8,.96)');ctx.fillStyle=k}
  ctx.fillRect(0,0,W,SH);ctx.restore()}

// ---------- window, furniture ----------
function actSmash(to,x,y){if(!actCfg())return;S.f['smashed_'+S.scene]=1;sfx('fall');toast(tr('You smash the window and climb out.'));
  const M=S.sim;if(M)for(const k in M.ag){const a=M.ag[k];if(!a.gone&&a.scene===S.scene)wlog(k,S.scene,'note','Heard glass break',watching(S.scene))}
  if(SCENES[to])go(to,+x||480,y===''||y==null?undefined:+y)}
function actPush(id,on){if(!actCfg()||!id)return;const k='push_'+id,want=on==null||on===''?!S.f[k]:+on!==0;
  if(want)S.f[k]=1;else delete S.f[k];WALKC=null;sfx('door');toast(tr(want?'You push it aside.':'You push it back.'))}

// ---------- boat ----------
function actBoat(on){if(!actCfg())return;const A=actSt(),want=on==null||on===''?!A.boat:+on!==0;if(want===!!A.boat)return;A.boat=want;
  toast(tr(want?'You take the boat.':'You leave the boat.'));sfx('select')}
function actRowing(p){if(!S.act||!S.act.boat)return false;const s=SCN(),a=is2D(s)&&areaAt(s,p.x,p.y);return!!a&&(a.t==='water'||a.t==='deep')}
function actIs(kind,arg){const A=S.act;if(!A)return false;
  switch(kind){case'locked':return actLocked(arg);case'dark':return actDark(arg);case'boat':return!!A.boat;case'smashed':return!!S.f['smashed_'+(arg||S.scene)];case'pushed':return!!S.f['push_'+arg]}return false}
function actDrawBoat(s){const p=S.p;if(!actRowing(p))return;const y=p.y??s.fy,z=p.sc||1,b=Math.sin(T*.06)*1.5;ctx.save();ctx.translate(p.x,y+b);ctx.scale(z,z);
  ctx.fillStyle='#6b4423';ctx.strokeStyle='#2a1a0c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-52,-14);ctx.lineTo(52,-14);ctx.lineTo(36,8);ctx.lineTo(-36,8);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(-48,-14,96,3);ctx.restore()}
