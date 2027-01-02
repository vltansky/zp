import {gardenAngle,trodden,troddenPath} from './places/scenery/pravdyYards.ts'
import {random,size,type Cell} from './geography.ts'

/** Bare earth with a grassy rim. Seeded by position, so a page seam never cuts it. */
export function wornPatch(g:CanvasRenderingContext2D,x:number,z:number,along:number,across:number,angle:number){
  const reach=Math.max(along,across)
  const rnd=random(Math.round(x*613+z*271))
  g.save();g.translate(x,z);g.rotate(angle);g.scale(along,across)
  const earth=g.createRadialGradient(0,0,0,0,0,1)
  earth.addColorStop(0,'#0b0000f8');earth.addColorStop(.6,'#1c0000e0');earth.addColorStop(1,'#30000000')
  g.fillStyle=earth;g.fillRect(-1,-1,2,2)
  g.restore()
  // Grass holds on in tufts towards the edge.
  for(let k=0;k<reach*3;k++){
    const a=rnd()*Math.PI*2,r=.45+.5*Math.sqrt(rnd()),u=Math.cos(a)*r*along,v=Math.sin(a)*r*across
    const cos=Math.cos(angle),sin=Math.sin(angle)
    g.beginPath();g.ellipse(x+u*cos-v*sin,z+u*sin+v*cos,.3+rnd()*.7,.2+rnd()*.4,a,0,Math.PI*2)
    g.fillStyle=k%3?'#b4000052':'#1a00005c';g.fill()
  }
}

// Low red without green or blue is bare earth in the ground mask, as in
// groveWear.ts. Neighbouring pages paint the same patches across the seam.
export function paintTrodden(g:CanvasRenderingContext2D,c:Cell){
  const x0=c.i*size,z0=c.j*size
  if(x0>140||x0<-260||z0>-90||z0<-390)return
  for(const [x,z,along,across] of trodden){
    const reach=Math.max(along,across)
    if(x+reach<x0-1||x-reach>x0+size+1||z+reach<z0-1||z-reach>z0+size+1)continue
    wornPatch(g,x,z,along,across,gardenAngle)
  }
  g.save();g.lineCap=g.lineJoin='round';g.beginPath()
  for(const p of troddenPath)g.lineTo(...p)
  for(const [width,colour] of [[1.9,'#20000040'],[1.2,'#120000b0']] as const){g.lineWidth=width;g.strokeStyle=colour;g.stroke()}
  g.restore()
}
