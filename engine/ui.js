// Engine: speech bubbles, UI kit, verb/inventory panel, keypad dialog, language pills, render.

function drawSpeech(){
  window.UI_BUB_BOXES=[];
  if(!S.speech.length)return;
  if(typeof clearNpcBubbles==='function')clearNpcBubbles();
  const c=S.speech[0],sp=SPK[c.who],p0=sp.pos(),p=toScreen(p0.x,p0.y);
  ctx.font=fnt(18,'dlg');const words=tr(c.text).split(' '),lines=[];let cur='';
  for(const w of words){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>380&&cur){lines.push(cur);cur=w}else cur=t}lines.push(cur);
  const mw=Math.max(...lines.map(l=>ctx.measureText(l).width)),bh=lines.length*22+8,bw=mw+20;
  const hasLeftCu=!!(GAME.cine&&GAME.cine.cu&&(S.talkTo||(S.dialog&&S.dialog.who)||(c.who!=='player'&&(GAME.cine.dlg||c.big))));
  const hasRightCu=!!(GAME.cine&&GAME.cine.cu&&!S.talkTo&&!(S.dialog&&S.dialog.who)&&c.who==='player'&&(GAME.cine.dlg||c.big));
  const minX=(hasLeftCu?178:12)+mw/2,maxX=W-(hasRightCu?178:12)-mw/2;
  const x=Math.max(minX,Math.min(maxX,p.x));let y=Math.max(18,Math.min(SH-bh-14,p.y-lines.length*22));
  window.UI_BUB_BOXES.push({x,y,w:bw,h:bh});
  ctx.textAlign='center';ctx.textBaseline='top';ctx.lineWidth=5;ctx.strokeStyle='#000';ctx.lineJoin='round';
  lines.forEach((l,i)=>{ctx.strokeText(l,x,y+i*22);ctx.fillStyle=sp.c;ctx.fillText(l,x,y+i*22)});
  if(TS==='click'){const lw=ctx.measureText(lines[lines.length-1]).width,bx=x+lw/2+12,by=y+(lines.length-1)*22+9+Math.sin(T*.15)*2;
    poly([bx-5,by-3,bx+5,by-3,bx,by+4],sp.c)}
}

function rrPath(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function rrFill(x,y,w,h,r,c0,c1){const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,c0);g.addColorStop(1,c1||c0);ctx.fillStyle=g;rrPath(x,y,w,h,r);ctx.fill()}
function rrStroke(x,y,w,h,r,c,lw=1,blur=0){ctx.save();if(blur){ctx.shadowColor=c;ctx.shadowBlur=blur}ctx.strokeStyle=c;ctx.lineWidth=lw;rrPath(x,y,w,h,r);ctx.stroke();ctx.restore()}
function screw(x,y){circ(x,y,2.8,'#120e1a');circ(x,y,2.2,'#4a3e62');line(x-1.5,y-1.5,x+1.5,y+1.5,'#1a1424',1)}
function verbIcon(v,x,y,c){ctx.save();ctx.strokeStyle=c;ctx.lineWidth=1.7;ctx.lineCap='round';ctx.lineJoin='round';
  if(v==='Walk'){ell(x-4,y+1,2.7,4.4,c);circ(x-4,y+7.5,1.9,c);ell(x+4,y-5,2.7,4.4,c);circ(x+4,y+1.5,1.9,c)}
  else if(v==='Run'){
    ctx.beginPath();ctx.moveTo(x-10,y-4);ctx.lineTo(x-5,y-4);ctx.moveTo(x-11,y+1);ctx.lineTo(x-6,y+1);ctx.moveTo(x-9,y+6);ctx.lineTo(x-4,y+6);ctx.stroke();
    ctx.save();ctx.translate(x+3,y);ctx.rotate(.38);
    ell(-3,1,2.4,4,c);circ(-3,6.8,1.7,c);ell(4,-4.5,2.4,4,c);circ(4,1.3,1.7,c);
    ctx.restore()}
  else if(v==='Look'){ctx.beginPath();ctx.moveTo(x-10,y);ctx.quadraticCurveTo(x,y-9,x+10,y);ctx.quadraticCurveTo(x,y+9,x-10,y);ctx.stroke();circ(x,y,3.4,c);circ(x+1.2,y-1.2,1.1,'#0b0812')}
  else if(v==='Take'){ctx.beginPath();ctx.moveTo(x,y-9);ctx.lineTo(x,y+2);ctx.moveTo(x-4.5,y-2.5);ctx.lineTo(x,y+2);ctx.lineTo(x+4.5,y-2.5);
    ctx.moveTo(x-9,y+2);ctx.lineTo(x-9,y+8);ctx.lineTo(x+9,y+8);ctx.lineTo(x+9,y+2);ctx.stroke()}
  else if(v==='Use'){ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4+.39;ctx.moveTo(x+Math.cos(a)*5.5,y+Math.sin(a)*5.5);ctx.lineTo(x+Math.cos(a)*9,y+Math.sin(a)*9)}
    ctx.stroke();ctx.beginPath();ctx.arc(x,y,5.6,0,7);ctx.stroke();circ(x,y,1.9,c)}
  else if(v==='Talk'){rrPath(x-10,y-8,20,13,4);ctx.stroke();ctx.beginPath();ctx.moveTo(x-4,y+5);ctx.lineTo(x-7,y+10);ctx.lineTo(x+1,y+5);ctx.stroke();
    circ(x-4.5,y-1.5,1.3,c);circ(x,y-1.5,1.3,c);circ(x+4.5,y-1.5,1.3,c)}
  else if(v==='Knock'){
    circ(x,y-5.5,2.2,c);
    ctx.beginPath();ctx.arc(x,y+1.5,5.5,0,7);ctx.stroke();
    ctx.beginPath();ctx.arc(x,y+1.5,8.8,-2.6,-1.9);ctx.moveTo(x+Math.cos(-1.24)*8.8,y+1.5+Math.sin(-1.24)*8.8);ctx.arc(x,y+1.5,8.8,-1.24,-.54);ctx.stroke()}
  else if(v==='Notebook'){
    rrPath(x-7,y-9,14,18,2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(x-3.5,y-9);ctx.lineTo(x-3.5,y+9);
    ctx.moveTo(x-.5,y-4);ctx.lineTo(x+4.5,y-4);
    ctx.moveTo(x-.5,y);ctx.lineTo(x+4.5,y);
    ctx.moveTo(x-.5,y+4);ctx.lineTo(x+3,y+4);ctx.stroke()}
  ctx.restore()}

