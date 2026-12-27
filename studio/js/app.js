// App shell: tabs, sidebar (sheets, palette, outline), inspector, keyboard, save/load/autosave.
'use strict';
const App={
  board:'world',cur:{},mode:'graph',filter:'',dirty:false,
  topMode:localStorage.getItem('stagecraft.topMode')||'full',
  hideSide:localStorage.getItem('stagecraft.hideSide')==='1',
  hideInsp:localStorage.getItem('stagecraft.hideInsp')==='1',
  async init(){
    this.tabs=$('#tabs');this.side=$('#side');this.insp=$('#insp');this.boardEl=$('#board');this.sceneEl=$('#scene');this.viewEl=$('#view');
    Graph.mount(this.boardEl);Scene.mount(this.sceneEl);
    $('#undo').onclick=()=>History.doUndo();$('#redo').onclick=()=>History.doRedo();
    $('#bsave').onclick=()=>this.saveFile();$('#bopen').onclick=()=>this.openFile();$('#bexport').onclick=()=>Export.toFolder();
    $('#bplay').onclick=()=>{this.autoRun=true;this.go('play')};
    if($('#btop'))$('#btop').onclick=()=>this.cycleTopMode();
    if($('#bside'))$('#bside').onclick=()=>this.toggleSide();
    if($('#binsp'))$('#binsp').onclick=()=>this.toggleInsp();
    if($('#side-open'))$('#side-open').onclick=()=>this.toggleSide();
    if($('#insp-open'))$('#insp-open').onclick=()=>this.toggleInsp();
    addEventListener('keydown',e=>this.key(e));
    addEventListener('beforeunload',()=>{if(this.dirty)this.autosave(true)});
    const lesson=lessons.findIndex(x=>x[0]===new URLSearchParams(location.search).get('lesson'));
    if(lesson>=0){
      this.practice=true;
      if(['neon','bar','jetty'].includes(lessons[lesson][3]))await new Promise((ok,fail)=>{
        const s=document.createElement('script');s.src=lessons[lesson][3]==='jetty'?'js/jetty.js':'../games/neon-rain/example.js';
        s.onload=ok;s.onerror=fail;document.head.append(s);
      });
      startLesson(lesson);addEventListener('resize',()=>this.fitTop());return;
    }
    let saved=null;try{saved=await IDB.get('project')}catch(e){}
    this.applyLayout();
    this.load(saved&&saved.format==='pcstudio'?saved:buildStarter(),true);
    if(!saved)toastMsg('Your first scene is ready. Double-click its card to edit it, or press Play.',6000);
    addEventListener('resize',()=>this.fitTop());
  },
  fitTop(){
    const h=this.topMode==='collapsed'?0:($('#top')?.offsetHeight||0);
    document.documentElement.style.setProperty('--toph',(h+(document.getElementById('lessonbar')?.offsetHeight||0))+'px');
  },
  applyLayout(){
    document.body.classList.toggle('top-compact',this.topMode==='compact');
    document.body.classList.toggle('top-collapsed',this.topMode==='collapsed');
    document.body.classList.toggle('hideside',!!this.hideSide);
    document.body.classList.toggle('hideinsp',!!this.hideInsp);
    const bt=$('#btop'),bs=$('#bside'),bi=$('#binsp'),pill=$('#top-pill');
    if(bt){
      bt.textContent=this.topMode==='full'?'▴':this.topMode==='compact'?'⏫':'▾';
      bt.title=`Top bar (${this.topMode}) — click or press H to cycle: Full → Compact single-row → Collapsed`;
      bt.classList.toggle('on',this.topMode!=='full');
    }
    if(bs){bs.textContent=this.hideSide?'▶':'◀';bs.classList.toggle('on',!!this.hideSide);bs.title=(this.hideSide?'Expand':'Collapse')+' left sidebar ([)'}
    if(bi){bi.textContent=this.hideInsp?'◀':'▶';bi.classList.toggle('on',!!this.hideInsp);bi.title=(this.hideInsp?'Expand':'Collapse')+' right inspector (])'}
    if(pill){
      const b=BOARD[this.board]||BOARDS[0];
      pill.innerHTML='';
      pill.append(
        h('button',{class:'mini',onclick:()=>this.toggleSide(),title:(this.hideSide?'Show':'Hide')+' left sidebar ([)'},this.hideSide?'▶':'◀'),
        h('button',{class:'mini on',onclick:()=>this.setTopMode('compact'),title:'Restore compact top bar'},'🎬 '+b.icon+' '+b.label+' ▾'),
        h('button',{class:'mini',onclick:()=>this.setTopMode('full'),title:'Expand full top bar (H)'},'⤢ Header'),
        h('button',{class:'mini',onclick:()=>{this.autoRun=true;this.go('play')},title:'Playtest'},'▶ Play'),
        h('button',{class:'mini',onclick:()=>this.toggleInsp(),title:(this.hideInsp?'Show':'Hide')+' right inspector (])'},this.hideInsp?'◀':'▶')
      );
    }
    this.fitTop();
    requestAnimationFrame(()=>{
      this.fitTop();
      if(this.mode==='scene'&&typeof Scene!=='undefined'&&Scene.sc)Scene.applyZoom();
      else if(this.mode==='graph'&&typeof Graph!=='undefined'&&Graph.sheet)Graph.applyView();
    });
  },
  setTopMode(m){this.topMode=m;try{localStorage.setItem('stagecraft.topMode',m)}catch(e){}this.applyLayout()},
  cycleTopMode(){
    const M=['full','compact','collapsed'],L={full:'Full header (2 rows)',compact:'Compact single-row header',collapsed:'Header collapsed (Zen mode)'};
    const m=M[(M.indexOf(this.topMode)+1)%M.length];
    this.setTopMode(m);toastMsg(L[m]);
  },
  toggleSide(){this.hideSide=!this.hideSide;try{localStorage.setItem('stagecraft.hideSide',this.hideSide?'1':'0')}catch(e){}this.applyLayout()},
  toggleInsp(){this.hideInsp=!this.hideInsp;try{localStorage.setItem('stagecraft.hideInsp',this.hideInsp?'1':'0')}catch(e){}this.applyLayout()},
  load(p,quiet){if(!this.practice&&typeof P!=='undefined'&&P&&P.sheets&&!quiet){try{IDB.set('project_backup',JSON.parse(JSON.stringify(P)))}catch(e){}}P=normalize(p);History.reset();this.cur={};this._seen=new Set();this.mode='graph';this.board='world';this.dirty=false;IMGS.clear();this.show();if(!quiet)this.autosave()},
  newProject(){if(!confirm('Start a new one-room adventure? (Save the current one first if you need it.)'))return;const title=prompt('Game title','My Adventure')?.trim();if(title)this.load(buildStarter(title))},
  loadSample(which){if(!confirm('Replace the current project with the sample?'))return;this.load(which==='manor'?buildManorSample():buildSample())},
  async saveFile(){
    const fn=Export.folder()+'.pcproj.json';
    await this.autosave();
    download(fn,JSON.stringify(P,null,1),'application/json');
    toastMsg('Project file downloaded');
  },
  async openFile(){const f=await pickFile('.json,application/json','text');if(!f)return;
    try{const p=JSON.parse(f.data);if(p.format!=='pcstudio')throw new Error('not a Stagecraft Studio project');
      if(p.neonRain&&!confirm('This project includes JavaScript that runs during playtesting. Open only if you trust its source.'))return;
      this.load(p);toastMsg('Opened '+f.file.name)}catch(e){alert('Could not open: '+e.message)}},
  touch(structural){this.dirty=true;$('#saved').textContent='●';clearTimeout(this._as);this._as=setTimeout(()=>this.autosave(),700);
    if(structural){clearTimeout(this._fl);this._fl=setTimeout(()=>{this.flagList();this.badges()},300)}},
  async autosave(){if(this.practice)return;try{if(P&&P.meta)P.meta.savedAt=Date.now();const snap=JSON.parse(JSON.stringify(P));await IDB.set('project',snap);this.dirty=false;$('#saved').textContent='saved';}catch(e){$('#saved').textContent='⚠ autosave failed'}},
  flagList(){const dl=$('#dl-flags');dl.innerHTML='';for(const k of new Set([...Object.keys(scanProject().flags),...Object.keys(P.flags)]))dl.append(h('option',{value:k}))},
  badges(){const p=validate(),n=p.filter(x=>x.sev!=='info').length,b=$('[data-tab="problems"] .badge');if(b){b.textContent=n||'';b.className='badge'+(p.some(x=>x.sev==='error')?' err':'')}},
  afterRestore(){IMGS.size>200&&IMGS.clear();if(this.mode==='scene'&&!Q.node(this.sceneId))this.mode='graph';this.show();this.touch(true)},

  // ---------- navigation ----------
  go(board){this.board=board;this.mode=BOARD[board].view?'view':'graph';this.filter='';this.show()},
  sheetFor(board){const b=BOARD[board];let id=this.cur[board],s=id&&Q.sheet(id);if(s&&s.board===board)return s;
    s=Q.sheets(board)[0];if(s)this.cur[board]=s.id;return s||null},
  openSheet(id){const s=Q.sheet(id);if(!s)return;this.board=s.board;this.cur[s.board]=s.id;this.mode='graph';this.show()},
  openScene(id){const n=Q.node(id);if(!n)return;this.board='world';this.mode='scene';this.sceneId=id;this.show()},
  openAnim(charId){const c=Q.node(charId);if(!c)return;let s=Q.animOf(charId);
    if(!s){History.checkpoint();s=newSheet('anim',Q.name(c),charId);
      const en={id:uid('n'),kind:'entry',x:40,y:120,data:{}};s.nodes.push(en);this.addMoveStates(s,true);
      const by=n=>s.nodes.find(x=>x.kind==='state'&&x.data.name===n),idle=by('idle'),talk={id:uid('n'),kind:'state',x:240,y:420,data:{...KINDS.state.init(),name:'talk'}};
      s.nodes.push(talk);
      const E=(f,t,on)=>s.edges.push({id:uid('e'),from:f.id,fp:'next',to:t.id,data:{...EDGE_INIT.anim(),on}});
      E(en,idle,'always');E(idle,talk,'talk');E(talk,idle,'quiet');
      P.sheets.push(s);this.touch(true);toastMsg('Created a starter state machine: idle, walking in every direction, stairs, climbing, falling, swimming, diving and talk')}
    this.openSheet(s.id)},
  // Movement states that play automatically from the walk system (see "Plays automatically when" on a state).
  addMoveStates(s,quiet){if(!s)return;if(!quiet)History.checkpoint();const st=s.nodes.filter(n=>n.kind==='state');let added=0,i=0;
    for(const[name,am,ad,av,fps,ac='']of MOVE_STATES){const ex=st.find(n=>n.data.name===name);
      if(ex){if(!ex.data.am&&!ex.data.ad&&!ex.data.av)Object.assign(ex.data,{am,ad,av,ac});continue}
      s.nodes.push({id:uid('n'),kind:'state',x:240+(i%4)*260,y:60+Math.floor(i/4)*170,data:{...KINDS.state.init(),name,am,ad,av,ac,fps,mode:am==='dead'||am==='land'?'once':'loop'}});i++;added++}
    if(!quiet){this.touch(true);toastMsg(added?`Added ${added} movement state${added>1?'s':''}`:'All movement states already exist')}},
  widePreset(n){History.checkpoint();const d=n.data,a=Q.asset(d.bg),[w,hh]=worldSize(d);
    d.cam={...d.cam,type:'wide',z:.5,follow:true,intro:'pan',dur:4,caption:true};
    d.world=a&&a.w>960?[a.w,a.h]:w>960||hh>480?[w,hh]:[1920,960];this.touch(true);this.inspect();
    toastMsg(`Wide-angle exterior: world ${d.world[0]}×${d.world[1]}, zoom 0.5, pan intro`)},
  fitWorld(n){const a=Q.asset(n.data.bg);if(!a||!a.w)return toastMsg('Choose a background image first');
    History.checkpoint();n.data.world=[a.w,a.h];this.touch(true);this.inspect();toastMsg(`World is now ${a.w}×${a.h}`)},
  newConv(charId){const c=charId&&Q.node(charId);History.checkpoint();
    const s=newSheet('dialogue',c?'Talk to '+Q.name(c):'Conversation '+(Q.convs().length+1),c?c.id:null);
    const st={id:uid('n'),kind:'start',x:40,y:80,data:{}},ln={id:uid('n'),kind:'line',x:240,y:60,data:{who:c?c.id:'',text:c?'Hello there.':'…'}};
    s.nodes.push(st,ln);s.edges.push({id:uid('e'),from:st.id,fp:'next',to:ln.id,data:{}});P.sheets.push(s);this.touch(true);this.openSheet(s.id);return s},
  addSheet(board){if(board==='dialogue')return this.newConv();if(board==='anim')return;
    const name=prompt('Name',BOARD[board].label+' '+(Q.sheets(board).length+1));if(!name)return;History.checkpoint();
    const s=newSheet(board,name);P.sheets.push(s);this.touch(true);this.openSheet(s.id)},
  delSheet(s){if(!confirm(`Delete "${s.name}" and everything on it?`))return;History.checkpoint();P.sheets=P.sheets.filter(x=>x!==s);
    if(P.meta.opening===s.id)P.meta.opening='';delete this.cur[s.board];this.touch(true);this.show()},
  nav(n){if(!n)return;
    if(n.board){this.go(n.board);return}
    if(n.scene){this.openScene(n.scene);if(n.hs)Scene.select(n.hs);return}
    if(n.sheet){this.openSheet(n.sheet);if(n.node){Graph.select(n.node);requestAnimationFrame(()=>Graph.center(n.node))}}},
  async importAsset(atype){const vid=atype==='video';const f=await pickFile(vid?'video/webm,video/mp4':'image/*','url');if(!f)return null;
    const{w,h:hh}=vid?{w:0,h:0}:await imageSize(f.data);
    if(!vid&&!w)return toastMsg('Not an image'),null;
    const a={id:uid('a'),name:f.file.name,type:atype||'sprite',data:f.data,w,h:hh};P.assets[a.id]=a;
    if(vid&&f.data.length>8e6)toastMsg('Large video — a short, small loop keeps the single-file game light',4000);
    if(atype==='bg'&&(w/hh>2.1||w/hh<1.9))toastMsg(`Background is ${w}×${hh}; it will be stretched to 960×480`,4000);
    if(f.data.length>3e6)toastMsg('Large image — consider compressing it (the game is a single HTML file)',4000);
    this.touch(true);return a.id},

  // ---------- rendering ----------
  show(){const b=BOARD[this.board];
    this.tabs.innerHTML='';
    for(const t of BOARDS)this.tabs.append(h('button',{class:'tab'+(t.id===this.board?' on':''),'data-tab':t.id,title:t.label+' — '+t.help,onclick:()=>this.go(t.id)},
      h('span',{class:'tic'},t.icon),h('span',{class:'tlab'},' '+t.label),t.id==='problems'?h('span',{class:'badge'}):null));
    $('#ptitle').value=P.meta.title;$('#ptitle').oninput=e=>{History.checkpoint('title');P.meta.title=e.target.value;this.touch(false)};
    this.boardEl.style.display=this.sceneEl.style.display=this.viewEl.style.display='none';
    document.body.classList.toggle('noinsp',this.mode==='view');
    this.applyLayout();
    if(this.mode==='view'){this.viewEl.style.display='';this.viewEl.innerHTML='';Views[b.view](this.viewEl);this.sidebar();this.badges();return}
    if(this.mode==='scene'){const n=Q.node(this.sceneId);if(!n){this.mode='graph';return this.show()}
      this.sceneEl.style.display='';if(Scene.node!==n)Scene.open(n);else Scene.render();this.sidebar();this.inspect();this.badges();return}
    const s=this.sheetFor(this.board);
    if(!s){this.viewEl.style.display='';this.viewEl.innerHTML='';this.viewEl.append(this.empty(b));Graph.sheet=null}
    else{this.boardEl.style.display='';if(Graph.sheet!==s)Graph.show(s);else Graph.render();
      const v=s.view;if(!this._seen.has(s.id)&&v.x===80&&v.y===60&&v.z===1)requestAnimationFrame(()=>Graph.sheet===s&&Graph.fit());this._seen.add(s.id)}
    this.sidebar();this.inspect();this.flagList();this.badges()},
  empty(b){if(b.id==='anim')return h('div',{class:'page empty'},h('h2',{},'🏃 Animation state machines'),h('p',{},b.help),
      Q.all('character').length?h('p',{},'Pick a character in the sidebar.'):h('p',{},'Add a character on the Cast board first.'),
      h('div',{class:'btnrow'},Q.all('character').map(c=>h('button',{class:'btn',onclick:()=>this.openAnim(c.id)},'🏃 '+Q.name(c)))));
    return h('div',{class:'page empty'},h('h2',{},b.icon+' '+b.label),h('p',{},b.help),h('button',{class:'btn primary',onclick:()=>this.addSheet(b.id)},'+ New '+(b.id==='dialogue'?'conversation':'sheet')))},
  sidebar(){const sd=this.side,b=BOARD[this.board];sd.innerHTML='';
    const collapseBtn=h('button',{class:'mini srail',title:'Collapse left menu ([)',onclick:()=>this.toggleSide()},'◀ Hide');
    if(this.mode==='scene'){
      sd.append(h('h3',{},'Scenes',collapseBtn),h('div',{class:'slist'},Q.all('scene').map(s=>h('div',{class:'si'+(s.id===this.sceneId?' on':''),onclick:()=>this.openScene(s.id)},'🖼️ '+Q.name(s)))),
        h('h3',{},'Hotspot types'),h('div',{class:'legend'},HS_TYPES.map(t=>h('div',{},h('i',{style:{background:t.color}}),h('b',{},t.label),h('div',{class:'muted'},t.hint)))));return}
    if(this.mode==='view'){sd.append(h('h3',{},b.label,collapseBtn),h('div',{class:'help'},b.help));return}
    if(b.multi||b.perOwner){const cur=this.sheetFor(this.board);sd.append(h('h3',{},b.perOwner?'Characters':b.id==='dialogue'?'Conversations':'Sheets',
        b.perOwner?null:h('button',{class:'mini',onclick:()=>this.addSheet(b.id),title:'New'},'+'),collapseBtn));
      const list=h('div',{class:'slist'});
      if(b.perOwner)for(const c of Q.all('character')){const s=Q.animOf(c.id);list.append(h('div',{class:'si'+(cur&&s===cur?' on':''),onclick:()=>this.openAnim(c.id)},(s?'🏃 ':'＋ ')+Q.name(c)))}
      else for(const s of Q.sheets(b.id)){const o=s.owner&&Q.node(s.owner);
        list.append(h('div',{class:'si'+(s===cur?' on':''),onclick:()=>this.openSheet(s.id),ondblclick:()=>{const n=prompt('Rename',s.name);if(n){History.checkpoint();s.name=n;this.touch(true);this.show()}}},
          h('span',{},s.name),o?h('span',{class:'muted'},' · '+Q.name(o)):null,P.meta.opening===s.id?h('span',{class:'chip'},'opening'):null,
          h('button',{class:'mini danger x',title:'Delete',onclick:e=>{e.stopPropagation();this.delSheet(s)}},'✕')))}
      sd.append(list)}
    if(!Graph.sheet)return;
    sd.append(h('h3',{},'Add',!(b.multi||b.perOwner)?collapseBtn:null),h('div',{class:'palette'},b.kinds.map(k=>{const K=KINDS[k];
      return h('div',{class:'pal',draggable:'true',style:{'--kc':K.color},title:'Drag onto the board, or click',ondragstart:e=>e.dataTransfer.setData('text/kind',k),
        onclick:()=>{const r=this.boardEl.getBoundingClientRect(),[x,y]=Graph.toWorld(r.left+r.width/2,r.top+r.height/2);Graph.add(k,x-100+Math.random()*40,y-50+Math.random()*40);this.inspect()}},
        h('span',{},K.icon),K.label)})));
    const q=this.filter.toLowerCase(),ns=Graph.sheet.nodes.filter(n=>!['frame','note'].includes(n.kind)&&(!q||Graph.title(n).toLowerCase().includes(q)||(n.data.text||'').toLowerCase().includes(q)));
    sd.append(h('h3',{},'On this board'),h('input',{type:'search',placeholder:'Find…',value:this.filter,oninput:e=>{this.filter=e.target.value;this.sidebar();$('#side input[type=search]').focus()}}),
      h('div',{class:'slist outline'},ns.slice(0,300).map(n=>h('div',{class:'si'+(Graph.sel.has(n.id)?' on':''),onclick:()=>{Graph.select(n.id);Graph.center(n.id)}},
        KINDS[n.kind].icon+' '+(n.kind==='line'?(Graph.title(n)+': '+(n.data.text||'').slice(0,40)):Graph.title(n))))),
      h('div',{class:'help'},b.help))},
  inspect(){const el=this.insp;el.innerHTML='';
    const hideBtn=h('div',{style:{display:'flex',justifyContent:'flex-end',marginBottom:'2px'}},h('button',{class:'mini srail',title:'Collapse right inspector (])',onclick:()=>this.toggleInsp()},'Hide ▶'));
    el.append(hideBtn);
    if(this.mode==='scene'){const f=Scene.inspector();if(f){
      const hs=Scene.cur()?.o;
      if(P.neonRain&&hs?.scriptName)el.append(h('button',{class:'btn',onclick:()=>showNeonHandler(Scene.node.data.key,hs.scriptName)},'View original handler · scenes.js'));
      el.append(f);return}
      const n=Scene.node;el.append(this.nodeHeader(n),h('div',{class:'hint'},'Select a hotspot, or pick a type in the toolbar and drag on the picture.'),this.nodeForm(n));return}
    const s=Graph.sheet;if(!s)return;
    if(Graph.selEdge){const e=s.edges.find(x=>x.id===Graph.selEdge);
      if(!e){const hid=Graph.selEdge.slice(2),sc=s.nodes.find(n=>(n.data.hotspots||[]).some(x=>x.id===hid));
        el.append(h('h3',{},'🚪 Door'),h('p',{class:'muted'},'This link is a door hotspot in the scene. Delete removes the door.'),
          h('button',{class:'btn wide',onclick:()=>this.nav({scene:sc.id,hs:hid})},'Edit door in scene'),h('button',{class:'btn wide danger',onclick:()=>Graph.deleteSel()},'Delete door'));return}
      const F=EDGE_FIELDS[s.board];el.append(h('h3',{},'Link'));
      if(F)el.append(buildForm(F,e.data||(e.data={}),{tag:'e'+e.id,node:null,onChange:()=>{Graph.renderEdges();this.touch(false)}}));
      el.append(h('button',{class:'btn wide danger',onclick:()=>Graph.deleteSel()},'Delete link'));return}
    const sel=[...Graph.sel].map(id=>s.nodes.find(n=>n.id===id)).filter(Boolean);
    if(sel.length>1){el.append(h('h3',{},`${sel.length} selected`),h('div',{class:'btnrow'},
        h('button',{class:'btn',onclick:()=>this.align(sel,'x')},'Align left'),h('button',{class:'btn',onclick:()=>this.align(sel,'y')},'Align top'),
        h('button',{class:'btn',onclick:()=>{const fr=Graph.add('frame',Math.min(...sel.map(n=>n.x))-30,Math.min(...sel.map(n=>n.y))-40);
          fr.w=Math.max(...sel.map(n=>n.x+(Graph.elOf(n.id)?.offsetWidth||200)))-fr.x+30;fr.h=Math.max(...sel.map(n=>n.y+(Graph.elOf(n.id)?.offsetHeight||100)))-fr.y+30;Graph.render()}},'Wrap in frame'),
        h('button',{class:'btn',onclick:()=>{Graph.copy();Graph.paste()}},'Duplicate'),h('button',{class:'btn danger',onclick:()=>Graph.deleteSel()},'Delete')));return}
    if(sel.length===1){const n=sel[0];el.append(this.nodeHeader(n),this.nodeForm(n),h('div',{class:'btnrow'},
        h('button',{class:'btn',onclick:()=>{Graph.copy();Graph.paste()}},'Duplicate'),h('button',{class:'btn danger',onclick:()=>Graph.deleteSel()},'Delete')));return}
    // sheet properties
    const b=BOARD[s.board];el.append(h('h3',{},b.icon+' '+s.name));
    if(b.multi)el.append(buildForm([{k:'name',t:'text',label:'Sheet name'}],s,{tag:'sheet'+s.id,onChange:()=>{clearTimeout(this._sr);this._sr=setTimeout(()=>this.sidebar(),400);this.touch(false)}}));
    if(s.board==='dialogue'){el.append(buildForm([{k:'owner',t:'ref',kind:'character',label:'Main character',none:'(none)'}],s,{tag:'owner'+s.id,onChange:()=>{this.touch(true);Graph.render();this.sidebar()}}),
      P.meta.opening===s.id?h('div',{class:'chip'},'▶ Opening conversation'):h('button',{class:'btn wide',onclick:()=>{History.checkpoint();P.meta.opening=s.id;this.touch(true);this.show()}},'Play this when the game starts'));
      const c=scanProject().convs[s.id]||{};const d=h('div',{class:'info',html:'<h4>Started from</h4>'+Info.locs(c.refs,'Not started anywhere yet.')});wireNav(d);el.append(d)}
    el.append(h('div',{class:'help'},b.help),h('div',{class:'keys'},h('h4',{},'Shortcuts'),
      ['Drag background — pan','Wheel — zoom','Shift+drag — box select','Double-click — add / edit','Drag ● port → node — link','Drop link on empty — new linked node','Del — delete','Ctrl+C / V / D — copy, paste, duplicate','Ctrl+Z / Y — undo, redo','F — fit board','L — connector style (Ortho / Straight / Bezier)','E — connector visibility (All / Selected / Off)','H — compact / collapse top header','[ / ] — toggle left / right sidebars'].map(t=>h('div',{},t))))},
  nodeHeader(n){const K=KINDS[n.kind];return h('div',{class:'ihead',style:{'--kc':K.color}},h('span',{class:'ic'},K.icon),h('b',{},Graph.sheet&&Graph.sheet.nodes.includes(n)?Graph.title(n):Q.name(n)),h('span',{class:'kl'},K.label))},
  nodeForm(n){return buildForm(KINDS[n.kind].fields,n.data,{tag:n.id,node:n,onChange:st=>{this.touch(st);
    if(this.mode==='graph'){Graph.update(n.id);if(st)this.inspect()}else if(this.mode==='scene'){Scene.draw();if(st)this.inspect()}
    if(st||n.kind==='scene'||n.kind==='character'){clearTimeout(this._sb);this._sb=setTimeout(()=>this.mode==='graph'&&this.sidebar(),500)}}})},
  align(sel,ax){History.checkpoint();const v=Math.min(...sel.map(n=>n[ax]));sel.forEach(n=>n[ax]=v);Graph.render();this.touch(false)},

  key(e){const t=e.target,typing=t.closest&&t.closest('input,textarea,select,[contenteditable="true"]'),mod=e.ctrlKey||e.metaKey;
    if(mod&&e.key.toLowerCase()==='s'){e.preventDefault();this.saveFile();return}
    if(typing)return;
    if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?History.doRedo():History.doUndo();return}
    if(mod&&e.key.toLowerCase()==='y'){e.preventDefault();History.doRedo();return}
    if(!mod&&(e.key==='h'||e.key==='H')){e.preventDefault();this.cycleTopMode();return}
    if(!mod&&e.key==='['){e.preventDefault();this.toggleSide();return}
    if(!mod&&e.key===']'){e.preventDefault();this.toggleInsp();return}
    if(this.mode==='scene'){if(Scene.key(e))e.preventDefault();else if(e.key==='Escape'&&Scene.sel)Scene.select(null);return}
    if(this.mode!=='graph'||!Graph.sheet)return;
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();Graph.deleteSel();this.inspect()}
    else if(mod&&e.key.toLowerCase()==='c')Graph.copy();
    else if(mod&&e.key.toLowerCase()==='v'){Graph.paste();this.inspect()}
    else if(mod&&e.key.toLowerCase()==='d'){e.preventDefault();Graph.copy();Graph.paste();this.inspect()}
    else if(mod&&e.key.toLowerCase()==='a'){e.preventDefault();Graph.selectAll()}
    else if(e.key==='f'||e.key==='F')Graph.fit();
    else if(e.key==='l'||e.key==='L')Graph.cycleEdgeStyle();
    else if(e.key==='e'||e.key==='E')Graph.cycleEdgeVis();
    else if(e.key==='Escape'){Graph.closeMenu();Graph.select(null)}},
};

