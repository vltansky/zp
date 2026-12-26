import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {random} from './geography.ts'
import {branch,limbs} from './crownGeometry.ts'

// A crown a few steps from the player: the twelve limbs of the instanced
// crown carry side branches, and every branch carries small bent leaf
// clusters. The two flat silhouettes and the wide fans of the same tree fade
// out over the same metres in the shader, so nothing here knows about pages.
const up=new T.Vector3(0,1,0)
const heart=new T.Vector3(0,.03,0)

// Keep leaf roots inside the crown the survey measured. The broad crown is an
// egg with its widest part below the middle, the column a spindle.
function inside(p:T.Vector3,column:boolean){
  const v=T.MathUtils.clamp((p.y+.38)/.85,0,1)
  const most=column?.25*Math.min(1,.45+2*v)*(1-v)**.8:.32*Math.sqrt(Math.max(0,1-(2*v**.86-1)**2))
  const r=Math.hypot(p.x,p.z)
  p.y=T.MathUtils.clamp(p.y,column?-.23:-.29,.45)
  if(r>most)p.setX(p.x*most/r).setZ(p.z*most/r)
  return p
}

// Five corners of a folded leaf quad. The texture is empty in its lower
// corners, so both collapse into the root at the twig.
const corners=[[-.5,1],[.5,1],[-.5,.5],[.5,.5],[0,0]] as const
const faces=[0,2,1,2,3,1,2,4,3]

class LeafMesh{
  private position:number[]=[]
  private normal:number[]=[]
  private uv:number[]=[]
  private color:number[]=[]
  private bough:number[]=[]
  private clusters:[distance:number,base:number][]=[]
  private p=new T.Vector3()
  private turn=new T.Quaternion()
  private lean=new T.Quaternion()
  add(at:T.Vector3,out:T.Vector3,size:number,turn:number,shade:number,column:boolean,bough:number){
    const base=this.position.length/3,{p}=this
    this.lean.setFromUnitVectors(up,out).multiply(this.turn.setFromAxisAngle(up,turn))
    for(const [u,v] of corners){
      p.set(u*size,v*size*1.12,size*(.17*Math.sin(v*Math.PI)-.12*Math.abs(u))).applyQuaternion(this.lean)
      // A poplar is about four times as tall as wide. Undo that here, or its
      // leaves hang as long smears.
      if(column)p.set(p.x*1.4,p.y*.65,p.z*1.4)
      p.add(at)
      // The tip of a long shoot may not outgrow the silhouette it replaces.
      const r=Math.hypot(p.x,p.z)
      if(r>.45)p.setX(p.x*.45/r).setZ(p.z*.45/r)
      p.y=T.MathUtils.clamp(p.y,column?-.29:-.34,.52)
      this.position.push(p.x,p.y,p.z)
      // Light the crown as one round body: leaves face away from its heart.
      p.sub(heart).normalize()
      this.normal.push(p.x,p.y,p.z)
      // Not zero, so the wind moves the leaves. The fraction names the side
      // branch: every tree lacks a few of them, each tree others.
      this.bough.push(-1-bough)
      this.uv.push(u+.5,v)
      const light=shade*(.8+.3*v)
      this.color.push(light*.85,light*.91,light*.7)
    }
    this.clusters.push([at.distanceToSquared(heart),base])
  }
  build(){
    // Outer leaves first: they hide the inner ones before those are shaded.
    this.clusters.sort((a,b)=>b[0]-a[0])
    const index=this.clusters.flatMap(([,base])=>faces.map(i=>base+i))
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.setAttribute('crownFoot',new T.Float32BufferAttribute(this.bough,1))
    g.setIndex(index)
    g.name='fine-crown'
    return g
  }
}

