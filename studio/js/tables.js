// Non-graph views: game settings, flags table, strings/translation table, problems list, playtest.
'use strict';
const UI_STRINGS=['New quest','Quest complete','Pick a verb, then click on things. Right-click = Look.','M = mute  ·  F2 = language  ·  Esc = menu',
  '— CLICK TO START —','— CLICK TO BEGIN —','Click to return to the title','Nothing special.',"I can't take that.","I can't use that.","It's not much of a talker.",
  "That doesn't work.","It's locked.","It's empty.",'Got it.','Unlocked.',"I already took it.","It's already open.","It's already unlocked.","I can't go that way yet.","There's nothing inside."];
function collectStrings(){
  const m=new Map(),add=(t,where,nav)=>{t=(t||'').trim();if(!t)return;if(!m.has(t))m.set(t,[]);m.get(t).push({label:where,nav})};
  const text=(t,where,nav)=>{for(let l of(t||'').split('\n')){l=l.trim().replace(/^[A-Za-z0-9_]+:\s*/,s=>Q.all('character').some(c=>Q.spk(c)+':'===s.trim()||s.trim()==='me:')?'':s);add(l,where,nav)}};
  const dies=(a,w,nav)=>{for(const x of a||[])if(x.t==='die')add(x.text,w,nav)};
  const resp=(r,w,nav)=>{for(const v of r||[]){text(v.text,w,nav);dies(v.acts,w,nav)}};
  add(P.meta.title,'Game title',{board:'game'});add(P.meta.city,'Game',{board:'game'});for(const l of(P.meta.endText||'').split('\n'))add(l,'Ending',{board:'game'});
  for(const s of Q.all('scene')){add(s.data.name,'Scene name',{scene:s.id});
    for(const a of s.data.walk||[]){add(a.kt,Q.name(s)+' › walk area',{scene:s.id});resp(a.on,Q.name(s)+' › walk area',{scene:s.id})}
    for(const hs of s.data.hotspots||[]){const w=`${Q.name(s)} › ${hs.name}`,nav={scene:s.id,hs:hs.id};add(hs.name,w,nav);
      for(const v of['look','take','use','talk'])resp(hs[v],w,nav);for(const it of hs.items||[])resp(it.resp,w,nav);
      if(hs.exit){add(hs.exit.blocked,w,nav);add(hs.exit.keyText,w,nav)}if(hs.pick)add(hs.pick.text,w,nav);if(hs.box)for(const k of['lockedText','openText','emptyText','tellText'])add(hs.box[k],w,nav)}}
  for(const n of Q.all('item')){const nav={sheet:Q.sheetOf(n.id).id,node:n.id};add(n.data.name,'Item',nav);add(n.data.look,'Item › '+n.data.name,nav)}
  for(const n of Q.all('character')){const nav={sheet:Q.sheetOf(n.id).id,node:n.id};add(n.data.name,'Character',nav);for(const t of n.data.traits||[])add(t,'Trait › '+n.data.name,nav);for(const p of n.data.perks||[]){add(p.name,'Perk › '+n.data.name,nav);add(p.desc,'Perk › '+n.data.name,nav)}for(const s of n.data.secrets||[])add(s.n,'Secret › '+n.data.name,nav);const ag=n.data.agenda;
    if(ag&&ag.on){const w=n.data.name+' › agenda',nav={board:'timeline'};add(ag.look,w,nav);for(const s of ag.steps){add(s.text,w,nav);add(s.note,w,nav);dies(s.acts,w,nav)}}}
  for(const sh of(P.boards.cast||[]))for(const e of sh.edges||[])if(e.data&&e.data.label)add(e.data.label,'Cast relation',{sheet:sh.id});
  for(const a of P.meta.clock.acts||[])add(a.n,'Clock › act',{board:'timeline'});
  const CS=P.meta.case;if(CS&&CS.on){const nav={board:'case'};for(const m of CS.motives){add(m.n,'Case › motive',nav);add(m.name,'Case › clue',nav);add(m.look,'Case › clue',nav)}
    for(const w of CS.means){add(w.n,'Case › means',nav);add(w.name,'Case › means',nav);add(w.look,'Case › means',nav)}for(const s of CS.stories){add(s.n,'Case › story',nav);add(s.sub,'Case › story',nav);add(s.tag,'Case › story',nav)}}
  for(const n of Q.all('quest'))add(n.data.name,'Quest',{sheet:Q.sheetOf(n.id).id,node:n.id});
  for(const n of Q.all('recipe'))add(n.data.text,'Combine',{sheet:Q.sheetOf(n.id).id,node:n.id});
  for(const sh of Q.convs())for(const n of sh.nodes){const nav={sheet:sh.id,node:n.id};
    if(n.kind==='line')text(n.data.text,'💬 '+sh.name,nav);if(n.kind==='cutscene')for(const s of n.data.steps||[]){if(s.t==='say')text(s.text,'🎬 '+sh.name,nav);if(s.t==='act')dies(s.acts,'🎬 '+sh.name,nav)}if(n.kind==='choice')for(const o of n.data.opts||[])add(o.text,'💬 '+sh.name,nav);if(n.kind==='action')dies(n.data.acts,'💬 '+sh.name,nav)}
  for(const t of UI_STRINGS)add(t,'Engine / UI',{board:'game'});
  return m;
}
const csvCell=s=>/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
function parseCsv(t){const rows=[];let row=[],cur='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'&&t[i+1]==='"'){cur+='"';i++}else if(c==='"')q=false;else cur+=c}
  else if(c==='"')q=true;else if(c===',')(row.push(cur),cur='');else if(c==='\n'){row.push(cur);rows.push(row);row=[];cur=''}else if(c!=='\r')cur+=c}
  if(cur||row.length){row.push(cur);rows.push(row)}return rows}

