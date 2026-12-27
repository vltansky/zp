import type {Site} from './landmarks.ts'
import {carvings,lifeBasin} from './lifePlan.ts'
import {winter} from './season.ts'
import {lifeJets} from './sprayPlan.ts'
import {curtain,film,polishedGranite,rollingGranite,roughGranite,sheet} from './fountainWater.ts'
import {BoxGeometry,type BufferGeometry,CylinderGeometry,Euler,ExtrudeGeometry,IcosahedronGeometry,LatheGeometry,Quaternion,Shape,SphereGeometry,Vector2,type Material} from 'three'

const boulder=new IcosahedronGeometry(.5,1),block=new BoxGeometry()
const ball=new SphereGeometry(.5,40,28)
const ring=new CylinderGeometry(.5,.5,1,64),nozzle=new CylinderGeometry(.5,.5,1,8)
// Crest of the slab outline: a broad foot rising to an off-centre crest,
// extruded through its thickness and centred on the local z axis.
const crest=[[-.5,0],[.5,0],[.49,.16],[.46,.3],[.4,.42],[.34,.56],[.27,.66],[.16,.84],[.1,.9],[.04,1],[-.04,.97],
  [-.1,.94],[-.19,.84],[-.27,.72],[-.34,.6],[-.43,.46],[-.47,.33],[-.5,.2]]
// Split faces and chipped edges: a fixed jitter keeps every load identical.
const outline=new Shape(crest.map(([x,y],i)=>new Vector2(x+(y>0?.025*Math.sin(i*2.7):0),y>0?y+.02*Math.cos(i*1.9):0)))
const slab=new ExtrudeGeometry(outline,{depth:1,bevelEnabled:true,bevelSize:.05,bevelThickness:.09,bevelSegments:2}).translate(0,0,-.5)
// Polished coping in metres: vertical outer face, a rounded nosing and an
// inner chamfer down to the waterline.
const coping=new LatheGeometry([[0,0],[0,.25],[.016,.29],[.001,.335],[-.05,.362],[-.14,.37],[-.36,.37],[-.42,.355],[-.46,.325],[-.47,.24]]
  .map(([r,y])=>new Vector2(lifeBasin+r,y)),128)
// Water plane above the site base. lifeJets() is relative to it.
export const lifeLevel=.33

