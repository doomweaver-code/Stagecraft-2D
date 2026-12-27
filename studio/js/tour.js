'use strict';
// Each entry opens the actual editor with an isolated, editable example.
const barLesson=new URLSearchParams(location.search).get('study')==='bar';
const lessons=[
 barLesson?
 ['layers','Scene editor','Vector layers','bar','Use Masks only, then Shift-click L1 to isolate the stools. Drag a corner, then undo. Select Collision only to compare the footprint.']:
 ['layers','Scene editor','Vector layers','jetty','Shift-click L3 to isolate the boat and post. Select the boat to edit its outline. Compare Collision only and then try Play.'],
 ['walk','Scene editor','Terrain and camera','harbour','Inspect the wide camera, stairs, canal, deep water, fire escape ladder, manhole and delivery lane. Select a polygon to inspect its conditions and hazards.'],
 ['props','Scene editor','Interactive objects','harbour','Select Bins for conditional container contents. Compare Duct tape, the live cable and the exit to see pickup, action and door settings.'],
 ['game','Game','Project settings','harbour','Explore the start scene, theme, assets, shortcuts, cinematics and deduction settings. Save downloads a project. Export creates game files. Use a new folder for experiments.'],
 ['world','World','Rooms and exits','harbour','Follow a dotted exit between rooms. Double-click a scene to place hotspots or drag from an exit port to create a connection. Press F to fit.'],
 ['cast','Cast','Characters and factions','harbour','Select Mona to explore her traits, relationships and agenda. Drag between character cards to add a relationship.'],
 ['anim','Animation','Movement and transitions','harbour','Follow Entry to idle. Inspect the talk and fidget transitions or add a sprite sheet to a movement state. See the sprite tutorial for frame settings.'],
 ['dialogue','Dialogue','Choices and conditions','harbour','Follow Mona’s conversation from the start node. Select a choice to inspect its options, then inspect outgoing links and actions.'],
 ['items','Items','Combine two objects','harbour','Follow the duct tape and torn note into the recipe. Select an item to see where it enters the inventory and which interactions use it.'],
 ['quests','Quests','Quest dependencies','harbour','Select a quest and follow the references to actions that start and finish it. Trace the links between objectives.'],
 ['story','Story','Plan the story','harbour','Open a beat to see its act, cast and scene. Connect beats, add a note and group cards with a frame.'],
 ['timeline','Timeline','Clock and agendas','harbour','Follow Vic through the evening. Pick a step to edit its time, route, conditions, private speech or actions. Compare the chart before and after.'],
 ['case','Case','Generate a mystery','manor','Inspect suspects, rooms, weapons, motives, secrets and detective profiles. Scroll to Generator preview and vary the seed to compare cases.'],
 ['cinema','Dialogue','Opening cutscene','manor','Select the cutscene in Opening. Inspect its sequence of camera, movement and speech cues. Compare the result in Playtest.'],
 ['investigate','Playtest','Investigate the manor','manor','Start with the title screen. Try a detective profile, question a suspect and inspect the notebook. Compare pursuit and evidence in Case with accusation rules under Game → Deduction.'],
 ['flags','Flags','Trace game state','harbour','Follow a flag from an action that writes it to a condition that reads it. Click a reference to jump to the source.'],
 ['strings','Strings','Translate dialogue','harbour','Find a line, edit its Swedish translation and inspect the source. Try CSV export or import. Press F2 in the running game to switch languages.'],
 ['problems','Problems','Repair a broken link','harbour','One pickup deliberately has no item. Click the error, assign Duct tape, then revisit Problems. This fault only exists in the lesson copy.'],
 ['play','Playtest','Live debugging','harbour','Run from a room or from the title. Give yourself an item, inspect quest progress and change flags. Click in the game and use F4 to inspect animation states.'],
 ['source','Game','Scripted example','neon','Open Original scripts to inspect custom code. In World, open Apartment and select the terminal, then View original handler. Save a separate remix before editing.']
];
function startLesson(i){
 const [id,board,title,sample,tip]=lessons[i];
 const p=sample==='jetty'?clone(window.jettyStudy):sample==='bar'?buildBarStudy():sample==='neon'?clone(window.neonRainExample):sample==='manor'?buildManorSample():buildSample();
 p.meta.id='tour_'+id;
 if(id==='problems')p.sheets.find(s=>s.board==='world').nodes.flatMap(n=>n.data.hotspots||[]).find(x=>x.type==='pickup').pick.item='';
 App.topMode='full';App.hideSide=App.hideInsp=false;
 const link=n=>'index.html?lesson='+lessons[n][0];
 const select=h('select',{'aria-label':'Choose a lesson',onchange:e=>location.href=link(+e.target.value)},
   lessons.map((l,n)=>h('option',{value:n,selected:n===i},(n+1)+' · '+l[2])));
 const bar=h('div',{id:'lessonbar'},h('a',{href:'showcase.html'},'All lessons'),select,
   h('div',{},tip,' ',h('b',{},'Practice copy · Save before leaving.')),
   h('a',{href:i+1<lessons.length?link(i+1):'showcase.html'},i+1<lessons.length?'Next →':'Finish'));
 document.body.prepend(bar);
 App.load(p,true);document.getElementById('saved').textContent='Practice';
 if(['layers','walk','props'].includes(id)){
   const sc=Q.all('scene').find(s=>s.data.key===({layers:sample,walk:'harbour',props:'street'})[id]);
   Scene.showLayers=true;Scene.showMasks=true;Scene.showList=false;Scene.showTools=id!=='layers';Scene.hideHead=false;App.openScene(sc.id);
   if(id==='layers'){for(const k of HS_TYPES)Scene.vis['h:'+k.t]=false;for(const k of AREA_TYPES)Scene.vis['a:'+k.t]=k.t==='mask';Scene.render()}
   if(id==='props')Scene.select(sc.data.hotspots.find(a=>a.name==='Bins').id);
 }else if(id==='cinema'||id==='dialogue'){
   App.openSheet(Q.sheets('dialogue').find(s=>s.name===(id==='cinema'?'Opening':'Talk to Mona')).id);
   if(id==='cinema')Graph.select(Graph.sheet.nodes.find(n=>n.kind==='cutscene').id);
 }else{
   const tab=({source:'game',investigate:'play'})[id]||id;
   if(tab==='play')App.autoRun=id==='play';
   App.go(tab);
   if(id==='source')document.querySelector('#neon-scripts').open=true;
   const kind={anim:'state',cast:'character',items:'recipe',quests:'quest',story:'beat'}[id];
   if(kind){
     const n=Graph.sheet.nodes.find(n=>n.kind===kind&&(id!=='cast'||n.data.name==='Mona'));
     if(n)Graph.select(n.id);
   }
 }
 new ResizeObserver(()=>App.fitTop()).observe(bar);
}
