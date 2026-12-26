// Art deco UI skin. Opt-in: GAME.deco = {corner_tl_01:url,…,div_01:url,…,frame_01:url,…} (white-on-alpha ornament PNGs).
// Every hook in ui.js/menu.js is `if(decoOn())return …`, so games without GAME.deco keep the neon look untouched.
const DK={gold:'#c9a24a',gold2:'#f2d98a',dim:'#6e5a2c',cream:'#efe3c2',mute:'#a8987a',burg:'#5a1522',ink:'#0d0a10'};
const DECO_IMG={},DECO_TINT={};
let DECO_READY=false;

function decoOn(){
  if(!GAME.deco)return false;
  if(!DECO_READY){DECO_READY=true;
    const FM={ui:['PCUi','sans-serif',600],dlg:['PCDialogue','Georgia,serif',600],menu:['PCMenu','Georgia,serif',600],title:['PCTitle','Georgia,serif',400]},fs={};
    for(const k in GAME.deco){
      if(k.startsWith('font_')){const m=FM[k.slice(5)];if(!m)continue;fs[k.slice(5)]={f:m[0]+','+m[1],w:m[2]};
        const ff=new FontFace(m[0],`url(${GAME.deco[k]})`,{weight:'100 900'});document.fonts.add(ff);ff.load().catch(()=>{})}
      else{const im=new Image(),u=GAME.deco[k];im.src=u&&!u.startsWith('data:')?u+(u.includes('?')?'&':'?')+'v=nb2':u;DECO_IMG[k]=im}}
    for(const r in FM)if(!fs[r])fs[r]={f:FM[r][1],w:'bold'};
    FONTS=fs}
  return true}

function decoTint(n,col,fx,fy){
  const im=DECO_IMG[n];if(!im||!im.complete||!im.naturalWidth)return null;
  const key=n+col+(fx?'h':'')+(fy?'v':''),h=DECO_TINT[key];if(h)return h;
  const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
  const g=c.getContext('2d');
  if(fx||fy){g.translate(fx?c.width:0,fy?c.height:0);g.scale(fx?-1:1,fy?-1:1)}
  g.drawImage(im,0,0);g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,c.width,c.height);
  return DECO_TINT[key]=c}

// Four corner ornaments scaled by k, using corner_tr_03 mirrored across all 4 corners across the whole UI.
function decoCorners(x,y,w,h,n,k,col){
  const src='corner_tr_03',tl=decoTint(src,col,1,0),tr=decoTint(src,col,0,0),bl=decoTint(src,col,1,1),br=decoTint(src,col,0,1);
  if(!tl||!tr)return;
  const cw=92*k,ch=109*k;
  ctx.drawImage(tl,x,y,cw,ch);ctx.drawImage(tr,x+w-cw,y,cw,ch);
  ctx.drawImage(bl,x,y+h-ch,cw,ch);ctx.drawImage(br,x+w-cw,y+h-ch,cw,ch)}

// Horizontal divider (n = 1..24) stretched to width w, centred on (cx,cy).
function decoDiv(n,cx,cy,w,col){
  const t=decoTint('div_'+String(n).padStart(2,'0'),col);if(!t){line(cx-w/2,cy,cx+w/2,cy,col,1);return}
  const h=t.height*w/t.width;ctx.drawImage(t,cx-w/2,cy-h/2,w,h)}

function decoPath(x,y,w,h,q){ctx.beginPath();ctx.moveTo(x+q,y);ctx.lineTo(x+w-q,y);ctx.lineTo(x+w,y+q);ctx.lineTo(x+w,y+h-q);ctx.lineTo(x+w-q,y+h);ctx.lineTo(x+q,y+h);ctx.lineTo(x,y+h-q);ctx.lineTo(x,y+q);ctx.closePath()}

// Chamfered double-line plate. st: 0 normal, 1 hover, 2 selected, 3 disabled.
function decoPlate(x,y,w,h,st=0,q=Math.min(7,h/4)){
  const g=ctx.createLinearGradient(0,y,0,y+h),f=[['#1d1722','#0e0a12'],['#2d2236','#150f1a'],['#4a1626','#220a14'],['#120e14','#0a080c']][st];
  g.addColorStop(0,f[0]);g.addColorStop(1,f[1]);
  ctx.save();if(st===2||st===1){ctx.shadowColor=DK.gold;ctx.shadowBlur=st===2?10:6}
  decoPath(x+.5,y+.5,w-1,h-1,q);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=st===3?'#4a4030':st?DK.gold2:DK.gold;ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
  if(st!==3){decoPath(x+3.5,y+3.5,w-7,h-7,Math.max(1,q-3));ctx.strokeStyle='rgba(201,162,74,.38)';ctx.lineWidth=1;ctx.stroke()}}

function decoText(st){return st===3?'#5a5040':st===2?DK.gold2:st===1?'#fff2c8':DK.cream}

const decoPanelCv=document.createElement('canvas'),decoPanelCtx=decoPanelCv.getContext('2d');
let decoPanelKey='';

