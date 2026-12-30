import {castingGrain} from './metalurhivReliefs.ts'
import {faces,type Outline} from './metalurhivFaces.ts'
import * as T from 'three'
import type {Site} from '../../landmarks.ts'
import {graniteGrain} from '../../graniteGrain.ts'

const radius=(y:number)=>.63-(y-1.73)*(.617/6.26)
function relief({castings,plates}:typeof faces[number],side:number){
  const positions:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
  function piece(points:Outline,cast:boolean){
    const outline=points.map(([x,y])=>new T.Vector3(x,y,0))
    // The front of the relief faces local +Z, including mirrored plate outlines.
    if(T.ShapeUtils.isClockWise(outline.map(p=>new T.Vector2(p.x,p.y))))outline.reverse()
    const loop=new T.CatmullRomCurve3(outline,true)
    const middle=loop.points.reduce((v,p)=>v.add(p),new T.Vector3()).divideScalar(points.length)
    const steps=cast?48:points.length,rings=cast?12:3
    const first=positions.length/3
    function vertex(x:number,y:number,z:number,tone:number){
      positions.push(x,y,radius(y)+z)
      const color=new T.Color(cast?0x626267:side===2||side===3?0x635e5b:0x5b4641).multiplyScalar(tone)
      colors.push(color.r,color.g,color.b)
      if(cast)uv.push(((side%2)+(x+.72)/1.44)/2,((side>>1)+(y-1.62)/1.7)/2)
      else uv.push(.012+x*.01,.012+y*.01)
    }
    vertex(middle.x,middle.y,cast?.081:.031,1)
    for(let j=1;j<=rings;j++)for(let i=0;i<steps;i++){
      const end=cast?loop.getPoint(i/steps):loop.points[i]
      const t=cast?Math.min(1,j/(rings-1)):[0,.94,1,1][j]
      const ripple=cast?.057*Math.sin(i*19.3+middle.y*51):0
      const x=middle.x+(end.x-middle.x)*t*(1+ripple)
      const y=middle.y+(end.y-middle.y)*t*(1+ripple)
      // Raised ridges and recessed fracture lines across the solid sample.
      const fold=Math.sin(x*31+y*7+Math.sin(y*36))+Math.sin(y*42-x*8+Math.cos(55*x))+
        .85*Math.cos(79*x+53*y)+.72*Math.sin(i*73.1+j*47.2)
      const crack=side===0?Math.max(0,1-Math.abs(y-2.34-.04*Math.sin(12*x)-.09*x)*44):0
      const depth=cast?.081-.038*t**6+.0032*fold*Math.min(1,t*5)-.021*crack:j===1?.031:.023
      const tone=cast?1+.062*fold-.68*crack:j===1?1:.66
      vertex(x,y,j===rings?-.004:depth,j===rings?.19:tone)
      const a=first+1+(j-1)*steps+i,b=first+1+(j-1)*steps+(i+1)%steps
      if(j===1)indices.push(first,a,b)
      else indices.push(a-steps,a,b,a-steps,b,b-steps)
    }
  }
  for(const points of castings)piece(points,true)
  for(const points of plates)piece(points,false)
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

function grain(data:Uint8Array,size=128){
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function steelwork(){
  const flecks=graniteGrain(128,2002)
  const brushed=flecks.slice()
  // Single-texel pits keep the larger granite crystals off the metalwork.
  let seed=2002
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let i=0;i<brushed.length;i+=4){
    const x=(i/4)%128,y=Math.floor(i/512),u=x*Math.PI/64,v=y*Math.PI/64
    const band=11*Math.sin(3*u+Math.sin(v))+7*Math.cos(u*6+v*3)+5*Math.cos(u*41)
    const brightness=200+band+(noise()-.5)*42
    brushed.fill(Math.min(255,brightness),i,i+3)
  }
  const metal=grain(brushed),pitted=grain(castingGrain(noise),512)
  const sheet=new T.MeshStandardMaterial({map:metal,metalness:.57,roughness:.47,vertexColors:true})
  const sample=new T.MeshStandardMaterial({map:pitted,bumpMap:pitted,bumpScale:.02,vertexColors:true,metalness:.14,roughness:.79})
  const granite=new T.MeshStandardMaterial({map:grain(flecks),roughness:.86})
  const slope=(top:number,base:number,h:number)=>{
    const g=new T.CylinderGeometry(top/Math.SQRT2,base/Math.SQRT2,h,4,1,false,Math.PI/4).toNonIndexed()
    g.computeVertexNormals()
    return g
  }
  const base=slope(1.53,2.92,1.8)
  const uv=base.getAttribute('uv'),basePos=base.getAttribute('position')
  for(let i=0;i<uv.count;i++)uv.setXY(i,(basePos.getX(i)+basePos.getZ(i))*2.25,basePos.getY(i)*2.25)
  const blade=slope(.026,1.26,6.26),p=blade.getAttribute('position'),tex=blade.getAttribute('uv')
  const colors=[]
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)+4.86
    tex.setXY(i,(p.getX(i)+p.getZ(i))*.74,y*.64)
    const value=y>7?1.37:.75
    colors.push(value,value,value)
  }
  blade.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return {base,blade,sheet,granite,sample,casting:faces.map(relief)}
}

// Build only on the first visit. All four sides and subsequent streams
// share the same material and texture uploads across streams.
let cached:ReturnType<typeof steelwork>|undefined
const stud=new T.IcosahedronGeometry(.5,1)
export function industrialStele(s:Site){
  const {base,blade,sheet,granite,sample,casting}=cached??=steelwork()
  const iron=0x49474a
  s.put(0,.74,0,1,1,1,0xc1d0e5,base,granite)
  s.put(0,1.68,0,1.57,.09,1.57,iron)
  s.put(0,4.86,0,1,1,1,0xacc5e7,blade,sheet)
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,c=Math.cos(a),d=Math.sin(a)
    const at=(u:number,y:number,r=radius(y)+.004):[number,number,number]=>[c*u+d*r,y,c*r-d*u]
    s.put(0,0,0,1,1,1,0xffffff,casting[i],sample,a)
    for(const u of [-.75,-.25,.25,.75])s.bar(...at(u,.017,1.4),...at(u,1.64,.77),.017,iron)
    for(const [x,start,end] of faces[i].uprights){
      s.bar(...at(x,start),...at(x,end),.009,0x58585d)
      for(let h=start+.06;h<end;h+=.162)s.put(...at(x,h),.022,.022,.022,iron,stud)
    }
    for(const [l,r] of faces[i].seams){
      s.bar(...at(-radius(l),l),...at(radius(r),r),.009,0x686869)
    }
    for(const sign of [-1,1]){
      s.bar(...at(sign*.626,1.75),...at(sign*.058,7.52),.012,0x77777b)
      for(let j=0;j<29;j++){
        const h=1.8+j*.196
        s.put(...at(sign*(radius(h)-.024),h),.024,.024,.024,iron,stud)
      }
    }
  }
}
