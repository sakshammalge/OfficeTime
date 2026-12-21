import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const manifest = new URL('src/games/whodunit-photos.json', root)
const headers = {
  'User-Agent': 'OfficeSidequests/1.0 (local educational game; Creative Commons portrait retrieval)',
}
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
const normalize = value => value.normalize('NFC').replaceAll('_', ' ').trim()
const aliases = new Map([
  ['Kareena Kapoor Khan', 'Kareena Kapoor'],
  ['Priyanka Chopra Jonas', 'Priyanka Chopra'],
])
// Only individually checked real-person photographs belong in this fallback list.
const alternatives = {
  'Anil Kapoor': 'Anil Kapoor (IIFA-2014-GreenCarpet2 (321).jpg',
  'Suniel Shetty': 'Suniel Shetty grace the Lokmat Most Stylish Awards 2023.jpg',
  'Rajkummar Rao': 'Rajkummar Rao at Eros International office 01.jpg',
  'Raveena Tandon': 'Raveena Tandon grace the Hindustan Times India Most Stylish Awards 2022.jpg',
  'Shraddha Kapoor': 'Shraddha Kapoor promoting Baaghi in 2016.jpg',
  'Virat Kohli': 'Virat Kohli after his century at Trent Bridge (cropped).jpg',
  'Rohit Sharma': 'Rohit Sharma November 2016 (cropped).jpg',
  'Rahul Dravid': 'Rahul Dravid Candid.jpg',
  'Ravichandran Ashwin': 'Ravichandran Ashwin (2).jpg',
  'Ravindra Jadeja': 'Ravindra Jadeja in 2018.jpg',
  'Jasprit Bumrah': 'Jasprit Bumrah (2).jpg',
  'Hardik Pandya': 'Hardik Pandya (cropped).jpg',
  'Rishabh Pant': 'Rishabh Pant (29693622367) (cropped).jpg',
  'Mithali Raj': 'Mithali Raj Truro 2012 square.jpg',
  'Suzie Bates': 'Suzie Bates.jpg',
  'Ben Stokes': 'Ben Stokes, 2013 (cropped further).jpg',
  'Matthew Perry': 'Matthew Perry 2013 lighting and color corrected.jpg',
  'Brian Baumgartner': 'Brian Baumgartner at Southern Methodist University.jpg',
  'Nick Offerman': 'Nick Offerman 2013 Headshot (cropped).jpg',
}
// Baumgartner is on the right of this event photo, not the person in its center.
const portraitCrops = {
  'Brian Baumgartner': { x: 0.73, y: 0.10, width: 0.27, height: 0.68 },
}
const alternateOnly = process.argv.includes('--alternates-only')
const rosters = JSON.parse(await readFile(new URL('src/games/whodunit-rosters.json', root), 'utf8'))
const subjects = [...new Set(rosters.flatMap(category => category.entries.map(entry => entry[1] ?? entry[0])))]
const photos = new Map()
const errors = new Map()

function plainText(html) {
  return String(html).replace(/<[^>]*>/g, '')
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim()
}

function validLicense(license, licenseUrl) {
  const match = /^CC BY(-SA)? ([1-4]\.0)$/.exec(license ?? '')
  if (!match) return false
  try {
    const url = new URL(licenseUrl)
    return url.protocol === 'https:' && url.hostname === 'creativecommons.org' &&
      url.pathname.replace(/\/$/, '') === `/licenses/${match[1] ? 'by-sa' : 'by'}/${match[2]}`
  } catch {
    return false
  }
}

function validMetadata(photo) {
  return photo && typeof photo.name === 'string' && typeof photo.author === 'string' &&
    photo.author.trim() && validLicense(photo.license, photo.licenseUrl) &&
    /^stars\/[a-z0-9-]+\.(?:jpg|png)$/.test(photo.src) &&
    /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(photo.source) &&
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(photo.original)
}

function fail(subject, message) {
  errors.set(subject, message)
  console.error(`ERROR ${subject}: ${message}`)
}

