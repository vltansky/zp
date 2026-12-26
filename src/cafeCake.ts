import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {CafeSeat} from './cafeSeats.ts'

// A slice of «Іній», the Zaporizhzhia cake, beside every coffee: two sponges,
// a meringue between them, caramel cream, crumbs outside, a protein-cream rose.
// Layers follow photographs of the cake: docs/cafes.md.
const bites=6,length=.115,half=.33,high=.062
const layers:readonly (readonly [height:number,tint:number])[]=[
  [.017,0xdfbd78],[.006,0xb98a4e],[.013,0xefe4cd],[.006,0xb98a4e],[.014,0xdfbd78],[.006,0xf7f3ea]]

function painted(g:T.BufferGeometry,tint:number){
  const part=g.index?g.toNonIndexed():g,n=part.attributes.position.count,c=new T.Color(tint),colors=new Float32Array(3*n)
  for(let i=0;i<n;i++)c.toArray(colors,3*i)
  part.setAttribute('color',new T.BufferAttribute(colors,3))
  part.deleteAttribute('uv')
  return part
}
/** One layer of one bite: a slab between two radii of the wedge. */
function slab(near:number,far:number,low:number,top:number,tint:number){
  const at=(r:number,k:number):[number,number]=>[r-length*.55,k*Math.tan(half)*r]
  const [a,b,c,d]=[at(near,-1),at(far,-1),at(far,1),at(near,1)],p:number[]=[]
  const quad=(...q:[number,number,number][])=>{for(const i of [0,1,2,0,2,3])p.push(...q[i])}
  const v=(q:[number,number],y:number):[number,number,number]=>[q[0],y,q[1]]
  quad(v(a,top),v(d,top),v(c,top),v(b,top))
  for(const [m,n] of [[a,b],[b,c],[c,d],[d,a]])quad(v(m,low),v(m,top),v(n,top),v(n,low))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.computeVertexNormals()
  return painted(g,tint)
}
let made:{slice:T.BufferGeometry;starts:number[];plate:T.BufferGeometry;look:T.MeshStandardMaterial}|undefined
function shapes(){
  if(made)return made
  const parts:T.BufferGeometry[]=[],starts:number[]=[]
  let count=0
  const add=(g:T.BufferGeometry)=>{parts.push(g);count+=g.attributes.position.count}
  for(let i=0;i<bites;i++){
    starts.push(count)
    const near=length*Math.max(.02,i/bites),far=length*(i+1)/bites
    let y=.006
    for(const [h,tint] of layers){add(slab(near,far,y,y+h,tint));y+=h}
    if(i===bites-1){
      add(slab(length,length*1.035,.006,.006+high-.004,0xb98d4c))
      for(const k of [-.8,-.27,.27,.8]){const g=new T.SphereGeometry(.0085,8,6);g.scale(1,.8,1);g.translate(length*.4,.071,k*Math.tan(half)*length);add(painted(g,0xfaf7f0))}
    }
    if(i===3){
      for(const [r,h,up,tint] of [[.0125,.006,.071,0xe79aa8],[.0095,.007,.0755,0xefb0ba],[.0055,.007,.080,0xe58c9d]] as const){
        const g=new T.CylinderGeometry(r,r*.7,h,9);g.translate(.012,up,.002);add(painted(g,tint))
      }
      for(const k of [-1,1]){const g=new T.SphereGeometry(.007,7,5);g.scale(1.5,.35,.75);g.rotateY(k*.8);g.translate(.0,.0705,k*.0125);add(painted(g,0x5fa648))}
    }
  }
  starts.push(count)
  const rim=new T.LatheGeometry([[0,0],[.052,0],[.056,.002],[.083,.009],[.082,.0105],[.054,.0045],[0,.0045]].map(([x,y])=>new T.Vector2(x,y)),28)
  made={slice:mergeGeometries(parts)!,starts,
    plate:painted(rim,0xf1f1ee),
    look:new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide})}
  return made
}

/** Plate and slice on the table. One bite follows each sip of coffee. */
export function cafeCake(){
  const group=new T.Group()
  group.name='Cafe cake'
  group.visible=false
  let slice:T.Mesh|undefined,eaten=0
  const show=()=>{
    const {starts}=shapes(),last=starts[bites]
    slice!.geometry.setDrawRange(starts[eaten],last-starts[eaten])
    slice!.visible=eaten<bites
  }
  return {
    group,
    get left(){return bites-eaten},
    serve(seat:CafeSeat){
      group.visible=seat.drink==='coffee'
      if(!group.visible)return
      if(!slice){
        const {slice:cake,plate,look}=shapes()
        // Each guest eats at their own pace, so the draw range is their own.
        const own=new T.BufferGeometry()
        for(const [name,a] of Object.entries(cake.attributes))own.setAttribute(name,a)
        slice=new T.Mesh(own,look)
        group.add(slice,new T.Mesh(plate,look))
        for(const m of group.children)m.castShadow=m.receiveShadow=true
      }
      const [ox,oz]=seat.outward,dx=seat.cup[0]-seat.table[0],dz=seat.cup[2]-seat.table[1]
      // The cup stands to one side of the guest, the plate to the other.
      const across=dz*ox-dx*oz,side=across>0?-1:1
      group.position.set(seat.table[0]+ox*.16-oz*side*.105,seat.cup[1],seat.table[1]+oz*.16+ox*side*.105)
      group.rotation.y=Math.atan2(-oz,ox)+side*.35+Math.PI
      eaten=0;show()
    },
    bite(){if(group.visible&&eaten<bites){eaten++;show()}},
    clear(){group.visible=false},
    dispose(){group.removeFromParent();slice?.geometry.dispose()}
  }
}
