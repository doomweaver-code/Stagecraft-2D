// Neon Rain: title screen (neon logo) and ending.
// Neon-tube title logo
const LOGOF='"Arial Narrow",Impact,sans-serif';
const TDRIPS=[...Array(5)].map((_,i)=>({x:0,y:0,v:0,t:-i*55-20}));
function tubeText(t,x,y,size,col,onFn,gm=1){
  ctx.save();ctx.font=`bold ${size}px ${LOGOF}`;ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.lineJoin='round';ctx.lineCap='round';
  const sp=size*.07,ch=[...t],ws=ch.map(c=>ctx.measureText(c).width),tw=ws.reduce((a,b)=>a+b,0)+sp*(ch.length-1);
  let cx=x-tw/2;const pos=[];
  ch.forEach((c,i)=>{pos.push(cx+ws[i]/2);if(c!==' '){const on=onFn(i);
    ctx.shadowBlur=0;ctx.globalAlpha=1;ctx.strokeStyle='rgba(60,24,72,.9)';ctx.lineWidth=size*.085;ctx.strokeText(c,cx,y);
    if(on>.04){ctx.globalAlpha=on;ctx.shadowColor=col;ctx.strokeStyle=col;ctx.lineWidth=size*.07;
      ctx.shadowBlur=size*.6*gm;ctx.strokeText(c,cx,y);ctx.shadowBlur=size*.2*gm;ctx.strokeText(c,cx,y);
      ctx.shadowBlur=0;ctx.strokeStyle='rgba(255,236,252,.92)';ctx.lineWidth=size*.024;ctx.strokeText(c,cx,y)}}
    cx+=ws[i]+sp});
  ctx.restore();return{x0:x-tw/2,x1:x+tw/2,pos}}
function drawLogo(cx,by,size){
  const bad=(T%137<5)||(T%389>300&&T%389<312&&(T>>1)%2)?.12:1;
  const on=i=>i===6?bad:(.9+.1*Math.sin(T*.11+i*1.7))*(T%613<3?.35:1);
  // hanging cables + mounting rail
  for(const hx of [cx-200,cx+200]){line(hx,0,hx,by-82,'#0f0b16',2.5);line(hx,0,hx,by-82,'rgba(90,70,120,.35)',1);R(hx-7,by-84,14,5,'#2a2238');screw(hx,by-82)}
  rrFill(cx-232,by-84,464,7,3,'#2a2238','#120e1a');R(cx-228,by-84,456,1,'rgba(255,255,255,.12)');
  // halo on the wall
  glow(cx,by-34,300,'rgba(255,40,190,.32)',.55*Math.min(1,.4+bad));glow(cx,by-34,170,'rgba(255,90,220,.35)',.45);
  // wet reflection
  ctx.save();ctx.translate(0,by+16);ctx.scale(1,-.34);ctx.translate(0,-(by+16));
  tubeText('NEON RAIN',cx,by,size,'#f3c',i=>on(i)*.22,.7);ctx.restore();
  for(let k=0;k<8;k++)R(cx-240,by+19+k*4.2+Math.sin(T*.06+k)*1.2,480,1.6,'rgba(6,2,16,.5)');
  const L=tubeText('NEON RAIN',cx,by,size,'#f3c',on);
  // drips running off the tubes
  for(const d of TDRIPS){if(d.t<0){d.t++;continue}
    if(d.t===0){const idx=[0,1,2,3,5,6,7,8][Math.random()*8|0];d.x=L.pos[idx]+(Math.random()-.5)*size*.25;d.y=by+2;d.v=0}
    d.t++;d.v=Math.min(2.6,d.v+.05);d.y+=d.v*(d.t<30?.08:1);const a=Math.max(0,1-(d.y-by)/46);
    line(d.x,d.y-6*d.v,d.x,d.y,`rgba(255,140,230,${a*.35})`,1);circ(d.x,d.y,1.6,`rgba(255,190,240,${a*.9})`);
    if(d.y>by+46)d.t=-(40+Math.random()*120|0)}
  return L}