const Views={
  settings(el){const m=P.meta,ns=Q.all('scene').length;
    const f=buildForm([
      {t:'group',label:'Game',open:true,fields:[{k:'title',t:'text',label:'Title'},{k:'titleSv',t:'text',label:'Title (Swedish)'},{k:'id',t:'key',label:'Game id (folder under games/)'},
        {k:'city',t:'text',label:'Subtitle / location',ph:'NEO-KOWLOON'},
        {k:'uiTheme',t:'select',label:'UI theme',opts:[['','Neon (default)'],['deco','Art deco (needs deco_ assets)']]}]},
      {t:'group',label:'Start',open:true,fields:[{k:'startScene',t:'ref',kind:'scene',label:'Start scene',none:'(first scene)'},{k:'startX',t:'number',label:'Player start x'},
        {k:'opening',t:'sheetref',label:'Opening conversation'}]},
      {t:'group',label:'Ending',open:true,fields:[{k:'endText',t:'textarea',label:'End screen text (first line is the heading)'}]},
      {t:'group',label:'Cinematics',open:false,fields:[{k:'cine.dlg',t:'bool',label:'Show close-up portraits/videos during all dialogue'},
        {t:'info',html:()=>'Give characters a portrait image and/or a short muted video loop (Cast board). Cutscene lines marked "Big close-up" always show them. Add cutscenes from the Dialogue board.'}]},
      {t:'group',label:'Interaction',open:false,fields:[{k:'act.on',t:'bool',label:'Enable interaction actions (lock doors, light switches, smash window, push furniture, boat)'},{k:'act.lamp',t:'number',label:'How far the player sees in a dark scene (px; 0 = pitch black)'},
        {t:'info',html:()=>'Doors: tick Starts locked on a door; the Lock/unlock action changes it (NPCs have keys). Scenes: Lighting → Starts with the lights off. Boat: while the player has it, water is rowed instead of swum (no drowning). Furniture: the Push action sets flag push_<id>, which walk areas and hotspots can test (a covered hole, a freed door).'}]},
      {t:'group',label:'Deduction',open:false,fields:[{k:'ded.on',t:'bool',label:'Enable the suspects board (B) and accusation (J, or the Accuse action). Needs the murder case.'},
        {k:'ded.tries',t:'number',label:'Accusations allowed before the game ends'},{k:'ded.body',t:'bool',label:'The body must be found before the player can accuse'},{k:'ded.proof',t:'bool',label:'A right guess also needs proof: the weapon and the killer\'s motive clue found'},
        {k:'ded.win',t:'text',label:'Ending text: right accusation (blank = default)'},{k:'ded.wrong',t:'text',label:'Ending text: an innocent was blamed'},{k:'ded.escape',t:'text',label:'Ending text: the killer escapes (named, but details wrong)'},
        {t:'info',html:()=>'Endings accept {killer} {victim} {room} {means} {motive} {accused}. A full win needs the right killer, means and room; a wrong guess costs one accusation. Flags ded_win, ded_wrong, ded_escape are set. Conditions: wrong accusations, body found.'}]},
      {t:'group',label:'Keyboard shortcuts (verbs)',open:false,fields:[{t:'info',html:()=>'One letter per verb and language; blank uses the default. In game, 1–9 pick dialogue choices (or inventory slots), D = dialogue log, N = notebook, M = mute, F2 = language, F3 = text speed.'},
        ...['en','sv'].flatMap(l=>Object.keys(VERB_KEYS.en).map(v=>({k:`keys.${l}.${v}`,t:'text',label:(l==='en'?(v==='Take'?'Get':v):VERB_SV[v]+' (SV)'),ph:VERB_KEYS[l][v]})))]}],
      m,{tag:'meta.',node:null,onChange:()=>App.touch(true)});
    const stat=(i,l,c,b)=>h('a',{class:'stat',onclick:()=>App.nav({board:b})},h('b',{},c),h('span',{},i+' '+l));
    el.append(h('div',{class:'page'},h('h2',{},'🎮 Game settings'),
      h('div',{class:'btnrow'},h('a',{class:'btn',href:'guide.html',target:'_blank',rel:'noopener'},'Editor guide'),
        h('a',{class:'btn',href:'guide.html#sprites',target:'_blank',rel:'noopener'},'Sprite sheet tutorial')),
      h('div',{class:'card'},h('h3',{},'Neon Rain · Full example'),
        h('p',{},'Explore four rooms, edit hotspots and inspect the original JavaScript. Save your current work before switching.'),
        h('div',{class:'btnrow'},h('button',{class:'btn primary',onclick:openNeonRain},'Open Neon Rain'),
          h('a',{class:'btn',href:'../games/neon-rain/guide.html',target:'_blank',rel:'noopener'},'Mapping guide')),
        P.neonRain?neonScriptPanel():null),
      h('div',{class:'stats'},stat('🖼️','scenes',ns,'world'),stat('🧑','characters',Q.all('character').length,'cast'),stat('💬','conversations',Q.convs().length,'dialogue'),
        stat('📜','quests',Q.all('quest').length,'quests'),stat('🎒','items',Q.all('item').length,'items'),stat('🚩','flags',Object.keys(scanProject().flags).length,'flags')),
      h('div',{class:'cols'},h('div',{class:'card'},f),
        h('div',{class:'card'},h('h3',{},'Build & export'),
          h('p',{},'Export writes ',h('code',{},'game.json'),', ',h('code',{},'content.js'),', the images and the project file into ',h('code',{},'games\\'+Export.folder()+'\\'),'. Then build a single HTML file:'),
          h('pre',{},`.\\build.ps1 -Game ${Export.folder()}`),
          h('div',{class:'btnrow'},h('button',{class:'btn primary',onclick:()=>Export.toFolder()},'📁 Export to folder…'),h('button',{class:'btn',onclick:()=>Export.zip()},'🗜 Download .zip'),
            h('button',{class:'btn',onclick:()=>Export.code()},'⬇ content.js only')),
          h('p',{class:'muted'},'Tip: choose the repo folder, its games folder, or the game\'s own folder — the exporter finds the right place.'),
          h('h3',{},'Project'),
          h('div',{class:'btnrow'},h('button',{class:'btn',onclick:()=>App.saveFile()},'💾 Save project file'),h('button',{class:'btn',onclick:()=>App.openFile()},'📂 Open…'),
            h('button',{class:'btn',onclick:()=>App.loadSample()},'✨ Sample: harbour'),h('button',{class:'btn',onclick:()=>App.loadSample('manor')},'🔎 Sample: murder at the manor'),h('button',{class:'btn danger',onclick:()=>App.newProject()},'New project')),
          h('h3',{},'Assets'),h('div',{class:'assets'},Object.values(P.assets).map(a=>h('div',{class:'asset-t'},a.type==='video'?h('video',{src:a.data,muted:true,loop:true,autoplay:true}):h('img',{src:a.data}),h('div',{},a.name),h('div',{class:'muted'},`${a.type} · ${a.type==='video'?'':a.w+'×'+a.h+' · '}${Math.round(a.data.length*.75/1024)} kB`),
            h('button',{class:'mini danger',onclick:()=>{if(confirm('Delete asset '+a.name+'?')){delete P.assets[a.id];App.touch(true);App.show()}}},'✕'))),
            h('button',{class:'btn',onclick:()=>App.importAsset('bg')},'+ upload image'))))))},

  timeline(el){const C=P.meta.clock,npcs=Q.all('character').filter(c=>!c.data.isPlayer);
    if(!App.tlChar||!Q.node(App.tlChar))App.tlChar=(npcs.find(c=>c.data.agenda.on)||npcs[0]||{}).id;
    const redraw=()=>{const y=App.viewEl.scrollTop;App.show();App.viewEl.scrollTop=y};
    let chartBox;const chart=()=>{const n=h('div',{class:'tl'},tlChart(npcs,redraw));if(chartBox)chartBox.replaceWith(n);chartBox=n;return n};
    const soft=()=>{clearTimeout(App._tl);App._tl=setTimeout(chart,250)};
    const onCh=st=>{App.touch(st);st?redraw():soft()};
    const clockForm=buildForm([{k:'on',t:'bool',label:'Use the evening clock (shown in the top-left corner)'},
      {t:'group',label:'Time',open:true,fields:[{k:'start',t:'text',label:'Starts at (HH:MM)',ph:'18:00'},{k:'end',t:'text',label:'Ends at (blank = never)',ph:'—'},
        {k:'rate',t:'number',step:.1,label:'Game minutes per real second',hint:'0.5 = an hour takes 2 real minutes. 0 = time only moves through "Pass time" actions. Time stops during conversations and runs 4× while the player hides or peeks.'},
        {k:'travel',t:'number',label:'Minutes an NPC needs per door'}]},
      {t:'group',label:'Acts',open:true,fields:[{k:'acts',t:'list',label:'',item:()=>({at:'',n:''}),fields:[{k:'at',t:'text',label:'At (HH:MM)'},{k:'n',t:'text',label:'Name',ph:'Act I — Arrival'}]}]}],
      C,{tag:'clock.',node:null,onChange:onCh});
    const c=Q.node(App.tlChar);
    el.append(h('div',{class:'page'},h('h2',{},'🕰️ Timeline'),
      h('p',{class:'muted'},'Each NPC with an agenda lives the evening on their own: walking between scenes through doors, waiting, talking and doing things — the player sees it only when in the same room (or peeking through a keyhole). What the player witnesses goes into the notebook (N).'),
      h('div',{class:'card'},h('h3',{},'Evening at a glance — click a row or a step'),chart()),
      h('div',{class:'tlcols'},h('div',{class:'card'},h('h3',{},'Clock'),clockForm),
        c?h('div',{class:'card'},tlAgenda(c,onCh,redraw)):h('div',{class:'card'},'Add characters on the Cast board first.'))));wireNav(el)},
  case(el){const C=P.meta.case,npcs=Q.all('character').filter(c=>!c.data.isPlayer),scs=Q.all('scene');
    const redraw=()=>{const y=App.viewEl.scrollTop;App.show();App.viewEl.scrollTop=y};
    let pv;const prev=()=>{const n=h('div',{class:'card'},casePreview(C,nm));if(pv)pv.replaceWith(n);pv=n;return n};
    const onCh=st=>{App.touch(st);if(st)redraw();else{clearTimeout(App._cs);App._cs=setTimeout(prev,400)}};
    const nm=id=>id&&Q.node(id)?Q.name(Q.node(id)):'—',vic=()=>C.victims.length?C.victims:C.suspects;
    const toggle=(list,id,on)=>{History.checkpoint();if(list==='victims'&&!C.victims.length)C.victims=[...C.suspects];
      const a=C[list];const i=a.indexOf(id);if(on&&i<0)a.push(id);if(!on&&i>=0)a.splice(i,1);
      if(list==='suspects'&&on&&C.victims.length&&!C.victims.includes(id))C.victims.push(id);App.touch(true);redraw()};
    const setup=buildForm([{k:'on',t:'bool',label:'This game has a murder case (one random victim and murderer per playthrough)'},
      {k:'pick',t:'select',label:'How a case is chosen',opts:[['random','Random from the whole pool'],['stories','Random among the fixed stories'],['menu','Player chooses a story (or random) at the start']]},
      {k:'seed',t:'text',label:'Fixed seed (blank = new case every game)',ph:'e.g. 1920',hint:'The same seed always gives the same case — handy for testing and for "case of the week".'}],C,{tag:'case.',node:null,onChange:onCh});
    const MO=C.more||(C.more=newMore()),moreForm=buildForm([
      {k:'more.on',t:'bool',label:'The murderer strikes again (needs the clock and NPC agendas)'},
      {k:'more.after',t:'number',label:'First strike after (game minutes into the evening)'},{k:'more.every',t:'number',label:'Then at most every (game minutes)'},
      {k:'more.max',t:'number',label:'Extra murders in total',hint:'A victim is an innocent suspect who is alone in a room the player is not in (or alone with the murderer, which is preferred). The body is found by the player or by an NPC walking in.'}],C,{tag:'case.',node:null,onChange:onCh});
    const CHs=C.chase||(C.chase=newChase()),chaseForm=buildForm([
      {k:'chase.on',t:'bool',label:'A hunter can chase the player (the "Start the chase" action sets it off)'},
      {k:'chase.hunter',t:'ref',kind:'character',label:'Default hunter (needs an NPC agenda)',none:'(choose)'},
      {k:'chase.cause',t:'select',label:'Caught: the player dies by',opts:DEATH_CAUSES},{k:'chase.text',t:'text',label:'Death text (blank = standard)'},
      {k:'chase.spd',t:'number',label:'Hunter speed (1 = walking NPC; the player is a little faster than 1.2)'},{k:'chase.reach',t:'number',label:'Catch distance (px)'},
      {k:'chase.hide',t:'number',label:'Seconds the hunter searches for a hiding player',hint:'Barricades (actions) block doors for everyone until the hunter has bashed through in "break" seconds; pulled-up ladders and set traps stun or slow the hunter.'},
      {k:'chase.bash',t:'number',label:'Default barricade strength (seconds to break)'}],C,{tag:'case.',node:null,onChange:onCh});
    const tgOn=id=>!MO.targets.length||MO.targets.includes(id),
      targets=h('div',{class:'btnrow'},C.suspects.filter(id=>Q.node(id)).map(id=>h('label',{class:'check'},h('input',{type:'checkbox',checked:tgOn(id),onchange:e=>{History.checkpoint();
        const all=C.suspects.filter(x=>Q.node(x)),set=new Set(MO.targets.length?MO.targets:all);e.target.checked?set.add(id):set.delete(id);
        MO.targets=set.size===all.length?[]:[...set];App.touch(true);redraw()}}),' '+Q.name(Q.node(id)))));
    const mcount=id=>C.motives.filter(m=>m.who===id).length;
    const cast=h('table',{class:'grid'},h('tr',{},h('th',{},'Character'),h('th',{},'Suspect'),h('th',{},'Can be victim'),h('th',{},'Motives')),
      npcs.map(c=>{const s=C.suspects.includes(c.id),v=vic().includes(c.id);return h('tr',{},h('td',{},Q.name(c)),
        h('td',{},h('input',{type:'checkbox',checked:s,onchange:e=>toggle('suspects',c.id,e.target.checked)})),
        h('td',{},h('input',{type:'checkbox',checked:v,onchange:e=>toggle('victims',c.id,e.target.checked)})),
        h('td',{class:s&&!mcount(c.id)?'muted':''},s?mcount(c.id)+(mcount(c.id)?'':' — can never be the murderer'):''))}));
    const places=h('div',{class:'btnrow'},scs.map(s=>h('label',{class:'check'},h('input',{type:'checkbox',checked:C.places.includes(s.id),onchange:e=>toggle('places',s.id,e.target.checked)}),' '+Q.name(s))));
    const where=[{k:'scene',t:'ref',kind:'scene',label:'Scene',none:'(no clue placed)'},{k:'prop',t:'text',label:'Inside/on prop (optional)',ph:'e.g. Cigar humidor'},{k:'x',t:'number',label:'x'},{k:'y',t:'number',label:'y (blank = floor)'}];
    const lists=buildForm([
      {t:'group',label:`Murder rooms (${C.rooms.length}) — where the body can be found`,open:true,fields:[{k:'rooms',t:'list',label:'',item:()=>({id:uid('cr'),scene:'',x:480,y:''}),fields:where.filter(f=>f.k!=='prop').map(f=>f.k==='scene'?{...f,none:'(choose)'}:f)}]},
      {t:'group',label:`Motives (${C.motives.length}) — real for the murderer, red herrings for the innocent`,open:true,fields:[{k:'motives',t:'list',label:'',item:()=>({id:uid('cm'),who:'',vs:'',n:'',scene:'',prop:'',x:480,y:'',name:'',look:''}),fields:[
        {k:'who',t:'ref',kind:'character',label:'Who has it',none:'(choose)'},{k:'vs',t:'ref',kind:'character',label:'Against',none:'(any victim)'},{k:'n',t:'text',label:'Motive',ph:'Inheritance'},
        {t:'group',label:'Clue',open:true,fields:[...where,{k:'name',t:'text',label:'Hotspot name',ph:'Torn letter'},{k:'look',t:'textarea',rows:2,label:'Look text (logged in the notebook)',ph:'A letter: the Colonel was about to change his will...'}]}]}]},
      {t:'group',label:`Means (${C.means.length}) — murder weapons`,open:true,fields:[{k:'means',t:'list',label:'',item:()=>({id:uid('cw'),n:'',cause:'blunt',item:'',scene:'',prop:'',x:480,y:'',name:'',look:''}),fields:[
        {k:'n',t:'text',label:'Means',ph:'Candlestick'},{k:'cause',t:'select',label:'Cause of death (body description)',opts:CASE_CAUSES},{k:'item',t:'ref',kind:'item',label:'Item when taken',none:'(cannot be taken)'},
        {t:'group',label:'Where it is found',open:true,fields:[...where,{k:'name',t:'text',label:'Hotspot name (blank = the means)'},{k:'look',t:'textarea',rows:2,label:'Look text',ph:'Blood on the base of the candlestick.'}]}]}]},
      {t:'group',label:`Fixed stories (${C.stories.length}) — blank fields are random`,open:true,fields:[{k:'stories',t:'list',label:'',item:()=>({id:uid('cs'),n:'',victim:'',killer:'',motive:'',means:'',room:''}),fields:[
        {k:'n',t:'text',label:'Title',ph:'The Colonel\'s Last Will'},{k:'victim',t:'ref',kind:'character',label:'Victim',none:'(random)'},{k:'killer',t:'ref',kind:'character',label:'Murderer',none:'(random)'},
        {k:'motive',t:'select',label:'Motive',opts:[['','(random)'],...C.motives.map(m=>[m.id,nm(m.who)+': '+(m.n||'?')])]},
        {k:'means',t:'select',label:'Means',opts:[['','(random)'],...C.means.map(m=>[m.id,m.n||'?'])]},
        {k:'room',t:'select',label:'Room',opts:[['','(random)'],...C.rooms.map(r=>[r.id,nm(r.scene)])]}]}]}],
      C,{tag:'case.',node:null,onChange:onCh});
    el.append(h('div',{class:'page'},h('h2',{},'🔎 Case'),
      h('p',{class:'muted'},'Every playthrough draws one victim, murderer, motive, means and murder room from this pool (or from a fixed story). The victim is removed from the evening, the body appears in the murder room, the weapon and motive clues are placed, and every suspect gets an alibi. Innocents with a motive always have someone to vouch for them — so the murderer is the one suspect with both a motive and no alibi. Clues and alibis go into the notebook (N). Text can use {victim}, {killer}, {room}, {means} and {motive}.'),
      h('div',{class:'tlcols'},h('div',{class:'card'},h('h3',{},'Setup'),setup,h('h3',{},'More murders'),moreForm,h('div',{class:'muted'},'Who can be a target (all ticked = any innocent suspect):'),targets,h('h3',{},'Chase and flee'),chaseForm,h('h3',{},'Alibi places (none ticked = every scene)'),places),
        h('div',{class:'card'},h('h3',{},'Cast'),cast,detMatrix(C,npcs),relMatrix(C,npcs))),
      h('div',{class:'tlcols'},h('div',{class:'card'},lists),prev())));wireNav(el)},
  flags(el){const X=scanProject(),q=(App.filter||'').toLowerCase();
    const rows=Object.entries(X.flags).filter(([k])=>!q||k.toLowerCase().includes(q)).sort((a,b)=>a[0].localeCompare(b[0]));
    for(const k of Object.keys(P.flags))if(!X.flags[k]&&(!q||k.includes(q)))rows.push([k,{}]);
    el.append(h('div',{class:'page'},h('h2',{},'🚩 Flags'),
      h('p',{class:'muted'},'Flags are the game\'s memory (S.f). They are set by actions and checked by conditions. Automatic flags (got_, opn_, unl_) come from pickups, containers and locks; q_<quest> holds quest state (1 active, 2 done).'),
      h('div',{class:'btnrow'},h('input',{type:'search',placeholder:'Filter…',value:App.filter||'',oninput:e=>{App.filter=e.target.value;App.show()}}),
        h('button',{class:'btn',onclick:()=>{const k=prompt('New flag name');if(k){History.checkpoint();P.flags[k.replace(/[^a-zA-Z0-9_]/g,'_')]='';App.touch(true);App.show()}}},'+ flag')),
      h('table',{class:'grid'},h('tr',{},h('th',{},'Flag'),h('th',{},'Description'),h('th',{},'Set by'),h('th',{},'Checked by')),
        rows.map(([k,o])=>{const w=[...(o.writes||[]),...(o.auto||[]).map(a=>({...a,label:'auto: '+a.label}))],r=o.reads||[];
          return h('tr',{class:r.length&&!w.length?'bad':''},h('td',{class:'mono'},k),
            h('td',{},h('input',{type:'text',value:P.flags[k]||'',placeholder:'what does it mean?',oninput:e=>{History.checkpoint('flag'+k);P.flags[k]=e.target.value;App.touch(false)}})),
            h('td',{html:Info.locs(w,'⚠ never set')}),h('td',{html:Info.locs(r,'—')}))}))));wireNav(el)},

  strings(el){const m=collectStrings(),q=(App.filter||'').toLowerCase(),miss=App.onlyMissing;let done=0;
    for(const k of m.keys())if(P.strings[k])done++;
    const rows=[...m].filter(([t])=>(!q||t.toLowerCase().includes(q)||(P.strings[t]||'').toLowerCase().includes(q))&&(!miss||!P.strings[t]));
    el.append(h('div',{class:'page'},h('h2',{},'🌐 Strings & translation'),
      h('p',{class:'muted'},`${m.size} strings · ${done} translated to Swedish (${m.size?Math.round(done*100/m.size):0}%). The game switches language with F2. Item and scene Swedish names on their cards are used too.`),
      h('div',{class:'btnrow'},h('input',{type:'search',placeholder:'Filter…',value:App.filter||'',oninput:e=>{App.filter=e.target.value;App.show()}}),
        h('label',{class:'check'},h('input',{type:'checkbox',checked:!!miss,onchange:e=>{App.onlyMissing=e.target.checked;App.show()}}),' untranslated only'),
        h('button',{class:'btn',onclick:()=>download(Export.folder()+'-strings.csv','\ufeffenglish,swedish,where\n'+[...m].map(([t,w])=>[t,P.strings[t]||'',w[0].label].map(csvCell).join(',')).join('\n'),'text/csv')},'⬇ CSV'),
        h('button',{class:'btn',onclick:async()=>{const t=await pickFile('.csv,text/csv','text');if(!t)return;History.checkpoint();let n=0;
          for(const r of parseCsv(t.replace(/^\ufeff/,'')).slice(1))if(r[0]&&r[1]){P.strings[r[0]]=r[1];n++}App.touch(true);App.show();toastMsg(`Imported ${n} translations`)}},'⬆ Import CSV')),
      h('table',{class:'grid'},h('tr',{},h('th',{},'English'),h('th',{},'Swedish'),h('th',{},'Where')),
        rows.slice(0,600).map(([t,w])=>h('tr',{},h('td',{},t),
          h('td',{},h('textarea',{rows:1,placeholder:'—',oninput:e=>{History.checkpoint('str'+t);if(e.target.value)P.strings[t]=e.target.value;else delete P.strings[t];App.touch(false)}},P.strings[t]||'')),
          h('td',{html:Info.locs(w.slice(0,3),'')}))),
        rows.length>600?h('tr',{},h('td',{colspan:3,class:'muted'},`…${rows.length-600} more — use the filter.`)):null)));wireNav(el)},

  problems(el){const list=validate(),ic={error:'⛔',warn:'⚠️',info:'ℹ️'};
    const c=s=>list.filter(x=>x.sev===s).length;
    el.append(h('div',{class:'page'},h('h2',{},'⚠️ Problems'),
      h('p',{class:'muted'},`${c('error')} errors · ${c('warn')} warnings · ${c('info')} notes. Click a row to jump there.`),
      list.length?h('div',{class:'problems'},list.map(p=>h('a',{class:'prob '+p.sev,'data-nav':JSON.stringify(p.nav)},h('span',{},ic[p.sev]),h('span',{},p.msg))))
        :h('div',{class:'card'},'✅ No problems found.')));wireNav(el)},

  play(el){const sc=Q.all('scene');
    const frame=h('iframe',{class:'playframe',title:'Playtest'}),dbg=h('div',{class:'dbg'},h('div',{class:'muted'},'Press a run button.'));
    const sel=h('select',{},h('option',{value:''},'(start scene + opening)'),sc.map(s=>h('option',{value:Q.key(s),selected:Q.key(s)===App.playScene},Q.name(s))));
    const run=skip=>{App.playScene=sel.value;const c=compileProject('play');
      const send=e=>{if(e.source!==frame.contentWindow||!e.data||!e.data.pcPlay)return;const m=e.data;
        if(m.type==='ready')frame.contentWindow.postMessage({cmd:'run',gameId:P.meta.id||'starter',code:c.code,opts:{skip,scene:skip?sel.value:'',x:480}},'*');
        else if(m.type==='state')this.renderDbg(dbg,m,frame);
        else if(m.type==='error'){dbg.prepend(h('div',{class:'prob error'},'⛔ '+m.msg))}};
      if(App._playListener)removeEventListener('message',App._playListener);App._playListener=send;addEventListener('message',send);
      frame.src='playtest.html?'+Date.now();if(c.warn.length)toastMsg('Warnings: '+c.warn.slice(0,3).join('; '),5000)};
    el.append(h('div',{class:'playwrap'},
      h('div',{class:'stools'},h('button',{class:'btn primary',onclick:()=>run(false)},'▶ Run with title screen'),h('button',{class:'btn',onclick:()=>run(true)},'⏩ Run from'),sel,
        h('span',{class:'muted'},'Runs the real engine from ../engine. Esc = in-game menu, F2 = language.')),
      h('div',{class:'playbody'},h('div',{class:'pframe'},frame),dbg)));
    if(App.autoRun){App.autoRun=false;run(!P.neonRain)}},
  renderDbg(dbg,m,frame){const ex=js=>frame.contentWindow.postMessage({cmd:'eval',js},'*');
    const sig=JSON.stringify(m),ae=document.activeElement;if(dbg._sig===sig||dbg.contains(ae)&&/INPUT|SELECT/.test(ae.tagName))return;dbg._sig=sig;
    const qs=Q.all('quest').map(q=>[q,m.f['q_'+Q.key(q)]||0]);
    const errs=$$('.prob',dbg);dbg.innerHTML='';errs.forEach(e=>dbg.append(e));
    dbg.append(h('h4',{},'Scene'),h('div',{class:'mono'},m.scene+' · '+m.mode),
      h('h4',{},'Inventory'),h('div',{},m.inv.length?m.inv.map(i=>h('span',{class:'chip'},i,h('a',{onclick:()=>ex(`drop(${J(i)})`)},' ✕'))):h('span',{class:'muted'},'empty')),
      h('select',{onchange:e=>{if(e.target.value)ex(`add(${J(e.target.value)})`)}},h('option',{value:''},'+ give item…'),Q.all('item').map(i=>h('option',{value:Q.key(i)},Q.name(i)))),
      h('h4',{},'Quests'),h('div',{},qs.length?qs.map(([q,s])=>h('div',{},['○','◐','●'][s]+' '+Q.name(q))):h('span',{class:'muted'},'none')),
      h('h4',{},'Flags'),h('div',{class:'flags'},Object.entries(m.f).map(([k,v])=>h('div',{class:'mono'},`${k} = ${JSON.stringify(v)}`,h('a',{onclick:()=>ex(`delete S.f[${J(k)}]`)},' ✕')))),
      h('input',{type:'text',class:'mono',placeholder:'set flag…',onkeydown:e=>{if(e.key==='Enter'&&e.target.value){ex(`S.f[${J(e.target.value)}]=1`);e.target.value=''}}}),
      h('h4',{},'Teleport'),h('select',{onchange:e=>{if(e.target.value)ex(`go(${J(e.target.value)},480)`)}},h('option',{value:''},'go to scene…'),Q.all('scene').map(s=>h('option',{value:Q.key(s)},Q.name(s)))))},
};

