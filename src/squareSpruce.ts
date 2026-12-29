import * as T from 'three'
import {random,type World} from './geography.ts'
import type {Batch} from './street.ts'
import {leaves} from './foliage.ts'
import {backedCards,canopyCards} from './crownGeometry.ts'
import {flaredTrunk} from './rootFlare.ts'
import {winter} from './season.ts'
import {ownSnow} from './snowCover.ts'
import {wood} from './canopy.ts'

const up=new T.Vector3(0,1,0)

// One cutout shared by the radial tiers. Paint lateral shoots from the stem
// outwards so the paler new needles remain visible along each branch end.
function sprayTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=256
  const ctx=canvas.getContext('2d')!,r=random(8526)
  function stroke(x:number,y:number,u:number,v:number,w:number,c:string){
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
  }
  // A separate stream keeps the underlying needles identical across seasons.
  const drift=random(295)
  ctx.lineCap='round'
  stroke(6,128,498,129,7,'#4d4937')
  for(let i=0;i<42;i++){
    const k=i/42,x=7+k*450,s=i%2?1:-1,dx=Math.min(83+r()*39,(510-x)*.78)
    const dy=s*(68+40*r())*(1-k*.61)
    stroke(x,128,x+dx,128+dy,4,'#36513e')
    for(let j=0;j<19;j++){
      const t=j/19,u=x+dx*t,y=128+t*dy
      const reach=(1-k*.37)*(1-t*.45)
      const ax=(9+r()*41)*reach,ay=(r()-.38)*62*reach*s
      const shade=r()*.31+.17*k+.13*t
      const c='rgb('+Math.round(29+shade*107)+','+Math.round(56+shade*113)+','+Math.round(38+shade*115)+')'
      stroke(u,y,u+ax,y+ay,1.8+r()*3.1,c)
      for(let n=0;n<4;n++){
        const b=r(),a=(r()-.4)*2.44
        stroke(u+b*ax,y+b*ay,u+b*ax+17*reach*Math.cos(a),y+b*ay+s*15*reach*Math.sin(a),1.45+r()*1.34,c)
      }
    }
    // Follow each shoot with broken caps, leaving gaps at the needle tips.
    if(winter){
      const pile=(6+drift()*12)*(1-k*.58)
      ctx.globalCompositeOperation='source-atop'
      for(let j=0;j<12;j++){
        const t=j/13,u=x+t*dx,v=128+t*dy+(drift()-.5)*10
        if(drift()<.16)continue
        const w=pile*(1.25-.63*t)*(.52+drift()*.7)
        stroke(u,v,u+w,v+s*w*.44,w*1.6,'#75869b')
        stroke(u,v-2,u+w,v+s*w*.44-2,w*1.25,'#c2d0dd')
        stroke(u+1,v-4,u+w,v+s*w*.44-4,w*.74,'#f6f8fa')
      }
      ctx.globalCompositeOperation='source-over'
    }
  }
  for(let j=0;j<22;j++)stroke(466+r()*28,128,501+r()*9,115+r()*27,3.2,'#81a980')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const material=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.34,alphaToCoverage:true})
  // Paired backed fir cards already cast the silhouette shadow; skip 14 radial
  // tiers of alpha-tested needle fans in shadow depth passes.
  material.userData.thin=true
  return ownSnow(material)
}

// Boughs descend toward the outside, then rise at the tips. A pair of
// angled fans for each shoot preserves its volume at pavement eye level.
function boughs(compact=false){
  const xyz:number[]=[],uv:number[]=[],rgb:number[]=[],tri:number[]=[]
  const r=random(8413)
  for(let layer=0;layer<14;layer++){
    const t=layer/14,h=.162+.825*t
    const count=compact?(layer<6?5:4):layer<10?10:7
    const offset=layer*2.4+r()*.53
    for(let k=0;k<count;k++){
      const a=offset+k*2*Math.PI/count+.18*r()
      const len=(.228+.107*r())*(1-t*.94)
      const dx=Math.cos(a),dz=Math.sin(a),drop=len*(.055+r()*.26-.32*t)
      const tint=.69+r()*.26+.22*t
      for(const face of compact&&layer>=6?[k%2?1:-1]:[-1,1]){
        const start=xyz.length/3
        for(const along of compact?[0,1]:[0,.63,1]){
          const y=h-drop*along-(winter?len*(.24-.16*t)*along:0)+(along===1?.09*len:0)
          const w=len*(along===1?.19:.28)
          for(const s of [-1,1]){
            xyz.push(dx*len*along-dz*w*s,y+s*face*w*.71,dz*len*along+dx*w*s)
            uv.push(along,(s+1)/2)
            const light=tint*(.61+.57*along)
            rgb.push(light,light,light)
          }
        }
        for(const i of compact?[start]:[start,start+2])tri.push(i,i+1,i+2,i+2,i+1,i+3)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  return geo
}

let detail:{geo:T.BufferGeometry;material:T.MeshLambertMaterial}|undefined
let tips:T.BufferGeometry|undefined
// The lateral shoots already include the twig. Only the central leader
// continues through the needle tiers above the trunk.
const leader=new T.CylinderGeometry(.001,.019,.82,5,1,true).translate(0,.54,0)
// Street firs share the square's needle texture with fewer fans per tier.
// Keep the trunk inside the crown when the large silhouette fades out.
export function spruceTips(batch:Batch,x:number,y:number,z:number,h:number,width:number,q:T.Quaternion){
  detail??={geo:boughs(),material:sprayTexture()}
  tips??=boughs(true)
  batch.stamp(tips,detail.material,x,y,z,width,h,width,q,0xffffff)
  batch.stamp(leader,wood,x,y,z,width,h,width,q,0x917d66)
}
export function squareSpruce(batch:Batch,w:World,x:number,z:number,h:number,lod:number){
  const r=random(Math.round(1129*x-731*z)),a=r()*Math.PI*2
  const y=w.height(x,z),radius=h<4?.75:.82+r()*.28
  const rotation=new T.Quaternion().setFromAxisAngle(up,a)
  const tint=new T.Color(.26+.07*r(),.34+.12*r(),.36+.13*r())
  // The same core spans the page transition. The foreground adds needles,
  // never a second trunk, blocker or independently positioned crown.
  if(lod<2)batch.stamp(flaredTrunk,wood,x,y+.254*h,z,.034*h,h*.55,.034*h,rotation,0xa99278)
  else batch.block(x,y+.18*h,z,.027*h,.39*h,.027*h,0x473c31,a)
  for(let i=0;i<(lod<2?3:2);i++){
    const spin=new T.Quaternion().setFromAxisAngle(up,a+i*Math.PI/(lod<2?3:2))
    batch.stamp((lod===0&&h>=4?backedCards:canopyCards)[4],leaves[4],x,y+.48*h,z,h*radius,h,1,spin,tint)
  }
  if(lod<2)batch.shadow(x,y,z,h*.86,h*.74,a)
  if(lod===0&&h>=4){
    detail??={geo:boughs(),material:sprayTexture()}
    batch.stamp(leader,wood,x,y,z,h*radius,h,h*radius,rotation,0x917d66)
    batch.stamp(detail.geo,detail.material,x,y,z,h*radius,h,h*radius,rotation,new T.Color(.86+r()*.17,.9+r()*.12,.82+r()*.22))
  }
}
