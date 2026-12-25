import * as T from 'three'
import {Parts,rider,type V3} from './craftParts.ts'

// Players sitting beside whoever steers a boat or a helicopter. Seats follow
// the cushions modelled in boatModel.ts and helicopterModel.ts, place 1 first.
const wear=[[0x8a4a3a,0x2c241d,0x34414f],[0x4d6b52,0x5a4630,0x3c3a36],[0x7a6a8c,0x221c18,0x2f3a49],[0x9a7a3c,0x3a2d22,0x4b4438],[0x3f6f80,0x77603f,0x33363c]]
const chairs:Record<'boat'|'heli',[...V3,back?:true][]>={
  boat:[[-.4,.33,.34],[-1.42,.33,-.3],[-1.42,.33,.3]],
  // The front seat beside the pilot, the rear bench, then the one facing back.
  heli:[[1.44,1.04,.36],[-1.26,1.07,-.36],[-1.26,1.07,.36],[.33,1.07,-.3,true],[.33,1.07,.3,true]]
}
const shapes=new Map<string,T.BufferGeometry>()
function shape(kind:'boat'|'heli',i:number){
  const key=kind+i
  let g=shapes.get(key)
  if(!g){
    const [x,y,z,back]=chairs[kind][i],[shirt,hair,trousers]=wear[i],p=new Parts()
    rider(p,0,0,0,shirt,hair,trousers)
    g=p.merge()
    if(back)g.rotateY(Math.PI)
    shapes.set(key,g.translate(x,y,z))
  }
  return g
}
// The meshes appear with the first passenger, not with the vessel.
export function passengers(kind:'boat'|'heli',material:T.Material){
  const group=new T.Group(),people:(T.Mesh|undefined)[]=[]
  let shown=''
  return {group,seat(places:readonly number[]){
    const next=places.join()
    if(next===shown)return
    shown=next
    for(let i=0;i<chairs[kind].length;i++){
      const taken=places.includes(i+1)
      if(taken&&!people[i]){
        const m=people[i]=new T.Mesh(shape(kind,i),material)
        m.castShadow=m.receiveShadow=true
        group.add(m)
      }
      if(people[i])people[i]!.visible=taken
    }
  }}
}
