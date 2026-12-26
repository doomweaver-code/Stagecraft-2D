// Engine: state, speech, localization, audio glue, verbs/hotspots, input, update.
// ---------- state ----------
let S;
function reset(){S={mode:'title',scene:GAME.boot.scene,inv:[],f:{},cont:{},verb:'Walk',run:false,item:null,talkTo:null,
  p:{x:GAME.boot.x,tx:GAME.boot.x,y:GAME.boot.y??SH-40,face:1,walk:0,path:[],mode:'walk',dir:'side',moving:false,sc:1,oy:0,alpha:1},cam:{x:0,y:0,z:1,intro:null},pending:null,speech:[],dialog:null,input:null,fade:0};if(typeof simInit==='function')simInit();if(typeof chaseInit==='function')chaseInit();if(typeof actInit==='function')actInit();if(typeof dedInit==='function')dedInit();if(typeof cineInit==='function')cineInit()}
const has=i=>S.inv.includes(i),add=i=>{if(!has(i)){S.inv.push(i);sfx('pickup')}},drop=i=>{S.inv=S.inv.filter(x=>x!==i)};
const pick=a=>a[Math.random()*a.length|0];
const SCN=()=>SCENES[S.scene];
function say(who,text,cb,emo){
  if(typeof clearNpcBubbles==='function')clearNpcBubbles();
  let e=emo||null,raw=String(text==null?'':text);
  const m=/^\s*(?:\[(unaffected|neutral|expressionless|stoic|calm|positive|friendly|warm|cooperative|polite|happy|glad|pleased|amused|charmed|sad|grief|sorrow|mournful|regret|frightened|scared|afraid|panicked|shocked|nervous|threatened|angry|defensive|hostile|cornered|accused|lying|evasive|deceptive|shifty|guilty)\]|\{emo:([a-z_]+)\})\s*/i.exec(raw);
  if(m){if(!e)e=(m[1]||m[2]).toLowerCase();raw=raw.slice(m[0].length)}
  if(typeof cineNormEmo==='function')e=cineNormEmo(e);
  S.speech.push({who,text:raw,cb,t:null,emo:e});
}
function says(arr,cb){arr.forEach(([w,t,e],i)=>say(w,t,i===arr.length-1?cb:null,e))}
const me=(t,e)=>say('player',t,null,e);
function go(scene,x,y){if(S.mode==='play'&&typeof chaseBlock==='function'&&chaseBlock(scene))return;if(S.mode==='play'&&typeof actBlock==='function'&&actBlock(scene))return;if(S.mode==='play'){sfx('door');NA.setScene(scene)}S.scene=scene;S.p.x=S.p.tx=x;S.pending=null;S.fade=1;S.dialog=null;S.talkTo=null;if(S.sim){S.sim.peek=null;if(S.sim.hidden)unhide()}walkEnter(y);camEnter();if(!S.noCk)S.ckpt=snapshot()}
function ask(prompt,max,digits,ok){S.input={prompt,val:'',max,digits,ok}}

// ---------- localization ----------
let LANG='en';try{LANG=localStorage.getItem(GAME.id+'_lang')||'en'}catch(e){}
const tr=s=>{let q=typeof s==='string'?s.replace(/^\s*(?:\[(?:unaffected|neutral|expressionless|stoic|calm|positive|friendly|warm|cooperative|polite|happy|glad|pleased|amused|charmed|sad|grief|sorrow|mournful|regret|frightened|scared|afraid|panicked|shocked|nervous|threatened|angry|defensive|hostile|cornered|accused|lying|evasive|deceptive|shifty|guilty)\]|\{emo:[a-z_]+\})\s*/i,''):s;let r=LANG!=='sv'?q:SV[q]!==undefined?SV[q]:ESV[q]!==undefined?ESV[q]:q;if(typeof caseTok==='function')r=caseTok(r);return typeof detTok==='function'?detTok(r):r};
const trn=s=>LANG==='sv'?(NM[s]!==undefined?NM[s]:ESV[s]!==undefined?ESV[s]:s):s;
function setLang(l){LANG=l;try{localStorage.setItem(GAME.id+'_lang',l)}catch(e){}document.documentElement.lang=l;document.title=GAME.title[l]||GAME.title.en;sfx('select')}
const toggleLang=()=>setLang(LANG==='sv'?'en':'sv');
const LANGBTN={x:846,y:10,w:104,h:30};
const LP=[{l:'en',t:'EN',x:846,y:10,w:50,h:30},{l:'sv',t:'SV',x:900,y:10,w:50,h:30}];
function langClick(x,y){for(const b of LP)if(inside(b,x,y)){if(LANG!==b.l)setLang(b.l);return true}return false}
function drawLangToggle(x,y,sz){
  txt('EN',x-15,y,sz,LANG==='en'?'#fd3':'#5a4a78');txt('|',x,y,sz,'#4a3c68');txt('SV',x+15,y,sz,LANG==='sv'?'#fd3':'#5a4a78');
}

