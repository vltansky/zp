import * as T from 'three'
import {markLift,tracks,type WheelSupport,type Surface} from './vehiclePose.ts'
import {drawPlate,type PlateKind} from './regPlates.ts'
import type {windowProbes} from './reflections.ts'

type Probe=ReturnType<typeof windowProbes>['road']
type Coat='paint'|'glass'|'tavria'|'aged'|'glazing'
const finishes=new Map<T.MeshStandardMaterial,Coat>()

export function coat(m:T.MeshStandardMaterial,kind:Coat){
  finishes.set(m,kind)
  if(kind==='glass'){
    m.transparent=false;m.opacity=1;m.depthWrite=true
    m.color.setHex(0x35414b);m.map=null
    m.normalMap=null;m.roughnessMap=null;m.metalnessMap=null
    m.metalness=.19;m.roughness=.26
  }else if(kind==='aged'){
    m.roughness=.42;m.metalness=.18
    if(m.map)m.map.anisotropy=8
  }else if(kind==='glazing'){
    m.roughness=.16;m.metalness=.26
  }else{
    m.metalness=.28;m.roughness=.33
  }
}

// Attach after the street cube exists, before the first draw. All clones
// share the finish and borrow the existing two captures, including at dusk.
export function reflectCars(probe:Probe){
  for(const [m,kind] of finishes){
    const classic=m.name==='Windows'||m.name==='CarBody'
    m.customProgramCacheKey=()=>kind+(classic?'-zup':m.name==='material_12'?'-samara':m.name==='.019'?'-saloon':'')
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,probe)
      // The 2107 alone retained its Z-up export. Express every pane in
      // car coordinates, including instanced copies in parked rows.
      const varyings='varying vec3 bodyPos; varying mat3 carAxes;\n'
      s.vertexShader=varyings+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        carAxes=mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          carAxes=carAxes*mat3(instanceMatrix);
        #endif
        bodyPos=position;
        ${classic?`
          bodyPos=vec3(position.x,position.z,position.y-.24);
          carAxes=mat3(carAxes[0],carAxes[2],carAxes[1]);`:''}
      `)
      s.fragmentShader=varyings+`
        uniform samplerCube streetSky,lastSky;
        uniform float streetReady,streetMix;
      `+s.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float windowMask=${kind==='glass'?'1.':kind==='glazing'?'step(.84,bodyPos.y)':kind==='tavria'?'step(.85,bodyPos.y)*(1.-smoothstep(.04,.14,diffuseColor.b))':'0.'};
        vec3 face=normalize(cross(dFdx(bodyPos),dFdy(bodyPos)));
        if(windowMask>.5){
          vec3 plane=abs(face.x)>.65?vec3(sign(bodyPos.x),.21,0.):
            vec3(0.,bodyPos.z>0.?1.39:1.07,sign(bodyPos.z));
          normal=normalize(carAxes*plane);
        }
      `).replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eye,normal),viewMatrix);
        float edge=pow(clamp(1.-abs(dot(normal,eye)),0.,1.),3.);
        // A broad sky reflection keeps the body contours readable when
        // roaming cube captures are disabled on the low quality preset.
        float horizon=smoothstep(-.16,.42,ray.y);
        vec3 skyTint=mix(vec3(.64,.57,.49),vec3(.69,.85,1.),horizon);
        float ambient=clamp(length(outgoingLight)*.55,0.,.46);
        outgoingLight*=mix(.78,1.06,horizon);
        outgoingLight+=skyTint*ambient*(.08+.22*edge+.39*windowMask);
        float gloss=mix(${kind==='aged'?'.054':'.074'}+.16*edge,.19+.24*edge,windowMask);
        if(streetReady>.5){
          float lod=mix(1.85,.94,windowMask);
          vec3 reflected=textureLod(streetSky,ray,lod).rgb;
          if(streetMix<1.)reflected=mix(textureLod(lastSky,ray,lod).rgb,reflected,streetMix);
          float luma=dot(reflected,vec3(.2126,.7152,.0722));
          reflected=mix(vec3(.85,.95,1.)*luma,reflected,.54);
          outgoingLight=mix(outgoingLight,reflected,gloss);
        }
        if(windowMask>.5){
          #ifndef OPAQUE
            diffuseColor.a=mix(.52,.91,edge)+.085*step(.9,bodyPos.z);
          #endif
          outgoingLight+=vec3(.009,.013,.018)*smoothstep(.83,1.26,bodyPos.y);
          if(bodyPos.z>.9&&abs(face.x)<.65){
            float line=abs(fract(bodyPos.y*24.)-.5);
            outgoingLight*=1.-.22*(1.-smoothstep(.01,.04+fwidth(bodyPos.y)*9.,line));
          }
        }
        ${kind==='paint'||kind==='tavria'?`
          float dirt=(1.-smoothstep(.19,.72,bodyPos.y))*.17;
          float grain=fract(sin(dot(floor(bodyPos.yz*240.),vec2(12.9898,78.233)))*43758.5453);
          outgoingLight=mix(outgoingLight,vec3(.41,.34,.26)*length(outgoingLight),dirt*(.83+.34*grain));
        `:''}
        #include <opaque_fragment>
      `)
    }
    // Only the three smooth shells lack baked door reveals. Projecting
    // Samara mouldings onto textured doors doubles their seams.
    if(m.name==='material_12'||kind==='tavria'||m.name==='.019')doorFinish(m,kind==='tavria')
  }
  finishes.clear()
}

function texture(width:number,height:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  draw(canvas.getContext('2d')!)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

export function contactPatch(){
  const map=texture(256,512,c=>{
    function shadow(x:number,y:number,w:number,h:number,alpha:number){
      c.save();c.translate(x,y);c.scale(w,h)
      const g=c.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,'rgba(12,8,5,'+alpha+')')
      g.addColorStop(.54,'rgba(12,8,5,'+alpha*.88+')')
      g.addColorStop(1,'rgba(12,8,5,0)')
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
    }
    shadow(128,256,118,246,.7)
    for(const x of [65,191])for(const y of [143,369]){
      shadow(x,y,38,88,.57);shadow(x,y,17,29,.94)
    }
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2.8,5.6,4,4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  mesh.name='Underbody'
  const {position,uv}=mesh.geometry.attributes
  if(position instanceof T.BufferAttribute)position.setUsage(T.DynamicDrawUsage)
  // Pin the four painted peaks to the hubs for every wheelbase.
  const across=[0,65,128,191,256],along=[0,143,256,369,512]
  for(let i=0;i<25;i++)uv.setXY(i,across[i%5]/256,1-along[Math.floor(i/5)]/512)
  function update(x:number,y:number,z:number,yaw:number,model:number,support:WheelSupport,road:Surface){
    const [front,rear,half]=tracks[model],scale=model===7?.89:1
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    mesh.position.set(x,y,z)
    mesh.rotation.y=-yaw
    for(let row=0;row<5;row++){
      const axle=row===1?front:row===3?-rear:(2-row)*1.4*scale
      for(let col=0;col<5;col++){
        const side=col%2?(col-2)*half:(col-2)*.7*scale
        const h=row%2&&col%2?support.contact(axle,side):
          road(x+axle*sin+side*cos,z-axle*cos+side*sin,y)+markLift
        // Avoid a curtain of shadow down the edge of a bridge.
        position.setXYZ(row*5+col,side,T.MathUtils.clamp(h-y,-.85,.85),-axle)
      }
    }
    position.needsUpdate=true
  }
  return {mesh,update}
}

function doorFinish(m:T.MeshStandardMaterial,zaz:boolean){
  const decals=texture(2048,768,c=>{
    c.translate(1024,768);c.scale(490,-490)
    function strip(x:number,y:number,w:number,h:number,color:string){
      c.fillStyle=color;c.fillRect(x,y,w,h)
    }
    if(m.name==='.019'){
      c.strokeStyle='#261f1dd9';c.lineWidth=.009
      for(const [x,bottom] of [[-.867,-.827],[.23,.23],[1.026,.683]]){
        c.beginPath();c.moveTo(x,.883);c.lineTo(x,.71);c.lineTo(bottom,.355);c.stroke()
      }
      strip(-.827,.351,1.51,.01,'#312d28')
      strip(-.965,.298,1.633,.022,'#9f9e94')
      for(const x of [.082,.87])strip(x,.77,.162,.048,'#3a3331')
      strip(-1.38,.716,2.786,.013,'#4e4840')
      return
    }
    const front=zaz?-.76:-.74,back=zaz?.51:1.11
    const seam=new Path2D()
    seam.moveTo(front,.89);seam.lineTo(front-.04,.38);seam.lineTo(front,.282)
    if(!zaz){seam.lineTo(back-.27,.282);seam.lineTo(back-.25,.49)}
    else seam.lineTo(back,.282)
    seam.lineTo(back,.69);seam.lineTo(back,.91)
    if(!zaz){seam.moveTo(.26,.88);seam.lineTo(.24,.282)}
    c.strokeStyle='#271e1bbb';c.lineWidth=.009;c.stroke(seam)
    strip(-.935,.463,1.87,.047,'#151a20')
    strip(-.935,.505,1.87,.009,'#676967')
    strip(-.93,.295,1.86,.016,'#29292b')
    strip(front,.823,back-front,.012,'#15171b')
    if(zaz){
      strip(.24,.745,.19,.053,'#1e2124');strip(.245,.782,.18,.009,'#909390')
    }
    if(zaz){strip(-1.04,.671,.08,.036,'#381e11');strip(-1.033,.676,.066,.026,'#f28b1d')}
  })
  const old=m.onBeforeCompile
  // Preserve the authored UVs. A second projection fits the trim to both sides.
  m.onBeforeCompile=(shader,renderer)=>{
    old.call(m,shader,renderer)
    shader.uniforms.doorTrim={value:decals}
    shader.fragmentShader='uniform sampler2D doorTrim;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(abs(bodyPos.x)>.53 && abs(normalize(cross(dFdx(bodyPos),dFdy(bodyPos))).x)>.68){
        vec4 trim=texture2D(doorTrim,bodyPos.zy*vec2(490./2048.,490./768.)+vec2(.5,0.));
        diffuseColor.rgb=mix(diffuseColor.rgb,trim.rgb,trim.a);
      }`)
  }
}

