import * as T from 'three'
import {decodeCrowns} from './treeSurvey.ts'
import {avenueCanopy} from './poliakCanopy.ts'
import {avenueLayout} from './avenueLayout.ts'
import {sobornyiTrees} from './sobornyiTrees.ts'
import {random,type World} from './geography.ts'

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

function batch(scene:T.Group,map:T.Texture|null=null){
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
      uv.push(0,0,u,0,u,v,0,v)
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

export function openingStreet(scene:T.Group,w:World,cx:number,cz:number){
  const street=batch(scene),walls=batch(scene,windows())
  const ground=(x:number,z:number,h=0)=>[x,w.height(x,z)+h,z]
  const near=(x:number,z:number)=>Math.abs(x-cx)<200&&Math.abs(z-cz)<200
  for(let x=cx-210;x<cx+210;x+=6)for(let z=cz-210;z<cz+210;z+=6)
    street.quad(ground(x,z),ground(x+6,z),ground(x+6,z+6),ground(x,z+6),0x9b995e)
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
  const crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({flatShading:true}),trees.length)
  const stems=new T.InstancedMesh(new T.CylinderGeometry(.09,.18,1,5),new T.MeshBasicMaterial({color:0x594639}),trees.length)
  // Match the aerial sun. A single batch follows the terrain, including
  // the strips of shade that reach across the carriageway.
  const shade=new T.BufferGeometry(),points:number[]=[],indices:number[]=[]
  const matrix=new T.Matrix4()
  trees.forEach(([x,y,z,h,r],i)=>{
    if(Math.abs(x-cx)<145&&Math.abs(z-cz)<145){
      const sx=x-h*.44,sz=z-h*.11,k=points.length/3
      points.push(...ground(sx,sz,.18))
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        points.push(...ground(sx+Math.cos(a)*r*1.14,sz+Math.sin(a)*r,.18))
        indices.push(k,k+1+(j+1)%10,k+1+j)
      }
    }
    stems.setMatrixAt(i,matrix.makeScale(1,h*.7,1).setPosition(x,y+h*.35,z))
    crowns.setMatrixAt(i,matrix.makeScale(r,h*.34,r).setPosition(x,y+h*.68,z))
    crowns.setColorAt(i,new T.Color([0x81823c,0x948b3c,0x5e7238,0xb09940][i%4]))
  })
  shade.setAttribute('position',new T.Float32BufferAttribute(points,3))
  shade.setIndex(indices)
  scene.add(stems,crowns,new T.Mesh(shade,new T.MeshBasicMaterial({
    color:0x1f231a,transparent:true,opacity:.29,depthWrite:false
  })))
}
