import * as T from 'three'
import linden from '../assets/open-linden0_diffuse.webp'
import oak from '../assets/open-oak_diffuse.webp'
import sky from '../assets/open-sky.webp'
import {decodeCrowns} from './treeSurvey.ts'
import {avenueCanopy} from './poliakCanopy.ts'
import {avenueLayout} from './avenueLayout.ts'
import {sobornyiTrees} from './sobornyiTrees.ts'
import {random,size,type World} from './geography.ts'

// Small mip levels of the same foliage and sky as the streamed city.
export async function streetTextures(){
  const loader=new T.TextureLoader()
  const [clouds,green,broad]=await Promise.all([sky,linden,oak].map(url=>loader.loadAsync(url)))
  for(const texture of [clouds,green,broad])texture.colorSpace=T.SRGBColorSpace
  clouds.wrapS=T.RepeatWrapping
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const ctx=tile.getContext('2d')!,pixels=ctx.createImageData(128,128),rand=random(173)
  for(let i=0;i<pixels.data.length;i+=4){
    const n=195+rand()*60
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=n
    pixels.data[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  const grain=new T.CanvasTexture(tile)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  return {sky:clouds,green,broad,grain}
}
type Textures=Awaited<ReturnType<typeof streetTextures>>

// One repeating storey per facade. The full scene replaces these shared
// windows with the surveyed shopfronts, entrances and balconies.
function windows(){
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const c=tile.getContext('2d')!
  const rect=(colour:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=colour;c.fillRect(x,y,w,h)
  }
  rect('#fff6e9',0,0,128,128)
  rect('#dfd4c2',0,121,128,3)
  rect('#ae9b88',29,22,72,82)
  rect('#faf4de',27,20,70,80)
  for(const x of [31,63]){
    rect('#36475a',x,24,28,72)
    rect('#688194',x,28,26,21)
    rect('#98a2a3',x,53,23,41)
    rect('#475362',x,53,15,41)
  }
  rect('#fffbf2',23,99,79,5)
  const texture=new T.CanvasTexture(tile)
  texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  return texture
}

function batch(scene:T.Group,map:T.Texture|null=null,ground=false){
  const points:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
  const tint=new T.Color()
  return {
    roof(outline:T.Vector2[],height:number){
      const offset=points.length/3
      const faces=T.ShapeUtils.triangulateShape(outline,[])
      tint.setHex(0x81756b)
      for(const {x,y} of outline){
        points.push(x,height,y);uv.push(0,0)
        colors.push(tint.r,tint.g,tint.b)
      }
      for(const [a,b,c] of faces)indices.push(offset+a,offset+b,offset+c)
    },
    quad(a:number[],b:number[],c:number[],d:number[],color:number,u=1,v=1){
      const i=points.length/3
      points.push(...a,...b,...c,...d)
      tint.setHex(color)
      for(let k=0;k<4;k++)colors.push(tint.r,tint.g,tint.b)
      if(ground)for(const p of [a,b,c,d])uv.push(p[0]*.31,p[2]*.31)
      else uv.push(0,0,u,0,u,v,0,v)
      indices.push(i,i+1,i+2,i,i+2,i+3)
    },
    finish(){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geometry.setIndex(indices)
      scene.add(new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map})))
    }
  }
}