function drawTitle(){
  SCENES.street.draw();rain(.5,true);drawFX();
  ctx.fillStyle='rgba(6,2,16,.64)';ctx.fillRect(0,0,W,H);
  const vg=ctx.createRadialGradient(565,250,60,565,250,420);vg.addColorStop(0,'rgba(8,3,18,.55)');vg.addColorStop(1,'rgba(8,3,18,0)');ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
  cone(190,0,40,260,H,'rgba(60,210,255,.35)',.16);
  if(JACK.ready){ctx.save();ctx.filter='brightness(.32) saturate(.6)';drawJack(190,515,0,1,1.55);ctx.restore()}
  drawLogo(565,200,100);
  // subtitle with neon rules
  const sub=tr('A   J A C K   V O S S   M Y S T E R Y');ctx.font=`bold 18px ${FONT}`;const sw=ctx.measureText(sub).width/2;
  ctx.save();ctx.shadowColor='#3cf';ctx.shadowBlur=10;txt(sub,565,268,18,'#7ef');
  line(565-sw-70,268,565-sw-16,268,'#3cf',1.5);line(565+sw+16,268,565+sw+70,268,'#3cf',1.5);ctx.restore();
  for(const dx of [-sw-74,-sw-12,sw+12,sw+74])poly([565+dx,264,565+dx+4,268,565+dx,272,565+dx-4,268],'#f3c');
  txt(tr('NEO-KOWLOON  //  SECTOR 4  //  NOVEMBER 2079'),565,296,11,'#9a82b8');
  // instruction card
  rrFill(305,318,520,90,10,'rgba(24,14,42,.78)','rgba(10,6,20,.82)');rrStroke(305.5,318.5,519,89,10,'rgba(110,70,160,.55)',1);
  R(325,319,480,1,'rgba(255,90,220,.5)');
  txt(tr('Pick a verb, then click on things. Right-click = Look.'),565,341,14,'#d5c8f0');
  txt(tr('Select an inventory item to use it on something.'),565,364,14,'#d5c8f0');
  txt(tr('M = mute  ·  F2 = language  ·  Esc = menu'),565,388,13,'#9a82b8');
  txt('build 20',W-70,SH-14,10,'#5a4a70');
  const s=tr(audioOn?'— CLICK TO START THE CASE —':'— CLICK TO BEGIN —'),pa=.55+.45*Math.sin(T*.08);
  ctx.font=`bold 20px ${FONT}`;const pw=ctx.measureText(s).width+44;
  rrFill(565-pw/2,428,pw,34,17,`rgba(60,40,0,${.35*pa})`,`rgba(20,10,0,${.35*pa})`);rrStroke(565-pw/2+.5,428.5,pw-1,33,17,`rgba(255,215,60,${.35+.5*pa})`,1.4,12*pa);
  ctx.save();ctx.globalAlpha=.6+.4*pa;txt(s,565,446,20,'#fd3');ctx.restore();
}
// Ending: the rendered street painting, pushed in 1.25x and softly defocused behind Jack and Mira,
// with cheap live layers on top (lamp, neon flicker, steam, rain, ripples). Map painting coords with EX/EY.
const EZ=1.25,EOX=-120,EX=x=>x*EZ+EOX,EY=y=>y*EZ;
const ENDBG={cv:null},EDROPS=[...Array(240)].map(()=>({x:Math.random()*W,y:Math.random()*H,z:.4+Math.random()*.9})),
  ERIP=[...Array(18)].map(()=>({x:Math.random()*W,y:522+Math.random()*74,p:Math.random()*40}));
function bakeEndBg(){const src=BG.street;if(!src)return null;const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.filter='blur(1.4px) brightness(.82) saturate(1.08)';g.drawImage(src,EOX,0,(src.lw||src.width)*EZ,H);g.filter='none';
  const v=g.createRadialGradient(W/2,H*.62,120,W/2,H*.55,620);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,6,.6)');g.fillStyle=v;g.fillRect(0,0,W,H);
  return ENDBG.cv=c}
