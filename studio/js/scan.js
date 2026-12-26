// Cross-reference index: who reads/writes each flag, where items are found and used, what enters each scene.
'use strict';
function scanProject(){
  const X={flags:{},items:{},quests:{},convs:{},scenes:{},chars:{}};
  const bucket=(m,k,f)=>{if(!k)return;const o=m[k]||(m[k]={});(o[f]||(o[f]=[])).push(cur)};
  let cur=null;
  const cond=c=>{for(const cl of c||[]){
    if(cl.t==='flag'||cl.t==='noflag')bucket(X.flags,cl.v,'reads');
    else if(cl.t==='has'||cl.t==='hasnt')bucket(X.items,cl.v,'checks');
    else if(cl.t&&cl.t[0]==='q')bucket(X.quests,cl.v,'checks');}};
  const acts=a=>{for(const ac of a||[]){
    if(ac.t==='set'||ac.t==='clear')bucket(X.flags,ac.v,'writes');
    else if(ac.t==='give')bucket(X.items,ac.v,'gives');else if(ac.t==='remove')bucket(X.items,ac.v,'removes');
    else if(ac.t==='qstart')bucket(X.quests,ac.v,'starts');else if(ac.t==='qdone')bucket(X.quests,ac.v,'dones');
    else if(ac.t==='goto'||ac.t==='drop'||ac.t==='smash'||ac.t==='lock'&&ac.v)bucket(X.scenes,ac.v,'entries');else if(ac.t==='conv')bucket(X.convs,ac.v,'refs');}};
  const resp=r=>{for(const v of r||[]){cond(v.cond);acts(v.acts)}};
  cur={label:'Game settings',nav:{board:'game'}};
  bucket(X.scenes,P.meta.startScene,'entries');bucket(X.convs,P.meta.opening,'refs');
  for(const sc of Q.all('scene')){
    const keys=hsKeys(sc);
    for(const hs of sc.data.hotspots||[]){
      cur={label:`${Q.name(sc)} › ${hs.name||'hotspot'}`,nav:{scene:sc.id,hs:hs.id}};
      const auto=`${Q.key(sc)}_${keys[hs.id]}`;
      if(P.neonRain&&hs.scriptRefs){
        for(const field of ['gives','uses'])for(const key of hs.scriptRefs[field])bucket(X.items,'item_'+key,field);
        for(const field of ['reads','writes'])for(const flag of hs.scriptRefs[field])bucket(X.flags,flag,field);
      }
      cond(hs.show);for(const v of['look','take','use','talk'])resp(hs[v]);
      for(const it of hs.items||[]){bucket(X.items,it.item,'uses');resp(it.resp)}
      if(hs.type==='door'){const e=hs.exit||{};bucket(X.scenes,e.scene,'entries');cond(e.cond);if(e.key){bucket(X.items,e.key,'uses');bucket(X.flags,'unl_'+auto,'auto')}}
      if(hs.type==='pickup'){const p=hs.pick||{};bucket(X.items,p.item,'gives');bucket(X.flags,'got_'+auto,'auto')}
      if(isContainerHs(hs)){const b=hs.box||{};for(const i of b.items||[])bucket(X.items,i.item||i,'gives');cond(b.cond);if(b.key)bucket(X.items,b.key,'uses');bucket(X.flags,'opn_'+auto,'auto')}
      if(hs.type==='npc'){const n=hs.npc||{};bucket(X.convs,n.conv,'refs');bucket(X.chars,n.char,'appears')}
    }
    (sc.data.walk||[]).forEach((a,i)=>{cur={label:`${Q.name(sc)} › `+(a.name||(AREA_TYPE[a.t]?.label||'area')+' '+(i+1)),nav:{scene:sc.id}};
      cond(a.cond);if(a.t==='hole'){bucket(X.scenes,a.to,'entries');resp(a.on)}})
  }
  for(const sh of Q.sheets('dialogue'))for(const n of sh.nodes){
    cur={label:`💬 ${sh.name}`,nav:{sheet:sh.id,node:n.id}};
    if(n.kind==='choice'){for(const o of n.data.opts||[])cond(o.cond)}
    else if(n.kind==='branch')cond(n.data.cond);else if(n.kind==='action')acts(n.data.acts);
    else if(n.kind==='jump')bucket(X.convs,n.data.conv,'refs');
    else if(n.kind==='line'&&n.data.who)bucket(X.chars,n.data.who,'speaks');
    else if(n.kind==='cutscene')for(const s of n.data.steps||[]){if(s.t==='say'&&s.who)bucket(X.chars,s.who,'speaks');if(s.t==='go')bucket(X.scenes,s.scene,'entries');if(s.t==='act')acts(s.acts)}
  }
  for(const sh of Q.sheets('items'))for(const r of sh.nodes.filter(n=>n.kind==='recipe')){
    cur={label:`⚗️ Combine${r.data.text?': '+r.data.text.slice(0,24):''}`,nav:{sheet:sh.id,node:r.id}};
    for(const e of sh.edges){if(e.to===r.id)bucket(X.items,e.from,'uses');if(e.from===r.id)bucket(X.items,e.to,'gives')}
  }
  for(const q of Q.all('quest')){cur={label:`📜 ${Q.name(q)} (reward)`,nav:{sheet:Q.sheetOf(q.id).id,node:q.id}};for(const r of q.data.rewards||[])bucket(X.items,r.item,'gives')}
  for(const c of Q.all('character')){const ag=c.data.agenda;if(!ag||!ag.on)continue;cur={label:`🕰️ ${Q.name(c)} (agenda)`,nav:{board:'timeline'}};
    bucket(X.convs,ag.conv,'refs');for(const s of ag.steps){cond(s.cond);acts(s.acts);if(s.t==='goto')bucket(X.scenes,s.scene,'visits')}}
  return X;
}
// Stable, unique per-scene hotspot keys used for auto-generated flags.
function hsKeys(sc){const r={},used={};for(const hs of sc.data.hotspots||[]){let k=slug(hs.name)||'hs',i=1,b=k;while(used[k])k=b+(++i);used[k]=1;r[hs.id]=k}return r}

