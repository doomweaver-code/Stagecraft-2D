// Engine: cinematics. Inactive unless a game plays a cutscene (cinePlay) or defines GAME.cine.
// A cutscene is a scripted sequence run with letterbox bars and the player's controls locked: speech, pauses, the player walking,
// scene changes and arbitrary code. Click advances speech/pauses, Esc skips (the scene changes and code still happen).
// Close-up portraits show the speaker in a corner while they talk: a still image and/or a looping muted video.
//
// GAME.cine = {dlg, cu}
//   dlg: show close-ups during all speech (otherwise only for cutscene lines marked as close-ups);
//   cu: {charKey:{i:imageSrc, v:videoSrc}}  (the player is found through CHARS.player)
// cinePlay(opt, steps, cb): opt={bars:true, skip:true}; steps are
//   {t:'say',w:charKey,x:text,cu:1}  {t:'wait',s:seconds}  {t:'walk',x,y}  {t:'go',s:scene,x,y}  {t:'do',f:fn}
// State in S.cine={on,bars,v,skip,steps,i,wait,walk,wt,cb,dlg}; it is transient (not saved).

const CINE_BAR=64;
const cineCfg=()=>GAME.cine||null;
const cineLock=()=>!!(S.cine&&S.cine.on);
function cineSt(){return S.cine||(S.cine={on:false,bars:false,v:0,skip:true,steps:[],i:0,wait:0,walk:0,agwalk:null,wt:0,cb:null,dlg:null})}
function cineInit(){S.cine=null}

function cinePlay(o,steps,cb){o=o||{};const C=cineSt();
  if(C.on){const old=C.cb;C.steps=C.steps.concat(steps||[]);if(cb)C.cb=old?()=>{old();cb()}:cb;return}
  Object.assign(C,{on:true,bars:o.bars!==false,skip:o.skip!==false,steps:steps||[],i:0,wait:0,walk:0,agwalk:null,wt:0,cb:cb||null,dlg:S.dialog});
  S.dialog=null;S.pending=null;if(S.sim&&S.sim.hidden&&typeof unhide==='function')unhide()}

function cineEnd(run){const C=S.cine;if(!C||!C.on)return;C.on=false;C.bars=false;C.steps=[];C.walk=0;C.agwalk=null;C.wait=0;
  if(!S.dialog&&C.dlg)S.dialog=C.dlg;C.dlg=null;const f=C.cb;C.cb=null;if(run&&f)f()}

function cineSkip(){const C=S.cine;if(!C||!C.on)return;S.speech.length=0;C.wait=0;C.walk=0;
  if(C.agwalk&&S.sim&&S.sim.ag[C.agwalk.k]){const a=S.sim.ag[C.agwalk.k];a.x=C.agwalk.x;a.y=C.agwalk.y;if(C.agwalk.face)a.face=C.agwalk.face;a.moving=false;a.dir='side';a.st=null;C.agwalk=null}
  const rest=C.steps.slice(C.i);C.i=C.steps.length;
  for(const s of rest){
    if(s.t==='go'||s.t==='do')cineStep(C,s);
    else if(s.t==='agwalk'&&S.sim&&S.sim.ag[s.w]){const a=S.sim.ag[s.w];a.x=+s.x;if(s.y!=null)a.y=+s.y;if(s.face)a.face=s.face;a.moving=false;a.dir='side';a.st=null}
  }
  cineEnd(true)}

function cineStep(C,s){switch(s.t){
  case'say':say(SPK[s.w]?s.w:'player',s.x||'');if(s.cu)S.speech[S.speech.length-1].big=true;break;
  case'wait':C.wait=Math.max(0,+s.s||0)*1000;break;
  case'walk':{const p=S.p;walkTo(s.x==null?p.x:+s.x,s.y==null||s.y===''?p.y:+s.y);C.walk=1;C.wt=10000;break}
  case'agwalk':{const a=S.sim&&S.sim.ag[s.w];if(a){a.st={goal:null,path:null};C.agwalk={k:s.w,x:+s.x,y:s.y!=null?+s.y:(a.y??358),face:s.face};C.wt=8000}break}
  case'go':if(s.s&&SCENES[s.s])go(s.s,+s.x||480,s.y===''?undefined:s.y);break;
  case'do':if(s.f)s.f();break}}

