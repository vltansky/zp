import {packedCity} from './packedCity.ts'
import {World} from '../src/geography.ts'

// Packed tests also need supplemental surveys and the same object identities as World.
const city=packedCity()
export const packedWorld={city,world:new World(city)}
