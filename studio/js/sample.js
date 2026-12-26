// Built-in sample project: a tiny four-scene mystery that exercises every board (no images needed).
'use strict';
function buildSample(){
  const p=newProject();p.sheets=[];
  Object.assign(p.meta,{id:'sample-quest',title:'The Ledger',titleSv:'Liggaren',city:'RAINPORT',endText:'You got out with the ledger. THE END',startX:700,startY:780});
  const S={};const sheet=(board,name,owner)=>{const s=newSheet(board,name,owner);p.sheets.push(s);return s};
  const N=(s,kind,x,y,data,extra)=>{const n={id:uid('n'),kind,x,y,data:{...KINDS[kind].init(),...data},...extra};s.nodes.push(n);return n};
  const E=(s,a,fp,b,data)=>s.edges.push({id:uid('e'),from:a.id,fp,to:b.id,data:{...(EDGE_INIT[s.board]?EDGE_INIT[s.board]():{}),...data}});
  const R=(text,who,acts,cond)=>[{cond:cond||[],who:who||'',text,acts:acts||[]}];

  // ---- cast ----
  const cast=sheet('cast','Cast');
  const kai=N(cast,'character',80,80,{name:'Kai',key:'kai',isPlayer:true,color:'#ffd27a',role:'Ex-courier, protagonist',age:'31',height:150,
    traits:['stubborn','dry humour','owes money'],perks:[{name:'Quick hands',desc:'Can take small things unnoticed'},{name:'Street smart',desc:'Extra dialogue options with locals'}],
    backstory:'Used to run packages for the Night Market until a delivery went missing.',goals:'Clear their name and leave Rainport.',fears:'Being stuck in this city forever.',
    secret:'Kai opened the missing package.',voice:'Short sentences. Deflects with jokes.'});
  const mona=N(cast,'character',420,60,{name:'Mona',key:'mona',color:'#f9a8d4',role:'Bartender, informant',age:'48',height:146,
    traits:['wary','protective','sharp'],perks:[{name:'Knows everyone',desc:'Points the player to the next lead'}],
    backstory:'Runs the Blue Hour bar. Keeps the Market\'s books in the back office — and hates it.',goals:'Get the ledger out of her bar.',fears:'The Market finding out she talks.',
    voice:'Calls everyone "kid". Answers questions with questions.'});
  const vic=N(cast,'character',420,330,{name:'Vic',key:'vic',color:'#94a3b8',role:'Market collector',age:'40',height:158,traits:['patient','cold'],
    backstory:'Collects what the Night Market is owed. Tonight he is collecting the ledger.',goals:'Make sure Mona hands over the books.',voice:'Polite. Never raises his voice.'});
  const market=N(cast,'faction',260,330,{name:'Night Market',color:'#a78bfa',desc:'The syndicate that runs the docks after dark.'});
  E(cast,kai,'rel',mona,{type:'friend',label:'old regular'});E(cast,mona,'rel',market,{type:'employer',label:'pays her rent'});E(cast,kai,'rel',market,{type:'owes',label:'a missing package'});E(cast,vic,'rel',market,{type:'member of',label:'collector'});
  N(cast,'note',640,80,{text:'Cast board: drag from a "relation →" port to another card to add a relationship. Double-click a character to edit their animation states.'});

  // ---- items ----
  const items=sheet('items','Items');
  const card=N(items,'item',60,60,{name:'Keycard',key:'keycard',nameSv:'Nyckelkort',look:'A greasy office keycard with Mona\'s initials.',cat:'key'});
  const tape=N(items,'item',60,240,{name:'Duct tape',key:'tape',nameSv:'Silvertejp',look:'Half a roll. Fixes anything.',cat:'tool'});
  const torn=N(items,'item',60,400,{name:'Torn note',key:'torn',nameSv:'Riven lapp',look:'Two halves of a note. Numbers on both.',cat:'clue'});
  const note=N(items,'item',560,320,{name:'Safe code',key:'code',nameSv:'Kassaskåpskod',look:'Taped together it reads: 0-4-1-7.',cat:'clue'});
  const ledger=N(items,'item',560,80,{name:'Ledger',key:'ledger',nameSv:'Liggare',look:'Every debt in the Market. Including mine.',cat:'quest'});
  const rc=N(items,'recipe',300,300,{text:'I tape the halves together. A code: 0-4-1-7.',consume:true});
  E(items,tape,'combine',rc);E(items,torn,'combine',rc);E(items,rc,'result',note);

  // ---- world ----
  const world=sheet('world','World map');
  const fr=N(world,'frame',20,10,{title:'Act 1 — Docks',color:'#1e293b'},{w:1200,h:360});
  const harbour=N(world,'scene',60,80,{name:'Harbour front',key:'harbour',nameSv:'Hamnen',color:'#22324a',rain:true,
    world:[1920,960],cam:{type:'wide',z:.6,follow:true,intro:'pan',dur:4,caption:true},persp:true,depth:[420,.75,940,1.5],
    notes:'Wide-angle exterior intro. 2D walking: plaza, stairs up to the hotel terrace, a canal to swim/dive in (stay under too long and you drown), a fire-escape ladder, an open manhole (you drop in from above) and a deadly delivery lane.'});
  const street=N(world,'scene',360,80,{name:'Rainy street',key:'street',nameSv:'Regnig gata',color:'#1f2a44',rain:true,refl:.18,tint:'rgba(14,22,34,.5)',dark:.8,lights:[{x:700,c:'rgba(120,200,255,.5)'}],
    notes:'Start here. The bar door is the only way on.'});
  const bar=N(world,'scene',660,80,{name:'Blue Hour bar',key:'bar',nameSv:'Baren Blå timmen',color:'#3a2440',lights:[{x:300,c:'rgba(255,180,120,.55)'}]});
  const office=N(world,'scene',960,80,{name:'Back office',key:'office',nameSv:'Kontoret',color:'#2b2b22',dark:.7});
  N(world,'note',60,400,{text:'World board: each card is a scene. Drag from "exit →" to another scene to create a door. Double-click to place hotspots.'});
  p.meta.startScene=harbour.id;
  {const A=newArea,d=harbour.data;
    d.walk=[{...A('floor',[80,700,1840,700,1900,940,20,940]),name:'Plaza'},{...A('water',[100,800,580,800,600,940,80,940]),name:'Canal'},
      {...A('deep',[220,860,460,860,470,940,210,940]),name:'Deep canal',kill:'drown',ks:8},{...A('stairs',[860,520,1060,520,1080,705,840,705]),name:'Hotel steps'},
      {...A('floor',[600,440,1320,440,1320,525,600,525]),name:'Terrace'},{...A('floor',[1640,400,1800,400,1800,450,1640,450]),name:'Fire escape',sc:.75},
      {...A('hole',[1380,800,1480,800,1490,850,1370,850]),name:'Open manhole',cond:[{t:'noflag',v:'manhole_closed'}],x:1430,y:900,
        on:R('Ow. Note to self: watch the manholes.')},
      {...A('floor',[1560,890,1900,890,1900,940,1590,940]),name:'Delivery lane',kill:'car',kt:'A delivery van comes round the corner. You never see it.'}];
    d.links=[{id:uid('l'),t:'ladder',a:[1720,730],b:[1720,430]}]}

  // ---- dialogue ----
  const dlgMona=sheet('dialogue','Talk to Mona',mona.id),dlgOpen=sheet('dialogue','Opening');
  {const s=dlgOpen,st=N(s,'start',40,80),l=N(s,'line',240,60,{who:kai.id,text:'Three days of rain. Three days since the package went missing.\nMona will know something. She always does.'});E(s,st,'next',l);p.meta.opening=s.id}
  {const s=dlgMona,st=N(s,'start',20,160),hi=N(s,'line',200,140,{who:mona.id,text:'Rough night, kid?'});
    const ch=N(s,'choice',480,120,{who:mona.id,opts:[{id:'o_office',text:'What\'s in the back office?',cond:[],once:false},{id:'o_drink',text:'Anything good on tap?',cond:[],once:true},
      {id:'o_ledger',text:'I found the ledger.',cond:[{t:'has',v:ledger.id}],once:false},{id:'o_bye',text:'See you, Mona.',cond:[],once:false}]});
    const br=N(s,'branch',820,20,{cond:[{t:'qnot',v:''}]});
    const ask=N(s,'line',1100,-60,{who:mona.id,text:'The Market\'s books. If you want them gone, take them.\nThe code\'s on a note I tore up. Bins outside, maybe.'});
    const give=N(s,'action',1400,-60,{acts:[{t:'give',v:card.id},{t:'qstart',v:''}]});
    const again=N(s,'line',1100,120,{who:mona.id,text:'You have the card. Go on, before I change my mind.'});
    const drink=N(s,'line',820,240,{who:mona.id,text:'Rain water and regret. Same as always.'});
    const thx=N(s,'line',820,380,{who:mona.id,text:'You actually did it. Get out of town, kid. Now.'});
    const done=N(s,'action',1100,380,{acts:[{t:'remove',v:ledger.id},{t:'qdone',v:''},{t:'set',v:'mona_thanked'}]});
    const end=N(s,'end',1400,380);
    E(s,st,'next',hi);E(s,hi,'next',ch);E(s,ch,'o_office',br);E(s,br,'yes',ask);E(s,ask,'next',give);E(s,br,'no',again);
    E(s,ch,'o_drink',drink);E(s,ch,'o_ledger',thx);E(s,thx,'next',done);E(s,done,'next',end);
    S.br=br;S.give=give;S.done=done}

  // ---- quests ----
  const qs=sheet('quests','Main quest line');
  const q1=N(qs,'quest',60,80,{name:'The Market\'s ledger',key:'ledger_q',desc:'Mona wants the Market\'s ledger out of her bar.',giver:mona.id,where:office.id,
    objectives:[{text:'Find the safe code'},{text:'Open the office safe'},{text:'Bring the ledger to Mona'}]});
  const q2=N(qs,'quest',420,80,{name:'Leave Rainport',key:'leave',desc:'Catch the night bus out of town.',where:street.id,objectives:[{text:'Take the bus at the stop'}]});
  E(qs,q1,'unlocks',q2);
  S.br.data.cond=[{t:'qnot',v:q1.id}];S.give.data.acts[1].v=q1.id;S.done.data.acts[1].v=q1.id;

  // ---- hotspots ----
  const H=newHotspot;
  harbour.data.hotspots=[
    H('door',{name:'Grand Hotel',r:[900,300,120,145],wy:480,look:R('The Grand Hotel. Through it is the shortcut to the old town.'),exit:{scene:street.id,x:120,y:'',cond:[],blocked:'',key:'',keyText:''}}),
    H('prop',{name:'Hotel facade',r:[500,60,920,230],wy:500,look:R('Twelve floors of peeling glamour. Half the windows are dark.')}),
    H('prop',{name:'Fire escape',r:[1640,250,160,150],wy:430,look:R('A rusty fire escape. Great view of the harbour from up here.')}),
    H('interactable',{name:'Manhole cover',r:[1500,860,70,30],look:R('A manhole cover. Somebody left the hole open.'),
      use:[{cond:[{t:'noflag',v:'manhole_closed'}],who:'',text:'I slide the cover back over the hole.',acts:[{t:'set',v:'manhole_closed'}]},{cond:[],who:'',text:'Closed. Safer that way.',acts:[]}]}),
  ];
  street.data.hotspots=[
    H('door',{name:'Harbour',r:[0,150,60,260],look:R('Back to the harbour front.'),exit:{scene:harbour.id,x:960,y:480,cond:[],blocked:'',key:'',keyText:''}}),
    H('door',{name:'Bar door',r:[600,180,110,230],look:R('Blue Hour. Mona\'s place.'),exit:{scene:bar.id,x:160,cond:[],blocked:'',key:'',keyText:''}}),
    H('pickup',{name:'Duct tape',r:[150,380,60,40],look:R('Someone dropped a roll of tape.'),pick:{item:tape.id,text:'Always useful.',keep:false}}),
    H('container',{name:'Bins',r:[320,320,130,110],look:R('Overflowing bins. Smells like a lead.'),box:{items:[{item:torn.id}],key:'',cond:[{t:'qactive',v:q1.id}],
      lockedText:'I\'m not digging through trash for no reason.',openText:'Under the cans: two halves of a note.',emptyText:'Just trash now.',consume:false}}),
    H('interactable',{name:'Live cable',r:[470,90,90,60],look:R('A snapped power cable, sparking in the rain.'),
      use:[{cond:[],who:'',text:'How bad can it be?',acts:[{t:'die',v:'burn',text:'Electrocuted. Should have read the warning sign.'}]}]}),
    H('interactable',{name:'Bus stop',r:[820,160,80,250],look:R('The night bus. My ticket out.'),
      use:[{cond:[{t:'qdone',v:q1.id}],who:'',text:'Time to go.',acts:[{t:'qdone',v:q2.id},{t:'end',v:''}]},{cond:[],who:'',text:'Not yet. I can\'t leave with a debt hanging over me.',acts:[]}]}),
    H('interactable',{name:'Bar window',r:[720,200,80,90],look:R('Steamed-up glass. I can just see inside.'),use:R('I wipe the glass and watch.','',[{t:'peek',v:bar.id}])}),
    H('prop',{name:'Neon sign',r:[40,40,240,90],look:R('Half the letters are dead. "OPE".'),take:R('It\'s bolted to the wall.')}),
  ];
  bar.data.hotspots=[
    H('door',{name:'Street',r:[20,160,100,250],exit:{scene:street.id,x:540,cond:[],blocked:'',key:'',keyText:''}}),
    H('door',{name:'Office door',r:[820,170,100,240],look:R('PRIVATE. Mona\'s office.'),exit:{scene:office.id,x:200,cond:[],blocked:'Locked. Needs a keycard.',key:card.id,keyText:'Beep. The lock clicks open.'}}),
    H('npc',{name:'Mona',r:[440,190,90,230],look:R('Mona. She\'s seen everything twice.'),npc:{char:mona.id,conv:dlgMona.id,x:'',y:'',h:'',face:'-1'},
      items:[{item:ledger.id,resp:R('Just talk to me about it, kid.',mona.id)}]}),
    H('interactable',{name:'Keyhole',r:[790,250,24,24],wx:760,look:R('The office keyhole. I could take a look.'),use:R('I put my eye to the keyhole.','',[{t:'peek',v:office.id}])}),
    H('interactable',{name:'Booth',r:[170,280,140,130],look:R('A dark corner booth. Nobody looks twice at it.'),use:R('I slide into the booth and keep my head down.','',[{t:'hide',v:''}])}),
    H('prop',{name:'Jukebox',r:[620,250,90,160],look:R('It only plays sad songs.'),use:R('No coins.')}),
  ];
  office.data.hotspots=[
    H('door',{name:'Back to the bar',r:[20,160,100,250],exit:{scene:bar.id,x:780,cond:[],blocked:'',key:'',keyText:''}}),
    H('container',{name:'Safe',r:[600,240,140,170],look:R('A heavy old safe with a dial.'),box:{items:[{item:ledger.id}],key:'',cond:[{t:'has',v:note.id}],
      lockedText:'I need the combination.',openText:'0-4-1-7. Click. The ledger is inside.',emptyText:'Empty now.',consume:false}}),
    H('prop',{name:'Desk',r:[260,280,220,130],look:R('Bills. Lots of red ink.')}),
  ];

  // ---- animation (player starter machine; states without sprites draw the built-in figure) ----
  for(const c of[kai,mona]){const s=sheet('anim',c.data.name,c.id),en=N(s,'entry',40,120);App.addMoveStates(s,true);
    const idle=s.nodes.find(n=>n.data.name==='idle'),talk=N(s,'state',240,570,{name:'talk'}),fid=N(s,'state',500,570,{name:'fidget',mode:'once'});
    E(s,en,'next',idle,{on:'always'});E(s,idle,'next',talk,{on:'talk'});E(s,talk,'next',idle,{on:'quiet'});
    E(s,idle,'next',fid,{on:'random',p:.1});E(s,fid,'next',idle,{on:'end'});
    N(s,'note',40,740,{text:'Movement states play automatically (see "Plays automatically when" on each state): walking up/down/sideways, stairs, ladders, falling, swimming, diving. Add a sprite sheet to each state. "fidget" plays once at random while idle.'})}

  // ---- story ----
  const st=sheet('story','Story outline');
  const b1=N(st,'beat',60,80,{title:'The missing package',act:'Act 1',text:'Kai comes to Mona for help.',scene:bar.id,chars:[{c:kai.id},{c:mona.id}]}),
    b2=N(st,'beat',380,80,{title:'Into the office',act:'Act 1',text:'Code from the bins, keycard from Mona, ledger from the safe.',scene:office.id,chars:[{c:kai.id}]}),
    b3=N(st,'beat',700,80,{title:'Night bus',act:'Act 2',text:'Kai leaves Rainport — or does the Market follow?',scene:street.id,chars:[{c:kai.id}]});
  E(st,b1,'next',b2);E(st,b2,'next',b3);
  N(st,'note',60,320,{text:'Ideas: a second ending where Kai keeps the ledger and blackmails the Market.',color:'#fbcfe8'});

  // ---- timeline: the evening clock and Vic's agenda (he walks the scenes on his own) ----
  Object.assign(p.meta.clock,{on:true,start:'21:00',end:'',rate:.5,travel:2,acts:[{at:'21:00',n:'Act I — Last orders'},{at:'21:45',n:'Act II — The collector'}]});
  const T=(t,o)=>({...newStep(t),...o});
  Object.assign(vic.data.agenda,{on:true,scene:street.id,x:300,face:'1',look:'Grey coat, dry shoes. Nobody here has dry shoes.',steps:[
    T('wait',{m:4}),T('say',{text:'Rain again. Good for business.'}),
    T('goto',{scene:bar.id,x:620}),T('say',{text:'Evening, Mona. The usual.'}),T('wait',{m:3}),
    T('say',{text:'The boss wants the ledger by midnight, Mona. Don\'t make me come back.',private:true,m:15}),
    T('act',{acts:[{t:'set',v:'vic_threat'}],note:'Vic leaned over the bar and threatened Mona about the ledger.'}),
    T('goto',{scene:office.id,x:420,at:'21:40'}),T('wait',{m:6}),
    T('act',{acts:[{t:'set',v:'vic_searched'}],note:'Vic searched the office desk.',cond:[{t:'noflag',v:'mona_thanked'}]}),
    T('goto',{scene:harbour.id,x:1000,y:600}),T('wait',{m:20}),T('goto',{scene:bar.id,x:560})]});
  p.flags={vic_threat:{desc:'Vic threatened Mona (agenda)'},vic_searched:{desc:'Vic searched the office'},mona_thanked:{desc:'Mona has received the ledger'},manhole_closed:{desc:'The harbour manhole is covered'}};
  return p;
}

