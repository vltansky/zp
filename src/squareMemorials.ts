import * as T from 'three'
import type {Site} from './landmarks.ts'

// Tiny perforations are flat marks. Reusing the polished sphere here
// would submit 126 full sphere meshes per pass at the arch.
const perforation=new T.CircleGeometry(.5,8)
const globe=new T.SphereGeometry(.5,10,7)
const reflection=new T.SphereGeometry(.5,32,20)
const disc=new T.CylinderGeometry(.5,.5,1,64)
const bell=new T.CylinderGeometry(.23,.5,1,20)
const slate=0x514947
const silver=0xc1c5c9
function slab(points:[number,number][],depth:number){
  return new T.ExtrudeGeometry(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y))),{depth,bevelEnabled:false})
}
const split=slab([[.14,0],[2.03,0],[1.57,3.62],[.26,3.48]],.87)
const rock=slab([[-1.6,0],[-1.55,3.48],[-1.17,4.17],[-.38,4.5],[1.29,4.15],[1.56,3.65],[1.67,0]],1.43)

export function paratroop(s:Site){
  s.put(0,-.12,0,5.18,.54,2.52,0x89827b)
  s.put(0,.23,0,4.64,.24,2.1,0xa2988e)
  s.put(0,.46,.16,3.18,.42,1.95,0x854f48)
  // A half turn mirrors the taper without reversing triangle winding
  // inside an instanced draw. The rear face becomes the front.
  s.put(0,.38,-.45,1,1,1,0xa9aaa6,split)
  s.put(0,.38,.42,1,1,1,0xa9aaa6,split,undefined,Math.PI)
  s.put(.88,2.97,.44,.75,.85,.06,0xeae6d9)
  // Shallow relief marks the register without inventing personal names.
  for(let i=0;i<17;i++)s.put(.9,2.41-i*.093,.437,.7-.06*(i%3),.036,.03,0x53534c)
  for(let i=0;i<3;i++){
    const x=-1.4+.38*i,y=1.22+.2*i
    s.put(x,y,.45,.38,.54,.29,0xd4cdbf,globe)
    s.put(x,y+.18,.51,.44,.18,.31,0x99968e,globe)
    s.put(x,y,.59,.08,.15,.08,0xdfd9cc,globe)
  }
  s.bar(-1.86,1.53,.439,-.3,2.34,.439,.071,0x67635f)
}
export function borderGuard(s:Site){
  s.put(0,-.08,0,5,.44,3.2,0x97877c)
  s.put(0,.23,0,4.29,.23,2.56,slate)
  s.put(0,.35,-.74,1,1,1,0x9e978c,rock)
  s.put(0,2.44,.76,1.24,1.43,.22,0x685242,globe)
  s.put(0,2.44,.83,1.09,1.27,.24,0x937760,globe)
  for(const sign of [-1,1]){
    s.bar(sign*.36,2.76,.957,0,2.03,.957,.075,0x584439)
    s.bar(sign*.24,2.31,.957,0,2.7,.957,.047,0x584439)
  }
  for(let i=0;i<3;i++)s.put(0,3.91-i*.19,.71,1.84-i*.18,.076,.06,0x625449)
  for(let i=0;i<15;i++){
    const x=Math.sin(37*i)*1.25
    s.bar(x,.36,.77,x+.17,.37,1.27,.035,0x385733)
    s.put(x,.42,.82+.19*Math.sin(i),.18,.15,.18,i%3?0xa12a2b:0xeee5cd,globe)
  }
}

// The sphere uses a fixed sky/ground reflection. No extra scene pass is
// needed when the memorial is visible in a vehicle mirror.
function steel(){
  const c=document.createElement('canvas')
  c.width=c.height=256
  const g=c.getContext('2d')!,sky=g.createLinearGradient(0,0,0,256)
  for(const [at,color] of [[0,'#e6effb'],[.27,'#799ac7'],[.47,'#dceafa'],[.5,'#414a43'],[.61,'#1f2223'],[.83,'#8f8680'],[1,'#d2e3ed']] as const)sky.addColorStop(at,color)
  g.fillStyle=sky;g.fillRect(0,0,256,256)
  g.fillStyle='#fff';g.beginPath();g.ellipse(62,57,13,25,.66,0,Math.PI*2);g.fill()
  const matcap=new T.CanvasTexture(c)
  matcap.colorSpace=T.SRGBColorSpace
  return new T.MeshMatcapMaterial({matcap})
}
export function liquidator(s:Site){
  s.put(0,-.2,0,9,.58,9,0xb9ada0,disc)
  s.put(0,.13,0,8.54,.09,8.54,0xc4b9a7,disc)
  const slope=new T.Quaternion().setFromEuler(new T.Euler(.235,0,-.103))
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const p=new T.Vector3(i*1.88,0,j*1.5).applyQuaternion(slope)
    s.put(p.x,.43+p.y,p.z,1.862,1.38,1.486,0x393a40,undefined,undefined,0,slope)
  }
  s.put(.25,1.73,-.22,1.27,1.27,1.27,0xffffff,reflection,steel())
  for(const x of [-2.51,-.53]){
    s.put(x,2.65,-1.62,.51,5,.57,silver)
    for(let j=0;j<21;j++)for(let i=0;i<3;i++){
      const r=.046+.036*Math.cos(i*7+j*11)
      s.put(x+.145*(i-1),1.58+.171*j+.035*Math.sin(i+j),-1.33,r,r,1,0x464953,perforation)
    }
  }
  s.put(-1.52,5.15,-1.62,2.49,.39,.57,silver)
  s.bar(-1.52,5,-1.62,-1.52,4.69,-1.62,.08,slate)
  s.put(-1.52,4.53,-1.62,.46,.42,.46,0x895535,bell)
  s.put(-1.52,4.29,-1.62,.09,.16,.09,slate,globe)
}