// ---------- audio (jukebox) ----------
const NA=window.GameAudio||{init(){},setScene(){},sfx(){},setJukebox(){return false},toggleMute(){}},sfx=n=>{try{NA.sfx(n)}catch(e){}};
let music=false,audioOn=false;
function toggleMusic(){music=NA.setJukebox(!music);return music}
// ---------- UI ----------
const VERBS=['Walk','Run','Look','Take','Use','Talk','Knock','Notebook'];
const VB=VERBS.map((v,i)=>({v,x:12+(i%4)*100,y:i<4?508:554,w:96,h:40}));
// Verb shortcut keys per language; a game can override with GAME.keys={sv:{Look:'T',...}}. Reserved: H (log), M (mute), digits.
const VKEYS={en:{Walk:'W',Run:'R',Look:'L',Take:'G',Use:'U',Talk:'T',Knock:'K',Notebook:'N'},sv:{Walk:'G',Run:'S',Look:'T',Take:'H',Use:'A',Talk:'P',Knock:'K',Notebook:'N'}};
const vname=v=>v==='Take'?'Get':v; // display label; the verb id stays 'Take' (hotspot .take)
function vkey(v){const g=GAME.keys||{};return String((g[LANG]||{})[v]||(VKEYS[LANG]||{})[v]||(g.en||{})[v]||VKEYS.en[v]||'').toUpperCase()}
function pickVerb(v){
  if(v==='Notebook'){
    if(S.sim){if(typeof pcPlay==='function')pcPlay(typeof PLAYER!=='undefined'?PLAYER:'player','notebook');UI.menu=UI.menu==='notebook'?null:'notebook';sfx('select')}
    else me("Nothing noted yet.");
    return;
  }
  if(v==='Run'){
    S.run=!(S.run&&S.verb==='Walk'&&!S.item);
    S.verb='Walk';S.item=null;sfx('select');return;
  }
  if(v==='Walk'){
    S.run=false;S.verb='Walk';S.item=null;sfx('select');return;
  }
  S.verb=v;S.item=null;sfx('select');
}
function useSlot(i){const id=S.inv[i];if(!id)return;sfx('select');
  if(S.item&&S.item!==id){if(!(GAME.combine&&GAME.combine(S.item,id)))me("Those don't go together.");S.item=null}
  else if(S.verb==='Look')me(ITEMS[id].look);else S.item=S.item===id?null:id}
const SLOTS=[...Array(7)].map((_,i)=>({x:426+i*75,y:508,w:71,h:86}));

function isNoWalkProp(h){
  return !!(h&&!h.exit&&!h.agent&&!(h.toggle&&h.use&&h.r&&h.r[2]*h.r[3]<3500)&&(h.noWalk||/\b(rug|hearthrug|carpet|runner|mat|floorboards|flagstone|flagstones|flags|cobbles|cobblestones|parquet|tile|tiles|tiling|gravel|path|track|drive|leaves|lawn|grass|puddle|jetty|pier|dock|boardwalk|terrace|balustrade|steps|chancel|ceiling|chandelier|skylight|rafters|beams|lamps|pans|window|windows|dormer|lancet|lancets|grate|wallpaper|wainscot|wainscoting|panelling|portrait|portraits|painting|paintings|prints|map|effigies|trees|treeline|oak|hedge|hedges|shrubs|reeds|ferns|boulders|ivy)\b/i.test(h.n||'')));
}

