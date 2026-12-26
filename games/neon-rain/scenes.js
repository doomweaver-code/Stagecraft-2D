// ---------- scenes ----------
const SCENES={};

SCENES.apartment={fy:442,minX:60,maxX:900,psc:1.8,tint:'rgba(34,20,12,.22)',dark:.88,refl:0,
  plights:[{x:662,y:251,r:165,c:'rgba(60,200,230,.42)'},{x:484,y:20,r:290,c:'rgba(255,165,70,.38)'}],shade:[200,'rgba(8,5,3,.55)'],
  draw(){
    const f=S.f;
    bg(f.coat?'apartment_nocoat':'apartment');
    windowRain();
    glow(662,251,80,'rgba(70,230,255,.55)',.1+.05*Math.sin(T/9)+(Math.random()<.03?.08:0));
    if(!f.gotCase&&(T/25|0)%2){circ(700,282,2.5,'#6f6');glow(700,282,12,'rgba(90,255,120,.9)',.7)}
    if(f.gotCase&&!f.photo){
      ctx.save();ctx.translate(740,277);ctx.rotate(-.08);R(-12,-8,24,15,'#d9d4c4');R(-9,-6,18,10,'#3a4d66');ctx.restore();
      glow(740,277,20,'rgba(255,255,230,.5)',.3);
    }
    glow(484,32,70,'rgba(255,240,200,.5)',.1+.03*Math.sin(T/13));
    glow(912,408,40,'rgba(255,190,110,.6)',.12+.04*Math.sin(T/17));
  },
  hs:[
    {n:'terminal',r:[612,215,100,90],wx:650,
      look:()=>me(S.f.gotCase?'My terminal. Bills, bills, and a missing girl.':'My terminal. Something is blinking. Could be work. Could be another bill.'),
      use:()=>{if(S.f.gotCase)return me('No new messages. Just the bills, glaring at me.');
        sfx('terminal');says([['term','*** MESSAGE FROM: ELIAS HART ***'],['term','Mr. Voss... my daughter Mira hasn\'t come home in three days.'],
          ['term','The police won\'t lift a finger. I\'m sending her photo to your printer.'],['term','Please. Find her.'],
          ['player','Another missing kid. Another wet night in Neo-Kowloon.']],()=>{S.f.gotCase=true});}},
    {n:'photo',r:[718,262,48,36],wx:720,show:()=>S.f.gotCase&&!S.f.photo,
      look:'The printer spat out a photo.',take:()=>{S.f.photo=true;add('photo');me('Mira Hart. Nice smile. Let\'s keep it that way.')},use:()=>{S.f.photo=true;add('photo');me('Got it.')}},
    {n:'coat',r:[792,128,52,192],wx:790,show:()=>!S.f.coat,
      look:'My lucky trench coat. Hat, too. Haven\'t had much luck lately, but still.',
      take:()=>{S.f.coat=true;add('credchip');me('Coat on, hat on. There\'s a credchip in the pocket. Twenty credits. Living large.')},
      use:()=>{S.f.coat=true;add('credchip');me('Coat on, hat on. There\'s a credchip in the pocket.')}},
    {n:'window',r:[45,85,270,165],wx:180,look:'Neo-Kowloon, 2079. It\'s always raining, and it\'s always night.',use:'It\'s painted shut. Landlord says it\'s a feature.'},
    {n:'painting',r:[395,85,100,130],wx:445,look:'A red sun over the skyline. Last time I saw the sun, it was in this frame.',take:'It\'s holding up the wall.'},
    {n:'notes',r:[512,105,46,65],wx:530,look:'Rent reminders. The landlord has started drawing little skulls on them.',take:'I\'d rather not be reminded.'},
    {n:'books',r:[595,85,150,35],wx:660,look:'Detective novels. In all of them the detective gets paid.',take:'I\'ve read them all. Twice.'},
    {n:'bed',r:[330,275,215,110],wx:440,look:'My bed. We haven\'t been seeing much of each other lately.',use:'No time to sleep. Not with a kid missing.'},
    {n:'door',r:[868,90,92,320],wx:890,look:'The front door. Three locks, none of them work.',
      exit:()=>{if(!S.f.gotCase)return me('I should check that blinking terminal first.');
        if(!S.f.coat)return me('Not going out in that rain without my coat.');go('street',70)}},
  ]};

