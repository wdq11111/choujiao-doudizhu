// The release also works from a local file, without a server or CDN.
import { readFileSync, writeFileSync } from 'node:fs'
let html = readFileSync('dist/index.html', 'utf8')
const read = (path) => readFileSync('dist/' + path, 'utf8')
html = html
  .replace(/<link [^>]*rel="preload"[^>]*>/g, '')
  .replace(
    /<script [^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, url) => '<script type="module">' + read(url).replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(/<link [^>]*href="([^"]+\.css)"[^>]*>/, (_, url) => '<style>' + read(url) + '</style>')
if (html.includes('src="/assets/') || !html.includes('<style>')) throw Error('Unexpected Vite output')
const license = ['react', 'react-dom', 'scheduler']
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n')
writeFileSync(
  'dist/Choujiao.html',
  html.replace('</html>', () => '<!--\n' + license + '\n-->\n</html>'),
)
const single = 'dist/Choujiao.html'
const standalone = readFileSync(single, 'utf8').replace(
  /\.\/assets\/[a-z0-9_]+\.webp/g,
  (url) => 'data:image/webp;base64,' + readFileSync('dist/' + url).toString('base64'),
)
if ((standalone.match(/data:image\/webp;base64,/g) || []).length !== 23) throw Error('Missing artwork')
writeFileSync(single, standalone)
