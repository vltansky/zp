import * as T from 'three'

export type ShowroomTarget={x:number;y:number;z:number;yaw:number}

// Smooth cubic ease-out for entering/leaving the showroom framing.
export function showroomEase(t:number){
  const u=Math.min(1,Math.max(0,t))
  return 1-(1-u)**3
}

// Front three-quarter hero camera around the player's car while #arrivalSetup is open.
// Desktop offsets the look target left so the car sits in the open right half beside the panel;
// portrait phones offset the look target down so the car sits in the clear window above the bottom sheet.
export function showroomCamera(reducedMotion=false){
  const duration=.55
  let want=false
  let blend=0
  let sway=0
  const eye=new T.Vector3()
  const look=new T.Vector3()
  const chaseEye=new T.Vector3()
  const chaseLook=new T.Vector3()
  const forward=new T.Vector3()
  const right=new T.Vector3()
  const up=new T.Vector3(0,1,0)

  return {
    get active(){return want},
    get blending(){return blend>0},
    setActive(on:boolean){
      want=on
      if(reducedMotion)blend=on?1:0
    },
    frame(camera:T.PerspectiveCamera,p:ShowroomTarget,dt:number){
      const step=duration>0?Math.min(.1,Math.max(0,dt))/duration:1
      if(want)blend=reducedMotion?1:Math.min(1,blend+step)
      else blend=reducedMotion?0:Math.max(0,blend-step)
      if(blend<=0)return false

      if(!reducedMotion&&want)sway+=Math.min(.1,Math.max(0,dt))
      const portrait=camera.aspect<=1.05
      // Front-right 3/4 angle: faces the grille, headlights, and curb side away from oncoming lanes.
      const azimuth=(portrait?.62:.64)+(reducedMotion?0:Math.sin(sway*.45)*.07)
      const dist=portrait?7.6:5.6
      const elev=portrait?.26:.22
      const fx=Math.sin(p.yaw),fz=-Math.cos(p.yaw)
      const rx=Math.cos(p.yaw),rz=Math.sin(p.yaw)
      const cosA=Math.cos(azimuth),sinA=Math.sin(azimuth)
      const horiz=dist*Math.cos(elev)

      eye.set(
        p.x+(fx*cosA+rx*sinA)*horiz,
        p.y+.75+dist*Math.sin(elev),
        p.z+(fz*cosA+rz*sinA)*horiz,
      )
      look.set(p.x,p.y+.82,p.z)

      // Shift look target so the car centers in the unobstructed portion of the viewport.
      forward.subVectors(look,eye).normalize()
      right.crossVectors(forward,up).normalize()
      if(portrait){
        look.y-=2.35
      }else{
        look.addScaledVector(right,-1.45)
      }

      const w=showroomEase(blend)
      if(w>=.9999){
        camera.position.copy(eye)
        camera.lookAt(look)
      }else{
        chaseEye.copy(camera.position)
        camera.getWorldDirection(chaseLook).multiplyScalar(8).add(chaseEye)
        camera.position.lerpVectors(chaseEye,eye,w)
        chaseLook.lerp(look,w)
        camera.lookAt(chaseLook)
      }
      return true
    },
  }
}
