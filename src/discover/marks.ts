import * as T from 'three'
import {arrivalSpot} from '../arrivalSpot.ts'
import {shape} from '../controlIcons.ts'
import {device} from '../deviceProfile.ts'
import {canvas} from '../games/kit.ts'
import {isDrive,isRail,nearest,type World} from '../geography.ts'
import type {Point} from '../types.ts'

// A sign on a post stands beside every place with a story. Walk or drive up to
// it, or tap it, and the story opens.
export interface Marked{id:string;kind:string;title:string;at:readonly Point[];sign?:Point}
export interface Mark<P extends Marked=Marked>{place:P;p:Point}
// Metres: seen from, named from, tapped from, and near enough for E.
const seen=170,named=48,tapped=70,close=7
const height=2.05,most=3
// Points of one long place, like the dam, that share a sign.
const apart=150

function inLane(world:World,x:number,z:number,gap:number){
  return world.near(x,z).edges.some(({a,b,r})=>{
    if(!isRail(r)&&(!isDrive(r)||r.type==='service'||r.type==='track'))return false
    const [u,v]=nearest(x,z,a,b)
    return Math.hypot(u-x,v-z)<r.w/2+gap
  })
}
// A place that is itself a road, like a bridge or the dam, is reached in the middle of the lane.
// The sign goes to the nearest clear roadside on the same level, not under the bridge.
function roadside(world:World,p:Point):Point{
  if(!inLane(world,...p,0))return p
  const y=world.ground(...p)
  for(let d=1;d<=24;d+=.5)for(let i=0;i<24;i++){
    const a=i*Math.PI/12,x=p[0]+Math.sin(a)*d,z=p[1]-Math.cos(a)*d
    if(!inLane(world,x,z,.5)&&!world.wall(x,z,.4)&&!world.wet(x,z)&&Math.abs(world.ground(x,z)-y)<1)return [x,z]
  }
  return p
}

// Beside the path where a visitor arrives, a few steps towards the place itself. That path may end
// at a back door, so a building can name the spot at its front.
export function markSpots(world:World,{at,sign}:Pick<Marked,'at'|'sign'>){
  if(sign)return [sign]
  const out:Point[]=[]
  for(const target of at){
    const spot=arrivalSpot(world,target,false)
    if(!spot)continue
    let p:Point=[spot.x,spot.z]
    const d=Math.hypot(target[0]-p[0],target[1]-p[1])
    for(const step of [3,2]){
      const x=spot.x+Math.sin(spot.yaw)*step,z=spot.z-Math.cos(spot.yaw)*step
      if(d>step+2&&!world.wall(x,z,.6)&&!world.wet(x,z)){p=[x,z];break}
    }
    p=roadside(world,p)
    if(!out.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<apart))out.push(p)
  }
  return out
}

