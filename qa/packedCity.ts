import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import type {City} from '../src/types.ts'

export function packedJson(){
  return gunzipSync(Buffer.from(cityPayload(),'base64')).toString()
}

// The runner shares only the serialized input. World and its callers may
// mutate nested records, so every request must parse a private copy.
export function packedCity():City{
  const path=process.env.ZP_TEST_PACKED_JSON
  return JSON.parse(path?readFileSync(path,'utf8'):packedJson())
}
