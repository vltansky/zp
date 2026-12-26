import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {flaredTrunk} from './rootFlare.ts'

type Band=[v:number,left:number,right:number]

// Inscribe the alpha-tested silhouettes in three strips. Widths are distances
// from the trunk fitted to 512 px alpha > 71, padded for linear filtering.
// Identical UV and position outlines keep the depth pass in sync with color.
function card(base:number,bands:Band[]){
  const g=new T.PlaneGeometry(1,1,1,bands.length-1)
  const uv=g.getAttribute('uv'),p=g.getAttribute('position')
  const bottom=bands[0][0],top=bands.at(-1)![0]
  for(const [row,[v,left,right]] of bands.entries()){
    const i=(bands.length-1-row)*2
    const y=base+(1-base)*(v-bottom)/(top-bottom)-.48
    p.setXY(i,-left,y);p.setXY(i+1,right,y)
    uv.setXY(i,.5-left,v);uv.setXY(i+1,.5+right,v)
  }
  // Shared attribute, not per instance. Negative values above the lower
  // 6.4% keep the taper independent of the number of silhouette strips.
  const foot=Array.from({length:p.count},(_,i)=>1-(p.getY(i)-p.getY(p.count-1))/.064)
  g.setAttribute('crownFoot',new T.Float32BufferAttribute(foot,1))
  // Different maps crop the crown at different UVs. Lighting spans the
  // real silhouette, from the lowest foliage to the measured leader.
  const rise=Array.from({length:p.count},(_,i)=>(uv.getY(i)-bottom)/(top-bottom))
  g.setAttribute('crownRise',new T.Float32BufferAttribute(rise,1))
  g.setAttribute('backed',new T.Float32BufferAttribute(new Float32Array(p.count),1))
  g.name='survey-crown'
  return g
}

// Match the order of foliage.leaves and Species in treeSurvey.ts. The mesh starts inside a separate stem,
// even in distant tiles. Every tip uses the same survey height convention.
export const canopyCards=[
  card(.135,[[.048,.13,.39],[.19,.49,.5],[.43,.5,.48],[.71,.28,.16]]),
  card(.18,[[.255,.11,.29],[.44,.45,.39],[.76,.39,.41],[1,.06,.06]]),
  card(.14,[[.109,.27,.48],[.24,.45,.49],[.48,.5,.5],[.865,.13,.085]]),
  card(.14,[[.056,.38,.3],[.166,.5,.5],[.27,.49,.5],[.799,.13,.18]]),
  card(.125,[[.116,.14,.14],[.33,.31,.3],[.72,.25,.23],[.95,.07,.1]]),
  // Local species baked by data/crowns/bake.mjs; bands from its bands.json.
  // Horse chestnut, white acacia, maple, Siberian elm, pyramidal poplar,
  // silver birch, white mulberry.
  card(.14,[[.237,.3,.34],[.453,.36,.41],[.683,.36,.43],[.956,.21,.21]]),
  card(.15,[[.185,.37,.46],[.421,.38,.46],[.673,.41,.46],[.972,.21,.21]]),
  card(.13,[[.13,.43,.41],[.333,.45,.47],[.55,.45,.47],[.808,.17,.17]]),
  card(.12,[[.04,.19,.4],[.253,.32,.48],[.48,.32,.48],[.749,.14,.14]]),
  card(.12,[[.181,.06,.07],[.417,.07,.08],[.669,.08,.08],[.968,.05,.05]]),
  card(.14,[[.173,.3,.3],[.407,.34,.4],[.657,.34,.4],[.954,.22,.22]]),
  card(.14,[[.151,.38,.43],[.395,.47,.46],[.655,.47,.46],[.964,.2,.2]])
]

const up=new T.Vector3(0,1,0)
// Broadleaf stems narrow toward the fork: about 0.65 of the girth just above
// the root flare, as on the boulevard lindens and chestnuts. The shared flare
// stays a near-cylinder for conifers, poplars and the lime sleeve, which
// follows flaredTrunk's rows; only the top ring moves, so the sleeve (below
// 1.25 m) still covers the bark. Shading follows the cone, seam kept smooth.
function taper(g:T.BufferGeometry,top:number){
  const t=g.clone(),p=t.getAttribute('position')
  for(let i=0;i<p.count;i++)if(p.getY(i)>.49){p.setX(i,p.getX(i)*top);p.setZ(i,p.getZ(i)*top)}
  t.computeVertexNormals()
  const n=t.getAttribute('normal'),ring=p.count/4,a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<p.count;i+=ring){
    a.fromBufferAttribute(n,i).add(b.fromBufferAttribute(n,i+ring-1)).normalize()
    n.setXYZ(i,a.x,a.y,a.z);n.setXYZ(i+ring-1,a.x,a.y,a.z)
  }
  return t
}
export const crownStem=taper(flaredTrunk,.77)

// The mark that handsOver() leaves on a geometry.
const handOver=7
// Only paired silhouettes can disappear. Unpaired thickets and distant
// crowns keep their original coverage even when seen from a high camera.
export const backedCards=canopyCards.map((card,species)=>{
  const g=card.clone()
  g.getAttribute('backed').array.fill(1)
  // Broadleaf crowns also hand over to crownDetail.ts near the player.
  // Firs keep their layered needles.
  return species===4?g:handsOver(g)
})

// Marks a crown that fades out where the detailed one takes its place.
// Yard crowns share the leaf materials without this attribute. WebGL then
// hands them whatever value another program left there, zero or one, so the
// mark is a number that no default takes.
function handsOver(g:T.BufferGeometry){
  return g.setAttribute('fine',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(handOver),1))
}
export const staysPlain=(g:T.BufferGeometry)=>g.clone().deleteAttribute('fine')