export function plate(number:string,kind:PlateKind='private'){
  const map=texture(512,112,c=>drawPlate(c,number,kind,512,112))
  const mesh=new T.Mesh(new T.BoxGeometry(.48,.104,.012),new T.MeshStandardMaterial({map,roughness:.44}))
  mesh.position.set(.009,.62,1.935)
  return mesh
}

const rim=new T.MeshStandardMaterial({
  metalness:.57,roughness:.43,
  map:texture(256,256,c=>{
    const ring=(x:number,y:number,r:number,color:string)=>{
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
    }
    for(const [r,color] of [[128,'#605d56'],[123,'#c4c0b6'],[118,'#4a4741'],[108,'#898782'],[98,'#a8a49b'],[72,'#c6c3be'],[59,'#767570'],[35,'#28292a'],[29,'#44474a']] as const)
      ring(128,128,r,color)
    for(const n of [12,4])for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,r=n===12?89:47
      const x=128+Math.sin(a)*r,y=128+Math.cos(a)*r
      ring(x,y+2,13,'#d0cbbc');ring(x,y,12,'#1a191a')
      if(n===4)ring(x,y,7,'#a7a59f')
    }
  })
})

export function steelWheel(pivot:T.Group,zaz:boolean){
  const dir=Math.sign(pivot.position.x)
  const hub=new T.Mesh(new T.CircleGeometry(zaz?.157:.183,36),rim)
  hub.rotation.y=dir*Math.PI/2
  hub.position.x=dir*(zaz?.105:.118)
  pivot.add(hub)
}
