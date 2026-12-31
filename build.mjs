import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'esbuild'

const js = await build({
  entryPoints: ['src/main.ts'],
  write: false,
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['safari16', 'chrome110', 'firefox115'],
  legalComments: 'inline',
})
const font = (face) => 'node_modules/@fontsource-variable/' + face
const data = async (path, mime) => 'data:' + mime + ';base64,' + (await readFile(path)).toString('base64')
const text = (path) => readFile(path, 'utf8')
const type = async (face) => data(font(face + '/files/' + face + '-latin-wght-normal.woff2'), 'font/woff2')
const css = (await text('src/style.css'))
  .replace('@serif', await type('fraunces'))
  .replace('@sans', await type('nunito'))
const licenses = await Promise.all(
  [font('fraunces'), font('nunito'), 'node_modules/three'].map((p) => text(p + '/LICENSE')),
)
const assets = {
  js: js.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script'),
  css,
  mp3: await data('assets/meadow.mp3', 'audio/mpeg'),
  growl: await data('assets/growl.mp3', 'audio/mpeg'),
  skid: await data('assets/skid.mp3', 'audio/mpeg'),
  biscuit: await data('assets/biscuit.png', 'image/png'),
  jpg: await data('assets/meadow.jpg', 'image/jpeg'),
}
const html =
  (await text('index.html')).replace(/@(\w+)/g, (_, name) => {
    if (!(name in assets)) throw new Error('Unknown asset ' + name)
    return assets[name]
  }) +
  '\n<!--\n' +
  licenses.join('\n') +
  '\n-->\n'
await mkdir('dist', { recursive: true })
await writeFile('dist/Pet the Corgi.html', html)
console.log('Built dist/Pet the Corgi.html (' + (Buffer.byteLength(html) / 1e6).toFixed(2) + ' MB)')
