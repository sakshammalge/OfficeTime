import { whodunitCategories } from './whodunit-catalog'

// Session only: the category the setup offers first, and the one a replay keeps.
let lastCategory = whodunitCategories[0].id
export const chosenCategory = () => whodunitCategories.find(category => category.id === lastCategory) ?? whodunitCategories[0]
export const chooseCategory = (id: string) => { lastCategory = id as typeof lastCategory }