// Detective profile data in the engine's GAME.det shape (engine/det.js). Off unless a player character has a gender.
function detData(pk,nk){pk=pk||(n=>n.id);nk=nk||(n=>n.id);const chars=Q.all('character'),pl=chars.filter(c=>c.data.isPlayer);
  if(!pl.some(c=>c.data.gender))return null;
  const npc={};for(const c of chars){const d=c.data;if(d.isPlayer)continue;const o={m:d.toM||'neutral',f:d.toF||'neutral',like:d.likes||[],dis:d.dislikes||[]};
    if(o.m!=='neutral'||o.f!=='neutral'||o.like.length||o.dis.length)npc[nk(c)]=o}
  return{list:pl.map(c=>({k:pk(c),n:c.data.name||'Detective',g:c.data.gender==='f'?'f':'m',tr:c.data.traits||[],pk:(c.data.perks||[]).filter(p=>p.name||p.fx).map(p=>({n:p.name||'',fx:p.fx||''}))})),npc}}
// Relations in the engine's GAME.rel shape (engine/rel.js): cast edges between characters plus their secrets. nk maps a node to its key.
function relData(nk){nk=nk||(n=>n.id);const chars=Q.all('character'),ok=new Set(chars.map(c=>c.id)),e=[],sec=[];
  for(const s of Q.sheets('cast'))for(const x of s.edges){if(!ok.has(x.from)||!ok.has(x.to))continue;const d=x.data||{};
    e.push({a:nk(Q.node(x.from)),b:nk(Q.node(x.to)),t:d.type||'knows',...(d.w!==''&&d.w!=null&&!isNaN(+d.w)?{w:+d.w}:{}),...(d.label?{l:d.label}:{})})}
  const C=P.meta.case||{},ids=new Set([...(C.motives||[]),...(C.means||[])].map(o=>o.id));
  for(const c of chars){if(c.data.isPlayer)continue;for(const s of c.data.secrets||[]){if(!(s.n||'').trim())continue;
    sec.push({k:nk(c),n:s.n.trim(),c:ids.has(s.c)?s.c:'',t:(s.t||'').trim(),f:(s.f||'').trim()})}}
  return{e,sec}}
