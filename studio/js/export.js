// Code generation: turns the boards into an engine game (content.js + game.json + assets) and exports it.
'use strict';
const J=s=>JSON.stringify(s==null?'':s);
// GAME.keys: only the verb shortcuts the author changed (first letter, upper-case).
function pcKeys(m){const o={};for(const[l,ks]of Object.entries(m.keys||{}))for(const[v,k]of Object.entries(ks||{})){const c=String(k||'').trim().charAt(0).toUpperCase();if(c&&c!==VERB_KEYS[l]?.[v])(o[l]=o[l]||{})[v]=c}
  return Object.keys(o).length?'\n  keys:'+JSON.stringify(o)+',':''}

function compileProject(mode){
  // mode 'files' → ASSET('img/..') references + asset files; 'play' → inline data URLs for the playtest iframe.
  const files=[],used=new Map(),warn=[],paths=new Map(),reserved=new Set();
  function storeFile(a){
    if(paths.has(a.id))return paths.get(a.id);
    const dir=a.type==='video'?'vid':'img',ext=dataUrlExt(a.data);
    const stem=dir+'/'+(slug(a.name.replace(/\.[^.]+$/,''))||'asset')+'_'+(slug(a.id.slice(-4))||'file');
    let p=stem+'.'+ext,i=1;
    while(reserved.has(p))p=stem+'_'+(++i)+'.'+ext;
    reserved.add(p);paths.set(a.id,p);
    if(mode==='files')files.push({path:'assets/'+p,data:a.data});
    return p;
  }
  const asset=id=>{const a=Q.asset(id);if(!a)return null;
    if(!used.has(id))used.set(id,storeFile(a));
    return mode==='files'?"ASSET('"+used.get(id)+"')":J(a.data)};
  // Close-up media is not a sprite. Reuse its file if already exported.
  const media=id=>{const a=Q.asset(id);if(!a)return null;
    return mode==='files'?"ASSET('"+storeFile(a)+"')":J(a.data)};
  const scenes=Q.all('scene'),items=Q.all('item'),chars=Q.all('character'),quests=Q.all('quest');
  const SK=new Map(scenes.map(n=>[n.id,Q.key(n)])),IK=new Map(items.map(n=>[n.id,Q.key(n)])),QK=new Map(quests.map(n=>[n.id,Q.key(n)]));
  const CK=new Map(chars.map(n=>[n.id,Q.spk(n)]));
  const spkKeys=new Set([...CK.values(),'player']);
  const sk=id=>SK.get(id),ik=id=>IK.get(id),qk=id=>QK.get(id),ck=id=>CK.get(id)||'player';
  const convFn=id=>Q.sheet(id)?`CONV_${id}`:null;
  const num=v=>v===''||v==null||isNaN(+v)?null:+v,CL=P.meta.clock||newClock(),tm=v=>hm(v,CL.start);
  const CS=P.meta.case||newCase(),caseOn=!!CS.on&&(CS.suspects||[]).some(id=>CK.has(id)),caseSus=new Set(caseOn?CS.suspects:[]),caseVic=new Set(caseOn?(CS.victims.length?CS.victims:CS.suspects):[]);

  // ---- conditions / actions / responses ----
  const cond=list=>{const p=[];for(const c of list||[]){const v=c.v;
    if(c.t==='flag'&&v)p.push(`S.f[${J(v)}]`);else if(c.t==='noflag'&&v)p.push(`!S.f[${J(v)}]`);
    else if(c.t==='has'&&ik(v))p.push(`has(${J(ik(v))})`);else if(c.t==='hasnt'&&ik(v))p.push(`!has(${J(ik(v))})`);
    else if(c.t==='qnot'&&qk(v))p.push(`!S.f[${J('q_'+qk(v))}]`);else if(c.t==='qactive'&&qk(v))p.push(`S.f[${J('q_'+qk(v))}]===1`);
    else if(c.t==='qdone'&&qk(v))p.push(`S.f[${J('q_'+qk(v))}]===2`);
    else if((c.t==='after'||c.t==='before')&&tm(v)!=null)p.push(`(S.sim?S.sim.clock:0)${c.t==='after'?'>=':'<'}${tm(v)}`);
    else if(c.t==='npcin'&&CK.get(v)&&sk(c.s))p.push(`agPresent(${J(ck(v))},${J(sk(c.s))})`);else if(c.t==='isvictim'&&CK.get(v))p.push(`caseIs('v',${J(ck(v))})`);else if(c.t==='iskiller'&&CK.get(v))p.push(`caseIs('k',${J(ck(v))})`);
    else if(c.t==='caseroom'&&sk(v))p.push(`caseIs('r',${J(sk(v))})`);else if(c.t==='casemeans'&&v)p.push(`caseIs('w',${J(v)})`);else if(c.t==='casemotive'&&v)p.push(`caseIs('m',${J(v)})`);
    else if(c.t==='pgender')p.push(`detIs('g',${J(v||'m')})`);else if(c.t==='ptrait'&&v)p.push(`detIs('t',${J(v)})`);else if(c.t==='pdet'&&Q.node(v))p.push(`detIs('d',${J(Q.key(Q.node(v)))})`);
    else if(c.t==='attitude'&&CK.get(v))p.push(`detIs('a',${J(ck(v))},${J(c.a||'neutral')})`);else if(c.t==='rapport'&&CK.get(v))p.push(`detIs('r',${J(ck(v))},${+c.n||0})`);
    else if(c.t==='trust'&&CK.get(v)&&CK.get(c.w))p.push(`relIs('t',${J(ck(v))},${J(ck(c.w))},${+c.n||0})`);else if(c.t==='secretout'&&CK.get(v))p.push(`relIs('s',${J(ck(v))})`);else if(c.t==='murders')p.push(`caseKills().length>=${Math.max(1,+c.n||1)}`);else if(c.t==='chased')p.push('chaseOn()');else if(c.t==='wrongacc')p.push(`dedIs('w',${Math.max(1,+c.n||1)})`);else if(c.t==='bodyfound')p.push("dedIs('b')");
    else if(c.t==='locked'&&sk(v))p.push(`actIs('locked',${J(sk(v))})`);else if(c.t==='dark')p.push("actIs('dark')");else if(c.t==='inboat')p.push("actIs('boat')");else if(c.t==='smashed')p.push("actIs('smashed')");else if(c.t==='pushed'&&v)p.push(`actIs('pushed',${J(v)})`);
    else if(c.t==='js'&&v&&v.trim())p.push(`(${v})`)}
    return p.length?p.join('&&'):''};
  const act=a=>{const v=a.v;switch(a.t){
    case'set':return v?`S.f[${J(v)}]=1;`:'';case'clear':return v?`delete S.f[${J(v)}];`:'';
    case'give':return ik(v)?`add(${J(ik(v))});`:'';case'remove':return ik(v)?`drop(${J(ik(v))});if(S.item===${J(ik(v))})S.item=null;`:'';
    case'qstart':return qk(v)?`pcQ(${J(qk(v))},1);`:'';case'qdone':return qk(v)?`pcQ(${J(qk(v))},2);`:'';
    case'goto':return sk(v)?`go(${J(sk(v))},${+a.x||480}${num(a.y)!=null?','+num(a.y):''});`:'';case'conv':return convFn(v)?convFn(v)+'();':'';
    case'drop':return sk(v)?`dropIn(${J(sk(v))},${+a.x||480}${num(a.y)!=null?','+num(a.y):''});`:'';case'die':return`die(${J(v||'blunt')}${a.text?','+J(a.text):''});`;
    case'time':return +v>0?`simTime(${+v});`:'';case'hide':return'hide();';case'peek':return sk(v)?`peek(${J(sk(v))});`:'';
    case'rapport':return CK.get(v)?`detBump(${J(ck(v))},${a.n==null||a.n===''?1:+a.n});`:'';
    case'relbump':return CK.get(v)&&CK.get(a.w)?`relBump(${J(ck(v))},${J(ck(a.w))},${a.n==null||a.n===''?1:+a.n});`:'';case'secret':return CK.get(v)?`relExpose(${J(ck(v))});`:'';case'strike':return CK.get(v)?`caseStrike(${J(ck(v))});`:'';
    case'chase':return CK.get(v)?`chaseStart(${J(ck(v))});`:'';case'chasestop':return'chaseStop();';case'accuse':return'dedOpen();';case'pullladder':return'chaseCut();';case'settrap':return'chaseTrap();';
    case'barricade':return sk(v)?`chaseBar(${J(sk(v))}${a.n===''||a.n==null?'':','+(+a.n||0)});`:'';
    case'lock':return sk(v)?`actLock(${J(sk(v))},${a.n==null||a.n===''?1:+a.n});`:'';case'light':return`actLight(${a.n==='toggle'?'null':a.n==null||a.n===''?1:+a.n}${sk(v)?','+J(sk(v)):''});`;
    case'smash':return sk(v)?`actSmash(${J(sk(v))},${+a.x||480}${num(a.y)!=null?','+num(a.y):''});`:'';case'push':return v?`actPush(${J(v)},${a.n==null||a.n===''?1:+a.n});`:'';case'boat':return`actBoat(${a.n==null||a.n===''?1:+a.n});`;
    case'alibi':return CK.get(v)?`caseTalk(${J(ck(v))});`:'';case'sfx':return v?`sfx(${J(v)});`:'';case'end':return`S.mode='end';`;case'js':return v?v+';':''}return''};
  const LATE=new Set(['goto','drop','conv','die','end','hide','peek']);
  const acts=(list,late)=>(list||[]).filter(a=>LATE.has(a.t)===!!late).map(act).join('');
  const lines=(text,who)=>{let w=who;const r=[];for(let l of(text||'').split('\n')){l=l.trim();if(!l)continue;
    const m=/^([A-Za-z0-9_]+):\s*(.*)$/.exec(l);if(m&&(spkKeys.has(m[1])||m[1]==='me')){w=m[1]==='me'?'player':m[1];l=m[2];if(!l)continue}r.push([w,l])}return r};
  const speak=(text,who,then)=>{const L=lines(text,who);return L.length?`says(${JSON.stringify(L)}${then?`,()=>{${then}}`:''});`:then};
  const resp=(list,dflt)=>{const vs=(list||[]).filter(v=>v.text&&v.text.trim()||(v.acts||[]).length);if(!vs.length)return null;
    if(vs.length===1){const v=vs[0];if(!cond(v.cond)&&!(v.acts||[]).length&&!v.who&&!v.text.trim().includes('\n'))return J(v.text.trim())}
    let s='',closed=false;
    vs.forEach((v,i)=>{const c=cond(v.cond),body=acts(v.acts)+speak(v.text,ck(v.who),acts(v.acts,true));
      if(closed)return;if(!c){s+=(i?'else{':'{')+body+'}';closed=true}else s+=(i?'else ':'')+`if(${c}){${body}}`});
    if(!closed&&dflt)s+=`else me(${J(dflt)});`;
    return`()=>{${s}}`};

  // ---- scenes / hotspots ----
  if(P.neonRain)return compileNeonRain({asset,resp,files,warn,mode});
  const actLocks=[],actors={},scOut=[],agentChars=new Set(chars.filter(c=>c.data.agenda&&c.data.agenda.on&&sk(c.data.agenda.scene)).map(c=>c.id));
  for(const sc of scenes){const d=sc.data,key=sk(sc.id),keys=hsKeys(sc),hs=[],two=is2DScene(d);actors[key]=[];
    // Where agents leave/arrive: the walk point of the first door leading to each neighbouring scene.
    const doors={};
    for(const x of d.hotspots||[])if(x.type==='door'&&sk(x.exit&&x.exit.scene)){const t=sk(x.exit.scene);
      if(!doors[t])doors[t]=[Math.round(num(x.wx)??x.r[0]+x.r[2]/2),Math.round(two?num(x.wy)??x.r[1]+x.r[3]:+d.fy||440)]}
    for(const x of d.hotspots||[]){if(x.type==='npc'&&agentChars.has(x.npc&&x.npc.char))continue;const o={},auto=`${key}_${keys[x.id]}`,show=[cond(x.show)].filter(Boolean),itemFns={};
      o.n=J(x.name||'thing');o.r=JSON.stringify(x.r.map(Math.round));if(x.p&&x.p.length>=6)o.p=JSON.stringify(x.p.map(Math.round));if(num(x.wx)!=null)o.wx=num(x.wx);if(two&&num(x.wy)!=null)o.wy=num(x.wy);if(x.toggle)o.toggle='true';if(x.noWalk)o.noWalk='true';
      const R={look:resp(x.look,'Nothing special.'),take:resp(x.take,"I can't take that."),use:resp(x.use,"I can't use that."),talk:resp(x.talk,"It's not much of a talker.")};
      for(const it of x.items||[]){const r=resp(it.resp,"That doesn't work.");if(ik(it.item)&&r)itemFns[ik(it.item)]=r.startsWith('"')?`()=>me(${r})`:r}
      if(x.type==='door'){const e=x.exit||{},t=sk(e.scene);
        if(!t){warn.push(`Door "${x.name}" in ${Q.name(sc)} leads nowhere`);if(!R.use)R.use=`()=>me(${J(e.blocked||"This door doesn't open.")})`;}
        else{if(e.lock)actLocks.push([sk(sc.id),t]);const c=cond(e.cond),unl=J('unl_'+auto),kk=ik(e.key);
          o.exit=`()=>{${c?`if(!(${c})){me(${J(e.blocked||"I can't go that way yet.")});return}`:''}${kk?`if(!S.f[${unl}]){me(${J(e.blocked||"It's locked.")});return}`:''}go(${J(t)},${+e.x||480}${num(e.y)!=null?','+num(e.y):''})}`;
          if(kk&&!itemFns[kk])itemFns[kk]=`()=>{if(S.f[${unl}]){me("It's already open.");return}S.f[${unl}]=1;sfx('click');me(${J(e.keyText||'Unlocked.')})}`}}
      if(x.type==='pickup'){const p=x.pick||{},it=ik(p.item),got=J('got_'+auto);
        if(!it)warn.push(`Pickup "${x.name}" in ${Q.name(sc)} gives no item`);
        else{if(!p.keep)show.push(`!S.f[${got}]`);
          R.take=`()=>{if(S.f[${got}]){me("I already took it.");return}S.f[${got}]=1;add(${J(it)});me(${J(p.text||'Got it.')})}`}}
      const bx=x.box||{},hasBox=x.type==='container'||!!(bx.on||(bx.items&&bx.items.length)),hasHide=!!bx.hideSpot;
      if(hasBox||hasHide){const its=(bx.items||[]).map(i=>ik(i&&i.item||i)).filter(Boolean),c=cond(bx.cond),kk=ik(bx.key),cid=`${key}:${keys[x.id]}`;
        const bp=[`id:${J(cid)}`,`auto:${J(auto)}`,`on:${hasBox}`,`mode:${J(bx.mode||'inside')}`,`items:${JSON.stringify(its)}`,
          ...(kk?[`key:${J(kk)}`,`consume:${!!bx.consume}`]:[]),...(c?[`cond:()=>${c}`]:[]),
          ...(bx.lockedText?[`lockedText:${J(bx.lockedText)}`]:[]),...(bx.openText?[`openText:${J(bx.openText)}`]:[]),
          ...(bx.emptyText?[`emptyText:${J(bx.emptyText)}`]:[]),...(bx.tellText?[`tellText:${J(bx.tellText)}`]:[]),
          `allowPut:${bx.allowPut!==false}`,...(hasHide?['hideSpot:true']:[])];
        o.box=`{${bp.join(',')}}`}
      if(x.type==='npc'){const n=x.npc||{},c=Q.node(n.char);
        if(c&&(caseSus.has(c.id)||caseVic.has(c.id)))show.push(`caseAlive(${J(ck(c.id))})`);
        if(c){const a={c:ck(c.id),x:n.x===''||n.x==null?Math.round(x.r[0]+x.r[2]/2):+n.x,y:num(n.y)??(two?Math.round(x.r[1]+x.r[3]):+d.fy),h:+n.h||+c.data.height||150,face:+n.face||1};
          actors[key].push(`{c:${J(a.c)},x:${a.x},y:${a.y},h:${a.h},face:${a.face}${show.length?`,show:()=>${show.join('&&')}`:''}}`)}
        else warn.push(`NPC "${x.name}" in ${Q.name(sc)} has no character`);
        if(convFn(n.conv))R.talk=`()=>${convFn(n.conv)}()`;
        if(!R.talk&&c&&caseSus.has(c.id))R.talk=`()=>{if(!caseTalk(${J(ck(c.id))}))me("It's not much of a talker.")}`}
      if(show.length)o.show=`()=>${show.join('&&')}`;
      for(const v of['look','take','use','talk'])if(R[v])o[v]=R[v];
      const ik2=Object.entries(itemFns);if(ik2.length)o.items=`{${ik2.map(([k,f])=>`${J(k)}:${f}`).join(',')}}`;
      delete o._open;hs.push('{'+Object.entries(o).map(([k,v])=>`${k}:${v}`).join(',')+'}')}
    const s={fy:+d.fy||440,minX:+d.minX||0,maxX:+d.maxX||960,psc:+d.psc||1,dark:d.dark===''?1:+d.dark||1};
    if(Object.keys(doors).length)s.doors=doors;if(d.tint)s.tint=d.tint;if(+d.refl)s.refl=+d.refl;if(d.off)s.off=true;
    const L=(d.lights||[]).filter(l=>l.c).map(l=>[+l.x||0,l.c]);if(L.length)s.lights=L;
    const wd=worldSize(d);if(wd[0]!==960||wd[1]!==480)s.world=wd;
    if(d.cam&&d.cam.type)s.cam={type:d.cam.type,z:+d.cam.z||1,follow:d.cam.follow!==false,intro:d.cam.intro||'none',dur:+d.cam.dur||3,caption:d.cam.caption?d.name||'':''};
    if(two&&d.persp&&Array.isArray(d.depth)&&d.depth.length===4)s.depth=d.depth.map(Number);
    const mk=(d.walk||[]).filter(a=>a.t==='mask'&&a.p.length>=6);if(two&&mk.length)s.masks=mk.map(a=>{const m={p:a.p.map(Math.round),layer:clamp(Math.round(+a.layer||1),1,8)};if(a.name)m.n=a.name;if(num(a.base)!=null)m.base=num(a.base);return m});
    if(two&&(d.links||[]).length)s.links=d.links.map(l=>({t:l.t||'ladder',a:l.a.map(Math.round),b:l.b.map(Math.round)}));
    let props=Object.entries(s).map(([k,v])=>`${k}:${JSON.stringify(v)}`).join(',');
    if(two){const areas=d.walk.filter(a=>a.t!=='mask').map(a=>{const o={t:J(a.t||'floor'),p:JSON.stringify(a.p.map(Math.round))},c=cond(a.cond);
        if(num(a.sc))o.sc=num(a.sc);if(c)o.show=`()=>${c}`;
        if(a.t!=='hole'&&a.kill){o.kill=J(a.kill);if(+a.ks>0)o.ks=+a.ks}if(a.kt&&(a.kill||a.t==='hole'&&a.fatal))o.kt=J(a.kt);
        if(a.t==='hole'){if(a.trap)o.trap='true';if(a.fatal)o.fatal=J(a.fatal);if(a.drop===false)o.drop='false';if(sk(a.to))o.to=J(sk(a.to));if(num(a.x)!=null)o.x=num(a.x);if(num(a.y)!=null)o.y=num(a.y);
          const r=resp(a.on);if(r)o.on=r;if(a.to&&!sk(a.to))warn.push(`A hole in ${Q.name(sc)} leads to a missing scene`)}
        return'{'+Object.entries(o).map(([k,v])=>`${k}:${v}`).join(',')+'}'});
      props+=`,\n  walk:[\n    ${areas.join(',\n    ')}]`}
    const bgx=Q.asset(d.bg)?`bg(${J(key)})`:`pcPlace(${J(d.color||'#26324a')},${s.fy},${wd[0]},${wd[1]},${J(key)})`;
    scOut.push({pre:hs.pre||'',src:`${J(key)}:{${props},\n  draw(){${bgx};pcActors(${J(key)},0)},\n  fg(){pcActors(${J(key)},1)},${d.rain?'\n  over(){rain(.6,true)},':''}\n  hs:[\n    ${hs.join(',\n    ')}]}`,bg:Q.asset(d.bg)?[key,asset(d.bg)]:null})}

  // ---- characters & animation ----
  const charOut=[],playerKey='player';
  // Every player character is CHARS['@key']; CHARS.player is the one being played (GAME.onDet swaps it).
  for(const c of chars){const d=c.data,k=d.isPlayer?'@'+Q.key(c):ck(c.id),sh=Q.animOf(c.id),anim={st:{},tr:[],entry:''};
    if(sh){const byId={};for(const n of sh.nodes.filter(n=>n.kind==='state')){let nm=n.data.name||'state',i=1;while(anim.st[nm])nm=(n.data.name||'state')+(++i);byId[n.id]=nm;
        const a=Q.asset(n.data.sheet);anim.st[nm]={a:a?a.id:'',cw:+n.data.cw||0,ch:+n.data.ch||0,cols:+n.data.cols||1,n:+n.data.n||1,fps:+n.data.fps||10,mode:n.data.mode||'loop',
          ax:n.data.ax===''?null:+n.data.ax,ay:n.data.ay===''?null:+n.data.ay};if(a)asset(a.id);
        if(n.data.flip)anim.st[nm].flip=1;
        const u={};if(n.data.am)u.m=n.data.am;if(n.data.ad)u.d=n.data.ad;if(n.data.av)u.v=n.data.av==='yes';if(n.data.ac)u.c=n.data.ac;if(Object.keys(u).length)anim.st[nm].u=u}
      for(const e of sh.edges){const f=sh.nodes.find(n=>n.id===e.from);if(!f||!byId[e.to])continue;
        if(f.kind==='entry'){anim.entry=byId[e.to];continue}
        const ed=e.data||{};anim.tr.push({f:f.kind==='anystate'?'*':byId[f.id],t:byId[e.to],on:ed.on||'always',flag:ed.flag||'',s:+ed.s||0,p:+ed.p||0})}
      if(!anim.entry)anim.entry=Object.keys(anim.st)[0]||''}
    charOut.push(`${J(k)}:{n:${J(d.name)},c:${J(d.color||'#fff')},h:${+d.height||150},anim:${JSON.stringify(anim)}}`)}
  if(!chars.some(c=>c.data.isPlayer))charOut.push(`"player":{n:"You",c:"#ffffff",h:150,anim:{st:{},tr:[],entry:""}}`);
  // ---- cinematics (engine/cine.js): close-up portraits, talk sprite sheets, 1-texture-per-mood sets, and video loops ----
  const cuOut=[];for(const c of chars){const d=c.data,i=Q.asset(d.portrait)?media(d.portrait):null,v=Q.asset(d.clip)?media(d.clip):null,
      cuA=Q.asset(d.cuTalk),s=cuA?media(d.cuTalk):null,cols=cuA&&cuA.w?Math.max(1,Math.round(cuA.w/240)):16,
      setsEntries=Object.entries(d.cuSets||{}).map(([em,aid])=>Q.asset(aid)?`${J(em)}:${media(aid)}`:null).filter(Boolean),
      setsStr=setsEntries.length?`sets:{${setsEntries.join(',')}}`:'',
      fc=d.cuFace?`,face:${JSON.stringify(d.cuFace)}`:'';
    if(i||v||s||setsStr)cuOut.push(`${J(d.isPlayer?'@'+Q.key(c):ck(c.id))}:{${[i?'i:'+i:'',s?`s:${s},cw:240,ch:320,cols:${cols},n:${cols}`:(setsStr?'cw:240,ch:320,cols:24,n:24':''),setsStr,v?'v:'+v:''].filter(Boolean).join(',')}${fc}}`)}
  const cineUsed=Q.convs().some(sh=>sh.nodes.some(n=>n.kind==='cutscene')),cineOn=!!(P.meta.cine||{}).dlg;
  const cineOut=cineUsed||cineOn&&cuOut.length?`{${cineOn?'dlg:true,':''}cu:{${cuOut.join(',')}}}`:'';
  // ---- evening clock & NPC agendas (engine/sim.js) ----
  const agOut=[];
  for(const c of chars){if(!agentChars.has(c.id))continue;const ag=c.data.agenda,k=ck(c.id),o={n:J(c.data.name),scene:J(sk(ag.scene)),x:+ag.x||480,face:+ag.face||-1,h:+c.data.height||150};
    if(num(ag.y)!=null)o.y=num(ag.y);if(ag.look&&ag.look.trim())o.look=J(ag.look.trim());if(convFn(ag.conv))o.talk=`()=>${convFn(ag.conv)}()`;
    const plan=ag.steps.map(s=>{const p={t:J(s.t==='act'?'do':s.t)},at=tm(s.at),cc=cond(s.cond);if(at!=null)p.at=at;if(cc)p.if=`()=>${cc}`;
      if(s.t==='goto'){if(!sk(s.scene)){warn.push(`An agenda step of ${c.data.name} goes to no scene`);return null}
        p.scene=J(sk(s.scene));if(num(s.x)!=null)p.x=num(s.x);if(num(s.y)!=null)p.y=num(s.y);if(s.avoid&&agentChars.has(s.avoid))p.avoid=JSON.stringify([ck(s.avoid)])}
      else if(s.t==='wait')p.m=+s.m||0;
      else if(s.t==='say'){if(!(s.text||'').trim())return null;p.text=J(s.text.trim());if(s.private){p.private='true';p.m=+s.m||20}}
      else{const f=acts(s.acts)+acts(s.acts,true);if(f)p.fn=`()=>{${f}}`;if(s.note&&s.note.trim())p.note=J(s.note.trim())}
      return'{'+Object.entries(p).map(([a,b])=>`${a}:${b}`).join(',')+'}'}).filter(Boolean);
    agOut.push(`${J(k)}:{${Object.entries(o).map(([a,b])=>`${a}:${b}`).join(',')},plan:[\n    ${plan.join(',\n    ')}]}`)}
  let clockOut='';if(CL.on){const st=hm(CL.start)??1080,en=hm(CL.end,CL.start);
    clockOut=JSON.stringify({start:st,...(en!=null&&en>st?{end:en}:{}),rate:CL.rate===''||CL.rate==null?.5:+CL.rate,travel:CL.travel===''||CL.travel==null?2:+CL.travel,
      acts:(CL.acts||[]).map(a=>({at:hm(a.at,CL.start),n:a.n||''})).filter(a=>a.at!=null).sort((a,b)=>a.at-b.at)})}
  // ---- murder case (engine/case.js) ----
  let caseOut='';if(caseOn){const xy=o=>({s:sk(o.scene),x:Math.round(+o.x||480),...(num(o.y)!=null?{y:num(o.y)}:{})});
    const rooms=CS.rooms.filter(r=>sk(r.scene)).map(r=>({id:r.id,...xy(r)}));
    const mo=CS.motives.filter(m=>CK.get(m.who)).map(m=>({id:m.id,who:ck(m.who),vs:CK.get(m.vs)?ck(m.vs):'',n:m.n||'',...(sk(m.scene)?xy(m):{s:''}),...(m.prop?{prop:m.prop}:{}),hn:m.name||'',look:m.look||''}));
    const me=CS.means.map(w=>({id:w.id,n:w.n||'',c:w.cause||'blunt',item:ik(w.item)||'',...(sk(w.scene)?xy(w):{s:''}),...(w.prop?{prop:w.prop}:{}),hn:w.name||w.n||'',look:w.look||''}));
    const st=CS.stories.map(s=>({n:s.n||'',v:CK.get(s.victim)?ck(s.victim):'',k:CK.get(s.killer)?ck(s.killer):'',m:s.motive||'',w:s.means||'',r:s.room||'',...(s.sub?{sub:s.sub}:{}),...(s.tag?{tag:s.tag}:{}),...(s.env?{env:s.env}:{})}));
    const places=(CS.places.length?CS.places.map(sk):scenes.map(n=>sk(n.id))).filter(Boolean);
    const MO=CS.more||{},more=MO.on?{on:true,after:MO.after===''||MO.after==null?30:+MO.after,every:MO.every===''||MO.every==null?60:Math.max(1,+MO.every),
      max:MO.max===''||MO.max==null?1:+MO.max,tg:(MO.targets||[]).filter(id=>caseSus.has(id)&&CK.get(id)).map(ck)}:null;
    caseOut=JSON.stringify({pick:CS.pick||'random',seed:String(CS.seed||''),sus:[...caseSus].filter(id=>CK.get(id)).map(ck),vic:[...caseVic].filter(id=>CK.get(id)).map(ck),
      places,sn:Object.fromEntries(scenes.map(n=>[sk(n.id),n.data.name||sk(n.id)])),rooms,mo,me,st,...(more?{more}:{})});
    if(!rooms.length)warn.push('The case has no murder rooms');if(!me.length)warn.push('The case has no means (weapons)')}
  // ---- chase and flee (engine/chase.js) ----
  // ---- interaction actions (engine/act.js) ----
  const AC=P.meta.act||{},actOut=AC.on?JSON.stringify({lock:actLocks,lamp:AC.lamp===''||AC.lamp==null||isNaN(+AC.lamp)?120:+AC.lamp}):'';
  const DD=P.meta.ded||{},dedOut=DD.on&&caseOn?JSON.stringify({tries:DD.tries===''||DD.tries==null||isNaN(+DD.tries)?2:Math.max(1,+DD.tries),body:DD.body===false?0:1,...(DD.proof?{proof:1}:{}),...(DD.win?{win:DD.win}:{}),...(DD.wrong?{wrong:DD.wrong}:{}),...(DD.escape?{escape:DD.escape}:{})}):'';
  const CH=CS.chase||{},chaseOut=CH.on&&CH.hunter&&agentChars.has(CH.hunter)?JSON.stringify({k:ck(CH.hunter),cause:CH.cause||'stab',...(CH.text?{text:CH.text}:{}),
    spd:CH.spd===''||CH.spd==null?1.2:+CH.spd,reach:CH.reach===''||CH.reach==null?34:+CH.reach,hide:CH.hide===''||CH.hide==null?8:+CH.hide,bash:CH.bash===''||CH.bash==null?12:+CH.bash}):'';
  // ---- detective profile (engine/det.js) ----
  const detD=detData(n=>Q.key(n),n=>ck(n.id)),detOut=detD?JSON.stringify(detD):'',pl0=Q.player();
  // Art deco UI skin: ornament PNGs imported as 'ui' assets named deco_<piece>.png (see loadEstateArt).
  const decoA=P.meta.uiTheme==='deco'?Object.values(P.assets).filter(a=>a.type==='ui'&&/^deco_/.test(a.name)):[],
    decoOut=decoA.length?'{'+decoA.map(a=>`${J(a.name.replace(/^deco_|\.[^.]+$/g,''))}:${asset(a.id)}`).join(',')+'}':'';
  const relD=caseOn?relData(n=>ck(n.id)):null,relOut=relD&&(relD.e.length||relD.sec.length)?JSON.stringify(relD):'';
  // ---- items, recipes, quests ----
  const itemOut=items.map(n=>`${J(ik(n.id))}:{n:${J(n.data.name)},look:${J(n.data.look||'Hmm.')}}`);
  const icons=items.filter(n=>Q.asset(n.data.icon)).map(n=>{asset(n.data.icon);return`${J(ik(n.id))}:${J(n.data.icon)}`});
  const sprites=[...used.keys()].filter(id=>Q.asset(id).type!=='bg');
  const recipes=[];
  for(const sh of Q.sheets('items'))for(const r of sh.nodes.filter(n=>n.kind==='recipe')){
    const ins=sh.edges.filter(e=>e.to===r.id).map(e=>ik(e.from)).filter(Boolean),outs=sh.edges.filter(e=>e.from===r.id).map(e=>ik(e.to)).filter(Boolean);
    if(ins.length!==2){warn.push('A combine node needs exactly two input items');continue}
    recipes.push(`${J([...ins].sort().join('+'))}:{c:${!!r.data.consume},o:${JSON.stringify(outs)},t:${J(r.data.text||'')}}`)}
  const questOut=quests.map(q=>{const sh=Q.sheetOf(q.id),next=sh.edges.filter(e=>e.from===q.id).map(e=>qk(e.to)).filter(Boolean);
    return`${J(qk(q.id))}:{n:${J(q.data.name)},rw:${JSON.stringify((q.data.rewards||[]).map(r=>ik(r.item)).filter(Boolean))},next:${JSON.stringify(next)}}`});

  // ---- dialogue ----
  const convOut=[];
  for(const sh of Q.convs()){const N=id=>sh.nodes.find(n=>n.id===id),next=(id,p)=>{const e=sh.edges.find(e=>e.from===id&&(p==null||e.fp===p));return e&&N(e.to)?`D_${e.to}`:null};
    const call=f=>f?f+'();':'';const start=sh.nodes.find(n=>n.kind==='start');
    convOut.push(`function CONV_${sh.id}(){${start?call(next(start.id)):''}} // ${sh.name.replace(/[\r\n]/g,' ')}`);
    for(const n of sh.nodes){const d=n.data;let b='';
      switch(n.kind){
        case'line':{const L=lines(d.text,ck(d.who)),nx=next(n.id);b=L.length?`says(${JSON.stringify(L)}${nx?','+nx:''});`:call(nx);break}
        case'choice':{const opts=(d.opts||[]).map((o,i)=>{const pid=o.id||'o'+i,nx=next(n.id,pid),c=[cond(o.cond),o.once?`!S.f[${J('dlg_'+pid)}]`:''].filter(Boolean).join('&&');
            return`{t:${J(o.text)}${c?`,show:()=>${c}`:''},do(){${o.once?`S.f[${J('dlg_'+pid)}]=1;`:''}${nx?'':'S.dialog=null;'}${o.text?`me(${J(o.text)});`:''}${nx?`pcDlg(${nx});`:''}}}`});
          b=`S.dialog={who:${J(d.who?ck(d.who):'')},opts:()=>[${opts.join(',')}]};`;break}
        case'branch':{const c=cond(d.cond)||'true',y=next(n.id,'yes'),no=next(n.id,'no');b=`if(${c}){${call(y)}}else{${call(no)}}`;break}
        case'action':b=acts(d.acts)+acts(d.acts,true)+call(next(n.id));break;
        case'cutscene':{const st=[];for(const s of d.steps||[]){
            if(s.t==='say')for(const[w,t]of lines(s.text,ck(s.who)))st.push(`{t:"say",w:${J(w)},x:${J(t)}${s.big?',cu:1':''}}`);
            else if(s.t==='wait')st.push(`{t:"wait",s:${num(s.n)??1}}`);
            else if(s.t==='walk')st.push(`{t:"walk",x:${num(s.x)??'null'}${num(s.y)!=null?',y:'+num(s.y):''}}`);
            else if(s.t==='agwalk')st.push(`{t:"agwalk",w:${J(ck(s.who)||s.who||'pendelton')},x:${num(s.x)??'null'}${num(s.y)!=null?',y:'+num(s.y):''}${num(s.face)!=null?',face:'+num(s.face):''}}`);
            else if(s.t==='go'&&sk(s.scene))st.push(`{t:"go",s:${J(sk(s.scene))},x:${num(s.x)??480}${num(s.y)!=null?',y:'+num(s.y):''}}`);
            else if(s.t==='act')st.push(`{t:"do",f:()=>{${acts(s.acts)+acts(s.acts,true)}}}`)}
          b=`cinePlay({bars:${d.bars!==false},skip:${d.skip!==false}},[${st.join(',')}]${next(n.id)?','+next(n.id):''});`;break}
        case'jump':b=call(convFn(d.conv));break;
        case'end':b='S.dialog=null;';break;
        default:continue}
      convOut.push(`function D_${n.id}(){${b}}`)}}
  const op=convFn(P.meta.opening),start=sk(P.meta.startScene)||(scenes[0]&&sk(scenes[0].id));
  let startChain=op?op+'();':'';if(caseOut)startChain=`caseBegin(()=>{${startChain}})`;if(detOut)startChain=`detBegin(()=>{${startChain}})`;
  if(!start)warn.push('The game has no scenes');

  // ---- strings ----
  const sv=Object.fromEntries(Object.entries(P.strings||{}).filter(([k,v])=>v&&v.trim()));
  for(const n of[...items,...scenes])if(n.data.nameSv)sv[n.data.name]=n.data.nameSv;
  const scname=Object.fromEntries(scenes.map(n=>[sk(n.id),(n.data.nameSv||sv[n.data.name]||n.data.name||sk(n.id)).toUpperCase()]));

  const m=P.meta,bgAlt='';
  const code=`// Generated by Stagecraft Studio (studio/index.html) from ${Export.folder()}.pcproj.json — edit the project, not this file.
var ASSET=typeof window!=='undefined'&&window.ASSET||((p)=>'../games/${Export.folder()}/assets/'+p);
const BGSRC={${scOut.filter(s=>s.bg).map(s=>`${J(s.bg[0])}:${s.bg[1]}`).join(',')}};${bgAlt}
const BGPATCH={};
const PCIMG={${sprites.map(id=>`${J(id)}:SPR(${asset(id)},{})`).join(',\n  ')}};
const ICONS={${icons.join(',')}};
const CHARS={
  ${charOut.join(',\n  ')}};
${pl0?`CHARS.player=CHARS[${J('@'+Q.key(pl0))}];\n`:''}const PLAYER=${J(playerKey)};
const ITEMS={
  ${itemOut.join(',\n  ')}};
const RECIPES={${recipes.join(',')}};
const QUESTS={${questOut.join(',')}};
const SV=${JSON.stringify(sv)};
const NM=SV;
const SCNAME=${JSON.stringify(scname)};

// ---- runtime helpers ----
const PCA={};
// Auto-play: on a change of mode/direction/moving, jump to the state whose "plays when" settings match best.
function pcAuto(A,a,st){const S0=A.st[a.s],mMode=st.mode==='stairs'?'walk':st.mode;
  if(S0&&S0.mode==='once'&&!S0.u&&mMode==='walk'&&!st.moving&&(T-a.t)*S0.fps/60<S0.n)return;
  const sig=mMode+'|'+st.dir+'|'+st.moving+'|'+st.cause;
  const mismatch=(st.moving&&(!S0||!S0.u||!S0.u.v))||(!st.moving&&S0&&S0.u&&S0.u.v);
  if(a.sig===sig&&!mismatch)return;a.sig=sig;
  const hasAny=Object.values(A.st).some(s=>s&&s.a);
  const score=n=>{const S=A.st[n],u=S&&S.u;if(!u||hasAny&&!S.a)return -1;let k=0;
    for(const[f,v]of[['m',mMode],['d',st.dir],['v',st.moving],['c',st.cause]])if(u[f]!==undefined){if(u[f]!==v)return -1;k++}return k+(u.c?2:0)};
  let best=null,bs=-1;for(const n in A.st){const k=score(n);if(k>bs){bs=k;best=n}}
  if(best&&bs>=0&&(mismatch||score(a.s)<bs)){const o=A.st[a.s],n=A.st[best];
    // Both are moving cycles with the same frame count: carry the phase over so the stride doesn't restart.
    a.t=o&&n&&o.u&&n.u&&o.u.v&&n.u.v&&o.n===n.n&&o.mode==='loop'?T-(T-a.t)*o.fps/n.fps:T;a.s=best}}
const PCTRIG={up:st=>st.dir==='up',down:st=>st.dir==='down',side:st=>st.dir==='side',ground:st=>st.mode==='walk'||st.mode==='stairs',stairs:st=>st.mode==='stairs',
  climb:st=>st.mode==='climb',fall:st=>st.mode==='fall',land:st=>st.mode==='land',swim:st=>st.mode==='swim',dive:st=>st.mode==='dive',dead:st=>st.mode==='dead',hide:st=>st.mode==='hide',stalk:st=>st.mode==='stalk'};
const PC_SIT_STATES={sit_side:1,sit_front:1,sit_back:1,sit_read:1,sit_drink:1,sit_eat:1};
function pcPlay(k,s){const C=CHARS[k],A=C&&C.anim;if(!A||!A.st||!A.st[s])return false;
  const a=PCA[k]||(PCA[k]={s:A.entry||'idle',t:T});a.s=s;a.t=T;a.sig='play|'+s;if(PC_SIT_STATES[s])a.wasSeated=true;return true}
function pcAnim(k,st){const C=CHARS[k];if(!C)return null;const A=C.anim,sts=A.st;if(!A.entry)return null;
  const a=PCA[k]||(PCA[k]={s:A.entry,t:T}),moving=st.moving,talking=st.talking,dir=st.dir||'side';
  const out=k===PLAYER&&typeof S!=='undefined'&&S&&S.scene&&typeof SCENES!=='undefined'&&SCENES[S.scene]&&!!SCENES[S.scene].over;
  if(k===PLAYER){if(a.out&&!out&&sts.remove_coat){a.s='remove_coat';a.t=T;a.sig='play|remove_coat'}a.out=out}
  const hasAct=!moving&&st.actAnim&&sts[st.actAnim]&&PCIMG[sts[st.actAnim].a]&&!(typeof S!=='undefined'&&S&&(S.talkTo===k||S.dialog&&S.dialog.who===k));
  if(hasAct){
    if(a.actKey!==st.actAnim){a.actKey=st.actAnim;a.actT=T}
    a.wasSeated=!!PC_SIT_STATES[st.actAnim];
    a.sig='act|'+st.actAnim;
    return{...sts[st.actAnim],t:Math.max(0,T-(a.actT||a.t)),name:st.actAnim};
  }
  a.actKey=null;
  if(!moving&&PC_SIT_STATES[a.s]&&!talking){
    a.wasSeated=true;
    return{...sts[a.s],t:T-a.t,name:a.s};
  }
  if(a.wasSeated){
    a.wasSeated=false;
    if(PC_SIT_STATES[a.s]){a.s='idle';a.t=T;a.sig=null}
    if(!moving&&sts.sit_to_stand&&PCIMG[sts.sit_to_stand.a])a.standT=T;
  }
  if(moving){a.standT=null;a.turnT=null;a.turnAnim=null;a.turnRev=false}
  if(!moving&&a.standT!=null&&sts.sit_to_stand&&PCIMG[sts.sit_to_stand.a]){
    const el=T-a.standT;
    if(el*sts.sit_to_stand.fps/60<sts.sit_to_stand.n)return{...sts.sit_to_stand,t:el,name:'sit_to_stand'};
    a.standT=null;
  }
  if(!moving&&a.lastDir&&a.lastDir!==dir&&(st.mode==='walk'||st.mode==='stairs')&&!talking){
    if((a.lastDir==='side'&&dir==='down')||(a.lastDir==='down'&&dir==='side')){
      if(sts.turn_front&&PCIMG[sts.turn_front.a]){a.turnAnim='turn_front';a.turnRev=a.lastDir==='down';a.turnT=T}
    }else if((a.lastDir==='side'&&dir==='up')||(a.lastDir==='up'&&dir==='side')){
      if(sts.turn_back&&PCIMG[sts.turn_back.a]){a.turnAnim='turn_back';a.turnRev=a.lastDir==='up';a.turnT=T}
    }else if(dir==='up'&&sts.turn_back&&PCIMG[sts.turn_back.a]){
      a.turnAnim='turn_back';a.turnRev=false;a.turnT=T;
    }else if(dir==='down'&&sts.turn_front&&PCIMG[sts.turn_front.a]){
      a.turnAnim='turn_front';a.turnRev=false;a.turnT=T;
    }
  }
  a.lastDir=dir;
  pcAuto(A,a,st);
  for(const r of A.tr){if(r.f!=='*'&&r.f!==a.s||r.t===a.s)continue;const el=(T-a.t)/60,S0=sts[a.s];
    const ok=r.on==='always'||r.on==='move'&&moving||r.on==='stop'&&!moving||r.on==='talk'&&talking||r.on==='quiet'&&!talking||
      r.on==='flag'&&S.f[r.flag]||r.on==='noflag'&&!S.f[r.flag]||r.on==='timer'&&el>=r.s||r.on==='random'&&Math.random()<r.p/60||
      r.on==='end'&&S0&&el*S0.fps>=S0.n||PCTRIG[r.on]&&PCTRIG[r.on](st);
    if(ok){a.s=r.t;a.t=T;break}}
  if(!moving&&a.turnT!=null&&a.turnAnim&&sts[a.turnAnim]&&PCIMG[sts[a.turnAnim].a]){
    const el=T-a.turnT,trSt=sts[a.turnAnim];
    if(el*trSt.fps/60<trSt.n)return{...trSt,t:el,name:a.turnAnim,rev:!!a.turnRev};
    a.turnT=null;a.turnAnim=null;a.turnRev=false;
  }
  let idleSt=a.s;
  if(!moving&&!talking&&(idleSt==='idle'||idleSt==='idle_back'||idleSt==='idle_unaffected')){
    if(dir==='up'&&sts.idle_back&&PCIMG[sts.idle_back.a])idleSt='idle_back';
    else if(dir==='down'&&sts.idle_unaffected&&PCIMG[sts.idle_unaffected.a])idleSt='idle_unaffected';
    else idleSt='idle';
  }
  if(moving&&st.walkAnim&&sts[st.walkAnim]&&PCIMG[sts[st.walkAnim].a]&&a.s==='walk')idleSt=st.walkAnim;
  const cur=out&&(a.s==='idle'||a.s==='walk')&&sts['outdoor_'+a.s]?'outdoor_'+a.s:idleSt;
  return sts[cur]?{...sts[cur],t:T-a.t,name:cur,k}:null}
// Animation debug overlay (engine/adbg.js, F3) may observe or override the state; otherwise this is pcAnim.
function pcAnimDbg(k,st,x,y,hh,face){const o=pcAnim(k,st);return typeof adbgHook==='function'?adbgHook(k,o,st,x,y,hh,face):o}
const PC_IDLE_SEQ=[1,4,7,3,5,10,11,6,2,0,4,7,1,5,8,9,3,6,0,2,7,4,11,5,1,3,6,0];
const PC_IDLE_HOLD=[26,18,22,32,20,14,16,24,34,42,18,22,28,20,15,17,30,24,40,26,18,22,15,28,24,32,20,38];
const PC_IDLE_TOT=PC_IDLE_HOLD.reduce((a,b)=>a+b,0);
const PC_TALK_SEQ=[1,4,7,3,5,10,11,8,4,6,2,9,7,1,5,8,3,11,6,0,4,9,2,7];
const PC_TALK_HOLD=[10,12,9,14,11,9,11,10,13,15,10,11,12,9,13,10,14,10,9,15,11,12,10,13];
const PC_TALK_TOT=PC_TALK_HOLD.reduce((a,b)=>a+b,0);
function pcStepSeq(t,k,seq,hold,tot,N){
  const seed=k?((k.charCodeAt(0)||0)*137+((k.charCodeAt(k.length-1)||0)*53)):0;
  let rem=((Math.floor(Math.max(0,t))+seed)%tot+tot)%tot;
  for(let j=0;j<hold.length;j++){if(rem<hold[j])return seq[j]%N;rem-=hold[j]}
  return seq[0]%N;
}
function pcFrame(o,nOvr){
  const i=Math.floor(o.t*o.fps/60),N=Math.max(1,nOvr||o.n||1);
  let fr;
  if(o.mode==='once')fr=Math.min(i,N-1);
  else if(o.mode==='pingpong'&&N>1)fr=(k=>k<N?k:2*N-2-k)(i%(2*N-2));
  else if(N>=8&&o.name==='talk')fr=pcStepSeq(o.t,o.k,PC_TALK_SEQ,PC_TALK_HOLD,PC_TALK_TOT,N);
  else if(N>=8&&o.name&&/^(idle|outdoor_idle|sit_(?!boat)|stand_drink|smoke|eavesdrop|block_door)/.test(o.name))fr=pcStepSeq(o.t,o.k,PC_IDLE_SEQ,PC_IDLE_HOLD,PC_IDLE_TOT,N);
  else fr=i%N;
  return o.rev?Math.max(0,N-1-fr):fr;
}
// Built-in figure for states without a sprite sheet: shows facing, direction and movement mode.
function pcDummy(x,y,h,c,face,st){const bob=st.moving&&st.mode!=='climb'?Math.abs(Math.sin(T*.3))*h*.025:0,cl=st.mode==='climb';y-=bob;
  ctx.fillStyle='#1a1d2a';ctx.beginPath();ctx.roundRect(x-h*.13,y-h*.78,h*.26,h*.78,h*.06);ctx.fill();
  ctx.fillStyle=c;ctx.fillRect(x-h*.13,y-h*.7,h*.26,h*.05);
  if(cl||st.mode==='fall'){ctx.strokeStyle='#1a1d2a';ctx.lineWidth=h*.06;ctx.lineCap='round';const sw=cl?Math.sin(T*.25)*h*.06:0;
    ctx.beginPath();ctx.moveTo(x-h*.11,y-h*.68);ctx.lineTo(x-h*.17,y-h*(1.02)+sw);ctx.moveTo(x+h*.11,y-h*.68);ctx.lineTo(x+h*.17,y-h*1.02-sw);ctx.stroke()}
  const back=st.dir==='up'||cl;ctx.fillStyle=back?'#3a2a22':'#c9a184';ctx.beginPath();ctx.ellipse(x,y-h*.88,h*.075,h*.095,0,0,7);ctx.fill();
  if(!back){ctx.fillStyle='#1a1d2a';if(st.dir==='down'){ctx.fillRect(x-h*.035,y-h*.9,h*.018,h*.018);ctx.fillRect(x+h*.017,y-h*.9,h*.018,h*.018)}
    else ctx.fillRect(x+face*h*.04,y-h*.9,h*.02*face,h*.02)}}
function pcChar(k,x,y,face,s,h,st){st={moving:false,talking:false,dir:'side',mode:'walk',sc:s.psc||1,oy:0,alpha:1,...st};
  const C=CHARS[k]||{c:'#fff'},o=pcAnimDbg(k,st,x,y+st.oy,h*st.sc,face),A=o&&PCIMG[o.a],hh=h*st.sc,wet=st.mode==='swim'||st.mode==='dive',f=face*(o&&o.flip?-1:1);
  // Player drop/landing/death: sprite states made for it play as drawn; otherwise the figure is posed (toppled, sunk, flung...).
  const P=st.pose&&(st.mode==='dead'&&o&&o.u&&o.u.m==='dead'&&A&&A.ready?{...st.pose,rot:0,sx:1,sy:1,ox:0,filter:''}:st.pose);
  if(P){if(P.alpha<=0)return;ctx.save();ctx.translate(x+P.ox,y+P.oy);ctx.rotate(P.rot);ctx.scale(P.sx,P.sy);ctx.translate(-x,-y);if(P.filter)ctx.filter=P.filter;st.alpha*=P.alpha;st.oy=0}
  if(st.alpha<=0){if(P)ctx.restore();return}ctx.save();ctx.globalAlpha*=st.alpha*(st.mode==='dive'?.5:1);
  if(!wet&&A&&A.ready){const ch=o.ch||A.img.naturalHeight||236,k2=hh/ch;
    ctx.save();ctx.translate(x,y+st.oy-1*k2);ctx.scale(1,.25);
    const sg=ctx.createRadialGradient(0,0,2.5*k2,0,0,28*k2);sg.addColorStop(0,'rgba(0,0,0,.56)');sg.addColorStop(.48,'rgba(0,0,0,.36)');sg.addColorStop(.8,'rgba(0,0,0,.12)');sg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=sg;ctx.beginPath();ctx.arc(0,0,28*k2,0,7);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(x,y+st.oy+.3*k2);ctx.scale(1,.2);
    const cg=ctx.createRadialGradient(0,0,1.5*k2,0,0,18*k2);cg.addColorStop(0,'rgba(0,0,0,.64)');cg.addColorStop(.58,'rgba(0,0,0,.34)');cg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=cg;ctx.beginPath();ctx.arc(0,0,18*k2,0,7);ctx.fill();ctx.restore()}
  litFig(x,y+st.oy,s,(X,Y)=>{if(wet){ctx.save();ctx.beginPath();ctx.rect(X-260,0,520,Y);ctx.clip();ctx.translate(0,hh*(st.mode==='dive'?.74:.5))}
    if(A&&A.ready){const im=A.img,cw=o.cw||im.naturalWidth,ch=o.ch||im.naturalHeight,
      rows=Math.max(1,Math.ceil((o.n||1)/(o.cols||1))),srY=im.naturalHeight&&ch?im.naturalHeight/(rows*ch):1,
      cols=rows===1&&im.naturalWidth&&cw&&srY?Math.max(1,Math.round(im.naturalWidth/(cw*srY))):(o.cols||1),
      fr=pcFrame(o,rows===1?Math.min(o.n||cols,cols):o.n),k2=hh/ch,srX=im.naturalWidth&&cols&&cw?im.naturalWidth/(cols*cw):1;
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(X,Y);ctx.scale(f*k2,k2);ctx.drawImage(im,(fr%cols)*cw*srX,Math.floor(fr/cols)*ch*srY,cw*srX,ch*srY,-(o.ax??cw/2),-(o.ay??ch),cw,ch);ctx.restore()}
    else pcDummy(X,Y,hh,C.c,face,st);
    if(wet){if(st.mode==='dive'){ctx.globalCompositeOperation='source-atop';ctx.fillStyle='rgba(40,120,210,.55)';ctx.fillRect(X-260,0,520,Y)}ctx.restore()}},wet?0:s.refl);
  ctx.restore();
  if(wet){const w=hh*.2,ph=T*.08;ctx.save();ctx.strokeStyle='rgba(210,235,255,.55)';ctx.lineWidth=1.2;
    for(let i=0;i<2;i++){const e=(ph+i*.5)%1;ctx.globalAlpha=1-e;ctx.beginPath();ctx.ellipse(x,y,w*(1+e),w*(.25+e*.2),0,0,7);ctx.stroke()}
    if(st.mode==='dive'&&T%40<20){ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(x+Math.sin(T*.2)*4,y-(T%20)*1.2,2,0,7);ctx.stroke()}ctx.restore()}
  if(P)ctx.restore()}
const pcTalking=k=>S.speech.length>0&&S.speech[0].who===k&&S.speech[0].t!==null||!!(typeof S!=='undefined'&&S&&S.sim&&S.sim.ag&&S.sim.ag[k]&&S.sim.ag[k].bub);
const ACTORS={${Object.entries(actors).map(([k,a])=>`${J(k)}:[${a.join(',')}]`).join(',')}};
const pcSc=(s,x,y)=>is2D(s)?scaleAt(s,x,y):s.psc||1;
// Actors are depth-sorted against the player: layer 0 is drawn behind (draw), layer 1 in front (fg).
function pcActors(k,front){const s=SCENES[k],py=S.scene===k&&S.mode!=='title'?S.p.y:1e9;
  if(!front&&typeof sprWarmScene==='function')sprWarmScene(k);
  for(const a of(ACTORS[k]||[]).filter(a=>(!a.show||a.show())&&(a.y>py)===!!front).sort((p,q)=>p.y-q.y))
    maskRun(s,a.y,()=>pcChar(a.c,a.x,a.y,a.face,s,a.h,{talking:pcTalking(a.c),sc:pcSc(s,a.x,a.y)}))}
function pcSpk(k){const s=SCN(),ag=typeof agentAt==='function'&&agentAt(k);if(ag)return ag;if(k===PLAYER)return{x:S.p.x,y:S.p.y+S.p.oy-(CHARS[k]?CHARS[k].h:150)*S.p.sc*(S.p.mode==='swim'?.5:1)-10};
  const a=(ACTORS[S.scene]||[]).find(a=>a.c===k&&(!a.show||a.show()));return a?{x:a.x,y:a.y-a.h*pcSc(s,a.x,a.y)-10}:(([x,y])=>({x,y}))(toWorld(W/2,70))}
const SPK=Object.fromEntries(Object.entries(CHARS).map(([k,c])=>[k===PLAYER?'player':k,{n:c.n,c:c.c,pos:()=>pcSpk(k)}]));
function pcPlace(c,fy,w,h,k){const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,c);g.addColorStop(1,'#05070c');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const s=SCENES[k];if(s&&s.walk){pcAreas(s);return}
  ctx.fillStyle='rgba(255,255,255,.05)';ctx.fillRect(0,fy,w,h-fy);ctx.fillStyle='rgba(255,255,255,.08)';ctx.fillRect(0,fy,w,2)}
// Placeholder art for scenes without a background: tint the walk areas and ladders so the layout is readable.
const PCAREA={floor:'rgba(255,255,255,.06)',stairs:'rgba(250,204,21,.16)',water:'rgba(56,160,255,.28)',deep:'rgba(20,70,200,.45)',hole:'rgba(0,0,0,.85)'};
function pcAreas(s){for(const a of s.walk){if(a.show&&!a.show())continue;const p=a.p;ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();
    ctx.fillStyle=PCAREA[a.t]||PCAREA.floor;ctx.fill();if(a.kill){ctx.fillStyle='rgba(255,40,60,.16)';ctx.fill()}if(a.t==='stairs'){ctx.save();ctx.clip();ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=2;
      const ys=p.filter((_,i)=>i%2),xs=p.filter((_,i)=>!(i%2)),y0=Math.min(...ys),y1=Math.max(...ys);for(let y=y0;y<y1;y+=10){ctx.beginPath();ctx.moveTo(Math.min(...xs),y);ctx.lineTo(Math.max(...xs),y);ctx.stroke()}ctx.restore()}}
  for(const L of s.links||[]){const dx=L.b[0]-L.a[0],dy=L.b[1]-L.a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*9,ny=dx/l*9;ctx.strokeStyle='#8a6a3a';ctx.lineWidth=3;ctx.beginPath();
    ctx.moveTo(L.a[0]+nx,L.a[1]+ny);ctx.lineTo(L.b[0]+nx,L.b[1]+ny);ctx.moveTo(L.a[0]-nx,L.a[1]-ny);ctx.lineTo(L.b[0]-nx,L.b[1]-ny);
    for(let t=.05;t<1;t+=12/l){ctx.moveTo(L.a[0]+dx*t+nx,L.a[1]+dy*t+ny);ctx.lineTo(L.a[0]+dx*t-nx,L.a[1]+dy*t-ny)}ctx.stroke()}}
function pcQ(k,v){const o=S.f['q_'+k]||0,Qd=QUESTS[k];if(!Qd||v===1&&o||v===2&&o===2)return;S.f['q_'+k]=v;
  if(typeof toast==='function')toast((v===1?tr('New quest')+': ':tr('Quest complete')+': ')+trn(Qd.n));
  if(v===2){Qd.rw.forEach(add);Qd.next.forEach(n=>pcQ(n,1))}}
function pcDlg(f){const cb=S.speech.length?S.speech[S.speech.length-1]:null;if(cb){const old=cb.cb;cb.cb=()=>{old&&old();f()}}else f()}
const PCIC={};
function drawItem(id,x,y){const a=ICONS[id]&&PCIMG[ICONS[id]];
  if(a&&a.ready){const im=a.img,k=Math.min(64/im.naturalWidth,54/im.naturalHeight);ctx.drawImage(im,x-im.naturalWidth*k/2,y-im.naturalHeight*k/2,im.naturalWidth*k,im.naturalHeight*k);return}
  ctx.fillStyle='#2b2140';ctx.beginPath();ctx.roundRect(x-22,y-22,44,44,8);ctx.fill();ctx.strokeStyle='#8a6fc0';ctx.lineWidth=1.5;ctx.stroke();
  txt(((ITEMS[id]||{}).n||'?')[0].toUpperCase(),x,y+1,22,'#e8dcff')}

// ---- scenes ----
${scOut.map(s=>s.pre).join('')}const SCENES={
${scOut.map(s=>s.src).join(',\n')}};

// ---- dialogue ----
${convOut.join('\n')}

// ---- title & ending ----
function drawTitle(){if(decoOn()&&DECO_IMG.title_splash&&DECO_IMG.title_splash.complete)return decoTitle();const s=SCENES[GAME.boot.scene];if(s){ctx.save();if(s.world){const k=Math.max(W/s.world[0],SH/s.world[1]);ctx.translate((W-s.world[0]*k)/2,0);ctx.scale(k,k)}s.draw();ctx.restore()}if(decoOn())return decoTitle();ctx.fillStyle='rgba(4,4,12,.62)';ctx.fillRect(0,0,W,H);
  const t=(LANG==='sv'&&GAME.title.sv)||GAME.title.en;ctx.save();ctx.shadowColor='#f3c';ctx.shadowBlur=18;txt(t,W/2,200,Math.min(44,1400/Math.max(8,t.length)),'#ffe9fb');ctx.restore();
  if(GAME.city)txt(tr(GAME.city),W/2,250,14,'#9a82b8');
  txt(tr('Pick a verb, then click on things. Right-click = Look.'),W/2,330,14,'#d5c8f0');
  txt(tr('M = mute  ·  F2 = language  ·  Esc = menu'),W/2,356,13,'#9a82b8');
  const pa=.55+.45*Math.sin(T*.08);ctx.save();ctx.globalAlpha=.6+.4*pa;txt(tr(audioOn?'— CLICK TO START —':'— CLICK TO BEGIN —'),W/2,430,20,'#fd3');ctx.restore()}
function drawEnd(){if(decoOn())return decoEnd(S.endText||${J(m.endText||'THE END')});ctx.fillStyle='#05050a';ctx.fillRect(0,0,W,H);const L=(S.endText||${J(m.endText||'THE END')}).split('\\n');
  L.forEach((l,i)=>txt(tr(l),W/2,H/2-(L.length-1)*16+i*32,i?16:30,i?'#b4a4d0':'#fd3'));txt(tr('Click to return to the title'),W/2,H-40,12,'#6a5a88')}

const GAME={
  id:${J(m.id||'game')},
  title:{en:${J(m.title)},sv:${J(m.titleSv||m.title)}},
  city:${J(m.city||'')},${pcKeys(m)}
  boot:{scene:${J(start||'')},x:${+m.startX||480}${num(m.startY)!=null?',y:'+num(m.startY):''}},
  start(){go(GAME.boot.scene,GAME.boot.x,GAME.boot.y);S.fade=1;${startChain}},
  walkPhase(){return .3},
${detOut?`  det:${detOut},\n  onDet(k){const c=CHARS['@'+k];if(c){CHARS.player=c;SPK.player.n=c.n;SPK.player.c=c.c;delete PCA.player}},\n`:''}${clockOut?'  clock:'+clockOut+',\n':''}${caseOut?'  case:'+caseOut+',\n':''}${relOut?'  rel:'+relOut+',\n':''}${decoOut?'  deco:'+decoOut+',\n':''}${chaseOut?'  chase:'+chaseOut+',\n':''}${cineOut?'  cine:'+cineOut+',\n':''}${actOut?'  act:'+actOut+',\n':''}${dedOut?'  ded:'+dedOut+',\n':''}${agOut.length?`  agents:{\n  ${agOut.join(',\n  ')}},\n  drawAgent(k,a,s,st){pcChar(k,a.x,a.y??s.fy,a.face,s,GAME.agents[k].h,st)},\n`:''}  drawPlayer(p,s){pcChar(PLAYER,p.x,p.y??s.fy,p.face,s,CHARS[PLAYER].h,{moving:!!p.moving,talking:pcTalking('player'),dir:p.dir,mode:S.sim&&S.sim.hidden&&p.mode==='walk'?'hide':S.run&&p.moving&&p.mode==='walk'?'run':p.mode,cause:p.cause,sc:p.sc,oy:p.oy,alpha:p.alpha,pose:playerPose(p)})},
  ownPose:true,
  combine(a,b){const r=RECIPES[[a,b].sort().join('+')];if(!r)return false;if(r.c){drop(a);drop(b)}r.o.forEach(add);if(r.t)me(r.t);else if(r.o.length)me(${J('Now I have ')}+r.o.map(i=>trn(ITEMS[i].n)).join(', ')+'.');return true},
};
`;
  return{code,files,warn,gameJson:JSON.stringify({title:m.title,scripts:['content.js']},null,2)+'\n'};
}

