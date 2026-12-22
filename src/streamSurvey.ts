import type {City} from './types.ts'

type Bytes=Uint8Array<ArrayBuffer>
export type Survey=City&{green2016:string}
let pending:{bytes:Bytes;survey:Promise<Survey>}|undefined

export function decodeSurvey(bytes:Bytes):Promise<Survey>{
  const input=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(input).json()
}

// Linked views skip firstDrive. Overlap decoding with module download,
// leaving all pose selection and walking routes to the full scene.
export function prepareSurvey(bytes:Bytes){
  const survey=decodeSurvey(bytes)
  pending={bytes,survey}
  void survey.catch(()=>{}) // takeSurvey forwards the error to startup.
}

// Blob must snapshot bytes before the ground worker takes their buffer.
// Drop the module reference so the parsed city can be released normally.
export function takeSurvey(bytes:Bytes){
  const ready=pending
  pending=undefined
  return ready?.bytes===bytes?ready.survey:decodeSurvey(bytes)
}
