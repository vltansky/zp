import {BufferGeometry,Color,Float32BufferAttribute,MeshStandardMaterial,Quaternion} from 'three'
import {size} from './grid.ts'
import {painted} from './playMaterials.ts'
import {fishCourt} from './sobornyiYard.ts'
import type {Cell,World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'

type Course=[radius:number,height:number,paint:number]
type Surface=(angle:number,r:number,h:number)=>[number,number,number]
const ochre=0xc39a4c,light=0xe1bd63,green=0x9fae8d,grey=0x868177,shade=0x605a4d
const paint=new MeshStandardMaterial({map:painted.map,vertexColors:true,roughness:.96})
const rotation=new Quaternion()
const models=new Map<number,BufferGeometry>()

function basin(lod:number){
  const positions:number[]=[],indices:number[]=[],colors:number[]=[],uv:number[]=[]
  const color=new Color(),worn=new Color(grey)
  // All profiles run from the lower outside edge to the inside. Wrapping
  // the index keeps the normals continuous at the last radial segment.
  function turn(n:number,profile:Course[],point:Surface){
    const start=positions.length/3
    for(const [j,[r,h,tint]] of profile.entries())for(let k=0;k<n;k++){
      const a=2*Math.PI*k/n
      const [x,y,z]=point(a,r,h)
      positions.push(x,y,z)
      // Local coordinates keep chips fixed while streaming changes the
      // radial subdivision. Use the existing courtyard enamel texture.
      uv.push(x*.79+z*.37+y*.24,z*.77-x*.31+y*.89)
      const stain=Math.sin(17*x+35*y-24*z)*Math.cos(13*z-15*y)
      color.setHex(tint).multiplyScalar(1+.16*stain)
      if(!lod&&stain<-.55)color.lerp(worn,.77)
      colors.push(color.r,color.g,color.b)
      if(j){
        const u=start+(j-1)*n+k,v=start+(j-1)*n+(k+1)%n
        indices.push(u,u+n,v,v,u+n,v+n)
      }
    }
  }
  const round:Surface=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r]
  const rim:Course[]=lod===2?
    [[4.12,-.24,ochre],[4.24,.49,green],[3.76,.5,green],[3.71,.17,shade],[0,.17,grey]]:
    [[4.12,-.24,shade],[4.12,.06,ochre],[4.12,.31,ochre],[4.21,.35,grey],
      [4.25,.44,green],[4.22,.51,green],[4.15,.55,0xb7ba9d],[3.85,.55,green],
      [3.77,.49,grey],[3.78,.37,grey],[3.84,.33,shade],[3.84,.18,shade],
      [3.72,.16,0x928b7f],[.42,.16,grey],[0,.16,grey]]
  turn([96,48,24][lod],rim,(a,r,h)=>round(a,r-.17*(1-Math.cos(a*8))*Math.min(r/3,1),h))

  const stem:Course[]=[[.32,.15,shade],[.32,.36,ochre],[.23,.38,light],[.33,.78,ochre],[.27,.9,light]]
  if(lod===0)for(let j=0;j<24;j++){
    const h=.9+j*.08,r=.19+j*.0044
    stem.push([r,h,green],[r+.03,h+.026,0xb4bf9b],[r+.027,h+.062,green],[r,h+.078,0x737f67])
  }
  stem.push([.29,2.82,green],[.36,2.9,light],[.35,2.98,ochre],[.47,3.25,ochre],
    [.71,3.45,light],[.73,3.53,grey],[.63,3.56,grey],[.53,3.41,shade],[0,3.32,shade])
  turn([32,24,16][lod],stem,(a,r,h)=>{
    const petal=h>3.2?Math.cos(12*a):0
    return round(a,r*(1+.055*petal),h+.04*petal)
  })

  // Each cast fish lies over a lobe, tail outwards. The shell and open
  // mouth are one profile, with the face lifted away from the coping.
  if(lod<2)for(let k=0;k<8;k++){
    const a=k*Math.PI/4,c=Math.cos(a),s=Math.sin(a)
    const fish=k%2?0xd6a837:0x347fa5
    const at=(d:number,u:number,y:number):[number,number,number]=>[d*c-u*s,y,d*s+u*c]
    const gill:Course[]=lod?[]:[[.2,.63,fish],[.186,.66,shade],[.213,.68,fish]]
    const body:Course[]=[[0,0,fish],[.068,.04,fish],[.083,.23,fish],[.19,.56,fish],...gill,[.205,.78,fish],
      [.155,.89,fish],[.081,.99,fish],[.056,1,0x454138],[.041,.91,shade],[0,.9,shade]]
    turn(lod?7:12,body,(t,r,h)=>at(4.23-h,Math.cos(t)*r,.49+.33*h-Math.sin(t)*r))
    if(lod)continue
    for(const side of [-1,1]){
      turn(8,[[0,-.043,fish],[.056,-.016,fish],[.048,.019,light],[.026,.037,shade],[0,.041,shade]],
        (t,r,h)=>at(3.45+r*Math.cos(t),side*(.195+h),.78-side*r*Math.sin(t)))
      turn(6,[[0,0,fish],[.06,.06,fish],[.063,.2,fish],[0,.27,fish]],
        (t,r,h)=>at(3.64+h,side*(.148+.18*h)+r*Math.cos(t),.63+r*Math.sin(t)-h*.28))
      turn(8,[[0,0,fish],[.08,.07,fish],[.085,.21,fish],[0,.24,fish]],
        (t,r,h)=>at(3.99+h,side*h*.52+r*Math.cos(t),.57+r*.5*Math.sin(t)-h*.24))
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function drawFishBasin(world:Pick<World,'height'>,cell:Pick<Cell,'i'|'j'>,
  batch:Pick<Batch,'stamp'>,blocks:Blocker[],lod:number){
  const {x,z,radius}=fishCourt
  if(cell.i!==Math.floor(x/size)||cell.j!==Math.floor(z/size))return
  // The centre page owns the full footprint. Keep one immutable mesh per
  // LOD across page evictions, with no geometry allocated outside this yard.
  let model=models.get(lod)
  if(!model)models.set(lod,model=basin(lod))
  batch.stamp(model,paint,x,world.height(x,z),z,1,1,1,rotation,0xffffff)
  blocks.push([x,z,radius])
}