// ---- Case helpers ----
// Detective × NPC rapport (engine/det.js rules). Below 0 the NPC refuses to give an alibi unless the detective has authority.
function detMatrix(C,npcs){const D=detData();if(!D)return h('p',{class:'muted'},'Detective profile off — give the player character(s) a gender to compare how each suspect treats them.');
  const rows=C.suspects.length?npcs.filter(c=>C.suspects.includes(c.id)):npcs;
  return h('div',{},h('h3',{},'Detectives × suspects (attitude, rapport)'),h('table',{class:'grid'},h('tr',{},h('th',{},''),D.list.map(d=>h('th',{},(d.g==='f'?'♀ ':'♂ ')+d.n))),
    rows.map(c=>h('tr',{},h('td',{},h('a',{class:'loc','data-nav':JSON.stringify({sheet:Q.sheetOf(c.id).id,node:c.id})},Q.name(c))),D.list.map(d=>{const a=detAttitude(D,d.k,c.id),r=detRapport(D,d.k,c.id),au=detHas(d,'authority');
      return h('td',{title:r<0?(au?'Unwilling, but authority makes them talk':'Refuses to talk'):''},`${ATT_ICON[a]||''} ${a} `,h('b',{style:{color:r<0?(au?'#facc15':'#f87171'):r>0?'#4ade80':''}},(r>0?'+':'')+r))})))),
    h('p',{class:'muted'},'Red = refuses to talk (no alibi); yellow = unwilling, but authority makes them talk. 😍 attracted NPCs drop a tip; 💋 seductive ones lure the detective away and, if guilty, lie about their alibi.'))}
