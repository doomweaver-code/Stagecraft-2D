// Engine: procedural night city. cityModel(opts) builds a data model (layered towers, windows, neon signs, beacons);
// drawCity(model) renders it with depth haze, out-of-focus far layers, windows switching on/off, flickering neon,
// rain and a wet-street reflection. Static geometry is baked once; lights are animated every frame.
function hexA(c,a){const n=parseInt(c.slice(1),16),l=c.length===4;
  const r=l?((n>>8)&15)*17:(n>>16)&255,g=l?((n>>4)&15)*17:(n>>8)&255,b=l?(n&15)*17:n&255;return`rgba(${r},${g},${b},${a})`}
const BOKEH={};
function bokeh(c,r){const k=c+r;if(BOKEH[k])return BOKEH[k];const s=document.createElement('canvas'),d=Math.ceil(r*2)+2;s.width=s.height=d;
  const g=s.getContext('2d'),gr=g.createRadialGradient(d/2,d/2,0,d/2,d/2,r);
  gr.addColorStop(0,hexA(c,1));gr.addColorStop(.45,hexA(c,.75));gr.addColorStop(.8,hexA(c,.22));gr.addColorStop(1,hexA(c,0));
  g.fillStyle=gr;g.fillRect(0,0,d,d);return BOKEH[k]=s}

// opts: {seed, ground, sky:[top,mid,horizon], haze:'r,g,b', windows:[[color,weight]...], layers:[{base,h:[min,max],w:[min,max],
//   gap, gx, gy, dens, col, blur, wa, ant}], signs:[{layer,at,text,c,size,vertical}], toggle (window switches per second)}
function cityModel(o){
  const r=rng(o.seed||11),pal=o.windows||[['#ffcf7a',5],['#ffb35c',3],['#fff0c8',2],['#7fe8ff',1.4],['#ff6fb8',.6]];
  const tot=pal.reduce((a,p)=>a+p[1],0),pickC=()=>{let v=r()*tot;for(const p of pal)if((v-=p[1])<=0)return p[0];return pal[0][0]};
  const layers=o.layers.map(ly=>{const bs=[];let x=-20-r()*30;
    while(x<W+20){const w=ly.w[0]+r()*(ly.w[1]-ly.w[0]),h=ly.h[0]+r()*(ly.h[1]-ly.h[0]),top=ly.base-h;
      const b={x,w,top,base:ly.base,crown:r()<.4?{w:w*(.45+r()*.3),h:8+r()*26}:null,ant:r()<(ly.ant||0)?14+r()*40:0,ph:r()*80|0,wins:[]};
      const cols=Math.max(1,Math.floor((w-8)/ly.gx)),rows=Math.floor((h-14)/ly.gy),ox=x+(w-cols*ly.gx)/2+ly.gx*.2;
      for(let j=0;j<rows;j++){const fl=r(),dens=ly.dens*(fl<.25?.25:fl>.85?2:1);
        for(let i=0;i<cols;i++)if(r()<dens){const k=r();
          b.wins.push({x:ox+i*ly.gx,y:top+10+j*ly.gy,w:ly.gx*.55,h:ly.gy*.55,c:k<.05?'#8fd8ff':pickC(),on:r()<.82,a:0,k:k<.05?1:k<.08?2:0,s:r()*100})}}
      for(const wi of b.wins)wi.a=wi.on?1:0;
      bs.push(b);x+=w+r()*(ly.gap||0)}
    return{...ly,bs,cv:null}});
  const signs=(o.signs||[]).map(s=>{const L=layers[s.layer],tx=s.at*W,b=L.bs.find(b=>tx>=b.x&&tx<b.x+b.w)||L.bs[0];
    return{...s,b,x:b.x+b.w/2,y:b.top+(s.vertical?18:22)+(s.dy||0),ph:r()*100}});
  const drops=[...Array(o.drops||220)].map(()=>({x:r()*W,y:r()*H,z:.35+r()*.9}));
  const ripples=[...Array(26)].map(()=>({x:r()*W,y:(o.ground||430)+8+r()*(H-(o.ground||430)-10),p:r()*40}));
  return{o,layers,signs,drops,ripples,wins:layers.flatMap((L,li)=>L.bs.flatMap(b=>b.wins.map(w=>(w.L=li,w)))),cv:null,rc:null}}

