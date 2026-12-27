import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'

// Packed tests also need supplemental surveys and the same object identities as World.
const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
export const packedWorld={city,world:new World(city)}
