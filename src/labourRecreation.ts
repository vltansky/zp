import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fall,flaking,forged} from './parkFinish.ts'
import {terrainStep,terrainY} from './lawnField.ts'
import {painted,sandMaterial} from './playMaterials.ts'
import * as T from 'three'
import type {World} from './geography.ts'
import type {RegisterLandmark,Site} from './landmarks.ts'
import {equipment,frameEmbed,type Equipment} from './labourRecreationPlan.ts'

const red=0xd9382e,blue=0x275cba,yellow=0xffc934,green=0x189360,ink=0x263642,white=0xfff6df
const steel=0x647579,sea=0x37b5ce
const sides=[-1,1],tau=Math.PI*2
const globe=new T.SphereGeometry(.5,12,8)
const disk=new T.CylinderGeometry(.5,.5,1,24)
const ring=new T.TorusGeometry(.5,.031,6,32).rotateX(Math.PI/2)
const tube=new T.CylinderGeometry(.5,.5,1,24,1,true).rotateZ(Math.PI/2)
const hollow=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.62})
const turn=(angle:number)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),angle)

const tyre=new T.TorusGeometry(.265,.082,8,18,Math.PI+.4).rotateZ(-.2)
const stripe=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.45)

function sports(s:Site,kind:Equipment){
  if(kind==='bars'){
    for(let i=-1;i<=1;i++){
      const h=i===1?1.74:2.32
      s.bar(i*1.73,-.22,0,i*1.73,h,0,.092,blue)
      if(i)s.bar(0,h-.08,0,i*1.73,h-.08,0,.045,yellow)
    }
  }else if(kind==='rails'){
    for(const side of sides){
      const x=side*.41
      for(const d of sides)s.bar(x,-.15,d*1.18,x,1.21,d*1.18,.074,blue)
      s.bar(x,1.21,-1.45,x,1.21,1.45,.062,yellow)
    }
  }else if(kind==='ladder'||kind==='frame'){
    const high=kind==='ladder'
    for(const side of sides){
      for(const d of sides){
        const x=d*1.62,z=side*.6
        if(high)s.bar(x,-.24,z,x,2.26,z,.089,blue)
        else for(let i=0;i<7;i++)s.bar(x,i?i*.36-.1:-frameEmbed,z,x,(i+1)*.36-.1,z,.086,[blue,red,white][i%3])
      }
      s.bar(-1.62,2.24,side*.6,1.62,2.24,side*.6,.075,blue)
    }
    for(let i=-5;i<=5;i++)s.bar(i*.32,2.24,-.6,i*.32,2.24,.6,.042,high?red:blue)
    for(let i=1;i<8;i++)s.bar(-1.62,i*.28,-.6,-1.62,i*.28,.6,.045,high?blue:red)
  }else if(kind==='rings'){
    for(const d of sides){
      s.bar(d*1.7,-frameEmbed,0,d*1.7,2.85,0,.085,blue)
      s.bar(d*.32,2.06,0,d*.32,2.83,0,.026,ink)
      s.put(d*.32,1.95,0,.64,.64,.64,0xe2bc80,basketHoop,undefined,0,turn(-Math.PI/2))
    }
    s.bar(-1.7,2.82,0,1.7,2.82,0,.07,blue)
  }else if(kind==='vault'){
    // Opening photo 8870: dark and yellow diagonals on the two concrete faces.
    s.put(0,.59,0,1.18,1.42,2.76,0x91887e)
    // The May 2016 film shows painted concentric circles on the ends,
    // striped side faces and short red landing mats at their feet.
    for(const d of sides){
      s.put(d*.595,.75,0,.016,1.08,2.76,0x413e41)
      for(const [i,size] of [.94,.75,.55,.36,.19].entries())
        s.put(.03,.82,d*(1.409+i*.006),size,.014,size,[0x4f8032,0xa39ec8,0x373691,0x41a99e,0x334281][i],disk,undefined,0,turn(Math.PI/2))
      for(let i=-4;i<=4;i++)s.put(d*.608,.75,i*.27,.014,1.17,.12,0xeabd59,undefined,undefined,0,stripe)
    }
  }else if(kind==='table'){
    for(const side of sides)s.put(0,.37,side*1.44,1.4,.97,.23,0xaaa49a)
    s.put(0,.87,0,1.4,.2,3.12,0xc2bcb0)
    s.put(0,.98,0,1.4,.025,3.12,0xdab653)
  }else if(kind==='tyres'){
    for(let i=-5;i<=5;i++)s.put(0,.02,i*.64,1,1,1,i%2?0x78bbcc:0xf5d99a,tyre)
  }
}