const Export={
  folder(){return slug(P.meta.id)||slug(P.meta.title)||'mygame'},
  async toFolder(){const c=compileProject('files');
    if(!window.showDirectoryPicker)return this.zip(c);
    let dir;try{dir=await showDirectoryPicker({id:'pcstudio-export',mode:'readwrite'})}catch(e){return}
    const name=this.folder();
    if(dir.name!==name){
      if(dir.name!=='games'){
        try{dir=await dir.getDirectoryHandle('games')}
        catch(e){if(e.name!=='NotFoundError')throw e}
      }
      dir=await dir.getDirectoryHandle(name,{create:true})
    }
    for(const f of this.list(c)){const parts=f.path.split('/');let d=dir;for(const p of parts.slice(0,-1))d=await d.getDirectoryHandle(p,{create:true});
      const fh=await d.getFileHandle(parts.at(-1),{create:true}),w=await fh.createWritable();
      await w.write(typeof f.data==='string'&&/^(data:|\.\.?\/|https?:)/.test(f.data)?await(await fetch(f.data)).blob():f.data);await w.close()}
    toastMsg(`Exported to …/${dir.name} — run .\\build.ps1 -Game ${name}`,6000);this.report(c)},
  list(c){return[{path:'game.json',data:c.gameJson},{path:'content.js',data:c.code},{path:this.folder()+'.pcproj.json',data:JSON.stringify(P)},...c.files]},
  async zip(c){c=c||compileProject('files');const name=this.folder();
    const entries=[];for(const f of this.list(c))entries.push({path:name+'/'+f.path,data:f.data.startsWith('data:')?dataUrlBytes(f.data):/^\.\.?\/|^https?:/.test(f.data)?new Uint8Array(await(await fetch(f.data)).arrayBuffer()):f.data});
    download(name+'.zip',makeZip(entries),'application/zip');toastMsg(`Unzip into games\\ and run .\\build.ps1 -Game ${name}`,6000);this.report(c)},
  report(c){if(c.warn.length)toastMsg('Exported with warnings: '+c.warn.slice(0,3).join('; '),7000)},
  code(){const c=compileProject('files');download('content.js',c.code,'text/javascript')},
};
