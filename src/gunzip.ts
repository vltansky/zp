import {again} from './retry.ts'

type Bytes=Uint8Array<ArrayBuffer>

// Every packed map and model is unpacked here. Safari before 16.4 has no
// DecompressionStream, and an unguarded use there stops the whole start.
// The source is taken before the first await: callers hand the same buffer to
// the ground worker right after this call, which empties it.
export async function gunzip(source:Bytes|ReadableStream<Bytes>):Promise<Response>{
  const packed=source instanceof Uint8Array?new Blob([source]).stream():source
  if(typeof DecompressionStream!=='undefined')return new Response(packed.pipeThrough(new DecompressionStream('gzip')))
  const [bytes,{gunzipSync}]=await Promise.all([new Response(packed).arrayBuffer(),again(()=>import('./gunzipLibrary.ts'))])
  return new Response(gunzipSync(new Uint8Array(bytes)))
}
