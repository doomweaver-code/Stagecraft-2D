'use strict';
// This standalone study shares the public Neon Rain artwork. It has no puzzle scripts.
function barShapes(){
 const areas=[];
 const shape=(t,name,p,layer=1,base='')=>areas.push({t,name,p,layer,base});
 shape('floor','Dance floor',[4,376,741,370,877,363,958,371,958,480,4,480]);
 shape('block','Table foot',[138,385,181,385,181,396,138,396]);
 shape('block','Counter footprint',[300,368,710,368,710,378,300,378]);
 shape('block','Jukebox base',[744,363,846,363,846,379,744,379]);
 for(const x of [348,448,550,651]){
   shape('block','Stool '+x,[x-19,389,x+19,389,x+19,400,x-19,400]);
   shape('mask','Stool '+x,[x-18,364,x+17,364,x+19,376,x+6,380,x+6,390,x+20,393,x+17,400,x-17,400,x-21,393,x-6,390,x-6,380,x-20,377],1,400);
 }
 shape('mask','Table',[99,315,226,315,224,324,169,326,169,386,182,391,178,396,137,396,138,390,154,386,154,326,99,323],1,396);
 shape('mask','Jukebox',[744,378,744,244,755,217,773,203,797,197,821,204,838,222,846,248,846,378],2,378);
 shape('mask','Counter',[294,271,718,271,718,278,710,283,710,375,300,375,300,282,294,279],3,375);
 const spots=[['Booth',30,320,242,58],['Bottles',320,89,372,136],['Counter',300,273,410,85],['Jukebox',744,197,102,181],['Exit',879,136,79,237]];
 return {walk:areas,hotspots:spots.map(([name,...r])=>({name,r}))};
}
function buildBarStudy(){
 const project=buildStarter('Mech Lotus · Layer study'),room=barShapes();
 Object.assign(project.meta,{startX:500,startY:442});
 const bg=neonRainExample.assets[neonRainExample.neonRain.assets['bg/bar.jpg']];
 project.assets[bg.id]={...bg,w:960,h:480};
 Object.assign(project.sheets[0].nodes[0].data,{name:'Mech Lotus',key:'bar',bg:bg.id,persp:true,depth:[370,.88,475,1.3],
   walk:room.walk.map(a=>({...newArea(a.t,a.p,a.layer),...a})),
   hotspots:room.hotspots.map(h=>newHotspot('prop',{...h,look:[{text:h.name+' at the Mech Lotus.',acts:[],cond:[]}]}))});
 return project;
}
