import { describe, expect, it } from 'vitest'
import rosters from './whodunit-rosters.json'
import traits from './whodunit-traits.json'
import { questionLabel, questionsFor, whodunitQuestionIds, whodunitTraitIds } from './whodunit-questions'
import type { WhodunitCategoryId } from '../companion/dialogue'

const table: Record<string, Record<string, Record<string, boolean>>> = traits

describe('whodunit traits', () => {
  it.each(rosters.map(category => category.id as WhodunitCategoryId))('%s covers every candidate with exactly its traits', id => {
    const names = rosters.find(category => category.id === id)!.entries.map(entry => entry[0])
    expect(Object.keys(table[id]).sort()).toEqual([...names].sort())
    const expected = [...whodunitTraitIds[id]].sort()
    for (const name of names) expect(Object.keys(table[id][name]).sort(), name).toEqual(expected)
  })

  it.each(rosters.map(category => category.id as WhodunitCategoryId))('%s questions each split the category', id => {
    const names = rosters.find(category => category.id === id)!.entries.map(entry => entry[0])
    for (const question of questionsFor(id)) {
      const yes = names.filter(name => question.answer(name)).length
      expect(yes, question.id).toBeGreaterThan(0)
      expect(yes, question.id).toBeLessThan(names.length)
    }
  })
})

describe('whodunit questions', () => {
  it('has unique valid ids with labels, shared only by name questions', () => {
    const seen = new Map<string, number>()
    for (const id of ['bollywood', 'cricketers', 'superheroes', 'sitcoms', 'harry-potter'] as const) {
      for (const question of questionsFor(id)) {
        expect(question.id).toMatch(/^[a-z0-9-]{1,40}$/)
        expect(question.label.endsWith('?')).toBe(true)
        seen.set(question.id, (seen.get(question.id) ?? 0) + 1)
      }
      expect(new Set(questionsFor(id).map(question => question.id)).size).toBe(questionsFor(id).length)
    }
    for (const [id, count] of seen) if (count > 1) expect(id.startsWith('name-')).toBe(true)
    expect(new Set(whodunitQuestionIds).size).toBe(whodunitQuestionIds.length)
    expect([...whodunitQuestionIds].sort()).toEqual([...seen.keys()].sort())
  })

  it('maps ids to labels', () => {
    expect(questionLabel('cricket-wicketkeeper')).toMatch(/wicket/)
    expect(questionLabel('nope')).toBeUndefined()
  })

  it('answers name questions from the displayed name', () => {
    const [aToM, oneWord] = questionsFor('superheroes').filter(question => question.id.startsWith('name-'))
    expect(aToM.answer('Iron Man')).toBe(true)
    expect(aToM.answer('Thor')).toBe(false)
    expect(oneWord.answer('Thor')).toBe(true)
    expect(oneWord.answer('Doctor Strange')).toBe(false)
    expect(oneWord.answer('Hulk (Bruce Banner)')).toBe(true)
  })
})