function decoPanel(){
  if(S.dialog){
    gradR(0,SH,W,H-SH,'#18121c','#08060a');
    for(let x=0;x<W;x+=10)R(x,SH+6,1,H-SH-6,'rgba(201,162,74,.035)');
    R(0,SH,W,3,DK.gold);R(0,SH+5,W,1,DK.dim);R(0,SH+3,W,2,'#000');
    const opts=dialogOpts(),rects=dialogRects(opts);
    decoPlate(8,503,W-16,93,0,9);
    decoCorners(10,505,W-20,89,3,.22,'rgba(201,162,74,.55)');
    rects.forEach(r=>{
      const hov=inside(r,mx,my),maxCh=r.cols>1?58:96;
      let lbl=tr(r.o.t);if(lbl.length>maxCh)lbl=lbl.slice(0,maxCh-1)+'…';
      const fs=r.cols>1?(lbl.length>44?12.2:13.5):15.5;
      if(hov){rrFill(r.x,r.y,r.w,r.h,3,'rgba(120,30,50,.55)','rgba(90,20,40,.25)');R(r.x,r.y,r.w,1,DK.gold)}
      txt((r.i<9?(r.i+1)+'.':'◆'),r.x+14,r.y+r.h/2+1,12,hov?DK.gold2:DK.gold);
      txt(lbl,r.x+30,r.y+r.h/2+1,fs,hov?'#fff2c8':DK.cream,'left','dlg');
    });return}

  const h=hit(mx,my),name=h?trn(h.n):'';
  const vHov=VB.findIndex(b=>inside(b,mx,my)),sHov=SLOTS.findIndex(s=>inside(s,mx,my));
  const cRdy=DECO_IMG.corner_tr_03?.complete?1:0;
  const pk=`${K}|${LANG}|${S.scene}|${S.verb}|${S.run?1:0}|${UI.menu||''}|${S.item||''}|${S.inv.join(',')}|${name}|${vHov}|${sHov}|${cRdy}`;
  if(pk!==decoPanelKey){
    decoPanelKey=pk;
    const pw=Math.round(W*K),ph=Math.round((H-SH)*K);
    if(decoPanelCv.width!==pw||decoPanelCv.height!==ph){decoPanelCv.width=pw;decoPanelCv.height=ph}
    const main=ctx;ctx=decoPanelCtx;
    ctx.setTransform(K,0,0,K,0,-SH*K);
    ctx.clearRect(0,SH,W,H-SH);

    gradR(0,SH,W,H-SH,'#18121c','#08060a');
    for(let x=0;x<W;x+=10)R(x,SH+6,1,H-SH-6,'rgba(201,162,74,.035)');
    R(0,SH,W,3,DK.gold);R(0,SH+5,W,1,DK.dim);R(0,SH+3,W,2,'#000');

    // status strip + room readout on right
    const status=LANG==='sv'?(S.item?`Använd ${trn(ITEMS[S.item].n)} med ${name}`:`${{Walk:S.run?'Spring till':'Gå till',Look:'Titta på',Take:'Hämta',Use:'Använd',Talk:'Prata med',Knock:'Knacka på'}[S.verb]||vname(S.verb)} ${name}`)
      :S.item?`Use ${ITEMS[S.item].n} with ${name}`:`${S.verb==='Walk'?(S.run?'Run to':'Walk to'):S.verb==='Knock'?'Knock on':vname(S.verb)} ${name}`;
    line(20,494,W-20,494,'rgba(201,162,74,.35)',1);
    const tw=(ctx.font=fnt(14),ctx.measureText(status).width);R(W/2-tw/2-14,486,tw+28,16,'#14101a');
    txt(status,W/2,494,14,name?DK.gold2:DK.mute);
    const loc=`${tr(GAME.city)} · ${LANG==='sv'?SCNAME[S.scene]:S.scene.toUpperCase()}`;
    const lw=(ctx.font=fnt(9.5,'menu'),ctx.measureText(loc).width);R(W-lw-32,486,lw+18,16,'#14101a');
    txt(loc,W-22,494,9.5,DK.dim,'right','menu');

    // bays (4x2 verbs left [6..414], 7 inventory slots right [420..954])
    for(const [bx,bw] of [[6,408],[420,534]]){decoPlate(bx,503,bw,93,0,9);decoCorners(bx+2,505,bw-4,89,bx<100?3:5,.26,'rgba(201,162,74,.55)')}

    for(let bi=0;bi<VB.length;bi++){
      const b=VB[bi];
      const sel=(b.v==='Walk'?S.verb==='Walk'&&!S.run&&!S.item:b.v==='Run'?!!S.run&&!S.item:b.v==='Notebook'?UI.menu==='notebook':S.verb===b.v&&!S.item);
      const hov=bi===vHov,st=sel?2:hov?1:0,c=decoText(st),lbl=tr(vname(b.v)).toUpperCase(),fs=lbl.length>6?10:12.5;
      decoPlate(b.x,b.y,b.w,b.h,st);
      verbIcon(b.v,b.x+17,b.y+b.h/2,c);
      txt(lbl,b.x+56,b.y+b.h/2+1,fs,c,'center','menu');
      {const k=vkey(b.v);if(k)txt(k,b.x+b.w-8,b.y+9,9.5,st?DK.gold2:DK.dim)}
    }

    SLOTS.forEach((s,i)=>{
      const id=S.inv[i],sel=id&&S.item===id,hov=i===sHov,st=sel?2:hov&&id?1:0;
      decoPlate(s.x,s.y,s.w,s.h,st,9);
      if(id){
        if(sel)glow(s.x+s.w/2,s.y+36,34,'rgba(255,215,120,.4)',.45);
        drawItem(id,s.x+s.w/2,s.y+35);
        R(s.x+8,s.y+65,s.w-16,1,DK.dim);
        txt(trn(ITEMS[id].n).split(' ').slice(-1)[0].toUpperCase(),s.x+s.w/2,s.y+74,10,decoText(st));
      }else{ctx.save();ctx.strokeStyle='rgba(201,162,74,.22)';ctx.lineWidth=1;ctx.beginPath();const cx=s.x+s.w/2,cy=s.y+40;
        ctx.moveTo(cx,cy-8);ctx.lineTo(cx+8,cy);ctx.lineTo(cx,cy+8);ctx.lineTo(cx-8,cy);ctx.closePath();ctx.stroke();ctx.restore()}
      txt(String(i+1),s.x+11,s.y+12,8,DK.dim);
    });
    ctx=main;
  }
  ctx.drawImage(decoPanelCv,0,SH,W,H-SH);
}

function decoPills(){for(const b of LP){const sel=LANG===b.l,hv=inside(b,mx,my);
  decoPlate(b.x,b.y,b.w,b.h,sel?2:hv?1:0);txt(b.t,b.x+b.w/2,b.y+b.h/2+1,13,decoText(sel?2:hv?1:0),'center','menu')}}

function decoBtn(b){const hv=!b.dis&&inside(b,mx,my),st=b.dis?3:b.on?2:hv?1:0,c=decoText(st);
  decoPlate(b.x,b.y,b.w,b.h,st);
  if(b.quit&&hv){decoPath(b.x+.5,b.y+.5,b.w-1,b.h-1,Math.min(7,b.h/4));ctx.strokeStyle='#e05a5a';ctx.lineWidth=1.6;ctx.stroke()}
  if(b.sub){txt(b.t,b.x+b.w/2,b.y+15,13,c,'center','menu');txt(b.sub,b.x+b.w/2,b.y+31,9,b.dis?'#4a4030':DK.mute)}else txt(b.t,b.x+b.w/2,b.y+b.h/2+1,13,c,'center','menu')}