function bakeCity(m){const o=m.o,g0=o.ground||430;
  const sk=document.createElement('canvas');sk.width=W;sk.height=g0;const g=sk.getContext('2d');
  const s=g.createLinearGradient(0,0,0,g0);s.addColorStop(0,o.sky[0]);s.addColorStop(.6,o.sky[1]);s.addColorStop(1,o.sky[2]);g.fillStyle=s;g.fillRect(0,0,W,g0);
  // low cloud deck lit from below by the city
  for(let i=0;i<14;i++){const x=(i*173)%W,y=40+(i*37)%120,gr=g.createRadialGradient(x,y,0,x,y,180);gr.addColorStop(0,`rgba(${o.haze},.10)`);gr.addColorStop(1,`rgba(${o.haze},0)`);g.fillStyle=gr;g.fillRect(x-180,y-180,360,360)}
  m.sky=sk;
  for(const L of m.layers){const c=document.createElement('canvas');c.width=W;c.height=g0;const t=document.createElement('canvas');t.width=W;t.height=g0;const tg=t.getContext('2d');
    for(const b of L.bs){tg.fillStyle=L.col;tg.fillRect(b.x,b.top,b.w,b.base-b.top);
      if(b.crown)tg.fillRect(b.x+(b.w-b.crown.w)/2,b.top-b.crown.h,b.crown.w,b.crown.h);
      if(b.ant)tg.fillRect(b.x+b.w/2-.8,b.top-(b.crown?b.crown.h:0)-b.ant,1.6,b.ant);
      tg.fillStyle='rgba(120,170,180,.06)';tg.fillRect(b.x,b.top,2,b.base-b.top);tg.fillStyle='rgba(0,0,0,.25)';tg.fillRect(b.x+b.w-3,b.top,3,b.base-b.top)}
    // haze rising from the street in front of this layer
    tg.globalCompositeOperation='source-atop';const hz=tg.createLinearGradient(0,L.base-170,0,L.base);hz.addColorStop(0,`rgba(${o.haze},0)`);hz.addColorStop(1,`rgba(${o.haze},${L.hz??.18})`);tg.fillStyle=hz;tg.fillRect(0,0,W,g0);
    const cg=c.getContext('2d');if(L.blur)cg.filter=`blur(${L.blur}px)`;cg.drawImage(t,0,0);L.cv=c}
  m.cv=document.createElement('canvas');m.cv.width=W;m.cv.height=g0;m.rc=m.cv.getContext('2d')}

