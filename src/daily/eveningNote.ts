import {town} from '../towns.ts'
import {eveningLine} from './evening.ts'

/** The start page says when the next big match is, as long as it is open. */
export function eveningNote(line:HTMLElement){
  if(town){line.hidden=true;return}
  const draw=()=>{line.textContent=eveningLine()}
  draw()
  const timer=setInterval(()=>{if(line.isConnected)draw();else clearInterval(timer)},15_000)
}
