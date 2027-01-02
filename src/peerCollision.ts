import {contactPatch,carInertia,rotationGain,type Hull} from './carContact.ts'
import {carProbes,struck} from './impact.ts'
import type {Contact,Player} from './motion.ts'
import {peerBulk,peerMass} from './streetRide.ts'

// Other players' cars are solid. Nobody owns a crash: each page moves only its
// own car, by its own half of the same blow, and shows the other one thrown off
// until its driver's report arrives. Nothing new goes over the network, see
// adr/0016-each-page-takes-its-half-of-a-crash.md.
export type PeerCar={x:number;y:number;z:number;yaw:number;vx:number;vz:number;spin:number
  // How far the picture is from where the last report puts the car.
  ox:number;oz:number
  bump(vx:number,vz:number,spin:number):void;shift(dx:number,dz:number):void}
type Body={car:PeerCar;hull:Hull;discs:readonly number[];radius:number;mass:number;reach:number
  x:number;z:number
  // Overlap that is already there and must not hold anybody, m.
  grace:number
  // Passed through until the two bodies part.
  open:boolean;pressed:number;seen:number
  // Seconds since this page threw it, until its driver answers.
  thrown:number}

// Cars farther than this cannot meet before the next frame, m.
const range=16
// Past this overlap the two screens disagree too much to push anything apart, m.
const deep=.9
// A parked car is let through after this long against it, s. Otherwise somebody
// could close a street or a yard, and a page that does not answer would be a wall.
const patience={drive:1.5,walk:3}
// How fast an overlap is given up, 1/s.
const give=5
// No blow is felt as harder than one at this speed, m/s.
const fastest=40

