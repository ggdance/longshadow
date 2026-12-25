import { readFile, writeFile } from 'node:fs/promises'

const files = ['LICENSE', 'licenses/three.txt', 'licenses/marcellus.txt', 'licenses/hanken-grotesk.txt']
const notices = await Promise.all(files.map(async file => file + '\n' + await readFile(file, 'utf8')))
const game = await readFile('dist/index.html', 'utf8')
await writeFile('dist/Longshadow.html', game + '\n<!--\n' + notices.join('\n') + '\n-->\n')
