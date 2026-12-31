import * as T from 'three'
import {lightBody} from './bounceLight.ts'
import {ownSnow} from './snowCover.ts'
import {cabinSun,sunThroughGlass,type Openings} from './cabinLight.ts'

// One material draws every solid part of a cabin. A vertex carries its colour
// and [roughness, metal, grain, dust], and [first shade, traced shade, cloth].
export type Finish=readonly [hex:number,rough:number,metal:number,grain:number,cloth?:number]

const size=256
// Leather grain that repeats: rounded cells with creases between them. Red and
// green hold the slope, blue the height, alpha a broad stain for wear and dust.
let grain:T.DataTexture|undefined
function grainMap(){
  if(grain)return grain
  const cells=22,random=(i:number,j:number,k:number)=>{
    const s=Math.sin((i+cells)%cells*127.1+(j+cells)%cells*311.7+k*74.7)*43758.5453
    return s-Math.floor(s)
  }
  const height=new Float32Array(size*size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size*cells,v=y/size*cells,i=Math.floor(u),j=Math.floor(v)
    let first=9,second=9
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const d=Math.hypot(i+a+random(i+a,j+b,0)-u,j+b+random(i+a,j+b,1)-v)
      if(d<first){second=first;first=d}else if(d<second)second=d
    }
    height[y*size+x]=Math.min(1,(second-first)*2.6)
  }
  const at=(x:number,y:number)=>height[(y+size)%size*size+(x+size)%size]
  // Soft blots in four sizes, smooth between the knots of a wrapped lattice.
  const blots=(x:number,y:number)=>{
    let sum=0
    for(const [n,weight] of [[4,.4],[9,.3],[19,.18],[41,.12]]){
      const u=x/size*n,v=y/size*n,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b)
      const knot=(p:number,q:number)=>{const h=Math.sin((p%n)*127.1+(q%n)*311.7+n*74.7)*43758.5453;return h-Math.floor(h)}
      sum+=weight*T.MathUtils.lerp(T.MathUtils.lerp(knot(i,j),knot(i+1,j),s),T.MathUtils.lerp(knot(i,j+1),knot(i+1,j+1),s),t)
    }
    return sum
  }
  const data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)data.set([128+127*(at(x-1,y)-at(x+1,y)),128+127*(at(x,y-1)-at(x,y+1)),255*at(x,y),255*blots(x,y)],(y*size+x)*4)
  grain=new T.DataTexture(data,size,size)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.needsUpdate=true
  return grain
}