const ATT_ICON={neutral:'·',friendly:'🙂',attracted:'😍',seductive:'💋',dismissive:'😒',appalled:'😠'};
const Info={
  attitude(n){const D=detData();if(!D)return'<div class="muted">Give the player character(s) a gender to turn on the detective profile.</div>';
    if(n.data.isPlayer)return'<div class="muted">This is a detective. Attitudes are set on the other characters.</div>';
    return D.list.map(d=>{const a=detAttitude(D,d.k,n.id),r=detRapport(D,d.k,n.id);
      return`<div>${ATT_ICON[a]||''} <b>${esc(d.n)}</b>: ${esc(a)}, rapport <b style="color:${r<0?'#f87171':r>0?'#4ade80':'inherit'}">${r>0?'+':''}${r}</b>${r<0?' — refuses to talk'+(detHas(d,'authority')?' (authority overrides)':''):''}</div>`}).join('')},
  locs(list,empty){if(!list||!list.length)return`<div class="muted">${empty}</div>`;
    return list.map(l=>`<a class="loc" data-nav='${esc(JSON.stringify(l.nav))}'>${esc(l.label)}</a>`).join('')},
  scene(n){const X=scanProject(),hs=n.data.hotspots||[],e=X.scenes[n.id]||{};
    const cnt={};hs.forEach(x=>cnt[x.type]=(cnt[x.type]||0)+1);
    return`<h4>Hotspots</h4><div>${hs.length?Object.entries(cnt).map(([t,c])=>`<span class="chip" style="--c:${HS_TYPE[t]?.color}">${c} ${HS_TYPE[t]?.label||t}</span>`).join(' '):'<span class="muted">None yet — open the scene editor.</span>'}</div>
      <h4>Entered from</h4>${this.locs(e.entries,'Nothing leads here yet.')}`},
  relations(n){if(n.data.isPlayer)return'';const R=relData(),CS=P.meta.case||{};if(!CS.on)return'<div class="muted">Turn on the murder case to use relations.</div>';
    const rows=Q.all('character').filter(o=>o.id!==n.id&&!o.data.isPlayer).map(o=>[o,relTrust(R,n.id,o.id)]).filter(([o,t])=>t||R.e.some(x=>x.a===n.id&&x.b===o.id||x.a===o.id&&x.b===n.id));
    return'<h4>Trust (this character → others)</h4>'+(rows.length?rows.map(([o,t])=>`<div>${esc(Q.name(o))}: <b style="color:${t<0?'#f87171':t>0?'#4ade80':'inherit'}">${t>0?'+':''}${t}</b>${t>=2?' — vouches for':t<=-2?' — accuses':''}${t<0&&CS.suspects.includes(n.id)?' <span class="muted">(motive if they die)</span>':''}</div>`).join(''):'<div class="muted">No relations yet — connect characters on the Cast board.</div>')},
  character(n){const X=scanProject(),c=X.chars[n.id]||{},convs=Q.convs().filter(s=>s.owner===n.id);
    return`<h4>Conversations</h4>${convs.length?convs.map(s=>`<a class="loc" data-nav='${esc(JSON.stringify({sheet:s.id}))}'>💬 ${esc(s.name)}</a>`).join(''):'<div class="muted">None.</div>'}
      <h4>Appears in</h4>${this.locs(c.appears,'Not placed in any scene (add an NPC hotspot).')}`},
  item(n){const X=scanProject(),i=X.items[n.id]||{};
    return`<h4>Found / obtained</h4>${this.locs(i.gives,'⚠ Nothing gives this item.')}<h4>Used</h4>${this.locs([...(i.uses||[]),...(i.checks||[]),...(i.removes||[])],'Not used anywhere yet.')}`},
  quest(n){const X=scanProject(),q=X.quests[n.id]||{};
    return`<h4>Started by</h4>${this.locs(q.starts,'⚠ Nothing starts this quest.')}<h4>Completed by</h4>${this.locs(q.dones,'⚠ Nothing completes this quest.')}`},
  conv(n){const sh=Q.sheetOf(n.id),X=scanProject(),c=X.convs[sh.id]||{};
    return`<h4>Started from</h4>${this.locs(c.refs,'Not started from anywhere yet (NPC talk, action or opening).')}`},
  async guessFrames(n){const a=Q.asset(n.data.sheet);if(!a)return toastMsg('Choose a sprite sheet first');
    const d=n.data;History.checkpoint();
    if(!d.cw||!d.ch){const sq=a.w>a.h&&a.w%a.h===0;d.cw=sq?a.h:a.w;d.ch=a.h;d.cols=Math.max(1,Math.round(a.w/d.cw));d.n=d.cols}
    else{d.cols=Math.max(1,Math.floor(a.w/d.cw));d.n=d.cols*Math.max(1,Math.floor(a.h/d.ch))}
    App.touch(true);toastMsg(`${d.cols} columns, ${d.n} frames`)},
};