export function openingStreet(scene:T.Group,w:World,cx:number,cz:number,textures:Textures){
  const street=batch(scene,textures.grain,true),walls=batch(scene,windows())
  const ground=(x:number,z:number,h=0)=>[x,w.height(x,z)+h,z]
  const near=(x:number,z:number)=>Math.abs(x-cx)<200&&Math.abs(z-cz)<200
  for(let x=cx-210;x<cx+210;x+=6)for(let z=cz-210;z<cz+210;z+=6)
    street.quad(ground(x,z),ground(x+6,z),ground(x+6,z+6),ground(x,z+6),0x939452)
  for(const road of w.city.roads){
    const {p,w:width}=road
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[a,b]=p[i],len=Math.hypot(x-a,z-b)
      if(!len||!near(x,z)&&!near(a,b)&&len<100)continue
      const dx=(a-x)/len,dz=(b-z)/len
      const at=(t:number,l:number,h:number)=>ground(x+t*dx-l*dz,z+t*dz+l*dx,h)
      const ribbon=(s:number,t:number,l:number,r:number,y:number,c:number)=>
        street.quad(at(s,l,y),at(t,l,y),at(t,r,y),at(s,r,y),c)
      const half=width/2,lanes=road.lanes??Math.round(width/3.45)
      for(let s=0;s<len;s+=5){
        if(!near(x+s*dx,z+s*dz))continue
        const t=Math.min(len,s+5)
        if(width>4)ribbon(s,t,-half-1.6,half+1.6,.045,0xc5b6a0)
        ribbon(s-.12,t+.12,-half,half,width>4?.105:.062,width>4?0x746d69:0xb3a796)
        // A raised kerb casts a fine dark line against the gutter.
        if(width>=5)for(const sign of [-1,1]){
          const edge=sign*half
          ribbon(s,t,edge,edge-sign*.22,.122,0x514842)
          ribbon(s,t,edge,edge+sign*.16,.14,0xd6c8b3)
          if(width>7)ribbon(s,t,edge-sign*.35,edge-sign*.43,.143,0xe7d8bb)
        }
        for(let lane=1;lane<lanes;lane++){
          const l=width*lane/lanes-half
          ribbon(s,Math.min(s+2,t),l-.08,l+.08,.143,0xf1e6ce)
        }
      }
    }
  }
  for(const {p,levels,guess,height,id} of w.city.buildings){
    if(!p.some(([x,z])=>near(x,z)))continue
    const floors=levels??guess??Math.max(1,Math.round((height??10)/3))
    const top=w.height(...p[0])+(height??floors*3.15)
    // The overhead arrival exposes the roofs. Clip concave footprints
    // with the same winding-independent triangulator Three uses for shapes.
    street.roof(p.map(([x,z])=>new T.Vector2(x,z)),top+.22)
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],[a,b]=p[(i+1)%p.length],length=Math.hypot(x-a,z-b)
      if(length<.1)continue
      const bottom=Math.min(w.height(x,z),w.height(a,b))-.4
      const tone=[0xe3c29f,0xe3dcca,0xcdb39e,0xe9cba7][Math.abs(id)%4]
      walls.quad([x,bottom,z],[a,bottom,b],[a,top,b],[x,top,z],Math.abs(a-x)>length*.6?tone:0xb4a397,Math.max(1,Math.round(length/3.1)),floors)
      street.quad([x,top,z],[a,top,b],[a,top+.38,b],[x,top+.38,z],0x735c53)
    }
  }
  for(const item of w.city.items){
    if(item.type!=='crossing'||!near(...item.p))continue
    const [x,z]=item.p,{edge}=w.street(x,z,false,true)
    if(!edge)continue
    const dx=(edge.b[0]-edge.a[0])/edge.len,dz=(edge.b[1]-edge.a[1])/edge.len
    const at=(t:number,l:number)=>ground(x+t*dx-l*dz,z+t*dz+l*dx,.16)
    for(let i=-edge.r.w/2+.2;i<edge.r.w/2-.5;i+=1)
      street.quad(at(-1.6,i),at(1.6,i),at(1.6,i+.48),at(-1.6,i+.48),0xeae1cc)
  }
  // Use the bulb positions from the live world. Cells share a light when
  // its footprint touches a boundary, so emit each pole only once.
  const bulbs=new Set<number[]>()
  for(let i=Math.floor((cx-150)/size);i<=Math.floor((cx+150)/size);i++)
    for(let j=Math.floor((cz-150)/size);j<=Math.floor((cz+150)/size);j++)
      for(const bulb of w.at(i,j).bulbs??[])bulbs.add(bulb)
  const metal=0x575450
  for(const [x,z] of bulbs){
    if(!near(x,z))continue
    const {edge}=w.street(x,z,false,true)
    if(!edge)continue
    const u=(edge.b[0]-edge.a[0])/edge.len,v=(edge.b[1]-edge.a[1])/edge.len
    const side=(x-edge.a[0])*v-(z-edge.a[1])*u>0?1:-1
    const y=w.height(x,z)
    const at=(l:number,h:number,f=0)=>[x+l*v*side+f*u,y+h,z-l*u*side+f*v]
    for(const [bottom,top,r] of [[0,1.25,.16],[1.25,8.5,.085]]){
      street.quad(at(1.64-r,bottom),at(1.64+r,bottom),at(1.64+r,top),at(1.64-r,top),metal)
      street.quad(at(1.64,bottom,-r),at(1.64,bottom,r),at(1.64,top,r),at(1.64,top,-r),0x78736b)
    }
    street.quad(at(1.64,7.6),at(0,8.25),at(0,8.36),at(1.64,7.71),metal)
    street.quad(at(-.35,8.1),at(.42,8.1),at(.34,8.31),at(-.25,8.31),0x444242)
    street.quad(at(-.35,8.1,-.18),at(.42,8.1,-.18),at(.42,8.1,.18),at(-.35,8.1,.18),0xe1ccaa)
  }
  walls.finish();street.finish()
  const trees:[number,number,number,number,number][]=[]
  const plant=(x:number,z:number,h:number,d:number)=>{
    if(near(x,z))trees.push([x,w.height(x,z),z,Math.max(3,h),d*.45])
  }
  for(const [i,j,code] of w.city.trees?.pages??[]){
    if(Math.hypot(i*128+64-cx,j*128+64-cz)>380)continue
    for(const crown of decodeCrowns(i,j,code))plant(...crown)
  }
  for(const [x,z,h,d] of avenueCanopy(w))plant(x,z,h,d)
  for(const page of sobornyiTrees(w).values())for(const [x,z] of page){
    const vary=random(Math.round(x*917+z*311)),h=9.4+vary()*4.6
    plant(x,z,h,h*(.55+vary()*.15))
  }
  for(const page of avenueLayout(w).values())for(const f of page)if(f.kind==='tree')plant(...f.p,f.shape[0],f.shape[3])
  for(const item of w.city.items)if(item.type==='tree')plant(...item.p,9,5)
  // Crossed leaf cards hold the silhouette from the car. A third plane
  // through each crown keeps its canopy visible from the top-down camera.
  const planes=(count:number)=>[textures.green,textures.broad].map(map=>{
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
      map,side:T.DoubleSide,alphaTest:.46
    }),trees.length*count)
    mesh.count=0
    return mesh
  })
  const upright=planes(2),canopy=planes(1)
  // Match the aerial sun. A single batch follows the terrain, including
  // the strips of shade that reach across the carriageway.
  const shade=new T.BufferGeometry(),points:number[]=[],indices:number[]=[],uv:number[]=[]
  const matrix=new T.Matrix4()
  trees.forEach(([x,y,z,h,r],i)=>{
    if(Math.abs(x-cx)<145&&Math.abs(z-cz)<145){
      const sx=x-h*.44,sz=z-h*.11,k=points.length/3
      points.push(...ground(sx,sz,.18))
      uv.push(.5,.59)
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        points.push(...ground(sx+Math.cos(a)*r*1.14,sz+Math.sin(a)*r,.18))
        uv.push(.5+.46*Math.cos(a),.59+.4*Math.sin(a))
        indices.push(k,k+1+(j+1)%10,k+1+j)
      }
    }
    const mesh=upright[i%2],angle=x*.17+z*.31
    const tint=new T.Color([0xb7ad78,0xf8cd78,0xeee2a3,0xb8ba82,0xffeec5][i%5])
    const width=r*(i%2?2.6:3.1)
    for(const a of [angle,angle+Math.PI/2]){
      matrix.makeRotationY(a).scale(new T.Vector3(width,h,1)).setPosition(x,y+h*.5,z)
      mesh.setMatrixAt(mesh.count,matrix)
      mesh.setColorAt(mesh.count++,tint)
    }
    matrix.makeRotationX(-Math.PI/2).scale(new T.Vector3(width,2.6*r,1)).setPosition(x,y+h*.64,z)
    const top=canopy[i%2]
    top.setMatrixAt(top.count,matrix)
    top.setColorAt(top.count++,tint)
  })
  shade.setAttribute('position',new T.Float32BufferAttribute(points,3))
  shade.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shade.setIndex(indices)
  scene.add(...upright,...canopy,new T.Mesh(shade,new T.MeshBasicMaterial({
    map:textures.green,color:0x1f231a,transparent:true,opacity:.38,depthWrite:false
  })))
  return {upright,canopy}
}