export function branch(from:T.Vector3,to:T.Vector3,base:number,tip:number){
  const axis=to.clone().sub(from)
  const g=new T.CylinderGeometry(tip,base,axis.length(),3,1,true)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()))
  const mid=from.clone().lerp(to,.5)
  return g.translate(mid.x,mid.y,mid.z)
}

// Twelve limbs climb the stem in a spiral. `a` turns each one about the axis.
export const limbs=()=>Array.from({length:12},(_,j)=>{
  const t=j/11,a=j*2.39996
  const envelope=Math.sqrt(1-(t*1.46-.55)**2)
  const reach=envelope*(.36+.042*Math.sin(j*13))
  const root=.34+t*.415+.032*Math.sin(j*8)
  const joint=new T.Vector3(.028*Math.cos(j),root-.53,reach*.215)
  const origin=new T.Vector3(0,root-.48,reach*.38)
  return {t,a,envelope,reach,joint,origin}
})

// Past the detailed crowns a tilted fan is seen along its length, and its leaves
// smear into streaks. The shader in foliage.ts therefore turns every fan to the
// eye about the point stored here (xyz) at this size (w, in crown widths). The
// offset of 7 marks geometry that carries it: no program leaves such a default.
// Whole steps above it number the limb, so the shader can shape whole boughs.
const puffMark=7
function puff(fan:T.BufferGeometry,inner:boolean,limb:number,column:boolean){
  const t=limb/11
  const p=fan.getAttribute('position'),n=p.count,c=new T.Vector3(),v=new T.Vector3()
  for(let i=0;i<n;i++)c.add(v.fromBufferAttribute(p,i).multiplyScalar(1/n))
  // Street crowns start low and wide: the first limbs hang below their joints.
  const low=column?0:Math.max(0,1-t*2.4)
  c.set(c.x*(1+.45*low),c.y-.08*low,c.z*(1+.45*low))
  const size=column?inner?.5:.42:inner?.25:.235
  fan.setAttribute('puff',new T.Float32BufferAttribute(Array.from({length:n},()=>[c.x,c.y,c.z,puffMark+limb+size]).flat(),4))
}

// The stem ends a third of the way up a tree. Continue it through the
// crown and root the leaf fans at the same points as the tapered limbs.
// One shared pair of meshes keeps all branches instanced across the tile.
// `overhead` keeps a third of the fans and widens them. From the map the crown
// shows its spread, not its twigs.
function branches(column=false,overhead=false){
  const fans:T.BufferGeometry[]=[],wood:T.BufferGeometry[]=[]
  const center=(h:number)=>new T.Vector3(0,h-.48,0)
  wood.push(branch(center(.145),center(.91),.018,.0015))
  for(const [j,{t,a,envelope,reach,joint,origin}] of limbs().entries()){
    const base=center(.245+t*.46)
    wood.push(branch(base,joint,.011-.005*t,.006-.003*t).rotateY(a))
    wood.push(branch(joint,origin,.006-.003*t,0).rotateY(a))
    for(let k=0;k<6;k++){
      if(overhead&&(k===1||k===3||k===5||k===4&&j%2))continue
      const inner=k>=3,side=k%3-1
      const phase=j*7+k*4
      const fan=new T.PlaneGeometry(1,1,1,inner||overhead?1:2)
      const p=fan.getAttribute('position'),uv=fan.getAttribute('uv')
      const roll=(column?.047:.157)*Math.sin(phase+.7)
      const lean=.081*Math.cos(phase)
      const width=(.305+.055*Math.cos(phase*3))*(1-.23*t)*(overhead?1.55:1)
      const shade=[]
      const start=inner?joint:origin
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i)-.5,v=uv.getY(i)
        const radial=inner?-.145+lean:reach*(side?.42:.65)
        const rise=(inner?.085+.053*side+.041*Math.sin(phase):.11+.06*t+lean+.041*side)*(column?.36:1)
        const dx=u*width*(.65+.35*v)+side*v*(inner?.184:.136)*envelope
        const dy=Math.min(.519-start.y,v*rise+u*roll+(column?.012:.039)*Math.sin(v*Math.PI))
        p.setXYZ(i,dx,dy,v*radial+u*lean*(.46+.54*v))
        const light=(.45+.39*t+.36*v)*(.94+.13*Math.sin(phase))*(inner?.68:1)
        shade.push(light*.82,light*.88,light*.71)
      }
      // A shoot starts at one twig. Collapse its transparent lower corners
      // into the joint, preserving the bend with three triangles per fan.
      if(!inner&&!overhead){
        p.setXYZ(4,0,0,0)
        uv.setXY(4,.5,0)
        fan.setIndex([0,2,1,2,3,1,2,4,3])
      }
      fan.setAttribute('color',new T.Float32BufferAttribute(shade,3))
      fan.setAttribute('crownFoot',new T.Float32BufferAttribute(new Array(p.count).fill(-1),1))
      fan.computeVertexNormals()
      fan.translate(start.x,start.y,start.z).rotateY(a)
      if(!overhead)puff(fan,inner,j,column)
      fans.push(fan)
    }
  }
  const sprays=mergeGeometries(fans)
  sprays.name='leafy-shoots'
  // Zero: the main limbs are never missing, see shapedLimbs in foliage.ts.
  const boughs=mergeGeometries(wood)
  boughs.setAttribute('crownFoot',new T.Float32BufferAttribute(new Float32Array(boughs.getAttribute('position').count),1))
  return {sprays,branches:boughs}
}
const broad=branches()
export const crownSprays=handsOver(broad.sprays),crownWood=broad.branches
export const columnSprays=handsOver(branches(true).sprays)
export const overheadSprays=branches(false,true).sprays
export const overheadColumn=branches(true,true).sprays
