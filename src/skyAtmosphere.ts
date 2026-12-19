import * as T from 'three'
import skyPhoto from '../assets/sky.webp'

// Hybrid HDR sky: preserves crisp photographic summer cumulus clouds from sky.webp
// while elevating sky luminance into true HDR with an aligned solar disc, Mie
// forward scattering, golden-hour / twilight / overcast / rain grading, night
// stars, and a warm urban ground hemisphere for accurate PMREM IBL reflections.
let skyLoaded=()=>{}
export const skyReady=new Promise<void>(resolve=>skyLoaded=resolve)
const photoMap=new T.TextureLoader().load(skyPhoto,()=>skyLoaded(),undefined,()=>skyLoaded())
photoMap.colorSpace=T.SRGBColorSpace
photoMap.wrapS=T.RepeatWrapping
photoMap.wrapT=T.ClampToEdgeWrapping

const skyVert=`
  varying vec3 vWorldDir;
  void main(){
    vWorldDir=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`

const skyFrag=`
  uniform sampler2D photo;
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform vec3 fogColor;
  uniform vec3 groundColor;
  uniform float day;
  uniform float twilight;
  uniform float cloudCover;
  uniform float rain;
  uniform float mist;
  uniform float yaw;
  varying vec3 vWorldDir;

  float hash21(vec2 p){
    p=fract(p*vec2(123.34,456.21));
    p+=dot(p,p+45.32);
    return fract(p.x*p.y);
  }

  vec2 equirectUV(vec3 d){
    float phi=atan(d.z,d.x)+yaw;
    float theta=asin(clamp(d.y,-1.,1.));
    return vec2(phi/6.2831853+.5,theta/3.14159265+.5);
  }

  void main(){
    vec3 dir=normalize(vWorldDir);
    float y=dir.y;
    float sunDot=dot(dir,sunDir);
    float sunAlt=sunDir.y;

    // Ground hemisphere for realistic urban PMREM bounce from below the horizon.
    if(y<0.){
      float gMix=smoothstep(0.,-.32,y);
      vec3 gBase=groundColor*mix(.07,.48,day)+fogColor*twilight*.22;
      vec3 col=mix(fogColor*mix(.12,.85,day+twilight*.45),gBase,gMix);
      gl_FragColor=vec4(col,1.);
      return;
    }

    // Sample photographic sky & separate cloud whiteness from blue sky dome.
    vec3 tex=texture2D(photo,equirectUV(dir)).rgb;
    float luma=dot(tex,vec3(.2126,.7152,.0722));
    float sat=max(tex.r,max(tex.g,tex.b))-min(tex.r,min(tex.g,tex.b));
    // Clouds are bright & low-saturation; clear azure sky has strong blue chroma.
    float cloudMask=smoothstep(.26,.74,luma)*smoothstep(.34,.06,sat)*smoothstep(.02,.18,y);

    // Expand photographic LDR sky into crisp high-dynamic-range daylight.
    float lowSun=clamp(1.-sunAlt*2.35,0.,1.)*smoothstep(-.16,.08,sunAlt);
    vec3 clearSky=tex*vec3(.96,1.02,1.12)*1.38;
    // Deepen zenith azure slightly and warm bright cloud tops in sunlight.
    clearSky*=mix(vec3(1.06,1.04,.98),vec3(.88,.98,1.14),smoothstep(.15,.78,y)*(1.-cloudMask));
    clearSky+=cloudMask*sunColor*.42*(.5+.5*max(0.,sunDot));

    // Golden-hour & sunset color shift across clouds and horizon.
    vec3 sunsetTint=mix(vec3(.78,.86,1.15),vec3(1.45,.74,.38),pow(1.-y,2.2));
    vec3 daySky=mix(clearSky,clearSky*sunsetTint,lowSun*(1.-cloudCover*.65)*.85);

    // Overcast, rain and mist smoothly desaturate and lower cloud ceiling luminance.
    vec3 overcastCol=mix(vec3(.42,.47,.53),vec3(.72,.76,.80),smoothstep(.05,.85,luma))*mix(1.,.64,rain);
    daySky=mix(daySky,overcastCol,cloudCover*.88);

    // Twilight and night sky dome.
    vec3 nightDome=mix(vec3(.032,.048,.085),vec3(.008,.016,.038),pow(y,.55));
    vec3 twiDome=mix(vec3(.52,.36,.34),vec3(.05,.10,.23),pow(y,.48));
    vec3 sky=mix(nightDome,daySky,day);
    sky=mix(sky,twiDome+cloudMask*vec3(.38,.22,.16),twilight*.78*(1.-day*.5));

    // True HDR solar disc + Mie forward-scattering aureole aligned with sunDir.
    float clearVis=smoothstep(-.04,.12,sunAlt)*(1.-cloudCover*.88);
    float mieWide=pow(max(0.,sunDot),5.)*.28;
    float mieTight=pow(max(0.,sunDot),44.)*1.45;
    float sunDisc=smoothstep(.9993,.99982,sunDot)*18.;
    sky+=sunColor*(mieWide+mieTight+sunDisc)*clearVis;

    // Warm horizon azimuth glow near sunrise/sunset.
    float azGlow=pow(max(0.,sunDot),2.2)*pow(1.-y,5.)*(lowSun+twilight*.7)*(1.-cloudCover*.75);
    sky+=vec3(1.1,.48,.18)*azGlow*.65;

    // Soft mist/rain lower veil blending cleanly into distant horizon fog.
    float lowFog=pow(1.-y,mix(6.5,1.9,max(mist,rain*.55)));
    vec3 veil=fogColor*mix(.16,1.04,day+twilight*.42);
    sky=mix(sky,veil,lowFog*(.22+mist*.62+rain*.35));

    // Crisp subtle stars on clear nights.
    if(day<.08&&cloudCover<.4){
      vec2 starGrid=floor(dir.xz/(y+.15)*165.);
      float s=hash21(starGrid);
      float star=step(.9965,s)*smoothstep(.12,.55,y)*(1.-day*12.)*(1.-cloudMask);
      sky+=vec3(.78,.88,1.)*star*1.6;
    }

    gl_FragColor=vec4(max(sky,vec3(0.)),1.);
  }
`

