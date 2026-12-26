// Run after building the bundled games. Parse scripts without executing game code.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { Script } = require('node:vm')
const root = path.resolve(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')

for (const game of ['the-ledger', 'starter', 'neon-rain']) {
  const manifest = JSON.parse(read(`games/${game}/game.json`))
  const html = read(`dist/${game}.html`)
  assert(html.includes(`<title>${manifest.title}</title>`), game)
  assert.doesNotMatch(html, /{{(?:TITLE|AUDIO|SCRIPT)}}/)
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)]
  assert.equal(scripts.length, 2, game)
  for (const [, code] of scripts) new Script(code, { filename: game + '.html' })
  const main = scripts[1][1]
  let previous = -1
  for (const file of ['engine/city.js', ...manifest.scripts.map(s => `games/${game}/${s}`),
                      'engine/core.js', 'engine/boot.js']) {
    const index = main.indexOf(`// ===== ${file} =====`)
    assert(index > previous, `${game}: missing or misplaced ${file}`)
    previous = index
  }
  console.log(game, 'build passed')
}

for (const [, src] of read('studio/index.html').matchAll(/<script src="([^"]+)"/g)) {
  new Script(read(path.join('studio', src)), { filename: src })
}
console.log('Studio script references and syntax passed')
