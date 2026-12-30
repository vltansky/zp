// English for the interface and for the names of places, by the Ukrainian text in
// the code. Separators at the ends of a text (' · рекорд ') are left out. i18n.ts
// puts them back. qa/english.spec.ts names a missing, duplicate, or unused line.
// Topic dictionaries live in src/en/*.ts and are exported from src/en/index.ts.
import * as sections from './en/index.ts'

export default Object.assign({}, ...Object.values(sections)) as Readonly<Record<string,string>>