export function peerCollision(p:Player,tell:(what:string)=>void=()=>{}){
  const bodies=new Map<string,Body>(),walking=[0]
  let frameNo=0,version=p.poseVersion,wasDriving=p.drive,px=p.x,pz=p.z
  const discs=()=>p.drive?p.discs:walking
  const girth=()=>p.drive?p.girth:.32
  // How deep the body, moved to x, z, overlaps the player. Negative is a gap.
  function depth(b:Body,x=b.hull.x,z=b.hull.z){
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),{u,v}=b.hull
    let least=Infinity
    for(const i of discs())for(const j of b.discs)
      least=Math.min(least,(p.x+i*s-x-j*u)**2+(p.z-i*c-z-j*v)**2)
    return girth()+b.radius-Math.sqrt(least)
  }
  const touches=(b:Body,x:number,z:number,r:number)=>{
    const {x:bx,z:bz,u,v}=b.hull,dx=x-bx,dz=z-bz,far=r+b.radius-b.grace
    if(Math.abs(dx)>b.reach+r||Math.abs(dz)>b.reach+r)return false
    for(const d of b.discs)if((dx-d*u)**2+(dz-d*v)**2<far*far)return true
    return false
  }
  function at(x:number,z:number,r:number){
    for(const b of bodies.values())if(!b.open&&touches(b,x,z,r))return b
  }
  function contact(b:Body):Contact{
    return {mass:b.mass,vx:b.car.vx,vz:b.car.vz,hull:b.hull,push(ix,iz,x,z){
      const turn=((x-b.hull.x)*iz-(z-b.hull.z)*ix)/b.hull.inertia*rotationGain
      b.car.bump(ix,iz,Math.max(-2.5,Math.min(2.5,turn)))
      b.car.vx+=ix;b.car.vz+=iz
      b.thrown=0
      const hard=Math.hypot(ix,iz)*b.mass
      if(hard>1)tell(hard>6?'hard':'light')
    }}
  }
  // Where the other car came from since the last frame, in short steps, or a
  // fast one would jump through this one between two frames.
  function sweep(b:Body){
    const {hull,car}=b,dx=hull.x-b.x,dz=hull.z-b.z,from=Math.max(0,depth(b,b.x,b.z))
    const steps=Math.ceil(Math.hypot(dx,dz)/.25)
    for(let i=1;i<=steps;i++){
      const x=b.x+dx*i/steps,z=b.z+dz*i/steps
      if(depth(b,x,z)<=from+.01)continue
      const met={...hull,x,z},point=contactPatch(p.x,p.z,Math.sin(p.yaw),-Math.cos(p.yaw),p.discs,p.girth,met)
      if(!point)return
      const before=car.vx,beforeZ=car.vz
      struck(p,point,{...contact(b),push:(ix,iz,at)=>contact(b).push!(ix,iz,at?.x??point.x,at?.z??point.z)},met)
      if(car.vx!==before||car.vz!==beforeZ){
        car.shift(x-hull.x,z-hull.z)
        hull.x=x;hull.z=z
      }
      return
    }
  }
  function part(b:Body,over:number,dt:number){
    const point=contactPatch(p.x,p.z,Math.sin(p.yaw),-Math.cos(p.yaw),p.discs,p.girth,b.hull)
    if(!point)return
    // Both pages give way by half.
    const step=Math.min(over*.5,give*over*dt,3*dt),x=p.x-point.nx*step,z=p.z-point.nz*step
    if(p.clear(x,z)){p.x=x;p.z=z}
  }
  return {
    clear(){bodies.clear()},
    solid:(x:number,z:number,r:number)=>bodies.size>0&&!!at(x,z,r),
    target(x:number,z:number,r:number){
      const b=bodies.size>0&&at(x,z,r)
      return b?contact(b):undefined
    },
    /** Once a frame, after the others have been moved. */
    frame(cars:Iterable<readonly [string,number]>,find:(name:string)=>PeerCar|undefined,dt:number,paused=false){
      if(p.ghost||p.trip||p.ride||p.craft?.active||p.belowStreet||p.inClub||p.passage||p.roof||p.swim){
        bodies.clear()
        return
      }
      // Whoever has just appeared somewhere or changed seats is not hit there.
      const moved=Math.hypot(p.x-px,p.z-pz),fresh=version!==p.poseVersion||wasDriving!==p.drive||moved>4
      if(fresh)bodies.clear()
      version=p.poseVersion;wasDriving=p.drive
      frameNo++
      for(const [name,model] of cars){
        const car=find(name)
        let b=bodies.get(name)
        // An older page, or one that saw no crash: its car went on as before.
        if(b&&!car&&b.thrown<1)tell('unanswered')
        if(!car||Math.abs(car.x-p.x)>range||Math.abs(car.z-p.z)>range||Math.abs(car.y-p.y)>1.85)continue
        const pace=Math.hypot(car.vx,car.vz)
        // A driver cannot stop for somebody on foot the way traffic does.
        if(!p.drive&&pace>1)continue
        if(pace>fastest){car.vx*=fastest/pace;car.vz*=fastest/pace}
        const u=Math.sin(car.yaw),v=-Math.cos(car.yaw)
        if(!b){
          const bulk=peerBulk(model),radius=bulk?bulk.radius-.06:.93,list=bulk?.discs??carProbes
          b={car,discs:list,radius,mass:peerMass(model),reach:Math.max(...list)+radius,x:car.x,z:car.z,grace:0,open:false,pressed:0,seen:0,thrown:9,
            hull:{id:{},x:car.x,z:car.z,u,v,discs:list,radius,spin:car.spin,inertia:bulk?.inertia??carInertia}}
          bodies.set(name,b)
          b.open=depth(b)>0
        }
        b.car=car;b.seen=frameNo;b.thrown+=dt
        Object.assign(b.hull,{x:car.x,z:car.z,u,v,spin:car.spin})
        if(b.open){
          if(depth(b)<-.15)b.open=false
        }else{
          if(p.drive&&!paused)sweep(b)
          const over=depth(b)
          b.grace=over>0?over+.003:0
          if(over>(p.drive?deep:.6))b.open=true
          else if(p.drive&&!paused){
            // Cars that press on each other for long drift together on the road
            // while both pictures still look right. Give way to the report too.
            const real=Math.max(over,over>-.6?Math.min(1,depth(b,car.x-car.ox,car.z-car.oz)):0)
            if(real>.02)part(b,real,dt)
          }
          // A car that is only nudged back and forth has not given way either.
          const stuck=over>-.4&&p.steering&&moved<1.5*dt&&pace<1.5
          if(!paused)b.pressed=Math.max(0,b.pressed+(stuck?dt:-dt/2))
          if(b.pressed>(p.drive?patience.drive:patience.walk)){b.open=true;tell('through')}
        }
        if(b.open)b.pressed=0
        b.x=b.hull.x;b.z=b.hull.z
      }
      for(const [name,b] of bodies)if(b.seen!==frameNo)bodies.delete(name)
      px=p.x;pz=p.z
    }
  }
}