function decoMenuButton(b,hv){
  decoPlate(b.x,b.y,b.w,b.h,hv?2:0);
  decoCorners(b.x+2,b.y+2,b.w-4,b.h-4,3,.13,'rgba(201,162,74,.65)');
  for(let i=-1;i<=1;i++)R(b.x+b.w/2-9,b.y+b.h/2+i*6-1,18,2,hv?DK.gold2:DK.gold)}

function decoClockHud(){
  const M=S.sim;if(!M||!GAME.clock||S.mode!=='play')return;
  const t=fmtClock(M.clock),a=GAME.clock.acts&&GAME.clock.acts[M.act],an=a?tr(a.n).split(/\s+[—–-]\s+/).pop().slice(0,28):'';
  ctx.font=fnt(11,'menu');
  const tw=ctx.measureText(an).width;
  const pw=a?Math.min(340,Math.max(150,126+tw)):112,ph=30;
  decoPlate(10,10,pw,ph,M.over?2:0);
  decoCorners(12,12,pw-4,ph-4,3,.13,'rgba(201,162,74,.65)');

  // Art Deco pocket-watch dial icon
  const cx=28,cy=25,h=(M.clock%720)/720*Math.PI*2,m=(M.clock%60)/60*Math.PI*2;
  ctx.save();
  ctx.fillStyle='#0d0a10';ctx.beginPath();ctx.arc(cx,cy,8.5,0,7);ctx.fill();
  ctx.strokeStyle=DK.gold;ctx.lineWidth=1.35;ctx.beginPath();ctx.arc(cx,cy,8.5,0,7);ctx.stroke();
  // 12, 3, 6, 9 o'clock ticks
  for(let i=0;i<4;i++){
    const ang=i*Math.PI/2;
    ctx.beginPath();
    ctx.moveTo(cx+Math.cos(ang)*6.2,cy+Math.sin(ang)*6.2);
    ctx.lineTo(cx+Math.cos(ang)*8.2,cy+Math.sin(ang)*8.2);
    ctx.stroke();
  }
  ctx.strokeStyle=DK.gold2;ctx.lineWidth=1.4;ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.sin(h)*4.5,cy-Math.cos(h)*4.5);
  ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.sin(m)*6.5,cy-Math.cos(m)*6.5);
  ctx.stroke();
  circ(cx,cy,1.2,DK.gold2);
  ctx.restore();

  txt(t,43,26,13,DK.gold2,'left','menu');
  if(a){
    R(112,16,1,18,'rgba(201,162,74,.45)');
    txt(an,120,26,11,DK.cream,'left','menu');
  }

  const b=M.banner;
  if(b){
    const age=performance.now()-b.t;
    if(age>4200)M.banner=null;
    else{
      const k=Math.min(1,age/500,(4200-age)/600);
      ctx.save();ctx.globalAlpha=k;
      R(0,SH*.35,W,SH*.24,'rgba(8,6,10,.76)');
      R(0,SH*.35,W,2,DK.gold);R(0,SH*.35+4,W,1,DK.dim);
      R(0,SH*.59-2,W,2,DK.gold);R(0,SH*.59-5,W,1,DK.dim);
      if(!/^(act|akt)\b/i.test(tr(b.n)))txt(tr('ACT')+' '+(['I','II','III','IV','V','VI','VIII','IX','X'][b.i]||b.i+1),W/2,SH*.41,14,DK.gold,'center','menu');
      ctx.shadowColor='#000';ctx.shadowBlur=10;
      txt(tr(b.n),W/2,SH*.485,26,DK.gold2,'center','title');
      decoDiv(1,W/2,SH*.545,260,DK.gold);
      ctx.restore();
    }
  }
}

function decoToast(o){
  const age=performance.now()-o.at;if(age>2200){UI.toast=null;return}
  const a=Math.min(1,(2200-age)/400);
  ctx.save();ctx.globalAlpha=a;ctx.font=fnt(14,'menu');
  const w=Math.max(140,ctx.measureText(o.t).width+44),x=W/2-w/2,y=52,h=30;
  decoPlate(x,y,w,h,1);
  decoCorners(x+2,y+2,w-4,h-4,3,.13,'rgba(201,162,74,.65)');
  txt(o.t,W/2,y+16,14,DK.gold2,'center','menu');
  ctx.restore();
}

// Big framed overlay panel (menu, notebook, logs…): corner ornaments + divider under the title.
function decoFrame(P,title){
  ctx.fillStyle='rgba(4,2,6,.78)';ctx.fillRect(0,0,W,H);
  const g=ctx.createLinearGradient(0,P.y,0,P.y+P.h);g.addColorStop(0,'#1c1520');g.addColorStop(1,'#09070b');
  decoPath(P.x+.5,P.y+.5,P.w-1,P.h-1,12);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=DK.gold;ctx.lineWidth=2;ctx.stroke();
  decoPath(P.x+6.5,P.y+6.5,P.w-13,P.h-13,8);ctx.strokeStyle='rgba(201,162,74,.4)';ctx.lineWidth=1;ctx.stroke();
  decoCorners(P.x+4,P.y+4,P.w-8,P.h-8,P.w>420?2:7,P.w>420?.5:.4,DK.gold);
  ctx.save();ctx.shadowColor=DK.gold;ctx.shadowBlur=8;txt(title,P.x+P.w/2,P.y+32,23,DK.gold2,'center','title');ctx.restore();
  decoDiv(P.w>420?1:5,P.x+P.w/2,P.y+54,Math.min(260,P.w-120),DK.gold)}

function decoInput(I){
  ctx.fillStyle='rgba(4,2,6,.78)';ctx.fillRect(0,0,W,H);
  decoFrame({x:260,y:150,w:440,h:190},'');
  txt(tr(I.prompt),480,196,16,DK.gold2,'center','menu');
  decoPlate(330,215,300,48,0,6);
  txt(I.val+((T/20|0)%2?'_':' '),480,240,24,DK.cream,'center','dlg');
  txt(tr('Type, then ENTER  ·  ESC to cancel'),480,300,12,DK.mute)}

