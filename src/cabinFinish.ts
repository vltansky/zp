import * as T from 'three'
import {lightBody} from './bounceLight.ts'
import {ownSnow} from './snowCover.ts'
import {cabinShadow,cabinShadowGlsl} from './cabinShadow.ts'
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
    // Rows of short dark dashes on a pale ground, each row shifted.
    fill('#9a9489')
    for(let y=0;y<16;y++)for(let x=-1;x<9;x++){
      const dark=y%4<2,at=x*32+(y%2)*16
      g.fillStyle=dark?'#3d3a38':'#6d675f';g.fillRect(at,y*16+3,dark?20:12,9)
      g.fillStyle='rgba(255,250,240,.16)';g.fillRect(at,y*16+3,dark?20:12,2)
    }
    threads(.2,.26)
  }else if(style==='flame'){
    // Overlapping torn patches in three greys.
    fill('#4a4b4e')
    for(let k=0;k<150;k++){
      const x=random()*size,y=random()*size,w=16+random()*30,h=8+random()*13
      g.fillStyle=['#25262a','#686a6e','#3a3b3f'][k%3]
      const jag=Array.from({length:9},()=>.6+random()*.7)
      for(const dx of [0,-size])for(const dy of [0,-size]){
        g.beginPath()
        for(let i=0;i<9;i++){const a=i/9*Math.PI*2;g.lineTo(x+dx+Math.cos(a)*w*.5*jag[i],y+dy+Math.sin(a)*h*.6*jag[i]+Math.cos(a)*5)}
        g.fill()
      }
    }
    threads(.12,.24)
  }else if(style==='weave'){
    fill('#4b4a49')
    for(let y=0;y<size;y+=4)for(let x=0;x<size;x+=4){
      const v=(x+y)%8?44:88;g.fillStyle=`rgb(${v+random()*26|0},${v+random()*24|0},${v-3+random()*22|0})`
      g.fillRect(x,y,4,3)
    }
  }else if(style==='pleat'){
    // Vinyl with welded seams, 30 mm apart.
    fill('#a98259')
    for(const x of [0,size/3,size*2/3]){
      const shade=g.createLinearGradient(x,0,x+size/3,0)
      shade.addColorStop(0,'rgba(40,22,8,.62)');shade.addColorStop(.05,'rgba(60,34,12,.3)');shade.addColorStop(.2,'rgba(255,240,215,.05)')
      shade.addColorStop(.5,'rgba(255,240,215,.13)');shade.addColorStop(.85,'rgba(255,240,215,.02)');shade.addColorStop(1,'rgba(40,22,8,.45)')
      g.fillStyle=shade;g.fillRect(x,0,size/3+1,size)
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
  const shadow=cabinShadow(),sun={...cabinSun(openings),...shadow.uniforms,cabinToWorld:{value:new T.Matrix3()},cabinDeck:{value:new T.Vector4()}},cloth=clothMap(style),made:T.Material[]=[]
  // The trace takes a few dozen frames. Until then a plain guess stands in.
  const traced={value:0}
  // `part` moves a turning piece, the steering wheel, into the cabin's frame.
  function patch(m:T.MeshStandardMaterial,kind:'solid'|'print'|'lens'|'screen',part=new T.Matrix4()){
    const solid=kind==='solid'
    m.customProgramCacheKey=()=>'cabin-finish-'+kind
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,sun,{cabinGrain:{value:grainMap()},cabinCloth:{value:cloth},cabinWeave:{value:style==='flame'?5.2:11.1},cabinPart:{value:part},cabinTraced:traced})
      s.vertexShader=`attribute vec4 finish;attribute vec4 shade;uniform mat4 cabinPart;uniform float cabinTraced;uniform vec3 cabinReach;
        varying vec4 vFinish;varying vec2 vShade,vMetre;varying vec3 vCabin,vCabinN;\n`+s.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vFinish=finish;vShade=vec2(mix(shade.x,shade.y,cabinTraced),shade.z);vMetre=uv;
          vCabin=(cabinPart*vec4(position,1.)).xyz;vCabinN=mat3(cabinPart)*normal;`)
        // Ask the shadow map about a point outside the car, a few metres towards
        // the sun: houses and trees still shade the cabin, its own roof does not.
        .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
          #if defined(USE_SHADOWMAP)
            worldPosition.xyz+=cabinReach;
          #endif`)
      s.fragmentShader=`uniform sampler2D cabinGrain,cabinCloth;uniform float cabinWeave;
        varying vec4 vFinish;varying vec2 vShade,vMetre;varying vec3 vCabin,vCabinN;uniform mat3 cabinToWorld;
        ${sunThroughGlass}${cabinShadowGlsl}\n`+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec4 cabinSkin=texture2D(cabinGrain,vMetre*34.);
          float cabinStain=texture2D(cabinGrain,vMetre*1.9+.37).a;
          ${solid?`diffuseColor.rgb*=mix(1.,.62+.42*cabinSkin.b,vFinish.z);
          if(vShade.y>.5)diffuseColor.rgb*=texture2D(cabinCloth,vMetre*cabinWeave).rgb*1.25;
          diffuseColor.rgb=mix(diffuseColor.rgb*(.94+.12*cabinStain),vec3(.23,.225,.22),vFinish.w*cabinStain*.2);`:''}`)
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
            vec2 slope=(cabinSkin.rg*2.-1.)*vFinish.z*.95;
            normal=normalize(normal+(t*slope.x+q*slope.y)*unit*faceDirection);
          }`:''}`)
        .replace('#include <lights_fragment_begin>',`vec3 cabinN=normalize(vCabinN);
          ${kind==='screen'?'vec3 cabinDaylight=vec3(0.);':''}float cabinSunny=cabinSunlight(vCabin);
          if(cabinSunny>.0)cabinSunny*=cabinShadow(vCabin,cabinN*(dot(cabinN,cabinSunAt)<0.?-1.:1.));
          ${T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );'+(kind==='screen'?'cabinDaylight=directLight.color;':'')+'directLight.color*=cabinSunny*.86;')
            // Street lamps come through the same glass.
            .replace('getPointLightInfo( pointLight, geometryPosition, directLight );','getPointLightInfo( pointLight, geometryPosition, directLight );directLight.color*=vShade.x;')}`)
        .replace('#include <aomap_fragment>',`#include <aomap_fragment>
          // Eyes inside get used to the shade: a cabin looks brighter than it is.
          // Light that has crossed cloth and lining is no longer sky blue.
          vec3 cabinSky=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.002));
          // The windscreen and the side glass are the lamps of a cabin. A face
          // turned to them is lighter than its neighbour, which draws the form
          // of a dark dashboard even without any sun on it.
          vec3 cabinFaceN=transpose(cabinToWorld)*inverseTransformDirection(normal,viewMatrix);
          float cabinForm=.80+.34*cabinFaceN.y+.20*abs(cabinFaceN.x)+.16*cabinFaceN.z;
          reflectedLight.indirectDiffuse=mix(vec3(dot(cabinSky,vec3(.2126,.7152,.0722))),cabinSky,.4)*vec3(1.05,1.,.93)*diffuseColor.rgb
            // Dark plastic needs the lift, pale cloth and enamel already have it.
            *mix(1.1+6.6*vShade.x,.6+6.*vShade.x,smoothstep(.030,.115,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))))*max(.4,cabinForm);
          // Shiny parts mirror the bright windows and the dark lining between
          // them. The rougher the plastic, the wider the smear.
          vec3 cabinSee=transpose(cabinToWorld)*inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
          float cabinWindow=cabinOpen(vCabin,cabinSee,.02+.75*material.roughness*material.roughness);
          reflectedLight.indirectSpecular=mix(vec3(dot(reflectedLight.indirectSpecular,vec3(.2126,.7152,.0722))),reflectedLight.indirectSpecular,.5);
          reflectedLight.indirectSpecular*=(.12+2.1*cabinWindow)*mix(1.,smoothstep(.0,.35,vShade.x),${solid?'.85':'.4'});
          ${solid?`// Moulded edges are polished by hands and always find some window: a
          // thin light line along every rounded corner, none on flat faces.
          float cabinTurn=length(fwidth(vCabinN))/max(1e-5,length(fwidth(vCabin)));
          float cabinEdge=smoothstep(25.,150.,cabinTurn)*(1.-smoothstep(.0012,.005,length(fwidth(vCabin))))*max(0.,.45+.55*cabinFaceN.y+.25*cabinFaceN.z);
          reflectedLight.indirectSpecular+=cabinSky*cabinEdge*(1.-.5*vFinish.w)*(.08+.44*vShade.x)*step(vShade.y,.25);`:''}`)
      // Glass adds light and hides nothing: the lens over the dials shows the
      // windows behind the driver, the windscreen shows the top of the dashboard
      // and lights up its own dust when the sun stands behind it.
      if(kind==='lens')s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','gl_FragColor=vec4(reflectedLight.directSpecular+reflectedLight.indirectSpecular*2.4,1.);')
      if(kind==='screen')s.fragmentShader='uniform vec4 cabinDeck;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 see=transpose(cabinToWorld)*inverseTransformDirection(-geometryViewDir,viewMatrix);
        vec3 back=reflect(see,cabinN);
        float facing=1.-abs(dot(see,cabinN)),mirrored=.05+.95*facing*facing*facing*facing*facing;
        vec3 shown=vec3(0.);
        float fall=(cabinDeck.x-vCabin.y)/min(-1e-3,back.y);
        if(back.y<0.){
          vec3 on=vCabin+back*fall;
          float there=smoothstep(cabinDeck.y,cabinDeck.y+.05,on.z)*(1.-smoothstep(cabinDeck.z-.16,cabinDeck.z+.08,on.z))*smoothstep(cabinDeck.w,cabinDeck.w-.16,abs(on.x));
          float lit=cabinOpen(on+vec3(0.,.004,0.),cabinSunAt,.10);
          vec3 pad=vec3(.05,.049,.046)*(.8+.4*texture2D(cabinGrain,on.xz*1.9).a);
          // Slots that blow on the glass.
          pad*=1.-.75*step(.25,fract(on.x*21.))*smoothstep(.007,.004,abs(on.z-cabinDeck.y-.09))*step(.07,abs(on.x));
          shown=pad*there*(cabinDaylight*max(0.,cabinSunAt.y)*lit*.32+irradiance*.5+iblIrradiance*.4);
        }
        float stain=texture2D(cabinGrain,vMetre*1.35).a,fine=texture2D(cabinGrain,vMetre*7.).a;
        float fan=0.;
        for(int i=0;i<2;i++){vec2 d=vMetre-vec2(i==0?-.4:.1,-.02);float r=length(d);fan=max(fan,smoothstep(.09,.1,r)*smoothstep(.47,.455,r)*smoothstep(0.,.08,d.y+.02)*(.55+.45*texture2D(cabinGrain,vec2(r*9.,.3)).a));}
        float dust=(.35+stain*stain*1.3+fine*.35)*mix(1.,.38,fan);
        float ahead=max(0.,dot(see,cabinSunAt)),glare=.0016+.012*pow(ahead,6.)+.10*pow(ahead,48.);
        gl_FragColor=vec4(shown*mirrored*1.1+cabinDaylight*dust*glare+(irradiance+iblIrradiance)*dust*.0022,1.);`)
    }
    // Glass lets half of the street's bounce in. It is shaded like the sky.
    lightBody(ownSnow(m),'cabin')
    made.push(m)
    return m
  }
  const solid=(part?:T.Matrix4)=>patch(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),'solid',part)
  return {sun,traced,solid,shadow,
    glass(kind:'lens'|'screen'){
      const m=new T.MeshStandardMaterial({color:0,roughness:.05,transparent:true,depthWrite:false,fog:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
      return patch(m,kind)
    },
    printed:(m:T.MeshStandardMaterial)=>patch(m,'print'),
    dispose(){shadow.dispose();cloth.dispose();for(const m of made)m.dispose()}}
}
