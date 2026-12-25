import * as T from 'three'
import type {OpenAir,Relief} from './flight.ts'
import {withFrustumCull} from './sceneCull.ts'

// Heights of whatever is really drawn below the stork: a ridge, a lamp head, a
// kiosk, a crown. The collision data knows footprints and one top per house,
// so the graphics card draws the streets from above, heights instead of
// colours, and hands back a small square of them a few frames later.
const cells=128,span=14,step=span/cells
// A fresh square once the wanted place has moved this far, or after this long.
const drift=3,age=700

// The view ahead: how far one can see along each ray.
const rays=96,wide=Math.tan(Math.PI/3),seen=70,kept=16
// Simple shapes for streets that are not loaded.
const standIns=new Set(['aerial-city','map-layer','far-country','distant-horizon'])

export class Patch implements Relief{
  readonly x:number
  readonly z:number
  readonly ceil:number
  private heights:Float32Array
  constructor(x:number,z:number,ceil:number,heights:Float32Array){this.x=x;this.z=z;this.ceil=ceil;this.heights=heights}
  covers(x:number,z:number){return Math.abs(x-this.x)<span/2-step&&Math.abs(z-this.z)<span/2-step}
  // Smooth on a slope, the higher side at an edge, so feet never sink.
  at(x:number,z:number){
    if(!this.covers(x,z))return
    const u=(x-this.x+span/2)/step-.5,v=(this.z+span/2-z)/step-.5,i=Math.floor(u),j=Math.floor(v),k=j*cells+i
    const {heights:h}=this,a=h[k],b=h[k+1],c=h[k+cells],d=h[k+cells+1],high=Math.max(a,b,c,d)
    if(high===-Infinity)return
    if(high-Math.min(a,b,c,d)>.3)return high
    const s=u-i,t=v-j
    return (a*(1-s)+b*s)*(1-t)+(c*(1-s)+d*s)*t
  }
}