SCENES.street={fy:462,minX:30,maxX:930,psc:1.03,tint:'rgba(14,22,34,.55)',dark:.58,refl:.16,plit:{tint:'rgba(14,22,34,.4)',dark:.76},
  lights:[[346,'rgba(150,200,255,.5)'],[622,'rgba(255,60,70,.55)'],[210,'rgba(255,170,80,.45)'],[880,'rgba(80,170,255,.35)']],
  draw(){
    const f=S.f;
    bg('street');
    cone(346,186,12,130,230,'rgba(170,215,255,.6)',.07);
    glow(346,186,46,'rgba(190,225,255,.7)',.18+.05*Math.sin(T/7));
    if(!flick(3)){ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(552,116,142,118)}
    else glow(622,180,110,'rgba(255,60,200,.6)',.07+.03*Math.sin(T/5));
    glow(137,260,22,'rgba(255,90,60,.8)',.25+.08*Math.sin(T/11));
    glow(283,260,22,'rgba(255,90,60,.8)',.25+.08*Math.cos(T/11));
    for(let i=0;i<3;i++){const t=((T+i*30)%90)/90;circ(208+Math.sin(T/20+i)*4,292-t*50,4+t*8,`rgba(220,220,230,${.16*(1-t)})`)}
    glow(780,62,80,'rgba(255,255,255,.5)',.05+.03*Math.sin(T/23));
    if(f.labOpen){circ(940,297,3,'#3f6');glow(940,297,16,'rgba(60,255,100,.9)',.6)}
    litFig(424,448,{...this,dark:(this.dark||1)*1.45},(x,y)=>RAT.ready?(ell(x-6,y-1,42,6,'rgba(0,0,0,.5)'),drawSheet(RAT,x,y,-1,96)):drawPerson(x,y,{scale:.78,face:1,coat:'#4a3b2c',legs:'#2a2420',skin:'#b08468',hair:'#8a2a22',shirt:'#6a5a40'}));
    litFig(736,455,{...this,tint:'rgba(14,22,34,.3)',dark:.88},(x,y)=>BRUTUS.ready?drawBrutus(x,y,-1,178):drawPerson(x,y,{scale:1.28,face:-1,coat:'#16161c',legs:'#121218',skin:'#7a5a48',hair:'#111',shirt:'#333',long:true}));
    if(f.ratFed){ctx.save();ctx.filter='brightness(.62) saturate(.8)';ctx.translate(372,440);ctx.scale(.5,.5);drawItem('noodles',0,0);ctx.restore()}
  },
  fg(){rain(.17,true)},
  hs:[
    {n:'keypad',r:[924,262,32,50],wx:900,look:'A keypad. Helix Corp logo, scratched off. Four digits, I\'d guess.',
      use:()=>{if(S.f.labOpen)return go('lab',90);ask('KEYPAD — ENTER CODE',4,true,v=>{
        if(v==='7319'){S.f.labOpen=true;sfx('granted');says([['sys','*BEEP* ACCESS GRANTED.'],['player','Open sesame.']],()=>go('lab',90))}
        else{sfx('denied');say('sys','*BZZT* ACCESS DENIED.')}})}},
    {n:'Rat',r:[382,352,86,96],wx:338,look:'Rat. Street informant. Knows everything, remembers it for a price.',
      talk:()=>S.dialog={who:'rat',opts:()=>[
        {t:'Seen this girl? (show photo)',show:()=>has('photo')&&!S.f.ratFed,do:()=>says([['rat','Maybe. Maybe not.'],['rat','My memory works better on a full stomach, Voss.']])},
        {t:'What\'s new on the street?',do:()=>say('rat','Helix Corp suits crawlin\' all over the Mech Lotus lately. Bad vibes. Corporate vibes.')},
        {t:'How\'s business, Rat?',do:()=>say('rat','Same as the weather. Wet and miserable.')},
        {t:'See you around.',do:()=>{S.dialog=null}}]},
      take:'He bites. I\'ve seen it.',
      items:{noodles:()=>{drop('noodles');S.f.ratFed=true;add('matchbook');S.dialog=null;says([['rat','Old Wu\'s special! You\'re a saint, Voss.'],
          ['rat','Your girl was at the Mech Lotus Tuesday. Left with some Helix egghead.'],
          ['rat','Here — a Lotus matchbook. Brutus at the door won\'t ask questions.'],['player','Thanks, Rat. Don\'t spend it all in one place.']])},
        photo:()=>S.f.ratFed?say('rat','Told ya, Voss. Mech Lotus.'):says([['rat','Pretty kid. I might\'ve seen her...'],['rat','...if I wasn\'t so hungry.']]),
        credchip:()=>say('rat','Cash? Nah. Wu won\'t take my credit anymore. Get me some noodles.')}},
    {n:'Old Wu',r:[130,190,165,215],wx:300,look:'Old Wu\'s noodle cart. Been here longer than the rain.',
      talk:()=>say('wu',S.f.noodles?'Enjoy noodles, detective!':'Noodles! Five credit! Best in sector!'),
      use:'I should pay first.',take:'Wu has a cleaver. I have manners.',
      items:{credchip:()=>{if(S.f.noodles)return say('wu','One bowl, one customer. Wu has rules.');S.f.noodles=true;add('noodles');
          says([['wu','Five credit! Enjoy!'],['player','Fifteen credits left. Living the dream.']])},
        photo:()=>say('wu','Pretty girl. Wu not see. Ask Rat — Rat see everything.')}},
    {n:'Brutus',r:[708,282,58,175],wx:680,look:'Brutus. Four hundred pounds of "no."',
      talk:()=>say('brutus',S.f.barOpen?'Go on in, member.':'Members only, pal.'),
      items:{matchbook:()=>{S.f.barOpen=true;says([['brutus','...A Lotus matchbook. Huh.'],['brutus','Go on in, member.']])},
        credchip:()=>say('brutus','Fifteen credits? You tryin\' to bribe me or insult me?'),
        photo:()=>say('brutus','Never seen her. Members only.')}},
    {n:'Mech Lotus',r:[552,116,142,270],wx:620,look:'The Mech Lotus. The sign\'s been on the fritz for years. Everybody still knows where it is.',
      exit:()=>{if(!S.f.barOpen)return say('brutus','Hey! Members only, pal.');go('bar',900)}},
    {n:'terminal',r:[766,262,26,64],wx:760,look:'A public data terminal. Mostly ads, partly surveillance.',use:'It wants a Helix citizen ID. I have a library card.'},
    {n:'dumpster',r:[345,305,130,85],wx:330,look:'A dumpster. Smells like the rest of the sector, only more honest.',take:'Not even on my worst day.'},
    {n:'steel door',r:[830,190,92,205],wx:870,look:'A steel door in the alley. Hazard stripes. Very inviting.',
      exit:()=>{if(S.f.labOpen)return go('lab',90);me('Locked tight. That keypad must open it.')}},
    {n:'apartment',r:[10,170,78,230],wx:60,look:'My building. Home sweet damp home.',exit:()=>go('apartment',880)},
  ]};

