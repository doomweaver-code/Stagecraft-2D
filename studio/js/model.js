// Project model: boards, node kinds and their inspector fields, lookups, undo history.
'use strict';
let P=null; // the open project

function newSheet(board,name,owner){return{id:uid('s'),board,name,owner:owner||null,view:{x:80,y:60,z:1},nodes:[],edges:[]}}
// Evening clock (engine/sim.js). Times are "HH:MM"; anything earlier than the start time counts as after midnight.
function newClock(){return{on:false,start:'18:00',end:'24:00',rate:.5,travel:2,acts:[]}}
function hm(s,start){const m=/^\s*(\d{1,2})(?::(\d{2}))?\s*$/.exec(String(s??''));if(!m)return null;let v=+m[1]*60+(+m[2]||0);
  const st=start==null?null:hm(start);if(st!=null&&v<st)v+=1440;return v}
const fmtHM=m=>{m=Math.round(m);const d=((m%1440)+1440)%1440;return String(d/60|0).padStart(2,'0')+':'+String(d%60).padStart(2,'0')};
// NPC agenda steps (Timeline board): what a character does during the evening, in order.
const STEP_TYPES=[{t:'goto',label:'🚶 Go to',color:'#38bdf8'},{t:'wait',label:'⏳ Wait',color:'#64748b'},{t:'say',label:'💬 Say',color:'#a78bfa'},{t:'act',label:'⚡ Do',color:'#f97316'}];
const STEP_TYPE=Object.fromEntries(STEP_TYPES.map(t=>[t.t,t]));
function newStep(t){return{id:uid('st'),t:t||'wait',at:'',cond:[],scene:'',x:480,y:'',avoid:'',m:10,text:'',private:false,acts:[],note:''}}
// Murder case (engine/case.js): suspects, possible victims, murder rooms, motives, means and optional fixed stories.
// A seeded generator picks one combination per playthrough; empty story fields mean "any".
function newCase(){return{on:false,pick:'random',seed:'',suspects:[],victims:[],places:[],rooms:[],motives:[],means:[],stories:[],more:newMore(),chase:newChase()}}
function newMore(){return{on:false,after:30,every:60,max:1,targets:[]}}
function newChase(){return{on:false,hunter:'',cause:'stab',spd:1.2,reach:34,hide:8,bash:12}}
function newCine(){return{dlg:false}}
function newAct(){return{on:false,lamp:120}}
function newDed(){return{on:false,tries:2,body:true,proof:false,win:'',wrong:'',escape:''}}
const CUT_STEPS=[['say','Say'],['wait','Wait'],['walk','Player walks to x,y'],['go','Go to scene'],['act','Run actions']];
const CASE_CAUSES=[['blunt','Blunt instrument'],['stab','Stabbed'],['shot','Shot'],['poison','Poison'],['strangle','Strangled'],['drown','Drowned'],['fall','Pushed / fell'],['burn','Burned']];
function newAgenda(){return{on:false,scene:'',x:480,y:'',face:'-1',look:'',conv:'',steps:[]}}
function newProject(){
  return{format:'pcstudio',version:1,
    meta:{id:'mygame',title:'My Adventure',titleSv:'',city:'',startScene:'',startX:480,startY:'',opening:'',endText:'THE END',playerSpeed:1,keys:{en:{},sv:{}},clock:newClock(),case:newCase(),cine:newCine(),act:newAct(),ded:newDed()},
    assets:{},flags:{},strings:{},
    sheets:[newSheet('world','World map'),newSheet('cast','Cast'),newSheet('items','Items'),newSheet('quests','Main quest line'),newSheet('story','Story outline')]};
}

const BOARDS=[
  {id:'game',label:'Game',icon:'🎮',view:'settings',help:'Title, ids, start scene and opening conversation.'},
  {id:'world',label:'World',icon:'🌍',kinds:['scene','note','frame'],help:'Scenes ("world frames"). Drag from a scene\'s exit port to another scene to add a door. Double-click a scene to edit its hotspots: doors, containers, pickups, NPCs, props.'},
  {id:'cast',label:'Cast',icon:'🎭',kinds:['character','faction','note','frame'],help:'Characters and factions: backstory, traits, perks, voice. Drag between cards to add relationships.'},
  {id:'anim',label:'Animation',icon:'🏃',kinds:['entry','state','anystate','note','frame'],perOwner:true,help:'One state machine per character. States play sprite-sheet animations; transitions fire on walking, talking, flags, timers or chance.'},
  {id:'dialogue',label:'Dialogue',icon:'💬',kinds:['start','line','cutscene','choice','branch','action','jump','end','note','frame'],multi:true,help:'Conversations as node graphs. Lines → choices → branches on conditions → actions (flags, items, quests, scene changes).'},
  {id:'quests',label:'Quests',icon:'📜',kinds:['quest','note','frame'],multi:true,help:'Quests and how they unlock each other. Start/complete them from dialogue actions or hotspot responses.'},
  {id:'items',label:'Items',icon:'🎒',kinds:['item','recipe','note','frame'],help:'Inventory items. Connect two items into a recipe to combine them. The inspector shows where each item is found and used.'},
  {id:'timeline',label:'Timeline',icon:'🕰️',view:'timeline',help:'The evening clock, acts and NPC agendas: where every character goes and what they do, minute by minute — whether or not the player is watching.'},
  {id:'case',label:'Case',icon:'🔎',view:'case',help:'The murder case generator: suspects, victims, murder rooms, motives, means and fixed stories. Every playthrough draws one combination; alibis, red herrings and clues follow from it.'},
  {id:'story',label:'Story',icon:'📖',kinds:['beat','note','frame'],multi:true,help:'Free-form story board: beats, sticky notes and frames.'},
  {id:'flags',label:'Flags',icon:'🚩',view:'flags',help:'Every game-state flag that is read or written anywhere.'},
  {id:'strings',label:'Strings',icon:'🌐',view:'strings',help:'All player-facing text with Swedish translations.'},
  {id:'problems',label:'Problems',icon:'⚠️',view:'problems',help:'Validation: unreachable scenes, missing items, dead ends…'},
  {id:'play',label:'Playtest',icon:'▶️',view:'play',help:'Runs the real engine with this project.'},
];
const BOARD=Object.fromEntries(BOARDS.map(b=>[b.id,b]));

