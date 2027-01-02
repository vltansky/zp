import * as T from 'three'
import {encodeSpecies,unifiedCanopyCard,unifiedLeaves} from '../../../../foliage.ts'
import {globeLight,glow} from '../../../../lampGlow.ts'
import {Species} from '../../../../treeSurvey.ts'
import {winter} from '../../../../season.ts'
import type {Site} from '../../../../landmarks.ts'

const white=0xe4e6e3,iron=0x2f3335,oak=0x54402f
const post=new T.CylinderGeometry(.5,.5,1,10),disc=new T.CylinderGeometry(.5,.3,1,20),halo=new T.PlaneGeometry()
const clump=new T.IcosahedronGeometry(.5,1),pyramid=new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI/4).translate(0,.5,0)

/** Every second wedge of a tent on a round or square plan, so two tints make its stripes. */
export function stripes(wedges:number,odd:0|1,profile:readonly (readonly [number,number])[],square=false){
  const position:number[]=[]
  for(let k=odd;k<wedges;k+=2){
    const [a,b]=[k,k+1].map(i=>i*2*Math.PI/wedges)
    for(let i=0;i+1<profile.length;i++){
      const [[r,y],[q,h]]=[profile[i],profile[i+1]]
      const at=(t:number,r:number,e:number)=>{
        const c=Math.cos(t),s=Math.sin(t),d=square?r/Math.max(Math.abs(c),Math.abs(s)):r
        return [c*d,e,s*d]
      }
      position.push(...at(a,r,y),...at(a,q,h),...at(b,r,y),...at(b,r,y),...at(a,q,h),...at(b,q,h))
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.computeVertexNormals()
  return geo
}
export const cloth=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.85})

/** A white post under a flat disc; some carry a ball of petunias in summer. */
export function lamp(s:Site,x:number,y:number,z:number,flowers=false){
  s.put(x,y+.2,z,.34,.4,.34,white,post)
  s.put(x,y+2.5,z,.15,5,.15,white,post)
  s.put(x,y+5.05,z,1.25,.2,1.25,white,disc)
  s.put(x,y+4.92,z,.7,.06,.7,0xfff3d6,post,globeLight)
  s.put(x,y+4.8,z,2,2,2,0xfff0cf,halo,glow)
  if(!flowers||winter)return
  // Small clumps spread evenly over a ball, mostly leaves.
  for(let k=0;k<26;k++){
    const v=1-(k+.5)/13,r=Math.sqrt(1-v*v)*.36,a=k*2.4,d=k%3?.24:.2
    s.put(x+Math.cos(a)*r,y+3.3+v*.34,z+Math.sin(a)*r,d,d,d,[0xd9dfe0,0x466b35,0xb8658f,0x57803f][k%4],clump)
  }
}

/** A bench whose back is on the local +z side of `s.at`. */
export function bench(s:Site,x:number,y:number,z:number,side=1){
  for(const u of [-.8,.8]){
    s.put(x+u,y+.22,z,.07,.44,.5,iron)
    s.put(x+u,y+.62,z+side*.25,.07,.5,.06,iron)
  }
  for(const u of [-.17,0,.17])s.put(x,y+.46,z+u,2,.05,.14,oak)
  for(const v of [.66,.84])s.put(x,y+v,z+side*.28,2,.13,.05,oak)
}

/** A square cafe umbrella, left without its brand, over a table and chairs. */
export function umbrella(s:Site,x:number,y:number,z:number,green:number){
  s.put(x,y+1.4,z,.08,2.8,.08,iron,post)
  s.put(x,y+2.35,z,4,.85,4,green,pyramid)
  for(const k of [-1,1]){s.put(x,y+2.26,z+k*1.99,4,.2,.02,green);s.put(x+k*1.99,y+2.26,z,.02,.2,4,green)}
  s.put(x,y+.74,z,1.1,.05,1.1,0xd8d2c6)
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])
    {s.put(x+a*.95,y+.24,z+b*.95,.42,.48,.42,0x5b4636);s.put(x+a*1.14,y+.7,z+b*1.14,a?.05:.42,.5,a?.42:.05,0x5b4636)}
}

/** A young broad tree in a round stone rim, as along the street. */
export function youngTree(s:Site,x:number,y:number,z:number,h:number,yaw:number){
  s.put(x,y+.2,z,2.2,.4,2.2,0xa9a59d,post)
  s.put(x,y+.41,z,1.9,.03,1.9,0x4a3d2e,post)
  s.put(x,y+h*.2,z,.2,h*.4,.2,0x6b5b49,post)
  for(const k of [0,1,2])s.put(x,y+h*.62,z,h*.82,h*.76,encodeSpecies(Species.maple),
    k%2?0xe3ecd2:0xd6e0c2,unifiedCanopyCard,unifiedLeaves,yaw+k*Math.PI/3)
}