// Atmospheric 45-degree storm rain over the Main Menu manor splash image:
// - Distant rain curtain, midground streaks (catching warm amber glow near manor windows/lanterns), and fast foreground streaks
// - 45°-foreshortened elliptical puddle & lake ripples + tiny impact crown splashes on wet courtyard flagstones, driveway, cobbles, and lake
function decoTitleRain(){
  ctx.save();
  ctx.lineCap='round';
  const wind=-.21; // slight wind slant from upper-right toward lower-left matching the estate storm

  // 1) 45°-foreshortened elliptical puddle & water ripples on wet ground & lake zones
  // Zones: [x, y, w, h, warmTint]
  const zones=[
    [250,340,320,130,1], // main manor courtyard flagstones (reflecting warm window/porch light)
    [130,420,230,165,1], // driveway & front gates (near gate lanterns)
    [680,410,235,175,0], // stable cobblestone yard (bottom-right)
    [655,215,245,105,0]  // North Lake surface by jetty & boathouse
  ];
  for(let zi=0;zi<zones.length;zi++){
    const [zx,zy,zw,zh,warm]=zones[zi];
    const count=warm?14:11;
    for(let i=0;i<count;i++){
      const seed=(zi*97+i*31+17);
      const cyc=26+(seed%18);
      const t=((T+seed*13)%cyc)/cyc; // 0..1 ripple expansion lifecycle
      const slot=((T+seed*13)/cyc)|0;
      const rr=rng(slot*1301+seed*71);
      const rx=zx+rr()*zw,ry=zy+rr()*zh;
      const maxR=2.8+(seed%4)*1.1;
      const rad=t*maxR;
      const al=(1-t)*(warm?.22:.17);
      ctx.strokeStyle=warm?`rgba(232,204,152,${al.toFixed(3)})`:`rgba(182,204,226,${al.toFixed(3)})`;
      ctx.lineWidth=.75;
      ctx.beginPath();
      ctx.ellipse(rx,ry,rad*2.3,rad*.95,0,0,6.28);
      ctx.stroke();
      // Tiny droplet impact crown splash at the start of the ripple
      if(t<.22){
        const sa=(1-t/.22)*(warm?.28:.22);
        ctx.fillStyle=warm?`rgba(240,220,180,${sa.toFixed(3)})`:`rgba(205,222,240,${sa.toFixed(3)})`;
        ctx.fillRect(rx-1,ry-2.2,1,2);
        ctx.fillRect(rx+.8,ry-1.8,1,1.6);
      }
    }
  }

  // 2) Distant fine rain sheet (90 streaks)
  ctx.strokeStyle='rgba(182,198,220,.11)';
  ctx.lineWidth=.75;
  ctx.beginPath();
  for(let i=0;i<90;i++){
    const s=i*137+19;
    const spd=11+(s%7);
    const len=16+(s%11);
    const y=((T*spd+s*43)%(H+len*2))-len;
    const x=((s*79+((T*spd+s*43)/(H+len*2)|0)*163)%1060)-30+y*wind;
    ctx.moveTo(x,y);
    ctx.lineTo(x+len*wind,y+len);
  }
  ctx.stroke();

  // 3) Midground rain streaks (55 cool streaks + 18 warm-lit streaks near manor lanterns/windows)
  ctx.strokeStyle='rgba(204,218,236,.17)';
  ctx.lineWidth=1;
  ctx.beginPath();
  for(let i=0;i<55;i++){
    const s=i*193+73;
    const spd=16+(s%8);
    const len=26+(s%16);
    const y=((T*spd+s*61)%(H+len*2))-len;
    const x=((s*109+((T*spd+s*61)/(H+len*2)|0)*211)%1080)-40+y*wind;
    ctx.moveTo(x,y);
    ctx.lineTo(x+len*wind,y+len);
  }
  ctx.stroke();

  // Warm-lit rain streaks catching amber glow from the manor windows, porch, and gate lanterns
  ctx.strokeStyle='rgba(238,208,148,.16)';
  ctx.lineWidth=.95;
  ctx.beginPath();
  for(let i=0;i<18;i++){
    const s=i*251+307;
    const spd=15+(s%6);
    const len=22+(s%14);
    const y=210+((T*spd+s*37)%340);
    const x=180+((s*83+((T*spd+s*37)/340|0)*149)%590)+(y-210)*wind;
    ctx.moveTo(x,y);
    ctx.lineTo(x+len*wind,y+len);
  }
  ctx.stroke();

  // 4) Fast foreground rain streaks sweeping past camera (18 long soft streaks)
  ctx.strokeStyle='rgba(216,228,244,.12)';
  ctx.lineWidth=1.35;
  ctx.beginPath();
  for(let i=0;i<18;i++){
    const s=i*311+503;
    const spd=24+(s%9);
    const len=46+(s%22);
    const y=((T*spd+s*89)%(H+len*2))-len;
    const x=((s*151+((T*spd+s*89)/(H+len*2)|0)*277)%1100)-50+y*wind;
    ctx.moveTo(x,y);
    ctx.lineTo(x+len*wind,y+len);
  }
  ctx.stroke();
  ctx.restore();
}