const COND_TYPES=[
  {t:'flag',label:'flag is set',v:'flag'},{t:'noflag',label:'flag not set',v:'flag'},
  {t:'has',label:'has item',v:'item'},{t:'hasnt',label:"doesn't have item",v:'item'},
  {t:'qnot',label:'quest not started',v:'quest'},{t:'qactive',label:'quest active',v:'quest'},{t:'qdone',label:'quest done',v:'quest'},
  {t:'after',label:'clock is at/after',v:'time'},{t:'before',label:'clock is before',v:'time'},{t:'npcin',label:'NPC is in scene',v:'npcscene'},
  {t:'isvictim',label:'case: victim is',v:'char'},{t:'iskiller',label:'case: murderer is',v:'char'},{t:'caseroom',label:'case: murder room is',v:'scene'},
  {t:'casemeans',label:'case: means is',v:'means'},{t:'casemotive',label:'case: motive is',v:'motive'},
  {t:'pgender',label:'detective: gender is',v:'gender'},{t:'ptrait',label:'detective: has trait/perk',v:'text'},{t:'pdet',label:'detective: playing as',v:'char'},
  {t:'attitude',label:'detective: NPC attitude is',v:'char',att:true},{t:'rapport',label:'detective: NPC rapport at least',v:'char',n:true},
  {t:'trust',label:'relations: A trusts B at least (B →)',v:'char',w:true,n:true},{t:'secretout',label:'relations: a secret of NPC is out',v:'char'},
  {t:'murders',label:'case: at least N more murders have happened',v:null,n:true},{t:'chased',label:'chase: the hunter is after the player',v:null},{t:'wrongacc',label:'deduction: at least N wrong accusations made',v:null,n:true},{t:'bodyfound',label:'deduction: the body has been found',v:null},
  {t:'locked',label:'interaction: door to scene is locked',v:'scene'},{t:'dark',label:'interaction: the lights in this scene are off',v:null},{t:'inboat',label:'interaction: the player has the boat',v:null},{t:'smashed',label:'interaction: the window in this scene is smashed',v:null},{t:'pushed',label:'interaction: furniture id has been pushed',v:'text'},
  {t:'js',label:'JS expression',v:'code'}];
const ACT_TYPES=[
  {t:'set',label:'Set flag',v:'flag'},{t:'clear',label:'Clear flag',v:'flag'},
  {t:'give',label:'Give item',v:'item'},{t:'remove',label:'Remove item',v:'item'},
  {t:'qstart',label:'Start quest',v:'quest'},{t:'qdone',label:'Complete quest',v:'quest'},
  {t:'goto',label:'Go to scene',v:'scene',x:true},{t:'drop',label:'Drop into scene (fall from above)',v:'scene',x:true},{t:'conv',label:'Start conversation',v:'conv'},
  {t:'time',label:'Pass time (minutes)',v:'num'},{t:'hide',label:'Player hides (time runs faster)',v:null},{t:'peek',label:'Peek into scene (keyhole)',v:'scene'},
  {t:'alibi',label:'Character gives their alibi (case)',v:'char'},{t:'rapport',label:'Change rapport with character (detective)',v:'char',n:true},{t:'relbump',label:'Change trust of A toward B (relations)',v:'char',w:true,n:true},{t:'secret',label:'Expose the secrets of NPC (relations)',v:'char'},{t:'strike',label:'The murderer kills NPC now (case)',v:'char'},{t:'chase',label:'Start the chase: NPC hunts the player (chase)',v:'char'},{t:'chasestop',label:'End the chase (chase)',v:null},{t:'barricade',label:'Barricade the door to scene, N seconds to break (blank = default, 0 = remove) (chase)',v:'scene',n:true},{t:'pullladder',label:'Pull up the ladders in this scene (chase)',v:null},{t:'settrap',label:'Set a trap here that stuns the hunter (chase)',v:null},{t:'lock',label:'Lock (1) or unlock (0) the door to scene (interaction)',v:'scene',n:true},{t:'light',label:'Lights in scene (blank = here): 1 on, 0 off (interaction)',v:'scene',n:true},{t:'smash',label:'Smash the window and climb out to scene (interaction)',v:'scene',x:true},{t:'push',label:'Push furniture id aside (1) or back (0) (interaction)',v:'text',n:true},{t:'boat',label:'Take (1) or leave (0) the boat (interaction)',v:null,n:true},{t:'accuse',label:'Open the accusation screen (deduction)',v:null},{t:'sfx',label:'Play sound',v:'text'},{t:'die',label:'Kill the player',v:'death',txt:true},{t:'end',label:'End the game',v:null},{t:'js',label:'Run JS',v:'code'}];
