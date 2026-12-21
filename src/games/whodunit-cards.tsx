import type { Ref } from 'react'
import { HowToPlay } from './shared'
import { photoDescription, whodunitCategories, type Candidate, type usePhotoFallback, type WhodunitCategory } from './whodunit-catalog'
import './whodunit.css'

// Session only: the category offered as "Play again" after a replay.
let lastCategory: string | null = null

const shownName = (name: string) => name.replace(/ \([^)]*\)/g, '')

type Photos = ReturnType<typeof usePhotoFallback>

export function Portrait({ candidate, color, photos, className = '' }: { candidate: Candidate; color: number; photos: Photos; className?: string }) {
  return <span className={`game-star-avatar game-star-color-${color} ${className}`} aria-hidden="true">
    {photos.missing(candidate) ? candidate.name.split(' ').map(part => part[0]).join('') :
      <img className={candidate.inCharacter ? 'game-character-photo' : undefined} src={`${import.meta.env.BASE_URL}${candidate.photo!.src}`} alt="" loading="lazy" decoding="async"
        onError={() => photos.fail(candidate.name)} />}
  </span>
}

export function StarCard({ candidate, color, photos, state, label, pressed, disabled, onClick }: {
  candidate: Candidate
  color: number
  photos: Photos
  state: 'out' | 'selected' | ''
  label: string
  pressed?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  const name = shownName(candidate.name)
  // Long words get a smaller size so a name never breaks inside a word.
  const longest = Math.max(...name.split(/[\s-]+/).map(word => word.length))
  return <button type="button"
    className={`game-star ${state === 'out' ? 'game-star-eliminated' : state === 'selected' ? 'game-star-selected' : ''} ${longest > 14 ? 'wd-huge' : longest > 9 ? 'wd-long' : ''}`}
    title={candidate.context ? `${candidate.name} - ${candidate.context}. ${photoDescription(candidate)}` : candidate.name}
    aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
    <Portrait candidate={candidate} color={color} photos={photos} />
    <strong>{name}</strong>
    {photos.missing(candidate) && <span className="game-star-caption">Photo unavailable - showing initials</span>}
  </button>
}

export function RevealCard({ candidate, photos, label }: { candidate: Candidate; photos: Photos; label: React.ReactNode }) {
  return <figure className="wd-reveal">
    <Portrait candidate={candidate} color={0} photos={photos} />
    <figcaption>{label}</figcaption>
  </figure>
}

export function CategoryPicker({ titleRef, detail, note, rules, onChoose }: {
  titleRef: Ref<HTMLHeadingElement>
  detail: string
  note?: string
  rules: React.ReactNode
  onChoose: (category: WhodunitCategory) => void
}) {
  return <div className="game-content">
    <h3 ref={titleRef} tabIndex={-1}>Choose a Whodunit category</h3>
    <div className="game-category-grid" aria-label="Whodunit categories">
      {whodunitCategories.map(option => <button key={option.id} type="button" className={`game-category ${option.id === lastCategory ? 'wd-last' : ''}`}
        onClick={() => { lastCategory = option.id; onChoose(option) }}>
        <strong>{option.label}</strong><span>{option.description}</span><small>{option.id === lastCategory ? `Play again: ${option.label}` : detail}</small>
      </button>)}
    </div>
    {note && <p className="game-hint">{note}</p>}
    <HowToPlay>
      {rules}
      <p>Sitcom cards use in-character photos from TVmaze. Superhero and Harry Potter cards use actor portraits, not movie stills. Hover a card for the performer and film or show. Missing photos show initials.</p>
    </HowToPlay>
  </div>
}

export function PhotoCredits({ category }: { category: WhodunitCategory }) {
  const credits = category.candidates.filter(candidate => candidate.photo)
  if (!credits.length) return null
  return <details className="game-photo-credits">
    <summary>Photo credits and licenses</summary>
    <p>
      {credits.some(candidate => candidate.inCharacter) && <>Character photographs supplied by <a href="https://www.tvmaze.com" target="_blank" rel="noopener noreferrer">TVmaze</a> under its <a href="https://www.tvmaze.com/api#images" target="_blank" rel="noopener noreferrer">image API terms</a>. TVmaze API data is <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>; underlying image rights remain with their respective owners. </>}
      {credits.some(candidate => !candidate.inCharacter) && <>Portraits from Wikimedia Commons are cropped for display and retain their linked licenses. {category.fictional && 'These are performer portraits, not character stills. '}</>}
      Images are resized for card display. No endorsement by the people, studios, or photographers is implied.
    </p>
    <ul>{credits.map(candidate => {
      const photo = candidate.photo!
      return <li key={candidate.name}>
        <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.name}</a>
        {' - '}{photo.author}{' - '}
        <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>
      </li>
    })}</ul>
  </details>
}
