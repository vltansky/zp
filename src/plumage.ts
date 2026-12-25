import * as T from 'three'
import {device} from './deviceProfile.ts'

// The skin of a bird: feathers, down, horn and scales, all drawn by one
// material from one small picture that is computed here, not photographed.
// Red holds light and dark, green and blue the slope of the surface, alpha
// the outline with its loose barbs. Colours come from the vertices.
export type Cell=readonly [x:number,y:number,w:number,h:number]
export const cells={
  flight:[0,0,1,.25],contour:[0,.25,.5,.25],plume:[.5,.25,.5,.25],
  down:[0,.5,.5,.25],scales:[.5,.5,.5,.25],horn:[0,.75,.5,.25]
} as const satisfies Record<string,Cell>

const dice=Float32Array.from({length:4096},(_,i)=>{const s=Math.sin(i*127.1+3.7)*43758.5453;return s-Math.floor(s)})
const grit=(x:number,y:number)=>dice[x*57+y*131&4095]
// Smooth noise along one line, `seed` picks the line.
const wave=(x:number,seed:number)=>{const i=Math.floor(x),f=x-i,k=f*f*(3-2*f);return grit(i,seed)*(1-k)+grit(i+1,seed)*k}
const blot=(x:number,y:number)=>{
  const i=Math.floor(y),f=y-i,k=f*f*(3-2*f)
  return wave(x,i)*(1-k)+wave(x,i+1)*k
}
const step=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

// One texel: t runs from the root to the tip, u across from -1 to 1. Writes
// height, shade and coverage.
type Texel=[height:number,shade:number,cover:number]
const paint:Record<keyof typeof cells,(t:number,u:number,out:Texel)=>void>={
  // A stiff vane: barbs leave the shaft at a slant and part in a few places.
  flight(t,u,out){
    const side=Math.abs(u),half=u<0?0:50,barb=t*6-side*1.1
    const shaft=Math.max(0,1-(side/(.055-.035*t))**2),tuft=wave(barb*9,3+half)
    let split=0
    for(let k=0;k<4;k++){
      const d=barb-(1.1+k*1.25+grit(k,9+half)*.8),reach=.6+.3*grit(k,5+half)
      split=Math.max(split,(1-step(.0,.05*Math.max(0,side-reach)/(1-reach)+.0001,Math.abs(d)))*step(reach,reach+.1,side))
    }
    out[0]=shaft*1.5+.16*Math.sin(barb*95)*(1-shaft)+.5*tuft*side
    out[1]=.5+.2*shaft+.1*(tuft-.5)+.05*Math.sin(barb*95)-.12*step(.75,1,side)
    out[2]=Math.min(1-split,1-step(.94+.06*wave(barb*22,7+half),1.01,side))
  },
  // A soft body feather: round, with loose barbs that fray at the rim.
  contour(t,u,out){
    const side=Math.abs(u),half=u<0?0:50,barb=t*5-side*1.6,strand=wave(barb*17,11+half),tuft=wave(barb*4,13+half)
    const rim=Math.hypot(Math.max(0,t-.42)/.56,u*.98)
    out[0]=.5*Math.max(0,1-(side/.05)**2)+.3*Math.sin(barb*50)+.55*tuft
    out[1]=.47+.11*(tuft-.5)+.07*(strand-.5)+.05*step(.6,1,rim)
    out[2]=1-step(.8+.2*strand-.1*tuft,.9+.2*strand-.1*tuft,rim)
  },
  // A long pointed plume of the lower neck, split into strands.
  plume(t,u,out){
    const side=Math.abs(u),lock=wave(u*4+20+t*.6,21),hair=wave(u*15+40+t*1.6,23)
    const wide=(1-step(.35,1.05,t))*.9+.1,end=.74+.26*lock-.25*side
    out[0]=.9*lock+.4*hair
    out[1]=.46+.14*(lock-.5)+.1*(hair-.5)
    out[2]=(1-step(wide*.85,wide,side))*(1-step(end-.05,end,t))*(1-step(.35,1,t)*step(.55,.8,hair))
  },
  // Short hair-like feathers of the head, all combed one way.
  down(t,u,out){
    const lock=blot(t*9+3,u*13+40),hair=blot(t*15+7,u*46+90)
    out[0]=.9*lock+.7*hair;out[1]=.5+.1*(lock-.5)+.1*(hair-.5);out[2]=1
  },
  // Horny plates of the shin: wide ones in front, small ones behind.
  scales(t,u,out){
    const front=Math.abs(u)<.45,rows=front?26:44,shift=front?0:Math.floor((u+1)*7)%2*.5
    const a=t*rows+shift,edge=Math.abs(a-Math.floor(a)-.5)*2,cross=front?0:Math.abs((u+1)*7%1-.5)*2
    const groove=Math.max(step(.72,1,edge),step(.75,1,cross)*.8)
    out[0]=1.2*(1-groove);out[1]=.52-.16*groove+.08*(blot(t*30,u*6+9)-.5);out[2]=1
  },
  // Bill: long faint streaks, a chalky bloom and a few scratches.
  horn(t,u,out){
    const streak=blot(t*3+5,u*22+30),bloom=blot(t*11,u*5+60)
    out[0]=.5*streak+.2*bloom;out[1]=.48+.12*(streak-.5)+.12*(bloom-.5);out[2]=1
  }
}

