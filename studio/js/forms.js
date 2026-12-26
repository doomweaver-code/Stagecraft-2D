// Inspector forms generated from the field specs in model.js.
'use strict';
function buildForm(fields,obj,opt){
  // opt: {tag, node, onChange(structural)}
  const box=h('div',{class:'form'});
  const change=(path,v,structural)=>{History.checkpoint(opt.tag+path);setPath(obj,path,v);opt.onChange(!!structural)};
  for(const f of fields)box.append(field(f));
  return box;

  function field(f){
    if(f.show&&!f.show(obj))return h('span');
    const v=f.k?getPath(obj,f.k):undefined,lab=f.label?h('label',{},f.label):null;
    const row=(...c)=>h('div',{class:'row t-'+f.t},lab,...c,f.hint?h('div',{class:'hint'},f.hint):null);
    switch(f.t){
      case'text':return row(h('input',{type:'text',value:v??'',placeholder:f.ph||'',oninput:e=>change(f.k,e.target.value)}));
      case'key':{const ph=slug(obj.name||obj.title)||'auto';
        return row(h('input',{type:'text',value:v??'',placeholder:ph,class:'mono',oninput:e=>{const s=e.target.value.replace(/[^a-zA-Z0-9_]/g,'_');if(s!==e.target.value)e.target.value=s;change(f.k,s)}}))}
      case'textarea':return row(h('textarea',{rows:f.rows||3,placeholder:f.ph||'',oninput:e=>change(f.k,e.target.value)},v??''));
      case'number':return row(h('input',{type:'number',step:f.step||1,value:v??'',oninput:e=>change(f.k,e.target.value===''?'':+e.target.value)}));
      case'bool':return h('div',{class:'row t-bool'},h('label',{class:'check'},h('input',{type:'checkbox',checked:!!v,onchange:e=>change(f.k,e.target.checked,true)}),' ',f.label));
      case'color':return row(h('div',{class:'colorrow'},h('input',{type:'color',value:/^#[0-9a-f]{6}$/i.test(v)?v:'#888888',oninput:e=>{change(f.k,e.target.value);e.target.nextSibling.value=e.target.value}}),
        h('input',{type:'text',class:'mono',value:v??'',oninput:e=>change(f.k,e.target.value)})));
      case'select':return row(h('select',{onchange:e=>change(f.k,e.target.value,true)},f.opts.map(([a,b])=>h('option',{value:a,selected:a===v},b))));
      case'ref':return row(refSelect(f.kind,v,x=>change(f.k,x,true),f.none));
      case'sheetref':return row(h('div',{class:'colorrow'},refSelect('conv',v,x=>change(f.k,x,true),'(none)'),v?h('button',{class:'mini',onclick:()=>App.openSheet(v)},'open'):null));
      case'tags':return row(h('input',{type:'text',value:(v||[]).join(', '),placeholder:f.ph||'',oninput:e=>change(f.k,e.target.value.split(',').map(s=>s.trim()).filter(Boolean))}));
      case'asset':return row(assetPicker(v,f.atype,x=>change(f.k,x,true)));
      case'group':{const d=h('details',{class:'group',open:(typeof f.open==='function'?f.open(obj):f.open)||null},h('summary',{},f.label));for(const g of f.fields)d.append(field(g));return d}
      case'button':return h('button',{class:'btn wide',onclick:()=>f.run(opt.node)},f.label);
      case'info':{const d=h('div',{class:'info',html:f.html(opt.node)});wireNav(d);return d}
      case'preview':return animPreview(opt.node);
      case'clue':{const C=P.meta.case||{},L=[...(C.motives||[]).map(o=>[o.id,'motive: '+(o.n||o.id)]),...(C.means||[]).map(o=>[o.id,'weapon: '+(o.n||o.id)])];
        return row(h('select',{onchange:e=>change(f.k,e.target.value,true)},h('option',{value:''},'(none)'),L.map(([a,b])=>h('option',{value:a,selected:a===v},b))))}
      case'list':return row(listEditor(f,v||[],obj));
      case'cond':return row(condEditor(v||[],x=>change(f.k,x,true),opt.tag+f.k));
      case'actions':return row(actsEditor(v||[],x=>change(f.k,x,true),opt.tag+f.k));
      case'resp':return row(respEditor(v||[],x=>change(f.k,x,true),opt.tag+f.k));
    }
    return h('div',{},'?'+f.t);
  }
  function listEditor(f,arr,parent){
    const wrap=h('div',{class:'list'});
    const commit=()=>{setPath(parent,f.k,arr);opt.onChange(true)};
    arr.forEach((it,i)=>{
      const sub=buildForm(f.fields,it,{tag:opt.tag+f.k+i+'.',node:opt.node,onChange:opt.onChange});
      wrap.append(h('div',{class:'litem'},sub,h('div',{class:'lbtns'},
        h('button',{class:'mini',title:'Move up',onclick:()=>{if(!i)return;History.checkpoint();[arr[i-1],arr[i]]=[arr[i],arr[i-1]];commit()}},'↑'),
        h('button',{class:'mini danger',title:'Remove',onclick:()=>{History.checkpoint();arr.splice(i,1);commit()}},'✕'))));
    });
    wrap.append(h('button',{class:'mini add',onclick:()=>{History.checkpoint();arr.push(f.item());commit()}},'+ add'));
    return wrap;
  }
}
function refOptions(kind){
  if(kind==='conv')return Q.convs().map(s=>[s.id,s.name]);
  return Q.all(kind).map(n=>[n.id,(kind==='character'&&n.data.isPlayer?'★ ':'')+Q.name(n)]).sort((a,b)=>a[1].localeCompare(b[1]));
}
function refSelect(kind,v,set,none='(none)'){
  const opts=refOptions(kind);
  const s=h('select',{onchange:e=>set(e.target.value)},h('option',{value:''},none),opts.map(([id,l])=>h('option',{value:id,selected:id===v},l)));
  if(v&&!opts.some(o=>o[0]===v))s.append(h('option',{value:v,selected:true},'⚠ missing'));
  return s;
}
function valueInput(type,v,set){
  if(type==='flag')return h('input',{type:'text',class:'mono',list:'dl-flags',value:v||'',placeholder:'flag name',oninput:e=>set(e.target.value.replace(/[^a-zA-Z0-9_]/g,'_'),false)});
  if(type==='item'||type==='quest'||type==='scene'||type==='conv')return refSelect(type,v,x=>set(x,true),'(choose)');
  if(type==='code')return h('input',{type:'text',class:'mono',value:v||'',placeholder:'S.f.x>2',oninput:e=>set(e.target.value,false)});
  if(type==='text')return h('input',{type:'text',value:v||'',placeholder:'name',oninput:e=>set(e.target.value,false)});
  if(type==='time')return h('input',{type:'text',class:'mono xin',value:v||'',placeholder:'19:30',title:'HH:MM (times before the clock start count as after midnight)',oninput:e=>set(e.target.value.replace(/[^0-9:]/g,''),false)});
  if(type==='num')return h('input',{type:'number',class:'xin',value:v??'',placeholder:'min',oninput:e=>set(e.target.value===''?'':+e.target.value,false)});
  if(type==='npcscene'||type==='char')return refSelect('character',v,x=>set(x,true),'(character)');
  if(type==='means'||type==='motive'){const L=((P.meta.case||{})[type==='means'?'means':'motives'])||[];
    return h('select',{onchange:e=>set(e.target.value,true)},h('option',{value:''},'(choose)'),L.map(o=>h('option',{value:o.id,selected:o.id===v},o.n||o.id)))}
  if(type==='gender')return h('select',{onchange:e=>set(e.target.value,true)},[['m','Male'],['f','Female']].map(([k,l])=>h('option',{value:k,selected:k===(v||'m')},l)));
  if(type==='death')return h('select',{onchange:e=>set(e.target.value,true)},DEATH_CAUSES.map(([k,l])=>h('option',{value:k,selected:k===(v||'blunt')},l)));
  return h('span');
}
function condEditor(list,commit,tag){
  const w=h('div',{class:'cond'});
  list.forEach((c,i)=>{const ty=COND_TYPES.find(x=>x.t===c.t)||COND_TYPES[0];
    w.append(h('div',{class:'crow'},h('span',{class:'and'},i?'and':'if'),
      h('select',{onchange:e=>{History.checkpoint();c.t=e.target.value;c.v='';commit(list)}},COND_TYPES.map(o=>h('option',{value:o.t,selected:o.t===c.t},o.label))),
      valueInput(ty.v,c.v,(x,st)=>{History.checkpoint(tag+i);c.v=x;st?commit(list):App.touch(false)}),
      ty.v==='npcscene'?refSelect('scene',c.s,x=>{History.checkpoint();c.s=x;commit(list)},'(scene)'):null,
      ty.w?refSelect('character',c.w,x=>{History.checkpoint();c.w=x;commit(list)},'(character B)'):null,
      ty.att?h('select',{onchange:e=>{History.checkpoint();c.a=e.target.value;commit(list)}},ATTITUDES.map(([k,l])=>h('option',{value:k,selected:k===(c.a||'neutral')},l))):null,
      ty.n?h('input',{type:'number',class:'xin',title:'rapport',value:c.n??0,oninput:e=>{History.checkpoint(tag+i+'n');c.n=+e.target.value;App.touch(false)}}):null,
      h('button',{class:'mini danger',onclick:()=>{History.checkpoint();list.splice(i,1);commit(list)}},'✕')))});
  w.append(h('button',{class:'mini add',onclick:()=>{History.checkpoint();list.push({t:'flag',v:''});commit(list)}},list.length?'+ and':'+ condition'));
  return w;
}
function actsEditor(list,commit,tag){
  const w=h('div',{class:'acts'});
  list.forEach((a,i)=>{const ty=ACT_TYPES.find(x=>x.t===a.t)||ACT_TYPES[0];
    w.append(h('div',{class:'crow'},
      h('select',{onchange:e=>{History.checkpoint();a.t=e.target.value;a.v='';commit(list)}},ACT_TYPES.map(o=>h('option',{value:o.t,selected:o.t===a.t},o.label))),
      valueInput(ty.v,a.v,(x,st)=>{History.checkpoint(tag+i);a.v=x;st?commit(list):App.touch(false)}),
      ty.w?refSelect('character',a.w,x=>{History.checkpoint();a.w=x;commit(list)},'(character B)'):null,
      ty.x?h('input',{type:'number',class:'xin',title:'player x',value:a.x??480,oninput:e=>{History.checkpoint(tag+i+'x');a.x=+e.target.value;App.touch(false)}}):null,
      ty.n?h('input',{type:'number',class:'xin',title:'+/- rapport',value:a.n??1,oninput:e=>{History.checkpoint(tag+i+'n');a.n=+e.target.value;App.touch(false)}}):null,
      ty.txt?h('input',{type:'text',title:'Game-over message (blank = default for the cause)',placeholder:'message (optional)',value:a.text||'',oninput:e=>{History.checkpoint(tag+i+'t');a.text=e.target.value;App.touch(false)}}):null,
      ty.x?h('input',{type:'number',class:'xin',title:'player y (2D walk scenes; blank = default)',placeholder:'y',value:a.y??'',oninput:e=>{History.checkpoint(tag+i+'y');a.y=e.target.value===''?'':+e.target.value;App.touch(false)}}):null,
      h('button',{class:'mini danger',onclick:()=>{History.checkpoint();list.splice(i,1);commit(list)}},'✕')))});
  w.append(h('button',{class:'mini add',onclick:()=>{History.checkpoint();list.push({t:'set',v:''});commit(list)}},'+ action'));
  return w;
}
// A response is a list of variants; the first variant whose condition holds is used.
function respEditor(list,commit,tag){
  const w=h('div',{class:'resp'});
  list.forEach((v,i)=>{v.cond=v.cond||[];v.acts=v.acts||[];
    w.append(h('div',{class:'variant'},
      h('div',{class:'vhead'},h('b',{},list.length>1?(i===list.length-1&&!v.cond.length?'otherwise':'variant '+(i+1)):''),
        refSelect('character',v.who,x=>{History.checkpoint();v.who=x;commit(list)},'(player says)'),
        h('button',{class:'mini danger',onclick:()=>{History.checkpoint();list.splice(i,1);commit(list)}},'✕')),
      condEditor(v.cond,()=>commit(list),tag+i+'c'),
      h('textarea',{rows:2,placeholder:'What is said (one bubble per line, "rat: …" switches speaker)',oninput:e=>{History.checkpoint(tag+i+'t');v.text=e.target.value;App.touch(false)}},v.text||''),
      actsEditor(v.acts,()=>commit(list),tag+i+'a')))});
  w.append(h('button',{class:'mini add',onclick:()=>{History.checkpoint();list.push({cond:[],who:'',text:'',acts:[]});commit(list)}},list.length?'+ variant':'+ response'));
  return w;
}
function assetPicker(v,atype,set){
  const a=Q.asset(v),w=h('div',{class:'asset'});
  w.append(a?(a.type==='video'?h('video',{src:a.data,muted:true,loop:true,autoplay:true,playsinline:true,title:a.name}):h('img',{src:a.data,title:`${a.name} (${a.w}×${a.h})`})):h('div',{class:'noimg'},'no image'));
  const sel=h('select',{onchange:e=>set(e.target.value)},h('option',{value:''},'(none)'),
    Object.values(P.assets).filter(x=>!atype||x.type===atype||atype==='sprite'&&x.type==='icon').map(x=>h('option',{value:x.id,selected:x.id===v},x.name)));
  w.append(h('div',{class:'acol'},sel,h('button',{class:'mini',onclick:async()=>{const id=await App.importAsset(atype);if(id)set(id)}},'upload…')));
  return w;
}
function animPreview(n){
  const c=h('canvas',{width:220,height:160,class:'preview'});let t=0;
  const tick=()=>{if(!c.isConnected)return;const g=c.getContext('2d'),d=n.data,a=Q.asset(d.sheet);
    g.fillStyle='#0b1020';g.fillRect(0,0,220,160);
    const im=imgOf(a);
    if(a){if(im){const cw=d.cw||im.naturalWidth,ch=d.ch||im.naturalHeight,cols=d.cols||1,N=d.n||1;
        const i=Math.floor(t*(d.fps||10)/60);let fr=d.mode==='once'?Math.min(i,N-1):d.mode==='pingpong'&&N>1?((k)=>k<N?k:2*N-2-k)(i%(2*N-2)):i%N;
        const k=Math.min(200/cw,140/ch);g.imageSmoothingEnabled=false;
        g.drawImage(im,(fr%cols)*cw,Math.floor(fr/cols)*ch,cw,ch,110-cw*k/2,150-ch*k,cw*k,ch*k);
        g.fillStyle='#9ab';g.font='10px monospace';g.fillText(`frame ${fr+1}/${N}`,6,12)}}
    else{g.fillStyle='#567';g.font='12px sans-serif';g.fillText('no sprite sheet',62,84)}
    t++;requestAnimationFrame(tick)};
  requestAnimationFrame(tick);return h('div',{class:'row'},h('label',{},'Preview'),c);
}
function wireNav(el){el.addEventListener('click',e=>{const a=e.target.closest('[data-nav]');if(a)App.nav(JSON.parse(a.dataset.nav))})}
