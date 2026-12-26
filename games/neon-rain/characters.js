// Jack's rendered sprite (from the Firefly walk video): frame 0 = idle, 1..16 = walk loop, head-centred.
const JACK={cw:138,ch:236,ax:69,ay:232,body:228,walkN:16,h:150,stride:118,img:new Image(),ready:false};
JACK.img.onload=()=>JACK.ready=true;JACK.img.src=ASSET('sprites/jack.webp');
JACK.img2=new Image();JACK.img2.onload=()=>JACK.ready2=true;JACK.img2.src=ASSET('sprites/jack_shirt.webp');
function jackFrame(p){return p.walk?1+Math.floor((p.walk/(2*Math.PI))%1*JACK.walkN)%JACK.walkN:0}
function drawJack(x,y,frame,face,sc,shirt){
  const k=JACK.h*sc/JACK.body;
  ell(x,y,26*sc,6*sc,'rgba(0,0,0,.42)');ell(x,y,16*sc,3.5*sc,'rgba(0,0,0,.3)');
  ctx.save();ctx.translate(x,y);ctx.scale((face||1)*k,k);
  ctx.drawImage(shirt?JACK.img2:JACK.img,frame*JACK.cw,0,JACK.cw,JACK.ch,-JACK.ax,-JACK.ay,JACK.cw,JACK.ch);ctx.restore();
}
const BRUTUS={cw:90,ch:246,cols:12,n:96,ax:45,ay:242,body:240,img:new Image(),ready:false};
BRUTUS.img.onload=()=>BRUTUS.ready=true;BRUTUS.img.src=ASSET('sprites/brutus.webp');
function drawBrutus(x,y,face,h){const B=BRUTUS,k=h/B.body,i=Math.floor(T/5)%B.n;
  ell(x,y,30*k*1.6,7,'rgba(0,0,0,.42)');
  ctx.save();ctx.translate(x,y);ctx.scale(face*k,k);
  ctx.drawImage(B.img,(i%B.cols)*B.cw,Math.floor(i/B.cols)*B.ch,B.cw,B.ch,-B.ax,-B.ay,B.cw,B.ch);ctx.restore()}