// Death causes (engine/walk.js DEATHS). Each plays its own death animation, then the game-over screen (Try again = last scene entry).
const DEATH_CAUSES=[['fall','Falling (to death)'],['drown','Drowning'],['shot','Shot'],['stab','Stabbed'],['poison','Poisoned'],['strangle','Strangled'],['impact','Fall damage (on landing)'],
  ['burn','Burn damage'],['blunt','Blunt damage'],['car','Hit by a car']];
// Verb shortcut keys per language (must match engine/core.js VKEYS). Overrides live in meta.keys.
const VERB_KEYS={en:{Walk:'W',Look:'L',Take:'G',Use:'U',Talk:'T'},sv:{Walk:'G',Look:'T',Take:'H',Use:'A',Talk:'P'}};
const VERB_SV={Walk:'Gå',Look:'Titta',Take:'Hämta',Use:'Använd',Talk:'Prata'};
const RESERVED_KEYS={D:'dialogue log',N:'notebook',M:'mute'};
const TRIGGERS=[
  {t:'move',label:'starts walking'},{t:'stop',label:'stops walking'},{t:'talk',label:'starts talking'},{t:'quiet',label:'stops talking'},
  {t:'end',label:'animation finished'},{t:'timer',label:'after N seconds'},{t:'random',label:'random chance / sec'},
  {t:'flag',label:'flag set'},{t:'noflag',label:'flag cleared'},{t:'always',label:'immediately'},
  {t:'up',label:'faces up the screen'},{t:'down',label:'faces down the screen'},{t:'side',label:'faces sideways'},
  {t:'ground',label:'on flat ground'},{t:'stairs',label:'on stairs'},{t:'climb',label:'climbing a ladder'},{t:'fall',label:'falling'},{t:'land',label:'lands after a fall'},{t:'swim',label:'swimming'},{t:'dive',label:'diving'},{t:'dead',label:'dies'}];
// 2D walking: area types for scene walk polygons, and the player modes they produce.
const AREA_TYPES=[
  {t:'floor',label:'Floor',color:'#4ade80',hint:'Normal walking.'},
  {t:'stairs',label:'Stairs',color:'#facc15',hint:'Slower; plays stairs states (up/down by direction).'},
  {t:'water',label:'Water',color:'#38bdf8',hint:'Shallow water: the player swims (lower body hidden).'},
  {t:'deep',label:'Deep water',color:'#2563eb',hint:'The player dives (faded, tinted blue).'},
  {t:'hole',label:'Hole',color:'#ef4444',hint:'Blocks walking. Click into it to jump in; a trap hole is walked into by accident. Falling can lead to another scene.'},
  {t:'block',label:'Collision',color:'#f97316',hint:'Solid footprint on the floor (furniture, walls): the player cannot walk into it and paths go around it. Draw it over a Floor area.'},
  {t:'mask',label:'Mask',color:'#e879f9',hint:'Furniture or scenery drawn in front of characters who stand behind it. Supports 8 depth layers (1 = Front … 8 = Back) when objects sit behind one another.'}];
const AREA_TYPE=Object.fromEntries(AREA_TYPES.map(t=>[t.t,t]));
const MASK_LAYERS=[
  {n:1,label:'Layer 1 (Front)',short:'L1 Front',color:'#e879f9'},
  {n:2,label:'Layer 2',short:'L2',color:'#c084fc'},
  {n:3,label:'Layer 3',short:'L3',color:'#818cf8'},
  {n:4,label:'Layer 4',short:'L4',color:'#38bdf8'},
  {n:5,label:'Layer 5',short:'L5',color:'#2dd4bf'},
  {n:6,label:'Layer 6',short:'L6',color:'#4ade80'},
  {n:7,label:'Layer 7',short:'L7',color:'#facc15'},
  {n:8,label:'Layer 8 (Back)',short:'L8 Back',color:'#fb923c'}];
const MASK_LAYER=Object.fromEntries(MASK_LAYERS.map(l=>[l.n,l]));
const maskLayerOf=a=>clamp(Math.round(+a?.layer||1),1,8);
const MOVE_MODES=[['','(any)'],['walk','walking on ground'],['run','running (panic / flee)'],['stairs','on stairs'],['climb','climbing'],['fall','falling'],['land','landing'],['swim','swimming'],['dive','diving'],['dead','dead (death animation)']];
// [name, mode, direction, moving, fps, death cause] for the starter / 'Add missing movement states'.
const MOVE_STATES=[['idle','walk','','no',8],['walk','walk','side','yes',14],['walk_up','walk','up','yes',12],['walk_down','walk','down','yes',12],
  ['run','run','side','yes',14],['run_up','run','up','yes',14],['run_down','run','down','yes',14],
  ['stairs_down','stairs','','',10],['stairs_up','stairs','up','',10],['climb','climb','','',8],['fall','fall','','',12],['land','land','','',12],['swim','swim','','',8],['dive','dive','','',8],
  ...DEATH_CAUSES.map(([c])=>['die_'+c,'dead','','',10,c])];
