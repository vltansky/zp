import * as T from 'three'
import {clockwise,visibleFronts} from './storefronts.ts'
import {openingAsphalt} from './openingAsphalt.ts'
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
  return {sky:clouds as T.Texture,green,broad,grain}
}
type Textures=Awaited<ReturnType<typeof streetTextures>>

// Four bays share a tile. Whole bay counts keep recesses clear of corners.
function windows(shop=false){
  const tile=document.createElement('canvas')
  tile.width=384;tile.height=shop?96:192
  const c=tile.getContext('2d')!,rand=random(819)
  const rect=(colour:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=colour;c.fillRect(x,y,w,h)
  }
  rect('#fff9ee',0,0,384,tile.height)
  for(let y=0;y<tile.height;y+=96){
    rect('#d7cabb',0,y,384,2)
    for(let x=0;x<384;x+=96){
      if(shop){
        rect('#87786a',x,0,96,96)
        rect('#3c3938',x,12,96,71)
        rect('#f6ebd3',x,0,96,4)
        rect(x<192?'#914630':'#336363',x,4,96,15)
        rect('#f7dda5',x+13,9,70,3)
        for(let i=x+5;i<x+88;i+=29){
          rect('#58707a',i,24,26,55)
          rect('#32424a',i,38+rand()*14,26,31)
          rect('#c59866',i+3,58,15,7)
          rect('#fff4ba',i+4,30,18,2)
          rect('#a7bcbc66',i,24,6,54)
        }
        rect('#d1bfa9',x,19,6,66)
      }else{
        rect('#bcae9e',x+18,y+17,57,61)
        rect('#82786f',x+23,y+17,53,58)
        rect('#fffbeb',x+25,y+22,49,51)
        for(const i of [x+28,x+51]){
          rect(rand()<.5?'#435466':'#2f3848',i,y+25,20,45)
          rect('#7995ae',i,y+26,20,13)
          rect('#eee2ce',i,y+39,20,2)
          rect(rand()<.5?'#cbc3ae':'#8c8681',i,y+41,rand()*15,29)
        }
        rect('#a39889',x+14,y+75,60,7)
        rect('#fffdf3',x+17,y+73,62,4)
      }
    }
  }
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
    quad(a:number[],b:number[],c:number[],d:number[],color:number,u=1,v=1,left=0,low=0){
      const i=points.length/3
      points.push(...a,...b,...c,...d)
      tint.setHex(color)
      for(let k=0;k<4;k++)colors.push(tint.r,tint.g,tint.b)
      if(ground)for(const p of [a,b,c,d])uv.push(p[0]*.31,p[2]*.31)
      else uv.push(left,low,u,low,u,v,left,v)
      indices.push(i,i+1,i+2,i,i+2,i+3)
    },
    finish(opacity=1){
      if(!points.length)return
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geometry.setIndex(indices)
      scene.add(new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map,opacity,transparent:opacity<1,depthWrite:opacity===1})))
    }
  }
}