const ENDL={tint:'rgba(14,22,34,.3)',dark:.96,lights:[[EX(346),'rgba(170,210,255,.5)'],[EX(622),'rgba(255,70,200,.5)']]};
let endLast=-9,endT0=0;
function drawEnd(){
  if(T-endLast>3)endT0=T;endLast=T;const k=Math.min(1,(T-endT0)/90);
  const bgc=ENDBG.cv||bakeEndBg();if(bgc)ctx.drawImage(bgc,0,0);else R(0,0,W,H,'#05080c');
  // live lights matched to the painting
  cone(EX(346),EY(186),15,165,290,'rgba(170,215,255,.6)',.06);
  glow(EX(346),EY(186),58,'rgba(190,225,255,.7)',.18+.05*Math.sin(T/7));
  if(!flick(3)){ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(EX(552),EY(116),142*EZ,118*EZ)}
  else glow(EX(622),EY(180),138,'rgba(255,60,200,.6)',.08+.03*Math.sin(T/5));
  glow(EX(137),EY(260),28,'rgba(255,90,60,.8)',.25+.08*Math.sin(T/11));
  glow(EX(283),EY(260),28,'rgba(255,90,60,.8)',.25+.08*Math.cos(T/11));
  glow(EX(780),EY(62),100,'rgba(120,220,255,.5)',.05+.03*Math.sin(T/23));
  for(let i=0;i<3;i++){const t=((T+i*30)%90)/90;circ(EX(208)+Math.sin(T/20+i)*5,EY(292)-t*62,5+t*10,`rgba(220,220,230,${.14*(1-t)})`)}
  // Mira centre-stage looking right at Jack; Jack on the right looking back at her
  glow(520,520,190,'rgba(255,170,120,.14)',.6);
  if(MIRA.ready)litFig(470,574,ENDL,(x,y)=>drawSheet(MIRA,x,y,1,162),.2);
  if(JACK.ready)litFig(566,574,ENDL,(x,y)=>drawJack(x,y,0,-1,1.28),.2);
  // rain over everything (parallax) + ripples on the wet pavement
  ctx.save();ctx.lineCap='round';
  for(const d of EDROPS){d.y+=6+d.z*9;d.x-=.8*d.z;if(d.y>H){d.y=-20;d.x=Math.random()*(W+40)}
    ctx.strokeStyle=`rgba(180,215,235,${.1+.26*d.z})`;ctx.lineWidth=d.z>1?1.3:.8;ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-1.6*d.z,d.y+14*d.z);ctx.stroke()}
  for(const rp of ERIP){const t=((T+rp.p)%34)/34;ctx.strokeStyle=`rgba(190,225,240,${(1-t)*.35})`;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(rp.x,rp.y,2+t*13,.6+t*2.6,0,0,7);ctx.stroke()}
  ctx.restore();
  // glass card
  rrFill(170,34,620,304,14,'rgba(16,10,32,.7)','rgba(6,4,14,.78)');rrStroke(170.5,34.5,619,303,14,'rgba(60,200,255,.55)',1.2,10);
  R(200,35,560,1,'rgba(255,90,220,.55)');
  const on=i=>(.9+.1*Math.sin(T*.11+i*1.3))*(T%521<3?.4:1);
  tubeText(tr('CASE CLOSED'),W/2,108,58,'#3cf',on);
  line(300,132,660,132,'#f3c',1.5);for(const dx of [-184,184])poly([W/2+dx,128,W/2+dx+4,132,W/2+dx,136,W/2+dx-4,132],'#f3c');
  txt(tr('Mira Hart made it home before sunrise.'),W/2,164,16,'#e8e2f4');
  txt(tr('Dr. Sloane is singing to the police. Helix Corp denies everything.'),W/2,190,14,'#c8bede');
  txt(tr("And it's still raining in Neo-Kowloon."),W/2,216,16,'#9ad8ff');
  tubeText(tr('Thanks for playing!'),W/2,262,28,'#f3c',i=>.92+.08*Math.sin(T*.13+i));
  const s=tr('— click to play again —'),pa=.55+.45*Math.sin(T*.08);ctx.font=`bold 16px ${FONT}`;const pw=ctx.measureText(s).width+40;
  ctx.save();rrFill(W/2-pw/2,286,pw,30,15,`rgba(60,40,0,${.35*pa})`,`rgba(20,10,0,${.35*pa})`);rrStroke(W/2-pw/2+.5,286.5,pw-1,29,15,`rgba(255,215,60,${.35+.5*pa})`,1.4,12*pa);
  ctx.globalAlpha=.6+.4*pa;txt(s,W/2,301,16,'#fd3');ctx.restore();
  if(k<1){ctx.fillStyle=`rgba(0,0,0,${1-k})`;ctx.fillRect(0,0,W,H)}
}