export class Sight{
  readonly eye:T.Vector3
  readonly yaw:number
  // Streets are complete this far from the eye.
  private reach:number
  private side=new T.Vector3()
  private up=new T.Vector3()
  private ahead=new T.Vector3()
  depths:Float32Array=new Float32Array(rays*rays)
  constructor(camera:T.Camera,yaw:number,reach:number){
    this.eye=camera.position.clone();this.yaw=yaw;this.reach=reach
    camera.matrixWorld.extractBasis(this.side,this.up,this.ahead)
    this.ahead.negate()
  }
  // True only if the upright body at x, y, z stands in air this picture saw:
  // nothing in front of it and no surface inside it. Its floor may be close.
  open(x:number,y:number,z:number,r:number,high:number){
    const {eye,side,up,ahead,depths}=this,dx=x-eye.x,dy=y+high/2-eye.y,dz=z-eye.z
    const w=dx*ahead.x+dy*ahead.y+dz*ahead.z,far=Math.hypot(dx,dy,dz)
    if(far>this.reach-r)return false
    // A step from the eye needs only room: the flyer itself was there.
    const beside=Math.hypot(dx,dz)<.8&&Math.abs(dy)<Math.max(.8,r*.75)
    if(!beside&&w<.35)return false
    const u=(dx*side.x+dy*side.y+dz*side.z)/w/wide,v=(dx*up.x+dy*up.y+dz*up.z)/w/wide
    if(!beside&&(Math.abs(u)>.94||Math.abs(v)>.94))return false
    const half=rays/2,ci=beside?half:Math.floor((u+1)*half),cj=beside?half:Math.floor((v+1)*half)
    if(!beside)for(let j=Math.max(0,cj-1);j<=Math.min(rays-1,cj+1);j++)for(let i=Math.max(0,ci-1);i<=Math.min(rays-1,ci+1);i++)
      if(depths[j*rays+i]<w)return false
    // Every surface point whose ray passes the body.
    const span=Math.max(r,high/2),reach=!beside&&w>span?Math.ceil(span/(w-span*.9)/wide*half)+1:rays,step=reach>20?2:1
    for(let j=Math.max(0,cj-reach);j<=Math.min(rays-1,cj+reach);j+=step)for(let i=Math.max(0,ci-reach);i<=Math.min(rays-1,ci+reach);i+=step){
      const d=depths[j*rays+i],a=((i+.5)/half-1)*wide*d,b=((j+.5)/half-1)*wide*d
      if(d>seen)continue
      const py=eye.y+side.y*a+up.y*b+ahead.y*d-y
      if(py<.3||py>high)continue
      if(Math.hypot(eye.x+side.x*a+up.x*b+ahead.x*d-x,eye.z+side.z*a+up.z*b+ahead.z*d-z)<r)return false
    }
    return true
  }
}
export function reliefCamera(renderer:T.WebGLRenderer,scene:T.Scene,{skip,ready,changed}:{
  // Things that move or stand for streets that are not loaded yet.
  skip:readonly T.Object3D[];ready:(x:number,z:number,r:number)=>boolean;changed:(patch:Patch|undefined)=>void
}){
  const down=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,0,100)
  const front=new T.PerspectiveCamera(120,1,.15,seen+30)
  down.rotation.x=-Math.PI/2;front.rotation.order='YXZ'
  for(const c of [down,front])c.layers.enableAll()
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{depth:{value:100}},
    vertexShader:'varying float fall;void main(){\n#include <begin_vertex>\n#include <project_vertex>\nfall=-mvPosition.z;}',
    fragmentShader:'uniform float depth;varying float fall;void main(){vec3 e=fract(clamp(fall/depth,0.,.99999)*vec3(1.,255.,65025.));gl_FragColor=vec4(e.xy-e.yz/255.,e.z,1.);}'
  })
  // Holds the chosen meshes for one draw. They keep their own parents.
  const pass=new T.Scene()
  pass.overrideMaterial=material
  pass.matrixWorldAutoUpdate=false
  const clear=new T.Color(),volume=new T.Frustum(),clip=new T.Matrix4()
  // Glass stops a bird but is no place to stand. Leaves are the other way round.
  const counts=(m:T.Material,ahead:boolean)=>m.visible&&m.colorWrite&&m.blending!==T.AdditiveBlending&&
    (ahead?!m.alphaTest:!m.transparent&&m.depthWrite)
  function collect(o:T.Object3D,ahead:boolean){
    if(!o.visible||skip.includes(o)||standIns.has(o.name))return
    if(o instanceof T.Mesh&&!(o instanceof T.SkinnedMesh)&&counts(Array.isArray(o.material)?o.material[0]:o.material,ahead)&&
      (!o.frustumCulled||volume.intersectsObject(o)))pass.children.push(o)
    for(const child of o.children)collect(child,ahead)
  }
  function draw(camera:T.OrthographicCamera|T.PerspectiveCamera,target:T.WebGLRenderTarget,depth:number){
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    material.uniforms.depth.value=depth
    volume.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    withFrustumCull(camera,scene,()=>{for(const o of scene.children)collect(o,camera===front)})
    // Each mesh once: children of a listed mesh are drawn through their parent.
    const listed=new Set(pass.children)
    pass.children=pass.children.filter(o=>!o.parent||!listed.has(o.parent))
    // Neighbours in the list share a shader.
    pass.children.sort((a,b)=>+(a instanceof T.InstancedMesh)-+(b instanceof T.InstancedMesh))
    const before=renderer.getRenderTarget(),side=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    const alpha=renderer.getClearAlpha(),sort=renderer.sortObjects,shadows=renderer.shadowMap.autoUpdate,auto=renderer.autoClear
    renderer.getClearColor(clear)
    renderer.shadowMap.autoUpdate=false;renderer.sortObjects=false;renderer.autoClear=true
    renderer.setClearColor(0,0)
    try{renderer.setRenderTarget(target);renderer.render(pass,camera)}
    finally{
      renderer.setRenderTarget(before,side,level);renderer.setClearColor(clear,alpha)
      renderer.shadowMap.autoUpdate=shadows;renderer.sortObjects=sort;renderer.autoClear=auto
      pass.children.length=0
    }
  }
  // One picture at a time each way. The numbers come back a few frames later.
  function probe(size:number){
    const target=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})
    const pixels=new Uint8Array(size*size*4)
    let busy=false
    return {
      get busy(){return busy},
      take(camera:T.OrthographicCamera|T.PerspectiveCamera,depth:number,empty:number,done:(far:Float32Array)=>void){
        busy=true
        draw(camera,target,depth)
        renderer.readRenderTargetPixelsAsync(target,0,0,size,size,pixels).then(()=>{
          busy=false
          const far=new Float32Array(size*size)
          for(let i=0,k=0;i<far.length;i++,k+=4)
            far[i]=pixels[k+3]?depth*(pixels[k]+pixels[k+1]/255+pixels[k+2]/65025)/255:empty
          done(far)
        }).catch(error=>{busy=false;console.warn('relief',error)})
      },
      dispose(){target.dispose()}
    }
  }
  const below=probe(cells),ahead=probe(rays)
  let patch:Patch|undefined,taken=-Infinity,turn=0,sights:Sight[]=[]
  function drop(){
    turn++;taken=-Infinity;sights=[]
    if(patch){patch=undefined;changed(undefined)}
  }
  const open:OpenAir={
    seen:(x,y,z,r,high)=>sights.some(s=>s.open(x,y,z,r,high)),
    // Look ahead from a flying body. Streets stand still, so the last few
    // pictures stay true and cover its tail and its turns.
    look(x:number,y:number,z:number,yaw:number,apart:number){
      if(ahead.busy)return
      for(const s of sights)
        if(Math.hypot(s.eye.x-x,s.eye.y-y,s.eye.z-z)<apart&&Math.abs(Math.atan2(Math.sin(s.yaw-yaw),Math.cos(s.yaw-yaw)))<.35)return
      const reach=[seen,45,28].find(r=>ready(x,z,r)),mine=turn
      if(!reach)return
      front.position.set(x,y,z);front.rotation.set(-.12,-yaw,0)
      front.updateMatrixWorld()
      const sight=new Sight(front,yaw,reach)
      ahead.take(front,seen+30,Infinity,far=>{
        if(mine!==turn)return
        sight.depths=far
        sights.unshift(sight)
        if(sights.length>kept)sights.pop()
      })
    }
  }
  return {
    drop,open,
    // `floor` is the lowest ground around, `still` a bird that stands.
    want(x:number,z:number,ceil:number,floor:number,still:boolean){
      if(!ready(x,z,span/2)){
        taken=-Infinity
        if(patch){patch=undefined;changed(undefined)}
        return
      }
      const now=performance.now()
      if(below.busy||patch&&Math.hypot(patch.x-x,patch.z-z)<drift&&ceil<patch.ceil+.5&&(still||now-taken<age))return
      const mine=turn,depth=Math.max(20,ceil-floor+8)
      taken=now
      down.position.set(x,ceil,z);down.far=depth
      below.take(down,depth,Infinity,far=>{
        if(mine!==turn)return
        for(let i=0;i<far.length;i++)far[i]=ceil-far[i]
        changed(patch=new Patch(x,z,ceil,far))
      })
    },
    dispose(){drop();below.dispose();ahead.dispose();material.dispose()}
  }
}
