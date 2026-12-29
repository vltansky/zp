import {cityJson} from './sharedPayload.ts'
import type {City} from '../src/types.ts'

// World and its callers may mutate nested records, so every request must
// parse a private copy.
export const packedCity=():City=>JSON.parse(cityJson())
