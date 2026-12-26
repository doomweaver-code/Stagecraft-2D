// Validation: finds broken links, unreachable content and missing pieces across all boards.
'use strict';
function validate(){
  const out=[],X=scanProject(),add=(sev,msg,nav)=>out.push({sev,msg,nav});
  const scenes=Q.all('scene'),items=Q.all('item'),quests=Q.all('quest'),chars=Q.all('character');
  const navN=n=>({sheet:Q.sheetOf(n.id).id,node:n.id});
  // keys
  for(const[kind,list]of[['scene',scenes],['item',items],['quest',quests],['character',chars]]){const seen={};
    for(const n of list){const k=kind==='character'&&!n.data.isPlayer?Q.spk(n):Q.key(n);
      if(seen[k])add('error',`Two ${kind}s share the id "${k}": ${Q.name(seen[k])} and ${Q.name(n)}`,navN(n));else seen[k]=n;
      if(kind==='character'&&!n.data.isPlayer&&k==='player')add('error',`Character "${Q.name(n)}" can't use the id "player"`,navN(n))}}
  // game
  if(!scenes.length)add('error','The game has no scenes. Add one on the World board.',{board:'world'});
  else if(!P.meta.startScene)add('warn','No start scene chosen — the first scene will be used.',{board:'game'});
  else if(!Q.node(P.meta.startScene))add('error','The start scene was deleted.',{board:'game'});
  for(const l of Object.keys(VERB_KEYS)){const seen={},ov=(P.meta.keys||{})[l]||{};
    for(const v of Object.keys(VERB_KEYS.en)){const raw=String(ov[v]||'').trim(),k=(raw||VERB_KEYS[l][v]).charAt(0).toUpperCase(),L=l.toUpperCase();
      if(raw&&!/^\p{L}$/u.test(raw))add('warn',`Shortcut for ${v} (${L}) should be a single letter; "${raw}" uses "${k}".`,{board:'game'});
      if(RESERVED_KEYS[k])add('warn',`Shortcut ${k} for ${v} (${L}) is already used for ${RESERVED_KEYS[k]}.`,{board:'game'});
      if(seen[k])add('warn',`${v} and ${seen[k]} share the shortcut ${k} (${L}).`,{board:'game'});seen[k]=v}}
  const players=chars.filter(c=>c.data.isPlayer);
  if(!players.length)add('info','No player character — a placeholder figure will be used. Tick "Player character" on a Cast card.',{board:'cast'});
  if(players.length>1&&players.some(c=>!c.data.gender))add('warn','Several player characters: give each one a gender to let the player choose a detective (otherwise only the first is used).',navN(players.find(c=>!c.data.gender)));
  if(players.length>4&&players.some(c=>c.data.gender))add('warn','The detective menu shows at most 4 detectives.',navN(players[4]));
  if(P.meta.opening&&!Q.sheet(P.meta.opening))add('error','The opening conversation was deleted.',{board:'game'});
  // scenes and hotspots
  const start=Q.node(P.meta.startScene)||scenes[0],reach=new Set();
  if(start){const gotos=new Set();
    const ga=a=>{for(const x of a||[])if((x.t==='goto'||x.t==='drop'||x.t==='smash')&&x.v)gotos.add(x.v)};
    for(const s of scenes)for(const hs of s.data.hotspots||[]){for(const v of['look','take','use','talk'])for(const r of hs[v]||[])ga(r.acts);for(const it of hs.items||[])for(const r of it.resp||[])ga(r.acts)}
    for(const sh of Q.convs())for(const n of sh.nodes)ga(n.data.acts);
    const st=[start.id,...gotos];while(st.length){const id=st.pop();if(reach.has(id))continue;reach.add(id);const n=Q.node(id);if(!n)continue;
      for(const hs of n.data.hotspots||[])if(hs.type==='door'&&hs.exit.scene)st.push(hs.exit.scene);
      for(const a of n.data.walk||[])if(a.t==='hole'&&a.to)st.push(a.to)}}
  const walkable=(d,x,y)=>{let b=null;for(const a of d.walk||[])if(a.p.length>=6&&a.t!=='mask'&&pip(a.p,x,y)&&(!b||AREA_PRI_ED[a.t]>=AREA_PRI_ED[b.t]))b=a;return!!b&&b.t!=='block'&&(b.t!=='hole'||b.trap)};
  for(const s of scenes){const nav={scene:s.id};
    if(start&&!reach.has(s.id))add('warn',`Scene "${Q.name(s)}" can't be reached (no door or "go to scene" action leads here).`,nav);
    if(!(s.data.hotspots||[]).length)add('info',`Scene "${Q.name(s)}" has no hotspots.`,nav);
    const d=s.data,two=is2DScene(d),[WW,WH]=worldSize(d),SN=Q.name(s);
    if(!two&&+d.minX>=+d.maxX)add('error',`Scene "${SN}" walk area is empty (min x ≥ max x).`,nav);
    if(d.cam&&d.cam.type==='wide'){const z=+d.cam.z||1;if(WW<960/z-1||WH<480/z-1)add('info',`Scene "${SN}" wide-angle camera (zoom ${z}) sees ${Math.round(960/z)}×${Math.round(480/z)}, more than the ${WW}×${WH} world; it will show borders. Raise the zoom or make the world bigger.`,nav);
      if(z>=1&&WW<=960&&WH<=480)add('info',`Scene "${SN}" has a wide-angle camera but a normal-size world. Try the "Wide-angle exterior preset".`,nav)}
    if(two){
      if(!d.walk.some(a=>a.t!=='hole'&&WALK_ONLY(a.t)))add('error',`Scene "${SN}" only has holes — add a Floor area to walk on.`,nav);
      d.walk.forEach((a,i)=>{const L=`${SN} › ${a.name||AREA_TYPE[a.t]?.label+' '+(i+1)}`;
        if(a.p.length<6)add('error',`Walk area ${L} has fewer than three corners.`,nav);
        if(a.t==='hole'&&a.to&&!Q.node(a.to))add('error',`Hole ${L} leads to a deleted scene.`,nav);
        if(a.t==='hole'&&a.fatal==='fall'&&a.to)add('info',`Hole ${L} kills by falling, so its "Fall into scene" is never used (choose Fall damage to die on landing there).`,nav)});
      (d.links||[]).forEach((l,i)=>{for(const e of[l.a,l.b])if(!walkable(d,e[0],e[1]))add('warn',`Ladder ${i+1} in "${SN}" has an end (${e.join(', ')}) outside every walk area; it can't be climbed.`,nav)});
      if(P.meta.startScene===s.id&&String(P.meta.startY??'')!==''&&!walkable(d,+P.meta.startX||480,+P.meta.startY))add('warn',`The start point in "${SN}" is not on a walk area (the player is moved to the nearest walkable spot).`,nav)}
    for(const hs of s.data.hotspots||[]){const hn={scene:s.id,hs:hs.id},L=`${Q.name(s)} › ${hs.name||'hotspot'}`;
      if(hs.type==='door'){const t=Q.node(hs.exit.scene);if(!hs.exit.scene)add('warn',`Door ${L} is disconnected (leads nowhere).`,hn);else if(!t)add('error',`Door ${L} leads to a deleted scene.`,hn);
        else if(is2DScene(t.data)&&String(hs.exit.y??'')!==''&&!walkable(t.data,+hs.exit.x||480,+hs.exit.y))add('warn',`Door ${L} arrives at (${+hs.exit.x||480}, ${hs.exit.y}), which is not on a walk area in "${Q.name(t)}".`,hn)}
      if(hs.type==='pickup'&&!Q.node(hs.pick.item))add('error',`Pickup ${L} gives no item.`,hn);
      if(hs.type==='container'&&!(hs.box.items||[]).some(i=>Q.node(i.item||i))&&!hs.box.allowPut&&!hs.box.hideSpot)add('info',`Container ${L} is empty.`,hn);
      if(hs.type==='npc'){if(!Q.node(hs.npc.char))add('error',`NPC ${L} has no character.`,hn);
        if(!hs.npc.conv&&!(hs.talk||[]).length&&!(P.meta.case.on&&P.meta.case.suspects.includes(hs.npc.char)))add('warn',`NPC ${L} has no conversation or talk response.`,hn);
        else if(hs.npc.conv&&!Q.sheet(hs.npc.conv))add('error',`NPC ${L} uses a deleted conversation.`,hn)}
      const[x,y,w,h]=hs.r;if(x+w<0||y+h<0||x>WW||y>WH)add('warn',`${L} is outside the picture.`,hn);
      if(!(hs.look||[]).length&&hs.type!=='door')add('info',`${L} has no Look description.`,hn)}}
  // clock & agendas
  const C=P.meta.clock||{},g=doorGraph();
  if(C.on){if(hm(C.start)==null)add('error',`Clock start "${C.start}" is not a time (HH:MM).`,{board:'timeline'});
    if(String(C.end||'').trim()&&hm(C.end)==null)add('error',`Clock end "${C.end}" is not a time (HH:MM).`,{board:'timeline'});
    for(const a of C.acts||[])if(hm(a.at)==null)add('warn',`Act "${a.n||'?'}" has no valid time.`,{board:'timeline'})}
  for(const c of chars){const ag=c.data.agenda;if(!ag||!ag.on)continue;const nav={board:'timeline'},N=Q.name(c);
    if(c.data.isPlayer){add('warn',`The player "${N}" has an agenda; it is ignored.`,nav);continue}
    if(!Q.node(ag.scene)){add('error',`${N}'s agenda has no starting scene.`,nav);continue}
    if(!C.on&&ag.steps.some(s=>s.at||s.t==='wait'))add('warn',`${N}'s agenda uses times or waits, but the evening clock is off.`,nav);
    let sc=ag.scene;ag.steps.forEach((s,i)=>{const L=`${N}'s agenda step ${i+1}`;
      if(s.at&&hm(s.at)==null)add('error',`${L}: "${s.at}" is not a time (HH:MM).`,nav);
      if(s.t==='goto'){if(!Q.node(s.scene))add('error',`${L} goes nowhere.`,nav);else{if(hops(g,sc,s.scene)==null)add('warn',`${L}: no connected door path from "${Q.name(Q.node(sc))}" to "${Q.name(Q.node(s.scene))}" (NPC will teleport directly).`,nav);sc=s.scene}
        if(s.avoid&&!(Q.node(s.avoid)?.data.agenda?.on))add('info',`${L} avoids a character without an agenda; that has no effect.`,nav)}
      if(s.t==='say'&&!(s.text||'').trim())add('warn',`${L} says nothing.`,nav);
      if(s.t==='act'&&!(s.acts||[]).length&&!s.note)add('info',`${L} does nothing.`,nav)});
    if(X.chars[c.id]&&(X.chars[c.id].appears||[]).length)add('info',`${N} has an agenda, so their NPC hotspots are ignored (the agenda decides where they are).`,nav)}
  // items
  for(const it of items){const i=X.items[it.id]||{};
    if(!(i.gives||[]).length&&!(P.meta.case.on&&P.meta.case.means.some(w=>w.item===it.id&&w.scene)))add('warn',`Item "${Q.name(it)}" can never be obtained.`,navN(it));
    if(!(i.uses||[]).length&&!(i.checks||[]).length&&!(i.removes||[]).length&&!['clue','junk'].includes(it.data.cat))add('info',`Item "${Q.name(it)}" is never used.`,navN(it))}
  for(const sh of Q.sheets('items'))for(const r of sh.nodes.filter(n=>n.kind==='recipe')){
    const ins=sh.edges.filter(e=>e.to===r.id).length,outs=sh.edges.filter(e=>e.from===r.id).length;
    if(ins!==2)add('error',`A combine node has ${ins} input items (needs exactly 2).`,navN(r));if(!outs&&!r.data.text)add('warn','A combine node has no result.',navN(r))}
  // quests
  for(const q of quests){const s=X.quests[q.id]||{},unlockedBy=Q.sheetOf(q.id).edges.some(e=>e.to===q.id);
    if(!(s.starts||[]).length&&!unlockedBy)add('warn',`Quest "${Q.name(q)}" is never started (use a "Start quest" action or an unlock link).`,navN(q));
    if(!(s.dones||[]).length)add('warn',`Quest "${Q.name(q)}" is never completed.`,navN(q))}
  // dialogue
  for(const sh of Q.convs()){const nav={sheet:sh.id},st=sh.nodes.filter(n=>n.kind==='start');
    if(!st.length){add('error',`Conversation "${sh.name}" has no Start node.`,nav);continue}
    if(st.length>1)add('warn',`Conversation "${sh.name}" has ${st.length} Start nodes; only the first is used.`,nav);
    if(!(X.convs[sh.id]||{}).refs)add('warn',`Conversation "${sh.name}" is never started (NPC, action, jump or opening).`,nav);
    const seen=new Set(),stack=[st[0].id];while(stack.length){const id=stack.pop();if(seen.has(id))continue;seen.add(id);for(const e of sh.edges)if(e.from===id)stack.push(e.to)}
    if(!sh.edges.some(e=>e.from===st[0].id))add('error',`Conversation "${sh.name}": Start isn't connected.`,{sheet:sh.id,node:st[0].id});
    for(const n of sh.nodes){if(['note','frame','start'].includes(n.kind))continue;const nn={sheet:sh.id,node:n.id};
      if(!seen.has(n.id))add('warn',`"${sh.name}": a ${KINDS[n.kind].label} node is unreachable.`,nn);
      if(n.kind==='line'&&!(n.data.text||'').trim())add('warn',`"${sh.name}": empty line.`,nn);
      if(n.kind==='cutscene'){const S0=n.data.steps||[];if(!S0.length)add('warn',`"${sh.name}": empty cutscene.`,nn);
        if(S0.some(s=>s.t==='go'&&!Q.node(s.scene)))add('error',`"${sh.name}": cutscene scene change without a scene.`,nn)}
      if(n.kind==='choice'&&!(n.data.opts||[]).length)add('error',`"${sh.name}": choice without options.`,nn);
      if(n.kind==='jump'&&!Q.sheet(n.data.conv))add('error',`"${sh.name}": jump to a missing conversation.`,nn)}}
  // flags
  for(const[f,o]of Object.entries(X.flags))if((o.reads||[]).length&&!(o.writes||[]).length&&!(o.auto||[]).length&&!/^(q_|dlg_|got_|opn_|unl_)/.test(f))
    add('warn',`Flag "${f}" is checked but never set.`,o.reads[0].nav);
  // animation
  for(const c of chars){const sh=Q.animOf(c.id);if(!sh)continue;
    if(!sh.nodes.some(n=>n.kind==='entry')||!sh.edges.some(e=>sh.nodes.find(n=>n.id===e.from)?.kind==='entry'))add('warn',`${Q.name(c)}'s state machine has no connected Entry.`,{sheet:sh.id});
    {const no=sh.nodes.filter(n=>n.kind==='state'&&!Q.asset(n.data.sheet));if(no.length)add('info',no.length===1?`${Q.name(c)} › state "${no[0].data.name}" has no sprite sheet (placeholder figure is drawn).`:
      `${Q.name(c)}: ${no.length} states have no sprite sheet (${no.slice(0,4).map(n=>n.data.name).join(', ')}${no.length>4?'…':''}); the placeholder figure is drawn.`,{sheet:sh.id,node:no[0].id})}}
  // JS
  const js=(code,nav,expr)=>{if(!code||!code.trim())return;try{new Function(expr?`return(${code})`:code)}catch(e){add('error',`JS error: ${e.message} in "${code}"`,nav)}};
  const ACT_USE=new Set(['lock','light','smash','push','boat']),COND_USE=new Set(['locked','dark','inboat','smashed','pushed']);let actUsed=null,actLockUsed=false;
  const walk=(c,a,nav)=>{for(const x of c||[]){if(x.t==='js')js(x.v,nav,true);if(COND_USE.has(x.t)&&!actUsed)actUsed=nav}for(const x of a||[]){if(x.t==='js')js(x.v,nav,false);if(ACT_USE.has(x.t)){if(!actUsed)actUsed=nav;if(x.t==='lock')actLockUsed=true;if(x.t==='smash'&&!x.v)add('warn','Smash window: choose the scene the player climbs out to.',nav);if(x.t==='push'&&!(x.v||'').trim())add('warn','Push furniture: give it an id.',nav)}}};
  for(const s of scenes)for(const hs of s.data.hotspots||[]){const nav={scene:s.id,hs:hs.id};walk(hs.show,null,nav);
    for(const v of['look','take','use','talk'])for(const r of hs[v]||[])walk(r.cond,r.acts,nav);for(const it of hs.items||[])for(const r of it.resp||[])walk(r.cond,r.acts,nav)}
  for(const sh of Q.convs())for(const n of sh.nodes)walk(n.data.cond||(n.data.opts||[]).flatMap(o=>o.cond||[]),n.data.acts,{sheet:sh.id,node:n.id});
  {const AC=P.meta.act||{},nav={board:'game'},lockedDoor=scenes.some(s=>(s.data.hotspots||[]).some(h=>h.type==='door'&&h.exit&&h.exit.lock)),offScene=scenes.some(s=>s.data.off);
    if(!AC.on&&(actUsed||lockedDoor||offScene))add('warn','Interaction actions or settings are used (locks, lights, smash, push, boat), but Game settings → Interaction is off, so they do nothing.',actUsed||nav);
    if(AC.on&&lockedDoor&&!actLockUsed)add('info','Some doors start locked, but no Lock/unlock action exists, so they stay locked.',nav)}
  {const DD=P.meta.ded||{};if(DD.on&&!(P.meta.case&&P.meta.case.on))add('warn','Deduction is on, but the murder case is off, so there is nothing to accuse.',{board:'game'});
    if(DD.on&&DD.tries!==''&&DD.tries!=null&&!(+DD.tries>=1))add('warn','Deduction: tries must be at least 1.',{board:'game'})}
  // murder case
  const CS=P.meta.case;if(CS&&CS.on){const nav={board:'case'},D=caseData(CS),cn=id=>Q.node(id)?Q.name(Q.node(id)):'?';
    if(D.sus.length<3)add('warn',`The case has ${D.sus.length} suspect${D.sus.length===1?'':'s'}; a mystery needs at least 3.`,nav);
    if(!D.rooms.length)add('error','The case has no murder rooms.',nav);if(!D.me.length)add('error','The case has no means (weapons).',nav);
    if(CS.pick!=='stories'&&D.rooms.length&&D.me.length&&!caseCombos(D).length)add('error','No random case is possible: no suspect has a motive against a possible victim.',nav);
    D.st.forEach((s,i)=>{if(!caseCombos(D,s).length)add('error',`Case story "${s.n||i+1}" can never happen (its victim, murderer, motive, means and room don't fit together).`,nav)});
    if(CS.pick==='stories'&&!D.st.length)add('error','The case picks from fixed stories, but there are none.',nav);
    for(const s of D.sus)if(!D.mo.some(m=>m.who===s))add('info',`Case: ${cn(s)} has no motive, so can never be the murderer.`,nav);
    const MO=CS.more;if(MO&&MO.on){const cl=P.meta.clock;
      if(!Q.all('character').some(c=>c.data.agenda&&c.data.agenda.on))add('warn','More murders: no character has an agenda, so nobody is ever alone in a room and the murderer never strikes.',nav);
      if(!cl||cl.on===false)add('info','More murders: the evening clock is off, so the murderer only strikes through the "kills NPC now" action.',nav);
      if(!(+MO.max>=1))add('warn','More murders: "Extra murders in total" is below 1, so nobody is ever killed.',nav);
      if(D.sus.length<4)add('warn','More murders: with fewer than 4 suspects nobody is left to accuse after a second killing.',nav);
      if((MO.targets||[]).length&&!MO.targets.some(id=>D.sus.includes(id)))add('warn','More murders: none of the chosen targets is a suspect.',nav)}
    const CHs=CS.chase;if(CHs&&CHs.on){const hn=Q.node(CHs.hunter);
      if(!hn)add('warn','Chase: no hunter chosen, so the chase action does nothing unless it names an NPC with an agenda.',nav);
      else if(!(hn.data.agenda&&hn.data.agenda.on))add('error',`Chase: ${cn(CHs.hunter)} has no NPC agenda, so can't be a hunter (only characters with an agenda move around).`,nav);
      if(!(+CHs.spd>0))add('warn','Chase: hunter speed must be above 0.',nav)}
    const far=[...D.rooms.map(r=>[r.s,'murder room']),...D.mo.filter(m=>m.scene).map(m=>[m.scene,'clue "'+(m.name||m.n)+'"']),...D.me.filter(w=>w.scene).map(w=>[w.scene,'means "'+(w.n)+'"'])];
    for(const[s,what]of far)if(start&&Q.node(s)&&!reach.has(s))add('warn',`Case: the ${what} is in "${cn(s)}", which the player can't reach.`,nav);
    const R=relData(),clueScene=new Map([...D.mo,...D.me].map(o=>[o.id,o.scene]));
    for(const e of Q.all('character'))for(const s of e.data.secrets||[]){if(!(s.n||'').trim())continue;const w=`Secret of ${cn(e.id)}`;
      if(!s.c&&!(s.t||'').trim())add('warn',`${w} ("${s.n.slice(0,30)}") has no clue or trait that exposes it, so it can never come out.`,nav);
      else if(s.c&&!clueScene.has(s.c))add('warn',`${w} is tied to a clue that no longer exists.`,nav)}
    if(R.sec.length&&!R.e.length)add('info','Relations: secrets exist but no relations between characters, so nobody vouches for or accuses anyone.',nav)}
  const rank={error:0,warn:1,info:2};return out.sort((a,b)=>rank[a.sev]-rank[b.sev]);
}