// Who trusts whom (engine/rel.js rules). Row trusts column; ≥2 vouches, ≤−2 accuses, <0 against the victim becomes a red-herring motive.
function relMatrix(C,npcs){const R=relData();if(!R.e.length&&!R.sec.length)return h('p',{class:'muted'},'Relations off — connect characters on the Cast board (and give them secrets) to make NPCs vouch for and accuse each other.');
  const rows=C.suspects.length?npcs.filter(c=>C.suspects.includes(c.id)):npcs,col=t=>t<0?'#f87171':t>0?'#4ade80':'';
  return h('div',{},h('h3',{},'Trust between suspects'),h('table',{class:'grid'},h('tr',{},h('th',{},'trusts →'),rows.map(c=>h('th',{},Q.name(c)))),
    rows.map(a=>h('tr',{},h('td',{},Q.name(a)),rows.map(b=>{if(a===b)return h('td',{},'');const t=relTrust(R,a.id,b.id);
      return h('td',{title:t<0?relMotive(R,a.id,b.id)||'':''},h('b',{style:{color:col(t)}},t?(t>0?'+':'')+t:'·'))})))),
    h('p',{class:'muted'},`${R.sec.length} secret${R.sec.length===1?'':'s'}. Trust ≥ +2: the NPC vouches for them; ≤ −2: accuses them. Negative trust toward the victim gives an innocent suspect a motive.`))}
