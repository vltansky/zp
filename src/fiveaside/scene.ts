import * as T from 'three'
import {arenaGrass,arenaPoint,arenaTilt} from '../arenaPlan.ts'
import {device} from '../deviceProfile.ts'
import {pitch} from './rules.ts'

// The small pitch laid out on the arena's grass for five-a-side: turf with
// lines, low boards and two goals, and the marks under the footballers.

const {half,side,goal,bar,board}=pitch
/** Signs of the stadium, in Ukrainian: the line under the score and the boards. */
export const boardLine='5 НА 5'
function turf(){
  const k=Math.min(40,device.textureSize/(half*2+2)),w=Math.round((side*2+2)*k),h=Math.round((half*2+2)*k)
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')!
  g.scale(k,k);g.translate(side+1,half+1)
  g.fillStyle='#3c6b2c';g.fillRect(-side-1,-half-1,side*2+2,half*2+2)
  // Mown stripes, seven on each half.
  g.fillStyle='#4b8236'
  for(let i=-7;i<7;i+=2)g.fillRect(-side,i*3,side*2,3)
  // Worn grass in front of the goals and round the centre spot.
  for(const v of [-half+2,0,half-2]){
    const spot=g.createRadialGradient(0,v,.4,0,v,4.5)
    spot.addColorStop(0,'rgba(122,112,62,.38)');spot.addColorStop(1,'rgba(122,112,62,0)')
    g.fillStyle=spot;g.fillRect(-5,v-5,10,10)
  }
  g.strokeStyle=g.fillStyle='rgba(244,247,240,.92)';g.lineWidth=.1
  g.strokeRect(-side+.06,-half+.06,side*2-.12,half*2-.12)
  g.beginPath();g.moveTo(-side,0);g.lineTo(side,0);g.stroke()
  g.beginPath();g.arc(0,0,3,0,7);g.stroke()
  g.beginPath();g.arc(0,0,.16,0,7);g.fill()
  for(const s of [-1,1]){g.beginPath();g.arc(0,s*half,7,s>0?Math.PI:0,s>0?Math.PI*2:Math.PI);g.stroke()}
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(8,device.anisotropy)
  return map
}
function advert(text:string[]){
  const s=Math.min(1,device.textureSize/1024)
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(1024*s);canvas.height=Math.round(64*s)
  const g=canvas.getContext('2d')!
  if(s<1)g.scale(s,s)
  g.fillStyle='#16324f';g.fillRect(0,0,1024,64)
  g.fillStyle='#f3b62b';g.fillRect(0,0,1024,5)
  g.font='700 30px sans-serif';g.textAlign='center';g.textBaseline='middle'
  text.forEach((s,i)=>{g.fillStyle=i%2?'#f3b62b':'#f4f6f8';g.fillText(s,(i+.5)*1024/text.length,36,1024/text.length-36)})
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
  map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
function net(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const g=canvas.getContext('2d')!
  g.strokeStyle='rgba(255,255,255,.95)';g.lineWidth=5
  g.strokeRect(0,0,64,64)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
/** A flat piece from four corners, its picture repeated by metres. */
function sheet(points:number[][],across:number,up:number){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,across,0,across,up,0,up],2))
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals()
  return g
}

function label(name:string,home:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=48
  const g=canvas.getContext('2d')!
  g.font='600 30px sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.lineJoin='round'
  g.strokeStyle='#000b';g.strokeText(name,128,25,248);g.fillStyle=home?'#ffb37a':'#b9d4ff';g.fillText(name,128,25,248)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  sprite.scale.set(2.1,.39,1)
  return sprite
}

