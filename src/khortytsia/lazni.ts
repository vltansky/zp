import type {Cell,World} from '../geography.ts'
import type {Boulder} from '../talus.ts'

// Estimated breaks in the foot of the wall looking west from Lazni.
// Read the riverward edge from the refined bank, not the straight OSM chord.
// Each row gives east coordinate, setback, radius, exposed rise and twist.
const ledges:readonly [number,number,number,number,number][]=[
  [-3410,3.9,1.64,2.15,-.19],[-3412,3.6,1.27,1.38,.18],
  [-3417,4.3,1.92,2.85,.23],[-3418,2.6,1.39,1.61,-.13],[-3419,1.68,.91,.74,.31],
  [-3420,3.8,1.42,1.94,.1],[-3425,3.7,1.18,.92,-.31],
  [-3434,4.1,1.7,2.42,-.35],[-3436,3.35,1.63,1.79,.29],[-3435,1.87,1.1,.86,-.12],
  [-3438,3.4,1.28,1.11,-.21],
  [-3445,4.6,1.89,1.85,.14],[-3448,4.3,1.66,2.62,-.28],
  [-3447.6,3.28,1.37,1.32,.26],[-3452.4,3.67,1.2,.85,.05],
  [-3456,3.6,1.67,2.31,-.22],[-3457,2.1,1.05,.89,.32],
  [-3465,4.35,1.94,2.8,-.08],[-3466,2.68,1.35,1.26,.29],
  [-3468,3.51,1.57,1.82,-.23],[-3468,1.68,.92,.88,.09],
  [-3477,3.36,1.65,1.77,.34],[-3479,2.9,1.32,1.1,-.21],
  [-3485,3.08,1.5,2.45,-.32],[-3487,1.94,1.02,.88,.19],
  [-3504,3.9,1.72,2.32,.22],[-3506,3.2,1.59,1.43,-.24],[-3505,1.8,.86,.71,.05]
]

export function lazniFoot(w:World,cell:Cell,emit:(s:Boulder)=>void){
  for(const p of cell.rockShelves??[]){
    const [east,north]=p[0],[west,south]=p[p.length-1]
    if(east> -3407||west< -3517||north> -1220||south> -1220)continue
    const yaw=Math.atan2(south-north,east-west)
    for(const [anchor,inset,r,height,turn] of ledges){
      if(anchor>east||anchor<=west)continue
      const i=p.findIndex(([u])=>u<anchor)
      const [a,b]=p[i-1],[u,v]=p[i]
      const x=anchor+inset*Math.sin(yaw),z=b+(v-b)*(anchor-a)/(u-a)+inset*Math.cos(yaw)
      // Adjacent tiles index the same shelf. Only the centre tile emits
      // the solid and the mesh, before the world distributes collisions.
      if(Math.floor(x/128)!==cell.i||Math.floor(z/128)!==cell.j)continue
      const y=w.height(x,z)
      if(w.wet(x,z)||w.pierAt(x,z)||y>16.2)continue
      emit({x,z,y,r,height,angle:yaw+turn,shade:1.13+turn*.42,toe:true})
    }
  }
}
