import {enamel,stopSheet} from './canopySheet.ts'
import * as T from 'three'
import {detailFrame} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {nightPower,localLamp} from './lampGlow.ts'
import {shelterSize} from './platforms.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const box=new T.BoxGeometry()
export const trim=new T.MeshStandardMaterial({roughness:.57,metalness:.25})
// Sheet laps and dirt at the roll-formed edge live on the same
// instanced geometry at every distance, including the far canopy.
trim.customProgramCacheKey=()=>'shelter-sheet'
trim.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 sheetUv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsheetUv=uv;')
  s.fragmentShader='varying vec2 sheetUv;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float seam=abs(fract(sheetUv.x*12.)-.5);
    float aa=max(.004,fwidth(sheetUv.x)*12.);
    float fold=(1.-smoothstep(.018,.026+aa,seam))*(1.-smoothstep(.085,.45,aa));
    diffuseColor.rgb*=1.-.115*fold-.13*pow(abs(sheetUv.x*2.-1.),7.);
  `)
}
export const lamp=new T.MeshStandardMaterial({roughness:.46})
lamp.customProgramCacheKey=()=>'shelter-lamp'
lamp.onBeforeCompile=s=>{
  s.uniforms.nightPower=nightPower
  s.fragmentShader='uniform float nightPower;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance+=nightPower*vec3(3.1,2.72,2.22);')
}

// Outlying stops keep the bent sheets, exposed side truss and edge
// channels seen at «Техникум» and «Космос». The avenue has its own frame.
export function vaultShelter(batch:Batch,r:MapDetail,height:Elevation,lod:number,lamps:T.Vector3[]){
  const {block,rod,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const [x,z]=r.p[0],at=frame(r),y0=height(x,z),angle=r.angle??0
  const variant=Math.abs(Math.round(x*23+z*79))%3
  const blue=[0x28546b,0x315973,0x345965][variant],joint=0x394b50
  const {length,depth}=shelterSize(r)
  const count=lod===2?4:lod===1?8:14
  const crown=depth*.17
  const y=(t:number)=>2.397+crown*(1-t*t)
  const divs=Math.ceil(length/1.57)
  for(let i=0;i<count;i++){
    const a=2*i/count-1,b=2*(i+1)/count-1
    const rise=y(b)-y(a),span=depth/count
    const rotation=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(rise,span),-angle,0,'YXZ'))
    const v=.08+(a+b)*depth*.25
    const strip=(u:number,width:number,thickness:number,colour:number)=>{
      const [px,pz]=at(u,v)
      batch.stamp(stopSheet,enamel,px,y0+(y(a)+y(b))*.5,pz,width,thickness,Math.hypot(span,rise)+.007,rotation,colour)
    }
    strip(0,length,.042,[0xd6d2bd,0xc9c8bb,0xe6ddc6][variant])
    if(lod<2)for(let j=0;j<=divs;j++){
      const edge=j===0||j===divs
      strip((length-.052)*(j/divs-.5),edge?.056:.037,edge?.103:.075,edge?blue:0x838c87)
    }
  }
  for(const s of [-1,1]){
    const v=.08+s*depth/2,u=s*1.93,base=ground(u,-.59)
    block([0,2.386,v],length+.032,.121,.07,blue)
    block([u,1.225+base/2,-.59],.115,2.67-base,.115,blue)
    if(lod===2)continue
    block([0,2.452,v+.021*s],length+.044,.022,.078,0x91a09d)
    block([0,2.328,v+.032*s],length+.032,.031,.045,joint)
    block([u,2.354,.08],.08,.09,depth,blue)
    block([u,base+.05,-.59],.27,.17,.27,0x9a948a)
    block([u,base+.23,-.59],.14,.32,.14,blue)
    rod([u,1.925,-.59],[u,2.35,.33],.052,blue)
    shadow(u,-.59,.81)
    if(lod===1)continue
    // Lightweight cross bracing sits above headroom on both sides.
    for(let i=-2;i<2;i++){
      const a=i/2,b=(i+1)/2
      rod([u,2.37,.08+a*depth/2],[u,y(b)-.025,.08+b*depth/2],.031,blue)
    }
    block([u,2.37,.08],.119,.042,depth-.11,0x536976)
    for(const h of [.31,1.94,2.26])block([u,h,-.529],.046,.046,.021,0x979184)
    for(const h of [.12,.3,1.97])block([u,h,-.59],.135,.028,.141,joint)
    for(const j of [-1,1])block([u+.093*j,base+.149,-.49],.028,.023,.028,0x675749)
    for(let j=0;j<=divs;j++){
      const a=(length-.12)*(j/divs-.5)
      block([a,2.39,v+.04*s],.023,.023,.018,0xbec3bd)
    }
  }
  if(lod===2)return
  block([0,2.245,-.612],3.93,.092,.085,blue)
  block([0,2.42,-.612],3.93,.058,.078,joint)
  if(!lod){
    for(let i=-4;i<=4;i++)block([i*.45,2.33,-.616],.03,.165,.033,blue)
    shadow(0,0,length*1.17,depth*1.44)
  }
  if(!r.stop?.lit)return
  const h=y(0)-.13
  block([0,h+.044,.08],1.39,.088,.193,joint)
  for(const s of [-1,1])block([s*.644,h+.09,.08],.032,.13,.073,0x515455)
  const [lx,lz]=at(0,.08)
  batch.stamp(box,lamp,lx,y0+h-.015,lz,1.31,.054,.158,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-angle),0xe2e2cd)
  if(!lod)lamps.push(localLamp(lx,y0+h-.122,lz))
}