export class SkyAtmosphere{
  private readonly cubeRT:T.WebGLCubeRenderTarget
  private readonly cubeCam:T.CubeCamera
  private readonly skyScene:T.Scene
  private readonly pmrem:T.PMREMGenerator
  private envTarget:T.WebGLRenderTarget|null=null
  private lastKey=''
  private readonly uniforms:{
    photo:{value:T.Texture}
    sunDir:{value:T.Vector3}
    sunColor:{value:T.Color}
    fogColor:{value:T.Color}
    groundColor:{value:T.Color}
    day:{value:number}
    twilight:{value:number}
    cloudCover:{value:number}
    rain:{value:number}
    mist:{value:number}
    yaw:{value:number}
  }
  constructor(renderer:T.WebGLRenderer,size=512){
    this.cubeRT=new T.WebGLCubeRenderTarget(size,{
      type:T.HalfFloatType,
      generateMipmaps:true,
      minFilter:T.LinearMipmapLinearFilter,
      magFilter:T.LinearFilter
    })
    this.cubeCam=new T.CubeCamera(.1,10,this.cubeRT)
    this.pmrem=new T.PMREMGenerator(renderer)
    this.pmrem.compileCubemapShader()
    this.uniforms={
      photo:{value:photoMap},
      sunDir:{value:new T.Vector3(0,1,0)},
      sunColor:{value:new T.Color(0xfff3e1)},
      fogColor:{value:new T.Color(0xd1dce7)},
      groundColor:{value:new T.Color(0xd2d6db)},
      day:{value:1},
      twilight:{value:0},
      cloudCover:{value:0},
      rain:{value:0},
      mist:{value:0},
      yaw:{value:0}
    }
    const mat=new T.ShaderMaterial({
      uniforms:this.uniforms,
      vertexShader:skyVert,
      fragmentShader:skyFrag,
      side:T.BackSide,
      depthWrite:false,
      depthTest:false
    })
    this.skyScene=new T.Scene()
    this.skyScene.add(new T.Mesh(new T.BoxGeometry(2,2,2),mat))
  }
  get background(){return this.cubeRT.texture}
  get environment(){return this.envTarget?.texture??this.cubeRT.texture}
  update(renderer:T.WebGLRenderer,hour:number,weather:string,angle:number,sunDir:T.Vector3,sunColor:T.Color,fogColor:T.Color,groundColor:T.Color,day:number,twilight:number){
    const key=`${weather}:${Math.round(hour*12)}:${photoMap.image?1:0}`
    if(key===this.lastKey&&this.envTarget)return false
    this.lastKey=key
    const u=this.uniforms
    u.sunDir.value.copy(sunDir)
    u.sunColor.value.copy(sunColor)
    u.fogColor.value.copy(fogColor)
    u.groundColor.value.copy(groundColor)
    u.day.value=day
    u.twilight.value=twilight
    u.cloudCover.value=weather==='Clear'?0:weather==='Overcast'?.78:weather==='Rain'?.92:.70
    u.rain.value=weather==='Rain'?1:0
    u.mist.value=weather==='Mist'?1:0
    u.yaw.value=angle-1.38

    const prevTarget=renderer.getRenderTarget()
    const prevTone=renderer.toneMapping
    const prevAuto=renderer.shadowMap.autoUpdate
    renderer.toneMapping=T.NoToneMapping
    renderer.shadowMap.autoUpdate=false
    try{
      this.cubeCam.update(renderer,this.skyScene)
      const nextEnv=this.pmrem.fromCubemap(this.cubeRT.texture)
      this.envTarget?.dispose()
      this.envTarget=nextEnv
    }finally{
      renderer.toneMapping=prevTone
      renderer.shadowMap.autoUpdate=prevAuto
      renderer.setRenderTarget(prevTarget)
    }
    return true
  }
}