function hit(sx,sy){if(sy>=SH)return null;const[x,y]=toWorld(sx,sy);
  for(const h of[...(typeof agentHs==='function'?agentHs():[]),...(typeof caseHs==='function'?caseHs():[])]){if(h.show&&!h.show())continue;const[a,b,c,d]=h.r;if(h.p?inPoly(h.p,x,y):x>=a&&x<a+c&&y>=b&&y<b+d)return h}
  let best=null,bestA=1e12;
  for(const h of SCN().hs){if(h.show&&!h.show())continue;const[a,b,c,d]=h.r;if(h.p?inPoly(h.p,x,y):x>=a&&x<a+c&&y>=b&&y<b+d){const isSw=h.toggle&&c*d<3500;const ar=isSw?1:c*d*(isNoWalkProp(h)?100:1);if(ar<bestA){best=h;bestA=ar}}}
  return best}
function inside(o,x,y){return x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h}
function dialogOpts(){return S.dialog?S.dialog.opts().filter(o=>!o.show||o.show()):[]}
function dialogRects(opts){
  const n=opts.length,cols=n>4?2:1,rows=Math.min(4,Math.ceil(n/cols)),rh=rows>3?21:23,cw=cols>1?Math.floor((W-40)/2):W-32;
  return opts.map((o,i)=>{const col=cols>1?(i>=rows?1:0):0,row=cols>1?(i%rows):i;return{o,i,x:16+col*(cw+8),y:507+row*rh,w:cw,h:rh-1,cols}});
}

// Secret / hollow wall & hidden passage hotspots across the estate for the Knock verb.
const HOLLOW_WALLS={
  library:{re:/bookshel|portrait/i,msg:"*Knock, knock...* Wait — the woodwork behind the shelves rings distinctly hollow! There's a hidden cavity behind this wall.",note:"Hollow wall detected behind the Library bookshelves."},
  study:{re:/bookshel|bookcase|map|fireplace/i,msg:"*Knock, knock...* A hollow echo rings out behind the panelling! A secret compartment or passage lies behind this wall.",note:"Hollow panelling detected behind the Private Study shelves."},
  trophy:{re:/bookshelf|map|fireplace/i,msg:"*Knock, knock...* Hollow! The wall behind the field guides echoes like a concealed space.",note:"Hollow wall detected behind the Trophy Room bookshelf."},
  parlor:{re:/wallpaper|cabinet/i,msg:"*Knock, knock...* The panelling behind the faded silk sounds hollow — something is concealed in the wall.",note:"Hollow wall detected behind the Morning Parlor wallpaper."},
  crypt:{re:/effig|sarcophagus|oak door|niche|pillar/i,msg:"*Knock, knock...* A deep, hollow resonance echoes from behind the stone!",note:"Hollow chamber resonance detected in the Crypt."},
  landing:{re:/portrait|panelled door|wardrobe/i,msg:"*Knock, knock...* The panelling sounds distinctly hollow — like a narrow passage between the walls!",note:"Hollow service space detected behind the Main Landing panelling."},
  eastcorr:{re:/engraving|cabinet/i,msg:"*Knock, knock...* The panelling behind the crooked print rings hollow.",note:"Hollow wall cavity detected in the East Bedroom Corridor."},
  westcorr2:{re:/panelled doorway|portrait/i,msg:"*Knock, knock...* Locked tight, with a hollow echo behind the panelling.",note:"Hollow space detected behind the West Corridor panelled doorway."},
  master:{re:/wardrobe|portrait/i,msg:"*Knock, knock...* The back panel sounds hollow — there's a false backing here.",note:"Hollow false backing detected in the Master Suite."},
  nursery:{re:/wardrobe|toy chest/i,msg:"*Knock, knock...* Hollow wood — large enough to conceal someone inside.",note:"Hollow hiding space noted in the Nursery."}
};

function knockLog(note){
  if(!S.sim||typeof wlog!=='function'||!note)return;
  if(!S.sim.wlog.some(e=>e.what==='clue'&&e.v===note)){
    wlog('player',S.scene,'clue',note,true);
    if(typeof toast==='function')toast(tr('Clue noted in Notebook'));
  }
}

