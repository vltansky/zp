import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {prepare} from './prepared.ts'

// Read-only. Keep the survey input separate from world.city, which includes
// runtime corrections, and from surveyCity, whose buildings no World has seen.
const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
export const surveyWorld={city,world:prepare('survey',new World(city))}