function drawLangPills(){if(decoOn())return decoPills();for(const b of LP){const sel=LANG===b.l,hv=inside(b,mx,my);
  rrFill(b.x,b.y,b.w,b.h,b.h/2,sel?'#5a1a5e':'#211a34',sel?'#2a0a32':'#0f0c1a');
  rrStroke(b.x+.5,b.y+.5,b.w-1,b.h-1,b.h/2,hv?'#3cf':sel?'#f3c':'#3a3050',sel?1.6:1.2,sel||hv?8:0);
  txt(b.t,b.x+b.w/2,b.y+b.h/2+1,14,sel?'#fff':hv?'#ffea70':'#b8a8d8')}}

function drawPanel(){
  if(typeof DBG!=='undefined'&&DBG.render&&!DBG.render.ui)return;
  if(decoOn())return decoPanel();
  gradR(0,SH,W,H-SH,'#1b1628','#07050c');
  for(let y=SH+5;y<H;y+=2)R(0,y,W,1,`rgba(255,255,255,${((y*37)%7)*.004})`);
  ctx.save();ctx.shadowColor='#f3c';ctx.shadowBlur=12;R(0,SH,W,2,'#f3c');ctx.restore();R(0,SH+2,W,1,'#3cf');R(0,SH+3,W,2,'rgba(0,0,0,.45)');

  if(S.dialog){const opts=dialogOpts(),rects=dialogRects(opts);
    rrFill(8,503,W-16,93,9,'#0a0812','#120d1c');rrStroke(8.5,503.5,W-17,92,9,'#2c2440',1);
    rects.forEach(r=>{
      const hov=inside(r,mx,my),fs=r.cols>1?14:16.5,maxCh=r.cols>1?44:86;
      let lbl=tr(r.o.t);if(lbl.length>maxCh)lbl=lbl.slice(0,maxCh-1)+'…';
      if(hov){rrFill(r.x,r.y,r.w,r.h,6,'rgba(255,50,190,.2)','rgba(255,50,190,.07)');rrStroke(r.x+.5,r.y+.5,r.w-1,r.h-1,6,'rgba(255,60,200,.55)',1,8)}
      txt((r.i<9?(r.i+1)+'.':'◦'),r.x+14,r.y+r.h/2+1,13,hov?'#fd3':'#7d6aa0');txt((hov?'▸ ':'')+lbl,r.x+30,r.y+r.h/2+1,fs,hov?'#fd3':'#c9b8e8','left');
    });return}

  // LCD status strip
  rrFill(12,485,W-24,18,5,'#03100e','#072019');rrStroke(12.5,485.5,W-25,17,5,'#1d4a43',1);
  for(let x=16;x<W-16;x+=3)R(x,487,1,14,'rgba(0,0,0,.16)');
  const h=hit(mx,my),name=h?trn(h.n):'';
  const status=LANG==='sv'?(S.item?`Använd ${trn(ITEMS[S.item].n)} med ${name}`:`${{Walk:S.run?'Spring till':'Gå till',Look:'Titta på',Take:'Hämta',Use:'Använd',Talk:'Prata med',Knock:'Knacka på'}[S.verb]||vname(S.verb)} ${name}`)
    :S.item?`Use ${ITEMS[S.item].n} with ${name}`:`${S.verb==='Walk'?(S.run?'Run to':'Walk to'):S.verb==='Knock'?'Knock on':vname(S.verb)} ${name}`;
  ctx.save();ctx.shadowColor='#3fe';ctx.shadowBlur=6;txt(status,W/2,494,14,name?'#6ff':'#8fd0c4');ctx.restore();
  txt(`${tr(GAME.city)} · ${LANG==='sv'?SCNAME[S.scene]:S.scene.toUpperCase()}`,W-34,494,9,'#3f8a7f','right');
  txt('▶',24,494,9,'#2c8');txt('◀',W-24,494,9,'#2c8');

  // recessed bays (4x2 verbs left, 7 inventory slots right)
  for(const [bx,bw] of [[6,408],[420,534]]){rrFill(bx,506-3,bw,92,9,'#08060d','#110d1a');rrStroke(bx+.5,503.5,bw-1,91,9,'#2a2240',1);R(bx+8,503,bw-16,1,'rgba(0,0,0,.6)')}

  // verb buttons with icons
  for(const b of VB){
    const sel=(b.v==='Walk'?S.verb==='Walk'&&!S.run&&!S.item:b.v==='Run'?!!S.run&&!S.item:b.v==='Notebook'?UI.menu==='notebook':S.verb===b.v&&!S.item),hov=inside(b,mx,my),r=7;
    if(sel){ctx.save();ctx.shadowColor='#f3c';ctx.shadowBlur=14;rrFill(b.x,b.y,b.w,b.h,r,'#62205f','#2a0a30');ctx.restore()}
    else rrFill(b.x,b.y,b.w,b.h,r,hov?'#3a2c54':'#272040',hov?'#1d1632':'#14101f');
    ctx.save();rrPath(b.x,b.y,b.w,b.h,r);ctx.clip();R(b.x,b.y,b.w,b.h*.46,'rgba(255,255,255,.045)');R(b.x+6,b.y+1,b.w-12,1,sel?'rgba(255,160,235,.75)':'rgba(255,255,255,.17)');R(b.x,b.y+b.h-2,b.w,2,'rgba(0,0,0,.4)');ctx.restore();
    rrStroke(b.x+.5,b.y+.5,b.w-1,b.h-1,r,sel?'#f6c':hov?'#3cf':'#3b3152',sel?1.6:1.2,hov&&!sel?7:0);
    const ic=sel?'#fff':hov?'#ffea70':'#9d8cc0',lbl=tr(vname(b.v)).toUpperCase(),fs=lbl.length>6?10.5:13;
    circ(b.x+17,b.y+b.h/2,12,'rgba(0,0,0,.32)');
    if(sel){ctx.save();ctx.shadowColor='#f6c';ctx.shadowBlur=8;verbIcon(b.v,b.x+17,b.y+b.h/2,ic);ctx.restore()}else verbIcon(b.v,b.x+17,b.y+b.h/2,ic);
    txt(lbl,b.x+56,b.y+b.h/2+1,fs,sel?'#fff':hov?'#ffea70':'#c4b6e0');
    {const k=vkey(b.v);if(k)txt(k,b.x+b.w-8,b.y+8,10,sel?'#3f8':hov?'#ffea70':'#9a88c4');else circ(b.x+b.w-8,b.y+8,2.1,sel?'#3f8':'#2a2238')}
  }

  // inventory slots: glass-front recessed cells
  SLOTS.forEach((s,i)=>{
    const id=S.inv[i],sel=id&&S.item===id,hov=inside(s,mx,my),r=8;
    if(sel){ctx.save();ctx.shadowColor='#fd3';ctx.shadowBlur=12;rrFill(s.x,s.y,s.w,s.h,r,'#3c1a42','#1c0a22');ctx.restore()}
    else rrFill(s.x,s.y,s.w,s.h,r,hov&&id?'#251c3a':'#130f1e','#09070f');
    ctx.save();rrPath(s.x,s.y,s.w,s.h,r);ctx.clip();R(s.x,s.y,s.w,3,'rgba(0,0,0,.5)');ctx.restore();
    if(id){
      if(sel)glow(s.x+s.w/2,s.y+36,34,'rgba(255,215,60,.45)',.45);
      drawItem(id,s.x+s.w/2,s.y+35);
      rrFill(s.x+4,s.y+66,s.w-8,16,4,'rgba(0,0,0,.55)');
      txt(trn(ITEMS[id].n).split(' ').slice(-1)[0].toUpperCase(),s.x+s.w/2,s.y+74,10,sel?'#fd3':hov?'#fff':'#b4a4d0');
    }else{ctx.save();ctx.strokeStyle='rgba(100,80,140,.22)';ctx.lineWidth=1;ctx.beginPath();const cx=s.x+s.w/2,cy=s.y+40;
      ctx.moveTo(cx,cy-8);ctx.lineTo(cx+8,cy);ctx.lineTo(cx,cy+8);ctx.lineTo(cx-8,cy);ctx.closePath();ctx.stroke();ctx.restore()}
    // glass sheen
    ctx.save();rrPath(s.x,s.y,s.w,s.h,r);ctx.clip();const g=ctx.createLinearGradient(s.x,s.y,s.x+s.w*.7,s.y+s.h*.6);
    g.addColorStop(0,'rgba(190,215,255,.13)');g.addColorStop(.5,'rgba(190,215,255,.03)');g.addColorStop(.51,'rgba(190,215,255,0)');ctx.fillStyle=g;ctx.fillRect(s.x,s.y,s.w,s.h);ctx.restore();
    rrStroke(s.x+.5,s.y+.5,s.w-1,s.h-1,r,sel?'#fd3':hov&&id?'#3cf':'#2e2644',sel?1.8:1.2,hov&&id&&!sel?7:0);
    txt(String(i+1),s.x+9,s.y+10,8,'#43385e');
  });
}

