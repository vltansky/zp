import * as T from 'three'
import {random} from './geography.ts'
import type {Site} from './landmarks.ts'

// 2DluqKg6tjc, 1:49–1:57. Viewed from the tractor, the chipped blue
// segment sits between the side window and the pink and yellow rings.
const coats=[0xca818c,0x667b98,0x4760a9,0xda9ba4,0xe5b05e,0xc699a6,0x61797c]
const tileW=80,tileH=144,columns=4
const width=tileW*columns,height=tileH*2

function wornConcrete(){
  const data=new Uint8Array(width*height*4),rnd=random(116)
  for(const [i,coat] of [...coats,0xb8ab9b].entries()){
    const u=i%columns*tileW,v=Math.floor(i/columns)*tileH
    for(let y=0;y<tileH;y++)for(let x=0;x<tileW;x++){
      const up=Math.sin((y/tileH-.25)*Math.PI*2)
      const streak=Math.cos(y*.61+Math.sin(.17*x))+.55*Math.cos(y*.29+.04*x)
      const scale=Math.sin(x*.24+y*.16)+Math.cos(y*.33-.17*x)+.7*Math.cos(x*.86+y*.59)
      const worn=scale+streak+3.1*rnd()+((i===2||i===4) ? .85 : 0)>3.9
      const edge=Math.min(x,tileW-1-x)
      const color=edge<2+rnd()*2?0x827570:worn?(i===2?0xdab776:i===4?0x606a95:0xc8b9ae):coat
      // Top surfaces are almost chalk-white. Pigment survives at the
      // base, below the band worn by climbing feet and the weather.
      const chalk=i===7?0:Math.max(0,up*.61+.13*scale+.09*streak-.06)
      const gain=.89+.19*rnd()+.035*scale-.48*Math.max(0,.1-up)
      const offset=((v+y)*width+u+x)*4
      for(let c=0;c<3;c++){
        const pigment=(color>>(16-c*8))&255
        data[offset+c]=Math.min(255,(pigment+(240-pigment)*chalk)*gain)
      }
      data[offset+3]=255
    }
  }
  const map=new T.DataTexture(data,width,height)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.MeshStandardMaterial({map,roughness:.96,vertexColors:true})
}

function shell(short=false){
  const count=short?2:coats.length
  const positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[]
  const r=.59,bore=.515,half=.6,step=Math.PI/24
  for(let i=0;i<count;i++){
    // The side aperture goes through both walls, the upper one only
    // through the sunlit face. Index 12 points toward the tractor.
    const holes=short?[]:i===1?[12,36]:i===4?[18]:[]
    for(const sign of [-1,1]){
      let last=-1,reveal=-1
      function row(k:number,opening=0,inside=k,cut=false){
        const chip=i===2&&k>=12&&k<=21?Math.max(0,1-Math.abs(k-17)/4)*(.16+.045*Math.cos(7*k+sign)):0
        const x=sign*opening,end=sign*(half-chip)
        const base=positions.length/3
        function vertex(u:number,radius:number,shade:number,raw=false){
          const t=radius===r?k:inside,a=(t-12)*step,tile=raw?7:i
          positions.push((i-(count-1)/2)*1.25+u,Math.sin(a)*radius,Math.cos(a)*radius)
          uv.push((tile%columns*tileW+2+(.5+u/(2*half))*(tileW-4))/width,
            (Math.floor(tile/columns)*tileH+2+t/48*(tileH-4))/height)
          colors.push(shade,shade,shade)
        }
        function quad(a:number,b:number,c:number,d:number){
          if(sign===1)indices.push(a,b,c,a,c,d)
          else indices.push(a,c,b,a,d,c)
        }
        vertex(x,r,1)
        vertex(end,r,1)
        vertex(end,bore,.21)
        vertex(x,bore,.21)
        if(last>=0)for(let j=0;j<3;j++)quad(last+j,last+j+1,base+j+1,base+j)
        // Separate normals and a bare-concrete texture keep the reveal
        // distinct from both the enamel and the dark inner wall.
        if(cut){
          vertex(x,bore,.46,true)
          vertex(x,r,.92,true)
          if(reveal>=0)quad(reveal,reveal+1,base+5,base+4)
          reveal=base+4
        }else reveal=-1
        last=base
      }
      for(let k=0;k<=48;k++){
        if(!holes.includes(k+3)){row(k);continue}
        // Sample the circle in the window plane. The same projected
        // height meets the inner cylinder at a different polar angle.
        for(let j=-12;j<=12;j++){
          const a=j*Math.PI/24,h=.252*Math.sin(a)
          row(k+3+Math.asin(h/r)/step,.252*Math.cos(a),k+3+Math.asin(h/bore)/step,true)
        }
        k+=6
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const rings=shell(),material=wornConcrete()
export function tunnel(s:Site){
  s.put(0,.5,0,1,1,1,0xffffff,rings,material)
}

const pair=shell(true)
export function shortTunnel(s:Site){
  s.put(0,.5,0,1,1,1,0xffffff,pair,material,-.35)
}