export function plumageTexels(size:number){
  const data=new Uint8Array(size*size*4),texel:Texel=[0,0,0]
  data.fill(128)
  for(const name of Object.keys(cells) as (keyof typeof cells)[]){
    const [x0,y0,w0,h0]=cells[name].map(n=>n*size),height=new Float32Array(w0*h0)
    for(let y=0;y<h0;y++)for(let x=0;x<w0;x++){
      paint[name]((x+.5)/w0,(y+.5)/h0*2-1,texel)
      const at=((y0+y)*size+x0+x)*4
      height[y*w0+x]=texel[0];data[at]=texel[1]*255;data[at+3]=texel[2]*255
    }
    // Slope from the height of the neighbours, the same at every size.
    const steep=size/512*70
    for(let y=0;y<h0;y++)for(let x=0;x<w0;x++){
      const at=((y0+y)*size+x0+x)*4,i=y*w0+x
      const dx=height[x<w0-1?i+1:i]-height[x?i-1:i],dy=height[y<h0-1?i+w0:i]-height[y?i-w0:i]
      data[at+1]=Math.max(0,Math.min(255,128-dx*steep));data[at+2]=Math.max(0,Math.min(255,128-dy*steep))
    }
  }
  return data
}

let picture:T.DataTexture|undefined
function plumagePicture(){
  if(picture)return picture
  const size=device.mobile?256:512
  picture=new T.DataTexture(plumageTexels(size),size,size)
  picture.generateMipmaps=true
  picture.minFilter=T.LinearMipmapLinearFilter;picture.magFilter=T.LinearFilter
  picture.anisotropy=Math.min(8,device.anisotropy)
  picture.needsUpdate=true
  return picture
}

// Vertex attribute `plume`: roughness, depth of relief, how much light comes
// through, and the silver bloom on the upper side of the flight feathers.
export function plumageFinish(){
  const m=new T.MeshStandardMaterial({map:plumagePicture(),vertexColors:true,roughness:.8,metalness:0,side:T.DoubleSide,alphaTest:.4,alphaToCoverage:true})
  m.name='Plumage'
  m.dithering=true
  m.customProgramCacheKey=()=>'plumage'
  m.onBeforeCompile=s=>{
    const varyings='varying vec4 plumeLook;\n'
    s.vertexShader='attribute vec4 plume;\n'+varyings+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplumeLook=plume;')
    s.fragmentShader=varyings+s.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 vane=texture2D(map,vMapUv);
        // The lower half of the picture is solid. Its neighbours must not eat
        // into the bill when it is seen from afar.
        diffuseColor.a=vMapUv.y>.5?1.:vane.a;
        diffuseColor.rgb*=2.*vane.r;
      `)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Worn flight feathers are silvery above and plain black below.
        if(gl_FrontFacing)diffuseColor.rgb+=vec3(.007,.007,.0075)*plumeLook.w*vane.r*2.;
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=plumeLook.x;')
      .replace('#include <normal_fragment_maps>',`
        {
          // Tangents from the screen, so that skinning needs no more bones.
          vec3 across=cross(dFdy(-vViewPosition),normal),along=cross(normal,dFdx(-vViewPosition));
          vec2 du=dFdx(vMapUv),dv=dFdy(vMapUv);
          vec3 t=across*du.x+along*dv.x,b=across*du.y+along*dv.y;
          float size=max(dot(t,t),dot(b,b));
          vec2 slope=(vane.gb*2.-1.)*plumeLook.y;
          if(size>0.)normal=normalize(normal+(t*slope.x+b*slope.y)*faceDirection*inversesqrt(size));
        }
      `)
      .replace('#include <lights_physical_pars_fragment>',T.ShaderChunk.lights_physical_pars_fragment
        .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',`
          float facing=dot(geometryNormal,directLight.direction),thin=plumeLook.z;
          // Light bleeds round loose feathers and glows through thin ones.
          float dotNL=saturate(facing);
          float bled=max(0.,(facing+.3*thin)/(1.+.3*thin))-dotNL+.35*thin*saturate(-facing);
          reflectedLight.directDiffuse+=max(0.,bled)*directLight.color*BRDF_Lambert(material.diffuseColor);
        `))
  }
  return m
}
