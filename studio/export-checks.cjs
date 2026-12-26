// Run from the Stagecraft root with node studio/export-checks.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const source=['util','model','scan','starter','export'].map(n=>fs.readFileSync(path.join(__dirname,'js',n+'.js'),'utf8')).join('\n')
const api=Function(source+`\nreturn {
 starter:buildStarter,
 compile(p){ P=p; const c=compileProject('files');return {folder:Export.folder(),entries:Export.list(c),preview:compileProject('play').code} }
}`)()
const base=JSON.parse(fs.readFileSync(path.join(__dirname,'../games/starter/starter.pcproj.json'),'utf8'))
for(const p of [base,api.starter('Midnight Train'),api.starter("Åsa's Room")]){
 const world=p.sheets.find(s=>s.board==='world')
 const scene=world.nodes.find(n=>n.kind==='scene')
 const second=structuredClone(scene)
 second.id='secondScene';second.data.key='second';second.data.name='A different room';world.nodes.push(second)
 for(const [index,n] of [scene,second].entries()){
 const id='picture'+index+'1234'
 n.data.bg=id
 p.assets[id]={id,type:'bg',name:'Floor.png',data:'data:image/png;base64,'+Buffer.from('fixture'+index).toString('base64')}
 }
 const {folder,entries,preview}=api.compile(p)
 const file=name=>entries.find(f=>f.path===name).data
 const code=file('content.js')
 new Function(code);new Function(preview)
 assert(code.includes('../games/'+folder+'/assets/'),folder)
 assert(code.includes('id:'+JSON.stringify(p.meta.id)))
 assert.equal(new Set(entries.map(f=>f.path)).size,entries.length)
 assert.deepEqual(JSON.parse(file('game.json')).scripts,['content.js'])
 for(const a of Object.values(p.assets)){
 const f=entries.find(x=>x.data===a.data)
 assert(f&&f.path.startsWith('assets/')&&code.includes(f.path.slice(7)))
 assert(preview.includes(a.data))
 }
 const reopened=JSON.parse(file(folder+'.pcproj.json'))
 assert.deepEqual(api.compile(reopened).entries,entries)
 console.log(folder,'round trip passed')
}
