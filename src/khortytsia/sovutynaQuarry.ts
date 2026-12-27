import type {Cell,World} from '../geography.ts'
import type {Boulder} from '../talus.ts'

// Estimated joints along the steep contour below the masts. The break
// between the two runs leaves the mapped descent through the cut open.
// Each section gives centre, half-width, turn and drop below the rim.
const sections:readonly [number,number,number,number,number][]=[
  [-2339.6,-456,2.2,.24,1.35],[-2338.7,-452.3,2.6,.08,.38],
  [-2339.5,-448.1,2.3,-.23,1.24],[-2339.4,-444.6,1.9,.14,1.85],
  [-2340.7,-440.4,2.9,-.42,1.64],[-2342.5,-436.4,2.1,-.21,.22],
  [-2341.8,-433,1.8,.25,.06],[-2341.5,-429.3,2.8,-.09,2.29],
  [-2342.2,-424.3,3,-.18,.32],[-2342.4,-420,2,.15,.17],
  [-2342.6,-416.7,1.8,-.13,2.74],[-2342.1,-413.3,2.3,.13,2.14],
  [-2342.3,-408.9,2.9,-.16,.08],[-2343.4,-404.4,2.5,-.44,.41],
  [-2345.8,-400.5,2.6,-.65,.12],[-2348.1,-396.4,2.9,-.4,2.64],
  [-2349.5,-392.1,2.1,-.18,3.13],[-2349.7,-388.6,2,.16,2.74],
  [-2356.2,-368.5,2.4,-.52,2.81],[-2358,-364.4,2.8,-.28,1.17],
  [-2358.8,-359.8,2.6,.09,1.95],[-2359.4,-355.6,2.3,-.25,2.12]
]

export function quarryWalls(w:World,cell:Cell,emit:(b:Boulder)=>void){
  if(cell.i!==Math.floor(sections[0][0]/128))return
  for(const [x,z,r,turn,drop] of sections){
    if(Math.floor(z/128)!==cell.j)continue
    // Even the broken shoulders need an exposed cap above the uphill edge.
    const y=w.height(x,z),height=Math.max(w.height(x-1,z)+.32,w.height(x-6,z)-drop)-y
    const quarryBase=w.height(x+3.4,z)-.65
    emit({x,z,r,y,height,quarryBase,angle:-Math.PI/2+turn,shade:1.32+.19*Math.cos(z*1.31)})
  }
}
