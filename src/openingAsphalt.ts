import * as T from 'three'
import {device} from './deviceProfile.ts'
import {random} from './geography.ts'

// Four lanes by 54 metres. Paint once per opening drive, including the
// aggregate inside the repairs. The only copy on the GPU is the road map.
const tiles=new WeakMap<T.Texture,HTMLCanvasElement>()
function pavement(grain:T.Texture){
  const cached=tiles.get(grain)
  if(cached)return cached
  const tile=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/1024)
  tile.width=Math.max(1,Math.round(256*scale));tile.height=Math.max(1,Math.round(1024*scale))
  const c=tile.getContext('2d')!,roll=random(562)
  if(scale<1)c.scale(tile.width/256,tile.height/1024)
  c.fillStyle='#827d78';c.fillRect(0,0,256,1024)
  c.globalCompositeOperation='multiply'
  for(const span of [256,512,1024]){
    c.globalAlpha=.45
    for(let y=0;y<1024;y+=span)c.drawImage(grain.image as HTMLCanvasElement,0,y,span,span)
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over'
  // Rubber collects in two broad tracks, with a lighter centre between.
  for(let lane=0;lane<4;lane++)for(const side of [-1,1]){
    const x=lane*64+32+side*14.5
    const band=c.createLinearGradient(x-11,0,x+11,0)
    for(const t of [0,.3,.5,.7,1])band.addColorStop(t,'rgba(29,27,26,'+(t===.5?.26:t===0||t===1?0:.14)+')')
    c.fillStyle=band;c.fillRect(x-11,0,22,1024)
  }
  // Saw-cut trenches and smaller repairs with crumbled edges and sealant.
  for(let i=0;i<13;i++){
    const trench=i%5===0
    const x=26+roll()*204,y=45+roll()*934
    const w=trench?21:6+roll()*13,h=trench?4:8+roll()*24
    c.save();c.translate(x,y);c.rotate((roll()-.5)*.29)
    c.beginPath()
    for(const sign of [-1,1]){
      for(let k=0;k<7;k++)c.lineTo(sign*(w-2*roll()),sign*h*(1-k/3))
      for(let k=0;k<6;k++)c.lineTo(sign*w*(1-k/3),-sign*(h-2*roll()))
    }
    c.closePath()
    c.fillStyle=i%3?'rgba(53,53,54,.31)':'rgba(150,139,124,.29)'
    c.fill()
    c.strokeStyle='rgba(42,37,33,.4)';c.lineWidth=1.45;c.stroke()
    c.restore()
  }
  c.lineWidth=1.2;c.strokeStyle='rgba(43,38,32,.44)'
  c.beginPath()
  for(let i=0;i<43;i++){
    let x=16+roll()*224,y=35+roll()*954
    c.moveTo(x,y)
    for(let j=0;j<12;j++){
      x+=(roll()-.55)*7;y+=roll()*5
      c.lineTo(x,y)
      if(j===5){c.lineTo(x+3,y-2);c.lineTo(x+6,y-1);c.moveTo(x,y)}
    }
  }
  c.stroke()
  const image=c.getImageData(0,0,tile.width,tile.height),p=image.data
  for(let i=0;i<p.length;i+=4){
    const grit=(roll()-.5)*38
    p[i]+=grit;p[i+1]+=grit;p[i+2]+=grit
  }
  c.putImageData(image,0,0)
  tiles.set(grain,tile)
  return tile
}

export function openingAsphalt(grain:T.Texture){
  const points:number[]=[],uv:number[]=[],indices:number[]=[]
  return {
    strip(a:number[],b:number[],c:number[],d:number[],start:number,end:number,lane:number,lanes:number){
      const offset=points.length/3,u=lane/4,v=u+lanes/4
      points.push(...a,...b,...c,...d)
      uv.push(u,start/54,u,end/54,v,end/54,v,start/54)
      indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
    },
    finish(scene:T.Group){
      if(!points.length)return
      const map=new T.CanvasTexture(pavement(grain))
      map.colorSpace=T.SRGBColorSpace
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=Math.min(4,device.anisotropy)
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setIndex(indices)
      scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({map,side:T.DoubleSide})))
    }
  }
}
