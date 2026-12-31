import * as T from 'three'
import {device} from './deviceProfile.ts'
import {fields,fences} from './footballPlan.ts'
import type {Site} from './landmarks.ts'
import {texture} from './surface.ts'
import stone from '../assets/cracked_concrete.webp'
import grass from '../assets/grass_diffuse.png'
import {uploadOnce} from './uploadOnce.ts'
const floor=new T.PlaneGeometry().rotateX(-Math.PI/2)
const seatMat=new T.MeshStandardMaterial({roughness:.69})
seatMat.userData.noShadow=true
const pipe=new T.CylinderGeometry(.5,.5,1,8)
const meshGreen=0x23543d,steel=0x797f7e
const turf=texture(grass)
const surround=texture(stone);surround.repeat.set(18,.7)
const path=new T.MeshStandardMaterial({map:surround,roughness:.92})
export function pitchPaint(l:number,b:number,small:boolean){
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/2048)
  canvas.width=Math.max(1,Math.round(2048*scale));canvas.height=Math.max(1,Math.round(1024*scale))
  const g=canvas.getContext('2d')!
  if(scale<1)g.scale(canvas.width/2048,canvas.height/1024)
  g.translate(1024,512);g.scale(1024/l,512/b)
  const a=l-3,d=b-2
  g.fillStyle='#3e662e';g.fillRect(-l,-b,2*l,2*b)
  for(let i=0;i<16;i++){
    g.fillStyle=i%2?'#37762d':'#306a29'
    g.fillRect(-a+i*a/8,-b,a/8+.01,2*b)
  }
  g.fillStyle=g.strokeStyle='#c5d2b4';g.lineWidth=.14
  const circle=(x:number,z:number,r:number,start=0,end=Math.PI*2)=>{
    g.beginPath();g.arc(x,z,r,start,end);if(r<.3)g.fill();else g.stroke()
  }
  const k=small?.64:1
  g.strokeRect(-a,-d,2*a,2*d);g.fillRect(-.07,-d,.14,d*2)
  circle(0,0,9.15*k);circle(0,0,.23)
  for(let i=0;i<2;i++){
    g.strokeRect(a-16.5*k,-20.16*k,16.5*k,40.32*k)
    g.strokeRect(a-5.5*k,-9.16*k,5.5*k,18.32*k)
    circle(a-11*k,0,.19)
    const t=Math.acos(5.5/9.15)
    circle(a-11*k,0,9.15*k,Math.PI-t,Math.PI+t)
    circle(a,d,1,Math.PI,Math.PI*1.5);circle(a,-d,1,Math.PI*.5,Math.PI)
    g.rotate(Math.PI)
  }
  const map=uploadOnce(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  const mat=new T.MeshStandardMaterial({map,roughness:.93})
  mat.customProgramCacheKey=()=>'football-pitch'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.blades={value:turf}
    shader.fragmentShader='uniform sampler2D blades;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 groundUv = vMapUv*vec2(54.,29.);
      float grain = texture2D(blades,groundUv).g;
      float wear = texture2D(blades,groundUv*.176).g;
      float blade = texture2D(blades,groundUv*vec2(4.7,2.3)).r;
      float row = abs(fract(vMapUv.x*51.)-.5);
      float seam = 1.-smoothstep(.002,.014,row);
      float turfPatch = texture2D(blades,groundUv*.039).r;
      diffuseColor.rgb *= clamp(.26+2.9*grain+1.24*wear+1.7*blade+.68*turfPatch-.07*seam,.39,1.75);`)
  }
  return mat
}
// A cutout grid keeps the background visible through both nets. Mipmaps
// limit distant shimmer without thousands of individual wire meshes.
function grid(light:boolean){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const g=canvas.getContext('2d')!
  g.strokeStyle='white';g.lineWidth=light?1.75:1.26
  for(let j=-128;j<=256;j+=16){
    g.beginPath();g.moveTo(j,0);g.lineTo(light?j:j-128,128)
    if(light){g.moveTo(0,j);g.lineTo(128,j)}else{g.moveTo(j,0);g.lineTo(j+128,128)}
    g.stroke()
  }
  const t=uploadOnce(new T.CanvasTexture(canvas));t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(4,device.anisotropy)
  const mat=new T.MeshStandardMaterial({map:t,side:T.DoubleSide,roughness:.76,transparent:true,depthWrite:false})
  // Gates and goal nets share one unit plane. Instance scales keep the
  // physical mesh spacing constant across panels of different lengths.
  t.repeat.setScalar(1/(light?1.1:.94))
  mat.customProgramCacheKey=()=>'football-grid'
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vMapUv*=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));`)
  }
  mat.forceSinglePass=true
  return mat
}
const fence=grid(false),net=grid(true)
const meshPlane=new T.PlaneGeometry()
const lid=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
const goalWhite=0xe6e6d7
export function goal(s:Site,x:number,w:number,dir:number,small:boolean){
  const h=small?2:2.44
  for(const z of [-w,w]){
    s.bar(x,.02,z,x,h,z,.121,goalWhite)
    s.bar(x,h,z,x+dir*.82,h,z,.06,goalWhite)
    s.bar(x+dir*.82,h,z,x+dir*1.68,.06,z,.044,goalWhite)
    s.bar(x,.05,z,x+dir*1.68,.05,z,.07,goalWhite)
    s.put(x+dir*.815,h*.5,z,1.63,h,1,0xc3c9be,meshPlane,net)
  }
  s.bar(x,h,-w,x,h,w,.12,goalWhite)
  s.bar(x+dir*1.68,.05,-w,x+dir*1.68,.05,w,.06,goalWhite)
  const back=new T.Quaternion().setFromEuler(new T.Euler(0,Math.PI/2,0))
  back.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-dir*Math.atan(.86/h)))
  s.put(x+dir*1.25,h/2,0,w*2,Math.hypot(h,.86),1,0xf3f0d7,meshPlane,net,0,back)
  s.put(x+dir*.4,h,0,.82,2*w,1,0xffffff,meshPlane,net,0,lid)
}
function bleachers(s:Site){
  for(const cx of [-32,-10,31]){
    for(let row=0;row<5;row++){
      const y=.28+row*.36,z=-29.56-row*.81
      s.put(cx,y/2-.2,z,18,y+.4,.83,0xa19989)
      s.put(cx,y,z+.395,18,.06,.05,0xd5d0bd)
      for(let j=0;j<32;j++){
        const x=cx+(j-15.5)*.513,c=((Math.floor(j/4)+Math.floor(row/2))%2)?0x398bb4:0xd7d9d0
        s.put(x,y+.21,z,.289,.4,.19,0x515856,undefined,seatMat)
        s.put(x,y+.412,z,.472,.067,.432,c,undefined,seatMat)
        s.put(x,y+.605,z-.197,.458,.364,.067,c,undefined,seatMat)
      }
    }
    for(const sign of [-1,1]){
      const x=cx+sign*8.62
      for(let step=0;step<10;step++){
        const h=.14+step*.18
        s.put(x,h/2,-29.34-step*.405,.88,h,.402,0xbaae96)
      }
      for(const row of [0,2,4])s.bar(x,.22+row*.36,-29.56-row*.81,x,1.31+row*.36,-29.56-row*.81,.055,steel)
      s.bar(x,1.31,-29.56,x,2.75,-32.8,.06,steel)
    }
    for(let k=-9;k<=9;k+=2)s.bar(cx+k,1.55,-33.2,cx+k,2.93,-33.2,.055,steel)
    for(const y of [2.35,2.92])s.bar(cx-9,y,-33.2,cx+9,y,-33.2,.057,steel)
  }
}
export function football(s:Site){
  for(const f of fields){
    const {x,z,l,b,angle,alt,small}=f
    s.at(x,alt,z,-angle)
    s.put(0,.048,0,l*2,1,b*2,0xffffff,floor,pitchPaint(l,b,small))
    for(const side of [-1,1]){
      s.put(0,.036,side*(b+1.01),l*2+4,1,2.08,0xc6bca8,floor,path)
      s.put(side*(l+1.01),.036,0,b*2,1,2.08,0xc6bca8,floor,path,Math.PI/2)
      if(small){
        // The 2019 photos show spaced horizontal timber stops and green uprights.
        for(let j=0;j<15;j++)for(const d of [-1,1]){
          s.put(side*(l-.15),.44+j*.217,d*(b+1.72)/2,.081,.147,b-1.81,
            [0xba8e60,0xd3ab79,0xb08357,0xb89571][j%4])
        }
      }
    }
    // The gate leaves fold against the fence so the opening remains
    // the same width as the gap in footballPlan.
    if(!small)for(const sign of [-1,1]){
      const z=sign*(b+.12)
      for(const side of [-1,1]){
        const x=f.gate+side*2.92
        s.put(x,1.89,z,1.89,3.78,1,0x203c30,meshPlane,fence)
        s.put(x,.65,z,1.86,1.26,.064,0xbac2c4)
        for(const h of [.09,1.26,3.76])s.put(x,h,z,1.94,.067,.094,meshGreen)
        for(const end of [-1,1])s.put(x+end*.929,1.89,z,.067,3.79,.088,meshGreen)
        for(const h of [.24,1.52,3.45])s.put(f.gate+side*1.97,h,z,.112,.21,.148,steel)
        s.put(x+side*.79,1.42,z,.21,.15,.13,steel)
        s.put(x+side*.62,1.44,z+.086,.31,.037,.06,0x313335)
      }
      s.put(f.gate,3.82,z,4.08,.108,.12,meshGreen)
      s.put(f.gate,3.64,z,.69,.23,.14,0x414543)
      s.put(f.gate,3.64,z+sign*.079,.58,.17,.03,0xe9ebdc)
    }
    for(const [[u,v],[a,d]] of fences(f)){
      const len=Math.hypot(a-u,d-v),n=Math.ceil(len/3.45),step=len/n,rot=a===u?Math.PI/2:0
      const end=a===u, h=end?5.45:3.82
      for(let i=0;i<=n;i++){
        const p=u+(a-u)*i/n,q=v+(d-v)*i/n
        s.put(p,h*.5-.08,q,.095,h+.28,.095,meshGreen,pipe)
        if(i===n)continue
        const px=p+(a-u)/n*.5,pz=q+(d-v)/n*.5
        s.put(px,h/2,pz,step,h,1,0x1f3627,meshPlane,fence,rot)
        s.put(px,h,pz,step,.065,.057,meshGreen,undefined,undefined,rot)
        s.put(px,.16,pz,step,.32,.12,0x8e8e82,undefined,undefined,rot)
        if(end||small){
          s.put(px,.645,pz,step-.08,.98,.056,small?0xb6beba:0x24553e,undefined,undefined,rot)
          s.put(px,1.142,pz,step,.053,.074,steel,undefined,undefined,rot)
        }
      }
    }
    for(const side of [-1,1]){
      goal(s,side*(l-3),small?2.5:3.66,side,small)
      for(const k of [-1,1]){
        const u=side*(l-3),v=k*(b-2)
        s.bar(u,.04,v,u,1.61,v,.041,0xe7ded1)
        s.put(u+.157,1.46,v,.32,.26,.027,0xed9032)
      }
      for(const k of [-1,0,1]){
        const u=k*l*.74+(k===0?5:0),v=side*(b+.24),h=small?8.8:14.5
        s.put(u,h*.5-.25,v,.22,h+.56,.22,steel,pipe)
        s.put(u,.36,v,.43,1.43,.43,0x989380,pipe)
        s.put(u,h,v,2.76,.09,.093,steel)
        for(let j=-2;j<=2;j++){
          s.put(u+j*.545,h+.26,v,.489,.54,.23,0x4d5354)
          s.put(u+j*.545,h+.26,v-side*.124,.429,.46,.035,0xd4d0bc)
        }
      }
    }
    if(f===fields[0]){
      bleachers(s)
      // Two low team shelters along the opposite touchline.
      for(const cx of [3,21]){
        for(let j=0;j<8;j++){
          s.put(cx-2.1+j*.6,.47,29,.54,.11,.48,0x275171)
          s.put(cx-2.1+j*.6,.73,29.2,.54,.5,.09,0x416f90)
        }
        for(let j=-3;j<=3;j++){
          s.bar(cx+j,.03,29.5,cx+j,1.84,29.5,.057,steel)
          s.bar(cx+j,1.84,29.5,cx+j,2.04,28.18,.065,steel)
        }
        s.put(cx,1.88,28.81,6.17,.083,1.53,0x5a7878)
        s.put(cx,1.01,29.54,6,1.66,.033,0x78989b)
      }
    }
  }
}
