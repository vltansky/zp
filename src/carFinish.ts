import * as T from 'three'
import {markLift,tracks,type WheelSupport,type Surface} from './vehiclePose.ts'
import {drawPlate,type PlateKind} from './regPlates.ts'
import {cabinTrace,carVaryings,carVertex,fittingLayer,glassLayer,glint,paintLayer,sunlight,surroundings} from './carSurface.ts'
import type {windowProbes} from './reflections.ts'

type Probe=ReturnType<typeof windowProbes>['road']
type Coat='paint'|'glass'|'tavria'|'aged'|'glazing'|'fitting'
const finishes=new Map<T.MeshStandardMaterial,Coat>()

export function coat(m:T.MeshStandardMaterial,kind:Coat){
  finishes.set(m,kind)
  if(kind==='glass'){
    m.transparent=false;m.opacity=1;m.depthWrite=true
    m.color.setHex(0x35414b);m.map=null
    m.normalMap=null;m.roughnessMap=null;m.metalnessMap=null
    m.metalness=.19;m.roughness=.26
  }else if(kind==='aged'){
    m.roughness=.52;m.metalness=.08
    if(m.map)m.map.anisotropy=8
  }else if(kind==='glazing'){
    m.roughness=.16;m.metalness=.26
  }else if(kind!=='fitting'){
    m.metalness=.08;m.roughness=.46
  }
}

// Attach after the street cube exists, before the first draw. All clones
// share the finish and borrow the existing two captures, including at dusk.
export function reflectCars(probe:Probe){
  for(const [m,kind] of finishes){
    const classic=m.name==='Windows'||m.name==='CarBody'
    const fitted=kind==='fitting'
    m.customProgramCacheKey=()=>'car-'+kind+(classic?'-zup':m.name==='material_12'?'-samara':m.name==='.019'?'-saloon':'')
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,probe)
      // The 2107 alone retained its Z-up export. Express every pane in
      // car coordinates, including instanced copies in parked rows.
      const varyings=carVaryings+(fitted?'varying vec4 carFinish;\n':'')
      s.vertexShader=varyings+(fitted?'attribute vec4 finish;\n':'')+s.vertexShader.replace('#include <begin_vertex>',
        carVertex(classic)+(fitted?'carFinish=finish;':''))
      if(fitted)s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',
        'float metalnessFactor=carFinish.y;roughnessFactor=carFinish.x;')
      const mask=kind==='glass'?'1.':kind==='glazing'?'step(.84,bodyPos.y)':
        kind==='tavria'?'step(.85,bodyPos.y)*(1.-smoothstep(.04,.14,diffuseColor.b))':'0.'
      s.fragmentShader=varyings+s.fragmentShader.replace('void main() {',`
        ${surroundings}${cabinTrace}${glint}
        void main() {`).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float windowMask=${mask};
        vec3 face=normalize(cross(dFdx(bodyPos),dFdy(bodyPos)));
        if(windowMask>.5){
          // Rolled glass bows slightly both ways. The export's own normals
          // are broken along its triangles.
          vec3 plane=abs(face.x)>.65?vec3(sign(bodyPos.x),.21+.5*(bodyPos.y-1.05),.10*bodyPos.z):
            vec3(.22*bodyPos.x,(bodyPos.z>0.?1.39:1.07)+.4*(bodyPos.y-1.05),sign(bodyPos.z));
          normal=normalize(carAxes*plane);
        }
      `).replace('#include <opaque_fragment>',`
        ${sunlight}
        ${fitted?fittingLayer:`if(windowMask>.5){${glassLayer}}
        ${kind==='glass'||kind==='glazing'?'':`else{${paintLayer(kind==='aged'?.75:1)}}`}`}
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
