import {bowlStone,carveBowl,stackProfile} from './khortytsia/threeStacks.ts'
import * as T from 'three'
import {random} from './geography.ts'
import type {Boulder} from './talus.ts'

// One mesh per surveyed outline preserves island-level culling even though
// the joints, broken shoulders and crown of each block are different.
export function graniteRidge(rocks:Boulder[]){
  const position:number[]=[],color:number[]=[]
  type Vertex=[number,number,number,number]
  const bowl=bowlStone(rocks)
  for(const rock of rocks){
    if(rock===bowl){carveBowl(rock,position,color);continue}
    const {x,y,z,r,height,angle,shade,slab}=rock
    const profile=stackProfile(rock)
    const rng=random(Math.round(x*100)*7385609^Math.round(z*100)*1934963)
    const c=Math.cos(angle),s=Math.sin(angle)
    // Tall blocks need a broader cap or the same dip reads as a spire.
    const relief=Math.min(1,height/r)
    const tilt=(.19+.36*rng())/(1+.75*relief)*(slab?.42:1)
    const width=profile?profile.width+.13*rng():slab?.59+.19*rng():.31+.39*rng()+.08*relief,lean=rng()*.4-.14
    function point(u:number,v:number,h:number,tone:number):Vertex{
      return [x+r*(u*c+v*s),y+h,z+r*(v*c-u*s),tone*shade*(profile?.tone??1)]
    }
    function triangle(...vertices:Vertex[]){
      for(const [a,b,d,t] of vertices){
        position.push(a,b,d)
        color.push(t*.93,t*.98,t*1.04)
      }
    }
    const peak=point(lean+.14,rng()*.32-.16,height*(.88+.09*rng()),1.03)
    const sides=9,split=Math.floor(rng()*sides)
    const columns:Vertex[][]=[]
    for(let i=0;i<sides;i++){
      const a=(i+rng()*.38)*2*Math.PI/sides
      const edge=(v:number)=>Math.sign(v)*Math.abs(v)**.74
      const u=edge(Math.cos(a)),v=edge(Math.sin(a))
      const foot=.91+rng()*.16,notch=i===split
      const shoulder=notch?.52:.68+rng()*.33
      const dip=profile?.dip===undefined?u:u*Math.cos(angle-profile.dip)+v*Math.sin(angle-profile.dip)
      const top=profile?height*(.9+profile.tilt*dip-.07*rng()-(notch?.1:0)):
        height*(.86+tilt*u*.79-.13*rng()-(notch?.22:0))
      // Only a shallow skirt may extend through the distant water plane.
      columns.push([
        point(u*foot,v*foot,-.025,.56),
        point(u*foot*.98,v*foot*.98,top*(.12+.21*rng()),.81),
        point(u*shoulder+lean*.7,v*shoulder,top*(.62+.25*rng()),notch?.6:.94),
        point(u*width+lean,v*width,top,notch?.78:1)
      ])
    }
    // Broken-off wedges lean against the foot and share its waterline.
    if(r>1.4&&!bowl){
      const side=rng()<.5?-1:1
      const h=Math.min(height*.49,r*.36)*(.6+.6*rng())
      const lip:Vertex[]=[],base:Vertex[]=[]
      for(let i=0;i<5;i++){
        const a=i*2*Math.PI/5
        const u=.03+.51*Math.cos(a),v=side*.85+.25*Math.sin(a)
        base.push(point(u,v,-.02,.53))
        lip.push(point(u*.82,v*.9,h*(.78+u*.67),.88))
      }
      const crest=point(.13,side*.82,h,1)
      for(let i=0;i<5;i++){
        const j=(i+1)%5
        triangle(base[i],lip[i],base[j])
        triangle(base[j],lip[i],lip[j])
        triangle(lip[i],crest,lip[j])
      }
    }
    for(let i=0;i<sides;i++){
      const a=columns[i],b=columns[(i+1)%sides]
      for(let j=0;j<3;j++){
        triangle(a[j],a[j+1],b[j])
        triangle(b[j],a[j+1],b[j+1])
      }
      triangle(a[3],peak,b[3])
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.computeVertexNormals()
  return g
}