// The case in the generator's format, with node ids instead of engine keys (caseGen only compares ids).
function caseData(C){C=C||P.meta.case;const ok=id=>!!Q.node(id),sus=C.suspects.filter(ok);
  return{sus,vic:(C.victims.length?C.victims:C.suspects).filter(ok),places:C.places.filter(ok),
    rooms:C.rooms.filter(r=>ok(r.scene)).map(r=>({id:r.id,s:r.scene,x:+r.x||480,y:r.y})),
    mo:C.motives.filter(m=>ok(m.who)).map(m=>({...m,vs:ok(m.vs)?m.vs:''})),me:C.means.map(w=>({...w})),
    st:C.stories.map(s=>({n:s.n,v:ok(s.victim)?s.victim:'',k:ok(s.killer)?s.killer:'',m:s.motive||'',w:s.means||'',r:s.room||''}))}}
function caseStats(D,story,n){const seen=new Map();let fail=0;
  for(let i=0;i<n;i++){const g=caseGen(D,'s'+i,story);if(!g){fail++;continue}const k=[g.v,g.k,g.m,g.w,g.r].join('|');seen.set(k,(seen.get(k)||0)+1)}
  return{distinct:seen.size,fail,combos:caseCombos(D,story!=null&&story>=0?D.st[story]:null).length}}
