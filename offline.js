import fs from 'node:fs'
const page = fs.readFileSync('dist/index.html', 'utf8')
const html = page.replace(
  /<script [^>]*src="\/([^"]+)"><\/script>/,
  (_, file) =>
    '<script type="module">' +
    fs.readFileSync('dist/' + file, 'utf8').replaceAll('</script', '<\\/script') +
    '</script>',
)
fs.writeFileSync('dist/蘑菇村.html', html)
const license = fs.readFileSync('node_modules/three/LICENSE', 'utf8')
fs.appendFileSync('dist/蘑菇村.html', '\n<!--\n' + license + '\n-->\n')
