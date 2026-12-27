import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'

// Keep the survey input separate from world.city, which includes runtime corrections.
const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
export const surveyWorld={city,world:new World(city)}