function casePreview(C,nm){const D=caseData(C);if(!D.places.length)D.places=Q.all('scene').map(s=>s.id);
  const seed=App.caseSeed??(C.seed||'1920'),story=App.caseStory??-1,si=story>=0&&D.st[story]?story:-1;
  const g=caseGen(D,seed,si,relData()),mo=id=>C.motives.find(m=>m.id===id)||{},me=id=>C.means.find(m=>m.id===id)||{};
  const ctl=h('div',{class:'btnrow'},h('input',{type:'text',class:'mono xin',value:seed,title:'Seed',onchange:e=>{App.caseSeed=e.target.value;App.show()}}),
    h('select',{onchange:e=>{App.caseStory=+e.target.value;App.show()}},h('option',{value:-1},'(whole pool)'),D.st.map((s,i)=>h('option',{value:i,selected:i===si},s.n||'Story '+(i+1)))),
    h('button',{class:'btn',onclick:()=>{App.caseSeed=String(Math.random()*1e6|0);App.show()}},'🎲 Roll'));
  const out=[h('h3',{},'Generator preview'),ctl];
  if(!g)out.push(h('div',{class:'prob error'},'⛔ No valid case: needs a victim, a different suspect with a motive against them, a means and a murder room.'));
  else{const al=Object.entries(g.al).map(([k,a])=>h('tr',{},h('td',{},nm(k)+(k===g.k?' 🗡':'')+(g.her[k]?' ❓':'')),
      h('td',{},nm(a.s)),h('td',{},a.alone?'alone':a.staff?'the staff vouch':'with '+a.w.map(nm).join(', ')),h('td',{class:'muted'},k===g.k?(mo(g.m).n||''):g.her[k]?(String(g.her[k]).slice(0,4)==='rel:'?g.her[k].slice(4)+' (from relations)':(mo(g.her[k]).n||'')+' (red herring)'):'')));
    out.push(h('div',{class:'casesol'},h('div',{},'💀 ',h('b',{},nm(g.v)),' is found in the ',h('b',{},nm(g.s))),
      h('div',{},'🗡 ',h('b',{},nm(g.k)),' did it — motive: ',h('b',{},mo(g.m).n||'?'),', means: ',h('b',{},me(g.w).n||'?'),' (',(CASE_CAUSES.find(c=>c[0]===me(g.w).cause)||['','?'])[1],')')),
      h('table',{class:'grid'},h('tr',{},h('th',{},'Suspect'),h('th',{},'Alibi place'),h('th',{},'Alibi'),h('th',{},'Motive')),al))}
  const st=caseStats(D,si,300);
  out.push(h('h3',{},'Variety'),h('p',{class:si<0&&st.distinct<3?'prob warn':'muted'},`${st.combos} possible combinations · ${st.distinct} different cases in 300 seeded games${st.fail?` · ⛔ ${st.fail} failed`:''}.`));
  return out}

