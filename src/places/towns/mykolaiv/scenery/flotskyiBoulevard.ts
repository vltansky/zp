import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'
import {figure,bronze} from '../parts/figure.ts'
import {Paving,redPavers,slabs} from '../parts/paving.ts'
import {poplar} from '../parts/planting.ts'
import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// The walks mapped round the opening beside the chess pavilion.
const corners:Point[]=[[25768.9,-14272.23],[25797.88,-14263.79],[25788.94,-14241.41],[25761.2,-14253.37]]
const centre:Point=[25778.6,-14257.4]
// The statue turns its back to the long front of the pavilion.
const out:Point=[.8797,-.4755],yaw=Math.atan2(out[0],out[1])
const granite=0x6f4a42,polished=0x7c564d,footing=0x9d9a94,cast=0x33403a,iron=0x24262a
const rod=new T.CylinderGeometry(.5,.5,1,7),arc=new T.TorusGeometry(.5,.07,6,12,Math.PI),eye=new T.TorusGeometry(.5,.12,6,12)
const shaft=new T.CylinderGeometry(.59,.7071,1,4,1,false,Math.PI/4)

/** An admiralty anchor leaning on its block, crown down. */
function anchor(s:Site,x:number,y:number,z:number,u:number){
  s.bar(x-u*.5,y+.15,z,x+u*.35,y+1.45,z,.13,iron,rod)
  s.bar(x+u*.22,y+1.25,z-.55,x+u*.22,y+1.25,z+.55,.1,iron,rod)
  s.put(x+u*.4,y+1.55,z,.24,.24,.24,iron,eye)
  for(const v of [-1,1]){
    s.bar(x-u*.5,y+.13,z,x-u*.32,y+.3,z+v*.42,.13,iron,rod)
    s.bar(x-u*.32,y+.3,z+v*.42,x-u*.05,y+.72,z+v*.6,.11,iron,rod)
    s.put(x-u*.08,y+.66,z+v*.58,.2,.3,.2,iron,arc)
  }
}

const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const scene:Scene={name:'mykolaivFlotskyiBoulevard',points:[centre,...corners],margin:12,
  solids:[solidBox('scene/boulevard-statue',centre,8.6,8.6,out[0],out[1])],draw(w,s,o){
  const red=new Paving(w),grey=new Paving(w),n=9
  const at=(i:number,j:number)=>mix(mix(corners[0],corners[1],i/n),mix(corners[3],corners[2],i/n),j/n)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const middle=i===4||j===4
    ;(middle?red:grey).quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
  }
  o.add(grey.mesh(slabs),red.mesh(redPavers))
  const [x,z]=centre,grounds=[-4.3,4.3].flatMap(a=>[-4.3,4.3].map(b=>w.ground(x+a,z+b)))
  const y=Math.max(w.ground(x,z),...grounds),sink=y-Math.min(...grounds)+.3
  s.at(x,y,z,yaw)
  // The boulevard slopes here, so a plain footing levels the platform.
  s.put(0,-sink/2,0,8.8,sink,8.8,footing)
  s.put(0,.14,0,8.6,.28,8.6,granite)
  s.put(0,.42,0,7.8,.28,7.8,polished)
  for(const [a,h,t] of [[3.1,.3,granite],[2.75,.3,polished]] as const)s.put(0,a===3.1?.7:.98,0,a,h,a,t)
  s.put(0,2.75,0,2.35,3.3,2.35,granite,shaft)
  for(const v of [1.9,2.75,3.6])s.put(0,v,0,2.37-(v-1.1)*.118,.03,2.37-(v-1.1)*.118,0x54372f)
  s.put(0,4.48,0,2.15,.18,2.15,polished)
  s.coating=bronze
  s.put(0,4.64,0,1.5,.16,1.3,cast)
  figure(s,0,4.7,0,1.95,cast,{coat:.52,head:'peaked',beard:true,
    arms:[[[-.4,1.3,.02],[.02,1.38,.28]],[[.36,1.22,-.02],[.34,.9,.08]]]})
  s.bar(-.02,4.7+2.62,.52,.3,4.7+2.95,.78,.13,cast,rod)
  for(const u of [-1,1])for(const v of [-1,1]){
    s.put(u*3.65,.83,v*3.65,1.25,.55,1.25,granite)
    anchor(s,u*3.65,1.05,v*3.65,u)
  }
  // Chains sag between neighbouring blocks.
  const links=12
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2,c=Math.cos(a),e=Math.sin(a)
    const hang=(k:number):[number,number,number]=>{
      const t=k/links*2-1,px=3.1*t,h=1.35-.62*(1-t*t)
      return [px*c-3.65*e,h,px*e+3.65*c]
    }
    for(let k=0;k<links;k++)s.bar(...hang(k),...hang(k+1),k%2?.12:.08,iron,rod)
  }
  for(const [k,[px,pz]] of ([[25773,-14276.5],[25781.6,-14274],[25790,-14271.6],[25797.5,-14269.4]] as Point[]).entries())
    poplar(s,px,w.ground(px,pz),pz,15+k%3*1.6,k)
}}
export {scene}
