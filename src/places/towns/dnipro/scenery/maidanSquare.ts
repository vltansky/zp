import {carousel,carouselRadius} from '../parts/carousel.ts'
import {pave,spot,turn,type Plan} from '../parts/paving.ts'
import {bench,cloth,lamp,stripes,umbrella,youngTree} from '../parts/plazaFurniture.ts'
import {solidBox,solidRound,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// The paved side of Героїв Майдану square, between the department store and the
// Passage. The stage, stands and hoardings on the photos were temporary.
// Local x runs along the avenue, local z toward it; the way through is at x 22-31.
const plan:Plan={p:[28448.36,284.62],u:[.795,.606]}
const ride:Point=[43,-15],booth:Point=[19,-5]
const lamps:Point[]=[[18,-15],[34,-3],[18,-31],[34,-28],[50,-3],[4,1.5]]
const trees:Point[]=[[8,-8],[53,-32],[16,-38]]
const umbrellas:Point[]=[[5,-17],[9.6,-17],[5,-21.6],[9.6,-21.6],[5,-26.2],[9.6,-26.2]]
const benches:[number,number,1|-1][]=[[34,-7,1],[33.2,-24.5,-1],[14,-12,1],[39,-1,1],[46,-1,1]]
const red=0xb9302c,cream=0xf1ece0,wood=0x4b3a30
const roof=[[1.75,2.5],[1.75,2.8],[.85,3.3],[.06,4.2]] as const
const roofs=[stripes(32,0,roof,true),stripes(32,1,roof,true)]

const at=(p:Point)=>spot(plan,...p)
const box=(id:string,p:Point,w:number,d:number)=>solidBox(`dnipro/maidan/${id}`,at(p),w,d,...plan.u)
const scene:Scene={name:'dniproMaidanSquare',points:[[0,-40],[57,-40],[57,4],[0,4],[28,-18]].map(p=>at(p as Point)),margin:8,
  solids:[...solidRound('dnipro/maidan/carousel',at(ride),carouselRadius),box('booth',booth,2.5,2.5),
    ...lamps.map((p,i)=>box(`lamp${i}`,p,.34,.34)),...trees.map((p,i)=>box(`tree${i}`,p,1.8,1.8)),
    ...umbrellas.map((p,i)=>box(`table${i}`,p,1,1)),...benches.map(([x,z],i)=>box(`bench${i}`,[x,z],2,.6))],
  *draw(w,s,out){
    out.add(pave(w,plan,[.5,57.7],[-45,5]))
    yield
    const yaw=turn(plan),stand=(p:Point)=>{const q=at(p);s.at(q[0],w.ground(...q)+.05,q[1],yaw)}
    stand(ride);carousel(s)
    yield
    stand(booth)
    s.put(0,1.35,0,2.5,2.9,2.5,wood);s.put(0,1.85,0,1.7,1.1,2.54,0x29211d);s.put(0,1.85,0,2.54,1.1,1.7,0x29211d)
    s.put(0,1.22,0,2.9,.07,2.9,0x7a6150)
    for(const [i,g] of roofs.entries())s.put(0,0,0,1,1,1,i?cream:red,g,cloth)
    for(const [i,p] of lamps.entries()){stand(p);lamp(s,0,0,0,i%2===1)}
    for(const [i,p] of trees.entries()){stand(p);youngTree(s,0,0,0,6+i*.7,i*1.3)}
    for(const p of umbrellas){stand(p);umbrella(s,0,0,0,0x2c5138)}
    for(const [x,z,side] of benches){stand([x,z]);bench(s,0,0,0,side)}
  }}
export {scene}