const SLP={ah:160,sh:140,sx:-4,sy:8};
function drawSloane(x,y,awake){
  if(awake&&SLOANE.ready){ell(x-4,y,34,6,'rgba(0,0,0,.45)');drawSheet(SLOANE,x,y,1,SLP.ah);return}
  if(!awake&&SLEEP.ready){ell(x+SLP.sx-6,y+SLP.sy,30,5,'rgba(0,0,0,.4)');drawSheet(SLEEP,x+SLP.sx,y+SLP.sy,1,SLP.sh);return}
  const suit='#23262f',coat='#8a8f99',skin='#b8957a',hair='#6e6e76',br=Math.sin(T/28)*1.2;
  if(awake){
    R(x-18,y-50,28,12,suit);R(x-18,y-40,8,40,suit);R(x-22,y-4,14,5,'#111');
    poly([x+10,y-50,x-6,y-50,x-8,y-104,x+10,y-104],suit);
    poly([x-8,y-104,x-2,y-104,x-4,y-58,x-8,y-58],coat);
    R(x-32,y-96,30,8,suit);circ(x-33,y-92,4,skin);
    R(x-4,y-112,7,8,skin);circ(x+1,y-118,9,skin);
    ctx.fillStyle=hair;ctx.beginPath();ctx.arc(x+2,y-120,9.5,Math.PI*.9,Math.PI*2.1);ctx.fill();
    R(x-8,y-120,6,2.5,'#111');R(x-9,y-115,5,1.5,'rgba(80,30,20,.6)');
  }else{
    // slumped forward over the table, head on folded arms
    poly([x+18,y-58,x+24,y-30,x+6,y-30,x+2,y-58],coat);
    poly([x+18,y-58,x-16,y-58,x-16,y-44,x+18,y-42],suit);
    R(x-24,y-50,11,46,suit);ell(x-22,y-3,10,4,'#111');
    poly([x+20,y-60,x-2,y-60,x-40,y-96+br,x-10,y-112+br],suit);
    poly([x-2,y-60,x+6,y-60,x-22,y-104+br,x-30,y-100+br],coat);
    ell(x-46,y-97+br,26,8,suit);circ(x-66,y-96+br,4,skin);
    circ(x-40,y-108+br,10,skin);
    ctx.fillStyle=hair;ctx.beginPath();ctx.arc(x-38,y-110+br,10.5,Math.PI*1.0,Math.PI*2.15);ctx.fill();
  }
}