export function fineCrown(column=false){
  const leaves=new LeafMesh(),twigs:T.BufferGeometry[]=[],r=random(column?5167:2089)
  // One side branch from `start`, with `count` clusters along it.
  const sideBranch=(start:T.Vector3,dir:T.Vector3,length:number,count:number,t:number)=>{
    const across=new T.Vector3().crossVectors(up,dir).normalize(),bough=r()*.99
    const elbow=inside(start.clone().addScaledVector(dir,length*.5),column)
    const bend=dir.clone().addScaledVector(up,.35-.7*r()).normalize()
    const tip=inside(elbow.clone().addScaledVector(bend,length*.5),column)
    for(const twig of [branch(start,elbow,.0042,.0026),branch(elbow,tip,.0026,0)]){
      const count=twig.getAttribute('position').count
      twigs.push(twig.setAttribute('crownFoot',new T.Float32BufferAttribute(new Float32Array(count).fill(-1-bough),1)))
    }
    for(let n=0;n<count;n++){
      const f=(n+1)/count,at=f<.5?start.clone().lerp(elbow,f*2):elbow.clone().lerp(tip,f*2-1)
      const out=dir.clone().addScaledVector(across,(n%2?1:-1)*(.9-.6*f)).addScaledVector(up,.35*(r()-.25))
        .addScaledVector(new T.Vector3(at.x,0,at.z).normalize(),.4*r()).normalize()
      // Leaves deep in the crown and near its foot see little sky.
      const depth=Math.min(1,Math.hypot(at.x,at.z)/.38),rise=Math.min(1,(at.y+.32)/.7)
      const shade=(.6+.4*Math.max(depth,rise*.85))*(.76+.3*rise)*(.88+.24*r())
      // Poplar shoots point up along the stem and shorten toward the spire.
      if(column)out.addScaledVector(up,1.1).normalize()
      const taper=column?1.12-.75*Math.min(1,Math.max(0,(at.y+.1)/.55)):1-.2*t
      leaves.add(at,out,Math.min((.152+.06*r())*taper,(.48-Math.hypot(at.x,at.z))*.95),r()*Math.PI*2,shade,column,bough)
    }
  }
  for(const [j,{t,a,joint,origin,reach}] of limbs().entries()){
    const spin=new T.Matrix4().makeRotationY(a)
    const from=joint.clone().applyMatrix4(spin),to=origin.clone().applyMatrix4(spin)
    const outward=new T.Vector3(Math.sin(a),0,Math.cos(a)),side=new T.Vector3(outward.z,0,-outward.x)
    // The lowest limbs hang a little, the highest close the top.
    const lift=column?-.5+1.1*t:-.3+1.05*t-1.1*Math.max(0,1-t*2.4)
    for(let k=0;k<7;k++){
      const s=k/6,sign=(k+j)%2?1:-1
      const dir=outward.clone().multiplyScalar(.35+.65*s)
        .addScaledVector(side,sign*(1.05-.75*s)*(.7+.5*r()))
        .addScaledVector(up,lift+.7*(r()-.4)).normalize()
      sideBranch(from.clone().lerp(to,s),dir,reach*(.6+.32*r()),5,t)
    }
  }
  // The leader carries the last leaves up to the measured height.
  for(let k=0;k<4;k++){
    const a=k*2.39996
    sideBranch(new T.Vector3(0,.2+.05*k,0),new T.Vector3(.45*Math.sin(a),1,.45*Math.cos(a)).normalize(),.2+.02*k,5,1)
  }
  return {crown:leaves.build(),twigs:mergeGeometries(twigs)}
}

export type FineTree={matrix:T.Matrix4;color:T.Color;column:boolean}
export const most=64,range=22

// Two metres of slack covers the walk to the next update. A dense grove
// shortens the range instead of leaving whole trees without a crown.
export function nearTrees(all:readonly FineTree[],eye:T.Vector3){
  const near:{tree:FineTree;d:number}[]=[]
  for(const tree of all){
    const e=tree.matrix.elements,d=Math.hypot(e[12]-eye.x,e[14]-eye.z)
    if(d<range+2)near.push({tree,d})
  }
  near.sort((a,b)=>a.d-b.d)
  return {trees:near.slice(0,most).map(n=>n.tree),range:near.length>most?Math.max(0,Math.min(range,near[most].d-2)):range}
}
