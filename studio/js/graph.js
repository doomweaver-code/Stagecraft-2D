// Infinite node board (Miro-style): pan/zoom, drag, box-select, ports and links, notes and frames.
'use strict';
const condText=c=>(c||[]).map(x=>{const t=COND_TYPES.find(o=>o.t===x.t);const v=t&&['item','quest','scene'].includes(t.v)?refLabel(t.v,x.v):x.v;return`${t?t.label:x.t} ${v||'?'}`}).join(' & ');
const actText=a=>(a||[]).map(x=>{const t=ACT_TYPES.find(o=>o.t===x.t);const v=t&&['item','quest','scene','conv'].includes(t.v)?refLabel(t.v,x.v):x.v;return`${t?t.label:x.t}${v?' '+v:''}`}).join(', ');

const Graph={
  sheet:null,sel:new Set(),selEdge:null,drag:null,clip:null,hoverId:null,
  edgeStyle:localStorage.getItem('stagecraft.edgeStyle')||'ortho',
  edgeVis:localStorage.getItem('stagecraft.edgeVis')||'all',
  mount(el){
    this.el=el;el.innerHTML='';el.classList.add('board');
    this.layer=h('div',{class:'layer'});this.svg=document.createElementNS('http://www.w3.org/2000/svg','svg');this.svg.classList.add('edges');
    this.framesEl=h('div',{class:'frames'});this.nodesEl=h('div',{class:'nodes'});
    this.layer.append(this.framesEl,this.svg,this.nodesEl);
    this.box=h('div',{class:'selbox'});this.hud=h('div',{class:'hud'});
    el.append(this.layer,this.box,this.hud);
    el.addEventListener('pointerdown',e=>this.down(e));
    el.addEventListener('pointerover',e=>{const ne=e.target.closest('.node');const id=ne&&!ne.classList.contains('note')?ne.dataset.id:null;if(id!==this.hoverId){this.hoverId=id;if(this.edgeVis==='selected')this.renderEdges()}});
    el.addEventListener('wheel',e=>this.wheel(e),{passive:false});
    el.addEventListener('dblclick',e=>this.dbl(e));
    el.addEventListener('dragover',e=>e.preventDefault());
    el.addEventListener('drop',e=>{const k=e.dataTransfer.getData('text/kind');if(!k)return;e.preventDefault();const[x,y]=this.toWorld(e.clientX,e.clientY);this.add(k,x-40,y-20)});
    addEventListener('pointermove',e=>this.move(e));addEventListener('pointerup',e=>this.up(e));
  },
  show(sheet){this.sheet=sheet;this.sel.clear();this.selEdge=null;this.closeMenu();this.render()},
  get v(){return this.sheet.view},
  toWorld(cx,cy){const r=this.el.getBoundingClientRect(),v=this.v;return[(cx-r.left-v.x)/v.z,(cy-r.top-v.y)/v.z]},
  setEdgeStyle(m){this.edgeStyle=m;try{localStorage.setItem('stagecraft.edgeStyle',m)}catch(e){}this.applyView();this.renderEdges()},
  setEdgeVis(m){this.edgeVis=m;try{localStorage.setItem('stagecraft.edgeVis',m)}catch(e){}this.applyView();this.renderEdges()},
  cycleEdgeStyle(){const M=['ortho','straight','bezier'],L={ortho:'Orthogonal (rounded, avoids cards)',straight:'Straight lines',bezier:'Bezier curves'};
    const m=M[(M.indexOf(this.edgeStyle)+1)%M.length];this.setEdgeStyle(m);toastMsg('Connectors: '+L[m])},
  cycleEdgeVis(){const M=['all','selected','off'],L={all:'All connectors visible',selected:'Selected / hovered node connectors only',off:'Connectors hidden'};
    const m=M[(M.indexOf(this.edgeVis)+1)%M.length];this.setEdgeVis(m);toastMsg(L[m])},
  applyView(){const v=this.v;this.layer.style.transform=`translate(${v.x}px,${v.y}px) scale(${v.z})`;
    this.el.style.backgroundPosition=`${v.x}px ${v.y}px`;this.el.style.backgroundSize=`${24*v.z}px ${24*v.z}px`;
    const sLab={ortho:'📐 Ortho',straight:'📏 Straight',bezier:'〰️ Bezier'}[this.edgeStyle]||'📐 Ortho';
    const vLab={all:'🔗 All',selected:'🎯 Focus',off:'🚫 Off'}[this.edgeVis]||'🔗 All';
    this.hud.innerHTML='';this.hud.append(h('button',{class:'mini',onclick:()=>this.zoom(1/1.2)},'−'),h('span',{},Math.round(v.z*100)+'%'),
      h('button',{class:'mini',onclick:()=>this.zoom(1.2)},'+'),h('button',{class:'mini',onclick:()=>this.fit(),title:'Fit (F)'},'⤢ fit'),
      h('button',{class:'mini'+(this.edgeStyle==='ortho'?' on':''),onclick:()=>this.cycleEdgeStyle(),title:'Connector routing style (L): Orthogonal rounded (avoids cards) / Straight / Bezier'},sLab),
      h('button',{class:'mini'+(this.edgeVis!=='all'?' on':''),onclick:()=>this.cycleEdgeVis(),title:'Connector visibility (E): All / Focus (selected only) / Off'},vLab),
      h('span',{class:'muted'},'drag: pan · shift-drag: select · dbl-click: add · L/E: lines'))},
  zoom(f){const r=this.el.getBoundingClientRect();this.zoomAt(r.left+r.width/2,r.top+r.height/2,f)},
  zoomAt(cx,cy,f){const v=this.v,r=this.el.getBoundingClientRect(),z=clamp(v.z*f,.15,8),px=cx-r.left,py=cy-r.top;
    v.x=px-(px-v.x)*z/v.z;v.y=py-(py-v.y)*z/v.z;v.z=z;this.applyView()},
  fit(){const ns=this.sheet.nodes;if(!ns.length)return;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(const n of ns){const e=this.elOf(n.id);const w=e?e.offsetWidth:200,hh=e?e.offsetHeight:100;x0=Math.min(x0,n.x);y0=Math.min(y0,n.y);x1=Math.max(x1,n.x+w);y1=Math.max(y1,n.y+hh)}
    const r=this.el.getBoundingClientRect(),z=clamp(Math.min((r.width-80)/(x1-x0),(r.height-80)/(y1-y0)),.15,1.2),v=this.v;
    v.z=z;v.x=(r.width-(x1-x0)*z)/2-x0*z;v.y=(r.height-(y1-y0)*z)/2-y0*z;this.applyView()},
  center(id){const n=this.sheet.nodes.find(x=>x.id===id);if(!n)return;const r=this.el.getBoundingClientRect(),v=this.v,e=this.elOf(id);
    v.x=r.width/2-(n.x+(e?e.offsetWidth/2:100))*v.z;v.y=r.height/2-(n.y+(e?e.offsetHeight/2:50))*v.z;this.applyView()},
  elOf(id){return this.nodesEl.querySelector(`[data-id="${id}"]`)||this.framesEl.querySelector(`[data-id="${id}"]`)},

  // ---------- rendering ----------
  render(){if(!this.sheet)return;this.framesEl.innerHTML='';this.nodesEl.innerHTML='';
    for(const n of this.sheet.nodes)(n.kind==='frame'?this.framesEl:this.nodesEl).append(this.nodeEl(n));
    this.applyView();this.renderEdges()},
  update(id){const n=this.sheet&&this.sheet.nodes.find(x=>x.id===id),old=this.elOf(id);if(!n||!old)return;old.replaceWith(this.nodeEl(n));this.renderEdges()},
  nodeEl(n){
    const K=KINDS[n.kind],d=n.data,sel=this.sel.has(n.id)?' sel':'';
    if(n.kind==='frame')return h('div',{class:'frame'+sel,'data-id':n.id,style:{left:n.x+'px',top:n.y+'px',width:(n.w||420)+'px',height:(n.h||300)+'px','--fc':d.color}},
      h('div',{class:'ft'},d.title||'Frame'),h('div',{class:'rs'}));
    if(n.kind==='note')return h('div',{class:'node note'+sel,'data-id':n.id,style:{left:n.x+'px',top:n.y+'px',width:(n.w||200)+'px',minHeight:(n.h||120)+'px',background:d.color}},
      h('div',{class:'ntext'},d.text||'Double-click to write…'),h('div',{class:'rs'}));
    const outs=K.outs(n),inp=K.in!==false?h('span',{class:'port in'}):null;
    const el=h('div',{class:`node k-${n.kind}`+sel,'data-id':n.id,style:{left:n.x+'px',top:n.y+'px',width:(n.w||K.w)+'px','--kc':K.color}},
      h('div',{class:'nh'},inp,h('span',{class:'ic'},K.icon),h('span',{class:'nt'},this.title(n)),h('span',{class:'kl'},K.label)),
      h('div',{class:'nb',html:this.body(n)}),
      outs.length?h('div',{class:'outs'},outs.map(o=>h('div',{class:'out'},h('span',{},o.label),h('span',{class:'port out','data-port':o.id})))):null);
    return el;
  },
  title(n){const d=n.data;
    if(n.kind==='line'||n.kind==='choice'){const c=Q.node(d.who);return c?Q.name(c):n.kind==='line'?(Q.player()?Q.name(Q.player()):'Player'):'Choice'}
    if(n.kind==='start')return this.sheet.name;if(n.kind==='state')return d.name||'state';
    if(n.kind==='jump'){const s=Q.sheet(d.conv);return s?'→ '+s.name:'Jump'}
    if(n.kind==='character'&&d.isPlayer)return'★ '+(d.name||'');
    return d.name||d.title||KINDS[n.kind].label},
  body(n){const d=n.data,t=(s,k=150)=>esc((s||'').length>k?s.slice(0,k)+'…':s||'');
    switch(n.kind){
      case'scene':{const a=Q.asset(d.bg),hs=(d.hotspots||[]).map(x=>`<i style="left:${x.r[0]/9.6}%;top:${x.r[1]/4.8}%;width:${x.r[2]/9.6}%;height:${x.r[3]/4.8}%;--c:${HS_TYPE[x.type]?.color}"></i>`).join('');
        return`<div class="thumb" style="background:${esc(d.color)}${a?` url('${a.data}') center/cover`:''}">${hs}<b>${esc(Q.key(n))}</b></div><div class="muted">${(d.hotspots||[]).length} hotspots${d.rain?' · rain':''}</div>`}
      case'character':{const a=Q.asset(d.portrait);
        return`<div class="charb">${a?`<img src="${a.data}">`:`<div class="avatar" style="background:${esc(d.color)}">${esc((d.name||'?')[0])}</div>`}
          <div><div class="muted">${t(d.role)||'no role'}${d.age?' · '+t(d.age):''}</div><div>${(d.traits||[]).map(x=>`<span class="chip">${esc(x)}</span>`).join('')}</div>
          ${d.perks&&d.perks.length?`<div class="muted">${d.perks.length} perk${d.perks.length>1?'s':''}</div>`:''}</div></div>${d.backstory?`<div class="snip">${t(d.backstory,110)}</div>`:''}`}
      case'faction':return`<div class="snip">${t(d.desc,100)}</div>`;
      case'state':{const a=Q.asset(d.sheet);return`${a?`<div class="sprite" style="background-image:url('${a.data}')"></div>`:''}<div class="muted">${d.n||1} frames · ${d.fps||10} fps · ${d.mode||'loop'}</div>${d.am||d.ad||d.av?`<div class="muted">▶ auto: ${[d.am,d.ad,d.av==='yes'?'moving':d.av==='no'?'still':''].filter(Boolean).map(esc).join(' · ')}</div>`:''}`}
      case'line':return`<div class="say">${t(d.text,180).replace(/\n/g,'<br>')||'<span class="muted">…</span>'}</div>`;
      case'choice':return d.opts&&d.opts.some(o=>o.cond&&o.cond.length||o.once)?`<div class="muted">${d.opts.filter(o=>o.cond&&o.cond.length).length} conditional · ${d.opts.filter(o=>o.once).length} once</div>`:'';
      case'branch':return`<div class="code">${t(condText(d.cond))||'<span class="muted">no condition</span>'}</div>`;
      case'action':return`<div class="code">${t(actText(d.acts))||'<span class="muted">nothing</span>'}</div>`;
      case'quest':{const g=Q.node(d.giver);return`<div class="snip">${t(d.desc,110)}</div><div class="muted">${(d.objectives||[]).length} objectives${g?' · from '+esc(Q.name(g)):''}</div>`}
      case'item':{const a=Q.asset(d.icon);return`<div class="charb">${a?`<img src="${a.data}">`:'<div class="avatar">🎒</div>'}<div><span class="chip">${esc(d.cat)}</span><div class="snip">${t(d.look,80)}</div></div></div>`}
      case'recipe':return`<div class="snip">${t(d.text,80)}</div><div class="muted">${d.consume?'consumes inputs':'keeps inputs'}</div>`;
      case'beat':return`<div class="muted">${t(d.act)}</div><div class="snip">${t(d.text,140)}</div>`;
      case'start':{const o=this.sheet.owner&&Q.node(this.sheet.owner);return o?`<div class="muted">with ${esc(Q.name(o))}</div>`:''}
    }
    return'';
  },
  edges(){const s=this.sheet,list=s.edges.map(e=>({...e}));
    if(s.board==='world')for(const n of s.nodes)if(n.kind==='scene')for(const hs of n.data.hotspots||[])
      if(hs.type==='door'&&hs.exit&&hs.exit.scene&&s.nodes.some(m=>m.id===hs.exit.scene))list.push({id:'v:'+hs.id,from:n.id,fp:'exit',to:hs.exit.scene,virtual:true,label:hs.name});
    return list},
  edgeLabel(e){const d=e.data||{};if(this.sheet.board==='cast')return d.label||d.type;
    if(this.sheet.board==='anim'){const t=TRIGGERS.find(x=>x.t===d.on);return(t?t.label:'')+(d.on==='flag'||d.on==='noflag'?' '+d.flag:d.on==='timer'?' '+d.s+'s':d.on==='random'?' '+d.p:'')}
    return e.label||''},
  portPos(id,port){const ne=this.elOf(id);if(!ne)return null;const p=port?ne.querySelector(`.port.out[data-port="${port}"]`):ne.querySelector('.port.in')||ne.querySelector('.nh');
    if(!p)return null;const r=p.getBoundingClientRect(),[x,y]=this.toWorld(r.left+r.width/2,r.top+r.height/2);return[port||p.classList.contains('port')?x:x-r.width/2/this.v.z,y]},
  nodeBoxes(){
    if(!this.sheet)return[];
    const pad=12,out=[];
    for(const n of this.sheet.nodes){
      if(n.kind==='frame')continue;
      const el=this.elOf(n.id),w=el?el.offsetWidth:(n.w||KINDS[n.kind]?.w||220),hh=el?el.offsetHeight:(n.h||130);
      out.push({id:n.id,x0:n.x-pad,y0:n.y-pad,x1:n.x+w+pad,y1:n.y+hh+pad,cx:n.x+w/2,cy:n.y+hh/2});
    }
    return out;
  },
  roundPoly(pts,rad=12){
    const clean=[pts[0]];
    for(let i=1;i<pts.length;i++){
      const[x,y]=pts[i],[px,py]=clean[clean.length-1];
      if(Math.hypot(x-px,y-py)<1)continue;
      if(clean.length>=2){
        const[ax,ay]=clean[clean.length-2];
        if((Math.abs(ax-px)<1&&Math.abs(px-x)<1)||(Math.abs(ay-py)<1&&Math.abs(py-y)<1)){clean[clean.length-1]=[x,y];continue}
      }
      clean.push([x,y]);
    }
    if(clean.length<2)return{d:'',mx:pts[0][0],my:pts[0][1]};
    let d=`M${Math.round(clean[0][0]*10)/10},${Math.round(clean[0][1]*10)/10}`;
    let bestL=-1,mx=(clean[0][0]+clean[clean.length-1][0])/2,my=(clean[0][1]+clean[clean.length-1][1])/2;
    for(let i=0;i<clean.length-1;i++){
      const[ax,ay]=clean[i],[bx,by]=clean[i+1],L=Math.hypot(bx-ax,by-ay);
      if(L>bestL){bestL=L;mx=(ax+bx)/2;my=(ay+by)/2}
    }
    for(let i=1;i<clean.length-1;i++){
      const[ax,ay]=clean[i-1],[bx,by]=clean[i],[cx,cy]=clean[i+1];
      const d1=Math.hypot(bx-ax,by-ay),d2=Math.hypot(cx-bx,cy-by),r=Math.min(rad,d1/2,d2/2);
      if(r<2){d+=` L${Math.round(bx*10)/10},${Math.round(by*10)/10}`;continue}
      const p1x=bx-(bx-ax)/d1*r,p1y=by-(by-ay)/d1*r,p2x=bx+(cx-bx)/d2*r,p2y=by+(cy-by)/d2*r;
      d+=` L${Math.round(p1x*10)/10},${Math.round(p1y*10)/10} Q${Math.round(bx*10)/10},${Math.round(by*10)/10} ${Math.round(p2x*10)/10},${Math.round(p2y*10)/10}`;
    }
    const last=clean[clean.length-1];
    d+=` L${Math.round(last[0]*10)/10},${Math.round(last[1]*10)/10}`;
    return{d,mx,my};
  },
  route([x1,y1],[x2,y2],fromId,toId,idx=0,boxes=null){
    if(this.edgeStyle==='straight')return{d:`M${x1},${y1} L${x2},${y2}`,mx:(x1+x2)/2,my:(y1+y2)/2};
    if(this.edgeStyle==='bezier'){const dx=Math.max(50,Math.abs(x2-x1)/2);return{d:`M${x1},${y1} C${x1+dx},${y1} ${x2-dx},${y2} ${x2},${y2}`,mx:(x1+x2)/2,my:(y1+y2)/2}}
    // Orthogonal straight-line segments with rounded corners that route around node cards in the gutters
    const B=boxes||this.nodeBoxes();
    const lane=((idx%5)-2)*4;
    const hitV=(x,ya,yb)=>{const y0=Math.min(ya,yb),y1=Math.max(ya,yb);for(const b of B)if(x>b.x0&&x<b.x1&&y1>b.y0+2&&y0<b.y1-2)return true;return false};
    const hitH=(y,xa,xb)=>{const x0=Math.min(xa,xb),x1=Math.max(xa,xb);for(const b of B)if(y>b.y0&&y<b.y1&&x1>b.x0+2&&x0<b.x1-2)return true;return false};
    const clearX=(pref,ya,yb)=>{
      if(!hitV(pref,ya,yb))return pref;
      for(let s=14;s<=360;s+=14){if(!hitV(pref+s,ya,yb))return pref+s;if(!hitV(pref-s,ya,yb))return pref-s}
      return pref;
    };
    const clearY=(pref,xa,xb)=>{
      if(!hitH(pref,xa,xb))return pref;
      const cands=[pref];
      for(const b of B){cands.push(b.y0-6+lane,b.y1+6+lane)}
      for(let s=16;s<=520;s+=16)cands.push(pref-s,pref+s);
      cands.sort((a,b)=>Math.abs(a-pref)-Math.abs(b-pref));
      for(const y of cands)if(!hitH(y,xa,xb))return y;
      return pref;
    };
    const fb=fromId&&B.find(b=>b.id===fromId),tb=toId&&B.find(b=>b.id===toId);
    const sx0=fb?Math.max(x1+18,fb.x1+4+lane):x1+20+lane;
    const tx0=tb?Math.min(x2-18,tb.x0-4+lane):x2-20+lane;
    // Direct 3-segment Z-path when moving left-to-right with a clear vertical channel and clear horizontal runs
    if(tx0>=sx0-8){
      const midX=Math.round((sx0+tx0)/2)+lane;
      const vx=clearX(midX,y1,y2);
      if(!hitV(vx,y1,y2)&&!hitH(y1,sx0,vx)&&!hitH(y2,vx,tx0)){
        return this.roundPoly([[x1,y1],[vx,y1],[vx,y2],[x2,y2]],12);
      }
    }
    // 5-segment gutter path: exit right -> vertical to horizontal gutter (above/below cards) -> across gutter -> vertical to target -> enter left
    let prefY=(y1+y2)/2+lane;
    if(fb&&tb&&Math.abs(y1-y2)<120){
      prefY=(y1<=y2?Math.min(fb.y0,tb.y0)-8:Math.max(fb.y1,tb.y1)+8)+lane;
    }
    const gy=clearY(prefY,sx0,tx0);
    const sx=clearX(sx0,y1,gy);
    const tx=clearX(tx0,gy,y2);
    return this.roundPoly([[x1,y1],[sx,y1],[sx,gy],[tx,gy],[tx,y2],[x2,y2]],12);
  },
  path(a,b,fromId,toId,idx,boxes){return this.route(a,b,fromId,toId,idx,boxes).d},
  renderEdges(){const svg=this.svg;svg.innerHTML='';const NS='http://www.w3.org/2000/svg';
    const boxes=this.edgeStyle==='ortho'?this.nodeBoxes():null;
    if(this.edgeVis!=='off'){
      const hasSel=this.sel.size>0,edges=this.edges();
      for(let i=0;i<edges.length;i++){
        const e=edges[i];
        const isConn=this.sel.has(e.from)||this.sel.has(e.to)||(this.hoverId&&(e.from===this.hoverId||e.to===this.hoverId))||this.selEdge===e.id;
        if(this.edgeVis==='selected'&&!isConn)continue;
        const a=this.portPos(e.from,e.fp),b=this.portPos(e.to);if(!a||!b)continue;
        const{d,mx,my}=this.route(a,b,e.from,e.to,i,boxes),col=this.sheet.board==='cast'?REL_COLORS[(e.data||{}).type]||'#94a3b8':null;
        const g=document.createElementNS(NS,'g');g.dataset.edge=e.id;g.classList.add('edge');if(e.virtual)g.classList.add('virtual');
        if(this.selEdge===e.id)g.classList.add('sel');
        else if(hasSel&&(this.sel.has(e.from)||this.sel.has(e.to)))g.classList.add('conn');
        else if(hasSel&&this.edgeVis==='all')g.classList.add('dim');
        const hit=document.createElementNS(NS,'path');hit.setAttribute('d',d);hit.setAttribute('stroke-linejoin','round');hit.classList.add('hit');
        const p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('stroke-linejoin','round');p.classList.add('line');if(col)p.style.stroke=col;
        const ar=document.createElementNS(NS,'circle');ar.setAttribute('cx',b[0]);ar.setAttribute('cy',b[1]);ar.setAttribute('r',4);ar.classList.add('tip');if(col)ar.style.fill=col;
        g.append(hit,p,ar);
        const lab=this.edgeLabel(e);if(lab){const t=document.createElementNS(NS,'text');t.setAttribute('x',mx);t.setAttribute('y',my-6);t.textContent=lab;t.classList.add('elabel');if(col)t.style.fill=col;g.append(t)}
        svg.append(g)}}
    if(this.drag&&this.drag.type==='link'&&this.drag.to){const p=document.createElementNS(NS,'path');p.setAttribute('d',this.path(this.drag.a,this.drag.to,this.drag.from,null,0,boxes));p.classList.add('line','temp');svg.append(p)}},

  // ---------- editing ----------
  add(kind,x,y,silent){const K=KINDS[kind];if(!silent)History.checkpoint();
    const n={id:uid('n'),kind,x:Math.round(x/10)*10,y:Math.round(y/10)*10,data:K.init()};
    if(kind==='note'){n.w=200;n.h=120}if(kind==='frame'){n.w=480;n.h=320;n.y-=10}
    if(kind==='scene'){const names=new Set(Q.all('scene').map(Q.key));let i=Q.all('scene').length+1;while(names.has('scene'+i))i++;n.data.name='Scene '+i}
    this.sheet.nodes.push(n);this.sel=new Set([n.id]);this.selEdge=null;this.render();App.touch(true);return n},
  connect(from,fp,to){const s=this.sheet,a=s.nodes.find(n=>n.id===from),b=s.nodes.find(n=>n.id===to);if(!a||!b||!canConnect(s.board,a,b))return false;
    History.checkpoint();
    if(s.board==='world'){a.data.hotspots=a.data.hotspots||[];const n=a.data.hotspots.filter(x=>x.type==='door').length;
      a.data.hotspots.push(newHotspot('door',{name:'Door to '+Q.name(b),r:[n%2?40:860,180+(n>>1)*40%200,60,200],exit:{scene:b.id,x:480,cond:[],blocked:''}}));
      toastMsg('Door added — open the scene to place it');}
    else{if(KINDS[a.kind].single)s.edges=s.edges.filter(e=>!(e.from===from&&e.fp===fp));
      if(s.edges.some(e=>e.from===from&&e.fp===fp&&e.to===to))return false;
      s.edges.push({id:uid('e'),from,fp,to,data:EDGE_INIT[s.board]?EDGE_INIT[s.board]():{}})}
    this.render();App.touch(true);return true},
  deleteSel(){const s=this.sheet;if(this.selEdge){History.checkpoint();
      if(this.selEdge.startsWith('v:')){const hid=this.selEdge.slice(2);for(const n of s.nodes)if(n.data.hotspots)n.data.hotspots=n.data.hotspots.filter(x=>x.id!==hid)}
      else s.edges=s.edges.filter(e=>e.id!==this.selEdge);
      this.selEdge=null;this.render();App.touch(true);return}
    if(!this.sel.size)return;History.checkpoint();
    s.nodes=s.nodes.filter(n=>!this.sel.has(n.id));s.edges=s.edges.filter(e=>!this.sel.has(e.from)&&!this.sel.has(e.to));
    this.sel.clear();this.render();App.touch(true)},
  copy(){const s=this.sheet;if(!this.sel.size)return;const ns=s.nodes.filter(n=>this.sel.has(n.id));
    this.clip={board:s.board,nodes:clone(ns),edges:clone(s.edges.filter(e=>this.sel.has(e.from)&&this.sel.has(e.to)))};toastMsg(`Copied ${ns.length}`)},
  paste(){const c=this.clip;if(!c)return;if(c.board!==this.sheet.board)return toastMsg('Paste into a '+BOARD[c.board].label+' board');
    History.checkpoint();const map={};this.sel.clear();
    for(const n of clone(c.nodes)){map[n.id]=n.id=uid('n');n.x+=40;n.y+=40;if(n.data.key)n.data.key+='_copy';
      for(const hs of n.data.hotspots||[])hs.id=uid('h');for(const o of n.data.opts||[]){const old=o.id;o.id=uid('o');map[n.id+':'+old]=o.id}
      this.sheet.nodes.push(n);this.sel.add(n.id)}
    for(const e of clone(c.edges)){e.id=uid('e');const nf=map[e.from];e.fp=map[nf+':'+e.fp]||e.fp;e.from=nf;e.to=map[e.to];this.sheet.edges.push(e)}
    c.nodes.forEach(n=>{n.x+=40;n.y+=40});this.render();App.touch(true)},
  selectAll(){this.sel=new Set(this.sheet.nodes.map(n=>n.id));this.render();App.inspect()},
  select(id){this.sel=new Set(id?[id]:[]);this.selEdge=null;this.render();App.inspect()},

  // ---------- pointer ----------
  down(e){if(e.target.closest('.hud,.qmenu')||e.target.closest('[contenteditable]'))return;this.closeMenu();
    if(e.target.closest('input,textarea,select,button'))return;
    const port=e.target.closest('.port.out'),rs=e.target.closest('.rs'),ne=e.target.closest('.node,.frame'),edge=e.target.closest('.edge');
    if(port&&e.button===0){const id=port.closest('.node').dataset.id;this.drag={type:'link',from:id,fp:port.dataset.port,a:this.portPos(id,port.dataset.port)};e.preventDefault();return}
    if(rs&&e.button===0){const n=this.sheet.nodes.find(x=>x.id===ne.dataset.id);History.checkpoint();this.drag={type:'resize',n,sx:e.clientX,sy:e.clientY,w:n.w||ne.offsetWidth,h:n.h||ne.offsetHeight};e.preventDefault();return}
    if(ne&&e.button===0){const id=ne.dataset.id;
      if(e.shiftKey||e.ctrlKey){this.sel.has(id)?this.sel.delete(id):this.sel.add(id)}else if(!this.sel.has(id))this.sel=new Set([id]);
      this.selEdge=null;$$('.sel',this.layer).forEach(x=>x.classList.remove('sel'));for(const s of this.sel)this.elOf(s)?.classList.add('sel');
      this.renderEdges();
      const moving=new Set(this.sel);
      for(const s of this.sel){const f=this.sheet.nodes.find(n=>n.id===s);if(f&&f.kind==='frame'){const fe=this.elOf(f.id);
        for(const n of this.sheet.nodes)if(n.id!==f.id&&n.x>=f.x&&n.y>=f.y&&n.x<f.x+fe.offsetWidth&&n.y<f.y+fe.offsetHeight)moving.add(n.id)}}
      this.drag={type:'move',sx:e.clientX,sy:e.clientY,start:[...moving].map(id=>{const n=this.sheet.nodes.find(x=>x.id===id);return[n,n.x,n.y]}),moved:false};
      App.inspect();return}
    if(edge&&e.button===0){this.selEdge=edge.dataset.edge;this.sel.clear();this.render();App.inspect();return}
    if(e.button===0&&e.shiftKey){this.drag={type:'box',sx:e.clientX,sy:e.clientY};return}
    if(e.button===0||e.button===1){this.drag={type:'pan',sx:e.clientX,sy:e.clientY,vx:this.v.x,vy:this.v.y,moved:false};this.el.classList.add('panning');e.preventDefault()}
  },
  move(e){const d=this.drag;if(!d)return;
    if(d.type==='pan'){this.v.x=d.vx+e.clientX-d.sx;this.v.y=d.vy+e.clientY-d.sy;d.moved=d.moved||Math.abs(e.clientX-d.sx)+Math.abs(e.clientY-d.sy)>3;this.applyView()}
    else if(d.type==='move'){const dx=(e.clientX-d.sx)/this.v.z,dy=(e.clientY-d.sy)/this.v.z;if(!d.moved&&Math.abs(dx)+Math.abs(dy)<3)return;
      if(!d.moved){History.checkpoint();d.moved=true}
      for(const[n,x,y]of d.start){n.x=e.altKey?x+dx:Math.round((x+dx)/10)*10;n.y=e.altKey?y+dy:Math.round((y+dy)/10)*10;const el=this.elOf(n.id);if(el){el.style.left=n.x+'px';el.style.top=n.y+'px'}}
      this.renderEdges()}
    else if(d.type==='resize'){const n=d.n;n.w=Math.max(120,Math.round((d.w+(e.clientX-d.sx)/this.v.z)/10)*10);n.h=Math.max(60,Math.round((d.h+(e.clientY-d.sy)/this.v.z)/10)*10);
      const el=this.elOf(n.id);el.style.width=n.w+'px';el.style[n.kind==='note'?'minHeight':'height']=n.h+'px'}
    else if(d.type==='link'){d.to=this.toWorld(e.clientX,e.clientY);this.renderEdges();
      $$('.node.target',this.nodesEl).forEach(x=>x.classList.remove('target'));const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.node');if(t)t.classList.add('target')}
    else if(d.type==='box'){const r=this.el.getBoundingClientRect(),x=Math.min(d.sx,e.clientX),y=Math.min(d.sy,e.clientY);
      Object.assign(this.box.style,{display:'block',left:x-r.left+'px',top:y-r.top+'px',width:Math.abs(e.clientX-d.sx)+'px',height:Math.abs(e.clientY-d.sy)+'px'});d.ex=e.clientX;d.ey=e.clientY}
  },
  up(e){const d=this.drag;if(!d)return;this.drag=null;this.el.classList.remove('panning');
    if(d.type==='pan'&&!d.moved&&!e.target.closest('.qmenu')&&this.el.contains(e.target)){if(this.sel.size||this.selEdge){this.sel.clear();this.selEdge=null;this.render();App.inspect()}}
    if(d.type==='move'&&d.moved){App.touch(false)}
    if(d.type==='resize'){App.touch(false)}
    if(d.type==='link'){$$('.node.target',this.nodesEl).forEach(x=>x.classList.remove('target'));
      const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.node');
      if(t&&t.dataset.id!==d.from){if(!this.connect(d.from,d.fp,t.dataset.id))this.renderEdges()}
      else if(!t&&this.el.contains(e.target)){const[x,y]=this.toWorld(e.clientX,e.clientY);this.openMenu(e.clientX,e.clientY,x,y,d)}
      else this.renderEdges()}
    if(d.type==='box'){this.box.style.display='none';if(d.ex==null)return;
      const[x0,y0]=this.toWorld(Math.min(d.sx,d.ex),Math.min(d.sy,d.ey)),[x1,y1]=this.toWorld(Math.max(d.sx,d.ex),Math.max(d.sy,d.ey));
      for(const n of this.sheet.nodes){const el=this.elOf(n.id),w=el.offsetWidth,hh=el.offsetHeight;if(n.x<x1&&n.x+w>x0&&n.y<y1&&n.y+hh>y0)this.sel.add(n.id)}
      this.render();App.inspect()}
  },
  wheel(e){if(e.target.closest('.qmenu'))return;e.preventDefault();this.zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*.0015))},
  dbl(e){const ne=e.target.closest('.node,.frame');
    if(ne){const n=this.sheet.nodes.find(x=>x.id===ne.dataset.id);
      if(n.kind==='note'){const t=ne.querySelector('.ntext');t.contentEditable='true';t.textContent=n.data.text;t.focus();
        document.getSelection().selectAllChildren(t);document.getSelection().collapseToEnd();
        t.onblur=()=>{t.contentEditable='false';if(t.innerText!==n.data.text){History.checkpoint();n.data.text=t.innerText.trim();App.touch(false)}};return}
      if(n.kind==='frame'){const t=ne.querySelector('.ft');t.contentEditable='true';t.focus();
        t.onblur=()=>{t.contentEditable='false';History.checkpoint();n.data.title=t.innerText.trim();App.touch(false)};
        t.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();t.blur()}};return}
      const K=KINDS[n.kind];if(K.open)K.open(n);return}
    if(e.target.closest('.hud,.edge'))return;const[x,y]=this.toWorld(e.clientX,e.clientY);this.openMenu(e.clientX,e.clientY,x,y)},
  openMenu(cx,cy,x,y,link){this.closeMenu();const b=BOARD[this.sheet.board],r=this.el.getBoundingClientRect();
    let kinds=b.kinds;if(link){const from=this.sheet.nodes.find(n=>n.id===link.from);kinds=kinds.filter(k=>canConnect(b.id,from,{id:'_',kind:k}))}
    if(!kinds.length)return this.renderEdges();
    const m=h('div',{class:'qmenu',style:{left:cx-r.left+'px',top:cy-r.top+'px'}},h('div',{class:'muted'},link?'Connect to new…':'Add'),
      kinds.map(k=>h('button',{onclick:()=>{this.closeMenu();const n=this.add(k,x,y-14);if(link)this.connect(link.from,link.fp,n.id);App.inspect()}},KINDS[k].icon+' '+KINDS[k].label)));
    this.el.append(m);this.menu=m;if(link)this.renderEdges()},
  closeMenu(){if(this.menu){this.menu.remove();this.menu=null}},
};
function newHotspot(type,o){return Object.assign({id:uid('h'),name:HS_TYPE[type].label,type,r:[400,200,120,140],wx:'',wy:'',noWalk:false,show:[],look:[],take:[],use:[],talk:[],items:[],locked:false,
  exit:{scene:'',x:480,y:'',cond:[],blocked:'',key:'',keyText:''},pick:{item:'',text:'',keep:false},
  box:{on:type==='container',mode:'inside',items:[],key:'',cond:[],lockedText:"It's locked.",openText:'',emptyText:"There's nothing hidden here.",tellText:'',allowPut:true,consume:false,hideSpot:false},
  npc:{char:'',conv:'',x:'',y:'',h:'',face:'1'}},o||{})}
