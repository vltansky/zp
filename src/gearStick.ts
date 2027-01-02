import * as T from 'three'
import type {P3} from './cabinKit.ts'

// The gear lever and the moment the driver takes to use it. The gearbox of
// the game has already changed by then; the hand only shows it.
const reachTime=.24,moveTime=.20,backTime=.34
// First to fifth and reverse in the usual pattern: [across, ahead].
const gate:readonly (readonly [number,number])[]=[[0,0],[-1,1],[-1,-1],[0,1],[0,-1],[1,1],[1,-1]]
/** Lean of the lever in a gear, in radians: to the side and forward. */
export const gateOf=(gear:number)=>{const [x,z]=gate[Math.max(0,Math.min(gate.length-1,gear))];return [x*.10,z*.13] as const}
const ease=(t:number)=>t*t*(3-2*t),unit=(t:number)=>Math.max(0,Math.min(1,t))

export function gearStick({at,knob:top,mesh:geometry}:{at:P3;knob:P3;mesh:T.BufferGeometry},material:T.Material,pose:T.Matrix4){
  const mesh=new T.Mesh(geometry,material),head=new T.Vector3(...top),knob=new T.Vector3()
  mesh.position.set(...at);mesh.receiveShadow=true;mesh.name='Gear lever'
  let shown=1,wanted=1,time=9
  const from=[...gateOf(1)] as [number,number],now=[...from] as [number,number]
  const settle=()=>{
    mesh.rotation.set(-now[1],0,-now[0]);mesh.updateMatrix()
    pose.copy(mesh.matrix);knob.copy(head).applyMatrix4(mesh.matrix)
  }
  settle()
  // Light is traced where the lever stands at the start.
  const placed=geometry.clone().applyMatrix4(mesh.matrix)
  const stick={mesh,knob,reach:0,
    traced:{position:placed.attributes.position.array,normal:placed.attributes.normal.array,out:geometry.attributes.shade.array as Uint8Array,stride:4,solid:false},
    // True while the lever moves. `free` tells whether a hand may let go of the wheel.
    frame(gear:number,dt:number,free:boolean){
      if(gear!==wanted){
        wanted=gear
        // A second change within one reach keeps the hand where it is.
        time=time>reachTime+moveTime+backTime?0:Math.min(time,stick.reach*reachTime)
        from[0]=now[0];from[1]=now[1]
      }
      time+=dt
      const end=reachTime+moveTime
      const aim=time<end?ease(unit(time/reachTime)):1-ease(unit((time-end)/backTime))
      // Towards the wheel at once when a bend begins.
      stick.reach=free?aim:Math.max(0,Math.min(aim,stick.reach-dt*6))
      if(shown===wanted)return false
      const t=unit((time-reachTime)/moveTime),to=gateOf(wanted),side=ease(unit(t*2-.5))
      // Out of one slot, across in neutral, into the next.
      now[0]=from[0]+(to[0]-from[0])*side
      now[1]=from[0]===to[0]?from[1]+(to[1]-from[1])*ease(t):t<.5?from[1]*(1-ease(t*2)):to[1]*ease(t*2-1)
      if(t>=1)shown=wanted
      settle()
      return true
    }}
  return stick
}
