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