const worldSize=d=>Array.isArray(d.world)&&+d.world[0]>0&&+d.world[1]>0?[+d.world[0],+d.world[1]]:[960,480];
const WALK_ONLY=t=>t!=='mask'&&t!=='block';
const is2DScene=d=>(d.walk||[]).some(a=>WALK_ONLY(a.t));
function newArea(t,p,layer){return{id:uid('a'),name:'',t:t||'floor',p:p||[],sc:'',cond:[],trap:false,to:'',x:'',y:'',on:[],drop:true,fatal:'',kill:'',ks:'',kt:'',base:'',layer:t==='mask'?clamp(Math.round(+layer||1),1,8):1,locked:false}}
// Detective profile (engine/det.js). Rapport = attitude + liked − disliked traits (+1 with the charm perk); below 0 they refuse to talk.
const ATTITUDES=[['neutral','Neutral (0)'],['friendly','Friendly (+1)'],['attracted','Attracted (+1, gives a tip)'],['seductive','Seductive (0, lures away; lies if guilty)'],['dismissive','Dismissive (−1)'],['appalled','Appalled (−2)']];
const PERK_FX=[['','(story only)'],['charm','Charming: +1 rapport with everyone'],['authority','Authority: unwilling witnesses still talk'],['eye','Keen eye: spots clues across the room'],['medic','Medical training: the body reveals the weapon'],['psych','Reads people: lies marked in the notebook']];
const REL_TYPES=['knows','friend','ally','family','spouse','romance','lover','rival','enemy','employer','member of','owes'];
const REL_COLORS={friend:'#4ade80',ally:'#22d3ee',family:'#facc15',spouse:'#fde047',romance:'#f472b6',lover:'#fb7185',rival:'#fb923c',enemy:'#ef4444',employer:'#a78bfa','member of':'#94a3b8',owes:'#e879f9',knows:'#64748b'};
const HS_TYPES=[
  {t:'prop',label:'Prop',color:'#94a3b8',hint:'Look/take/use descriptions; can also act as a container/stash or disable walk-to.'},
  {t:'interactable',label:'Interactable',color:'#22d3ee',hint:'Responds to verbs and items; can run actions, conversations, or act as a container.'},
  {t:'door',label:'Door / exit',color:'#4ade80',hint:'Walk/use to go to another scene. Optional condition or key item.'},
  {t:'pickup',label:'Pickup',color:'#facc15',hint:'Taking it adds an item and hides the hotspot.'},
  {t:'container',label:'Container',color:'#fbbf24',hint:'Opens or searches to give/stash contents. Can be locked by a key item or condition.'},
  {t:'npc',label:'NPC',color:'#f472b6',hint:'Places a character in the scene. Talk starts a conversation.'}];
const HS_TYPE=Object.fromEntries(HS_TYPES.map(t=>[t.t,t]));
const isContainerHs=hs=>!!(hs&&(hs.type==='container'||(hs.box&&hs.box.on)));

