import * as T from 'three'

// A browser refuses WebGL while its GPU process restarts after a crash, and
// refuses it for good when acceleration is off. Only the second needs the player.
export class NoGraphics extends Error{}
const pauses=[0,400,1200,2500]

export async function cityRenderer(canvas:HTMLCanvasElement,
  create=(options:T.WebGLRendererParameters)=>new T.WebGLRenderer(options),
  wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms))){
  let cause:unknown
  for(const [i,ms] of pauses.entries()){
    if(ms)await wait(ms)
    // On a laptop with two cards the fast one may be the broken one. After the
    // first refusal let the browser choose the card.
    try{return create(i?{canvas}:{canvas,powerPreference:'high-performance'})}
    catch(error){cause=error}
  }
  throw new NoGraphics('WebGL unavailable',{cause})
}
