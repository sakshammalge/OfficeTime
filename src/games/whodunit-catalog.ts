import { useState } from 'react'
import rosters from './whodunit-rosters.json'
import portraits from './whodunit-photos.json'
import characterPhotos from './whodunit-character-photos.json'
import suppliedPhotos from './whodunit-supplied-photos.json'

export const whodunitCategories = rosters.map(category => ({
  id: category.id,
  label: category.label,
  description: category.description,
  fictional: ['superheroes', 'sitcoms', 'harry-potter'].includes(category.id),
  candidates: category.entries.map(([name, subject = name, context]) => {
    const characterPhoto = characterPhotos.find(photo => photo.category === category.id && photo.name === name)
    const suppliedPhoto = suppliedPhotos.find(photo => photo.category === category.id && photo.name === name)
    return {
      name,
      subject,
      context,
      inCharacter: !suppliedPhoto && !!characterPhoto,
      photo: suppliedPhoto ?? characterPhoto ?? portraits.find(photo => photo.name === subject),
    }
  }),
}))

export type WhodunitCategory = typeof whodunitCategories[number]
export type Candidate = WhodunitCategory['candidates'][number]

export function photoDescription(candidate: Candidate) {
  return `${candidate.inCharacter ? 'In-character photo; played by' : 'Actor photo:'} ${candidate.subject.replace(/ \([^)]*\)$/, '')}`
}

export function usePhotoFallback() {
  const [failed, setFailed] = useState<string[]>([])
  return {
    missing: (candidate: Candidate) => !candidate.photo || failed.includes(candidate.name),
    fail: (name: string) => setFailed(current => current.includes(name) ? current : [...current, name]),
  }
}