async function request(url) {
  await pause(350)
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(60000) })
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status} ${response.statusText}: ${url}`)
    if (response.status === 429) {
      // Stop this pass rather than rapidly retrying or switching hosts around a rate limit.
      error.rateLimited = true
      error.message += `; stopping; Retry-After: ${response.headers.get('retry-after') ?? 'not supplied'}`
    }
    throw error
  }
  return response
}

async function query(host, titles, parameters) {
  const result = new Map()
  for (let offset = 0; offset < titles.length; offset += 40) {
    const batch = titles.slice(offset, offset + 40)
    const url = new URL(`https://${host}/w/api.php`)
    url.search = new URLSearchParams({
      action: 'query', format: 'json', redirects: '1', maxlag: '5',
      titles: batch.join('|'), ...parameters,
    }).toString()
    const data = await (await request(url)).json()
    if (data.error) throw new Error(JSON.stringify(data.error))
    const queryResult = data.query ?? {}
    const redirects = new Map(
      [...(queryResult.normalized ?? []), ...(queryResult.converted ?? []), ...(queryResult.redirects ?? [])]
        .map(({ from, to }) => [normalize(from), normalize(to)]),
    )
    const pages = new Map(Object.values(queryResult.pages ?? {}).map(page => [normalize(page.title), page]))
    for (const title of batch) {
      let resolved = normalize(title)
      const visited = new Set()
      while (redirects.has(resolved) && !visited.has(resolved)) {
        visited.add(resolved)
        resolved = redirects.get(resolved)
      }
      result.set(title, pages.get(resolved))
    }
  }
  return result
}

async function loadCache(path) {
  let entries
  try {
    entries = JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return
    throw error
  }
  for (const entry of entries) {
    const name = aliases.get(entry.name) ?? entry.name
    if (!subjects.includes(name)) continue
    if (!validMetadata(entry)) {
      fail(name, 'invalid cached attribution or license; not reusing')
      continue
    }
    try {
      const bytes = await readFile(new URL(`public/${entry.src}`, root))
      const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9
      const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      if (bytes.length < 1000 || !(entry.src.endsWith('.jpg') ? jpeg : png)) {
        throw new Error('incomplete image or unexpected signature')
      }
      photos.set(name, {
        name, src: entry.src, author: entry.author, license: entry.license,
        licenseUrl: entry.licenseUrl, source: entry.source, original: entry.original,
      })
      errors.delete(name)
    } catch (error) {
      fail(name, `cache file unavailable: ${error.message}`)
    }
  }
}