const respField=(k,label)=>({k,t:'resp',label});
const KINDS={
  scene:{label:'Scene',icon:'🖼️',color:'#3b82f6',w:240,
    init:()=>({name:'New scene',key:'',nameSv:'',bg:'',color:'#26324a',fy:440,minX:40,maxX:920,psc:1,tint:'',dark:1,refl:0,rain:false,lights:[],hotspots:[],notes:'',
      world:[960,480],cam:{type:'',z:1,follow:true,intro:'none',dur:3,caption:true},persp:false,depth:[240,.6,480,1],walk:[],links:[],locks:{}}),
    outs:()=>[{id:'exit',label:'exit →'}],open:n=>App.openScene(n.id),
    fields:[{k:'name',t:'text',label:'Name'},{k:'key',t:'key',label:'Engine id'},{k:'nameSv',t:'text',label:'Name (Swedish)'},
      {t:'button',label:'✎ Edit hotspots & walk areas',run:n=>App.openScene(n.id)},
      {k:'bg',t:'asset',label:'Background (its size = the world size)',atype:'bg'},{k:'color',t:'color',label:'Placeholder colour'},
      {t:'group',label:'Camera (world frame)',fields:[
        {k:'cam.type',t:'select',label:'Camera',opts:[['','Fixed view (960×480)'],['wide','Exterior wide-angle']]},
        {k:'world.0',t:'number',label:'World width'},{k:'world.1',t:'number',label:'World height'},
        {k:'cam.z',t:'number',step:.05,label:'Zoom (1 = 960×480 view, 0.5 = twice as much)'},{k:'cam.follow',t:'bool',label:'Follow the player'},
        {k:'cam.intro',t:'select',label:'Intro shot (first visit)',opts:[['none','None'],['pan','Pan across'],['tilt','Tilt down from the top'],['reveal','Zoom out from the player']]},
        {k:'cam.dur',t:'number',step:.5,label:'Intro seconds'},{k:'cam.caption',t:'bool',label:'Show the scene name during the intro'},
        {t:'button',label:'🎥 Wide-angle exterior preset',run:n=>App.widePreset(n)},{t:'button',label:'Fit world to background',run:n=>App.fitWorld(n)},
        {t:'info',html:()=>'A wide-angle camera shows a large world (e.g. a whole building) zoomed out. The player can still walk around; the camera follows and stays inside the world. Click skips the intro.'}]},
      {t:'group',label:'Perspective (2D walk areas)',fields:[{k:'persp',t:'bool',label:'Characters shrink with distance'},
        {k:'depth.0',t:'number',label:'Far line y'},{k:'depth.1',t:'number',step:.05,label:'Scale at far line'},
        {k:'depth.2',t:'number',label:'Near line y'},{k:'depth.3',t:'number',step:.05,label:'Scale at near line'},
        {t:'info',html:()=>'Draw Floor/Stairs/Water/Hole areas in the scene editor to let the player walk up and down the screen. Drag the cyan dots on the right edge to move the perspective lines.'}]},
      {t:'group',label:'Classic floor line (scenes without walk areas)',fields:[{k:'fy',t:'number',label:'Floor y'},{k:'minX',t:'number',label:'Min x'},{k:'maxX',t:'number',label:'Max x'},{k:'psc',t:'number',step:.05,label:'Player scale'}]},
      {t:'group',label:'Lighting & weather',fields:[{k:'tint',t:'text',label:'Character tint',ph:'rgba(14,22,34,.5)'},{k:'dark',t:'number',step:.05,label:'Character brightness'},
        {k:'off',t:'bool',label:'Starts with the lights off (a Lights action switches them on)'},{k:'refl',t:'number',step:.02,label:'Floor reflection'},{k:'rain',t:'bool',label:'Rain'},
        {k:'lights',t:'list',label:'Rim lights',item:()=>({x:480,c:'rgba(255,200,120,.5)'}),fields:[{k:'x',t:'number',label:'x'},{k:'c',t:'text',label:'colour'}]}]},
      {k:'notes',t:'textarea',label:'Design notes'},{t:'info',html:n=>Info.scene(n)}]},
  character:{label:'Character',icon:'🧑',color:'#f472b6',w:240,
    init:()=>({name:'New character',key:'',isPlayer:false,color:'#ffd27a',role:'',age:'',portrait:'',clip:'',height:150,gender:'',traits:[],perks:[],toM:'neutral',toF:'neutral',likes:[],dislikes:[],backstory:'',goals:'',fears:'',secret:'',secrets:[],voice:'',notes:'',agenda:newAgenda()}),
    outs:()=>[{id:'rel',label:'relation →'}],open:n=>App.openAnim(n.id),
    fields:[{k:'name',t:'text',label:'Name'},{k:'key',t:'key',label:'Speaker id'},{k:'isPlayer',t:'bool',label:'Player character'},{k:'gender',t:'select',label:'Gender',opts:[['','(not set)'],['m','Male'],['f','Female']]},
      {k:'color',t:'color',label:'Speech colour'},{k:'role',t:'text',label:'Role',ph:'informant, villain, shopkeeper…'},{k:'age',t:'text',label:'Age'},
      {k:'portrait',t:'asset',label:'Portrait (close-up image)',atype:'portrait'},{k:'clip',t:'asset',label:'Close-up video loop (muted, keep it small)',atype:'video'},{k:'height',t:'number',label:'Height (px at scale 1)'},
      {k:'traits',t:'tags',label:'Traits',ph:'cynical, loyal, greedy'},
      {k:'perks',t:'list',label:'Perks',item:()=>({name:'',desc:'',fx:''}),fields:[{k:'name',t:'text',label:'Perk'},{k:'desc',t:'text',label:'Effect'},{k:'fx',t:'select',label:'Game effect (detective)',opts:PERK_FX}]},
      {t:'group',label:'Attitude to the detective',fields:[{k:'toM',t:'select',label:'Toward a male detective',opts:ATTITUDES},{k:'toF',t:'select',label:'Toward a female detective',opts:ATTITUDES},
        {k:'likes',t:'tags',label:'Likes (detective traits/perks, +1 each)',ph:'patient, charming'},{k:'dislikes',t:'tags',label:'Dislikes (−1 each)',ph:'brash'},
        {t:'info',html:n=>Info.attitude(n)}]},
      {t:'group',label:'Story',open:true,fields:[{k:'backstory',t:'textarea',label:'Backstory'},{k:'goals',t:'textarea',label:'Wants'},{k:'fears',t:'textarea',label:'Fears'},
        {k:'secret',t:'textarea',label:'Secret'},{k:'voice',t:'textarea',label:'Voice & speech style'}]},
      {t:'group',label:'Secrets that come out (murder case)',fields:[
        {k:'secrets',t:'list',label:'Secrets',item:()=>({n:'',c:'',t:'',f:''}),fields:[{k:'n',t:'textarea',rows:2,label:'What they admit'},
          {k:'c',t:'clue',label:'Comes out when this clue is found'},{k:'t',t:'text',label:'…or when the detective has this trait/perk',ph:'perceptive'},{k:'f',t:'text',label:'Flag to set',ph:'optional'}]},
        {t:'info',html:n=>Info.relations(n)}]},
      {t:'button',label:'🏃 Open state machine',run:n=>App.openAnim(n.id)},{t:'button',label:'💬 New conversation',run:n=>App.newConv(n.id)},{t:'button',label:'🕰️ Edit agenda (Timeline)',run:n=>{App.tlChar=n.id;App.go('timeline')}},
      {t:'info',html:n=>Info.character(n)}]},
  faction:{label:'Faction',icon:'🏴',color:'#a78bfa',w:200,init:()=>({name:'Faction',color:'#a78bfa',desc:''}),outs:()=>[{id:'rel',label:'relation →'}],
    fields:[{k:'name',t:'text',label:'Name'},{k:'color',t:'color',label:'Colour'},{k:'desc',t:'textarea',label:'Description'}]},
  entry:{label:'Entry',icon:'⏵',color:'#22c55e',w:130,in:false,init:()=>({}),outs:()=>[{id:'next',label:'start'}],single:true,fields:[{t:'info',html:()=>'The state machine starts in the state connected here.'},
    {t:'button',label:'Add missing movement states',run:n=>App.addMoveStates(Q.sheetOf(n.id))}]},
  anystate:{label:'Any state',icon:'✱',color:'#64748b',w:150,in:false,init:()=>({}),outs:()=>[{id:'next',label:'→'}],fields:[{t:'info',html:()=>'Transitions from here can fire from every state.'}]},
  state:{label:'State',icon:'🎞️',color:'#f59e0b',w:210,
    init:()=>({name:'idle',sheet:'',cw:0,ch:0,cols:1,n:1,fps:10,mode:'loop',ax:'',ay:'',am:'',ad:'',av:'',ac:'',flip:false}),outs:()=>[{id:'next',label:'→'}],
    fields:[{k:'name',t:'text',label:'State name'},{k:'sheet',t:'asset',label:'Sprite sheet',atype:'sprite'},
      {t:'group',label:'Frames',open:true,fields:[{k:'cw',t:'number',label:'Frame width (0 = whole image)'},{k:'ch',t:'number',label:'Frame height'},{k:'cols',t:'number',label:'Columns'},
        {k:'n',t:'number',label:'Frame count'},{k:'fps',t:'number',label:'Frames / second'},{k:'mode',t:'select',label:'Playback',opts:[['loop','Loop'],['once','Once (hold last)'],['pingpong','Ping-pong']]},
        {k:'ax',t:'number',label:'Anchor x (blank = centre)'},{k:'ay',t:'number',label:'Anchor y (blank = bottom)'}]},
      {t:'group',label:'Plays automatically when',open:true,fields:[
        {k:'am',t:'select',label:'Movement',opts:MOVE_MODES},{k:'ad',t:'select',label:'Direction',opts:[['','(any)'],['side','sideways'],['up','up the screen (away)'],['down','down the screen (towards)']]},
        {k:'av',t:'select',label:'Moving',opts:[['','(either)'],['yes','moving'],['no','standing still']]},
        {k:'ac',t:'select',label:'Death cause (when dead)',opts:[['','(any)'],...DEATH_CAUSES]},
        {k:'flip',t:'bool',label:'Sprite faces left (mirror it)'},
        {t:'info',html:()=>'When the character\'s movement changes, the state that matches the most settings here is played. Leave all on (any) for states driven only by transitions.'}]},
      {t:'button',label:'Guess frames from image',run:n=>Info.guessFrames(n)},{t:'preview'}]},
  start:{label:'Start',icon:'⏵',color:'#22c55e',w:150,in:false,single:true,init:()=>({}),outs:()=>[{id:'next',label:'begin'}],
    fields:[{t:'info',html:n=>Info.conv(n)}]},
  line:{label:'Line',icon:'🗨️',color:'#60a5fa',w:250,single:true,init:()=>({who:'',text:''}),outs:()=>[{id:'next',label:'→'}],
    fields:[{k:'who',t:'ref',kind:'character',label:'Speaker',none:'(player)'},{k:'text',t:'textarea',label:'Text',hint:'One speech bubble per line. Start a line with "speakerid:" to switch speaker.'}]},
  cutscene:{label:'Cutscene',icon:'🎬',color:'#38bdf8',w:250,single:true,init:()=>({bars:true,skip:true,steps:[]}),outs:()=>[{id:'next',label:'→'}],
    fields:[{k:'bars',t:'bool',label:'Letterbox bars'},{k:'skip',t:'bool',label:'Esc skips the cutscene'},
      {k:'steps',t:'list',label:'Steps',item:()=>({t:'say',who:'',text:'',big:false,n:1,scene:'',x:480,y:'',acts:[]}),fields:[
        {k:'t',t:'select',label:'Step',opts:CUT_STEPS},
        {k:'who',t:'ref',kind:'character',label:'Speaker',none:'(player)',show:o=>o.t==='say'},
        {k:'text',t:'textarea',label:'Text',hint:'One bubble per line; "speakerid:" switches speaker.',show:o=>o.t==='say'},
        {k:'big',t:'bool',label:'Big close-up',show:o=>o.t==='say'},
        {k:'n',t:'number',label:'Seconds',step:.5,show:o=>o.t==='wait'},
        {k:'scene',t:'ref',kind:'scene',label:'Scene',none:'(pick)',show:o=>o.t==='go'},
        {k:'x',t:'number',label:'x',show:o=>o.t==='go'||o.t==='walk'},
        {k:'y',t:'number',label:'y (blank = keep)',show:o=>o.t==='go'||o.t==='walk'},
        {k:'acts',t:'actions',label:'Do',show:o=>o.t==='act'}]},
      {t:'info',html:()=>'Click or Space advances speech; Esc skips (scene changes and actions still happen). Controls are locked while it plays. Lines show a close-up if the speaker has a portrait or clip and either "Big close-up" or the game setting is on.'}]},
  choice:{label:'Choice',icon:'🔀',color:'#c084fc',w:260,single:true,init:()=>({who:'',opts:[{id:uid('o'),text:'Tell me more.',cond:[],once:false},{id:uid('o'),text:'Goodbye.',cond:[],once:false}]}),
    outs:n=>(n.data.opts||[]).map((o,i)=>({id:o.id||'o'+i,label:o.text||'(option '+(i+1)+')'})),
    fields:[{k:'who',t:'ref',kind:'character',label:'Talking to',none:'(nobody)'},
      {k:'opts',t:'list',label:'Options',item:()=>({id:uid('o'),text:'',cond:[],once:false}),fields:[{k:'text',t:'text',label:'Text'},{k:'cond',t:'cond',label:'Only if'},{k:'once',t:'bool',label:'Hide after chosen'}]},
      {t:'info',html:()=>'An option with no outgoing link closes the conversation. A chain of lines that ends without a link returns to this menu.'}]},
  branch:{label:'Branch',icon:'❓',color:'#eab308',w:220,single:true,init:()=>({cond:[]}),outs:()=>[{id:'yes',label:'yes'},{id:'no',label:'no'}],
    fields:[{k:'cond',t:'cond',label:'Condition'}]},
  action:{label:'Action',icon:'⚡',color:'#f97316',w:220,single:true,init:()=>({acts:[]}),outs:()=>[{id:'next',label:'→'}],fields:[{k:'acts',t:'actions',label:'Do'}]},
  jump:{label:'Jump',icon:'↪',color:'#14b8a6',w:200,init:()=>({conv:''}),outs:()=>[],open:n=>n.data.conv&&App.openSheet(n.data.conv),
    fields:[{k:'conv',t:'sheetref',board:'dialogue',label:'Continue in conversation'}]},
  end:{label:'End',icon:'⏹',color:'#ef4444',w:120,init:()=>({}),outs:()=>[],fields:[{t:'info',html:()=>'Closes the conversation menu.'}]},
  quest:{label:'Quest',icon:'📜',color:'#eab308',w:250,
    init:()=>({name:'New quest',key:'',desc:'',giver:'',where:'',objectives:[],rewards:[],notes:''}),outs:()=>[{id:'unlocks',label:'unlocks →'}],
    fields:[{k:'name',t:'text',label:'Title'},{k:'key',t:'key',label:'Engine id'},{k:'desc',t:'textarea',label:'Description'},
      {k:'giver',t:'ref',kind:'character',label:'Quest giver',none:'(none)'},{k:'where',t:'ref',kind:'scene',label:'Location',none:'(any)'},
      {k:'objectives',t:'list',label:'Objectives',item:()=>({text:''}),fields:[{k:'text',t:'text',label:'Objective'}]},
      {k:'rewards',t:'list',label:'Reward items',item:()=>({item:''}),fields:[{k:'item',t:'ref',kind:'item',label:'Item'}]},
      {k:'notes',t:'textarea',label:'Notes'},{t:'info',html:n=>Info.quest(n)}]},
  item:{label:'Item',icon:'🎒',color:'#10b981',w:220,
    init:()=>({name:'New item',key:'',nameSv:'',look:'',icon:'',cat:'tool',notes:''}),outs:()=>[{id:'combine',label:'combine →'}],
    fields:[{k:'name',t:'text',label:'Name'},{k:'key',t:'key',label:'Engine id'},{k:'nameSv',t:'text',label:'Name (Swedish)'},
      {k:'look',t:'textarea',label:'Look description'},{k:'icon',t:'asset',label:'Inventory icon',atype:'icon'},
      {k:'cat',t:'select',label:'Category',opts:[['tool','Tool'],['key','Key'],['clue','Clue'],['consumable','Consumable'],['quest','Quest item'],['junk','Junk']]},
      {k:'notes',t:'textarea',label:'Notes'},{t:'info',html:n=>Info.item(n)}]},
  recipe:{label:'Combine',icon:'⚗️',color:'#14b8a6',w:210,init:()=>({text:'',consume:true}),outs:()=>[{id:'result',label:'result →'}],
    fields:[{k:'text',t:'textarea',label:'Player says'},{k:'consume',t:'bool',label:'Consume the inputs'},{t:'info',html:()=>'Connect exactly two items into this node and one or more result items out of it.'}]},
  beat:{label:'Story beat',icon:'⭐',color:'#f43f5e',w:240,init:()=>({title:'Beat',act:'Act 1',text:'',scene:'',chars:[]}),outs:()=>[{id:'next',label:'→'}],
    fields:[{k:'title',t:'text',label:'Title'},{k:'act',t:'text',label:'Act / chapter'},{k:'text',t:'textarea',label:'What happens'},
      {k:'scene',t:'ref',kind:'scene',label:'Scene',none:'(none)'},{k:'chars',t:'list',label:'Characters',item:()=>({c:''}),fields:[{k:'c',t:'ref',kind:'character',label:''}]}]},
  note:{label:'Sticky note',icon:'📝',color:'#fde68a',w:200,in:false,init:()=>({text:'',color:'#fde68a'}),outs:()=>[],
    fields:[{k:'text',t:'textarea',label:'Text'},{k:'color',t:'select',label:'Colour',opts:[['#fde68a','Yellow'],['#bbf7d0','Green'],['#bfdbfe','Blue'],['#fbcfe8','Pink'],['#e9d5ff','Purple'],['#fed7aa','Orange']]}]},
  frame:{label:'Frame',icon:'⬚',color:'#475569',w:420,in:false,init:()=>({title:'Frame',color:'#334155'}),outs:()=>[],
    fields:[{k:'title',t:'text',label:'Title'},{k:'color',t:'color',label:'Colour'},{t:'info',html:()=>'Dragging a frame moves everything inside it.'}]},
};
const EDGE_FIELDS={
  cast:[{k:'type',t:'select',label:'Relationship',opts:REL_TYPES.map(r=>[r,r])},{k:'label',t:'text',label:'Label (also the motive text if it turns hostile)'},
    {k:'w',t:'number',label:'Trust −3…+3 (blank = default for the type)'}],
  anim:[{k:'on',t:'select',label:'When',opts:TRIGGERS.map(t=>[t.t,t.label])},{k:'flag',t:'text',label:'Flag (flag triggers)'},
    {k:'s',t:'number',step:.1,label:'Seconds (timer)'},{k:'p',t:'number',step:.05,label:'Chance per second (random)'}],
};
const EDGE_INIT={cast:()=>({type:'knows',label:'',w:''}),anim:()=>({on:'always',flag:'',s:1,p:.2})};
// Which node kinds an out-port may connect to.
function canConnect(board,from,to){
  if(from.id===to.id)return false;const tk=KINDS[to.kind];if(tk.in===false)return false;
  if(board==='items')return(from.kind==='item'&&to.kind==='recipe')||(from.kind==='recipe'&&to.kind==='item');
  if(board==='cast')return['character','faction'].includes(to.kind);
  if(board==='anim')return to.kind==='state';
  if(board==='quests')return to.kind==='quest';
  if(board==='world')return to.kind==='scene';
  if(board==='story')return to.kind==='beat';
  return!['note','frame'].includes(to.kind);
}