export function lifeFountain(s:Site,water:Material){
  const d=lifeBasin*2
  // Light grey bowl wall and coping (Commons 2010–2015), honed basin bed.
  s.put(0,-.34,0,d,1.18,d,0xa29e98,ring,polishedGranite)
  s.put(0,0,0,1,1,1,0xb4b0aa,coping,polishedGranite)
  s.put(0,lifeLevel-.02,0,d-.92,.04,d-.92,0x3d6c72,ring,water)
  // In December 2015 the city's tree stood on the bowl, so the middle is empty.
  if(!winter){
    // Rose-red drum with a black granite cap holding a shallow dish of
    // water. The cushion under the sphere spills over the cap edge.
    s.put(0,.86,0,3.26,1.08,3.26,0x9a6458,ring,polishedGranite)
    s.put(0,1.49,0,2.73,.19,2.73,0x34302e,ring,polishedGranite)
    s.put(0,1.575,0,2.5,.03,2.5,0x3d6c72,ring,water)
    s.put(0,1.49,0,2.78,.2,2.78,0xffffff,curtain,sheet)
    // Polished sphere, 1.3 m across (plaque), turning on its water cushion
    // under a thin film fed by the crown jets.
    s.put(0,1.63,0,.9,.1,.9,0x3f3633,block,polishedGranite)
    s.put(0,2.33,0,1.3,1.3,1.3,0x5e3631,ball,rollingGranite)
    s.put(0,2.33,0,1.33,1.33,1.33,0x6a6a6a,film,sheet)
    // Bronze nozzles for the rim arcs and uprights. The crown issues from
    // the sphere's own cushion and has no visible fitting.
    for(const j of lifeJets())if(j.height<1)s.put(j.x,lifeLevel+j.height-.04,j.z,.075,.09,.075,0x6e5238,nozzle,polishedGranite)
  }
  // Eight compositions on the plaque's themes: Chornobyl (the main one),
  // Cossack Mamai, the chumaks, Berehynia, the Scythians, the hunter,
  // Kamiana Mohyla and the steppe. Rough grey granite on low polished plinths: split
  // Chornobyl slabs with an inlaid atom, a broad "mountain" with a carved boss,
  // meander and loose boulders, a pillar capped by a boulder, a reclining
  // stone and paired uprights. Smalt bands in red, blue and gold (photos
  // 2010–2015, plaque). Which composition stands where is not mapped.
  const smalt=[0xa03a2e,0x2f5a8f,0xc9a23a]
  for(const [i,{x,z,a}] of carvings.entries()){
    const c=Math.cos(a),n=Math.sin(a),tone=[0x88847d,0x7c7872,0x918d86][i%3]
    // Local frame: u along the plinth, t towards the bowl.
    const at=(u:number,t=0):[number,number]=>[x+u*c-n*t,z-u*n-c*t]
    const put=(u:number,t:number,y:number,sx:number,sy:number,sz:number,tint:number,geo:BufferGeometry=boulder,turn=0,m:Material|null=roughGranite)=>{
      const [px,pz]=at(u,t)
      s.put(px,y,pz,sx,sy,sz,tint,geo,m??undefined,a+turn)
    }
    put(0,0,-.03,3.6,.56,1.6,0x5f5c59,block,0,polishedGranite)
    // Smalt bands run round the stone; both faces carry them.
    const band=(u:number,y:number,w:number,k:number,t=.36)=>{for(const f of [t,-t])put(u,f,y,w,.16,.03,smalt[k%3],block,0,null)}
    const top=.25
    switch(i%4){
      case 0:{
        // Two split slabs, the atom inlaid across both.
        for(const side of [-1,1])put(side*.68,0,top,1.2,1.75,.5,tone,slab,side*.04)
        const tilt=new Quaternion().setFromEuler(new Euler(Math.PI/2,a,0,'YXZ'))
        const [ex,ez]=at(0,.27)
        for(const r of [.75,.5,.18])s.put(ex,top+1.05,ez,r,.03+r*.02,r*(r>.6?.42:1),0x8e3b2c,ring,undefined,0,tilt)
        break
      }
      case 1:{
        const w=i===5?3.2:3.9,h=i===5?2:2.2
        put(0,0,top,w,h,.62,tone,slab,.03)
        for(const u of [-1.35,-.2,1.25])put(u,.6,.42,.9,.66,.8,0x9e9a93,boulder,u)
        const tilt=new Quaternion().setFromEuler(new Euler(Math.PI/2,a,0,'YXZ'))
        const [ex,ez]=at(-w*.08,.33)
        s.put(ex,top+h*.58,ez,.7,.08,.7,0x77736d,ring,polishedGranite,0,tilt)
        s.put(ex,top+h*.58,ez,.26,.12,.26,0x6b6863,ring,polishedGranite,0,tilt)
        band(-w*.22,top+h*.22,w*.3,i)
        break
      }
      case 2:{
        put(0,0,top,.95,2.5,.85,tone,slab)
        put(.05,-.05,top+2.62,1,.78,.9,0x9e9a93)
        band(0,top+1.1,.7,i,.45)
        break
      }
      default:{
        if(i===3){
          // Reclining stone, about 3 m long and 1.2 m high.
          put(0,0,top+.6,3.1,1.2,1.35,tone)
          band(-.3,top+.75,1.2,i,.7)
        }else{
          put(-.7,0,top,1.05,2.25,.7,tone,slab,.1)
          put(.75,0,top,.9,1.6,.66,tone,slab,-.08)
          band(-.7,top+.9,.7,i,.37)
        }
      }
    }
  }
}