// ---- Timeline helpers ----
function doorGraph(){const g={};for(const s of Q.all('scene'))g[s.id]=[...new Set((s.data.hotspots||[]).filter(x=>x.type==='door'&&x.exit&&Q.node(x.exit.scene)).map(x=>x.exit.scene))];return g}
function hops(g,a,b){if(a===b)return 0;const seen=new Set([a]);let fr=[a],d=0;while(fr.length){d++;const nx=[];for(const s of fr)for(const n of g[s]||[]){if(n===b)return d;if(!seen.has(n)){seen.add(n);nx.push(n)}}fr=nx}return null}
// Rough schedule of an agenda (ignores waits for privacy and avoided characters).
function tlPlan(c){const C=P.meta.clock,ag=c.data.agenda,g=doorGraph(),st=hm(C.start)??1080,trv=+C.travel||0;let t=st,sc=ag.scene;const out=[];
  for(const s of ag.steps){const at=hm(s.at,C.start);if(at!=null)t=Math.max(t,at);const t0=t;let bad='';
    if(s.t==='goto'){const n=s.scene?hops(g,sc,s.scene):0;if(n==null)bad='no door path';t+=(n||0)*trv+1;if(s.scene)sc=s.scene}
    else if(s.t==='wait')t+=+s.m||0;else if(s.t==='say')t+=s.private?3:1;
    out.push({s,t0,t1:t,sc,bad})}
  return out}
function tlChart(npcs,redraw){const C=P.meta.clock,st=hm(C.start)??1080,plans=npcs.filter(c=>c.data.agenda.on).map(c=>[c,tlPlan(c)]);
  let en=hm(C.end,C.start);if(en==null||en<=st)en=Math.max(st+60,...plans.flatMap(([,p])=>p.map(b=>b.t1)));
  const span=en-st,pc=t=>Math.max(0,Math.min(100,(t-st)/span*100))+'%',hrs=[],step=span<=240?30:60;for(let t=Math.ceil(st/step)*step;t<=en;t+=step)hrs.push(t);
  const rows=[h('div',{class:'tlrow ruler'},h('div',{class:'tlname'}),h('div',{class:'tltrack'},hrs.map(t=>h('span',{class:'tick',style:{left:pc(t)}},fmtHM(t))),
    (C.acts||[]).map(a=>{const t=hm(a.at,C.start);return t==null?null:h('span',{class:'act'+((t-st)/span>.75?' r':''),style:{left:pc(t)},title:a.n},(t-st)/span>.75?(a.n||'')+' ▼':'▼ '+(a.n||''))})))];
  for(const c of npcs){const ag=c.data.agenda,on=ag.on,p=on?tlPlan(c):[];
    rows.push(h('div',{class:'tlrow'+(App.tlChar===c.id?' on':''),onclick:()=>{App.tlChar=c.id;redraw()}},
      h('div',{class:'tlname',style:{'--c':c.data.color}},h('b',{},Q.name(c)),h('span',{class:'muted'},on?(Q.name(Q.node(ag.scene))||'⚠ no start scene'):'static')),
      h('div',{class:'tltrack'},p.map(b=>{const T=STEP_TYPE[b.s.t],w=Math.max(.8,(b.t1-b.t0)/span*100);
        return h('div',{class:'tlb'+(App.tlStep===b.s.id?' sel':'')+(b.bad?' bad':''),style:{left:pc(b.t0),width:w+'%','--c':T.color},
          title:`${fmtHM(b.t0)} ${T.label} ${tlSummary(b.s)}${b.bad?' — '+b.bad:''}`,onclick:e=>{e.stopPropagation();App.tlChar=c.id;App.tlStep=b.s.id;redraw()}},tlSummary(b.s))}))))}
  return rows}