function decoTitle(){
  const sp=DECO_IMG.title_splash;
  if(sp&&sp.complete&&sp.naturalWidth){
    const k=Math.max(W/sp.naturalWidth,H/sp.naturalHeight),dw=sp.naturalWidth*k,dh=sp.naturalHeight*k;
    ctx.drawImage(sp,(W-dw)/2,(H-dh)/2,dw,dh);
    decoTitleRain();
    const vg=ctx.createRadialGradient(W/2,H*.46,H*.18,W/2,H*.5,W*.68);
    vg.addColorStop(0,'rgba(8,6,10,.22)');
    vg.addColorStop(.65,'rgba(8,6,10,.44)');
    vg.addColorStop(1,'rgba(4,3,6,.72)');
    ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
  }else{
    ctx.fillStyle='rgba(6,4,8,.7)';ctx.fillRect(0,0,W,H);
  }
  const P={x:150,y:90,w:660,h:420};
  decoCorners(P.x,P.y,P.w,P.h,2,.8,DK.gold);
  decoPath(P.x+30.5,P.y+30.5,P.w-61,P.h-61,0);ctx.strokeStyle='rgba(201,162,74,.5)';ctx.lineWidth=1;ctx.stroke();
  const t=(LANG==='sv'&&GAME.title.sv)||GAME.title.en;
  ctx.save();ctx.shadowColor='#000';ctx.shadowBlur=18;txt(t,W/2,190,Math.min(40,1300/Math.max(8,t.length)),DK.gold2,'center','title');ctx.restore();
  ctx.save();ctx.shadowColor=DK.gold;ctx.shadowBlur=14;txt(t,W/2,190,Math.min(40,1300/Math.max(8,t.length)),DK.gold2,'center','title');ctx.restore();
  decoDiv(1,W/2,232,360,DK.gold);
  ctx.save();ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=8;
  if(GAME.city)txt(GAME.city,W/2,262,14,DK.mute);
  txt(tr('Pick a verb, then click on things. Right-click = Look.'),W/2,332,14,DK.cream);
  txt(tr('M = mute  ·  F2 = language  ·  Esc = menu'),W/2,358,13,DK.mute);
  ctx.restore();
  decoDiv(9,W/2,398,240,DK.dim);
  const pa=.55+.45*Math.sin(T*.08);ctx.save();ctx.globalAlpha=.6+.4*pa;ctx.shadowColor='#000';ctx.shadowBlur=10;txt(tr(audioOn?'— CLICK TO START —':'— CLICK TO BEGIN —'),W/2,440,20,DK.gold2,'center','menu');ctx.restore();
  decoFX(H)}

// Procedural 1920s Old Film Overlay modeled on the reference video (https://youtu.be/6Bic7C9AYwY) with very subtle contrast:
// - 99.7% clean frame (no static snow screen; warm sepia-noir lens vignette is baked once into BG[key])
// - Advances at 1920s projector cadence (step = (T/3)|0, ~20fps)
// - Subtle low-contrast pinprick specks + irregular dust flakes per frame (single-frame persistence)
// - Subtle thin bezier curled hair / lint fibers
// - Intermittent, beaded vertical celluloid travel scratch (~30% duty cycle, drifting ±2-5px/frame)
// - Whisper-subtle carbon-arc projector bulb breathing
function decoInitFX(){decoPanelKey=''}