SCENES.bar={fy:454,minX:40,maxX:925,psc:1.45,tint:'rgba(30,8,28,.34)',dark:.8,refl:.14,
  // point lights matching the painting: teal spot over the booth table, back-bar neon, jukebox, pink floor wash by the counter
  plights:[{x:160,y:250,r:140,c:'rgba(70,220,200,.26)'},{x:484,y:110,r:260,c:'rgba(255,70,200,.34)'},{x:795,y:330,r:200,c:'rgba(255,160,80,.30)'},{x:312,y:420,r:130,c:'rgba(255,60,180,.2)'}],
  shade:[150,'rgba(8,3,10,.5)'],
  draw(){
    const f=S.f;
    bg('bar');this.plights[2].c=music?`rgba(255,160,80,${(.38+.12*Math.sin(T/5)).toFixed(3)})`:'rgba(255,160,80,.22)';
    if(music&&BG.bar_on){if(!BG.barjk){const c=document.createElement('canvas');c.width=W;c.height=SH;const g=c.getContext('2d');
      g.drawImage(BG.bar_on,0,0,W,SH);g.globalCompositeOperation='destination-in';const gr=g.createLinearGradient(700,0,736,0);
      gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,W,SH);BG.barjk=c}
      ctx.save();ctx.globalAlpha=.8+.2*Math.sin(T/6);ctx.drawImage(BG.barjk,0,0);ctx.restore()}
    glow(484,80,150,'rgba(255,60,200,.5)',.08+.04*Math.sin(T/10));
    ctx.save();ctx.beginPath();ctx.rect(0,0,W,272);ctx.clip();
    litFig(500,318,this,(x,y)=>LENA.ready?drawSheet(LENA,x,y,1,150):drawPerson(x,y-12,{scale:1,face:1,coat:'#2c2236',legs:'#222',skin:'#c99a80',hair:'#c0408f',longHair:true,shirt:'#a8a0b0'}));ctx.restore();
    cone(157,70,12,150,270,'rgba(90,220,200,.5)',.05+.02*Math.sin(T/19));
    if(music){const p=.5+.5*Math.sin(T/5);
      glow(795,330,60,'rgba(255,170,80,.9)',.1+.1*p);glow(795,225,30,'rgba(120,255,220,.9)',.1+.1*p);
      glow(795,410,90,'rgba(255,150,80,.7)',.06+.05*p)}
    litFig(SLOANE.ready?222:212,392,{...this,tint:SLOANE.ready?'rgba(30,10,30,.42)':'rgba(22,6,20,.66)',dark:SLOANE.ready?(f.sloaneAwake?.85:.74):.58},(x,y)=>drawSloane(x,y,f.sloaneAwake));
    if(!f.sloaneAwake){const t=(T%120)/120;txt('z',(SLOANE.ready?192:172)+t*14,(SLOANE.ready?262:262)-t*30,10+t*6,`rgba(200,220,255,${.6*(1-t)})`)}
  },
  hs:[
    {n:'Lena',r:[470,182,64,90],wx:500,look:'Lena. Best bartender in the sector. Worst taste in men. She dated me once.',
      talk:()=>S.dialog={who:'lena',opts:()=>[
        {t:'Seen this girl? (show photo)',show:()=>has('photo'),do:()=>{S.f.knowsSloane=true;says([['lena','Mira? Sweet kid. Way too young for this place.'],
          ['lena','She left Tuesday with him — Dr. Sloane, Helix Corp.'],['lena','He\'s been snoring in that booth since noon.']])}},
        {t:'Can I get a glass of water?',show:()=>!has('water')&&!S.f.sloaneAwake,do:()=>{add('water');say('lena','Water. Big spender. On the house, Jack.')}},
        {t:'Whiskey. Neat.',do:()=>say('lena','Not while you\'re on a case. I know that look.')},
        {t:'Tell me about Helix Corp.',do:()=>say('lena','They own half the city and rent out the other half. Their scientists drink here. Badly.')},
        {t:'See you, Lena.',do:()=>{S.dialog=null}}]},
      items:{photo:()=>{S.f.knowsSloane=true;says([['lena','Mira? She left Tuesday with Dr. Sloane.'],['lena','Helix guy. Snoring in the booth.']])},
        credchip:()=>say('lena','Put that away. Your money\'s no good here. Mostly because you don\'t have any.')}},
    {n:'bottles',r:[316,92,377,135],wx:400,look:'Bottles. Most of them lying about what\'s inside.',take:'Lena would break my arm. Lovingly.'},
    {n:'Dr. Sloane',r:[158,236,124,154],wx:300,
      look:()=>me(S.f.sloaneAwake?'Sloane. Pale as his lab coat.':'A lab coat under a cheap suit. Helix ID badge. Dead to the world.'),
      talk:()=>S.f.sloaneAwake?say('sloane','Please... just get her out of there.'):says([['player','Hey. Wake up.'],['sloane','Zzzz... five more minutes, mother...']]),
      take:'Pick a scientist\'s pocket? Tempting. But he\'s lying on everything worth taking.',
      items:{water:()=>{drop('water');sfx('splash');S.f.sloaneAwake=true;S.f.knowsCode=true;says([
        ['player','Rise and shine, doc.'],['sloane','GAH! Wh-who are you?!'],['player','Mira Hart. Where is she?'],
        ['sloane','I... I never wanted this. Project Nightingale needed a subject...'],
        ['sloane','She\'s in the old lab. The steel door in the alley. Code is 7-3-1-9.'],
        ['sloane','The pod console uses her pet name as the password. They thought it was funny.'],
        ['player','Funny. I\'ll laugh later.']])},
        photo:()=>S.f.sloaneAwake?say('sloane','Yes, that\'s her. The lab — 7319.'):say('sloane','Zzzz...')}},
    {n:'jukebox',r:[743,196,105,181],wx:715,look:'A jukebox. Plays three songs, all of them sad.',
      use:()=>me(toggleMusic()?'A synthwave ballad crackles to life.':'Silence. Better for thinking.')},
    {n:'exit',r:[878,115,78,255],wx:905,look:'Back to the rain.',exit:()=>go('street',620)},
  ]};