const dark='#152321',gold='#ffc64d',mint='#9df5cc'
export function storyMarks<P extends Marked>(scene:T.Scene,world:World,camera:T.PerspectiveCamera,places:readonly P[],known:(id:string)=>boolean,calm:boolean,touch:boolean,call:string){
  // Worked out a place at a time, so that no frame has to find them all.
  const spots:Mark<P>[]=[],faces=new Map<string,T.MeshBasicMaterial>(),signs:{group:T.Group;disc:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;mark?:Mark<P>}[]=[]
  const quad=new T.PlaneGeometry(),post=new T.CylinderGeometry(.045,.06,1,10).translate(0,.5,0),foot=new T.CylinderGeometry(.42,.46,.05,28).translate(0,.025,0)
  const steel=new T.MeshBasicMaterial({color:0xd9a53c}),v=new T.Vector3()
  const label=new T.Mesh(quad,new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false}))
  label.name='Story label';label.visible=false;label.renderOrder=4
  let next=0,since=1,t=0,written='',hidden=true
  function face(place:P){
    const been=known(place.id),key=place.kind+been
    let m=faces.get(key)
    if(!m){
      const map=canvas(128,128,g=>{
        g.fillStyle=dark;g.beginPath();g.arc(64,64,58,0,Math.PI*2);g.fill()
        g.lineWidth=6;g.strokeStyle=been?mint:gold;g.stroke()
        g.translate(64,64);g.scale(2.9,2.9);g.translate(-12,-12)
        g.lineWidth=1.9;g.lineCap=g.lineJoin='round';g.stroke(new Path2D(shape(place.kind)))
      })
      faces.set(key,m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,fog:false}))
    }
    return m
  }
  function sign(){
    const group=new T.Group(),disc=new T.Mesh(quad,steel)
    group.name='Story sign'
    group.add(new T.Mesh(post,steel),new T.Mesh(foot,steel),disc)
    group.children[0].scale.y=height
    disc.renderOrder=3
    scene.add(group)
    const s={group,disc} as (typeof signs)[number]
    signs.push(s)
    return s
  }
  function write(place:P){
    const s=Math.min(1,device.textureSize/640)
    const map=canvas(Math.round(640*s),Math.round(140*s),g=>{
      g.scale(s,s)
      g.font='600 46px Inter,Arial,sans-serif'
      const width=Math.min(620,Math.max(g.measureText(place.title).width,260)+56)
      g.fillStyle='#152321e6';g.beginPath();g.roundRect(320-width/2,4,width,132,26);g.fill()
      g.textAlign='center';g.fillStyle='#f7f7f3';g.fillText(place.title,320,60,width-40)
      g.font='500 34px Inter,Arial,sans-serif';g.fillStyle=gold;g.fillText(call,320,110,width-40)
    })
    label.material.map?.dispose()
    label.material.map=map;label.material.needsUpdate=true
  }
  const away=(m:Mark<P>,x:number,z:number)=>Math.hypot(m.p[0]-x,m.p[1]-z)
  scene.add(label)
  return {
    /** The place whose sign the player stands at. */
    at(x:number,z:number,drive:boolean){
      return hidden?undefined:signs.find(s=>s.mark&&away(s.mark,x,z)<(drive?close*2:close))?.mark!.place
    },
    /** The place whose sign is under a tap, in pixels of the canvas. */
    tap(x:number,y:number,width:number,height:number){
      if(hidden)return
      for(const s of signs){
        if(!s.mark||!s.group.visible||away(s.mark,camera.position.x,camera.position.z)>tapped)continue
        v.copy(s.disc.position).add(s.group.position).project(camera)
        if(v.z<1&&Math.hypot((v.x+1)*width/2-x,(1-v.y)*height/2-y)<Math.max(40,height*.09))return s.mark.place
      }
    },
    frame(dt:number,x:number,z:number,show:boolean){
      if(next<places.length){
        const place=places[next++]
        for(const p of markSpots(world,place))spots.push({place,p})
        since=1
      }
      hidden=!show
      since+=dt
      if(since>.4){
        since=0
        const near=spots.filter(m=>away(m,x,z)<seen).sort((a,b)=>away(a,x,z)-away(b,x,z)).slice(0,most)
        for(let i=0;i<Math.max(near.length,signs.length);i++){
          const s=signs[i]??sign(),m=near[i]
          s.mark=m
          if(!m)continue
          s.group.position.set(m.p[0],world.ground(...m.p),m.p[1])
          s.disc.material=face(m.place)
        }
      }
      t+=dt
      label.visible=false
      for(const [i,s] of signs.entries()){
        s.group.visible=show&&!!s.mark
        if(!s.group.visible)continue
        const d=away(s.mark!,camera.position.x,camera.position.z),size=Math.max(.8,Math.min(d,110)*(touch?.085:.065))
        s.disc.scale.setScalar(size)
        s.disc.position.y=height+size/2+(calm?0:.04*Math.sin(t*2.2+i))
        s.disc.quaternion.copy(camera.quaternion)
        if(i||d>named)continue
        const {place}=s.mark!
        if(written!==place.id){written=place.id;write(place)}
        const w=Math.max(1.7,d*(touch?.65:.56))
        label.visible=true
        label.scale.set(w,w*140/640,1)
        label.quaternion.copy(camera.quaternion)
        label.position.copy(s.group.position);label.position.y+=s.disc.position.y+size/2+label.scale.y*.62
      }
    }
  }
}
