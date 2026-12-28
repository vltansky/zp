import * as T from 'three'
import {device} from './deviceProfile.ts'
import aged from '../assets/red_plaster_weathered.webp'
import textureNormal from '../assets/red_plaster_weathered_n.webp'
import textureRoughness from '../assets/masonry_plaster_r.webp'
import aggregate from '../assets/grey_plaster_02.webp'
import {hash} from './masonry.ts'
import {sharedTexture} from './textureCache.ts'
import {uploadOnce} from './uploadOnce.ts'
import {damp} from './wetness.ts'

// Coarse flecks, old lime render and rain marks use independent scales. Their
// coordinates run along the measured wall, continuous behind the window trim.
export function finish(map:T.Texture){
  const material=new T.MeshStandardMaterial({map,normalMap:sharedTexture(textureNormal,false),
    roughnessMap:sharedTexture(textureRoughness,false),normalScale:new T.Vector2(1.73,1.73),vertexColors:true,roughness:.95})
  const paint=sharedTexture(aged),lime=sharedTexture(aggregate)
  material.customProgramCacheKey=()=>'weathered-limewash'
  material.onBeforeCompile=s=>{
    s.uniforms.paintDamp=damp
    s.uniforms.pigment={value:paint}
    s.uniforms.lime={value:lime}
    s.vertexShader='varying float vPaintNear;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vPaintNear=1.-smoothstep(140.,190.,length(mvPosition.xyz));`)
    s.fragmentShader='uniform sampler2D pigment;\nuniform sampler2D lime;\nuniform float paintDamp;\nvarying float vPaintNear;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=vMapUv;
      vec3 grain=texture2D(map,uv*.71).rgb;
      vec3 farColor=mix(diffuseColor.rgb*vec3(.93,.97,1.03),vec3(.52,.54,.54),.34)*(.92+.18*grain);
      float worn=0.,wash=0.,exposed=0.;
      if(vPaintNear>.001){
        vec3 coat=texture2D(pigment,uv).rgb;
        vec3 stone=texture2D(lime,uv*1.37).rgb;
        float splash=texture2D(lime,uv*vec2(1.03,.74)).b;
        worn=clamp((coat.g-.42*coat.r)*9.2+(stone.g-.2)*1.8+(grain.b-grain.r)*1.68+smoothstep(.14,.26,splash)*.26,0.,.93);
        float drip=texture2D(lime,uv*vec2(4.8,.37)).r;
        vec3 fresh=diffuseColor.rgb*mix(vec3(.78),coat*vec3(2.6,5.8,9.72),.71);
        vec3 limewash=mix(vec3(.422,.426,.414),stone*vec3(1.66,1.72,1.83),.45);
        vec3 faded=mix(diffuseColor.rgb*vec3(.84,.94,1.07),fresh,.47);
        // Break the repeated six metre swatch with a larger, cooler layer of exposed lime.
        vec3 mottling=texture2D(lime,uv*.29+grain.gb*.062).rgb;
        float fadedArea=smoothstep(.08,.27,mottling.r*.7+stone.r*.3);
        vec3 base=mix(faded*vec3(1.,1.094,1.27),limewash,worn*.56+.198*fadedArea);
        float erosion=smoothstep(.635,.81,grain.b+.15*stone.b-.076*grain.r);
        // Worn-through pigment exposes cool grey backing on the lime render.
        // Rain follows a separate vertical scale from the underlying plaster.
        wash=smoothstep(.48,.83,.37*grain.b+.27*drip+.39*fadedArea+.24*erosion);
        exposed=smoothstep(.43,.78,worn*.68+wash*.38+erosion*.28);
        base=mix(base,limewash*vec3(.91,.99,1.07),.21*erosion+.47*wash);
        vec3 nearColor=base*vec3(1.034,1.075,1.118)*(.923+.37*drip)*(.85+.218*grain);
        // Porous lime shows through the paint and retains water after rain.
        nearColor=mix(nearColor,limewash,.21*exposed);
        diffuseColor.rgb=mix(farColor,nearColor*(1.-paintDamp*(.14+.21*exposed)),vPaintNear);
      }else{
        diffuseColor.rgb=farColor;
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(vPaintNear>.001){
        float finish=mix(roughnessFactor*.91,.97,exposed)-wash*.06;
        roughnessFactor=clamp(mix(roughnessFactor,finish-paintDamp*(.25-.12*exposed),vPaintNear),.38,1.);
      }
    `).replace('#include <normal_fragment_maps>',`
      #ifdef USE_NORMALMAP_TANGENTSPACE
        if(vPaintNear>.001){
          vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
          #if defined( USE_PACKED_NORMALMAP )
            mapN=vec3(mapN.xy,sqrt(saturate(1.-dot(mapN.xy,mapN.xy))));
          #endif
          mapN.xy*=normalScale*vPaintNear*(.88+.46*exposed);
          normal=normalize(tbn*mapN);
        }
        #undef USE_NORMALMAP_TANGENTSPACE
      #endif
      #include <normal_fragment_maps>
    `)
  }
  return material
}

// Original non-lettering paint marks reproduce the colours and extent of the
// street art without importing a photograph or repeating the same tag across walls.
export function marks(){
  const scale=device.mobile?.5:1
  const canvas=document.createElement('canvas')
  canvas.width=1024*scale;canvas.height=768*scale
  const c=canvas.getContext('2d')!
  if(scale!==1)c.scale(scale,scale)
  c.lineCap=c.lineJoin='round'
  for(let k=0;k<3;k++){
    c.save();c.translate(0,k*256)
    const paint=[['#adb440','#242f48','#9eba4e'],['#b3c347','#202f4b','#4464a0'],['#7a922e','#223549','#668350']][k]
    const path=new Path2D()
    for(let i=0;i<7;i++){
      const x=92+i*133,y=49+hash(i+33*k)*59
      const depth=171+hash(i*6+k)*37
      path.moveTo(x+(k===0?14:-15),depth)
      if(k===1){
        path.lineTo(x+61,y)
        path.lineTo(x+21,y-9)
        path.lineTo(x-37,depth-4)
        path.lineTo(x+57,depth-33)
        continue
      }
      path.quadraticCurveTo(x-45,y-23,x+27,y)
      path.bezierCurveTo(x+111,y-41,x+91,112,x+10,135)
      path.lineTo(x+65,175+hash(i)*33)
    }
    for(const [j,w] of [93,72,42].entries()){
      c.strokeStyle=paint[j];c.lineWidth=w;c.stroke(path)
    }
    c.lineWidth=6
    c.strokeStyle='#e6e5ce'
    for(let i=0;i<5;i++){
      const x=138+i*181,y=48+hash(i*93+k)*44
      c.beginPath();c.moveTo(x,y+30);c.quadraticCurveTo(x+7,y-8,x+43,y-3);c.stroke()
    }
    for(let i=0;i<63;i++){
      const x=hash(i+402)*890+68,y=hash(i+306)*164+49
      c.fillStyle=i%3===0?'#e4dec0':paint[1]
      c.fillRect(x,y,hash(i+1)*5+1,hash(i+33)*40+3)
    }
    c.restore()
  }
  const pix=c.getImageData(0,0,canvas.width,canvas.height)
  for(let i=3;i<pix.data.length;i+=4)pix.data[i]*=.46+hash(i)*.56
  c.putImageData(pix,0,0)
  const map=uploadOnce(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.93,transparent:true,depthWrite:false,opacity:.72,alphaTest:.13})
}

// Broken edges on exposed base coat. Independent bands of noise produce
// fine chips inside a wider, softer area of discoloured limewash.
function limeDeposit(x:number,y:number,grit:number){
  const field=(width:number,height:number)=>{
    const u=x/width,v=y/height,a=Math.floor(u),b=Math.floor(v)
    const sample=(j:number)=>hash(a+j*1049)*(1-u+a)+hash(a+1+j*1049)*(u-a)
    return sample(b)*(1-v+b)+sample(b+1)*(v-b)
  }
  const width=.84+field(138,66)*.52
  const edge=Math.hypot((x-512)/465/width,(y-128)/126)
  const rough=.36*field(64,51)+.24*field(173,73)+.24*field(17,13)+.16*grit
  const deposit=Math.max(0,Math.min(1,(1-edge)*1.5+rough*2.26-1.04))
  return deposit*(.16+.52*rough)*Math.min(1,x/70,(1024-x)/70,y/20,(256-y)/20)
}

export function* weathering(){
  const c=document.createElement('canvas')
  const size=Math.min(1024,device.textureSize)
  c.width=size;c.height=size
  const g=c.getContext('2d')!
  const pix=g.createImageData(c.width,c.height)
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
    // Each row is independent. Yield without changing texel order.
    if(px===0&&py%16===0)yield
    const x=Math.floor(px*1024/size),y=Math.floor(py*1024/size)
    const i=(y*1024+x)*4,t=(y%256)/256,row=y>>8
    const grit=hash(i),rain=hash((x>>3)+1947),zone=hash((x>>6)+52)
    let alpha=0,r=32,b=21,green=24
    if(row===0)alpha=(.25+rain*.24+zone*.46)*(1-t)**3
    if(row===1){
      const flake=hash((x>>3)+934*(y>>3))
      const bleach=Math.min(1,Math.max(0,t*1.7-.62+flake*.36-.22))
      r=159;green=161;b=164;alpha=(zone*.58+rain*.59)*bleach*grit
    }
    if(row===2){
      const dx=Math.abs(x-512)/512,core=Math.max(0,1-Math.abs(dx-.711)*7)
      if(dx<.84)alpha=(.39+rain*.11)*(1-t)**8
      if(core>.03&&rain>.34){r=101;green=65;b=43;alpha+=core*(1-t)*(.32+rain*.52)*zone}
    }
    if(row===3){
      r=157+grit*54;green=r+6;b=r+16
      alpha=limeDeposit(x,y%256,grit)
    }
    // Feather the atlas inside each mark. Opaque edge texels would stamp
    // a rectangular seam above every entrance and bleed across mip levels.
    if(row<3){
      const v=y%256
      const edge=Math.min(1,Math.min(x,1023-x)/(70+zone*42),Math.min(v,255-v)/(21+rain*13))
      alpha*=edge*edge*(3-2*edge)
    }
    pix.data.set([r,green,b,255*alpha*(.65+.4*grit)],(py*size+px)*4)
  }
  g.putImageData(pix,0,0)
  const map=uploadOnce(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.97})
}