SCENES.lab={fy:460,minX:40,maxX:820,psc:1.2,tint:'rgba(6,34,48,.42)',dark:.78,refl:.18,
  lights:[[488,'rgba(80,220,255,.65)'],[710,'rgba(80,200,255,.4)'],[74,'rgba(255,50,50,.35)']],
  draw(){
    const open=S.f.podOpen;
    bg(open?'lab_off':'lab');
    if(!open){
      glow(488,240,180,'rgba(60,220,255,.6)',.06+.04*Math.sin(T/14));
      litFig(488,362+Math.sin(T/40)*3,{...this,tint:'rgba(40,200,240,.3)',dark:.98},(x,y)=>MIRAF.ready?(ctx.globalAlpha=.9,ctx.drawImage(MIRAF.img,x-MIRAF.img.width*.25,y-170,MIRAF.img.width*.5,170),ctx.globalAlpha=1):MIRA.ready?(ctx.globalAlpha=.85,drawSheet(MIRA,x,y,1,165),ctx.globalAlpha=1):drawPerson(x,y,{scale:1.05,face:1,alpha:.8,coat:'#d8e4ea',legs:'#c8d4da',skin:'#d9b9a4',hair:'#2a1a14',longHair:true,shirt:'#e8eef2'}));
      for(let i=0;i<26;i++){const sp=.45+(i%5)*.12,t=((T*sp+i*41)%260)/260,bx=430+((i*53)%118)+Math.sin(T/13+i*1.7)*(2+t*3);
        circ(bx,368-t*262,.8+(i%4)*.7,`rgba(210,250,255,${.55*Math.min(1,t*6)*(1-t)})`)}
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let i=0;i<5;i++){const cx=488+Math.sin(T/37+i*1.3)*90,cy=438+Math.cos(T/29+i)*14;ctx.globalAlpha=.05;
        ctx.fillStyle='rgb(60,200,230)';ctx.beginPath();ctx.ellipse(cx,cy,40,6,0,0,7);ctx.fill()}
      ctx.restore();
    }else{const mf=S.p.x>540?1:-1;if(Math.abs(S.p.tx-S.p.x)<1)S.p.face=S.p.x<540?1:-1;
      litFig(540,455,{...this,dark:.9},(x,y)=>MIRA.ready?(ell(x,y,24,5,'rgba(0,0,0,.45)'),drawSheet(MIRA,x,y,mf,170)):drawPerson(x,y,{scale:1.05,face:-mf,coat:'#d8e4ea',legs:'#c8d4da',skin:'#d9b9a4',hair:'#2a1a14',longHair:true,shirt:'#e8eef2'}))}
    glow(710,300,55,'rgba(80,220,255,.6)',.06+.04*Math.sin(T/6));
    for(let i=0;i<12;i++)if(((T/10|0)+i*7)%9===0)circ(850+(i*23)%80,128+i*20,1.6,'#bfe');
    glow(74,128,26,'rgba(255,40,40,.9)',(T/30|0)%2?.5:.12);
  },
  hs:[
    {n:'stasis pod',r:[410,90,160,300],wx:380,show:()=>!S.f.podOpen,
      look:'Mira. Breathing, barely. Sealed in like a specimen.',use:'Sealed tight. The console must control it.',take:'I\'m strong, but not "carry a stasis pod" strong.',
      talk:()=>me('Mira? Hang on, kid. I\'m getting you out.')},
    {n:'console',r:[646,205,124,189],wx:620,look:'Helix pod console. "PASSWORD HINT: SUBJECT PET NAME."',
      use:()=>{if(S.f.podOpen)return;ask('POD CONSOLE — PASSWORD',12,false,v=>{
        if(v.toUpperCase()==='BIRDIE'){S.f.podOpen=true;sfx('granted');sfx('pod');says([['sys','PASSWORD ACCEPTED. RELEASING SUBJECT.'],['player','The pod hisses open...'],
          ['mira','...Dad? Who... who are you?'],['player','Name\'s Voss. Your father sent me.'],['player','Let\'s get you home, Birdie.']],()=>{S.mode='end';if(music)toggleMusic();NA.setScene('end');sfx('success')})}
        else{sfx('denied');say('sys','INVALID PASSWORD.')}})},
      items:{photo:()=>me('The back of the photo... "your Birdie." Might be worth a try on the console.')}},
    {n:'journal',r:[205,255,105,52],wx:260,look:'A lab journal. Margin note: "Subject only responds to her pet name. Cute." Sloppy.',take:'Helix will have backups. And lawyers.'},
    {n:'vitals',r:[187,121,147,94],wx:260,look:'Vitals monitor. SUBJECT: NIGHTINGALE. Heartbeat\'s weak, but steady.',take:'It\'s bolted to the wall. Like everything Helix owns.'},
    {n:'servers',r:[827,108,121,270],wx:800,look:'Helix server racks. Blinking like they know something I don\'t.',take:'Too heavy. And probably full of lawsuits.'},
    {n:'exit',r:[20,130,112,270],wx:90,look:'The way out.',exit:()=>go('street',870)},
  ]};


