import {opening} from './fittings.ts'
import * as T from 'three'
import {nightPower} from './lampGlow.ts'
import {displayGlass} from './shopGlass.ts'
import {Face,type Batches} from './masonry.ts'
import type {Point} from './types.ts'
import {side,tower,towerCorners} from './shevchenkoPlan.ts'

type Lod=0|1|2
// Бульвар Шевченка, 24/41. Square tower at the step in the boulevard front,
// a pilastered top tier, balustrade and an open eight-column belvedere with
// a mast. See docs/west.md.
const cream=0xebdfc2,trim=0xf7f2e4,ochre=0xd8b67f,shadow=0xc9bea6

function ring(f:Face,y:number,h:number,d:number,c:number){
  f.box(f.length/2,y,f.length+d*2,h,d,d+.3,c)
}

function balustrade(f:Face,y:number,d:number,lod:Lod){
  const w=f.length+d*2
  f.box(f.length/2,y,w,.16,d,d+.36,trim)
  f.box(f.length/2,y+.92,w+.08,.13,d+.04,d+.4,trim)
  if(lod===2){f.box(f.length/2,y+.16,w,.76,d-.08,d+.2,shadow);return}
  for(let x=-d+.18;x<f.length+d;x+=.27)f.box(x,y+.16,.13,.76,d-.1,.13,trim)
  for(const x of [-d+.18,f.length/2,f.length+d-.18])f.box(x,y+.16,.36,.76,d-.04,.36,trim)
}

// Only this tower uses these two stone batches. Cache the variants by
// source and grade so a rebuilt page cannot move a loaded page's lights.
const washes=new WeakMap<T.MeshStandardMaterial,Map<number,T.MeshStandardMaterial>>()
export function belvedereWash(source:T.MeshStandardMaterial,y:number){
  const grades=washes.get(source)??new Map<number,T.MeshStandardMaterial>()
  const known=grades.get(y)
  if(known)return known
  const material=source.clone()
  material.customProgramCacheKey=()=>'shevchenka-belvedere'
  material.onBeforeCompile=shader=>{
    shader.uniforms.nightPower=nightPower
    shader.uniforms.towerGrade={value:y}
    shader.vertexShader='uniform float towerGrade; varying float tier;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      tier=position.y-towerGrade;
    `)
    shader.fragmentShader='uniform float nightPower; varying float tier;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float ledge=.82-.64*dot(normal,viewMatrix[1].xyz);
      float shaft=.06+.23*smoothstep(9.,14.,tier);
      float gold=smoothstep(17.9,19.2,tier)*(1.-smoothstep(22.5,23.5,tier));
      float crown=smoothstep(23.4,25.,tier)*(1.-smoothstep(28.8,29.7,tier));
      vec3 flood=vec3(1.,.52,.16)*(shaft+gold*2.15)+vec3(2.35,2.18,1.96)*crown;
      totalEmissiveRadiance+=nightPower*ledge*flood*diffuseColor.rgb;
    `)
  }
  grades.set(y,material)
  washes.set(source,grades)
  return material
}

