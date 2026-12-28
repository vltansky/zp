import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'
import {prepareCity} from './prepared.ts'

// data/city.json for reading. Specs that run in one process share it, so a
// spec that edits the map, or builds a World from it, parses its own copy.
export const surveyCity:City=prepareCity('city.json',JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
