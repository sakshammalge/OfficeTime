import traits from './whodunit-traits.json' with { type: 'json' }
import type { WhodunitCategoryId } from '../companion/dialogue.ts'

export type WhodunitQuestion = { id: string; label: string; answer: (candidateName: string) => boolean }

type TraitTable = Record<string, Record<string, Record<string, boolean>>>
const table: TraitTable = traits

const menus: Record<WhodunitCategoryId, [id: string, trait: string, label: string][]> = {
  bollywood: [
    ['bollywood-woman', 'woman', 'Is this person a woman?'],
    ['bollywood-lead-before-2000', 'leadDebutBefore2000', 'Did they play their first leading film role before the year 2000?'],
    ['bollywood-film-family', 'filmFamily', 'Is a parent or grandparent of theirs from the Hindi film industry?'],
  ],
  cricketers: [
    ['cricket-woman', 'woman', 'Is this player a woman?'],
    ['cricket-indian', 'indian', 'Did they play for India?'],
    ['cricket-australian', 'australian', 'Did they play for Australia?'],
    ['cricket-english', 'english', 'Did they play for England?'],
    ['cricket-south-african', 'southAfrican', 'Did they play for South Africa?'],
    ['cricket-sri-lankan', 'sriLankan', 'Did they play for Sri Lanka?'],
    ['cricket-bowler', 'primarilyBowler', 'Are they known mainly as a bowler?'],
    ['cricket-wicketkeeper', 'wicketkeeper', 'Did they regularly keep wicket for their national team?'],
    ['cricket-captain', 'captainedNationalTeam', 'Did they ever captain their national team in a match?'],
    ['cricket-left-handed', 'leftHandedBatter', 'Do they bat left-handed?'],
  ],
  superheroes: [
    ['hero-marvel', 'marvel', 'Is the character from the main Marvel Studios movie universe?'],
    ['hero-xmen', 'xmenOrDeadpool', 'Is the character from the X-Men or Deadpool films?'],
    ['hero-dc', 'dc', 'Is the character from a DC film?'],
    ['hero-woman', 'woman', 'Is the character a woman?'],
    ['hero-flies', 'canFly', 'Can the character fly?'],
    ['hero-mask', 'wearsMaskOrHelmet', 'Is a mask, cowl or helmet a big part of their signature look?'],
    ['hero-nonhuman', 'nonHuman', 'Is the character an alien, android or other non-human being?'],
  ],
  sitcoms: [
    ['sitcom-woman', 'woman', 'Is the character a woman?'],
    ['sitcom-friends', 'friends', 'Is the character from Friends?'],
    ['sitcom-office', 'theOffice', 'Is the character from The Office?'],
    ['sitcom-big-bang', 'bigBang', 'Is the character from The Big Bang Theory?'],
    ['sitcom-himym', 'himym', 'Is the character from How I Met Your Mother?'],
    ['sitcom-b99', 'b99', 'Is the character from Brooklyn Nine-Nine?'],
    ['sitcom-parks', 'parks', 'Is the character from Parks and Recreation?'],
    ['sitcom-modern-family', 'modernFamily', 'Is the character from Modern Family?'],
  ],
  'harry-potter': [
    ['hp-woman', 'woman', 'Is the character a woman?'],
    ['hp-gryffindor', 'gryffindor', 'Is the character known to have been sorted into Gryffindor?'],
    ['hp-slytherin', 'slytherin', 'Is the character known to have been sorted into Slytherin?'],
    ['hp-student', 'studentWithHarry', 'Was the character a Hogwarts student at the same time as Harry?'],
    ['hp-teacher', 'hogwartsTeacher', 'Did the character teach at or run Hogwarts during Harry\'s school years?'],
    ['hp-dark-side', 'voldemortSide', 'Is the character Voldemort or someone who joined his Death Eaters?'],
    ['hp-weasley', 'weasleyName', 'Does the name on the card include Weasley?'],
    ['hp-dies', 'diesInStory', 'Does the character die in the Harry Potter story?'],
    ['hp-muggle', 'muggle', 'Is the character a Muggle?'],
  ],
}

function displayName(name: string) {
  return name.replace(/ \([^)]*\)/g, '').trim()
}
const nameQuestions: WhodunitQuestion[] = [
  { id: 'name-a-m', label: 'Does the name shown on the card start with a letter from A to M?', answer: name => /^[A-M]/i.test(displayName(name)) },
  { id: 'name-one-word', label: 'Is the name shown on the card a single word?', answer: name => !/\s/.test(displayName(name)) },
]

const cache = new Map<WhodunitCategoryId, WhodunitQuestion[]>()
export function questionsFor(category: WhodunitCategoryId): WhodunitQuestion[] {
  const cached = cache.get(category)
  if (cached) return cached
  const people = table[category]
  const questions: WhodunitQuestion[] = menus[category].map(([id, trait, label]) => ({ id, label, answer: name => people[name]?.[trait] ?? false }))
  // No cricketer has a one-word name, so that question could never split this category.
  questions.push(...nameQuestions.filter(question => category !== 'cricketers' || question.id !== 'name-one-word'))
  cache.set(category, questions)
  return questions
}

const all = (Object.keys(menus) as WhodunitCategoryId[]).flatMap(questionsFor)
export const whodunitQuestionIds: readonly string[] = [...new Set(all.map(question => question.id))]
export function questionLabel(id: string): string | undefined {
  return all.find(question => question.id === id)?.label
}
export const whodunitTraitIds: Record<WhodunitCategoryId, string[]> = {
  bollywood: menus.bollywood.map(item => item[1]), cricketers: menus.cricketers.map(item => item[1]),
  superheroes: menus.superheroes.map(item => item[1]), sitcoms: menus.sitcoms.map(item => item[1]),
  'harry-potter': menus['harry-potter'].map(item => item[1]),
}