export function openingStreet(scene:T.Group,w:World,cx:number,cz:number,textures:Textures){
  const street=batch(scene,textures.grain,true),walls=batch(scene,windows())
  const ground=(x:number,z:number,h=0)=>[x,w.height(x,z)+h,z]
  const near=(x:number,z:number)=>Math.abs(x-cx)<200&&Math.abs(z-cz)<200
  for(let x=cx-210;x<cx+210;x+=6)for(let z=cz-210;z<cz+210;z+=6)
    street.quad(ground(x,z),ground(x+6,z),ground(x+6,z+6),ground(x,z+6),0x939452)
  const asphalt=openingAsphalt(textures.grain)
  for(const road of w.city.roads){
    const {p,w:width}=road
    const roll=random(road.id),laneStart=Math.floor(roll()*4)
    let distance=roll()*54
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[a,b]=p[i],len=Math.hypot(x-a,z-b)
      const origin=distance
      distance+=len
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
        // Follow the whole way through bends and district rebuilds. Wear
        // shares the road triangles, so there are no overlay depth conflicts.
        if(width>4){
          const left=s-.12,right=t+.12
          asphalt.strip(at(left,-half,.105),at(right,-half,.105),at(right,half,.105),at(left,half,.105),
            origin+left,origin+right,laneStart,Math.max(1,lanes))
        }else ribbon(s-.12,t+.12,-half,half,.062,0xb3a796)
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
  asphalt.finish(scene)
  const shops=batch(scene,windows(true))
  // Keep names, widths and wall ownership from the full storefront survey.
  // A single atlas avoids a draw and canvas upload per tenant.
  const labels=document.createElement('canvas')
  labels.width=labels.height=512
  const ink=labels.getContext('2d')!,atlas=new T.CanvasTexture(labels)
  atlas.colorSpace=T.SRGBColorSpace
  const signs=batch(scene,atlas),shadows=batch(scene)
  ink.font='bold 21px sans-serif';ink.textAlign='center'
  let count=0
  for(const building of w.city.buildings){
    const {levels,guess,height,id,shop,abandoned}=building
    const p=clockwise(building.p)
    if(!p.some(([x,z])=>Math.hypot(x-cx,z-cz)<300))continue
    const close=p.some(([x,z])=>near(x,z))
    const floors=levels??guess??Math.max(1,Math.round((height??10)/3))
    const top=w.height(...p[0])+(height??floors*3.15)
    const outline=p.map(([x,z])=>new T.Vector2(x,z))
    const fronts=close&&!abandoned?visibleFronts(building):undefined
    if(close)street.roof(outline,top+.22)
    const tint=[0xf2d6b1,0xe3dcca,0xdcb7a0,0xe8c690][Math.abs(id)%4]
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],[a,b]=p[(i+1)%p.length],length=Math.hypot(x-a,z-b)
      if(length<.1)continue
      const bottom=Math.min(w.height(x,z),w.height(a,b))-.4
      const nx=(z-b)/length,nz=(a-x)/length
      const at=(t:number,y:number,d=0)=>[x+t*(a-x)+nx*d,y,z+t*(b-z)+nz*d]
      const lit=nx+.25*nz
      const tone=new T.Color(tint).multiplyScalar(.64+.36*Math.max(0,lit)).getHex()
      const bays=Math.max(1,Math.round(length/3.1))
      const tenants=fronts?.get(p[i])
      const front=!!tenants?.length||close&&length>9&&!abandoned&&(shop||floors>=3)&&nx*(cx-x)+nz*(cz-z)>0
      if(close&&Math.hypot(x-cx,z-cz)<160){
        // Bake the same sun vector as the flight into strips following the
        // terrain. Contact shade also runs along the sunlit side of the wall.
        const reach=Math.min(22,Math.max(0,top-bottom))
        const cast=(t:number,f:number)=>ground(x+t*(a-x)-reach*.67*f,z+t*(b-z)-reach*.17*f,.169)
        const edge=(t:number,d:number)=>ground(x+t*(a-x)+nx*d,z+t*(b-z)+nz*d,.171)
        const pieces=Math.ceil(length/6)
        for(let j=0;j<pieces;j++){
          const l=j/pieces,r=(j+1)/pieces
          if(lit<0)shadows.quad(cast(l,0),cast(r,0),cast(r,1),cast(l,1),0x252937)
          shadows.quad(edge(l,0),edge(r,0),edge(r,.48),edge(l,.48),0x171821)
        }
      }
      const base=front?bottom+(top-bottom)/floors:bottom
      if(front){
        const paving=(t:number,d:number)=>ground(x+t*(a-x)+nx*d,z+t*(b-z)+nz*d,.035)
        for(let j=0;j<bays;j++){
          const l=j/bays,r=(j+1)/bays
          street.quad(paving(l,0),paving(r,0),paving(r,2.5),paving(l,2.5),0xc9bba8)
        }
        for(const tenant of tenants??[]){
          if(!tenant.name||tenant.unsigned||tenant.portal||count>=32)continue
          const col=count%2*256,row=Math.floor(count/2)*32
          ink.fillStyle=['#84392a','#225352','#273e5c','#982d29'][Math.abs(id+tenant.name.length)%4]
          ink.fillRect(col,row,256,32)
          ink.fillStyle='#fff3d7'
          ink.fillText(tenant.name,col+128,row+23,234)
          const l=(tenant.center-tenant.width/2)/length,r=(tenant.center+tenant.width/2)/length
          const y=base-.29
          signs.quad(at(l,y-.56,.1),at(r,y-.56,.1),at(r,y,.1),at(l,y,.1),0xffffff,
            (col+254)/512,1-(row+1)/512,(col+2)/512,1-(row+31)/512)
          count++
        }
        shops.quad(at(0,bottom),at(1,bottom),at(1,base),at(0,base),tone,bays/4)
        street.quad(at(0,base),at(1,base),at(1,base,.65),at(0,base,.65),0x665248)
        street.quad(at(0,base-.22,.65),at(1,base-.22,.65),at(1,base,.65),at(0,base,.65),0xe3d0b3)
      }
      if(base<top)walls.quad(at(0,base),at(1,base),at(1,top),at(0,top),tone,bays/4,(floors-Number(front))/2)
      if(!close)continue
      street.quad(at(0,top),at(1,top),at(1,top+.38),at(0,top+.38),0x735c53)
      if(!front)continue
      // Projecting solid balcony fronts and side returns catch the low sun.
      for(let j=1;j<bays-1;j+=4)for(let f=1;f<floors;f++){
        const y=bottom+(top-bottom)*f/floors+.16,l=j/bays,r=(j+1)/bays
        street.quad(at(l,y),at(r,y),at(r,y,1),at(l,y,1),0x736052)
        street.quad(at(l,y,1),at(r,y,1),at(r,y+.86,1),at(l,y+.86,1),f%3?0xd5bc9a:0xa59c8e)
        for(const t of [l,r])street.quad(at(t,y),at(t,y,1),at(t,y+.86,1),at(t,y+.86),0x887767)
      }
    }
  }
  shops.finish();signs.finish();shadows.finish(.31)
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