function tlSummary(s){if(s.t==='goto')return'→ '+(Q.name(Q.node(s.scene))||'?');if(s.t==='wait')return(+s.m||0)+' min';
  if(s.t==='say')return(s.private?'🤫 ':'')+'“'+(s.text||'').slice(0,40)+'”';return s.note||(s.acts||[]).map(a=>a.t).join(', ')||'…'}
function tlAgenda(c,onCh,redraw){const ag=c.data.agenda,sel=App.tlStep;
  const head=buildForm([{k:'on',t:'bool',label:`${Q.name(c)} follows an agenda (moves around on their own)`},
    {t:'group',label:'Starting place, look & talk',open:true,fields:[{k:'scene',t:'ref',kind:'scene',label:'Starts in scene'},{k:'x',t:'number',label:'x'},{k:'y',t:'number',label:'y (2D walk scenes)'},
      {k:'face',t:'select',label:'Facing',opts:[['-1','left'],['1','right']]},{k:'look',t:'textarea',label:'Look description',rows:2},{k:'conv',t:'sheetref',label:'Talk starts conversation'},
      {t:'info',html:()=>'With an agenda the character is no longer drawn from NPC hotspots — they are wherever their agenda has taken them.'}]}],
    ag,{tag:c.id+'ag.',node:c,onChange:onCh});
  const steps=h('div',{class:'steps'});
  ag.steps.forEach((s,i)=>{const T=STEP_TYPE[s.t]||STEP_TYPES[0],tag=c.id+'st'+i;
    const ch=(k,v,st)=>{History.checkpoint(tag+k);s[k]=v;onCh(st)};
    const num=(k,ph,ttl)=>h('input',{type:'number',class:'xin',placeholder:ph,title:ttl||ph,value:s[k]??'',oninput:e=>ch(k,e.target.value===''?'':+e.target.value)});
    const body=[];
    if(s.t==='goto')body.push(refSelect('scene',s.scene,x=>ch('scene',x,true),'(scene)'),num('x','x'),num('y','y','y (2D walk scenes)'),
      h('label',{class:'muted'},'avoid'),refSelect('character',s.avoid,x=>ch('avoid',x,true),'(nobody)'));
    if(s.t==='wait')body.push(num('m','min','minutes'),h('span',{class:'muted'},'minutes'));
    if(s.t==='say')body.push(h('textarea',{rows:1,placeholder:'What is said (ambient line — logged when witnessed)',oninput:e=>ch('text',e.target.value)},s.text||''),
      h('label',{class:'check',title:'Waits (up to the patience) until the player is in another room or hiding; heard only by eavesdropping'},h('input',{type:'checkbox',checked:!!s.private,onchange:e=>ch('private',e.target.checked,true)}),' private'),
      s.private?num('m','wait','patience in minutes'):null);
    if(s.t==='act')body.push(actsEditor(s.acts,x=>{s.acts=x;onCh(true)},tag+'a'),h('input',{type:'text',placeholder:'witness note, e.g. "Mona slipped something into the drink."',value:s.note||'',oninput:e=>ch('note',e.target.value)}));
    steps.append(h('div',{class:'step'+(sel===s.id?' sel':''),style:{'--c':T.color},onclick:()=>{if(App.tlStep!==s.id){App.tlStep=s.id;$$('.step.sel',steps).forEach(x=>x.classList.remove('sel'));steps.children[i].classList.add('sel')}}},
      h('div',{class:'shead'},h('b',{},(i+1)+'.'),h('select',{onchange:e=>{History.checkpoint();s.t=e.target.value;onCh(true)}},STEP_TYPES.map(o=>h('option',{value:o.t,selected:o.t===s.t},o.label))),
        h('label',{class:'muted'},'not before'),h('input',{type:'text',class:'mono xin',placeholder:'—',value:s.at||'',title:'HH:MM — the step waits until then',oninput:e=>ch('at',e.target.value.replace(/[^0-9:]/g,''))}),
        h('span',{class:'grow'}),
        h('button',{class:'mini',title:'Move up',onclick:()=>{if(!i)return;History.checkpoint();[ag.steps[i-1],ag.steps[i]]=[ag.steps[i],ag.steps[i-1]];onCh(true)}},'↑'),
        h('button',{class:'mini',title:'Duplicate',onclick:()=>{History.checkpoint();ag.steps.splice(i+1,0,{...JSON.parse(JSON.stringify(s)),id:uid('st')});onCh(true)}},'⧉'),
        h('button',{class:'mini danger',title:'Remove',onclick:()=>{History.checkpoint();ag.steps.splice(i,1);onCh(true)}},'✕')),
      h('div',{class:'sbody'},...body),
      h('div',{class:'scond'},h('span',{class:'muted'},'only if'),condEditor(s.cond,()=>onCh(true),tag+'c'))))});
  return h('div',{},h('h3',{style:{color:c.data.color}},'🕰️ '+Q.name(c)+' — agenda'),head,
    ag.on?h('div',{},h('h4',{},'Steps (done in order)'),steps,h('div',{class:'btnrow'},STEP_TYPES.map(o=>h('button',{class:'btn',onclick:()=>{History.checkpoint();const n=newStep(o.t);
      const last=[...ag.steps].reverse().find(x=>x.t==='goto');if(o.t==='goto'&&!last)n.scene=ag.scene;ag.steps.push(n);App.tlStep=n.id;onCh(true)}},'+ '+o.label)))):null)}