function cineTick(dt){const C=S.cine;if(!C)return;
  C.v=Math.max(0,Math.min(1,C.v+(C.bars?dt:-dt)/500));
  if(!C.on)return;
  if(S.p.mode==='dead'){cineEnd(false);return}
  if(C.wait>0){C.wait-=dt;return}
  if(S.speech.length||S.p.drop)return;
  if(C.agwalk){const a=S.sim&&S.sim.ag[C.agwalk.k];C.wt-=dt;
    if(a&&C.wt>0&&typeof agWalk==='function'&&!agWalk(a,C.agwalk.x,C.agwalk.y,1.15))return;
    if(a){a.x=C.agwalk.x;a.y=C.agwalk.y;if(C.agwalk.face)a.face=C.agwalk.face;a.moving=false;a.dir='side';a.st=null}
    C.agwalk=null}
  if(C.walk){const p=S.p;C.wt-=dt;
    if(C.wt>0&&(p.moving||p.path&&p.path.length||!is2D(SCN())&&Math.abs(p.tx-p.x)>3))return;C.walk=0}
  if(C.i<C.steps.length)cineStep(C,C.steps[C.i++]);else cineEnd(true)}

// Click: pauses are skipped, everything else is swallowed while a cutscene plays.
function cineClick(){const C=S.cine;if(!C||!C.on)return false;if(C.wait>0)C.wait=0;return true}
function cineKey(e){const C=S.cine;if(!C||!C.on||e.key!=='Escape'||!C.skip)return false;e.preventDefault();cineSkip();return true}

// ---------- close-up portraits, lip-sync & 7 emotional expressions ----------
const CINE_MEDIA={},CINE_SPEAK_TS={};
const CINE_EMOS=['unaffected','positive','happy','sad','frightened','threatened','lying'];
const CINE_EMO_MAP={
  unaffected:'unaffected',neutral:'unaffected',expressionless:'unaffected',stoic:'unaffected',calm:'unaffected',
  positive:'positive',friendly:'positive',warm:'positive',cooperative:'positive',polite:'positive',
  happy:'happy',glad:'happy',pleased:'happy',amused:'happy',charmed:'happy',
  sad:'sad',grief:'sad',sorrow:'sad',mournful:'sad',regret:'sad',
  frightened:'frightened',scared:'frightened',afraid:'frightened',panicked:'frightened',shocked:'frightened',nervous:'frightened',
  threatened:'threatened',angry:'threatened',defensive:'threatened',hostile:'threatened',cornered:'threatened',accused:'threatened',
  lying:'lying',evasive:'lying',deceptive:'lying',shifty:'lying',guilty:'lying'
};
const CINE_EMO_UI={
  unaffected:{en:'UNAFFECTED',sv:'OBERÖRD',c:'#94a3b8',bg:'rgba(15,23,42,.45)',br:'rgba(148,163,184,.55)'},
  positive:{en:'POSITIVE',sv:'VÄNLIG',c:'#6ee7b7',bg:'rgba(6,78,59,.36)',br:'rgba(110,231,183,.72)'},
  happy:{en:'HAPPY',sv:'GLAD',c:'#fde047',bg:'rgba(113,63,18,.38)',br:'rgba(253,224,71,.82)'},
  sad:{en:'SAD',sv:'LEDSEN',c:'#93c5fd',bg:'rgba(30,58,138,.42)',br:'rgba(147,197,253,.72)'},
  frightened:{en:'FRIGHTENED',sv:'RÄDD',c:'#c4b5fd',bg:'rgba(76,29,149,.45)',br:'rgba(196,181,253,.82)'},
  threatened:{en:'THREATENED',sv:'HOTAD',c:'#fca5a5',bg:'rgba(127,29,29,.48)',br:'rgba(248,113,113,.88)'},
  lying:{en:'EVASIVE',sv:'UNDVIKANDE',c:'#fdba74',bg:'rgba(120,53,15,.44)',br:'rgba(251,146,60,.78)'}
};
let CINE_DBG={emo:null,vis:null};
const CINE_LIP_SMOOTH={};

function cineNormEmo(e){
  if(!e)return null;
  const k=String(e).toLowerCase().trim();
  return CINE_EMO_MAP[k]||null;
}

