function buildStarter(title='First Light'){
 const p=newProject()
 const add=(board,kind,data)=>{
  const n={id:uid('n'),kind,x:80,y:90,data:{...KINDS[kind].init(),...data}}
  p.sheets.find(s=>s.board===board).nodes.push(n)
  return n
 }
 add('cast','character',{name:'Traveller',key:'traveller',isPlayer:true,height:155,color:'#ffca77'})
 const scene=add('world','scene',{name:'Waiting room',key:'waiting',color:'#243748'})
 Object.assign(p.meta,{title,id:(slug(title)||'adventure')+'-'+uid('g').slice(-6),startScene:scene.id,startX:480})
 return p
}