function decoFX(h=SH){
  const step=(T/3)|0,r=rng(step*4099+1920);

  // 1) Whisper-subtle carbon-arc projector bulb breathing
  const breath=Math.sin(step*.23)*Math.sin(step*.61);
  if(breath>.28){
    ctx.fillStyle=`rgba(236,222,194,${((breath-.28)*.016).toFixed(3)})`;
    ctx.fillRect(0,0,W,h);
  }else if(breath<-.35){
    ctx.fillStyle=`rgba(8,6,5,${((-breath-.35)*.02).toFixed(3)})`;
    ctx.fillRect(0,0,W,h);
  }

  // 2) Subtle pinprick celluloid dust specks (low contrast warm ivory & dark emulsion pits)
  const nTiny=14+(r()*8|0);
  ctx.fillStyle='rgba(236,224,200,.10)';
  for(let i=0;i<nTiny;i++){
    const sz=.9+r()*.8;
    ctx.fillRect(r()*W,r()*h,sz,sz);
  }
  const nDark=8+(r()*6|0);
  ctx.fillStyle='rgba(12,9,6,.12)';
  for(let i=0;i<nDark;i++){
    const sz=1+r()*.9;
    ctx.fillRect(r()*W,r()*h,sz,sz);
  }

  // 3) Subtle irregular organic dust flakes / emulsion chips (5-9 asymmetric 3-4 vertex chips)
  const nFlakes=5+(r()*5|0);
  for(let i=0;i<nFlakes;i++){
    const fx=r()*W,fy=r()*h,rad=1.1+r()*1.8,ang=r()*6.28;
    const isLight=r()<.6;
    ctx.fillStyle=isLight?`rgba(238,226,202,${(.06+r()*.06).toFixed(3)})`:`rgba(12,8,6,${(.08+r()*.07).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(fx+Math.cos(ang)*rad,fy+Math.sin(ang)*rad);
    ctx.lineTo(fx+Math.cos(ang+2.1)*rad*(.5+r()*.6),fy+Math.sin(ang+2.1)*rad*(.5+r()*.6));
    ctx.lineTo(fx+Math.cos(ang+4.2)*rad*(.4+r()*.7),fy+Math.sin(ang+4.2)*rad*(.4+r()*.7));
    if(r()<.5)ctx.lineTo(fx+Math.cos(ang+5.3)*rad*.8,fy+Math.sin(ang+5.3)*rad*.8);
    ctx.closePath();
    ctx.fill();
  }

  // 4) Subtle curled lint threads & gate hairs (0-1 thin bezier fiber per frame)
  if(r()<.65){
    ctx.save();
    ctx.lineCap='round';
    const hx=40+r()*(W-80),hy=30+r()*(h-60);
    const bigLoop=r()<.15;
    const len=bigLoop?(24+r()*26):(8+r()*15);
    const a1=r()*6.28,a2=a1+(bigLoop?(1.8+r()*1.4):(.8+r()*1.6))*(r()<.5?1:-1);
    const a3=a2+(bigLoop?(1.6+r()*1.2):(.6+r()*1.5))*(r()<.5?1:-1);
    ctx.strokeStyle=r()<.68?`rgba(236,224,200,${(.06+r()*.05).toFixed(3)})`:`rgba(14,10,8,${(.08+r()*.06).toFixed(3)})`;
    ctx.lineWidth=.6+r()*.35;
    ctx.beginPath();
    ctx.moveTo(hx,hy);
    ctx.bezierCurveTo(
      hx+Math.cos(a1)*len*.45,hy+Math.sin(a1)*len*.45,
      hx+Math.cos(a2)*len*.85,hy+Math.sin(a2)*len*.85,
      hx+Math.cos(a3)*len,hy+Math.sin(a3)*len
    );
    ctx.stroke();
    ctx.restore();
  }

  // 5) Subtle broken/beaded drifting vertical celluloid travel scratch (~30% duty cycle)
  const runIdx=(step/14)|0,runPhase=step%14;
  const sr=rng(runIdx*7919+1927);
  if(runPhase<4+(sr()*3|0)){
    const baseX=110+sr()*(W-220)+Math.sin(step*.9)*4+(r()-.5)*3;
    const segs=8+(r()*7|0);
    for(let s=0;s<segs;s++){
      const sy=r()*h,sh=8+r()*36;
      if(sy+sh>h)continue;
      const jx=baseX+(r()-.5)*.8;
      ctx.fillStyle=`rgba(236,224,200,${(.035+r()*.045).toFixed(3)})`;
      ctx.fillRect(jx,sy,.5+r()*.45,sh);
    }
  }
}

function decoEnd(text){
  ctx.fillStyle='#07050a';ctx.fillRect(0,0,W,H);
  decoCorners(110,64,740,468,2,.8,DK.gold);
  const L=text.split('\n');
  const y0=Math.max(115,H/2-(L.length-1)*13);
  L.forEach((l,i)=>{
    const isHdr=i===0||l.indexOf('DETECTIVE DOSSIER')>=0;
    const sz=i===0?28:isHdr?15:13.5;
    const col=i===0?DK.gold2:isHdr?'#fde047':DK.cream;
    txt(tr(l),W/2,y0+i*25,sz,col,'center',i===0?'title':'dlg');
  });
  decoDiv(1,W/2,y0-28,360,DK.gold);
  txt(tr('Click to return to the title'),W/2,H-42,12,DK.mute)}

const DECO_CUR={};

function decoCursorKey(mx,my){
  if(S.input)return 'ui_0';
  if(UI.menu){
    const hov=typeof menuRects==='function'&&menuRects().some(b=>!b.dis&&inside(b,mx,my));
    return hov?'ui_1':'ui_0';
  }
  if(S.mode!=='play')return 'ui_1';
  if(S.dialog){
    const hov=dialogRects(dialogOpts()).some(r=>inside(r,mx,my));
    return hov?'ui_1':'ui_0';
  }
  if((typeof MENUBTN!=='undefined'&&inside(MENUBTN,mx,my))||LP.some(b=>inside(b,mx,my)))return 'ui_1';
  if(my>=SH){
    const vHov=VB.some(b=>inside(b,mx,my));
    const sHov=SLOTS.some((s,i)=>S.inv[i]&&inside(s,mx,my));
    return (vHov||sHov)?'ui_1':'ui_0';
  }
  const h=hit(mx,my),act=h?1:0;
  if(S.item)return `item_${S.item}_${act}`;
  if(h&&h.exit&&(S.verb==='Walk'||S.verb==='Run'))return `exit_${h.dir||'N'}_${S.run?1:0}`;
  if(S.run&&S.verb==='Walk')return `run_${act}`;
  const v=(S.verb||'Walk').toLowerCase();
  return `${v}_${act}`;
}

function decoCursor(mx,my){
  const key=decoCursorKey(mx,my);
  if(DECO_CUR[key])return DECO_CUR[key];
  const isItem=key.startsWith('item_');
  const sz=isItem?40:32,cx=sz/2,cy=sz/2;
  const c=document.createElement('canvas');c.width=sz;c.height=sz;
  const g=c.getContext('2d');
  const act=key.endsWith('_1');
  const mainCol=act?DK.gold2:DK.gold;
  const fillCol=act?'#2b1e2e':'#140f18';
  let hx=16,hy=16;

  g.save();
  g.lineJoin='round';g.lineCap='round';
  g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=3;g.shadowOffsetX=1;g.shadowOffsetY=1.5;

  if(key.startsWith('ui_')){
    // 1920s Art Deco gilded spear-tip pointer (hotspot at tip 3,3)
    hx=3;hy=3;
    g.translate(3,3);
    g.rotate(0.72); // ~41 deg diagonal pointer
    // Outer brass spear blade
    g.beginPath();
    g.moveTo(0,0);
    g.lineTo(7,15);
    g.lineTo(3.2,13.5);
    g.lineTo(3.2,21);
    g.lineTo(0,24.5);
    g.lineTo(-3.2,21);
    g.lineTo(-3.2,13.5);
    g.lineTo(-7,15);
    g.closePath();
    g.fillStyle=fillCol;g.fill();
    g.strokeStyle=mainCol;g.lineWidth=1.6;g.stroke();
    // Stepped Art Deco inner chevron & centerline
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    g.beginPath();
    g.moveTo(0,2.2);g.lineTo(3.8,12.2);g.lineTo(0,10.4);g.lineTo(-3.8,12.2);g.closePath();
    g.fillStyle=mainCol;g.fill();
    g.beginPath();
    g.moveTo(0,10.5);g.lineTo(0,21.5);
    g.strokeStyle=mainCol;g.lineWidth=1.3;g.stroke();
    if(act){
      g.fillStyle='#fff6d6';
      g.beginPath();g.arc(0,1.2,1.6,0,7);g.fill();
    }
  }else if(isItem){
    // Held inventory item inside an Art Deco octagonal brass target reticle
    hx=20;hy=20;
    const itemId=key.slice(5,-2);
    if(act){
      const rg=g.createRadialGradient(cx,cy,4,cx,cy,18);
      rg.addColorStop(0,'rgba(242,217,138,.35)');rg.addColorStop(1,'rgba(242,217,138,0)');
      g.fillStyle=rg;g.beginPath();g.arc(cx,cy,18,0,7);g.fill();
    }
    // Chamfered octagon frame
    const r=14,q=5;
    g.beginPath();
    g.moveTo(cx-r+q,cy-r);g.lineTo(cx+r-q,cy-r);g.lineTo(cx+r,cy-r+q);g.lineTo(cx+r,cy+r-q);
    g.lineTo(cx+r-q,cy+r);g.lineTo(cx-r+q,cy+r);g.lineTo(cx-r,cy+r-q);g.lineTo(cx-r,cy-r+q);
    g.closePath();
    g.fillStyle='rgba(16,12,22,.62)';g.fill();
    g.strokeStyle=mainCol;g.lineWidth=act?1.8:1.3;g.stroke();
    // 4 cardinal reticle ticks
    g.beginPath();
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      g.moveTo(cx+Math.cos(a)*13,cy+Math.sin(a)*13);
      g.lineTo(cx+Math.cos(a)*18.5,cy+Math.sin(a)*18.5);
    }
    g.stroke();
    // Render the inventory item icon in the center using temporary ctx swap
    if(typeof drawItem==='function'&&ITEMS[itemId]){
      const prevCtx=ctx;ctx=g;
      ctx.save();ctx.translate(cx,cy);ctx.scale(.62,.62);
      drawItem(itemId,0,0);
      ctx.restore();
      ctx=prevCtx;
    }
  }else if(key.startsWith('exit_')){
    // Directional Art Deco brass wayfinding arrow for room exits
    hx=16;hy=16;
    const parts=key.split('_'),dir=parts[1]||'N';
    const ang={E:0,SE:Math.PI*.25,S:Math.PI*.5,W:Math.PI,N:-Math.PI*.5,NE:-Math.PI*.25}[dir]??-Math.PI*.5;
    g.translate(cx,cy);g.rotate(ang);
    // Stepped Art Deco arrow crest pointing +X
    g.beginPath();
    g.moveTo(13,0);
    g.lineTo(1,-10);g.lineTo(3.5,-4.2);
    g.lineTo(-11,-4.2);g.lineTo(-8,0);g.lineTo(-11,4.2);
    g.lineTo(3.5,4.2);g.lineTo(1,10);
    g.closePath();
    g.fillStyle='#241828';g.fill();
    g.strokeStyle=DK.gold2;g.lineWidth=1.7;g.stroke();
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    // Inner gold chevron & diamond
    g.beginPath();
    g.moveTo(9.5,0);g.lineTo(2.5,-5.5);g.lineTo(4.2,0);g.lineTo(2.5,5.5);g.closePath();
    g.fillStyle=DK.gold2;g.fill();
    g.beginPath();
    g.moveTo(-1,0);g.lineTo(-4.5,-2.5);g.lineTo(-7.5,0);g.lineTo(-4.5,2.5);g.closePath();
    g.fillStyle=DK.gold;g.fill();
  }else if(key.startsWith('look_')){
    // 1920s Detective brass & mahogany magnifying glass loupe (hotspot at lens center 12,12)
    hx=12;hy=12;
    const lx=12,ly=12,lr=8.5;
    // Mahogany & brass handle going to bottom-right
    g.beginPath();
    g.moveTo(lx+5.8,ly+5.8);g.lineTo(28,28);
    g.strokeStyle='#120a0d';g.lineWidth=5.2;g.stroke();
    g.beginPath();
    g.moveTo(lx+6.2,ly+6.2);g.lineTo(27.5,27.5);
    g.strokeStyle=act?'#b8523b':'#7d3526';g.lineWidth=3.2;g.stroke();
    // Brass ferrule collar & pommel
    g.beginPath();
    g.moveTo(lx+5.2,ly+7.8);g.lineTo(lx+7.8,ly+5.2);
    g.moveTo(25.2,27.8);g.lineTo(27.8,25.2);
    g.strokeStyle=mainCol;g.lineWidth=2.2;g.stroke();
    // Lens glass fill
    g.beginPath();g.arc(lx,ly,lr,0,7);
    g.fillStyle=act?'rgba(242,217,138,.28)':'rgba(150,205,220,.16)';
    g.fill();
    // Double Art Deco brass lens bezel
    g.strokeStyle=mainCol;g.lineWidth=2.1;g.stroke();
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    g.beginPath();g.arc(lx,ly,lr-2.2,0,7);
    g.strokeStyle='rgba(242,217,138,.45)';g.lineWidth=.9;g.stroke();
    // Specular lens crescent & active 4-point star glint
    g.beginPath();g.arc(lx,ly,lr-3.4,-2.45,-1.15);
    g.strokeStyle='#fff8dc';g.lineWidth=1.5;g.stroke();
    if(act){
      g.fillStyle='#fffbe6';
      g.beginPath();
      g.moveTo(lx,ly-4.5);g.lineTo(lx+1.1,ly-1.1);g.lineTo(lx+4.5,ly);g.lineTo(lx+1.1,ly+1.1);
      g.lineTo(lx,ly+4.5);g.lineTo(lx-1.1,ly+1.1);g.lineTo(lx-4.5,ly);g.lineTo(lx-1.1,ly-1.1);
      g.closePath();g.fill();
    }
  }else if(key.startsWith('talk_')){
    // 1920s Art Deco gilded speech crest with 3 diamonds
    hx=16;hy=16;
    const x=4,y=5,w=24,h=17,q=4.5;
    g.beginPath();
    g.moveTo(x+q,y);g.lineTo(x+w-q,y);g.lineTo(x+w,y+q);g.lineTo(x+w,y+h-q);
    g.lineTo(x+w-q,y+h);g.lineTo(x+13,y+h);g.lineTo(x+7.5,y+h+6);g.lineTo(x+8.5,y+h);
    g.lineTo(x+q,y+h);g.lineTo(x,y+h-q);g.lineTo(x,y+q);g.closePath();
    g.fillStyle=fillCol;g.fill();
    g.strokeStyle=mainCol;g.lineWidth=1.8;g.stroke();
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    for(const dx of [-6,0,6]){
      const px=cx+dx,py=y+h/2,r=act?2.4:2;
      g.beginPath();
      g.moveTo(px,py-r);g.lineTo(px+r,py);g.lineTo(px,py+r);g.lineTo(px-r,py);g.closePath();
      g.fillStyle=act?'#fff4c2':mainCol;g.fill();
    }
  }else if(key.startsWith('take_')){
    // 1920s Detective gloved hand / Art Deco grasp crest (hotspot at fingertips 14,9)
    hx=14;hy=9;
    g.beginPath();
    // Index & thumb pincer + gloved palm + Art Deco cuff
    g.moveTo(11,22);
    g.lineTo(8,14);g.quadraticCurveTo(7.5,9.5,11,9.5);g.lineTo(12.5,13);
    g.lineTo(12.5,6.5);g.quadraticCurveTo(12.5,4,14.5,4);g.quadraticCurveTo(16.5,4,16.5,6.5);g.lineTo(16.5,12);
    g.lineTo(17.5,5.5);g.quadraticCurveTo(17.5,3.5,19.3,3.5);g.quadraticCurveTo(21,3.5,21,6);g.lineTo(21,12.5);
    g.lineTo(22,7);g.quadraticCurveTo(22,5,23.6,5);g.quadraticCurveTo(25.2,5,25.2,7.5);g.lineTo(24.8,16);
    g.lineTo(22.5,22);
    g.closePath();
    g.fillStyle=act?'#f5ebd0':'#dfd2b5';g.fill();
    g.strokeStyle='#1a121e';g.lineWidth=1.7;g.stroke();
    // Brass Art Deco cuff at wrist
    g.beginPath();
    g.moveTo(9.5,22);g.lineTo(24,22);g.lineTo(25,27.5);g.lineTo(8.5,27.5);g.closePath();
    g.fillStyle=fillCol;g.fill();
    g.strokeStyle=mainCol;g.lineWidth=1.6;g.stroke();
    // Gold diamond cufflink stud
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    g.fillStyle=mainCol;
    g.beginPath();g.moveTo(16.8,23.2);g.lineTo(18.6,24.8);g.lineTo(16.8,26.4);g.lineTo(15,24.8);g.closePath();g.fill();
    if(act){
      g.strokeStyle=DK.gold2;g.lineWidth=1.4;
      g.beginPath();g.arc(14.5,5.5,4.2,-2.6,-.5);g.stroke();
    }
  }else if(key.startsWith('use_')){
    // 1920s Art Deco brass clockwork gear & diamond ward
    hx=16;hy=16;
    const teeth=8,rOut=12.5,rMid=9.2,rIn=4.2;
    g.beginPath();
    for(let i=0;i<teeth;i++){
      const a0=(i/teeth)*Math.PI*2-.18,a1=a0+.18,a2=a0+.36,a3=((i+1)/teeth)*Math.PI*2-.18;
      if(i===0)g.moveTo(cx+Math.cos(a0)*rMid,cy+Math.sin(a0)*rMid);
      g.lineTo(cx+Math.cos(a1)*rOut,cy+Math.sin(a1)*rOut);
      g.lineTo(cx+Math.cos(a2)*rOut,cy+Math.sin(a2)*rOut);
      g.lineTo(cx+Math.cos(a3)*rMid,cy+Math.sin(a3)*rMid);
    }
    g.closePath();
    g.fillStyle=fillCol;g.fill();
    g.strokeStyle=mainCol;g.lineWidth=1.6;g.stroke();
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    g.beginPath();g.arc(cx,cy,6.4,0,7);
    g.strokeStyle=mainCol;g.lineWidth=1.2;g.stroke();
    // Center diamond axle
    g.beginPath();
    g.moveTo(cx,cy-rIn);g.lineTo(cx+rIn,cy);g.lineTo(cx,cy+rIn);g.lineTo(cx-rIn,cy);g.closePath();
    g.fillStyle=act?'#fff4c2':mainCol;g.fill();
  }else if(key.startsWith('knock_')){
    // 1920s Art Deco brass manor door-knocker & chime arcs
    hx=16;hy=16;
    // Escutcheon diamond backplate
    g.beginPath();
    g.moveTo(cx,4);g.lineTo(cx+6,10);g.lineTo(cx,16);g.lineTo(cx-6,10);g.closePath();
    g.fillStyle=fillCol;g.fill();
    g.strokeStyle=mainCol;g.lineWidth=1.5;g.stroke();
    // Heavy brass knocker ring
    g.beginPath();g.arc(cx,18,7.2,0,7);
    g.strokeStyle=mainCol;g.lineWidth=2.6;g.stroke();
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    g.fillStyle=act?'#fff4c2':mainCol;
    g.beginPath();g.arc(cx,10,2,0,7);g.fill();
    // Acoustic knock chime arcs
    if(act){
      g.strokeStyle=DK.gold2;g.lineWidth=1.4;
      g.beginPath();
      g.arc(cx,18,11,-2.5,-1.85);
      g.moveTo(cx+Math.cos(-1.29)*11,18+Math.sin(-1.29)*11);
      g.arc(cx,18,11,-1.29,-.64);
      g.stroke();
    }
  }else if(key.startsWith('run_')){
    // 1920s Art Deco winged speed compass reticle
    hx=16;hy=16;
    // Outer diamond ring + double speed chevrons
    g.beginPath();
    g.moveTo(cx,4);g.lineTo(28,cy);g.lineTo(cx,28);g.lineTo(4,cy);g.closePath();
    g.fillStyle='rgba(20,14,26,.45)';g.fill();
    g.strokeStyle=mainCol;g.lineWidth=1.5;g.stroke();
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    for(const dx of [-3.5,2.5]){
      g.beginPath();
      g.moveTo(cx+dx-3,cy-5.5);g.lineTo(cx+dx+3.5,cy);g.lineTo(cx+dx-3,cy+5.5);
      g.strokeStyle=act?'#fff4c2':DK.gold2;g.lineWidth=2;g.stroke();
    }
  }else{
    // Default 'walk_0' / 'walk_1': 1920s Art Deco brass compass-rose crosshair
    hx=16;hy=16;
    // Stepped octagonal outer ring
    const r=9.5,q=3.5;
    g.beginPath();
    g.moveTo(cx-r+q,cy-r);g.lineTo(cx+r-q,cy-r);g.lineTo(cx+r,cy-r+q);g.lineTo(cx+r,cy+r-q);
    g.lineTo(cx+r-q,cy+r);g.lineTo(cx-r+q,cy+r);g.lineTo(cx-r,cy+r-q);g.lineTo(cx-r,cy-r+q);
    g.closePath();
    g.fillStyle=act?'rgba(42,28,48,.52)':'rgba(18,12,24,.32)';g.fill();
    g.strokeStyle=mainCol;g.lineWidth=1.5;g.stroke();
    // 4 tapered Art Deco cardinal needles
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      g.save();g.translate(cx,cy);g.rotate(a);
      g.beginPath();
      g.moveTo(14.5,0);g.lineTo(6.5,-2);g.lineTo(8,0);g.lineTo(6.5,2);g.closePath();
      g.fillStyle=mainCol;g.fill();
      g.restore();
    }
    // Center diamond jewel
    g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;
    const dr=act?3.2:2.4;
    g.beginPath();
    g.moveTo(cx,cy-dr);g.lineTo(cx+dr,cy);g.lineTo(cx,cy+dr);g.lineTo(cx-dr,cy);g.closePath();
    g.fillStyle=act?'#fff4c2':DK.gold2;g.fill();
  }
  g.restore();
  return DECO_CUR[key]=`url(${c.toDataURL()}) ${hx} ${hy}, ${act?'pointer':'crosshair'}`;
}