// Apartment window: rain behind glass, beads and running rivulets on the panes
const WPANES=[[55,92,127,56],[187,92,130,56],[55,155,127,91],[187,155,130,91]];
const WBEADS=[...Array(170)].map(()=>({x:55+Math.random()*262,y:92+Math.random()*154,r:.5+Math.random()*Math.random()*2.2}));
const WRIV=[...Array(16)].map(()=>({x:55+Math.random()*262,y:92+Math.random()*154,v:.2+Math.random()*.6,r:1.1+Math.random()*.9,tr:14+Math.random()*30,p:Math.random()*9}));
function windowRain(){
  ctx.save();ctx.beginPath();for(const p of WPANES)ctx.rect(p[0],p[1],p[2],p[3]);ctx.clip();
  // distant rain falling beyond the glass
  ctx.lineCap='round';
  for(let i=0;i<90;i++){const z=.5+(i%5)/8,sp=4+z*5,len=7+z*9;
    const x=50+((i*61.7+T*.9)%275),y=80+((T*sp+i*47.3)%190);
    ctx.strokeStyle=`rgba(185,215,255,${.16+z*.28})`;ctx.lineWidth=z>.9?1.2:.8;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-len*.22,y+len);ctx.stroke()}
  // glass sheen
  const g=ctx.createLinearGradient(55,92,317,246);g.addColorStop(0,'rgba(160,210,255,.07)');g.addColorStop(.45,'rgba(160,210,255,0)');g.addColorStop(.6,'rgba(160,210,255,.05)');g.addColorStop(1,'rgba(160,210,255,0)');
  ctx.fillStyle=g;ctx.fillRect(55,92,262,154);
  // static droplets on the glass
  for(const b of WBEADS){circ(b.x,b.y,b.r,'rgba(10,20,30,.35)');circ(b.x,b.y-.3,b.r*.85,'rgba(170,215,255,.22)');if(b.r>.9)circ(b.x-b.r*.35,b.y-b.r*.4,Math.max(.5,b.r*.35),'rgba(235,248,255,.7)')}
  // rivulets sliding down with a wet trail
  for(const d of WRIV){d.y+=d.v*(.6+.6*Math.abs(Math.sin(T*.03+d.p)));d.x+=Math.sin(T*.05+d.p)*.12;
    if(d.y>256){d.y=86;d.x=55+Math.random()*262;d.v=.2+Math.random()*.6}
    const tg=ctx.createLinearGradient(0,d.y-d.tr,0,d.y);tg.addColorStop(0,'rgba(170,215,255,0)');tg.addColorStop(1,'rgba(190,225,255,.38)');
    ctx.strokeStyle=tg;ctx.lineWidth=d.r*.9;ctx.beginPath();ctx.moveTo(d.x-Math.sin(d.p)*2,d.y-d.tr);ctx.lineTo(d.x,d.y);ctx.stroke();
    circ(d.x,d.y,d.r*1.25,'rgba(10,20,30,.4)');circ(d.x,d.y-.3,d.r,'rgba(190,230,255,.45)');circ(d.x-d.r*.35,d.y-d.r*.45,d.r*.4,'rgba(255,255,255,.85)')}
  ctx.restore()}