export function shevchenka24Tower(b:Batches,p:Point[],y:number,bottom:number,lod:Lod){
  if(p.length!==8)return
  const c=towerCorners(p)
  const faces=c.map((a,i)=>new Face(a,c[(i+1)%4],b))
  const near=lod===0
  const {eave,cornice,parapet,mast}=tower
  for(const [i,f] of faces.entries()){
    const w=f.length
    // Ochre ground floor, cream shaft. The back face only shows above the roof.
    f.panel(w/2,bottom,w,y+3.9-bottom,0,ochre,b.stucco,3.64,.7)
    f.panel(w/2,y+3.9,w,y+cornice-(y+3.9),0,cream,b.stucco,3.64,.72)
    f.box(w/2,y+3.78,w+.06,.24,.12,.16,trim)
    // Corner quoins as flat pilasters running the full shaft.
    for(const x of [.32,w-.32])f.box(x,y+3.9,.64,cornice-4.9,.1,.12,trim)
    // Tier bands and the balcony slab between the fifth and sixth floors.
    ring(f,y+eave-.3,.3,.14,trim)
    ring(f,y+18.6,.22,.42,trim)
    if(i===0||i===1){
      f.box(w/2,y+18.82,w-1.6,.08,.4,.4,trim)
      if(lod<2)balustrade(f,y+18.82,.38,lod)
    }
    // Pilasters with capitals on the top tier.
    for(const x of [.62,w/3,w*2/3,w-.62]){
      f.box(x,y+19.1,.42,2.3,.18,.2,trim)
      f.box(x,y+21.3,.62,.3,.26,.3,trim)
    }
    // Entablature and cornice.
    ring(f,y+21.6,.55,.12,shadow)
    ring(f,y+22.15,.3,.3,trim)
    ring(f,y+cornice-.1,.32,.58,trim)
    f.panel(w/2,y+cornice+.22,w,parapet-cornice-1.2,0,cream,b.stucco,3.64,.72)
    balustrade(f,y+parapet-1.08,.02,lod)
    // Three windows a floor; the lower four floors share the house rows.
    const back=i===2
    for(let j=1;j<6;j++){
      if(back&&j<4)continue
      const floor=j<4?j*3.35:j===4?eave+.3:18.65
      const h=j===5?1.85:1.6
      for(const k of [-1,0,1]){
        const x=w/2+k*w*.27
        opening(f,x,y+floor+.75,1.08,h,j*7+k+i*31,near)
        if(near&&j>=4)f.box(x,y+floor+.75+h+.08,1.4,.16,.16,.2,trim)
      }
    }
    if(i===0)for(let k=-1;k<=1;k++){
      // Arched shop windows on the ground floor face the boulevard.
      f.panel(w/2+k*w*.27,y+.35,1.55,2.4,.03,0x4f4a44)
      const x=w/2+k*w*.27
      displayGlass(f,x,y+.45,1.35,2.2,0,[k+1,3,4.05],false,.06)
      f.lightStrip(x,y+2.48,1.35,.16,.07,0xfff6e3)
    }
  }
  // Belvedere: eight columns under a drum, a shallow cap and the mast.
  const cx=(c[0][0]+c[2][0])/2,cz=(c[0][1]+c[2][1])/2
  const axis=new Face([cx,cz],[cx+(c[1][0]-c[0][0])/side,cz+(c[1][1]-c[0][1])/side],b)
  const base=y+parapet-.12,deck=y+parapet-1.1
  // Roof deck inside the balustrade and the stepped plinth of the belvedere.
  axis.box(0,deck,side-.1,.12,side/2-.05,side-.1,0x8d8880,true)
  axis.box(0,deck,5.8,base-deck+.12,2.9,5.8,trim,true)
  const r=2.05,n=lod===2?6:8
  for(let k=0;k<n;k++){
    const a=(k+.5)*2*Math.PI/n,along=Math.cos(a)*r,d=Math.sin(a)*r
    axis.box(along,base+.12,.5,.3,d+.25,.5,trim,true)
    axis.box(along,base+.42,.34,2.55,d+.17,.34,cream,true)
    axis.box(along,base+2.97,.5,.22,d+.25,.5,trim,true)
  }
  // Inner drum wall, dark between the columns.
  const segs=lod===2?8:16
  // Faces around the belvedere axis, wound so that +d points outwards.
  const round=(radius:number)=>{
    const pts:Point[]=[]
    for(let k=0;k<segs;k++){
      const a=k*2*Math.PI/segs
      pts.push([cx+Math.cos(a)*radius,cz+Math.sin(a)*radius])
    }
    const f=new Face(pts[0],pts[1],b),mx=f.x+f.u*f.length/2,mz=f.z+f.v*f.length/2
    const order=(mx-cx)*-f.v+(mz-cz)*f.u>0?pts:pts.reverse()
    return order.map((q,k)=>new Face(q,order[(k+1)%segs],b))
  }
  for(const f of round(1.25))f.panel(f.length/2,base+.1,f.length+.02,2.9,0,0x8c867a)
  for(const f of round(2.56)){
    f.panel(f.length/2,base+3.19,f.length+.03,.62,.04,cream)
    f.box(f.length/2,base+3.81,f.length+.2,.16,.2,.4,trim)
  }
  for(const f of round(2.25))f.panel(f.length/2,base+3.97,f.length+.03,.5,0,trim)
  axis.box(0,base+4.41,3.1,.06,1.55,3.1,shadow,true)
  axis.box(0,base+4.47,1.6,.45,.8,1.6,shadow,true)
  axis.box(0,base+4.92,.12,y+mast-base-4.92,.06,.12,0x5b5650,true)
}
