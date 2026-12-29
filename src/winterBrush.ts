import * as T from 'three'
import {random} from './geography.ts'
import {ownSnow} from './snowCover.ts'
import {uploadOnce} from './uploadOnce.ts'
import type {Batch} from './street.ts'

// Each stem forks from the snow line. Draw the shaded back canes first,
// leaving open sky between the tips even in the filtered distance levels.
function brushMap(){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const g=c.getContext('2d')!,r=random(50299)
  g.lineCap='round'
  function stroke(x:number,y:number,u:number,v:number,w:number,color:string){
    g.strokeStyle=color;g.lineWidth=w
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  function cane(x:number,y:number,a:number,len:number,w:number,order:number,bark:string){
    for(let j=0;j<5;j++){
      a+=(r()-.5)*.43-a*.05
      const u=x+Math.sin(a)*len*.2,v=y-Math.cos(a)*len*.2
      const d=w*(1-j*.125)
      stroke(x,y,u,v,d,bark)
      const shelf=Math.abs(Math.sin(a))
      if(shelf>.25&&r()<.36+shelf*.6)
        stroke(x,y-d*.44,u,v-d*.44,d*.55+shelf*2.2,order>1?'#e7e9ee':'#c0c9d1')
      if(order&&j>0){
        const side=r()<.5?-1:1
        cane(u,v,a*.68+side*(.24+.67*r()),len*(.21+.30*r()),w*.52,order-1,bark)
      }else if(!order&&r()<.23){
        stroke(u,v,u+2,v-2,1.7,'#98704c')
      }
      x=u;y=v
    }
  }
  for(let i=0;i<15;i++){
    const k=((i*7)%15)/7-1
    const len=(280+r()*93)*(1-.29*Math.abs(k))
    cane(253+k*60+r()*24,517,k*.78+(r()-.5)*.27,len,3.5+r()*4,2,
      ['#443933','#806551','#5e4c41','#69554b'][i%4])
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Bend a fan through its centre. Both faces share upward skylight, so the
// crossed sheets don't alternate black and white as the camera moves.
function brush(){
  const geo=new T.PlaneGeometry(1,1,4,1)
  const p=geo.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)
    p.setZ(i,x*x*.52*(p.getY(i)+.5))
  }
  const material=ownSnow(new T.MeshLambertMaterial({map:brushMap(),side:T.DoubleSide,alphaTest:.23,alphaToCoverage:true}))
  material.customProgramCacheKey=()=>'winter-brush'
  material.onBeforeCompile=s=>{
    // Preserve gaps in the small mips without turning fine canes into
    // opaque fans. Keep the same alpha-tested pass as the other foliage.
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec4 shoot=texture2D(map,vMapUv,-.85);
      diffuseColor*=shoot;
    `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      vec3 sky=mat3(viewMatrix)*vec3(0.,1.,0.);
      normal=normalize(sky+normal*.19);
      diffuseColor.rgb*=mix(.65,1.52,smoothstep(.04,.66,vMapUv.y));`)
  }
  return {geo,material}
}
let shared:ReturnType<typeof brush>|undefined
export function winterBrush(batch:Batch,x:number,y:number,z:number,w:number,h:number,a:number,count:number){
  const {geo,material}=shared??=brush()
  // A separate seed fixes the leading fan across all page transitions.
  const r=random(Math.round(x*1397+z*473))
  const tone=.79+r()*.35
  for(let i=0;i<count;i++){
    const turn=a+i*2.18,lean=(r()-.5)*.28
    const q=new T.Quaternion().setFromEuler(new T.Euler(.09+r()*.28,turn,lean,'YXZ'))
    const height=h*(i===0?1:.57+r()*.33)
    const shift=i===0?0:w*(.065+.072*r())
    const root=new T.Vector3(0,height*.5,0).applyQuaternion(q)
    const span=w*(i===0?.9:.58+r()*.22)
    batch.stamp(geo,material,x+root.x+Math.cos(turn)*shift,y+root.y-.06,z+root.z-Math.sin(turn)*shift,
      span,height,span,q,new T.Color(tone,.97*tone,.94*tone).multiplyScalar(i?.81:1))
  }
}
