// Scene editor: background/world size, classic floor line or 2D walk areas (floor, stairs, water, holes) and ladders, perspective, camera view, lights, hotspots (doors, containers, pickups, NPCs, props) drawn as rectangles.
'use strict';
const IMGS=new Map();
function imgOf(a){if(!a)return null;let im=IMGS.get(a.id);if(!im||im._src!==a.data){im=new Image();im._src=a.data;im.src=a.data;im.onload=()=>Scene.draw&&Scene.draw();IMGS.set(a.id,im)}return im.complete&&im.naturalWidth?im:null}
// First frame of a character's entry state, for previews.
function charFrame(charId){const sh=Q.animOf(charId);if(!sh)return null;const en=sh.nodes.find(n=>n.kind==='entry'),e=en&&sh.edges.find(x=>x.from===en.id);
  const st=sh.nodes.find(n=>n.id===(e?e.to:''))||sh.nodes.find(n=>n.kind==='state');if(!st)return null;const im=imgOf(Q.asset(st.data.sheet));if(!im)return null;
  return{im,sw:st.data.cw||im.naturalWidth,sh:st.data.ch||im.naturalHeight}}

const CONTAINER_MODES=[['inside','Inside (drawer / chest / cabinet / box)'],['under','Underneath (pillow / mattress / cushion / rug)'],['on','On surface (desk / table / shelf / bench)'],['behind','Behind (painting / cabinet / tapestry)']];
const CONTAINER_GROUP={t:'group',label:'📦 Container, Stash & Hiding Behavior',open:s=>!!(s.type==='container'||(s.box&&(s.box.on||s.box.hideSpot||(s.box.items&&s.box.items.length)))),fields:[
  {k:'box.on',t:'bool',label:'Act as container / stash (can hold items, case clues & stashed objects)',show:s=>s.type!=='container'},
  {k:'box.mode',t:'select',label:'Placement mode',opts:CONTAINER_MODES,show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.items',t:'list',label:'Initial contents',item:()=>({item:''}),fields:[{k:'item',t:'ref',kind:'item',label:''}],show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.allowPut',t:'bool',label:'Allow player & NPCs to stash items here (Use <item> on prop)',show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.tellText',t:'text',label:'Look tell when something is inside/under (optional)',ph:'e.g. A corner of folded paper peeks from beneath the pillow.',show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.openText',t:'text',label:'Open / search text',ph:'Inside you find…',show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.emptyText',t:'text',label:'Empty text',ph:"There's nothing hidden here.",show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.key',t:'ref',kind:'item',label:'Locked — key item',none:'(not locked)',show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.consume',t:'bool',label:'Key is used up',show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.cond',t:'cond',label:'Openable only if',show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.lockedText',t:'text',label:'Locked text',show:s=>s.type==='container'||(s.box&&s.box.on)},
  {k:'box.hideSpot',t:'bool',label:'Player can hide inside this prop (Use when empty to slip in/out of hiding)'}
]};
const HS_FIELDS={
  common:[{k:'name',t:'text',label:'Name (shown on hover)'},{k:'type',t:'select',label:'Type',opts:HS_TYPES.map(t=>[t.t,t.label])},
    {k:'wx',t:'number',label:'Walk-to x (blank = centre)'},{k:'wy',t:'number',label:'Walk-to y (2D walk scenes; blank = bottom edge)'},
    {k:'noWalk',t:'bool',label:'Disable walk-to (do not center walker on this prop — for carpets, jetties, floors, ceilings)'},
    {k:'show',t:'cond',label:'Visible only if'}],
  prop:[CONTAINER_GROUP],
  interactable:[CONTAINER_GROUP],
  door:[{t:'group',label:'🚪 Exit',open:true,fields:[{k:'exit.scene',t:'ref',kind:'scene',label:'Leads to',none:'(nowhere)'},{k:'exit.x',t:'number',label:'Arrive at x'},{k:'exit.y',t:'number',label:'Arrive at y (2D walk target; blank = nearest walkable)'},
    {k:'exit.cond',t:'cond',label:'Passable only if'},{k:'exit.blocked',t:'text',label:'Blocked text',ph:"It won't budge."},
    {k:'exit.key',t:'ref',kind:'item',label:'Unlocked by item (use on door)',none:'(no key)'},{k:'exit.keyText',t:'text',label:'Unlock text',ph:'Click. Unlocked.'},{k:'exit.lock',t:'bool',label:'Starts locked until a Lock/unlock action opens it (Game settings → Interaction)'}]}],
  pickup:[{t:'group',label:'✋ Pickup',open:true,fields:[{k:'pick.item',t:'ref',kind:'item',label:'Gives item',none:'(choose)'},{k:'pick.text',t:'text',label:'Get text',ph:'Got it.'},
    {k:'pick.keep',t:'bool',label:'Stay visible after taking'}]}],
  container:[CONTAINER_GROUP],
  npc:[{t:'group',label:'🧑 Character',open:true,fields:[{k:'npc.char',t:'ref',kind:'character',label:'Character',none:'(choose)'},{k:'npc.conv',t:'sheetref',label:'Talk starts'},
    {k:'npc.x',t:'number',label:'Stand x (blank = centre)'},{k:'npc.y',t:'number',label:'Feet y (blank = floor)'},{k:'npc.h',t:'number',label:'Height (blank = character)'},
    {k:'npc.face',t:'select',label:'Facing',opts:[['1','Right'],['-1','Left']]}]}],
  verbs:[{t:'group',label:'💬 Verb responses',open:true,fields:[{k:'look',t:'resp',label:'👁 Look'},{k:'take',t:'resp',label:'✋ Get'},{k:'use',t:'resp',label:'⚙ Use'},{k:'talk',t:'resp',label:'🗣 Talk'}]},
    {k:'items',t:'list',label:'🎒 Use item on this',item:()=>({item:'',resp:[{cond:[],who:'',text:'',acts:[]}]}),fields:[{k:'item',t:'ref',kind:'item',label:'Item'},{k:'resp',t:'resp',label:'Response'}]}],
};

const AREA_FIELDS=[{k:'name',t:'text',label:'Name'},{k:'t',t:'select',label:'Type',opts:AREA_TYPES.map(t=>[t.t,t.label])},
  {k:'layer',t:'select',label:'Mask depth layer (1 = Front … 8 = Back)',opts:MASK_LAYERS.map(l=>[String(l.n),l.label]),show:a=>a.t==='mask'},
  {k:'base',t:'number',label:'Mask base y (characters whose feet are above this are hidden; blank = bottom of the shape)',show:a=>a.t==='mask'},
  {k:'sc',t:'number',step:.05,label:'Character scale here (blank = perspective)',show:a=>WALK_ONLY(a.t)},
  {k:'cond',t:'cond',label:'Active only if (an inactive area is ignored, e.g. a covered hole)'}];
const HOLE_FIELDS=[{t:'group',label:'🕳 Falling in',open:true,fields:[{k:'trap',t:'bool',label:'Trap: walking over it makes you fall'},
  {k:'to',t:'ref',kind:'scene',label:'Fall into scene',none:'(stay in this scene)'},
  {k:'x',t:'number',label:'Land at x (blank = back where you were)'},{k:'y',t:'number',label:'Land at y'},
  {k:'drop',t:'bool',label:'Arrive by dropping in from above'},
  {k:'fatal',t:'select',label:'Deadly',opts:[['','No, the player survives'],['fall','Falling to death (never lands)'],['impact','Fall damage (dies on landing)']]},
  {k:'kt',t:'text',label:'Game-over message (blank = default)'},
  {k:'on',t:'resp',label:'After landing'}]}];
const KILL_FIELDS=[{t:'group',label:'☠ Deadly',open:a=>!!a.kill,fields:[{k:'kill',t:'select',label:'Kills the player by',opts:[['','(not deadly)'],...DEATH_CAUSES]},
  {k:'ks',t:'number',step:.5,label:'Seconds inside before it kills (0 = at once; e.g. 8 to drown in deep water)'},
  {k:'kt',t:'text',label:'Game-over message (blank = default)'},
  {t:'info',html:()=>'Instantly deadly areas are avoided when walking; the player only enters them when you click inside. Timed areas show a meter (AIR for drowning).'}]}];
const AREA_PRI_ED={block:6,hole:5,deep:4,water:3,stairs:2,floor:1,mask:0};
const nv=v=>v===''||v==null||isNaN(+v)?null:+v;
function pip(p,x,y){let c=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const xi=p[i],yi=p[i+1],xj=p[j],yj=p[j+1];
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/((yj-yi)||1e-9)+xi)c=!c}return c}
function segDist(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1,t=clamp(((x-a[0])*dx+(y-a[1])*dy)/l,0,1);return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)}
const rectP=r=>[r[0],r[1],r[0]+r[2],r[1],r[0]+r[2],r[1]+r[3],r[0],r[1]+r[3]];
function syncR(s){if(!s.p||s.p.length<6)return;const xs=s.p.filter((_,i)=>!(i%2)),ys=s.p.filter((_,i)=>i%2),x=Math.min(...xs),y=Math.min(...ys);s.r=[x,y,Math.max(8,Math.max(...xs)-x),Math.max(8,Math.max(...ys)-y)]}

