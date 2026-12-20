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
  g.name='survey-crown'
  return g
}

// Match the order of foliage.leaves and Species in treeSurvey.ts. The mesh starts inside a separate stem,
// even in distant tiles. Every tip uses the same survey height convention.
export const canopyCards=[
  card(.135,[[.048,.13,.39],[.19,.49,.5],[.43,.5,.48],[.71,.28,.16]]),
  card(.259,[[.255,.11,.29],[.44,.45,.39],[.76,.39,.41],[1,.06,.06]]),
  card(.171,[[.109,.27,.48],[.24,.45,.49],[.48,.5,.5],[.865,.13,.085]]),
  card(.14,[[.056,.38,.3],[.166,.5,.5],[.27,.49,.5],[.799,.13,.18]]),
  card(.125,[[.116,.14,.14],[.33,.31,.3],[.72,.25,.23],[.95,.07,.1]]),
  // Local species baked by data/crowns/bake.mjs; bands from its bands.json.
  // Horse chestnut, white acacia, maple, Siberian elm, pyramidal poplar,
  // silver birch, white mulberry.
  card(.2,[[.237,.3,.34],[.453,.36,.41],[.683,.36,.43],[.956,.21,.21]]),
  card(.2,[[.185,.37,.46],[.421,.38,.46],[.673,.41,.46],[.972,.21,.21]]),
  card(.17,[[.13,.43,.41],[.333,.45,.47],[.55,.45,.47],[.808,.17,.17]]),
  card(.16,[[.04,.19,.4],[.253,.32,.48],[.48,.32,.48],[.749,.14,.14]]),
  card(.12,[[.181,.06,.07],[.417,.07,.08],[.669,.08,.08],[.968,.05,.05]]),
  card(.17,[[.173,.3,.3],[.407,.34,.4],[.657,.34,.4],[.954,.22,.22]]),
  card(.14,[[.151,.38,.43],[.395,.47,.46],[.655,.47,.46],[.964,.2,.2]])
]

// Bake each fork into the shared stem. A separate instance batch for the
// boughs costs another draw per streamed tile in both shadow and color passes.
const up=new T.Vector3(0,1,0)
// Work in metres relative to stem diameter before compressing the Y axis.
function limb(start:T.Vector3,end:T.Vector3,base:number,tip:number){
  const axis=end.clone().sub(start)
  const segment=new T.CylinderGeometry(tip,base,axis.length(),5,1,true)
  segment.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()))
  const mid=start.clone().lerp(end,.5)
  return segment.translate(mid.x,mid.y,mid.z).scale(1,.03/.35,1)
}
const limbs=[0,1,2,3,4].flatMap(j=>{
  const angle=j*2.399
  const point=(radius:number,height:number,bend:number)=>new T.Vector3(
    radius*Math.cos(angle+bend),height*.35/.03,radius*Math.sin(angle+bend))
  const base=point(0,.12+j*.079,0),joint=point(1.86+j*.16,.46+j*.054,.14)
  const tip=point(4.85+.61*Math.sin(j*3.7),.66+j*.085,-.13)
  const fork=point(3.46,.83+j*.071,.62)
  return [limb(base,joint,.226,.148),limb(joint,tip,.15,.039),limb(joint,fork,.103,.026)]
})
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
export const forkedStem=mergeGeometries([taper(flaredTrunk,.77),...limbs])

// A spiral of bent shoots around the two permanent crown axes. Each fan
// starts inside the crown, reaching out horizontally below and up at the
// leader. Both horizontal axes are scaled by the actual crown diameter.
function sprays(){
  const fans:T.BufferGeometry[]=[]
  for(let j=0;j<36;j++){
    const t=j/35,a=j*2.39996
    const fan=new T.PlaneGeometry(1,1,1,2)
    const p=fan.getAttribute('position'),uv=fan.getAttribute('uv')
    const envelope=Math.sqrt(1-(t*1.56-.63)**2)
    const reach=envelope*(.38+.06*Math.sin(j*13))
    const roll=.108*Math.sin(a*3+.7)
    const lean=.09*Math.cos(j*11)
    const root=.19+t*.49+.032*Math.sin(j*8)
    const width=.24+.055*Math.cos(j*17)
    const shade=[]
    for(let k=0;k<p.count;k++){
      const u=uv.getX(k)-.5,v=uv.getY(k)
      const radial=reach*(.37+.63*v)+u*lean
      const rise=root+v*(.185+.058*t+lean*.57)+.061*Math.sin(v*Math.PI)
      p.setXYZ(k,u*width,rise-.48+u*roll,radial)
      const light=(.48+.38*t+.27*v)*(.94+.11*Math.sin(a*7))
      shade.push(light*.71,light*.78,light*.76)
    }
    fan.setAttribute('color',new T.Float32BufferAttribute(shade,3))
    fan.setAttribute('crownFoot',new T.Float32BufferAttribute(new Array(p.count).fill(-1),1))
    fan.computeVertexNormals()
    fan.rotateY(a)
    fans.push(fan)
  }
  const g=mergeGeometries(fans)
  g.name='leafy-shoots'
  return g
}
export const crownSprays=sprays()