function knockAct(h){
  const pl=typeof PLAYER!=='undefined'?PLAYER:'player';
  if(typeof pcPlay==='function')pcPlay(pl,'inspect');
  sfx('step');setTimeout(()=>sfx('step'),110);setTimeout(()=>sfx('step'),220);
  if(h&&h.knock){run(h.knock);return}
  if(h&&h.agent){me("I don't need to knock on a person.");return}
  const s=SCN(),hn=h?h.n||'`':'',hl=h?h.look||'':'';
  // 1) Check if knocking on a door or exit
  let to=h&&h.to;
  if(!to&&h&&typeof h.exit==='function'){const m=String(h.exit).match(/go\(['"]([^'"]+)['"]/);if(m)to=m[1]}
  if(!to&&h&&s.doors){const hx=h.wx??(h.r?h.r[0]+h.r[2]/2:0),hy=h.wy??(h.r?h.r[1]+h.r[3]:0);
    to=Object.keys(s.doors).find(k=>Math.hypot(s.doors[k][0]-hx,s.doors[k][1]-hy)<48)}
  const isDoor=!!(to||h&&h.exit||/door|gate|arch|corridor|foyer|parlor|suite|nursery|study|chapel|cellar|boiler|vault|crypt/i.test(hn));
  if(isDoor){
    const locked=!!((to&&((typeof actLocked==='function'&&actLocked(to))||(typeof chaseBarred==='function'&&(chaseBarred(S.scene,to)||chaseBarred(to,S.scene)))))||
      (S.scene==='scullery'&&/bolted/i.test(hn)&&typeof actLocked==='function'&&actLocked('stable'))||
      /locked|bolted|barred|shut tight|keyhole dark|painted shut/i.test(hl+' '+hn));
    const occ=to&&S.sim&&S.sim.ag?Object.keys(S.sim.ag).filter(k=>!S.sim.ag[k].gone&&S.sim.ag[k].scene===to&&!(typeof caseDeadKnown==='function'&&caseDeadKnown(k))):[];
    const hw=HOLLOW_WALLS[S.scene];
    if(!to&&hw&&hw.re.test(hn)){
      setTimeout(()=>sfx('door'),260);
      knockLog(hw.note);
      me(hw.msg);
      return;
    }
    if(locked){
      if(occ.length){
        const who=typeof agName==='function'?agName(occ[0]):occ[0];
        knockLog(tr('Heard {n} behind the locked {h}.').replace('{n}',who).replace('{h}',trn(hn)));
        me( tr("*Knock, knock!* The door is locked tight — and someone stirs inside ({n}).").replace('{n}',who));
      }else{
        me("*Knock, knock!* Locked fast. Only hollow silence answers from the other side.");
      }
    }else if(occ.length){
      const who=typeof agName==='function'?agName(occ[0]):occ[0];
      me(tr("*Knock, knock.* Floorboards creak beyond the door — {n} is inside.").replace('{n}',who));
    }else{
      me("*Knock, knock.* No answer from the other side.");
    }
    return;
  }
  // 2) Check if knocking on a hollow wall / bookcase / panelling / secret room clue
  const hw=HOLLOW_WALLS[S.scene];
  if(h&&h.hollow||(hw&&(h&&hw.re.test(hn)||h&&h.bareWall))){
    setTimeout(()=>sfx('door'),260);
    if(hw)knockLog(hw.note);
    me(h&&h.hollowMsg||hw&&hw.msg||"*Knock, knock...* Wait — this wall sounds distinctly hollow! There must be a secret space behind it.");
    return;
  }
  // 3) Windows / glass vs solid walls & furniture
  if(/window|glass|mirror|casement|dormer|lancet|pane/i.test(hn)){
    me("*Tap, tap.* Cold rain-streaked glass rattles in its frame.");
  }else if(h&&h.bareWall){
    me("*Knock, knock.* Solid plaster and stone — the wall isn't hollow here.");
  }else{
    me("*Knock, knock.* Solid oak and stone — no hollow space behind that.");
  }
}

// ---------- prop containers & stashes ----------
function contIdOf(h,sc){
  if(!h)return '';
  if(h.box&&h.box.id)return h.box.id;
  return (sc||S.scene||'sc')+':'+String(h.n||'prop').toLowerCase().replace(/[^a-z0-9]+/g,'_');
}
function contFindHs(cidOrName,sc){
  const s=SCENES[sc||S.scene];if(!s||!s.hs)return null;
  const q=String(cidOrName||'').toLowerCase();
  return s.hs.find(h=>(h.box&&h.box.id===cidOrName)||(h.n&&h.n.toLowerCase()===q)||contIdOf(h,sc||S.scene)===cidOrName)||null;
}
function contItems(hOrId,sc){
  if(!S.cont)S.cont={};
  const h=typeof hOrId==='object'?hOrId:contFindHs(hOrId,sc);
  const cid=typeof hOrId==='string'&&hOrId.includes(':')?hOrId:contIdOf(h,sc);
  if(!cid)return[];
  if(!Array.isArray(S.cont[cid])){
    const init=(h&&h.box&&Array.isArray(h.box.items))?h.box.items.slice():[];
    const opn=h&&h.box&&h.box.auto?'opn_'+h.box.auto:'';
    S.cont[cid]=(opn&&S.f[opn])?[]:init.filter(it=>!has(it));
  }
  return S.cont[cid];
}
function contPut(hOrId,itemKey,sc){
  if(!itemKey)return false;
  const arr=contItems(hOrId,sc);
  if(!arr.includes(itemKey))arr.push(itemKey);
  const h=typeof hOrId==='object'?hOrId:contFindHs(hOrId,sc);
  if(h&&h.box&&h.box.auto)delete S.f['opn_'+h.box.auto];
  return true;
}
function contTake(hOrId,itemKey,sc){
  const arr=contItems(hOrId,sc);
  const idx=arr.indexOf(itemKey);
  if(idx>=0){arr.splice(idx,1);return true}
  return false;
}
function contCluesOf(h,sc){
  if(!h||typeof casePropClues!=='function')return[];
  return casePropClues(sc||S.scene,h);
}
function contHasAnything(h,sc){
  if(!h||!h.box||!h.box.on)return false;
  return contItems(h,sc).length>0||contCluesOf(h,sc).length>0;
}
function contOpen(hOrId,verb,silentEmpty){
  const h=typeof hOrId==='object'?hOrId:contFindHs(hOrId,S.scene);
  if(!h||!h.box)return false;
  const b=h.box;
  if(b.on){
    if(b.cond&&typeof b.cond==='function'&&!b.cond()){me(b.lockedText||"It's locked.");return true}
    if(b.key&&!S.f['unl_'+b.auto]){me(b.lockedText||"It's locked.");return true}
    const its=contItems(h).slice(),clues=contCluesOf(h);
    if(its.length||clues.length){
      if(b.auto)S.f['opn_'+b.auto]=1;
      S.cont[contIdOf(h)]=[];
      sfx('pickup');
      for(const it of its)add(it);
      if(clues.length&&typeof caseSeeClue==='function'){
        for(const cl of clues)caseSeeClue(cl);
        const extra=its.filter(i=>!clues.some(c=>c.item===i));
        if(extra.length){
          const names=extra.map(i=>trn((ITEMS[i]&&ITEMS[i].n)||i));
          me((b.openText?tr(b.openText)+' ':'')+tr('Also found: ')+names.join(', ')+'.');
        }
        return true;
      }
      const names=its.map(i=>trn((ITEMS[i]&&ITEMS[i].n)||i));
      const modePrep=b.mode==='under'?tr('Underneath: '):b.mode==='behind'?tr('Behind it: '):b.mode==='on'?tr('On it: '):tr('Inside: ');
      me(b.openText?tr(b.openText):modePrep+names.join(', ')+'.');
      if(S.sim&&typeof wlog==='function'){
        const note=tr('Found {i} in {h}.').replace('{i}',names.join(', ')).replace('{h}',trn(h.n||'container'));
        if(!S.sim.wlog.some(e=>e.what==='clue'&&e.v===note))wlog('player',S.scene,'clue',note,true);
      }
      return true;
    }
  }
  if(b.hideSpot&&verb==='Use'&&typeof hide==='function'){hide();return true}
  if(!silentEmpty&&b.on){me(b.emptyText||"There's nothing hidden here.");return true}
  return false;
}
function contAfterLook(h){
  if(!h||!h.box||!h.box.on)return;
  const b=h.box;
  if(b.cond&&typeof b.cond==='function'&&!b.cond())return;
  if(b.key&&!S.f['unl_'+b.auto])return;
  const its=contItems(h),clues=contCluesOf(h);
  if(!its.length&&!clues.length)return;
  const allNames=[...its.map(i=>trn((ITEMS[i]&&ITEMS[i].n)||i)),...clues.map(c=>trn(c.hn||c.n||'clue'))];
  const listStr=allNames.join(', ');
  if(b.tellText){me(tr(b.tellText)+' '+tr('(Use or Get to take: {i}.)').replace('{i}',listStr));return}
  const msg=b.mode==='under'
    ?tr('Something is tucked underneath ({i}). Use or Get to take it.').replace('{i}',listStr)
    :b.mode==='behind'
    ?tr('Something is hidden behind it ({i}). Use or Get to take it.').replace('{i}',listStr)
    :b.mode==='on'
    ?tr('On it: {i}. (Use or Get to take it.)').replace('{i}',listStr)
    :tr('A closer look reveals something inside ({i}). Use or Get to take it.').replace('{i}',listStr);
  me(msg);
}

function actPickAnim(h){
  const pl=typeof PLAYER!=='undefined'?PLAYER:'player';
  if(h&&h.r){
    const hsCy=h.r[1]+(h.r[3]||0)*0.5;
    const footY=(S&&S.p&&S.p.y!=null)?S.p.y:(h.wy??(h.r[1]+h.r[3]));
    if(footY-hsCy>=78&&typeof CHARS!=='undefined'&&CHARS[pl]&&CHARS[pl].anim&&CHARS[pl].anim.st&&CHARS[pl].anim.st.pickup_high)return'pickup_high';
  }
  return'pickup';
}
function run(v){if(typeof v==='function')v();else me(v)}
function act(h,verb,item){
  const pl=typeof PLAYER!=='undefined'?PLAYER:'player',pkAnim=actPickAnim(h);
  if(item){
    if(typeof pcPlay==='function')pcPlay(pl,pkAnim);
    if(h.items&&h.items[item])h.items[item]();
    else if(h.box&&h.box.on&&h.box.key===item){
      if(S.f['unl_'+h.box.auto])me("It's already unlocked.");
      else{S.f['unl_'+h.box.auto]=1;if(h.box.consume)drop(item);sfx('click');if(!contOpen(h,'Use',true))me('Unlocked.')}
    }else if(h.agent&&typeof caseShowItem==='function')caseShowItem(h.agent,item);
    else if(h.box&&h.box.on&&h.box.allowPut!==false){
      if((h.box.cond&&typeof h.box.cond==='function'&&!h.box.cond())||(h.box.key&&!S.f['unl_'+h.box.auto]))me(h.box.lockedText||"It's locked.");
      else{
        drop(item);contPut(h,item);sfx('pickup');
        const iname=trn((ITEMS[item]&&ITEMS[item].n)||item),hname=trn(h.n||'prop');
        const tpl=h.box.mode==='under'?tr('I slip the {i} underneath the {h}.'):h.box.mode==='behind'?tr('I hide the {i} behind the {h}.'):h.box.mode==='on'?tr('I place the {i} on the {h}.'):tr('I stash the {i} inside the {h}.');
        me(tpl.replace('{i}',iname).replace('{h}',hname));
      }
    }else me(pick(["That doesn't work.","I don't think so.","Nice idea. Doesn't work."]));
    S.item=null;S.verb='Walk';return;
  }
  if(verb==='Walk'){if(h.exit)h.exit();else if(h.toggle&&h.use&&h.r&&h.r[2]*h.r[3]<3500){if(typeof pcPlay==='function')pcPlay(pl,pkAnim);run(h.use)}}
  else if(verb==='Look'){if(typeof pcPlay==='function')pcPlay(pl,'inspect');run(h.look||'Nothing special.');contAfterLook(h)}
  else if(verb==='Take'){
    if(typeof pcPlay==='function')pcPlay(pl,pkAnim);
    if(h.box&&h.box.on&&contOpen(h,'Take',!!h.take)){S.verb='Walk';return}
    run(h.take||pick(["I can't take that.","That's not going in my pocket."]));
  }
  else if(verb==='Use'){
    if(h.box&&(h.box.on||h.box.hideSpot)&&contOpen(h,'Use',!!h.use)){if(typeof pcPlay==='function')pcPlay(pl,pkAnim);S.verb='Walk';return}
    if(h.use){if(typeof pcPlay==='function')pcPlay(pl,pkAnim);run(h.use)}
    else if(h.exit)h.exit();
    else if(h&&h.n&&/\b(chair|armchair|sofa|settee|pew|bench|stool)\b/i.test(h.n)&&!/\b(workbench|potting bench)\b/i.test(h.n)){
      const sitAnim=/\bpew\b/i.test(h.n)?'sit_back':/\b(sofa|settee)\b/i.test(h.n)?'sit_front':'sit_side';
      if(typeof pcPlay==='function')pcPlay(pl,sitAnim);
      me(tr("I take a quiet seat for a moment and observe the room."));
    }else me("I can't use that.");
  }
  else if(verb==='Talk')run(h.talk||"It's not much of a talker.");
  else if(verb==='Knock')knockAct(h);
  S.verb='Walk';
}
function walkTo(x,y){const s=SCN();if(is2D(s))return walkTo2D(x,y??S.p.y);S.p.tx=Math.max(s.minX,Math.min(s.maxX,x));return true}

function click(x,y,right){
  if(typeof dbgClick==='function'&&dbgClick(x,y,right))return;
  if(typeof adbgClick==='function'&&adbgClick(x,y))return;
  NA.init();
  if(menuClick(x,y))return;
  if(S.mode==='title'){if(!audioOn){audioOn=true;NA.setScene('title');sfx('click');return}
    sfx('click');S.mode='play';GAME.start();return}
  if(S.mode==='end'){if(music)toggleMusic();reset();NA.setScene('title');return}
  if(S.p.mode==='dead'){deathClick(x,y);return}
  if(S.input)return;
  if(typeof simInterrupt==='function'&&simInterrupt())return;
  if(typeof cineClick==='function'&&S.cine&&S.cine.on){if(S.speech.length){const c=S.speech.shift();c.cb&&c.cb()}else cineClick();return}
  if(S.speech.length){const c=S.speech.shift();c.cb&&c.cb();return}
  if(S.dialog){const opts=dialogOpts();for(const r of dialogRects(opts))if(inside(r,x,y)){sfx('click');r.o.do();return}return}
  if(camSkip())return;
  if(right){if(S.item){S.item=null;return}const h=hit(x,y);if(h){if(typeof pcPlay==='function')pcPlay('player','inspect');run(h.look||'Nothing special.');contAfterLook(h)}return}
  if(y>=SH){
    for(const b of VB)if(inside(b,x,y)){pickVerb(b.v);return}
    SLOTS.forEach((s,i)=>{if(inside(s,x,y))useSlot(i)});
    return}
  if(busy())return;
  const h=hit(x,y),[wx,wy]=toWorld(x,y);
  if(S.verb==='Walk'&&!S.item&&(!h||(!h.exit&&!(h.toggle&&h.use&&h.r&&h.r[2]*h.r[3]<3500)))){
    walkTo(wx,wy);return;
  }
  if(h&&isNoWalkProp(h)){
    S.pending=null;if(Math.abs(wx-S.p.x)>4)S.p.face=wx>S.p.x?1:-1;S.p.dir='side';act(h,S.verb,S.item);return;
  }
  if(h){S.pending={h,verb:S.verb,item:S.item};const hx=h.wx??h.r[0]+h.r[2]/2;if(is2D(SCN()))walkTo2D(hx,h.wy??h.r[1]+h.r[3],true);else walkTo(hx)}
  else if(S.verb==='Knock'&&!S.item){const bw={n:'Wall',r:[wx-10,wy-10,20,20],wx,wy,bareWall:true};S.pending={h:bw,verb:'Knock',item:null};if(is2D(SCN()))walkTo2D(wx,wy,true);else walkTo(wx)}
  else walkTo(wx,wy);
}
function pos(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]}
cv.tabIndex=0;cv.style.outline='none';try{cv.focus()}catch(e){}
cv.addEventListener('mousedown',e=>{cv.focus();const[x,y]=pos(e);click(x,y,e.button===2)});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('mousemove',e=>{[mx,my]=pos(e)});
addEventListener('keydown',e=>{
  if(S.input){const I=S.input;
    if(e.key==='Enter'){S.input=null;sfx('click');I.ok(I.val)}else if(e.key==='Escape')S.input=null;
    else if(e.key==='Backspace')I.val=I.val.slice(0,-1);
    else if(e.key.length===1&&I.val.length<I.max&&(I.digits?/[0-9]/:/[a-zA-Z0-9]/).test(e.key)){I.val+=I.digits?e.key:e.key.toUpperCase();sfx('beep')}
    e.preventDefault();return}
  if(typeof dbgKey==='function'&&dbgKey(e))return;
  if(typeof adbgKey==='function'&&adbgKey(e))return;
  if(e.key==='m'||e.key==='M'){NA.init();NA.toggleMute()}
  if(typeof cineKey==='function'&&cineKey(e))return;
  if(menuKey(e))return;
  if(e.key==='F2'){e.preventDefault();toggleLang();return}
  if(S.mode==='play'&&S.p.mode==='dead'){deathKey(e);return}
  if(S.mode==='play'&&!UI.menu&&!e.repeat&&typeof simInterrupt==='function'&&simInterrupt()){e.preventDefault();return}
  if(e.key===' '&&S.speech.length){const c=S.speech.shift();c.cb&&c.cb()}
  if(S.mode!=='play'||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
  // 1-9 (top row or numpad): dialogue choice, otherwise inventory slot.
  const d=/^(Digit|Numpad)([1-9])$/.exec(e.code),n=d?+d[2]:0;
  if(n){if(S.speech.length)return;e.preventDefault();
    if(S.dialog){const o=dialogOpts()[n-1];if(o){sfx('click');o.do()}}else if(n<=SLOTS.length)useSlot(n-1);return}
  if(S.dialog||e.key.length!==1)return;
  const k=e.key.toUpperCase(),v=VERBS.find(v=>vkey(v)===k);if(v){e.preventDefault();pickVerb(v)}
});

// ---------- loop ----------
function update(){
  const wx=typeof envWindStep==='function'?envWindStep():1.2;
  const gust=typeof ENV_STATE!=='undefined'&&ENV_STATE.gust||.4,slant=-(.19+gust*.08);
  T++;for(const d of drops){const vy=d.s*(.85+Math.abs(wx)*.12);d.y+=vy;d.x+=vy*slant;if(d.y>SH){d.y=-20;d.x=Math.random()*(W+160)}else if(d.x<-40)d.x+=W+80;else if(d.x>W+40)d.x-=W+80}
  const now=performance.now(),dt=now-(UI.last||now);UI.last=now;
  if(S.mode!=='play')return;
  if(!S.ckpt&&S.p.mode!=='dead')S.ckpt=snapshot();
  if(UI.menu){if(S.speech.length&&S.speech[0].t!==null)S.speech[0].t+=dt;return}
  if(S.sim&&S.p.mode!=='dead')simTick(Math.min(dt,100));
  camUpdate();
  const p=S.p,dx=p.tx-p.x;
  if(p.mode==='dead')p.dead.t++;else if(p.drop)dropUpdate();else if(is2D(SCN()))walkUpdate();else{
  const sp=3*(S.run?1.85:1)*(SCN().psc||1);p.moving=Math.abs(dx)>sp;if(p.moving){p.x+=Math.sign(dx)*sp;p.face=Math.sign(dx);const ph=Math.sin(p.walk);p.walk+=GAME.walkPhase(sp);if(Math.sign(ph)!==Math.sign(Math.sin(p.walk)))sfx('step')}
  else{p.x=p.tx;p.walk=0;if(S.pending){const{h,verb,item}=S.pending;S.pending=null;const c=h.r[0]+h.r[2]/2;if(Math.abs(c-p.x)>10)p.face=Math.sign(c-p.x);act(h,verb,item)}}}
  if(S.speech.length){const c=S.speech[0];if(c.t===null){c.t=now;sfx('blip');logLine(c.who,c.text)}if(now-c.t>speechMs(c.text)){S.speech.shift();c.cb&&c.cb()}}
  if(typeof cineTick==='function')cineTick(dt);
  if(S.fade>0)S.fade-=.05;
}
