import {paint} from './startupPaint.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {random,type World} from './geography.ts'
import {slope} from './groundShade.ts'
import type {Batch} from './street.ts'
import type {Fitting} from './streetFittings.ts'
import {uploadOnce} from './uploadOnce.ts'

const plane=new T.PlaneGeometry()


// Four shared prints keep even a double inlet in one instance. All wear
// lives in local coordinates so a page reload cannot move rust or fasteners.
function casting(lid:boolean,pair:boolean,slant:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=pair?512:320
  canvas.height=320
  const g=canvas.getContext('2d')!,rng=random(853+Number(slant)+2*Number(pair))
  g.translate(canvas.width/2,160)
  const circle=(x:number,y:number,r:number,color:string)=>{
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()
  }
  const line=(x:number,y:number,u:number,v:number,d:number,color:string)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=d;g.strokeStyle=color;g.stroke()
  }
  // Rough saw-cut and bitumen collar, with a smaller clean metal lip.
  g.beginPath()
  for(let i=0;i<128;i++){
    const a=i*Math.PI/64,c=Math.cos(a),s=Math.sin(a)
    const w=pair?243:147,h=lid?146:129
    const scale=(.96+.04*rng())/(lid?1:Math.pow(c**8+s**8,.125))
    g.lineTo(c*w*scale,s*h*scale)
  }
  g.closePath();g.fillStyle='#393736';g.fill()
  // Fine crushed stone around the casting, kept outside the metal face.
  g.save();g.clip()
  const chips=random(301+Number(pair))
  for(let i=0;i<canvas.width*9;i++){
    g.fillStyle=i%2?'#16181a7c':'#8a847955'
    g.fillRect((chips()-.5)*canvas.width,chips()*320-160,1+chips()*5,1+chips()*4)
  }
  g.restore()
  if(lid){
    for(const [r,ink] of [[124,'#292523'],[118,'#8a7965'],[114,'#514942'],[103,'#171717'],[98,'#9a8772'],[94,'#504d48']] as const)circle(0,0,r,ink)
    g.save();g.beginPath();g.arc(0,0,90,0,Math.PI*2);g.clip()
    for(const side of [-1,1])for(let i=-180;i<=180;i+=17){
      line(-90,i-90*side,90,i+90*side,4,'#312e2b')
      line(-90,i-90*side-2,90,i+90*side-2,2,'#968773')
    }
    g.restore()
    for(const r of [40,34,25,19])circle(0,0,r,r===40||r===25?'#998a7b':'#423f39')
    for(const s of [-1,1])circle(s*78,0,6,'#191816')
  }else for(const x of pair?[-112,112]:[0]){
    g.save();g.translate(x,0)
    for(const [r,ink] of [[111,'#221f1b'],[107,'#947963'],[103,'#443a30'],[97,'#191919'],[92,'#69635a']] as const){
      g.fillStyle=ink;g.fillRect(-r,-r,r*2,r*2)
    }
    for(const s of [-1,1])for(const t of [-1,1]){
      circle(s*98,t*78,4,'#211e19');circle(s*98,t*78-1,2,'#b19b80')
    }
    g.lineCap='round'
    for(let i=-3;i<=3;i++){
      const u=i*(slant?22:26),v=slant?18:0
      for(const s of [-1,1]){
        line(u+v,s*83+2,u-v,s*7+2,13,'#ab9178')
        line(u+v,s*83,u-v,s*7,12,'#1b1916')
        line(u+v,s*81,u-v,s*9,7,'#0c0d0d')
      }
    }
    g.restore()
  }
  g.globalCompositeOperation='source-atop'
  for(let i=0;i<canvas.width*31;i++){
    g.fillStyle=['#b680503c','#0f101153','#c1bcaf35','#85452246'][i%4]
    g.fillRect((rng()-.5)*canvas.width,rng()*320-160,1+rng()*3,1+rng()*3)
  }
  return canvas
}

// Put all five variants in one batch per cell. Instance colour carries
// the tile origin only, so clear the tint after selecting its UV rectangle.
function ironAtlas(){
  const sheet=document.createElement('canvas')
  sheet.width=device.mobile?512:1536;sheet.height=device.mobile?213:640
  paint(draw(sheet))
  const map=uploadOnce(new T.CanvasTexture(sheet))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  const material=new T.MeshStandardMaterial({map,alphaTest:.48,roughness:.79,metalness:.23,polygonOffset:true,polygonOffsetFactor:-1})
  material.customProgramCacheKey=()=>'street-iron-relief'
  material.onBeforeCompile=shader=>{
    // Bright ridges are polished by wheels. Use the existing print as a
    // shallow height field and let the slots remain dark at grazing angles.
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float ridge=smoothstep(.035,.24,diffuseColor.g);
        roughnessFactor=mix(.91,.45,ridge);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
        vec3 axisX=cross(sy,normal),axisY=cross(normal,sx);
        float detIron=dot(sx,axisX);
        vec3 tiltIron=dFdx(ridge)*axisX+dFdy(ridge)*axisY;
        normal=normalize(normal-.0025*sign(detIron)*tiltIron/max(abs(detIron),1.e-6));
      `)
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        vMapUv=(vMapUv+instanceColor.rg)/vec2(3.,2.);
        vColor.rgb=vec3(1.);
      #endif
    `)
  }
  return material
}
const iron=ironAtlas()

export function ironwork(batch:Batch,w:World,{x,z,angle,kind,seed}:Fitting){
  const lid=kind==='lid',pair=!lid&&seed%4===0
  const width=lid?1.03:pair?1.32:.83,depth=lid?1.03:.83
  const q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-angle,0,'YXZ'))
  const tile=lid?4:Number(pair)*2+Number(seed%3===0)
  const matrix=batch.stamp(plane,iron,x,w.height(x,z)+.016,z,width,depth,1,q,new T.Color(tile%3,Math.floor(tile/3),0))
  // Match both axes to the terrain instead of hiding a flat lid on hills.
  const [u,v]=slope(w.height,x,z,-angle,width,depth)
  matrix.elements[1]=u;matrix.elements[5]=v
}

function* draw(sheet:HTMLCanvasElement){
  const ctx=sheet.getContext('2d')!
  if(sheet.width!==1536||sheet.height!==640)ctx.scale(sheet.width/1536,sheet.height/640)
  for(let i=0;i<5;i++){
    const tile=casting(i===4,i===2||i===3,i%2===1)
    // Canvas rows start at the top. UV row zero samples the bottom row.
    ctx.drawImage(tile,(i%3)*512,(1-Math.floor(i/3))*320,512,320)
    yield
  }
}