const Scene={
  node:null,sel:null,selA:null,selL:null,tool:'select',drag:null,tol:9,vis:{},zoom:1,panX:0,panY:0,spaceHeld:false,maskLayer:1,
  hideHead:localStorage.getItem('stagecraft.scHideHead')==='1',
  showTools:localStorage.getItem('stagecraft.scTools')!=='0',
  showLayers:localStorage.getItem('stagecraft.scLayers')!=='0',
  showMasks:localStorage.getItem('stagecraft.scMasks')!=='0',
  showList:localStorage.getItem('stagecraft.scList')!=='0',
  toggleHead(){
    this.hideHead=!this.hideHead;
    try{localStorage.setItem('stagecraft.scHideHead',this.hideHead?'1':'0')}catch(e){}
    this.render();
    toastMsg(this.hideHead?'Scene header hidden (full-canvas view — click ▾ Toolbar to restore)':'Scene header restored');
  },
  toggleBar(k){
    const map={tools:['showTools','stagecraft.scTools'],layers:['showLayers','stagecraft.scLayers'],masks:['showMasks','stagecraft.scMasks'],list:['showList','stagecraft.scList']}[k];
    if(!map)return;
    this.hideHead=false;
    try{localStorage.setItem('stagecraft.scHideHead','0')}catch(e){}
    this[map[0]]=!this[map[0]];
    try{localStorage.setItem(map[1],this[map[0]]?'1':'0')}catch(e){}
    this.render();
  },
  toggleAllBars(){
    if(this.hideHead){
      this.hideHead=false;
      this.showTools=this.showLayers=this.showMasks=this.showList=true;
      try{
        localStorage.setItem('stagecraft.scHideHead','0');
        localStorage.setItem('stagecraft.scTools','1');
        localStorage.setItem('stagecraft.scLayers','1');
        localStorage.setItem('stagecraft.scMasks','1');
        localStorage.setItem('stagecraft.scList','1');
      }catch(e){}
      this.render();
      toastMsg('Scene toolbars expanded');
      return;
    }
    const anyOpen=this.showTools||this.showLayers||this.showMasks||this.showList;
    if(anyOpen){
      this.showTools=this.showLayers=this.showMasks=this.showList=false;
      try{
        localStorage.setItem('stagecraft.scTools','0');
        localStorage.setItem('stagecraft.scLayers','0');
        localStorage.setItem('stagecraft.scMasks','0');
        localStorage.setItem('stagecraft.scList','0');
      }catch(e){}
      this.render();
      toastMsg('Scene toolbars collapsed (press T again to hide top bar completely)');
    }else{
      this.hideHead=true;
      try{localStorage.setItem('stagecraft.scHideHead','1')}catch(e){}
      this.render();
      toastMsg('Scene header hidden (press T or click ▾ Toolbar to restore)');
    }
  },
  mount(el){this.el=el;
    addEventListener('keydown',e=>{if(e.code==='Space'&&App.mode==='scene'&&!e.target.closest?.('input,textarea,select,[contenteditable="true"]')){this.spaceHeld=true;if(this.cv)this.cv.classList.add('panning')}});
    addEventListener('keyup',e=>{if(e.code==='Space'){this.spaceHeld=false;if(this.cv&&this.tool!=='pan')this.cv.classList.remove('panning')}})},
  open(node){const same=this.node===node;this.node=node;this.sel=this.selA=this.selL=null;this.tool='select';
    if(!same){this.zoom=1;this.panX=0;this.panY=0}
    for(const s of node.data.hotspots||[])if(s.type==='door'&&!s.p)s.p=rectP(s.r);
    for(const a of node.data.walk||[])if(a.t==='mask'&&!a.layer)a.layer=1;
    this.render()},
  shA(a){if(a.id===this.selA)return true;if(this.vis['a:'+a.t]===false)return false;if(a.t==='mask')return this.vis['m:'+maskLayerOf(a)]!==false;return true},
  shH(s){return this.vis['h:'+s.type]!==false||s.id===this.sel},
  get d(){return this.node.data},
  get WH(){return worldSize(this.d)},
  get two(){return is2DScene(this.d)},
  hs(id){return(this.d.hotspots||[]).find(x=>x.id===id)},
  area(id){return(this.d.walk||[]).find(a=>a.id===id)},
  link(id){return(this.d.links||[]).find(l=>l.id===id)},
  locks(){const d=this.d;if(!d.locks||typeof d.locks!=='object')d.locks={};return d.locks},
  lockKeyOf(it){if(!it)return'';if(it.type)return'h:'+it.type;if(it.t==='ladder'||it.a&&it.b)return'l';return'a:'+(it.t||'floor')},
  layerLabelOf(k){if(k==='l')return'Ladder';if(k.startsWith('m:'))return(MASK_LAYER[+k.slice(2)]?.label||k)+' mask depth layer';if(k.startsWith('a:'))return(AREA_TYPE[k.slice(2)]?.label||k.slice(2))+' layer';if(k.startsWith('h:'))return(HS_TYPE[k.slice(2)]?.label||k.slice(2))+' layer';return k},
  isLayerLocked(k){return!!(this.d&&this.d.locks&&this.d.locks[k])},
  isItemLocked(it){return!!(it&&(it.locked||this.isLayerLocked(this.lockKeyOf(it))||(it.t==='mask'&&this.isLayerLocked('m:'+maskLayerOf(it)))))},
  lockReason(it){if(!it)return'';const k=this.lockKeyOf(it);if(this.isLayerLocked(k))return`🔒 ${this.layerLabelOf(k)} is locked — click its padlock in the layer bar to unlock`;
    if(it.t==='mask'){const mk='m:'+maskLayerOf(it);if(this.isLayerLocked(mk))return`🔒 ${this.layerLabelOf(mk)} is locked — click its padlock in the mask depth bar to unlock`}
    if(it.locked)return`🔒 "${it.name||this.layerLabelOf(k)}" is locked — click its padlock to unlock`;return''},
  setMaskLayer(a,n){if(!a||a.t!=='mask')return;if(this.isItemLocked(a))return toastMsg(this.lockReason(a));
    const L=clamp(Math.round(+n||1),1,8);if(maskLayerOf(a)===L)return;
    History.checkpoint();a.layer=L;this.maskLayer=L;App.touch(false);this.render();App.inspect();
    toastMsg(`▱ Moved "${a.name||'Mask'}" to ${MASK_LAYER[L]?.label||'Layer '+L}`)},
  toggleLayerLock(k,label){History.checkpoint();const L=this.locks(),on=!L[k];if(on)L[k]=true;else delete L[k];
    App.touch(false);this.render();App.inspect();toastMsg(on?`🔒 Locked ${label||this.layerLabelOf(k)} (protected from edits & automatic updates)`:`🔓 Unlocked ${label||this.layerLabelOf(k)}`)},
  toggleItemLock(it,label){if(!it)return;History.checkpoint();it.locked=!it.locked;
    App.touch(false);this.render();App.inspect();toastMsg(it.locked?`🔒 Locked "${label||it.name||'item'}" (protected from edits & automatic updates)`:`🔓 Unlocked "${label||it.name||'item'}"`)},
  setAllLocks(v){History.checkpoint();const L=this.locks();
    for(const t of AREA_TYPES){if(v)L['a:'+t.t]=true;else delete L['a:'+t.t]}
    for(const t of HS_TYPES){if(v)L['h:'+t.t]=true;else delete L['h:'+t.t]}
    for(const ml of MASK_LAYERS){if(!v)delete L['m:'+ml.n]}
    if(v)L.l=true;else delete L.l;
    if(!v){for(const a of this.d.walk||[])a.locked=false;for(const s of this.d.hotspots||[])s.locked=false;for(const l of this.d.links||[])l.locked=false}
    App.touch(false);this.render();App.inspect();toastMsg(v?'🔒 All layers locked in this scene':'🔓 All layers & items unlocked in this scene')},
  tip(){const t=this.tool;
    if(t==='pan')return'Drag to pan · Wheel to zoom in/out · 0 to reset zoom';
    if(t==='select')return this.two?'Drag to move · drag corners to reshape · drag a + to add a corner · double-click a corner to remove · Wheel to zoom · Space+drag to pan':'Drag to move · corner to resize · drag markers for floor, bounds, walk-to · draw a Floor area for 2D walking';
    if(t==='ladder')return'Drag from one end of the ladder to the other (both ends on walk areas)';
    if(t.startsWith('a:'))return AREA_TYPE[t.slice(2)].hint+' Drag a rectangle, then reshape it.';
    return'Drag on the picture to draw'},
  baseW(){const w=this.wrap&&this.wrap.clientWidth?this.wrap.clientWidth-2:0;return Math.min(1200,Math.max(640,w||960))},
  applyZoom(){if(!this.cv)return;const[W,H]=this.WH,z=clamp(this.zoom||1,.5,24);this.zoom=z;
    const bw=this.baseW(),cw=Math.round(bw*z),ch=Math.round(cw*H/W);
    if(z===1){this.cv.style.width='100%';this.cv.style.maxWidth='1200px';this.cv.style.height=''}
    else{this.cv.style.width=cw+'px';this.cv.style.maxWidth='none';this.cv.style.height=ch+'px'}
    if(this.zBtn)this.zBtn.textContent=Math.round(z*100)+'%'},
  setZoom(z,mx,my,fx,fy){const wrap=this.wrap,cv=this.cv;if(!wrap||!cv)return;
    const wr=wrap.getBoundingClientRect();
    if(mx==null){mx=wr.width/2;my=wr.height/2}
    if(fx==null){const ow=cv.offsetWidth||1,oh=cv.offsetHeight||1;fx=(wrap.scrollLeft+mx)/ow;fy=(wrap.scrollTop+my)/oh}
    this.zoom=clamp(Math.round(z*100)/100,.5,24);
    this.applyZoom();
    if(this.zoom===1){wrap.scrollLeft=this.panX=0;wrap.scrollTop=this.panY=0}
    else{const nw=cv.offsetWidth||1,nh=cv.offsetHeight||1;
      wrap.scrollLeft=this.panX=Math.max(0,Math.round(fx*nw-mx));
      wrap.scrollTop=this.panY=Math.max(0,Math.round(fy*nh-my))}
    this.draw()},
  stepZoom(mult){this.setZoom((this.zoom||1)*mult)},
  wheel(e){if(!this.wrap||!this.cv)return;e.preventDefault();
    const wr=this.wrap.getBoundingClientRect(),mx=e.clientX-wr.left,my=e.clientY-wr.top;
    const ow=this.cv.offsetWidth||1,oh=this.cv.offsetHeight||1,fx=(this.wrap.scrollLeft+mx)/ow,fy=(this.wrap.scrollTop+my)/oh;
    const f=e.deltaY<0?1.18:1/1.18;this.setZoom((this.zoom||1)*f,mx,my,fx,fy)},
  render(){const el=this.el;if(this.wrap){this.panX=this.wrap.scrollLeft;this.panY=this.wrap.scrollTop}
    el.innerHTML='';el.classList.toggle('zen',!!this.hideHead);const d=this.d,[W,H]=this.WH;
    const tb=(t,label,col,title)=>h('button',{class:'tool'+(this.tool===t?' on':''),style:col?{'--c':col}:{},title:title||'',onclick:()=>{this.tool=t;this.render()}},label);
    this.zBtn=h('button',{class:'mini',title:'Reset zoom to 100% (Shortcut: 0)',onclick:()=>this.setZoom(1)},Math.round((this.zoom||1)*100)+'%');
    const zCtrls=h('span',{class:'zgrp'},
      h('span',{class:'muted'},'🔍'),
      h('button',{class:'mini',title:'Zoom out (-)',onclick:()=>this.stepZoom(0.8)},'−'),
      this.zBtn,
      h('button',{class:'mini',title:'Zoom in (+)',onclick:()=>this.stepZoom(1.25)},'+'),
      h('button',{class:'mini',title:'Zoom 200% for mask editing',onclick:()=>this.setZoom(2)},'2×'),
      h('button',{class:'mini',title:'Zoom 400% for fine mask corners',onclick:()=>this.setZoom(4)},'4×'),
      h('button',{class:'mini',title:'Zoom 1200% for pixel-level work',onclick:()=>this.setZoom(12)},'12×'));
    const anyBar=this.showTools||this.showLayers||this.showMasks||this.showList;
    const headBar=this.hideHead?null:h('div',{class:'stools sheadbar'},
      h('button',{class:'mini',onclick:()=>App.openSheet(Q.sheetOf(this.node.id).id)},'← World'),
      h('b',{class:'stitle',title:Q.name(this.node)},Q.name(this.node)),
      tb('select','⬚ Select'),
      tb('pan','✋ Pan','#94a3b8','Drag to pan the zoomed scene (or hold Space / middle-mouse drag)'),
      h('span',{class:'muted'},'│'),
      h('button',{class:'mini'+(this.showTools?' on':''),title:'Show/hide Draw & Walk tool buttons',onclick:()=>this.toggleBar('tools')},'🛠 Draw '+(this.showTools?'▾':'▸')),
      h('button',{class:'mini'+(this.showLayers?' on':''),title:'Show/hide Layers & Locks bar',onclick:()=>this.toggleBar('layers')},'👁 Layers '+(this.showLayers?'▾':'▸')),
      this.two?h('button',{class:'mini'+(this.showMasks?' on':''),title:'Show/hide Mask Depth L1–L8 bar',onclick:()=>this.toggleBar('masks')},'▱ Masks '+(this.showMasks?'▾':'▸')):null,
      h('button',{class:'mini'+(this.showList?' on':''),title:'Show/hide bottom Hotspot & Area chip list',onclick:()=>this.toggleBar('list')},'📋 List '+(this.showList?'▾':'▸')),
      h('button',{class:'mini',title:'Collapse or expand Scene Editor toolbars (Shortcut: T)',onclick:()=>this.toggleAllBars()},anyBar?'▴ Bars':'▾ Bars'),
      h('button',{class:'mini',title:'Hide entire Scene Editor top header for 100% canvas view',onclick:()=>this.toggleHead()},'⏫ Hide top'),
      zCtrls);
    const zenPill=this.hideHead?h('div',{class:'sc-pill'},
      h('button',{class:'mini',onclick:()=>App.openSheet(Q.sheetOf(this.node.id).id)},'← World'),
      h('button',{class:'mini on',title:'Restore Scene Editor header bar (T)',onclick:()=>this.toggleHead()},'▾ '+Q.name(this.node)),
      h('button',{class:'mini'+(this.tool==='select'?' on':''),onclick:()=>{this.tool='select';this.render()}},'⬚'),
      h('button',{class:'mini'+(this.tool==='pan'?' on':''),onclick:()=>{this.tool='pan';this.render()}},'✋'),
      this.zBtn):null;
    const tools=!this.hideHead&&this.showTools?h('div',{class:'stools'},
      h('span',{class:'muted'},'🛠 Draw:'),
      HS_TYPES.map(t=>tb(t.t,'+ '+t.label,t.color,'Draw a '+t.label+' — '+t.hint)),
      h('span',{class:'muted'},'│ Walk:'),
      AREA_TYPES.map(t=>tb('a:'+t.t,'▱ '+t.label,t.color,t.hint)),
      tb('ladder','🪜 Ladder','#d4a373','Climbable link between two walk areas'),
      h('span',{class:'muted'},this.tip())):null;
    const cnt=(arr,f)=>(arr||[]).filter(f).length,
      chip=(k,label,col,n)=>{const lk=this.isLayerLocked(k);
        return h('span',{class:'lchip'+(lk?' locked':''),style:{'--c':col}},
          h('button',{class:'tool'+(this.vis[k]!==false?' on':''),style:{'--c':col},title:'Show or hide '+label+' in this editor view (does not change the game)',onclick:()=>{this.vis[k]=this.vis[k]===false;this.render()}},label+' '+n),
          h('button',{class:'llock',title:lk?`Unlock ${label} layer (currently protected from edits & automatic updates)`:`Lock ${label} layer to protect from accidental edits & automatic updates`,onclick:e=>{e.stopPropagation();this.toggleLayerLock(k,label+' layer')}},lk?'🔒':'🔓'))},
      setAll=v=>{for(const t of AREA_TYPES)this.vis['a:'+t.t]=v;for(const t of HS_TYPES)this.vis['h:'+t.t]=v;for(const ml of MASK_LAYERS)this.vis['m:'+ml.n]=v;this.vis.l=v;this.render()},
      filt=!this.hideHead&&this.showLayers?h('div',{class:'stools'},h('span',{class:'muted'},'👁 Layers:'),
        this.two?AREA_TYPES.map(t=>chip('a:'+t.t,t.label,t.color,cnt(d.walk,a=>a.t===t.t))):null,
        HS_TYPES.map(t=>chip('h:'+t.t,t.label,t.color,cnt(d.hotspots,s=>s.type===t.t))),
        this.two?chip('l','Ladder','#d4a373',(d.links||[]).length):null,
        h('button',{class:'btn',onclick:()=>setAll(true)},'All'),h('button',{class:'btn',onclick:()=>setAll(false)},'None'),
        h('button',{class:'btn',title:'Hide everything except mask areas',onclick:()=>{setAll(false);this.vis['a:mask']=true;for(const ml of MASK_LAYERS)this.vis['m:'+ml.n]=true;this.render()}},'Masks only'),
        h('button',{class:'btn',title:'Hide everything except collision areas',onclick:()=>{setAll(false);this.vis['a:block']=true;this.render()}},'Collision only'),
        h('button',{class:'btn',title:'Hide everything except doors',onclick:()=>{setAll(false);this.vis['h:door']=true;this.render()}},'Doors only'),
        h('button',{class:'btn',title:'Lock all layers in this scene against edits & automatic updates',onclick:()=>this.setAllLocks(true)},'🔒 Lock all'),
        h('button',{class:'btn',title:'Unlock all layers & items in this scene',onclick:()=>this.setAllLocks(false)},'🔓 Unlock all')):null;
    const selMask=this.selA&&this.area(this.selA);
    const maskDepthBar=!this.hideHead&&this.showMasks&&this.two&&this.vis['a:mask']!==false?h('div',{class:'stools'},
      h('span',{class:'muted'},'▱ Mask Depth (1 Front → 8 Back):'),
      MASK_LAYERS.map(ml=>{const k='m:'+ml.n,n=cnt(d.walk,a=>a.t==='mask'&&maskLayerOf(a)===ml.n),lk=this.isLayerLocked(k),isCur=(selMask&&selMask.t==='mask'?maskLayerOf(selMask):this.maskLayer)===ml.n;
        return h('span',{class:'lchip'+(lk?' locked':''),style:{'--c':ml.color,outline:isCur?'1.5px solid '+ml.color:''}},
          h('button',{class:'tool'+(this.vis[k]!==false?' on':''),style:{'--c':ml.color},title:`${ml.label}: click to show/hide · Shift+click to solo this depth layer · Alt+click to move selected mask to ${ml.label}`,
            onclick:e=>{if(e.altKey&&selMask&&selMask.t==='mask'){this.setMaskLayer(selMask,ml.n);return}
              if(e.shiftKey){const only=MASK_LAYERS.every(x=>x.n===ml.n?this.vis['m:'+x.n]!==false:this.vis['m:'+x.n]===false);
                for(const x of MASK_LAYERS)this.vis['m:'+x.n]=only?true:x.n===ml.n;this.maskLayer=ml.n;this.render();return}
              this.maskLayer=ml.n;this.vis[k]=this.vis[k]===false;this.render()}},`${ml.short} (${n})`),
          h('button',{class:'llock',title:lk?`Unlock ${ml.label}`:`Lock ${ml.label} against accidental edits`,onclick:e=>{e.stopPropagation();this.toggleLayerLock(k,ml.label)}},lk?'🔒':'🔓'))}),
      h('button',{class:'btn',title:'Show all 8 mask depth layers',onclick:()=>{for(const ml of MASK_LAYERS)this.vis['m:'+ml.n]=true;this.render()}},'All L1–L8'),
      selMask&&selMask.t==='mask'?h('span',{class:'muted'},`Selected "${selMask.name||'Mask'}" on L${maskLayerOf(selMask)} — use [ / ] or L1–L8 in inspector to move depth`):null):null;
    const cls='scv'+(this.tool==='pan'||this.spaceHeld?' panning':this.tool!=='select'?' drawing':'');
    this.cv=h('canvas',{width:W,height:H,class:cls,style:{aspectRatio:W+'/'+H}});
    this.cv.addEventListener('pointerdown',e=>this.down(e));this.cv.addEventListener('pointermove',e=>this.move(e));
    this.cv.addEventListener('pointerup',e=>this.up(e));this.cv.addEventListener('dblclick',e=>this.dbl(e));
    this.wrap=h('div',{class:'swrap'},this.cv);
    this.wrap.addEventListener('wheel',e=>this.wheel(e),{passive:false});
    this.wrap.addEventListener('scroll',()=>{this.panX=this.wrap.scrollLeft;this.panY=this.wrap.scrollTop});
    const item=(on,col,name,kind,obj,click)=>{const lk=this.isItemLocked(obj),ilk=!!(obj&&obj.locked),llk=this.isLayerLocked(this.lockKeyOf(obj))||(obj&&obj.t==='mask'&&this.isLayerLocked('m:'+maskLayerOf(obj)));
      return h('div',{class:'hsi'+(on?' on':'')+(lk?' locked':''),style:{'--c':col},onclick:click},
        h('i'),h('span',{},name),h('span',{class:'muted'},kind),
        h('button',{class:'hlock'+(lk?' on':''),title:llk?`${this.layerLabelOf(this.lockKeyOf(obj))} is locked (click to toggle individual lock on "${name}")`:ilk?`Unlock "${name}"`:`Lock "${name}" against accidental edits & automatic updates`,
          onclick:e=>{e.stopPropagation();this.toggleItemLock(obj,name)}},lk?'🔒':'🔓'))};
    const list=!this.hideHead&&this.showList?h('div',{class:'hslist'},
      (d.hotspots||[]).map(x=>item(this.sel===x.id,HS_TYPE[x.type]?.color,x.name||'(unnamed)',(x.box&&x.box.on&&x.type!=='container'?HS_TYPE[x.type]?.label+' · 📦':HS_TYPE[x.type]?.label)+(x.noWalk?' · no-walk':''),x,()=>this.select(x.id))),
      (d.walk||[]).map((a,i)=>item(this.selA===a.id,a.t==='mask'?(MASK_LAYER[maskLayerOf(a)]?.color||AREA_TYPE.mask.color):AREA_TYPE[a.t]?.color,a.name||AREA_TYPE[a.t]?.label+' '+(i+1),a.t==='mask'?`mask · L${maskLayerOf(a)}`:'walk area',a,()=>this.select(a.id,'a'))),
      (d.links||[]).map((l,i)=>item(this.selL===l.id,'#d4a373','Ladder '+(i+1),'link',l,()=>this.select(l.id,'l'))),
      (d.hotspots||[]).length||(d.walk||[]).length?null:h('div',{class:'muted'},'No hotspots. Pick a type above and drag on the picture.')):null;
    el.append(...(headBar?[headBar]:[]),...(zenPill?[zenPill]:[]),...(tools?[tools]:[]),...(filt?[filt]:[]),...(maskDepthBar?[maskDepthBar]:[]),this.wrap,...(list?[list]:[]));
    this.applyZoom();
    if(this.panX||this.panY){this.wrap.scrollLeft=this.panX;this.wrap.scrollTop=this.panY}
    this.draw()},
  select(id,kind){this.sel=this.selA=this.selL=null;if(id){if(kind==='a')this.selA=id;else if(kind==='l')this.selL=id;else this.sel=id}this.render();App.inspect()},
  pt(e){const[W,H]=this.WH,r=this.cv.getBoundingClientRect(),kx=W/(r.width||W),ky=H/(r.height||H);this.tol=clamp(8*kx,1.2,12);return[(e.clientX-r.left)*kx,(e.clientY-r.top)*ky]},
  areaAt(x,y){let best=null;for(const a of this.d.walk||[])if(pip(a.p,x,y)&&(!best||AREA_PRI_ED[a.t]>=AREA_PRI_ED[best.t]))best=a;return best},
  scaleAt(x,y){const d=this.d;if(!this.two)return+d.psc||1;const a=this.areaAt(x,y);if(a&&+a.sc)return+a.sc;
    if(d.persp&&Array.isArray(d.depth)){const[y0,s0,y1,s1]=d.depth.map(Number),t=(y-y0)/((y1-y0)||1);return Math.max(.05,s0+(s1-s0)*t)}return+d.psc||1},
  actor(hs){const d=this.d,c=Q.node(hs.npc.char),hh=+hs.npc.h||(c?c.data.height:150)||150;
    const x=nv(hs.npc.x)??hs.r[0]+hs.r[2]/2,y=nv(hs.npc.y)??(this.two?hs.r[1]+hs.r[3]:+d.fy);
    return{x,y,h:hh*this.scaleAt(x,y),c}},
  walkPt(s){return[nv(s.wx)??s.r[0]+s.r[2]/2,this.two?nv(s.wy)??s.r[1]+s.r[3]:+this.d.fy]},
  startPt(){return[+P.meta.startX||480,this.two?nv(P.meta.startY)??this.WH[1]-40:+this.d.fy]},
  markers(){const d=this.d,m=[],[W]=this.WH;
    if(!this.two)m.push({k:'fy',x:W/2,y:+d.fy},{k:'minX',x:+d.minX,y:+d.fy},{k:'maxX',x:+d.maxX,y:+d.fy});
    else{if(P.meta.startScene===this.node.id){const[x,y]=this.startPt();m.push({k:'start',x,y})}
      if(d.persp&&Array.isArray(d.depth))m.push({k:'d0',x:W-24,y:+d.depth[0]},{k:'d1',x:W-24,y:+d.depth[2]})}
    const s=this.sel&&this.hs(this.sel);
    if(s&&!this.isItemLocked(s)){if(!s.noWalk){const[x,y]=this.walkPt(s);m.push({k:'wx',hs:s,x,y})}if(s.type==='npc'){const a=this.actor(s);m.push({k:'actor',hs:s,x:a.x,y:a.y})}}
    const a=this.selA&&this.area(this.selA);
    if(a&&!this.isItemLocked(a)){const p=a.p,n=p.length/2;for(let i=0;i<n;i++){const j=(i+1)%n;m.push({k:'v',a,i,x:p[i*2],y:p[i*2+1]},{k:'mid',a,i,x:(p[i*2]+p[j*2])/2,y:(p[i*2+1]+p[j*2+1])/2})}}
    if(this.two)for(const q of d.walk||[])if(q.t==='mask'&&q!==a&&q.p.length>=6&&this.shA(q)&&!this.isItemLocked(q))for(let i=0;i<q.p.length/2;i++)m.push({k:'mv',a:q,i,x:q.p[i*2],y:q.p[i*2+1]});
    for(const q of d.hotspots||[])if(q.p&&q.p.length>=6&&this.shH(q)&&!this.isItemLocked(q))for(let i=0;i<q.p.length/2;i++)m.push({k:'hv',hs:q,i,x:q.p[i*2],y:q.p[i*2+1]});
    const l=this.selL&&this.link(this.selL);
    if(l&&!this.isItemLocked(l))m.push({k:'la',l,x:l.a[0],y:l.a[1]},{k:'lb',l,x:l.b[0],y:l.b[1]});
    return m},
  hit([x,y]){const T=this.tol;
    for(const m of this.markers())if(Math.abs(m.x-x)<T&&Math.abs(m.y-y)<T)return{marker:m};
    const s=this.sel&&this.hs(this.sel);if(s&&!s.p&&!this.isItemLocked(s)){const[a,b,w,hh]=s.r;if(Math.abs(x-(a+w))<T&&Math.abs(y-(b+hh))<T)return{hs:s,resize:true}}
    // Prefer unlocked layers/items first so locked layers never block editing layers underneath
    for(const pass of[false,true]){
      for(const s2 of[...(this.d.hotspots||[])].reverse()){if(!this.shH(s2)||this.isItemLocked(s2)!==pass)continue;const[a,b,w,hh]=s2.r;if(s2.p?pip(s2.p,x,y):x>=a&&y>=b&&x<a+w&&y<b+hh)return{hs:s2}}
      if(this.vis.l!==false)for(const l of this.d.links||[])if(this.isItemLocked(l)===pass&&segDist(x,y,l.a,l.b)<T)return{link:l};
      const ar=this.selA&&this.area(this.selA);if(ar&&this.isItemLocked(ar)===pass&&pip(ar.p,x,y))return{area:ar};
      const masks=(this.d.walk||[]).filter(q=>q.t==='mask'&&this.shA(q)&&this.isItemLocked(q)===pass).sort((a,b)=>maskLayerOf(a)-maskLayerOf(b));
      for(const q of masks)if(pip(q.p,x,y))return{area:q};
      let a2=null;for(const a of this.d.walk||[])if(this.shA(a)&&this.isItemLocked(a)===pass&&pip(a.p,x,y)&&(!a2||AREA_PRI_ED[a.t]>=AREA_PRI_ED[a2.t]))a2=a;if(a2)return{area:a2};
    }
    return null},
  down(e){this.cv.setPointerCapture(e.pointerId);
    if(this.tool==='pan'||this.spaceHeld||e.button===1){e.preventDefault();this.drag={type:'pan',sx:e.clientX,sy:e.clientY,sl:this.wrap?this.wrap.scrollLeft:0,st:this.wrap?this.wrap.scrollTop:0};return}
    const p=this.pt(e);
    if(this.tool!=='select'){
      const lkKey=this.tool==='ladder'?'l':this.tool.startsWith('a:')?this.tool:'h:'+this.tool;
      if(this.isLayerLocked(lkKey)){toastMsg(`🔒 ${this.layerLabelOf(lkKey)} is locked — unlock its padlock to add items`);return}
      this.drag={type:'draw',a:p,b:p};return}
    const hit=this.hit(p);
    if(!hit){if(this.sel||this.selA||this.selL)this.select(null);return}
    if(hit.marker){let m=hit.marker;
      const owner=m.a||m.hs||m.l;
      if(owner&&this.isItemLocked(owner)){toastMsg(this.lockReason(owner));return}
      History.checkpoint();
      if(m.k==='mv'){this.select(m.a.id,'a');m={k:'v',a:m.a,i:m.i,x:m.x,y:m.y}}
      if(m.k==='hv'){if(this.sel!==m.hs.id)this.select(m.hs.id)}
      if(m.k==='mid'){m.a.p.splice(m.i*2+2,0,Math.round(m.x),Math.round(m.y));m={k:'v',a:m.a,i:m.i+1,x:m.x,y:m.y}}
      this.drag={type:'marker',m};return}
    if(hit.hs){if(this.sel!==hit.hs.id)this.select(hit.hs.id);
      if(this.isItemLocked(hit.hs)){toastMsg(this.lockReason(hit.hs));return}
      History.checkpoint();this.drag={type:hit.resize?'resize':'move',hs:hit.hs,p,r:[...hit.hs.r],op:hit.hs.p&&[...hit.hs.p],moved:false};return}
    if(hit.link){if(this.selL!==hit.link.id)this.select(hit.link.id,'l');
      if(this.isItemLocked(hit.link)){toastMsg(this.lockReason(hit.link));return}
      History.checkpoint();this.drag={type:'mlink',l:hit.link,p,a:[...hit.link.a],b:[...hit.link.b]};return}
    if(hit.area){if(this.selA!==hit.area.id)this.select(hit.area.id,'a');
      if(this.isItemLocked(hit.area)){toastMsg(this.lockReason(hit.area));return}
      History.checkpoint();this.drag={type:'marea',ar:hit.area,p,o:[...hit.area.p],moved:false}}},
  move(e){const d=this.drag;
    if(d&&d.type==='pan'){if(this.wrap){this.wrap.scrollLeft=this.panX=Math.max(0,d.sl-(e.clientX-d.sx));this.wrap.scrollTop=this.panY=Math.max(0,d.st-(e.clientY-d.sy))}return}
    const p=this.pt(e),[W,H]=this.WH;
    if(!d){if(this.tool==='pan'||this.spaceHeld){this.cv.style.cursor='';return}
      const hit=this.tool==='select'&&this.hit(p),hitObj=hit&&(hit.hs||hit.area||hit.link||(hit.marker&&(hit.marker.a||hit.marker.hs||hit.marker.l)));
      this.cv.style.cursor=hit?hitObj&&this.isItemLocked(hitObj)?'not-allowed':hit.marker?({fy:'ns-resize',d0:'ns-resize',d1:'ns-resize',minX:'ew-resize',maxX:'ew-resize'}[hit.marker.k]||'grab'):hit.resize?'nwse-resize':'move':'';return}
    const R=v=>Math.round(v),X=v=>R(clamp(v,0,W)),Y=v=>R(clamp(v,0,H));
    if(d.type==='draw'){d.b=p}
    else if(d.type==='marker'){const m=d.m,D=this.d;
      switch(m.k){
        case'fy':D.fy=Y(p[1]);break;case'minX':D.minX=R(clamp(p[0],0,D.maxX-20));break;case'maxX':D.maxX=R(clamp(p[0],D.minX+20,W));break;
        case'wx':m.hs.wx=X(p[0]);if(this.two)m.hs.wy=Y(p[1]);break;
        case'actor':m.hs.npc.x=R(p[0]);m.hs.npc.y=R(p[1]);break;
        case'start':P.meta.startX=X(p[0]);P.meta.startY=Y(p[1]);break;
        case'd0':D.depth[0]=Y(p[1]);break;case'd1':D.depth[2]=Y(p[1]);break;
        case'v':m.a.p[m.i*2]=X(p[0]);m.a.p[m.i*2+1]=Y(p[1]);break;
        case'hv':m.hs.p[m.i*2]=X(p[0]);m.hs.p[m.i*2+1]=Y(p[1]);syncR(m.hs);break;
        case'la':m.l.a=[X(p[0]),Y(p[1])];break;case'lb':m.l.b=[X(p[0]),Y(p[1])];break}}
    else{const dx=p[0]-d.p[0],dy=p[1]-d.p[1];d.moved=true;
      if(d.type==='move'){d.hs.r[0]=R(clamp(d.r[0]+dx,-d.r[2]/2,W-d.r[2]/2));d.hs.r[1]=R(clamp(d.r[1]+dy,-d.r[3]/2,H-d.r[3]/2));
        if(d.op){const ox=d.hs.r[0]-d.r[0],oy=d.hs.r[1]-d.r[1];d.hs.p=d.op.map((v,i)=>v+(i%2?oy:ox))}
        if(d.hs.type==='npc'&&nv(d.hs.npc.x)!=null){d.hs.npc.x=R((d.nx??=+d.hs.npc.x)+dx)}
        if(d.hs.type==='npc'&&nv(d.hs.npc.y)!=null){d.hs.npc.y=R((d.ny??=+d.hs.npc.y)+dy)}}
      else if(d.type==='resize'){d.hs.r[2]=R(Math.max(8,d.r[2]+dx));d.hs.r[3]=R(Math.max(8,d.r[3]+dy))}
      else if(d.type==='mlink'){d.l.a=[R(d.a[0]+dx),R(d.a[1]+dy)];d.l.b=[R(d.b[0]+dx),R(d.b[1]+dy)]}
      else if(d.type==='marea'){d.ar.p=d.o.map((v,i)=>R(v+(i%2?dy:dx)))}}
    this.draw()},
  up(e){const d=this.drag;this.drag=null;if(!d||d.type==='pan')return;
    if(d.type==='draw'){const t=this.tool,x=Math.min(d.a[0],d.b[0]),y=Math.min(d.a[1],d.b[1]),w=Math.abs(d.b[0]-d.a[0]),hh=Math.abs(d.b[1]-d.a[1]),small=w<8||hh<8;
      History.checkpoint();const D=this.d;
      if(t==='ladder'){let a=d.a.map(Math.round),b=d.b.map(Math.round);if(Math.hypot(b[0]-a[0],b[1]-a[1])<12)b=[a[0],a[1]-140];
        D.links=D.links||[];const l={id:uid('l'),t:'ladder',a,b};D.links.push(l);this.tool='select';this.select(l.id,'l');App.touch(true);return}
      if(t.startsWith('a:')){const r=small?[d.a[0]-90,d.a[1]-40,180,80]:[x,y,w,hh],[rx,ry,rw,rh]=r.map(Math.round);
        const at=t.slice(2),first=!this.two&&WALK_ONLY(at);D.walk=D.walk||[];const a=newArea(at,[rx,ry,rx+rw,ry,rx+rw,ry+rh,rx,ry+rh],at==='mask'?this.maskLayer||1:1);
        if(at==='mask')a.base=ry+rh;
        D.walk.push(a);
        if(first&&!(D.persp)){D.persp=true;const[,H]=this.WH;D.depth=[Math.round(H*.45),.55,H,1]}
        this.tool='select';this.select(a.id,'a');App.touch(true);
        if(first)toastMsg('This scene now uses 2D walking — the player can walk up and down the screen inside the walk areas.',4200);return}
      const r=small?[Math.round(d.a[0]-50),Math.round(d.a[1]-60),100,120]:[x,y,w,hh].map(Math.round);
      const hs=newHotspot(t,{r});if(t==='door')hs.p=rectP(r);D.hotspots=D.hotspots||[];
      const n=D.hotspots.filter(s=>s.type===t).length;hs.name=HS_TYPE[t].label+(n?' '+(n+1):'');
      if(t==='npc'){hs.npc.y=''}
      D.hotspots.push(hs);this.tool='select';this.select(hs.id);App.touch(true);return}
    App.touch(false);if(d.type==='marker'||d.moved||d.type==='mlink')App.inspect()},
  dbl(e){const p=this.pt(e),hit=this.hit(p);if(!hit)return;
    if(hit.marker&&(hit.marker.k==='v'||hit.marker.k==='mv')){const a=hit.marker.a;if(this.isItemLocked(a))return toastMsg(this.lockReason(a));
      if(a.p.length>6){History.checkpoint();a.p.splice(hit.marker.i*2,2);App.touch(false);this.draw()}else toastMsg('An area needs at least three corners');return}
    if(hit.marker&&hit.marker.k==='hv'){const s=hit.marker.hs;if(this.isItemLocked(s))return toastMsg(this.lockReason(s));
      if(s.p.length>6){History.checkpoint();s.p.splice(hit.marker.i*2,2);syncR(s);App.touch(false);this.draw()}else toastMsg('A door needs at least three corners');return}
    if(hit.hs&&hit.hs.type==='door'&&hit.hs.exit.scene)App.openScene(hit.hs.exit.scene)},
  cur(){return this.sel?{k:'h',o:this.hs(this.sel)}:this.selA?{k:'a',o:this.area(this.selA)}:this.selL?{k:'l',o:this.link(this.selL)}:null},
  key(e){
    if(e.key==='t'||e.key==='T'){this.toggleAllBars();return true}
    if(e.key==='+'||e.key==='='){this.stepZoom(1.25);return true}
    if(e.key==='-'||e.key==='_'){this.stepZoom(0.8);return true}
    if(e.key==='0'||e.key==='f'||e.key==='F'){this.setZoom(1);return true}
    const c=this.cur();if(!c||!c.o)return false;
    if(e.key==='Escape'){this.select(null);return true}
    if(e.key==='l'||e.key==='L'){this.toggleItemLock(c.o);return true}
    if(c.k==='a'&&c.o.t==='mask'){
      if(e.key==='['){this.setMaskLayer(c.o,maskLayerOf(c.o)-1);return true}
      if(e.key===']'){this.setMaskLayer(c.o,maskLayerOf(c.o)+1);return true}
      if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[1-8]$/.test(e.key)){this.setMaskLayer(c.o,+e.key);return true}
    }
    if(e.key==='Delete'||e.key==='Backspace'){this.del();return true}
    const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(k){if(this.isItemLocked(c.o)){toastMsg(this.lockReason(c.o));return true}
      History.checkpoint('nudge');const m=e.shiftKey?10:1,dx=k[0]*m,dy=k[1]*m,o=c.o;
      if(c.k==='h'){o.r[0]+=dx;o.r[1]+=dy;if(o.p)o.p=o.p.map((v,i)=>v+(i%2?dy:dx))}else if(c.k==='a')o.p=o.p.map((v,i)=>v+(i%2?dy:dx));else{o.a=[o.a[0]+dx,o.a[1]+dy];o.b=[o.b[0]+dx,o.b[1]+dy]}
      this.draw();App.touch(false);return true}
    if(e.key==='d'&&(e.ctrlKey||e.metaKey)){this.dup();return true}
    return false},
  del(){const c=this.cur();if(!c)return;if(this.isItemLocked(c.o))return toastMsg(this.lockReason(c.o));
    History.checkpoint();const D=this.d;
    if(c.k==='h')D.hotspots=D.hotspots.filter(x=>x.id!==this.sel);else if(c.k==='a')D.walk=D.walk.filter(x=>x.id!==this.selA);else D.links=D.links.filter(x=>x.id!==this.selL);
    this.sel=this.selA=this.selL=null;this.render();App.touch(true);App.inspect()},
  dup(){const c=this.cur();if(!c||!c.o)return;History.checkpoint();const o=clone(c.o),D=this.d;o.locked=false;
    if(c.k==='h'){o.id=uid('h');o.r[0]+=20;o.r[1]+=20;if(o.p)o.p=o.p.map(v=>v+20);o.name+=' copy';D.hotspots.push(o);this.select(o.id)}
    else if(c.k==='a'){o.id=uid('a');o.p=o.p.map(v=>v+20);if(o.name)o.name+=' copy';D.walk.push(o);this.select(o.id,'a')}
    else{o.id=uid('l');o.a=[o.a[0]+30,o.a[1]];o.b=[o.b[0]+30,o.b[1]];D.links.push(o);this.select(o.id,'l')}
    App.touch(true)},
  inspector(){const c=this.cur();if(!c||!c.o)return null;
    const lkKey=this.lockKeyOf(c.o),llk=this.isLayerLocked(lkKey),ilk=!!c.o.locked,lk=llk||ilk,lLab=this.layerLabelOf(lkKey);
    const lockRow=h('div',{class:'lockbar'+(lk?' on':'')},
      h('span',{},lk?'🔒 Protected from accidental edits & auto-updates':'🔓 Unlocked'),
      h('button',{class:'btn',onclick:()=>this.toggleItemLock(c.o)},ilk?'🔓 Unlock item':'🔒 Lock item'),
      h('button',{class:'btn',onclick:()=>this.toggleLayerLock(lkKey,lLab)},llk?`🔓 Unlock ${lLab}`:`🔒 Lock ${lLab}`));
    const onChange=st=>{App.touch(st);if(st){this.render();App.inspect()}else this.draw()},
      btns=lab=>h('div',{class:'btnrow'},h('button',{class:'btn',onclick:()=>this.dup()},'Duplicate'),h('button',{class:'btn danger',disabled:lk,title:lk?this.lockReason(c.o):'',onclick:()=>this.del()},lab));
    if(c.k==='a'){const a=c.o,T=AREA_TYPE[a.t]||AREA_TYPES[0],ml=a.t==='mask'?maskLayerOf(a):1,mCol=a.t==='mask'?(MASK_LAYER[ml]?.color||T.color):T.color;
      if(a.t==='mask'&&!a.layer)a.layer=1;
      const depthRow=a.t==='mask'?h('div',{class:'lockbar',style:{borderColor:mCol+'88',background:mCol+'14'}},
        h('b',{style:{color:mCol}},`▱ ${MASK_LAYER[ml]?.label||'Layer '+ml}`),
        h('button',{class:'mini',disabled:lk||ml<=1,title:'Move mask one layer closer to camera (Shortcut: [)',onclick:()=>this.setMaskLayer(a,ml-1)},'← Front'),
        h('button',{class:'mini',disabled:lk||ml>=8,title:'Move mask one layer deeper into room (Shortcut: ])',onclick:()=>this.setMaskLayer(a,ml+1)},'Back →'),
        h('div',{style:{display:'flex',gap:'3px',flexWrap:'wrap',width:'100%',marginTop:'4px'}},
          MASK_LAYERS.map(x=>h('button',{class:'mini',disabled:lk,style:{borderColor:x.n===ml?x.color:'',background:x.n===ml?x.color+'33':'',color:x.n===ml?'#fff':x.color,fontWeight:x.n===ml?'700':'400'},
            title:`Assign mask to ${x.label} (Shortcut: ${x.n})`,onclick:()=>this.setMaskLayer(a,x.n)},`L${x.n}`)))):null;
      const f=buildForm([...AREA_FIELDS,...(a.t==='hole'?HOLE_FIELDS:WALK_ONLY(a.t)?KILL_FIELDS:[])],a,{tag:'ar'+a.id,node:this.node,onChange});
      return h('div',{},h('div',{class:'ihead',style:{'--kc':mCol}},h('span',{class:'ic'},'▱'),h('b',{},a.name||T.label),h('span',{class:'kl'},a.t==='mask'?`Mask · L${ml}`:'Walk area')),
        lockRow,depthRow,h('div',{class:'hint'},T.hint+(a.t==='mask'?' Shortcuts: 1–8 or [ / ] to move mask between depth layers, L to lock/unlock.':' Where areas overlap, the more special one wins (collision › hole › deep › water › stairs › floor). Shortcut: press L to lock/unlock.')),f,btns('Delete area'))}
    if(c.k==='l'){const l=c.o;
      return h('div',{},h('div',{class:'ihead',style:{'--kc':'#d4a373'}},h('span',{class:'ic'},'🪜'),h('b',{},'Ladder'),h('span',{class:'kl'},'Link')),
        lockRow,h('div',{class:'hint'},`From (${l.a.join(', ')}) to (${l.b.join(', ')}). Both ends must sit inside walk areas; the player climbs between them and plays the "climbing" states. Drag the orange dots to move the ends.`),btns('Delete ladder'))}
    const s=c.o,fields=[...HS_FIELDS.common,...(HS_FIELDS[s.type]||[]),...HS_FIELDS.verbs];
    const f=buildForm(fields,s,{tag:'hs'+s.id,node:this.node,onChange});
    return h('div',{},h('div',{class:'ihead',style:{'--kc':HS_TYPE[s.type].color}},h('span',{class:'ic'},'▣'),h('b',{},s.name||'Hotspot'),h('span',{class:'kl'},HS_TYPE[s.type].label)),
      lockRow,h('div',{class:'hint'},HS_TYPE[s.type].hint),f,btns('Delete hotspot'))},

  draw(){const c=this.cv;if(!c||!c.isConnected||!this.node)return;const d=this.d,im=imgOf(Q.asset(d.bg)),[W,H]=this.WH,two=this.two;
    const z=clamp(this.zoom||1,.5,24),sScale=clamp(z,1,2.5),bw=Math.round(W*sScale),bh=Math.round(H*sScale);
    if(c.width!==bw||c.height!==bh){c.width=bw;c.height=bh}
    const g=c.getContext('2d'),u=Math.max(1,W/960)/Math.max(1,Math.pow(z,.82));
    g.setTransform(sScale,0,0,sScale,0,0);
    g.clearRect(0,0,W,H);
    if(im)g.drawImage(im,0,0,W,H);
    else{const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,d.color||'#26324a');gr.addColorStop(1,'#05070c');g.fillStyle=gr;g.fillRect(0,0,W,H);
      if(!two){g.fillStyle='rgba(255,255,255,.06)';g.fillRect(0,+d.fy,W,H-d.fy)}
      g.fillStyle='rgba(255,255,255,.35)';g.font=14*u+'px sans-serif';g.textAlign='center';
      g.fillText(`No background — upload a ${W}×${H} image in the inspector`,W/2,40*u);g.textAlign='left'}
    for(const l of d.lights||[]){const gr=g.createRadialGradient(+l.x,+d.fy-80,0,+l.x,+d.fy-80,160);gr.addColorStop(0,l.c);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(+l.x-160,+d.fy-240,320,320)}
    g.font=11*u+'px sans-serif';
    if(!two){g.save();g.setLineDash([6,5]);g.strokeStyle='rgba(74,222,128,.85)';g.lineWidth=1.5;
      g.beginPath();g.moveTo(0,+d.fy);g.lineTo(W,+d.fy);g.stroke();
      g.strokeStyle='rgba(74,222,128,.5)';for(const x of[+d.minX,+d.maxX]){g.beginPath();g.moveTo(x,+d.fy-200);g.lineTo(x,+d.fy+30);g.stroke()}g.restore();
      g.fillStyle='rgba(74,222,128,.9)';g.fillText('floor y='+d.fy,6,+d.fy-5)}
    else{const sorted=[...d.walk].sort((a,b)=>a.t==='mask'&&b.t==='mask'?maskLayerOf(b)-maskLayerOf(a):AREA_PRI_ED[a.t]-AREA_PRI_ED[b.t]);
      for(const a of sorted){const T=AREA_TYPE[a.t]||AREA_TYPES[0],ml=a.t==='mask'?maskLayerOf(a):1,col=a.t==='mask'?(MASK_LAYER[ml]?.color||T.color):T.color,p=a.p,on=a.id===this.selA,lk=this.isItemLocked(a);if(p.length<6||!this.shA(a))continue;
        g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();
        g.fillStyle=col+(on?'55':'2a');g.fill();g.setLineDash(a.cond&&a.cond.length?[6,4]:a.t==='hole'&&a.trap?[2,3]:[]);g.strokeStyle=col;g.lineWidth=(on?2.5:1.5)*u;g.stroke();g.setLineDash([]);
        if(a.t==='mask'&&on&&nv(a.base)!=null){g.save();g.setLineDash([4*u,3*u]);g.strokeStyle=col;g.lineWidth=1.2*u;g.beginPath();g.moveTo(0,+a.base);g.lineTo(W,+a.base);g.stroke();g.restore()}
        let cx=0,cy=0;for(let i=0;i<p.length;i+=2){cx+=p[i];cy+=p[i+1]}cx/=p.length/2;cy/=p.length/2;
        const lab=(lk?'🔒 ':'')+(a.t==='mask'?`[L${ml}] `:'')+(a.name||T.label)+(a.t==='hole'&&a.to?' → '+Q.name(Q.node(a.to)):'')+(+a.sc?' ×'+a.sc:'');g.fillStyle=col;g.textAlign='center';g.fillText(lab,cx,cy+4);g.textAlign='left'}
      for(const l of d.links||[]){if(this.vis.l===false&&l.id!==this.selL)continue;const on=l.id===this.selL,dx=l.b[0]-l.a[0],dy=l.b[1]-l.a[1],len=Math.hypot(dx,dy)||1,nx=-dy/len*9*u,ny=dx/len*9*u;
        g.strokeStyle=on?'#fbbf24':'#d4a373';g.lineWidth=(on?3:2)*u;g.beginPath();
        for(const s of[-1,1]){g.moveTo(l.a[0]+nx*s,l.a[1]+ny*s);g.lineTo(l.b[0]+nx*s,l.b[1]+ny*s)}
        for(let t=12*u;t<len;t+=16*u){const x=l.a[0]+dx*t/len,y=l.a[1]+dy*t/len;g.moveTo(x-nx,y-ny);g.lineTo(x+nx,y+ny)}g.stroke()}
      if(d.persp&&Array.isArray(d.depth)){const pl=Q.player(),ph=(pl&&pl.data.height)||150;g.save();g.setLineDash([3,6]);g.strokeStyle='rgba(103,232,249,.7)';g.lineWidth=u;
        for(const[y,s]of[[+d.depth[0],+d.depth[1]],[+d.depth[2],+d.depth[3]]]){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();
          g.fillStyle='rgba(103,232,249,.9)';g.fillText('scale ×'+s,W-110*u,y-6);this.figure(g,W-60*u,y,ph*s,pl,'rgba(103,232,249,.6)','')}g.restore()}}
    if(P.meta.startScene===this.node.id){const pl=Q.player(),[sx,sy]=this.startPt(),hh=((pl&&pl.data.height)||150)*this.scaleAt(sx,sy);this.figure(g,sx,sy,hh,pl,'rgba(255,255,255,.35)','start')}
    for(const s of d.hotspots||[]){if(!this.shH(s))continue;const T=HS_TYPE[s.type]||HS_TYPES[0],[x,y,w,hh]=s.r,on=s.id===this.sel,lk=this.isItemLocked(s);
      if(s.type==='npc'){const a=this.actor(s);this.figure(g,a.x,a.y,a.h,a.c,T.color,a.c?Q.name(a.c):'?')}
      if(s.p&&s.p.length>=6){const p=s.p;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();
        g.fillStyle=T.color+(on?'40':'22');g.fill();g.strokeStyle=T.color;g.lineWidth=(on?2.5:1.5)*u;g.setLineDash(s.show&&s.show.length?[5,4]:[]);g.stroke();g.setLineDash([])}
      else{g.fillStyle=T.color+(on?'40':'22');g.fillRect(x,y,w,hh);g.strokeStyle=T.color;g.lineWidth=(on?2.5:1.5)*u;g.setLineDash(s.show&&s.show.length?[5,4]:[]);g.strokeRect(x+.5,y+.5,w,hh);g.setLineDash([])}
      g.font='bold '+12*u+'px sans-serif';const lab=(lk?'🔒 ':'')+(s.noWalk?'🚫🚶 ':'')+((s.type==='container'||(s.box&&s.box.on))?'📦 ':'')+(s.box&&s.box.hideSpot?'🚪 ':'')+(s.type==='door'&&s.exit.scene?'→ ':'')+(s.name||'');const tw=g.measureText(lab).width;
      g.fillStyle='rgba(0,0,0,.65)';g.fillRect(x,y-17*u,tw+8,16*u);g.fillStyle=T.color;g.fillText(lab,x+4,y-5*u);g.font=11*u+'px sans-serif';
      if(on&&!s.p&&!lk){g.fillStyle='#fff';g.fillRect(x+w-5*u,y+hh-5*u,10*u,10*u)}}
    if(d.cam&&d.cam.type){const z=+d.cam.z||1,vw=960/z,vh=480/z,[sx,sy]=P.meta.startScene===this.node.id?this.startPt():[W/2,H];
      const vx=vw>=W?(W-vw)/2:clamp(sx-vw/2,0,W-vw),vy=vh>=H?(H-vh)/2:clamp(sy-vh*.66,0,H-vh);
      g.save();g.setLineDash([10*u,6*u]);g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=2*u;g.strokeRect(vx,vy,vw,vh);g.restore();
      g.fillStyle='rgba(255,255,255,.85)';g.fillText(`🎥 camera view (zoom ${z}) · intro: ${d.cam.intro||'none'}`,vx+8*u,vy+16*u)}
    const MC={wx:'#facc15',actor:'#f472b6',start:'#ffffff',d0:'#67e8f9',d1:'#67e8f9',v:'#ffffff',mv:'#e879f9',mid:'rgba(255,255,255,.55)',la:'#fb923c',lb:'#fb923c'};
    for(const m of this.markers()){g.fillStyle=MC[m.k]||'#4ade80';g.strokeStyle='#000';g.lineWidth=u;const r=(m.k==='mid'?4:m.k==='mv'||m.k==='hv'?5:6)*u;
      g.beginPath();if(m.k==='wx'){g.moveTo(m.x,m.y);g.lineTo(m.x-7*u,m.y-12*u);g.lineTo(m.x+7*u,m.y-12*u);g.closePath()}
      else if(m.k==='v'||m.k==='mv'||m.k==='hv')g.rect(m.x-r,m.y-r,r*2,r*2);else g.arc(m.x,m.y,r,0,7);g.fill();g.stroke();
      if((m.k==='v'||m.k==='mv')&&m.a.t==='mask'||m.k==='hv'){g.font='bold '+10*u+'px sans-serif';g.fillStyle='#000';g.fillRect(m.x+r,m.y-r-9*u,10*u,11*u);g.fillStyle='#fff';g.fillText(m.i+1,m.x+r+2*u,m.y-r)}
      if(m.k==='mid'){g.fillStyle='#000';g.fillRect(m.x-2.5*u,m.y-.5*u,5*u,u);g.fillRect(m.x-.5*u,m.y-2.5*u,u,5*u)}}
    if(this.drag&&this.drag.type==='draw'){const{a,b}=this.drag,t=this.tool;g.lineWidth=2*u;g.setLineDash([4,3]);
      if(t==='ladder'){g.strokeStyle='#d4a373';g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}
      else{g.strokeStyle=t.startsWith('a:')?AREA_TYPE[t.slice(2)].color:HS_TYPE[t].color;g.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1])}g.setLineDash([])}
  },
  figure(g,x,y,hh,ch,col,label){const fr=ch&&charFrame(ch.id);
    if(fr){const w=fr.sw*hh/fr.sh;g.drawImage(fr.im,0,0,fr.sw,fr.sh,x-w/2,y-hh,w,hh)}
    else{g.fillStyle=col+'';g.globalAlpha=.55;g.beginPath();g.ellipse(x,y-hh*.88,hh*.08,hh*.1,0,0,7);g.fill();g.beginPath();g.rect(x-hh*.12,y-hh*.76,hh*.24,hh*.76);g.fill();g.globalAlpha=1}
    if(!label)return;g.fillStyle='rgba(0,0,0,.6)';const tw=g.measureText(label).width;g.fillRect(x-tw/2-3,y+3,tw+6,14);g.fillStyle='#fff';g.fillText(label,x-tw/2,y+14)},
};