async function jpegThumbnail(bytes, crop = { x: 0, y: 0, width: 1, height: 1 }) {
  // Wikimedia rounds thumbnail URLs to 250px buckets. Windows' built-in imaging
  // library produces actual 240px JPEGs, without installing an image dependency.
  if (process.platform !== 'win32') throw new Error('240px JPEG conversion requires Windows System.Drawing')
  const command = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Drawing
    $inputBytes = [Convert]::FromBase64String([Console]::In.ReadToEnd())
    $inputStream = [IO.MemoryStream]::new($inputBytes, 0, $inputBytes.Length)
    $image = [Drawing.Image]::FromStream($inputStream)
    $sourceX = [int][Math]::Round($image.Width * ${crop.x})
    $sourceY = [int][Math]::Round($image.Height * ${crop.y})
    $sourceWidth = [int][Math]::Round($image.Width * ${crop.width})
    $sourceHeight = [int][Math]::Round($image.Height * ${crop.height})
    $width = ${crop.width < 1 || crop.height < 1 ? '240' : '[Math]::Min(240, $sourceWidth)'}
    $height = [Math]::Max(1, [int][Math]::Round($sourceHeight * $width / $sourceWidth))
    $bitmap = [Drawing.Bitmap]::new($width, $height)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    $graphics.Clear([Drawing.Color]::White)
    $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $destination = [Drawing.Rectangle]::new(0, 0, $width, $height)
    $source = [Drawing.Rectangle]::new($sourceX, $sourceY, $sourceWidth, $sourceHeight)
    $graphics.DrawImage($image, $destination, $source, [Drawing.GraphicsUnit]::Pixel)
    $output = [IO.MemoryStream]::new()
    $codec = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
    $parameters = [Drawing.Imaging.EncoderParameters]::new(1)
    $parameters.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality, [long]85)
    $bitmap.Save($output, $codec, $parameters)
    [Console]::Out.Write([Convert]::ToBase64String($output.ToArray()))
    $parameters.Dispose(); $output.Dispose(); $graphics.Dispose()
    $bitmap.Dispose(); $image.Dispose(); $inputStream.Dispose()
  `
  const child = execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command],
    { timeout: 30000, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' })
  child.stdin.end(bytes.toString('base64'))
  const output = await new Promise((resolve, reject) => {
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', data => { stdout += data })
    child.stderr.on('data', data => { stderr += data })
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolve(stdout) : reject(new Error(stderr || `Image conversion exited ${code}`)))
  })
  const jpeg = Buffer.from(output.trim(), 'base64')
  if (jpeg.length < 1000 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 ||
      jpeg.at(-2) !== 0xff || jpeg.at(-1) !== 0xd9) throw new Error('Invalid converted JPEG')
  return jpeg
}

async function save() {
  await writeFile(manifest, `${JSON.stringify(subjects.filter(name => photos.has(name)).map(name => photos.get(name)), null, 2)}\n`)
}

await loadCache(new URL('src/games/bollywood-photos.json', root))
await loadCache(manifest)
console.log(`Reusing ${photos.size} verified cached portraits for ${subjects.length} subjects.`)
await mkdir(new URL('public/stars/', root), { recursive: true })

try {
  const missing = subjects.filter(name => !photos.has(name) && (!alternateOnly || alternatives[name]))
  const pages = alternateOnly ? new Map() : await query('en.wikipedia.org', missing, {
    prop: 'pageimages', piprop: 'name', pilicense: 'free',
  })
  const filenames = new Map()
  for (const subject of missing) {
    const filename = alternatives[subject] ?? pages.get(subject)?.pageimage
    if (filename) filenames.set(subject, `File:${filename}`)
    else fail(subject, 'Wikipedia has no free pageimage')
  }
  const files = await query('commons.wikimedia.org', [...new Set(filenames.values())], {
    prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '240',
  })
  for (const [subject, filename] of filenames) {
    try {
      const info = files.get(filename)?.imageinfo?.[0]
      const metadata = info?.extmetadata
      const license = metadata?.LicenseShortName?.value
      const licenseUrl = metadata?.LicenseUrl?.value
      const author = plainText(metadata?.Attribution?.value || metadata?.Artist?.value || '')
      if (!info?.thumburl || !author || !validLicense(license, licenseUrl)) {
        throw new Error(`missing Commons attribution/thumbnail or disallowed license (${license ?? 'none'}); ${filename}`)
      }
      if (!['image/jpeg', 'image/png'].includes(info.mime)) throw new Error(`not a JPEG/PNG portrait: ${info.mime}`)
      const photo = {
        name: subject,
        src: `stars/whodunit-${subject.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
          .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.jpg`,
        author, license, licenseUrl, source: info.descriptionurl, original: info.url,
      }
      if (!validMetadata(photo)) throw new Error('invalid Commons provenance')
      const crop = portraitCrops[subject]
      const response = await request(info.thumburl)
      if (!['image/jpeg', 'image/png'].includes(response.headers.get('content-type')?.split(';')[0])) {
        throw new Error('unexpected download content type')
      }
      const jpeg = await jpegThumbnail(Buffer.from(await response.arrayBuffer()), crop)
      await writeFile(new URL(`public/${photo.src}`, root), jpeg, { flag: 'wx' })
      photos.set(subject, photo)
      errors.delete(subject)
      await save()
      console.log(`${subject}: ${license}, ${jpeg.length} bytes`)
    } catch (error) {
      fail(subject, error.message)
      if (error.rateLimited) throw error
    }
  }
} catch (error) {
  console.error(`ERROR Acquisition pass stopped: ${error.message}`)
  process.exitCode = 1
} finally {
  await save()
  const missing = subjects.filter(subject => !photos.has(subject))
  for (const subject of missing) {
    if (!errors.has(subject)) fail(subject, alternateOnly ? 'no verified targeted alternate; fallback required' : 'not acquired; fallback required')
  }
  console.log(`Saved ${photos.size}/${subjects.length} licensed portraits. Missing (${missing.length}): ${missing.join(', ') || 'none'}`)
}
