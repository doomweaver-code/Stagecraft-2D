// A scripted example. The native handlers keep their closures and puzzle gates.
// Studio patches only the properties represented on the visual boards.
'use strict';
async function openNeonRain(){
  if(!confirm('Replace the current project with a fresh copy of Neon Rain? Save any changes first.'))return;
  try{
    if(!window.neonRainExample)await new Promise((ok,fail)=>{
      const s=document.createElement('script');
      s.src='../games/neon-rain/example.js';
      s.onload=ok;s.onerror=fail;document.head.append(s);
    });
    App.board='world';App.mode='graph';App.playScene='';
    App.load(clone(window.neonRainExample));
    toastMsg('Double-click a room to edit. Game → Original scripts contains the puzzle logic.',6000);
  }catch(e){alert('Cannot open Neon Rain. Check games/neon-rain/example.js. '+(e.message||''))}
}

function showNeonHandler(key,name){
  App.go('game');
  const panel=$('#neon-scripts'),area=$('textarea',panel);
  panel.open=true;
  const start=area.value.indexOf('SCENES.'+key+'=');
  const index=area.value.indexOf("{n:'"+name+"'",start);
  area.focus();
  area.setSelectionRange(Math.max(0,index),Math.max(0,index)+name.length+5);
  area.scrollTop=(area.value.slice(0,index).split('\n').length-3)*parseFloat(getComputedStyle(area).lineHeight);
  panel.scrollIntoView({block:'center'});
}

function neonScriptPanel(){
  const sources=P.neonRain.scripts;
  const area=h('textarea',{rows:18,spellcheck:'false',style:{width:'100%',fontFamily:'monospace',lineHeight:'20px',whiteSpace:'pre',overflow:'auto'}});
  const select=h('select',{},Object.keys(sources).map(name=>h('option',{value:name},name)));
  select.value='scenes.js';
  const refresh=()=>area.value=sources[select.value];
  select.onchange=refresh;refresh();
  area.oninput=()=>{sources[select.value]=area.value;App.touch(false)};
  return h('details',{id:'neon-scripts'},h('summary',{},'Original scripts · edit JavaScript'),
    h('p',{},'Rooms, hotspot bounds, plain verb text, item descriptions and speaker names come from the boards. Edit puzzle gates, exits, dialogue, animation and sound here. Keep scene IDs and hotspot order stable. Save a copy first. Script edits use native text undo.'),
    select,area);
}

function compileNeonRain({asset,resp,files,warn,mode}){
  const source=P.neonRain, quote=JSON.stringify;
  const parts=['audio','assets','characters','strings','items','scenes','screens','game'].map(name=>{
    const js=source.scripts[name+'.js'];
    return '// '+name+'.js\n'+js.replace(/ASSET\('([^']+)'\)/g,(_,path)=>{
      const ref=asset(source.assets[path]);
      if(!ref)throw Error('Missing Neon Rain asset: '+path);
      return ref;
    });
  });
  const patch=(expr,fields)=>parts.push('Object.assign('+expr+','+quote(fields)+');');
  patch('GAME',{id:P.meta.id,city:P.meta.city,title:{en:P.meta.title,sv:P.meta.titleSv}});
  for(const n of Q.all('scene')){
    const d=n.data,key=Q.key(n),scene='SCENES['+quote(key)+']';
    const {fy,minX,maxX,psc,tint,dark,refl}=d;
    patch(scene,{fy,minX,maxX,psc,tint,dark,refl});
    if(d.bg&&d.bg!==source.assets['bg/'+key+'.jpg'])parts.push('BGSRC['+quote(key)+']='+asset(d.bg)+';');
    const hs=d.hotspots.map(hs=>{
      const base=Number.isInteger(hs.sourceIndex)?scene+'.hs['+hs.sourceIndex+']':'{}';
      const fields={n:hs.name,r:hs.r,noWalk:hs.noWalk};
      if(hs.wx!=='')fields.wx=+hs.wx;
      if(hs.p)fields.p=hs.p;
      const verbs=[];
      for(const v of ['look','take','use','talk']){
        const code=resp(hs[v],'');
        if(code)verbs.push(v+':'+code);
      }
      return 'Object.assign({},'+base+','+quote(fields)+',{'+verbs.join(',')+'})';
    });
    parts.push(scene+'.hs=[\n'+hs.join(',\n')+'\n];');
  }
  for(const n of Q.all('item'))patch('ITEMS['+quote(Q.key(n))+']',{n:n.data.name,look:n.data.look});
  for(const n of Q.all('character'))patch('SPK['+quote(Q.spk(n))+']',{n:n.data.name,c:n.data.color});
  const prefix=mode==='files'?"var ASSET=window.ASSET||(p=>'../games/"+Export.folder()+"/assets/'+p);\n":'';
  return {code:prefix+parts.join('\n'),files,warn,gameJson:JSON.stringify({title:P.meta.title,scripts:['content.js']},null,2)};
}
