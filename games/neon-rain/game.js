// Neon Rain: speakers (SPK) and the GAME hooks the engine calls.

const SPK={
  player:{n:'Jack',c:'#fff',pos:()=>({x:S.p.x,y:SCN().fy-160*(SCN().psc||1)})},
  term:{n:'Terminal',c:'#6f6',pos:()=>({x:662,y:195})},
  wu:{n:'Old Wu',c:'#fd6',pos:()=>({x:210,y:215})},
  rat:{n:'Rat',c:'#9f9',pos:()=>({x:425,y:325})},
  brutus:{n:'Brutus',c:'#f88',pos:()=>({x:727,y:262})},
  lena:{n:'Lena',c:'#f8f',pos:()=>({x:500,y:192})},
  sloane:{n:'Dr. Sloane',c:'#8ef',pos:()=>({x:205,y:232})},
  mira:{n:'Mira',c:'#ffb',pos:()=>({x:483,y:215})},
  sys:{n:'System',c:'#6ef',pos:()=>({x:700,y:190})},
};

const GAME={
  id:'nr',
  title:{en:'Neon Rain — A Jack Voss Mystery',sv:'Neon Rain — Ett Jack Voss-mysterium'},
  city:'NEO-KOWLOON',
  boot:{scene:'street',x:300},
  start(){go('apartment',480);S.fade=1;
    says([['player','Jack Voss, private eye. Business is slow, rent is due.'],['player','My terminal\'s blinking. Maybe my luck is changing.']])},
  walkPhase(sp){return(S.f.coat?JACK.ready:JACK.ready2)?sp*2*Math.PI/(JACK.stride*(SCN().psc||1)):.3},
  drawPlayer(p,s){const f=S.f;
    const po=f.coat?{coat:'#7a6244',long:true,belt:'#4a3a28',hat:'#3b3026',shirt:'#ddd',skin:'#d9a77c',face:p.face,walk:p.walk}
      :{coat:'#bcb7a8',shirt:'#8a2a2a',skin:'#d9a77c',hair:'#2a1a10',face:p.face,walk:p.walk};
    po.scale=s.psc||1;
    litFig(p.x,s.fy,s.plit?{...s,...s.plit}:s,(x,y)=>(f.coat?JACK.ready:JACK.ready2)?drawJack(x,y,jackFrame(p),p.face,po.scale,!f.coat):drawPerson(x,y,po),s.refl)},
};