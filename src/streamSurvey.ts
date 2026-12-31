import {gunzip} from './gunzip.ts'
import type {City} from './types.ts'

type Bytes=Uint8Array<ArrayBuffer>
export type Survey=City&{green2016:string}
let pending:{bytes:Bytes;survey:Promise<Survey>}|undefined

export function decodeSurvey(bytes:Bytes):Promise<Survey>{
  return gunzip(bytes).then(unpacked=>unpacked.json())
}

// Overlap survey decoding with the full module download. Linked streets
// have a separate local pack and never consume this promise.
export function prepareSurvey(bytes:Bytes){
  const survey=decodeSurvey(bytes)
  pending={bytes,survey}
  void survey.catch(()=>{}) // takeSurvey forwards the error to startup.
}

// gunzip must snapshot bytes before the ground worker takes their buffer.
// Drop the module reference so the parsed city can be released normally.
export function takeSurvey(bytes:Bytes){
  const ready=pending
  pending=undefined
  return ready?.bytes===bytes?ready.survey:decodeSurvey(bytes)
}