// Sample the same triangles as groundGrid. Flat boxes cut through the hill
// in alternating rows. The last half tiles follow the diagonal exit path.
function rubber(group:T.Group,w:World){
  const points:number[]=[],colors:number[]=[],indices:number[]=[]
  const west=540,north=576,cols=8
  const heights=Array.from({length:(cols+1)*9},(_,i)=>
    w.height(west+i%(cols+1)*terrainStep,north+Math.floor(i/(cols+1))*terrainStep))
  const y=(i:number)=>heights[i]
  function tile(x:number,z:number,size:number,tint:number,half=false){
    const color=new T.Color(tint),base=points.length/3
    for(const dz of [z===578?1.004:.004,size-.004])for(const dx of [x===542?1.004:.004,size-.004]){
      points.push(x+dx,terrainY(x+dx-west,z+dz-north,cols,y)+.024,z+dz)
      colors.push(color.r,color.g,color.b)
    }
    indices.push(base,base+2,base+1)
    if(!half)indices.push(base+1,base+2,base+3)
  }
  for(let x=542;x<560;x+=2)for(let z=578;z<604;z+=2){
    if(x+z<1152)tile(x,z,2,x<550?0xbe904e:(x+z)%3?0xa74640:0xa0433e,x+z===1150)
  }
  // Smaller tiles keep both sides of each landing flush with the slope.
  for(const [kind,x,z] of equipment)if(kind==='vault'){
    for(let i=-2;i<2;i++)for(let j=-1;j<1;j++)tile(x+i,z+j,1,0x993937)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat=new T.Mesh(geo,sandMaterial)
  mat.receiveShadow=true
  group.add(mat)
}

const slat=new RoundedBoxGeometry(1,1,1,1,.035)
const basketHoop=new T.TorusGeometry(.192,.013,6,28).rotateX(Math.PI/2)
const patina=0x326850
function parkSeat(s:Site){
  for(const d of sides){
    s.put(d*.286,.428,0,.031,.065,2.15,patina,undefined,forged)
    s.put(0,.424,d*1.06,.58,.063,.032,patina,undefined,forged)
    for(const a of sides)s.put(d*.24,.159,a*.82,.055,.56,.057,patina,undefined,forged)
    s.put(0,.105,d*.82,.51,.054,.055,patina,undefined,forged)
  }
  for(let i=-7;i<=7;i++){
    if(i===3||i===4)continue
    const z=i*.14
    s.put(0,.447,z,.55,.045,.114,i%3?0xffffff:0xb9cdaa,slat,flaking)
    for(const x of [-.235,.235])s.put(x,.472,z,.021,.009,.021,steel,globe,forged)
  }
}
function parkBasket(s:Site){
  for(const d of sides){
    s.bar(d*.225,-.118,0,d*.225,.806,0,.033,patina)
    s.put(d*.21,.575,0,.085,.053,.053,steel,globe,forged)
  }
  for(const y of [.234,.497,.758])s.put(0,y,0,1,1,1,patina,basketHoop,forged)
  for(let i=0;i<24;i++){
    const a=i*tau/24
    for(const d of sides)s.bar(.187*Math.sin(a),.232,.187*Math.cos(a),
      .187*Math.sin(a+d*.76),.762,.187*Math.cos(a+d*.76),.007,patina)
  }
  s.put(0,.232,0,.38,.027,.38,patina,disk,forged)
  for(let i=0;i<10;i++){
    const a=i*2.4
    s.put(.079*Math.sin(a),.31+i*.047,.079*Math.cos(a),.129,.18,.119,[ink,white,0x9b4234,0xadb198][i%4],slat,undefined,a,turn(a))
  }
  s.put(.024,.792,0,.099,.246,.099,0x537e64,disk,undefined,0,turn(-.57))
  s.put(.024,.791,0,.102,.081,.102,0xb64932,disk,undefined,0,turn(-.57))
  s.put(.024,.91,-.074,.042,.073,.042,green,disk,undefined,0,turn(-.57))
}

function lower(s:Site,kind:Equipment,x:number){
  if(kind==='tunnel'){
    s.put(0,.76,0,2.25,.99,.99,sea,tube,hollow)
    for(const d of sides){
      const x=d*1.07,c=d<0?green:yellow
      for(const z of sides)s.bar(x,-.12,z*.59,x,.82,z*.59,.092,c)
      for(let i=0;i<12;i++){
        const a=i*tau/24,b=(i+1)*tau/24
        s.bar(x,.82+.59*Math.sin(a),.59*Math.cos(a),x,.82+.59*Math.sin(b),.59*Math.cos(b),.09,c)
      }
    }
  }else if(kind==='fence'){
    for(let i=-8;i<=8;i++)s.bar(i*.37,-.12,0,i*.37,.67,0,.032,0x304839)
    for(const h of [.16,.64])s.bar(-3,h,0,3,h,0,.042,0x304839)
  }else if(kind==='light'){
    s.bar(0,-.09,0,0,3.88,0,.104,white)
    s.put(0,3.88,0,.55,.1,.53,white)
    s.put(0,4.26,0,.41,.69,.41,0xe9edda)
    for(const d of sides)s.put(d*.22,4.23,0,.055,.66,.46,white)
    s.put(0,4.63,0,.59,.092,.59,white)
  }else if(kind==='bench'){
    if(x===507)parkSeat(s)
    else{
      for(const z of [-.83,.83])s.put(0,.17,z,.62,.51,.18,0x85827b)
      for(let i=-1;i<=1;i++)s.put(i*.177,.466,0,.165,.072,2.15,i?0x856444:0x987859)
      for(const z of [-.83,.83])s.bar(-.27,.39,z,-.34,.98,z,.047,steel)
      s.put(-.31,.8,-.34,.077,.123,1.29,0x846444)
      s.put(-.34,.94,0,.077,.106,2.12,0x67584a)
      for(const z of [-.83,.83])for(const x of [-.18,.18])s.put(x,.51,z,.028,.012,.028,steel,globe)
    }
    // A branch-covered drain beside the older walk. Keep the surface walkable.
    s.put(.18,.01,2.98,.99,.082,.99,0x827b6d,disk)
    s.put(.18,.06,2.98,.75,.023,.75,0x252722,disk)
    for(let i=-2;i<=2;i++){
      const u=.18+i*.12
      s.bar(u-.27,.095,2.45,u+.26,.11,3.53,.054,0x695037)
      s.bar(u,.1,2.97,u-.26,.14,3.33,.029,0x78573a)
    }
  }else{
    if(x===507)return parkBasket(s)
    s.put(0,.36,0,.5,.79,.5,0x776f61)
    s.put(0,.76,0,.41,.025,.41,ink)
    for(let i=0;i<6;i++)s.put(Math.sin(i)*.13,.79,Math.cos(i)*.14,.115,.13,.1,i%2?white:0x8b986e,globe)
  }
}

function draw(s:Site,kind:Equipment,x:number){
  switch(kind){
    case 'rings':case 'frame':case 'table':case 'tyres':case 'ladder':case 'rails':case 'bars':case 'vault':return sports(s,kind)
    default:return lower(s,kind,x)
  }
}

export function recreationSites(w:World,make:()=>Site,add:RegisterLandmark){
  // Separate the clusters so the downhill courts can be culled independently.
  const clusters=new Map<number,(typeof equipment)[number][]>()
  for(const piece of equipment){
    const [,,z]=piece
    const key=Math.floor(z/128)
    const cluster=clusters.get(key)
    if(cluster)cluster.push(piece)
    else clusters.set(key,[piece])
  }
  for(const [key,cluster] of clusters)add('labour-recreation-'+key,cluster.map(([,x,z])=>[x,z]),10,group=>{
    const s=make()
    // The overview casts distant shadows too. Keep small play equipment
    // within the same range as the rail district props.
    s.range=420
    s.coating=painted
    if(cluster.some(([kind])=>kind==='tyres'))rubber(group,w)
    for(const [kind,x,z] of cluster){
      s.at(x,w.ground(x,z),z,kind==='bench'&&x>510?Math.PI:0)
      draw(s,kind,x)
      if(kind==='bench')fall(s,w,x,z,1.42,2.64,168)
    }
    s.finish(group)
  })
}
