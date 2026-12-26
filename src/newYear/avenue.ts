import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {isDrive,type World} from '../geography.ts'
import {bulbPoints,Bulbs,festive} from './bulbs.ts'
import {comet,flake,star} from './kit.ts'

// Light figures under the street lamps and swags of bulbs over the main avenue.
// Invented: no photograph of the lamps on Sobornyi that December turned up.
// They follow the lamp list of the streamed pages, so they never hang in the air.
const main=/Соборний|Маяковського|Шевченка|Перемоги|Металург|Незалежн|Сталеварів/
const capacity=device.mobile?90:200
type Post={x:number;y:number;z:number;yaw:number;main:boolean;across:[number,number]}

export function avenueLights(world:World){
  const group=new T.Group()
  group.name='Avenue lights'
  const basic=(r:number,g:number,b:number)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b),side:T.DoubleSide})
  const figures=[flake(.82,.055),star(.72,.075),comet()].map((g,i)=>{
    const mesh=new T.InstancedMesh(g,[basic(1.5,2.1,3.2),basic(3,1.7,.55),basic(2.6,2.2,1.5)][i],capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0;mesh.name='Light figure';mesh.boundingSphere=new T.Sphere()
    group.add(mesh)
    return mesh
  })
  const hanger=new T.InstancedMesh(new T.BoxGeometry(.035,1,.035).translate(0,.5,0),new T.MeshStandardMaterial({color:0x4b5058,roughness:.7}),capacity)
  hanger.instanceMatrix.setUsage(T.DynamicDrawUsage)
  hanger.count=0;hanger.name='Figure hanger';hanger.boundingSphere=new T.Sphere()
  group.add(hanger)
  let swags:T.Points|undefined
  const known=new Map<string,Post|undefined>()
  const post=(x:number,y:number,z:number)=>{
    const id=x.toFixed(1)+','+z.toFixed(1)
    if(known.has(id))return known.get(id)
    const {edge,d}=world.street(x,z,true,true)
    let found:Post|undefined
    if(edge&&isDrive(edge.r)&&main.test(edge.r.name??'')&&d<edge.r.w/2+6){
      const dx=edge.b[0]-edge.a[0],dz=edge.b[1]-edge.a[1],l=Math.hypot(dx,dz)||1
      found={x,y,z,yaw:Math.atan2(dx,dz),main:/Соборний/.test(edge.r.name??''),across:[-dz/l,dx/l]}
    }
    known.set(id,found)
    return found
  }
  let seen:readonly number[]|undefined
  const matrix=new T.Matrix4(),turn=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),at=new T.Vector3()
  function hang(heads:readonly number[],eye:{x:number;z:number}){
    const posts:Post[]=[]
    for(let i=0;i<heads.length;i+=4){
      // Low globes and porch lamps carry a negative or small power.
      if(heads[i+3]<=0)continue
      const p=post(heads[i],heads[i+1],heads[i+2])
      if(p)posts.push(p)
    }
    const near=(p:Post)=>Math.hypot(p.x-eye.x,p.z-eye.z)
    posts.sort((a,b)=>near(a)-near(b))
    for(const f of [...figures,hanger])f.count=0
    const taken:Post[]=[]
    for(const p of posts){
      if(taken.length>=capacity)break
      // A double arm lights both carriageways from one pole: one figure each.
      if(taken.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<2.2))continue
      taken.push(p)
      const kind=Math.abs(Math.round(p.x*.11+p.z*.07))%3,f=figures[kind]
      turn.setFromAxisAngle(up,p.yaw)
      f.setMatrixAt(f.count++,matrix.compose(at.set(p.x,p.y-1.55,p.z),turn,one))
      hanger.setMatrixAt(hanger.count++,matrix.compose(at.set(p.x,p.y-.95,p.z),turn,one))
    }
    for(const f of [...figures,hanger]){f.instanceMatrix.needsUpdate=true;f.computeBoundingSphere()}
    // Every lamp of the avenue that has a partner across the carriageway.
    const bulbs=new Bulbs(),used=new Set<Post>(),colours=[festive.white,festive.ice,festive.white,festive.blue]
    for(const a of taken){
      if(!a.main||used.has(a)||bulbs.count>5200)continue
      let best:Post|undefined,least=9
      for(const b of taken){
        if(b===a||used.has(b)||!b.main)continue
        const dx=b.x-a.x,dz=b.z-a.z,side=Math.abs(dx*a.across[0]+dz*a.across[1]),along=Math.abs(dx*a.across[1]-dz*a.across[0])
        if(side>9&&side<34&&along<least){best=b;least=along}
      }
      if(!best)continue
      used.add(a).add(best)
      bulbs.swag([a.x,a.y-.35,a.z],[best.x,best.y-.35,best.z],.9,.3,colours,.4)
    }
    if(swags){group.remove(swags);swags.geometry.dispose();swags=undefined}
    if(bulbs.count){
      const g=bulbs.geometry()
      g.computeBoundingSphere()
      group.add(swags=bulbPoints(g))
      swags.name='Avenue swags'
    }
  }
  return {group,
    frame(heads:readonly number[],eye:{x:number;z:number}){
      if(heads===seen)return
      seen=heads
      hang(heads,eye)
    }}
}
