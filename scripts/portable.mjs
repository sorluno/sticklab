// Also produce a self-contained copy that can be opened from disk.
import { readFileSync, writeFileSync } from 'node:fs'

const read = path => readFileSync('dist/' + path, 'utf8')
const base = process.argv[2] ?? './'
function readAsset(url) {
  if (!url.startsWith(base + 'assets/')) throw Error('Unexpected Vite asset URL: ' + url)
  return read(url.slice(base.length))
}
const packages = ['react', 'react-dom', 'scheduler', 'lucide-react',
  '@fontsource-variable/inter', '@fontsource/ibm-plex-mono']
const notices = [readFileSync('LICENSE', 'utf8'), ...packages.map(pkg =>
  pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))].join('\n\n')
writeFileSync('dist/LICENSES.txt', notices)
const html = read('index.html')
  .replace('<body ', '<body data-standalone ')
  .replace(/<link rel="icon" href="([^"]+)"[^>]*>/,
    (_, file) => '<link rel="icon" href="data:image/svg+xml,' + encodeURIComponent(readAsset(file)) + '">')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
    (_, file) => '<style>' + readAsset(file) + '</style>')
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, file) => '<script type="module">' + readAsset(file).replaceAll('</script', '<\\/script') + '</script>')
  .replace('</body>', () => '<script type="text/plain" id="licenses">' + notices + '</script></body>')
if (html.includes('/assets/') || html.includes('url(./')) throw Error('External asset in portable build')
writeFileSync('dist/StickLab.html', html)