function drawInput(){
  const I=S.input;if(!I)return;
  if(decoOn())return decoInput(I);
  ctx.fillStyle='rgba(2,0,8,.72)';ctx.fillRect(0,0,W,H);
  R(274,164,412,162,'rgba(0,0,0,.6)');
  gradR(280,170,400,150,'#0b1c28','#050d14');
  strokeR(280,170,400,150,'#3cf',2);strokeR(284,174,392,142,'#16384c',1);
  R(280,170,400,22,'#102c3e');
  circ(294,181,3,'#f55');circ(306,181,3,'#fd3');circ(318,181,3,'#3f6');
  txt(tr(I.prompt),480,206,16,'#3cf');
  R(330,225,300,44,'#02080c');strokeR(330,225,300,44,'#245870',1.5);
  for(let y=227;y<268;y+=3)R(332,y,296,1,'rgba(0,0,0,.35)');
  txt(I.val+((T/20|0)%2?'_':' '),480,248,26,'#6f8');
  txt(tr('Type, then ENTER  ·  ESC to cancel'),480,295,12,'#7aa0b8');
}


function render(){
  ctx.clearRect(0,0,W,H);
  if(S.mode==='title')drawTitle();
  else if(S.mode==='end')drawEnd();
  else{
  const s=SCN();ctx.save();ctx.beginPath();ctx.rect(0,0,W,SH);ctx.clip();
  ctx.save();camApply();
  s.draw();if(typeof caseDraw==='function')caseDraw(S.scene);if(typeof chaseDraw==='function')chaseDraw(S.scene);
  const sim=!!S.sim;if(sim)drawAgents(S.scene,false);
  if(sim&&S.sim.hidden){ctx.save();ctx.globalAlpha=.68;drawPlayerPosed(s);ctx.restore()}else drawPlayerPosed(s);
  if(sim)drawAgents(S.scene,true);
  if(s.fg)s.fg();
  if(typeof dbgDrawWorld==='function')dbgDrawWorld(s);
  ctx.restore();
  if(s.over)s.over();
  drawFX();
  if(typeof actDraw==='function')actDraw();
  if(typeof caseEnvDraw==='function')caseEnvDraw();
  camOverlay();
  drawHazard();
  if(sim){drawBubbles();drawHidden()}
  if(typeof cineDraw==='function')cineDraw();
  drawSpeech();
  if(S.fade>0){ctx.fillStyle=`rgba(0,0,0,${S.fade})`;ctx.fillRect(0,0,W,SH)}
  ctx.restore();
  if(sim){drawPeek();drawClockHud();if(typeof chaseHud==='function')chaseHud()}
  drawPanel();if(typeof cineHud==='function')cineHud();drawInput();drawDeath();
  }
  drawMenu();
  cv.style.cursor=decoOn()?decoCursor(mx,my):(!UI.menu&&S.mode==='play'&&hit(mx,my)?'pointer':'crosshair');
}