function cineInferEmo(who,rawText){
  if(CINE_DBG.emo)return CINE_DBG.emo;
  const sp0=S.speech&&S.speech.length?S.speech[0]:null;
  if(sp0&&sp0.who===who&&sp0.emo){const n=cineNormEmo(sp0.emo);if(n)return n}
  let s=String(rawText||'');
  const tagM=s.match(/^\s*(?:\{emo:([a-z_]+)\}|\[([a-z_]+)\])\s*/i);
  if(tagM){const n=cineNormEmo(tagM[1]||tagM[2]);if(n)return n;s=s.slice(tagM[0].length)}
  s=s.toLowerCase();
  const c=S.case;
  // Text sentiment cues (English & Swedish)
  if(/how dare you|hur vågar|get out|försvinn|leave .* at once|lämna .* genast|nonsense|struntprat|demand an apology|kräver en ursäkt|will not be questioned|nothing to say to you|run along|look to |not trust |litar inte|holding something back|undanhåller|accuse me|anklaga mig/.test(s))return'threatened';
  if(/presume .* dead|förmoda .* död|dead too|också död|murderer is still among us|mördaren är fortfarande|terrified|livrädd|scream|skrik|frightening|fruktansvär|dreadful|fasansfull|terrible|help!|hjälp!|stay back|håll er borta/.test(s))return'frightened';
  if(/never wished it to end in murder|dreadful fate|tragiskt öde|never recover|aldrig återhämta|poor |stackars |grief|sorrow|alas|tyvärr|forgive me|förlåt mig|i was wrong about/.test(s))return'sad';
  if(/come and sit with me|sätt dig hos mig|between you and me|oss emellan|wonderful|underbart|thank heaven|tack och lov|thank you so much|tack så mycket|gläder mig|splendid|utmärkt|delightful|förtjusande|charmed|gladly|med glädje/.test(s))return'happy';
  if(/vouch for|går i god för|would never hurt a soul|aldrig kröka ett hår|certainly|visst|absolut|indeed|agree|håller .* med|glad to help|hjälper gärna|respectable|respektabel|at once, |genast, |very good, |naturligtvis/.test(s))return'positive';
  if(/nowhere near|inte i närheten|i swear|jag svär|ljuger inte|well\.\.\.|uh\.\.\.|eh\.\.\./.test(s))return'lying';
  if(c&&who&&who!=='player'){
    if(c.k===who&&(/i was in the |jag var i |at the time i was|vid tillfället var jag|staff will vouch|personalen går i god|haven't seen where|har inte sett var/.test(s)))return'lying';
    if(typeof detRap==='function'){
      const r=detRap(who),att=typeof detAtt==='function'?detAtt(who):'neutral';
      if(r<=-1||att==='appalled'||att==='dismissive')return'threatened';
      if(att==='seductive'||att==='attracted')return c.k===who?'lying':'happy';
      if(r>=2||att==='friendly')return'positive';
    }
    if(c.found&&c.found.body&&(who==='clara'||who==='elisabeth'||who==='henry'))return'frightened';
  }
  return'unaffected';
}

// Close-Up (CU) Animation Step Machines (replaces text-viseme auto lip-sync).
// Each state defines a frame step sequence (`seq`) and per-step hold durations in ms (`hold`).
// Can be overridden per character or per mood via `d.machines` as Nano Banana video clips are tuned.
const CINE_CU_MACHINES={
  idle:{
    seq:[0,23,22,23,0,15,16,15,22,23,0],
    hold:[520,380,440,360,620,340,420,320,390,460,580]
  },
  talk:{
    seq:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23],
    hold:[110,95,105,115,100,90,110,125,105,95,110,100,115,95,105,130,110,95,105,115,100,110,125,140]
  }
};

function cineStepSeq(nowMs,k,machine,cols){
  const N=Math.max(1,cols||24);
  const seq=(machine&&machine.seq)||CINE_CU_MACHINES.idle.seq;
  const hold=(machine&&machine.hold)||CINE_CU_MACHINES.idle.hold;
  let tot=0;
  for(let i=0;i<hold.length;i++)tot+=hold[i];
  if(tot<=0)return(seq[0]||0)%N;
  const seed=k?((k.charCodeAt(0)||0)*431+((k.charCodeAt(k.length-1)||0)*197)):0;
  let rem=((Math.floor(Math.max(0,nowMs))+seed)%tot+tot)%tot;
  for(let i=0;i<hold.length;i++){
    if(rem<hold[i])return(seq[i%seq.length]||0)%N;
    rem-=hold[i];
  }
  return(seq[0]||0)%N;
}

function cineIdleSub(k,nowMs,cols,d){
  const mach=(d&&d.machines&&d.machines.idle)||CINE_CU_MACHINES.idle;
  return cineStepSeq(nowMs,k,mach,cols);
}

function cineStepState(k,speaking,subCnt,cols,d,emo){
  subCnt=Math.max(1,subCnt||6);
  const N=Math.max(1,cols||24);
  const sp0=S.speech&&S.speech.length?S.speech[0]:null;
  const isTalking=CINE_DBG.vis===1?true:CINE_DBG.vis===0?false:!!(speaking&&sp0);
  const stateKey=isTalking?'talk':'idle';
  const customMach=d&&d.machines&&(d.machines[stateKey+'_'+emo]||d.machines[stateKey]);
  const mach=customMach||CINE_CU_MACHINES[stateKey]||CINE_CU_MACHINES.idle;
  const nowMs=typeof performance!=='undefined'?performance.now():(T*1000);
  const fr=cineStepSeq(nowMs,k,mach,N);
  return{state:stateKey,sub:fr%subCnt,fr};
}

// Backwards-compatible alias for any callers referencing cineLipState
function cineLipState(k,speaking,subCnt,cols,d,emo){
  return cineStepState(k,speaking,subCnt,cols,d,emo);
}

function cineKeyFor(who){const cu=(cineCfg()||{}).cu||{};if(who!=='player')return cu[who]?who:null;
  if(typeof CHARS==='undefined')return cu.player?'player':null;
  return Object.keys(cu).find(k=>CHARS[k]===CHARS.player)||(cu.player?'player':null)}
function cineMedia(k){let m=CINE_MEDIA[k];if(m)return m;const d=(cineCfg().cu||{})[k]||{};m=CINE_MEDIA[k]={img:null,vid:null,sheet:null,sets:{}};
  if(d.i){m.img=new Image();m.img.src=d.i}
  const sSrc=d.s||(typeof PCIMG!=='undefined'&&PCIMG[k+'_cu_talk']);
  if(sSrc){m.sheet=new Image();m.sheet.src=sSrc}
  if(d.sets){for(const em in d.sets){const im=new Image();im.src=d.sets[em];m.sets[em]=im}}
  if(d.v){const v=document.createElement('video');v.muted=true;v.loop=true;v.playsInline=true;v.preload='auto';v.src=d.v;m.vid=v}
  return m}
function cineCover(src,sw,sh,x,y,w,h){const k=Math.max(w/sw,h/sh),cw=w/k,ch=h/k;ctx.drawImage(src,(sw-cw)/2,(sh-ch)/2,cw,ch,x,y,w,h)}

// Procedural face rig disabled — Close-Up portraits rely purely on animation step machines and video sheets.
function cineDrawFaceRig(){}

function cineDraw(){
  const C=S.cine,bh=C?C.v*CINE_BAR:0;
  if(bh>.5){ctx.fillStyle='#000';ctx.fillRect(0,0,W,bh);ctx.fillRect(0,SH-bh,W,bh)}
  const shown={};
  const cfg=cineCfg();
  if(cfg&&cfg.cu){
    const sp0=S.speech.length?S.speech[0]:null;
    // Keyhole / Binocular Peephole Cut-In when eavesdropping on two NPCs
    if(S.peephole&&sp0&&sp0.who!=='player'){
      const pA=S.peephole.a,pB=S.peephole.b;
      const kA=cineKeyFor(pA),kB=cineKeyFor(pB);
      ctx.save();
      ctx.fillStyle='rgba(4,3,8,.68)';
      ctx.fillRect(0,0,W,SH);
      // Binocular dual-lens cutout highlight
      const cy=Math.max(142,SH-bh-112);
      const gL=ctx.createRadialGradient(W/2-102,cy,40,W/2-102,cy,152);
      gL.addColorStop(0,'rgba(253,224,71,.09)');gL.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=gL;ctx.fillRect(0,0,W,SH);
      const gR=ctx.createRadialGradient(W/2+102,cy,40,W/2+102,cy,152);
      gR.addColorStop(0,'rgba(253,224,71,.09)');gR.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=gR;ctx.fillRect(0,0,W,SH);
      // Keyhole / Peephole header banner
      rrFill(W/2-146,12,292,24,12,'rgba(10,8,18,.92)');
      rrStroke(W/2-146,12,292,24,12,'rgba(201,162,74,.75)',1.2);
      txt('👁 '+tr('EAVESDROPPING THROUGH KEYHOLE'),W/2,24,9.5,'#fde047','center','ui');
      ctx.restore();
      if(kA&&SPK[pA]){shown[kA]=1;cineClose(kA,SPK[pA],false,bh,sp0.who===pA,W/2-144-24)}
      if(kB&&SPK[pB]){shown[kB]=1;cineClose(kB,SPK[pB],false,bh,sp0.who===pB,W/2+24)}
    }else{
      if(S.peephole&&(!sp0||sp0.who==='player'))S.peephole=null;
      const talkNpc=S.talkTo||(S.dialog&&S.dialog.who)||null;
      if(talkNpc&&SPK[talkNpc]){
        const k=cineKeyFor(talkNpc);
        if(k){shown[k]=1;cineClose(k,SPK[talkNpc],false,bh,!!(sp0&&sp0.who===talkNpc))}
      }else if(sp0){
        const k=cineKeyFor(sp0.who);
        if(k&&(cfg.dlg||sp0.big)&&SPK[sp0.who]){shown[k]=1;cineClose(k,SPK[sp0.who],!!sp0.big,bh,true)}
      }
    }
  }
  for(const k in CINE_MEDIA){const v=CINE_MEDIA[k].vid;if(v&&!shown[k]&&!v.paused)v.pause()}}

function cineClose(k,sp,big,bh,speaking,customX){
  const cfg=cineCfg(),d=(cfg&&cfg.cu&&cfg.cu[k])||{},m=cineMedia(k);
  const pw=big?156:144,ph=big?208:192,isPl=sp===SPK.player;
  const x=customX!=null?customX:(isPl?W-pw-18:18),y=Math.max(46,SH-bh-ph-16);
  const v=m.vid,vok=v&&v.readyState>=2&&v.videoWidth>0,iok=m.img&&m.img.complete&&m.img.naturalWidth>0;
  const sp0=S.speech&&S.speech.length?S.speech[0]:null;
  const rawText=sp0&&sp0.who===(isPl?'player':k)?sp0.text:'';
  const emo=cineInferEmo(isPl?'player':k,rawText);
  // Keep S.charMood[k] updated so room-view idle_<mood> animations stay synchronized with dialogue emotions
  if(typeof S!=='undefined'&&S){
    S.charMood=S.charMood||{};
    S.charMood[isPl?(typeof PLAYER!=='undefined'?PLAYER:'player'):k]=emo;
  }
  const emoSetImg=m.sets&&(m.sets[emo]&&m.sets[emo].complete&&m.sets[emo].naturalWidth>=240?m.sets[emo]:m.sets.unaffected&&m.sets.unaffected.complete&&m.sets.unaffected.naturalWidth>=240?m.sets.unaffected:null);
  const sok=!!(emoSetImg||(m.sheet&&m.sheet.complete&&m.sheet.naturalWidth>=240));
  if(v&&v.paused&&!sok){const p=v.play();if(p&&p.catch)p.catch(()=>{})}
  if(!sok&&!vok&&!iok&&!v)return;
  const emoUi=CINE_EMO_UI[emo]||CINE_EMO_UI.unaffected;
  const emoSheet=emoSetImg||m.sheet;
  const cw=d.cw||240,ch=d.ch||320;
  const cols=emoSheet&&emoSheet.naturalWidth>=cw?Math.max(1,Math.floor(emoSheet.naturalWidth/cw)):(d.cols||16);
  const subCnt=Math.max(1,Math.floor(cols/4));
  const lip=cineStepState(k,speaking,subCnt,cols,d,emo);
  const dc=typeof decoOn==='function'&&decoOn();

  ctx.save();
  ctx.shadowColor='rgba(0,0,0,.76)';ctx.shadowBlur=16;
  if(dc){
    decoPlate(x-5,y-5,pw+10,ph+10,speaking?1:0,8);
  }else{
    rrFill(x-4,y-4,pw+8,ph+8,10,'#05030a');
  }
  ctx.restore();

  ctx.save();rrPath(x,y,pw,ph,6);ctx.clip();
  // Ambient emotional back-lighting behind the character portrait
  R(x,y,pw,ph,'#120c1c');
  R(x,y,pw,ph,emoUi.bg);

  // Keep the portrait frame rock-steady (0px shake/jitter; only integer-aligned drawing)
  const ox=0,oy=0;

  if(sok){
    const rows=Math.max(1,Math.floor(emoSheet.naturalHeight/ch));
    const emoRow=(rows>=7&&emoSheet===m.sheet)?Math.max(0,CINE_EMOS.indexOf(emo)):0;
    const fr=(lip.fr!=null?lip.fr:lip.sub)%cols,frNext=null,frAlpha=0;
    const sx=(fr%cols)*cw,sy=(emoRow+Math.floor(fr/cols))*ch;
    // Draw calibrated static portrait backdrop first if sheet is transparent cut-out, or draw full cell
    if(iok&&d.bgFill)cineCover(m.img,m.img.naturalWidth,m.img.naturalHeight,x,y,pw,ph);
    ctx.drawImage(emoSheet,sx,sy,cw,ch,x+ox,y+oy,pw,ph);
    if(frNext!=null&&frNext!==fr&&frAlpha>0.01){
      const sx2=(frNext%cols)*cw,sy2=(emoRow+Math.floor(frNext/cols))*ch;
      ctx.save();
      ctx.globalAlpha=frAlpha;
      ctx.drawImage(emoSheet,sx2,sy2,cw,ch,x+ox,y+oy,pw,ph);
      ctx.restore();
    }
  }else if(vok){
    cineCover(v,v.videoWidth,v.videoHeight,x+ox,y+oy,pw,ph);
  }else if(iok){
    cineCover(m.img,m.img.naturalWidth,m.img.naturalHeight,x+ox,y+oy,pw,ph);
  }

  // Expressive face rig overlay (brows, eye dynamics, and vowel viseme reinforcement)
  cineDrawFaceRig(k,d,emo,lip,x+ox,y+oy,pw,ph,sok);

  // Mood tint vignette + bottom Art Deco nameplate gradient
  const g=ctx.createLinearGradient(0,y+ph-44,0,y+ph);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.42,'rgba(6,5,10,.76)');g.addColorStop(1,'rgba(4,3,8,.94)');
  ctx.fillStyle=g;ctx.fillRect(x,y+ph-44,pw,44);
  ctx.restore();

  // Frame border reacting to active speech + emotional state
  if(dc){
    const brCol=speaking?(emo!=='unaffected'?emoUi.br:DK.gold2):'rgba(201,162,74,.65)';
    rrStroke(x-.5,y-.5,pw+1,ph+1,6,brCol,speaking?1.9:1.2);
    decoCorners(x-3,y-3,pw+6,ph+6,3,.16,speaking?DK.gold2:DK.gold);
  }else{
    rrStroke(x-.5,y-.5,pw+1,ph+1,6,sp.c,2,8);
  }

  // Subtle emotional expression badge above nameplate when non-neutral (or when psych perk / debug is active)
  if(emo!=='unaffected'||CINE_DBG.emo){
    const lbl=LANG==='sv'?emoUi.sv:emoUi.en;
    ctx.font=fnt(8.5,'ui');
    txt(lbl,x+pw/2,y+ph-25,8.5,emoUi.c,'center','ui');
  }

  ctx.font=fnt(11.5,'title');
  let nm=trn(sp.n||'');
  if(ctx.measureText(nm).width>pw-12){
    const parts=nm.split(' ');
    if(parts.length>2)nm=parts[0]+' '+parts[parts.length-1];
  }
  txt(nm,x+pw/2,y+ph-10,11.5,sp.c||'#f8fafc','center','title');
}

function cineHud(){
  if(!cineLock())return;ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(0,SH,W,H-SH);
  txt(tr('Click to continue  ·  ESC to skip'),W/2,SH+(H-SH)/2,13,'#8a7aa8')}
