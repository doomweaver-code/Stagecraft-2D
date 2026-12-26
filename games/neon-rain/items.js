
// ---------- items ----------
const ITEMS={
  credchip:{n:'Credchip',look:'A credchip. Twenty credits. Enough for noodles, not for rent.'},
  photo:{n:'Photo of Mira',look:"Mira Hart, 19. On the back, in purple ink: 'Love you, Dad — your Birdie.'"},
  noodles:{n:'Noodles',look:"Old Wu's special. Smells like heaven and soy sauce."},
  matchbook:{n:'Lotus Matchbook',look:'Black matchbook, gold lotus. The kind they hand out to members.'},
  water:{n:'Glass of Water',look:'Ice cold. Perfect for waking the dead. Or the drunk.'},
};
function drawItem(id,x,y){
  const ic=ICONS[id];if(ic&&ic.ready){const w=ic.img.width,hh=ic.img.height,s=Math.min(60/w,54/hh);ell(x,y+hh*s/2-1,w*s*.42,4,'rgba(0,0,0,.45)');ctx.drawImage(ic.img,x-w*s/2,y-hh*s/2,w*s,hh*s);return}
  ctx.save();
  if(id==='credchip'){
    R(x-21,y-13,42,26,'#18222c');strokeR(x-21,y-13,42,26,'#d9b45a',1.5);
    R(x-17,y-9,13,11,'#d9b45a');line(x-13,y-9,x-13,y+2,'#6a4a10',1);line(x-17,y-4,x-4,y-4,'#6a4a10',1);
    R(x+1,y-8,16,3,'#3cf');R(x+1,y+3,15,2,'#c9a24a');R(x-17,y+6,22,2,'#7a8a9a');
    txt('¥20',x+9,y-1,8,'#ffd875');
  }
  if(id==='photo'){
    ctx.translate(x,y);ctx.rotate(-.1);
    R(-18,-23,36,45,'rgba(0,0,0,.4)');
    R(-19,-24,36,44,'#f3eedd');R(-15,-20,28,28,'#2c3e55');
    glow(0,-6,14,'rgba(255,140,220,.35)',1);
    poly([-9,8,9,8,11,-1,-11,-1],'#9340b8');
    circ(0,-7,7,'#eac2a2');
    ctx.fillStyle='#c96';ctx.beginPath();ctx.arc(0,-9,8.5,Math.PI*.85,Math.PI*2.15);ctx.fill();
    R(-8,-8,3,12,'#b5532a');R(5,-8,3,12,'#b5532a');
    circ(-2.5,-7,1,'#211');circ(2.5,-7,1,'#211');
    ctx.strokeStyle='#a44';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,-5,2.5,.2,Math.PI-.2);ctx.stroke();
    line(-12,13,10,13,'#9460c8',1.2);
  }
  if(id==='noodles'){
    ell(x,y+15,15,4,'rgba(0,0,0,.45)');
    // chopsticks
    line(x-4,y-12,x+22,y-22,'#c89b62',2.5);line(x-2,y-8,x+24,y-16,'#b0824a',2.5);
    // noodles & steam
    ctx.strokeStyle='#f5e29c';ctx.lineWidth=2;
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(x+i*5,y-5);ctx.quadraticCurveTo(x+i*5+3,y-12,x+i*4,y-16);ctx.stroke()}
    ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1.5;
    for(let i=-1;i<2;i++){ctx.beginPath();ctx.moveTo(x+i*8,y-12);
      ctx.quadraticCurveTo(x+i*8+5,y-20+Math.sin(T/8+i)*3,x+i*8-1,y-28);ctx.stroke()}
    // bowl
    poly([x-21,y-6,x+21,y-6,x+13,y+14,x-13,y+14],'#b82424');
    poly([x-21,y-6,x-6,y-6,x-4,y+14,x-13,y+14],'rgba(0,0,0,.22)');
    R(x-18,y-2,36,2,'#f2c96b');R(x-10,y+14,20,3,'#7a1515');
    ell(x,y-6,21,4,'#f5d58a');ell(x,y-6,18,2.5,'#d49b4b');
  }
  if(id==='matchbook'){
    R(x-14,y-20,30,42,'rgba(0,0,0,.45)');
    R(x-15,y-21,29,40,'#14101c');strokeR(x-15,y-21,29,40,'#c9a24a',1.2);
    R(x-13,y-19,25,12,'#22182e');
    // match sticks peeking
    for(let i=0;i<5;i++){R(x-10+i*4.5,y+4,2,8,'#e8d5a8');circ(x-9+i*4.5,y+3,1.8,'#e34')}
    R(x-15,y+11,29,5,'#c9a24a');R(x-15,y+16,29,3,'#5a3a18');
    neon('✿',x,y-5,18,'#f3c');
  }
  if(id==='water'){
    ell(x,y+18,11,3,'rgba(0,0,0,.4)');
    poly([x-13,y-20,x+13,y-20,x+9,y+18,x-9,y+18],'rgba(190,235,255,.28)');
    poly([x-11,y-7,x+11,y-7,x+9,y+17,x-9,y+17],'rgba(60,165,255,.62)');
    ell(x,y-7,11,2.5,'rgba(170,230,255,.75)');
    // ice cubes & rim highlight
    ctx.save();ctx.translate(x-3,y-2);ctx.rotate(.2);R(-4,-4,7,7,'rgba(230,250,255,.8)');ctx.restore();
    ctx.save();ctx.translate(x+4,y+2);ctx.rotate(-.15);R(-3,-3,6,6,'rgba(210,245,255,.7)');ctx.restore();
    line(x-10,y-18,x-7,y+15,'rgba(255,255,255,.55)',1.5);
    ell(x,y-20,13,2.5,'rgba(220,245,255,.65)');
  }
  ctx.restore();
}

