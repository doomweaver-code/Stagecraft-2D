// Verify the shipped mapping and a visual edit in preview and export.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
const js = ['util','model','scan','neon-rain','export'].map(n=>read('studio/js/'+n+'.js')).join('\n')
const sample = Function('window',read('games/neon-rain/example.js')+'\nreturn window.neonRainExample')({})
const compile = Function(js+`\nreturn project=>{
  P=project
  const c=compileProject('files')
  return {preview:compileProject('play').code,entries:Export.list(c),index:scanProject()}
}`)()
const rooms = sample.sheets.find(s=>s.board==='world').nodes
assert.deepEqual(rooms.map(n=>n.data.hotspots.length),[9,9,5,6])
const windowHotspot = rooms[0].data.hotspots.find(h=>h.name==='window')
windowHotspot.look[0].text = 'Changed from Studio'
const {preview,entries,index} = compile(sample)
assert.equal(index.items.item_credchip.gives[0].nav.hs,'apartment_2')
assert.equal(entries.filter(e=>e.path.startsWith('assets/')).length,21)
assert.equal(new Set(entries.map(e=>e.path)).size,entries.length)
const file = name=>entries.find(e=>e.path===name).data
for(const code of [file('content.js'),preview]){
  new Function(code)
  assert(code.includes('Changed from Studio'))
  assert(code.includes('S.f.gotCase=true'))
  assert(code.includes('root.GameAudio'))
}
assert.deepEqual(compile(JSON.parse(file('neon_rain_remix.pcproj.json'))).entries,entries)
console.log('Neon Rain mapping, visual edit and export round trip passed')