// Fills in fields added in later versions so old project files keep working.
function normalize(p){const d=newProject();p.meta={...d.meta,...p.meta};p.meta.clock={...newClock(),...p.meta.clock};p.meta.case={...newCase(),...p.meta.case};p.meta.cine={...newCine(),...p.meta.cine};p.meta.act={...newAct(),...p.meta.act};p.meta.ded={...newDed(),...p.meta.ded};p.assets=p.assets||{};p.flags=p.flags||{};p.strings=p.strings||{};p.sheets=p.sheets||[];
  for(const s of p.sheets){s.view=s.view||{x:80,y:60,z:1};s.nodes=s.nodes||[];s.edges=s.edges||[];
    for(const n of s.nodes){const K=KINDS[n.kind];if(!K)continue;n.data={...K.init(),...n.data};
      if(n.kind==='character'){n.data.agenda={...newAgenda(),...n.data.agenda};n.data.agenda.steps=n.data.agenda.steps.map(x=>({...newStep(x.t),...x}))}
      if(n.kind==='choice')n.data.opts.forEach((o,i)=>{if(!o.id)o.id='o'+i;o.cond=o.cond||[]});
      if(n.kind==='scene')n.data.hotspots=(n.data.hotspots||[]).map(x=>{const b=newHotspot(x.type||'prop');
        for(const k of['exit','pick','box','npc'])x[k]={...b[k],...x[k]};
        if(x.type==='container'||(x.box&&x.box.items&&x.box.items.length))x.box.on=true;
        const noW=x.noWalk!==undefined?!!x.noWalk:(x.type==='prop'&&/^(persian rug|runner carpet|stair runner|hall runner|hearthrug|turkish rug|braided rug|parquet floor|marble floor|checkerboard floor|tiled floor|stone floor|flagstone|flagstone path|wet flagstones|gravel drive|wet gravel|puddled track|fallen leaves|wooden pier|stone steps|portico steps|stone chancel steps|stone balustrade|crystal chandelier|brass chandelier|wrought-iron chandelier|antler chandelier|candelabra chandelier|coffered ceiling|vaulted ceiling|vaulted rafters|exposed rafters|timber rafters|glass roof|sky|moon|rain-streaked windows|tall windows|bay window|french windows|mullioned window|dormer window|stained-glass lancets|high barred grate|silk wallpaper|floral wallpaper|wood wainscoting|oak panelling)/i.test((x.name||'').trim()));
        const tog=x.toggle&&!/light switch/i.test(x.name||'')&&x.type==='prop'?false:!!x.toggle;
        return{...b,...x,noWalk:noW,toggle:tog,locked:!!x.locked}});
      if(n.kind==='scene'){const d=n.data,I=K.init();d.cam={...I.cam,...d.cam};if(!Array.isArray(d.world)||d.world.length!==2)d.world=I.world;
        if(!Array.isArray(d.depth)||d.depth.length!==4)d.depth=I.depth;d.walk=(d.walk||[]).map(a=>({...newArea(a.t),...a,locked:!!a.locked}));
        d.links=(d.links||[]).map(l=>({id:uid('l'),t:'ladder',a:[0,0],b:[0,0],...l,locked:!!l.locked}));
        d.locks=d.locks&&typeof d.locks==='object'?{...d.locks}:{}}}
    for(const e of s.edges)if(EDGE_INIT[s.board])e.data={...EDGE_INIT[s.board](),...e.data}}
  for(const b of['world','cast','items'])if(!p.sheets.some(s=>s.board===b))p.sheets.push(newSheet(b,BOARD[b].label));
  return p}

addEventListener('DOMContentLoaded',()=>App.init());