export function fiveScene(){
  const group=new T.Group()
  group.name='Five-a-side'
  const [x,z]=arenaPoint(0,0)
  // Inside the group x is u and z is v.
  group.position.set(x,arenaGrass,z);group.rotation.y=arenaTilt
  const add=(g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{
    const mesh=new T.Mesh(g,m)
    mesh.position.set(x,y,z);mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  const grass=new T.MeshStandardMaterial({map:turf(),roughness:.95,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  add(new T.PlaneGeometry(side*2+2,half*2+2).rotateX(-Math.PI/2),grass,0,.012,0)
  const picture=advert(['СЛАВУТИЧ-АРЕНА','ЗАПОРІЖЖЯ',boardLine,'ЗАПОРІЖЖЯ'])
  const long=picture.clone(),wing=picture.clone()
  long.repeat.set(2,1);wing.repeat.set(.5,1)
  const wall=(map:T.Texture)=>new T.MeshStandardMaterial({map,roughness:.6})
  const thick=.12,wings=side-goal-.1
  for(const s of [-1,1]){
    add(new T.BoxGeometry(thick,board,half*2),wall(long),s*(side+thick/2),board/2,0)
    for(const t of [-1,1])add(new T.BoxGeometry(wings,board,thick),wall(wing),t*(goal+.1+wings/2),board/2,s*(half+thick/2))
  }
  const white=new T.MeshStandardMaterial({color:0xf4f6f6,roughness:.35})
  const mesh=new T.MeshStandardMaterial({map:net(),transparent:true,alphaTest:.25,side:T.DoubleSide,roughness:.9,opacity:.8,depthWrite:false})
  const r=.05,deep=1.15
  for(const s of [-1,1]){
    for(const t of [-1,1])add(new T.CylinderGeometry(r,r,bar+r,10),white,t*(goal+r),(bar+r)/2,s*(half+r))
    add(new T.CylinderGeometry(r,r,goal*2+r*4,10).rotateZ(Math.PI/2),white,0,bar+r,s*(half+r))
    const a=s*(half+r),b=s*(half+deep),c=s*(half+.6)
    add(sheet([[-goal,0,b],[goal,0,b],[goal,bar,c],[-goal,bar,c]],22,12),mesh)
    add(sheet([[-goal,bar,a],[goal,bar,a],[goal,bar,c],[-goal,bar,c]],22,3),mesh)
    for(const t of [-goal,goal])add(sheet([[t,0,a],[t,0,b],[t,bar,c],[t,bar,a]],6,12),mesh)
  }
  // Mine: a ring and an arrow of where a pass or a shot goes. Under the ball in the air: a spot.
  const glow=(color:number,opacity:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,toneMapped:false})
  const ring=add(new T.RingGeometry(.44,.56,36).rotateX(-Math.PI/2),glow(0xffd23c,.95),0,.035,0)
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute([-.2,0,.72,.2,0,.72,0,0,1.08],3))
  shape.setIndex([0,1,2])
  const arrow=add(shape,glow(0xffd23c,.95),0,.035,0)
  const call=add(new T.RingGeometry(.5,.58,30).rotateX(-Math.PI/2),glow(0xffffff,.75),0,.035,0)
  const spot=add(new T.RingGeometry(.16,.24,24).rotateX(-Math.PI/2),glow(0xffffff,.7),0,.035,0)
  for(const m of [ring,arrow,call,spot]){m.receiveShadow=false;m.renderOrder=2}
  const tags=new Map<number,{who:string,sprite:T.Sprite}>()
  return {
    group,
    marks(me:{u:number,v:number,fu:number,fv:number}|undefined,mate:{u:number,v:number}|undefined,ball:{u:number,v:number,h:number}){
      ring.visible=arrow.visible=!!me
      if(me){
        ring.position.x=arrow.position.x=me.u;ring.position.z=arrow.position.z=me.v
        arrow.rotation.y=Math.atan2(me.fu,me.fv)
      }
      call.visible=!!mate
      if(mate){call.position.x=mate.u;call.position.z=mate.v}
      spot.visible=ball.h>.6
      spot.position.x=ball.u;spot.position.z=ball.v
    },
    /** Names over the heads of people; bots have none. */
    names(men:readonly {u:number,v:number}[],people:readonly [number,string][],name:(name:string)=>string){
      for(const [i,tag] of tags)if(!people.some(([j,who])=>i===j&&who===tag.who)){group.remove(tag.sprite);tag.sprite.material.map?.dispose();tag.sprite.material.dispose();tags.delete(i)}
      for(const [i,who] of people){
        let tag=tags.get(i)
        if(!tag){tags.set(i,tag={who,sprite:label(name(who),i<5)});group.add(tag.sprite)}
        tag.sprite.position.set(men[i].u,2.25,men[i].v)
      }
    },
    dispose(){
      group.removeFromParent()
      for(const {sprite} of tags.values()){sprite.material.map?.dispose();sprite.material.dispose()}
      group.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        o.geometry.dispose()
        for(const m of [o.material].flat() as T.MeshStandardMaterial[]){m.map?.dispose();m.dispose()}
      })
      picture.dispose()
    }
  }
}
