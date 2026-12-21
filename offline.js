import fs from 'node:fs'
import { build } from 'vite'

// Pages uses separate lazy chunks. The downloadable file instead bundles
// the same factories into one module, still building only the current map.
const { output } = await build({
  base: './',
  logLevel: 'error',
  build: {
    assetsInlineLimit: () => true,
    write: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const page = output.find((f) => f.fileName === 'index.html').source
const script = output.find((f) => f.isEntry).code
const html = page.replace(
  /<script [^>]*src="[^"]+"><\/script>/,
  () => '<script type="module">' + script.replaceAll('</script', '<\\/script') + '</script>',
)
if (html === page) throw new Error('Offline script was not embedded')
const license = fs.readFileSync('node_modules/three/LICENSE', 'utf8')
fs.writeFileSync('dist/assets/three-LICENSE.txt', license)
fs.writeFileSync('dist/射手村.html', html + '\n<!--\n' + license + '\n-->\n')