// Second sample: a 1920s country-house murder that uses the Case board (milestone 2). Every playthrough is a different case.
function buildManorSample(){
  const p=newProject();p.sheets=[];
  Object.assign(p.meta,{id:'ashcombe',title:'Murder at Ashcombe Manor',titleSv:'Mordet på Ashcombe',city:'ENGLAND, 1920',endText:'The case is closed. THE END',startX:160});
  const sheet=(board,name,owner)=>{const s=newSheet(board,name,owner);p.sheets.push(s);return s};
  const N=(s,kind,x,y,data,extra)=>{const n={id:uid('n'),kind,x,y,data:{...KINDS[kind].init(),...data},...extra};s.nodes.push(n);return n};
  const E=(s,a,fp,b,data)=>s.edges.push({id:uid('e'),from:a.id,fp,to:b.id,data:{...(EDGE_INIT[s.board]?EDGE_INIT[s.board]():{}),...data}});
  const R=(text,who,acts,cond)=>[{cond:cond||[],who:who||'',text,acts:acts||[]}];
  // ---- cast ----
  const cast=sheet('cast','Cast');
  const det=N(cast,'character',60,60,{name:'Inspector Grey',key:'grey',isPlayer:true,gender:'m',color:'#e5e7eb',role:'Scotland Yard detective',height:152,traits:['patient','observant'],voice:'Dry, precise.',
    perks:[{name:'Warrant card',desc:'Reluctant witnesses talk anyway.',fx:'authority'},{name:'Army medic',desc:'Reads wounds at a glance.',fx:'medic'}]});
  N(cast,'character',60,260,{name:'Miss Ada Marsh',key:'marsh',isPlayer:true,gender:'f',color:'#c4b5fd',role:'Private enquiry agent',height:146,traits:['charming','perceptive'],voice:'Warm, quick, amused.',
    perks:[{name:'Disarming smile',desc:'People warm to her.',fx:'charm'},{name:'Reads people',desc:'Spots a lie in the notebook.',fx:'psych'}]});
  const C=(x,y,d)=>N(cast,'character',x,y,d);
  const col=C(360,40,{name:'Colonel Ashcombe',key:'colonel',color:'#b45309',role:'Master of the house',age:'67',height:156,traits:['proud','short-tempered','rich'],toF:'dismissive',dislikes:['charming'],
    backstory:'Served in India. Rewrites his will whenever someone displeases him.',secret:'Is about to disinherit his nephew.'});
  const lady=C(640,40,{name:'Lady Ashcombe',key:'lady',color:'#be185d',role:'The Colonel\'s wife',age:'44',height:146,traits:['charming','bored'],toM:'seductive',toF:'appalled',
    backstory:'Married for money; has regretted it every day since.',secret:'Writes to a lover in London.'});
  const butler=C(360,260,{name:'Hobbs',key:'hobbs',color:'#475569',role:'The butler',age:'58',height:154,traits:['discreet','in debt'],likes:['patient'],
    backstory:'Thirty years in service.',secret:'Has been pawning the family silver.'});
  const neph=C(640,260,{name:'Rupert',key:'rupert',color:'#2563eb',role:'The Colonel\'s nephew',age:'26',height:158,traits:['reckless','gambler'],toF:'attracted',toM:'dismissive',
    backstory:'Lives on his uncle\'s allowance and his own luck — which has run out.',secret:'Owes money all over London.'});
  const maid=C(920,150,{name:'Elsie',key:'elsie',color:'#16a34a',role:'Housemaid',age:'19',height:140,traits:['nervous','sharp-eyed'],
    backstory:'New this autumn.',secret:'Rupert promised to marry her.'});
  E(cast,lady,'rel',col,{type:'spouse',label:'unhappily married'});E(cast,neph,'rel',col,{type:'family',label:'nephew, heir'});E(cast,butler,'rel',col,{type:'employer',label:'serves'});
  E(cast,maid,'rel',neph,{type:'lover',label:'secret engagement'});
  E(cast,butler,'rel',neph,{type:'rival',label:'resents his airs'});E(cast,lady,'rel',maid,{type:'rival',label:'jealous of the maid'});
  E(cast,butler,'rel',lady,{type:'ally',label:'old confidant'});E(cast,neph,'rel',lady,{type:'friend',label:'her favourite'});
  // ---- items (the possible murder weapons) ----
  const items=sheet('items','Items');
  const I=(y,name,key,look)=>N(items,'item',60,y,{name,key,look,cat:'clue'});
  const candle=I(40,'Candlestick','candlestick','Heavy brass. There is something dark on the base.'),opener=I(180,'Letter opener','opener','Sharp enough to be a dagger.'),
    revolver=I(320,'Service revolver','revolver','The Colonel\'s Webley. One chamber fired.'),arsenic=I(460,'Rat poison','arsenic','Arsenic, from the scullery. Half empty.'),
    cord=I(600,'Curtain cord','cord','A thick silk cord, cut from the drawing room curtains.');
  // ---- world ----
  const world=sheet('world','World map');
  const sc=(x,y,name,key,nameSv,color)=>N(world,'scene',x,y,{name,key,nameSv,color,dark:.85,rain:false});
  const hall=sc(380,200,'Hall','hall','Hallen','#3b2f2a'),lib=sc(80,40,'Library','library','Biblioteket','#2e3a2a'),study=sc(80,360,'Study','study','Arbetsrummet','#3a2a24'),
    draw=sc(680,40,'Drawing room','drawing','Salongen','#3a2a3a'),terr=sc(980,40,'Terrace','terrace','Terrassen','#1e2a38');
  terr.data.rain=true;terr.data.dark=.7;p.meta.startScene=hall.id;
  N(world,'note',680,360,{text:'The case decides who lies dead where. Open the 🔎 Case board to see the pool and preview seeds.'});
  const H=newHotspot,door=(name,x,to,tx)=>H('door',{name,r:[x,150,100,260],look:R(name+'.'),exit:{scene:to.id,x:tx,y:'',cond:[],blocked:'',key:'',keyText:''}});
  const npc=(name,ch,x,look)=>H('npc',{name,r:[x-45,200,90,240],look:R(look),npc:{char:ch.id,conv:'',x:'',y:'',h:'',face:'-1'}});
  hall.data.hotspots=[door('Library',20,lib,820),door('Study',300,study,820),door('Drawing room',840,draw,140),
    H('prop',{name:'Grandfather clock',r:[540,120,70,300],look:R('Tick. Tock. It never lets you forget the time.')}),
    H('prop',{name:'Portrait',r:[640,80,120,150],look:R('The Colonel in uniform, looking down on everyone. As usual.'),use:R('Behind the frame: a note, "Hobbs knows." Boots on the stairs — the butler has seen me!','',[{t:'chase',v:butler.id}])})];
  lib.data.hotspots=[door('Hall',860,hall,140),npc('Rupert',neph,300,'Rupert. Expensive suit, cheap excuses.'),
    H('prop',{name:'Bookshelves',r:[420,60,360,280],look:R('Military history. Nobody has opened them in years.')})];
  study.data.hotspots=[door('Hall',860,hall,360),npc('Colonel Ashcombe',col,420,'The Colonel. Red-faced and glaring.'),
    H('prop',{name:'Desk',r:[560,260,220,150],look:R('Papers from a solicitor in Bath.'),use:R('I drag the desk against the door.','',[{t:'barricade',v:hall.id},{t:'settrap'}])})];
  draw.data.hotspots=[door('Hall',20,hall,780),door('Terrace',860,terr,140),npc('Lady Ashcombe',lady,520,'Lady Ashcombe. Pearls, and a very steady gaze.'),
    H('prop',{name:'Piano',r:[220,240,200,170],look:R('Out of tune. Like the marriage, they say.')})];
  // interaction: the terrace door starts locked (bolt), the window can be smashed, the study is dark (switch), the armchair can be pushed
  Object.assign(p.meta.act,{on:true,lamp:120});Object.assign(p.meta.ded,{on:true,tries:2,body:true,proof:true});draw.data.hotspots[1].exit.lock=true;study.data.off=true;
  draw.data.hotspots.push(H('prop',{name:'Bolt',r:[900,200,50,60],look:R('A heavy bolt on the terrace door.'),use:R('I draw the bolt back.','',[{t:'lock',v:terr.id,n:0}])}),
    H('prop',{name:'French window',r:[760,120,90,230],look:R('The glass is rain-streaked. The terrace is just beyond.'),use:R('Smash!','',[{t:'smash',v:terr.id,x:420}])}),
    H('prop',{name:'Armchair',r:[420,300,110,120],look:R('A heavy armchair. It would slide.'),use:R('I shove it across the floor.','',[{t:'push',v:'armchair'}])}));
  study.data.hotspots.push(H('prop',{name:'Light switch',r:[40,180,40,60],look:R('A brass light switch.'),use:R('Click.','',[{t:'light',n:1}])}));
  terr.data.hotspots=[door('Drawing room',20,draw,780),H('prop',{name:'Garden',r:[300,120,600,240],look:R('Rain on the roses. The lake is black beyond the lawn.')})];
  // ---- the evening: clock and two servants with agendas ----
  Object.assign(p.meta.clock,{on:true,start:'21:00',end:'',rate:.5,travel:2,acts:[{at:'21:00',n:'Act I — The body'},{at:'22:00',n:'Act II — Nobody leaves'}]});
  const T=(t,o)=>({...newStep(t),...o});
  Object.assign(butler.data.agenda,{on:true,scene:hall.id,x:700,face:'-1',look:'Hobbs. Not a hair out of place.',steps:[T('wait',{m:6}),T('goto',{scene:draw.id,x:700}),T('wait',{m:10}),
    T('goto',{scene:lib.id,x:600}),T('say',{text:'More tea, sir? No? Very good.'}),T('wait',{m:10}),T('goto',{scene:hall.id,x:700}),T('wait',{m:15})]});
  Object.assign(maid.data.agenda,{on:true,scene:hall.id,x:420,face:'1',look:'Elsie. She jumps at every sound.',steps:[T('wait',{m:3}),T('goto',{scene:study.id,x:240}),T('wait',{m:8}),
    T('say',{text:'I didn\'t see anything. I didn\'t!',private:true,m:10}),T('goto',{scene:hall.id,x:420}),T('wait',{m:20})]});
  // ---- opening ----
  const op=sheet('dialogue','Opening');{const st=N(op,'start',40,80),cs=N(op,'cutscene',240,60,{steps:[{t:'wait',n:1,who:'',text:'',scene:'',x:480,y:'',acts:[]},
      {t:'say',who:det.id,big:true,text:'Ashcombe Manor. A wet October night, and a telephone call at nine:\n{victim} is dead. Nobody has left the house since.',n:1,scene:'',x:480,y:'',acts:[]},
      {t:'wait',n:.5,who:'',text:'',scene:'',x:480,y:'',acts:[]},
      {t:'say',who:det.id,text:'One of them did it. Let\'s find out who.',n:1,scene:'',x:480,y:'',acts:[]}]});E(op,st,'next',cs);p.meta.opening=op.id}
  // ---- the case ----
  const id=p=>uid(p),cs=p.meta.case;
  Object.assign(cs,{on:true,pick:'menu',seed:'',suspects:[col.id,lady.id,butler.id,neph.id,maid.id],victims:[],places:[hall.id,lib.id,study.id,draw.id],
    rooms:[{id:id('cr'),scene:lib.id,x:560,y:''},{id:id('cr'),scene:study.id,x:240,y:''},{id:id('cr'),scene:draw.id,x:300,y:''},{id:id('cr'),scene:terr.id,x:560,y:''}],
    motives:[
      {id:id('cm'),who:neph.id,vs:col.id,n:'Inheritance',scene:study.id,x:640,y:'',name:'Solicitor\'s letter',look:'From the Colonel\'s solicitor: "...the new will, leaving nothing to Mr Rupert." Unsigned — for now.'},
      {id:id('cm'),who:lady.id,vs:col.id,n:'A secret lover',scene:draw.id,x:760,y:'',name:'Love letter',look:'A letter to Lady Ashcombe, signed only "Your J." It is not from her husband.'},
      {id:id('cm'),who:butler.id,vs:'',n:'Blackmail',scene:hall.id,x:420,y:'',name:'Pawn ticket',look:'A pawn ticket for the Ashcombe silver, signed H. Someone found out.'},
      {id:id('cm'),who:maid.id,vs:neph.id,n:'A broken promise',scene:terr.id,x:800,y:'',name:'Ring box',look:'An empty ring box. Inside the lid: "For E. — R."'},
      {id:id('cm'),who:col.id,vs:neph.id,n:'The family name',scene:lib.id,x:180,y:'',name:'IOU notes',look:'A stack of Rupert\'s gambling debts, paid by the Colonel. "The last time," he wrote.'}],
    means:[
      {id:id('cw'),n:'Candlestick',cause:'blunt',item:candle.id,scene:lib.id,x:720,y:'',name:'',look:'A brass candlestick, out of place on the floor. Blood on the base.'},
      {id:id('cw'),n:'Letter opener',cause:'stab',item:opener.id,scene:study.id,x:720,y:'',name:'',look:'The Colonel\'s letter opener. Wiped — but not well.'},
      {id:id('cw'),n:'Service revolver',cause:'shot',item:revolver.id,scene:hall.id,x:620,y:'',name:'',look:'A revolver, pushed under the clock. Still smells of powder.'},
      {id:id('cw'),n:'Poison',cause:'poison',item:arsenic.id,scene:draw.id,x:420,y:'',name:'Brandy glass',look:'A brandy glass with a bitter, almond smell.'},
      {id:id('cw'),n:'Curtain cord',cause:'strangle',item:cord.id,scene:terr.id,x:300,y:'',name:'',look:'A silk curtain cord, knotted, lying in the rain.'}],
    stories:[],more:{on:true,after:40,every:60,max:1,targets:[]},chase:{on:true,hunter:butler.id,cause:'stab',text:'',spd:1.2,reach:34,hide:8,bash:12}});
  // ---- secrets: what each suspect admits once the matching clue is found (or the detective reads them) ----
  const sec=(c,n,clue,t)=>c.data.secrets.push({n,c:clue||'',t:t||'',f:''});
  sec(neph,'I owe money all over London. Uncle was my only way out — but I did not kill him.',cs.motives[4].id);
  sec(lady,'There is someone in London. Yes. J. writes to me every week. My husband must never know.',cs.motives[1].id);
  sec(butler,'I have been pawning the silver, sir. Small things. I meant to buy them back before anyone noticed.',cs.motives[2].id);
  sec(maid,'Mr Rupert promised to marry me. I believed him. I am such a fool.',cs.motives[3].id,'charming');
  sec(col,'I am cutting the boy out of my will. Do not look at me like that — it is my money.',cs.motives[0].id);
  cs.stories=[{id:id('cs'),n:'The Colonel\'s Last Will',victim:col.id,killer:neph.id,motive:cs.motives[0].id,means:'',room:''},
    {id:id('cs'),n:'Below Stairs',victim:maid.id,killer:'',motive:'',means:'',room:''},
    {id:id('cs'),n:'A Marriage of Convenience',victim:col.id,killer:lady.id,motive:'',means:cs.means[3].id,room:draw.id&&cs.rooms[2].id}];
  return p;
}