function drawCity(m){
  if(!m.cv)bakeCity(m);const o=m.o,g0=o.ground||430,c=m.rc,main=ctx;
  // switch a few windows on/off (people coming home, going to bed); fade them like real lights
  const n=m.wins.length,tg=(o.toggle||4)/60;for(let i=0;i<3;i++)if(Math.random()<tg/3){const w=m.wins[Math.random()*n|0];w.on=!w.on}
  ctx=c;ctx.globalAlpha=1;ctx.filter='none';ctx.drawImage(m.sky,0,0);
  m.layers.forEach((L,li)=>{ctx.drawImage(L.cv,0,0);
    for(const b of L.bs){
      for(const w of b.wins){w.a+=((w.on?1:0)-w.a)*.08;let a=w.a;if(a<.02)continue;
        if(w.k===1)a*=.55+.45*Math.abs(Math.sin(T*.07+w.s)*Math.sin(T*.023+w.s*2));          // TV glow
        else if(w.k===2&&((T+w.s*7|0)%97<6||(T+w.s|0)%41===0))a*=.15;                         // dying fluorescent
        a*=L.wa;
        if(L.blur>.8){const s=bokeh(w.c,Math.max(w.w,w.h)*.9+L.blur);ctx.globalAlpha=a;ctx.drawImage(s,w.x+w.w/2-s.width/2,w.y+w.h/2-s.height/2)}
        else{ctx.globalAlpha=a;R(w.x,w.y,w.w,w.h,w.c);ctx.globalAlpha=a*.25;const s=bokeh(w.c,w.w*1.6);ctx.drawImage(s,w.x+w.w/2-s.width/2,w.y+w.h/2-s.height/2)}}
      if(b.ant&&((T+b.ph)/34|0)%2===0){const y=b.top-(b.crown?b.crown.h:0)-b.ant,s=bokeh('#ff3048',3+L.blur*1.5);ctx.globalAlpha=.9;ctx.drawImage(s,b.x+b.w/2-s.width/2,y-s.height/2)}}
    ctx.globalAlpha=1;
    for(const s of m.signs)if(s.layer===li){const on=flick(s.ph|0)?(.85+.15*Math.sin(T*.2+s.ph)):.12;
      ctx.save();if(L.blur)ctx.filter=`blur(${L.blur*.6}px)`;ctx.globalAlpha=on;ctx.font=`bold ${s.size}px ${o.font||'"Arial Narrow",Impact,sans-serif'}`;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.shadowColor=s.c;ctx.shadowBlur=s.size*.8;ctx.fillStyle=s.c;
      if(s.vertical)[...s.text].forEach((ch,i)=>ctx.fillText(ch,s.x,s.y+i*s.size*.95));else ctx.fillText(s.text,s.x,s.y);
      ctx.shadowBlur=0;ctx.globalAlpha=on*.7;ctx.fillStyle='#fff';if(s.vertical)[...s.text].forEach((ch,i)=>ctx.fillText(ch,s.x,s.y+i*s.size*.95));else ctx.fillText(s.text,s.x,s.y);
      ctx.restore();ctx.globalAlpha=on*.18;const gl=bokeh(s.c,s.size*2.4);ctx.drawImage(gl,s.x-gl.width/2,s.y-gl.height/2+(s.vertical?s.text.length*s.size*.45:0));ctx.globalAlpha=1}});
  ctx=main;
  ctx.drawImage(m.cv,0,0);
  // wet street: dark asphalt + blurred, rippling reflection of the skyline
  gradR(0,g0,W,H-g0,o.street?o.street[0]:'#0a1216',o.street?o.street[1]:'#030507');
  ctx.save();ctx.globalAlpha=.42;ctx.filter='blur(2.5px)';
  for(let y=0;y<H-g0;y+=6){const sx=Math.sin(T*.05+y*.21)*2.5*(y/(H-g0)+.3);ctx.drawImage(m.cv,0,g0-1-y/1.15-6,W,6,sx,g0+y,W,6)}
  ctx.restore();
  for(let k=0;k<10;k++)R(0,g0+6+k*((H-g0)/10)+Math.sin(T*.04+k)*2,W,1.5,'rgba(0,0,0,.35)');
  // rain (parallax: far drops thin and slow) + splashes
  ctx.save();ctx.lineCap='round';
  for(const d of m.drops){d.y+=6+d.z*9;d.x-=.8*d.z;if(d.y>H){d.y=-20;d.x=Math.random()*(W+40)}
    ctx.strokeStyle=`rgba(180,215,235,${(.12+.3*d.z)*(o.rain??1)})`;ctx.lineWidth=d.z>1?1.3:.8;ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-1.6*d.z,d.y+14*d.z);ctx.stroke()}
  for(const rp of m.ripples){const t=((T+rp.p)%34)/34;ctx.strokeStyle=`rgba(190,225,240,${(1-t)*.4})`;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(rp.x,rp.y,2+t*13,.6+t*2.6,0,0,7);ctx.stroke()}
  ctx.restore();
}
