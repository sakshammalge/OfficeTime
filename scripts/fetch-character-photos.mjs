import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const rosters = JSON.parse(await readFile(new URL('src/games/whodunit-rosters.json', root), 'utf8'))
const shows = new Map([
  ['Friends', 'tt0108778'],
  ['The Office', 'tt0386676'],
  ['The Big Bang Theory', 'tt0898266'],
  ['How I Met Your Mother', 'tt0460649'],
  ['Brooklyn Nine-Nine', 'tt2467372'],
  ['Parks and Recreation', 'tt1266020'],
  ['Modern Family', 'tt1442437'],
])
const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const aliases = new Map([['Raj Koothrappali', 'Rajesh Koothrappali']])
const casts = new Map()
const manifest = []

async function request(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'OfficeSidequests-CharacterPhotoImporter/1.0' },
      signal: AbortSignal.timeout(30000),
    })
    if (response.ok) return response
    if (![429, 502, 503, 504].includes(response.status) || attempt === 2) {
      throw new Error(`${url}: HTTP ${response.status}`)
    }
    console.warn(`HTTP ${response.status}: retrying ${url}`)
    await response.body?.cancel()
    await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 5000))
  }
}

await mkdir(new URL('public/characters/', root), { recursive: true })
for (const [name, subject, show] of rosters.find(category => category.id === 'sitcoms').entries) {
  if (!casts.has(show)) {
    const imdb = shows.get(show)
    if (!imdb) throw new Error(`Missing show mapping: ${show}`)
    const series = await (await request(`https://api.tvmaze.com/lookup/shows?imdb=${imdb}`)).json()
    casts.set(show, await (await request(`https://api.tvmaze.com/shows/${series.id}/cast`)).json())
  }
  const cast = casts.get(show)
  const match = cast.find(entry => normalize(entry.person.name) === normalize(subject) &&
    (aliases.get(name) ?? name).split(/\s+/).every(part => normalize(entry.character.name).includes(normalize(part))))
  if (!match?.character.image?.medium) {
    throw new Error(`No verified character photo for ${name} / ${subject} in ${show}. Performer matches: ${cast.filter(entry => normalize(entry.person.name) === normalize(subject)).map(entry => entry.character.name).join(', ')}`)
  }
  const original = match.character.image.medium
  if (!original.startsWith('https://static.tvmaze.com/uploads/images/')) throw new Error(`Unexpected image source: ${original}`)
  const src = `characters/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`
  const bytes = Buffer.from(await (await request(original)).arrayBuffer())
  if (bytes.length < 1000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error(`Invalid JPEG for ${name}`)
  await writeFile(new URL(`public/${src}`, root), bytes)
  manifest.push({
    category: 'sitcoms', name, src,
    author: 'Character image supplied by TVmaze; underlying rights remain with their respective owners',
    license: 'TVmaze image API terms',
    licenseUrl: 'https://www.tvmaze.com/api#images',
    source: match.character.url, original,
  })
  console.log(`${manifest.length}/40: ${name}`)
}
const destination = new URL('src/games/whodunit-character-photos.json', root)
await writeFile(destination, `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`Saved ${manifest.length} character images and ${fileURLToPath(destination)}`)
