import { mkdir, writeFile } from 'node:fs/promises'

const roster = [
  ['Amitabh Bachchan'], ['Shah Rukh Khan'], ['Salman Khan'], ['Aamir Khan'],
  ['Akshay Kumar'], ['Hrithik Roshan'], ['Ajay Devgn'], ['Saif Ali Khan'],
  ['Ranbir Kapoor'], ['Ranveer Singh'], ['Shahid Kapoor'], ['Vicky Kaushal'],
  ['Rekha'], ['Madhuri Dixit'], ['Kajol'], ['Rani Mukerji'],
  ['Kareena Kapoor Khan', 'Kareena Kapoor'], ['Priyanka Chopra Jonas', 'Priyanka Chopra'],
  ['Vidya Balan'], ['Deepika Padukone'], ['Katrina Kaif'], ['Anushka Sharma'],
  ['Alia Bhatt'], ['Kriti Sanon'],
]
const headers = { 'User-Agent': 'OfficeSidequests/1.0 (local educational game; licensed photo retrieval)' }
const root = new URL('../', import.meta.url)
const overrides = {
  'Akshay Kumar': 'Akshay Kumar at the 21st Screen Awards.jpg',
  'Saif Ali Khan': 'Saif Ali Khan At The 5th Anniversary Celebration Of Chevrolet (cropped).jpg',
}

async function request(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`)
  return response
}

async function query(host, parameters) {
  const url = new URL(`https://${host}/w/api.php`)
  url.search = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', ...parameters }).toString()
  const data = await (await request(url)).json()
  if (data.error) throw new Error(JSON.stringify(data.error))
  return Object.values(data.query.pages)
}

function plainText(html) {
  return html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/\s+/g, ' ').trim()
}

const pages = await query('en.wikipedia.org', {
  prop: 'pageimages', piprop: 'name', titles: roster.map(([name, title]) => title ?? name).join('|'),
})
const filenames = roster.map(([name, title]) => {
  if (overrides[name]) return `File:${overrides[name]}`
  const page = pages.find(page => page.title === (title ?? name))
  if (!page?.pageimage) throw new Error(`Missing photo for ${name}`)
  return `File:${page.pageimage}`
})
const files = await query('commons.wikimedia.org', {
  prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '240', titles: filenames.join('|'),
})

await mkdir(new URL('public/stars/', root), { recursive: true })
const photos = []
for (const [index, [name]] of roster.entries()) {
  const file = files.find(file => file.title.replaceAll('_', ' ') === filenames[index].replaceAll('_', ' '))
  const info = file?.imageinfo?.[0]
  const metadata = info?.extmetadata
  const license = metadata?.LicenseShortName?.value
  const author = metadata?.Artist?.value
  const licenseUrl = metadata?.LicenseUrl?.value
  if (!info?.thumburl || !author || !/^CC BY(?:-SA)? [1-4]\.0$/.test(license ?? '') ||
    !licenseUrl?.startsWith('https://creativecommons.org/licenses/')) {
    throw new Error(`Unverified reusable photo or attribution for ${name}: ${license}`)
  }
  const response = await request(info.thumburl)
  const contentType = response.headers.get('content-type')?.split(';')[0]
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[contentType]
  if (!extension) throw new Error(`Unexpected image type for ${name}: ${contentType}`)
  const filename = `${name.toLowerCase().replaceAll(' ', '-')}.${extension}`
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length < 1000) throw new Error(`Incomplete image for ${name}`)
  await writeFile(new URL(`public/stars/${filename}`, root), bytes)
  photos.push({
    name, src: `stars/${filename}`, author: plainText(author), license, licenseUrl,
    source: info.descriptionurl, original: info.url,
  })
  console.log(`${name}: ${license}, ${bytes.length} bytes`)
  await new Promise(resolve => setTimeout(resolve, 300))
}
await writeFile(new URL('src/games/bollywood-photos.json', root), `${JSON.stringify(photos, null, 2)}\n`)
console.log(`Saved ${photos.length} licensed photographs and their attribution metadata.`)
