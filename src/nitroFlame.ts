import * as T from 'three'
import {lightBlend} from './lampGlow.ts'
import type {Player} from './motion.ts'
import {sentModel} from './sharedRide.ts'

// Tailpipe mouths in the body frame, forward along -Z, in garage order.
// None of the garage bodies models a pipe, so each sits under the rear
// bumper on the side where the real car vents. The tail offsets follow
// the rear lamp housings in driveLights.ts. The BMW and the Audi, last, have
// pipes on both sides and the flame leaves the right-hand one.
export const tailpipes:readonly (readonly [number,number,number])[]=[
  [.43,.23,2.07],
  [.47,.25,1.95],
  [-.42,.25,1.84],
  [.5,.26,2.05],
  [-.34,.29,1.86],
  [-.235,.245,1.62],
  [-.39,.222,2.06],
  [.384,.283,2.3],
  [.556,.378,2.43]
]
export const tailpipe=(p:Player)=>tailpipes[sentModel(p.model,p.borrowed?.model)]??tailpipes[2]

function ramp(stops:[number,string][],w:number,h:number,radial=false){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')!
  const g=radial?c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2):c.createLinearGradient(0,h,0,0)
  for(const [at,color] of stops)g.addColorStop(at,color)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Open tapered tubes with the narrow end trailing along +Z. The texture runs from the
// mouth (v = 0) to the tip, white-blue through cyan to a fading orange.
function plume(length:number,radius:number,map:T.Texture,tip=0){
  const geometry=new T.CylinderGeometry(radius*tip,radius,length,14,1,true).rotateX(Math.PI/2).translate(0,0,length/2)
  // The narrow end is at v = 1 after the rotation, so flip to start at the mouth.
  const uv=geometry.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i))
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,...lightBlend})
  return new T.Mesh(geometry,material)
}

export function nitroFlame(){
  const group=new T.Group()
  group.name='Nitro flame'
  group.visible=false
  const nozzle=new T.Group()
  const outer=plume(1,.14,ramp([[0,'#d8f6ff'],[.14,'#5fd0ff'],[.4,'#3c86ff'],[.62,'#ff9a3c'],[.85,'#ff6a1acc'],[1,'#ff4a1000']],4,128),.45)
  const core=plume(.45,.07,ramp([[0,'#ffffff'],[.35,'#c9f6ff'],[.8,'#57d0ff'],[1,'#3aa8ff00']],4,128))
  const glow=new T.Sprite(new T.SpriteMaterial({map:ramp([[0,'#e9fbff'],[.25,'#5fd4ffb0'],[.6,'#2a7dff30'],[1,'#2a7dff00']],64,64,true),
    transparent:true,depthWrite:false,toneMapped:false,...lightBlend}))
  glow.scale.setScalar(.5)
  for(const o of [outer,core,glow])o.renderOrder=3
  nozzle.add(outer,core,glow)
  group.add(nozzle)
  let time=0
  return {group,frame(p:Player,dt:number,dynamic=false){
    const b=p.drive?p.tank.boost:0
    group.visible=b>.02
    if(!group.visible)return
    time+=dt
    const [x,y,z]=tailpipe(p)
    // The body sways with dive, the plume follows the bumper with it.
    nozzle.position.set(x,y-p.dive*z,z)
    nozzle.scale.setScalar(dynamic?1+.3*b:1)
    const flicker=.82+.1*Math.sin(time*53)+.08*Math.sin(time*97+1.7)
    const pace=Math.min(1,Math.abs(p.speed)/40)
    outer.scale.set(.9+.12*Math.sin(time*71),.9+.12*Math.sin(time*67+.6),b*(1.05+1.03*pace)*flicker)
    core.scale.set(1,1,b*(.9+.4*pace+.2*Math.sin(time*89+2.2)))
    glow.scale.setScalar(.4+.42*b*flicker)
    for(const o of [outer,core,glow])o.material.opacity=Math.min(1,b*1.15)
  }}
}