export type ClothStyle='check'|'flame'|'weave'|'pleat'|'scale'|'thread'|'mosaic'
// A repeat of seat fabric 9 cm wide. Colours were picked by eye from photos.
function clothMap(style:ClothStyle){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d')!
  let seed=7
  const random=()=>(seed=Math.imul(seed^seed>>>15,2246822519)+1>>>0)/4294967296
  const fill=(c:string)=>{g.fillStyle=c;g.fillRect(0,0,size,size)}
  const threads=(light:number,dark:number)=>{
    for(let i=0;i<size;i+=2)for(let j=0;j<size;j+=2){
      g.fillStyle=random()<.5?`rgba(255,250,240,${light*random()})`:`rgba(0,0,0,${dark*random()})`
      g.fillRect(i,j,2,2)
    }
  }
  if(style==='check'){
    fill('#8d8478')
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      g.fillStyle=(x+y)%2?'#4b443e':(y%4<2?'#b0a594':'#756b60')
      g.fillRect(x*16+(y%2)*4,y*16+3,(x+y)%2?7:11,10)
    }
    threads(.14,.2)
  }else if(style==='flame'){
    fill('#36373b')
    for(let k=0;k<44;k++){
      const x=random()*size,y=random()*size,w=18+random()*26,h=5+random()*7
      g.fillStyle=k%3?'#58595e':'#202125'
      for(const dx of [0,-size])for(const dy of [0,-size]){
        g.beginPath();g.moveTo(x+dx,y+dy)
        g.lineTo(x+dx+w*.4,y+dy-h);g.lineTo(x+dx+w*.5,y+dy-h*.3);g.lineTo(x+dx+w,y+dy-h*.8)
        g.lineTo(x+dx+w*.7,y+dy+h);g.lineTo(x+dx+w*.4,y+dy+h*.4);g.fill()
      }
    }
    threads(.09,.2)
  }else if(style==='weave'){
    fill('#4b4a49')
    for(let y=0;y<size;y+=4)for(let x=0;x<size;x+=4){
      const v=(x+y)%8?44:88;g.fillStyle=`rgb(${v+random()*26|0},${v+random()*24|0},${v-3+random()*22|0})`
      g.fillRect(x,y,4,3)
    }
  }else if(style==='pleat'){
    // Vinyl with welded seams, 45 mm apart.
    fill('#a98259')
    for(const x of [0,size/2]){
      const shade=g.createLinearGradient(x,0,x+size/2,0)
      shade.addColorStop(0,'rgba(40,22,8,.62)');shade.addColorStop(.05,'rgba(60,34,12,.3)');shade.addColorStop(.2,'rgba(255,240,215,.05)')
      shade.addColorStop(.5,'rgba(255,240,215,.13)');shade.addColorStop(.85,'rgba(255,240,215,.02)');shade.addColorStop(1,'rgba(40,22,8,.45)')
      g.fillStyle=shade;g.fillRect(x,0,size/2,size)
    }
    threads(.03,.05)
  }else if(style==='scale'){
    fill('#8c9a7c')
    g.lineWidth=3;g.strokeStyle='#4c6350'
    for(let y=0;y<17;y++)for(let x=-1;x<17;x++){
      g.beginPath();g.arc(x*16+(y%2)*8+8,y*16-4,9,.15*Math.PI,.85*Math.PI);g.stroke()
    }
    threads(.12,.12)
  }else if(style==='mosaic'){
    // Grey knit with loose rows of faded orange and blue squares.
    fill('#8a8783')
    for(let y=0;y<6;y++)for(let x=0;x<6;x++){
      const c=['#a98072','#6f8c95','#9b9894','#7f7c7c','#a8a5a2','#7c96a0','#b08a79'][random()*7|0]
      g.fillStyle=c;g.globalAlpha=.75
      const w=22+random()*16,h=15+random()*12,px=x*42.7+random()*9,py=y*42.7+(x%2)*14
      for(const dx of [0,-size])for(const dy of [0,-size])g.fillRect(px+dx,py+dy,w,h)
      g.globalAlpha=1
    }
    threads(.13,.16)
  }else{
    fill('#4d484c')
    for(let k=0;k<420;k++){
      const x=random()*size,y=random()*size,l=6+random()*16
      g.fillStyle=['#7d747a','#332f34','#655c66','#8a8078'][k%4]
      if(k%2)g.fillRect(x,y,l,2);else g.fillRect(x,y,2,l)
    }
    threads(.08,.16)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

export function cabinFinish(openings:Openings,style:ClothStyle){
  const sun=cabinSun(openings),cloth=clothMap(style),made:T.Material[]=[]
  // The trace takes a few dozen frames. Until then a plain guess stands in.
  const traced={value:0}
  // `part` moves a turning piece, the steering wheel, into the cabin's frame.
  function patch(m:T.MeshStandardMaterial,solid:boolean,part=new T.Matrix4()){
    m.customProgramCacheKey=()=>'cabin-finish-'+solid
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,sun,{cabinGrain:{value:grainMap()},cabinCloth:{value:cloth},cabinPart:{value:part},cabinTraced:traced})
      s.vertexShader=`attribute vec4 finish;attribute vec4 shade;uniform mat4 cabinPart;uniform float cabinTraced;uniform vec3 cabinReach;
        varying vec4 vFinish;varying vec2 vShade,vMetre;varying vec3 vCabin;\n`+s.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vFinish=finish;vShade=vec2(mix(shade.x,shade.y,cabinTraced),shade.z);vMetre=uv;
          vCabin=(cabinPart*vec4(position,1.)).xyz;`)
        // Ask the shadow map about a point outside the car, a few metres towards
        // the sun: houses and trees still shade the cabin, its own roof does not.
        .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
          #if defined(USE_SHADOWMAP)
            worldPosition.xyz+=cabinReach;
          #endif`)
      s.fragmentShader=`uniform sampler2D cabinGrain,cabinCloth;
        varying vec4 vFinish;varying vec2 vShade,vMetre;varying vec3 vCabin;
        ${sunThroughGlass}\n`+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec4 cabinSkin=texture2D(cabinGrain,vMetre*17.);
          float cabinStain=texture2D(cabinGrain,vMetre*1.9+.37).a;
          ${solid?`diffuseColor.rgb*=mix(1.,.62+.42*cabinSkin.b,vFinish.z);
          if(vShade.y>.5)diffuseColor.rgb*=texture2D(cabinCloth,vMetre*11.1).rgb*1.25;
          diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.2*cabinStain),vec3(.23,.225,.22),vFinish.w*cabinStain*.2);`:''}`)
        .replace('#include <roughnessmap_fragment>',solid?'float roughnessFactor=clamp(vFinish.x+(cabinStain-.5)*.14*vFinish.z+vFinish.w*.1,.05,1.);':'#include <roughnessmap_fragment>')
        .replace('#include <metalnessmap_fragment>',solid?'float metalnessFactor=vFinish.y;':'#include <metalnessmap_fragment>')
        // Only the ink glows at night, not the paint behind it.
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          ${solid?'':'totalEmissiveRadiance*=smoothstep(.12,.55,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));'}`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          ${solid?`{
            vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
            vec2 ux=dFdx(vMetre),uy=dFdy(vMetre);
            vec3 a=cross(py,normal),b=cross(normal,px);
            vec3 t=a*ux.x+b*uy.x,q=a*ux.y+b*uy.y;
            float unit=inversesqrt(max(1e-20,max(dot(t,t),dot(q,q))));
            vec2 slope=(cabinSkin.rg*2.-1.)*vFinish.z*.55;
            normal=normalize(normal+(t*slope.x+q*slope.y)*unit*faceDirection);
          }`:''}`)
        .replace('#include <lights_fragment_begin>',`float cabinSunny=cabinSunlight(vCabin)*smoothstep(.02,.16,vShade.x);
          ${T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=cabinSunny*.86;')
            // Street lamps come through the same glass.
            .replace('getPointLightInfo( pointLight, geometryPosition, directLight );','getPointLightInfo( pointLight, geometryPosition, directLight );directLight.color*=vShade.x;')}`)
        .replace('#include <aomap_fragment>',`#include <aomap_fragment>
          // Eyes inside get used to the shade: a cabin looks brighter than it is.
          reflectedLight.indirectDiffuse*=.16+3.2*vShade.x;
          reflectedLight.indirectSpecular*=vShade.x*(1.5-.5*vShade.x);`)
    }
    // Glass lets half of the street's bounce in. It is shaded like the sky.
    lightBody(ownSnow(m),'cabin')
    made.push(m)
    return m
  }
  const solid=(part?:T.Matrix4)=>patch(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),true,part)
  return {sun,traced,solid,
    printed:(m:T.MeshStandardMaterial)=>patch(m,false),
    dispose(){cloth.dispose();for(const m of made)m.dispose()}}
}
