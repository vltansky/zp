import * as T from 'three'
import type {Site} from '../../landmarks.ts'
import type {World} from '../../geography.ts'
import {fittings,squarePoint,stele} from './metalurhivPlan.ts'

const iron=0x49474a,silver=0xbac1c8
const lump=new T.DodecahedronGeometry(.5)
const rivet=new T.IcosahedronGeometry(.5)
const paving=new T.MeshStandardMaterial({vertexColors:true,roughness:.94})

function shaft(s:Site){
  const slope=(top:number,base:number,h:number)=>
    new T.CylinderGeometry(top/Math.SQRT2,base/Math.SQRT2,h,4,1,false,Math.PI/4).toNonIndexed()
  s.put(0,.74,0,1,1,1,0xb1bace,slope(1.53,2.92,1.8))
  s.put(0,1.68,0,1.57,.09,1.57,iron)
  s.put(0,4.86,0,1,1,1,0xb9cbe3,slope(.026,1.26,6.26))
  // Each face follows the taper. The exposed samples stand proud of the sheet.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,c=Math.cos(a),d=Math.sin(a)
    const at=(u:number,y:number,r=.635-(y-1.73)*.0985):[number,number,number]=>[c*u+d*r,y,c*r-d*u]
    for(const u of [-.75,-.25,.25,.75])
      s.bar(...at(u,.017,1.4),...at(u,1.64,.77),.017,iron)
    for(let k=0;k<6;k++){
      const y=1.78+k*1.02,r=.63-(y-1.73)*.0985
      s.bar(...at(-r,y),...at(r,y),.009,0x70777d)
      for(const sign of [-1,1])for(let j=0;j<5;j++){
        const h=y+j*.204
        s.put(...at(sign*(.60-(h-1.73)*.0985),h),.021,.021,.018,iron,rivet)
      }
    }
    for(const [u,y,w,h] of [[-.31,2.29,.54,.91],[.26,2.33,.61,.96],[-.26,3.22,.4,.52],[.24,3.29,.42,.53],[0,3.86,.32,.42]]){
      const cast=y<2.6
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.093,a,u*.55,'YXZ'))
      s.put(...at(u,y),w*1.13,h*1.17,cast?.18:.045,cast?0x35383f:0x584c4d,lump,undefined,0,q)
      if(cast)for(let j=0;j<45;j++){
        const t=j*2.4,r=Math.sqrt(j/45)*.46,v=y+h*r*Math.sin(t)
        const turn=new T.Quaternion().setFromEuler(new T.Euler(-.098,a,t,'YXZ'))
        s.put(...at(u+w*r*Math.cos(t),v,.708-(v-1.73)*.0985),.17,.18,.045+.015*Math.cos(j),
          [0x3a3e47,0x454954,0x31343a][j%3],rivet,undefined,0,turn)
      }
    }
  }
}

function lamp(s:Site,x:number,y:number,z:number){
  s.bar(x,y-.15,z,x,y+8.61,z,.29,silver)
  for(const h of [.23,2.1,4.8,8.44])s.bar(x,y+h,z,x,y+h+.055,z,.32,iron)
  for(const sign of [-1,1]){
    let u=x,v=y+8.49
    for(let j=1;j<=6;j++){
      const t=j*Math.PI/12,a=x+sign*.91*(1-Math.cos(t)),b=y+8.49+.77*Math.sin(t)
      s.bar(u,v,z,a,b,z,.052,iron)
      u=a;v=b
    }
    s.put(u,y+9.26,z,.43,.17,.24,0x77777b,lump)
    s.put(u,y+9.2,z,.36,.088,.19,0xfaf4d9,lump)
    s.bar(x,y+2.95,z,x+sign*.46,y+2.73,z,.044,iron)
    s.put(x+sign*.43,y+2.73,z,.54,.41,.52,0x35482a,lump)
    for(let i=0;i<15;i++)s.put(x+sign*.43+.234*Math.cos(i*2.4),y+2.86+.1*Math.sin(i),z+.21*Math.sin(i*2.4),
      .14,.14,.14,[0xc44370,0xed89ac,0xffddb4][i%3],lump)
  }
}

export function metalurhivSquare(s:Site,w:World){
  const origin=w.ground(...stele.p)
  const grade=(x:number,z:number)=>w.ground(...squarePoint(x,z))-origin
  // Sample all four corners so the joints follow the grade across the median.
  const positions:number[]=[],colors:number[]=[]
  for(let i=-14;i<14;i++)for(let j=-20;j<24;j++){
    const x=i*.46,z=j*.46,r=Math.abs(i+.5)
    const tint=new T.Color(r<2?0xa29b99:r<4?0x829790:r<7?0xaaa5a5:r<13?0x9b737d:0xb5ada9)
    tint.multiplyScalar(.97+.043*Math.sin(i*83+j*37))
    for(const k of [0,2,1,1,2,3]){
      const u=x+(k&1)*.457,v=z+(k>>1)*.457
      positions.push(u,grade(u,v)+.077,v)
      colors.push(tint.r,tint.g,tint.b)
    }
  }
  const tiles=new T.BufferGeometry()
  tiles.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  tiles.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  tiles.computeVertexNormals()
  s.put(0,0,0,1,1,1,0xffffff,tiles,paving)
  shaft(s)
  for(const {kind,x,z} of fittings){
    const y=grade(x,z)
    if(kind==='lamp')lamp(s,x,y,z)
    if(kind==='post'){
      s.put(x,y+.16,z,.32,.32,.32,0xb7b7b6)
      s.put(x,y+.33,z,.3,.024,.3,iron)
      s.put(x,y+.4,z,.31,.12,.31,0xccccca)
    }
    if(kind==='plate'){
      const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.17)
      s.put(x,y+.104,z,1.29,.23,.84,0x948b87,undefined,undefined,0,tilt)
      s.put(x,y+.224,z,1.18,.024,.73,iron,undefined,undefined,0,tilt)
    }
    if(kind==='bed'){
      s.put(x,y+.157,z,1.51,.27,.82,iron)
      for(let i=-3;i<=3;i++)s.put(x+i*.19,y+.32,z,.36,.38,.56,i%2?0x577334:0x718347,lump)
    }
  }
  s.bar(-3.85,5.27,-9.2,3.85,5.27,-9.2,.016,iron)
  for(const sign of [-1,1]){
    let x=0,y=5.27
    for(let i=1;i<=48;i++){
      const t=i*Math.PI/24,u=sign*(.56*t+.44*Math.sin(3*t)),v=4.96+.31*Math.cos(3*t)
      s.bar(x,y,-9.2,u,v,-9.2,.018,0x787677)
      x=u;y=v
    }
    s.bar(x,y,-9.2,sign*3.85,5.27,-9.2,.017,iron)
  }
}