// ---------- lookups ----------
const Q={
  sheets:b=>P.sheets.filter(s=>s.board===b),
  sheet:id=>P.sheets.find(s=>s.id===id),
  all(kind){const r=[];for(const s of P.sheets)for(const n of s.nodes)if(!kind||n.kind===kind)r.push(n);return r},
  node(id){for(const s of P.sheets)for(const n of s.nodes)if(n.id===id)return n;return null},
  sheetOf(id){return P.sheets.find(s=>s.nodes.some(n=>n.id===id))},
  name(n){if(!n)return'';const d=n.data;return d.name||d.title||(n.kind==='state'?d.name:KINDS[n.kind].label)},
  key(n){return n?(n.data.key||slug(n.data.name)||n.id):''},
  player(){return Q.all('character').find(c=>c.data.isPlayer)},
  spk(n){return n&&n.data.isPlayer?'player':Q.key(n)},
  hotspots(){const r=[];for(const s of Q.all('scene'))for(const hs of s.data.hotspots||[])r.push({scene:s,hs});return r},
  asset:id=>P.assets[id],
  convs:()=>Q.sheets('dialogue'),
  animOf:charId=>P.sheets.find(s=>s.board==='anim'&&s.owner===charId),
};
function refLabel(kind,id){if(kind==='conv'){const s=Q.sheet(id);return s?s.name:''}const n=Q.node(id);return n?Q.name(n):''}

// ---------- undo history ----------
const History={undo:[],redo:[],lastTag:null,lastT:0,
  snap(){return JSON.stringify({sheets:P.sheets,meta:P.meta,flags:P.flags,strings:P.strings})},
  checkpoint(tag){const now=Date.now();if(tag&&tag===this.lastTag&&now-this.lastT<1500){this.lastT=now;return}
    this.lastTag=tag;this.lastT=now;this.undo.push(this.snap());if(this.undo.length>150)this.undo.shift();this.redo=[]},
  restore(s){const o=JSON.parse(s);P.sheets=o.sheets;P.meta=o.meta;P.flags=o.flags;P.strings=o.strings;this.lastTag=null;App.afterRestore()},
  doUndo(){if(!this.undo.length)return toastMsg('Nothing to undo');this.redo.push(this.snap());this.restore(this.undo.pop())},
  doRedo(){if(!this.redo.length)return;this.undo.push(this.snap());this.restore(this.redo.pop())},
  reset(){this.undo=[];this.redo=[];this.lastTag=null}};