function drawPerson(x,y,o){
  const sc=o.scale||1,w=o.walk||0,s=Math.sin(w)*7,c=Math.cos(w*2)*1.5;
  const idle=w===0?Math.sin(T/22+(x*.1))*1.1:0;
  const by=idle+(w?Math.abs(Math.sin(w))*1.5:0);
  ctx.save();ctx.translate(x,y);ctx.scale((o.face||1)*sc,sc);ctx.globalAlpha=o.alpha||1;
  // layered ground shadow
  ell(0,0,28,7,'rgba(0,0,0,.42)');ell(0,0,18,4,'rgba(0,0,0,.3)');
  // back leg & shoe
  R(2-s,-44,8,41,o.legs||'#1c1c24');R(2-s,-44,3,41,'rgba(0,0,0,.28)');
  poly([-1-s,-5,12-s,-5,15-s,-1,15-s,1,-1-s,1],'#0d0d12');R(2-s,-4,8,1,'#333');
  // front leg & shoe
  R(-10+s,-44,8,41,o.legs||'#252530');R(-5+s,-44,3,41,'rgba(255,255,255,.07)');
  poly([-12+s,-5,1+s,-5,4+s,-1,4+s,1,-12+s,1],'#14141c');R(-9+s,-4,8,1,'#3a3a44');
  ctx.translate(0,-by);
  // back arm swing
  ctx.save();ctx.translate(-9,-98);ctx.rotate(s*.045);
  R(-4,0,8,42,o.coat);R(-4,0,8,42,'rgba(0,0,0,.22)');R(-3,40,7,7,o.skin);ctx.restore();
  // torso / coat
  const L=o.long;
  const botY=L?-28:-44,botW=L?22:16;
  poly([-15,-103,15,-103,botW+s*.25,botY,-botW+s*.15,botY],o.coat);
  // coat shading, folds & rim light
  poly([-15,-103,-4,-103,-6,botY,-botW+s*.15,botY],'rgba(0,0,0,.22)');
  poly([8,-103,15,-103,botW+s*.25,botY,11,botY],'rgba(255,255,255,.08)');
  if(L){
    line(-3,-82,-5+s*.15,-29,'rgba(0,0,0,.3)',1.5);
    line(5,-82,7+s*.2,-29,'rgba(0,0,0,.25)',1.5);
    // trench coat lapels & collar
    poly([-12,-105,-5,-103,-1,-80,-11,-88],o.coat);
    poly([12,-105,5,-103,1,-80,11,-88],o.coat);
    line(-11,-88,-1,-80,'rgba(0,0,0,.35)',1);
    line(11,-88,1,-80,'rgba(255,255,255,.15)',1);
  }
  // shirt V-neck & tie/collar detail
  poly([-6,-103,6,-103,0,-82],o.shirt||'#ccc');
  if(L)poly([-1.5,-99,1.5,-99,2,-85,0,-82,-2,-85],'#3a1818');
  if(o.belt){R(-18,-64,36,5,o.belt);R(-2,-65,6,7,'#c9a24a');R(-1,-64,4,5,'#222')}
  // front arm swing + sleeve cuff + hand
  ctx.save();ctx.translate(9,-98);ctx.rotate(-s*.055+(o.armRot||0));
  R(-4,0,9,45,o.coat);R(-4,0,3,45,'rgba(0,0,0,.18)');R(-4,39,9,3,'rgba(0,0,0,.3)');
  circ(0,47,4,o.skin);R(1,45,3,4,o.skin);
  if(o.prop==='glass'){R(3,40,7,10,'rgba(200,240,255,.55)');R(2,35,8,4,'#fff')}
  if(o.prop==='ladle'){R(2,44,16,2,'#999');ell(18,45,4,3,'#777')}
  ctx.restore();
  // neck & jaw shadow
  R(-4,-111,8,10,o.skin);R(-4,-111,8,4,'rgba(0,0,0,.22)');
  // head
  circ(2,-119,11,o.skin);
  // facial features (nose, brow, mouth, ear, chin shadow)
  poly([11,-121,15,-117,11,-116],o.skin);
  circ(-6,-118,2.5,o.skin);
  R(5,-113,5,1.2,'rgba(80,30,20,.55)');
  const blink=((T+(x*7|0))%170)<4;
  if(!blink){circ(8,-120,1.7,'#111');R(6,-123,5,1.3,'rgba(30,15,10,.6)')}
  else R(6,-120,4,1,'#211');
  // hair
  if(o.hair){
    ctx.fillStyle=o.hair;ctx.beginPath();ctx.arc(1,-121,12.2,Math.PI*.92,Math.PI*2.05);ctx.fill();
    poly([-11,-122,-6,-122,-9,-112],o.hair);
    if(o.longHair){
      poly([-11,-121,-2,-121,0,-92,-13,-94],o.hair);
      poly([-10,-120,-6,-120,-8,-95],'rgba(255,255,255,.14)');
    }
  }
  // fedora hat & brim shadow
  if(o.hat){
    ell(1,-124,14,3,'rgba(0,0,0,.4)');
    ell(1,-126,23,4.5,o.hat);
    poly([-13,-126,13,-126,10,-143,-2,-141,-10,-143],o.hat);
    R(-12,-131,24,3.5,'#161210');R(6,-131,4,3.5,'#7a5e3a');
    line(-22,-126,24,-126,'rgba(255,255,255,.15)',1);
  }
  if(o.shades){
    R(0,-123,14,5,'#08080c');R(2,-122,5,3,'#245');R(8,-122,5,3,'#245');
    R(3,-122,2,1,'#8ef');R(-6,-121,6,1.5,'#111');
  }
  ctx.restore();
}

