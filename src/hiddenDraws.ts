import * as T from 'three'
import {device} from './deviceProfile.ts'

// At street level houses hide most of the city, yet every hidden mesh still
// costs its share of script and driver time. Ask the graphics card which
// bounding boxes the finished walls cover and leave those meshes out of the
// main pass. They keep casting shadows.
interface Item {
  mesh:T.Mesh
  min:T.Vector3
  max:T.Vector3
  query:WebGLQuery|null
  // Frame of the question, so that an answer from before a cut is ignored.
  asked:number
  covered:number
  hidden:boolean
}
// A car or another thing that moves. Its owner asks about it every frame.
interface Mover extends Omit<Item,'mesh'>{
  // Metres moved since the last frame, and the last frame it was wanted in.
  step:number
  used:number
}
// A seen box is asked again after this many frames, a hidden one every other
// and a hidden car every time: it has its own way to come out.
const restSeen=8,restHidden=2
// Two answers in a row hide a mesh, one shows it.
const sure=2
// An answer is a few frames old. The box grows by the ground the eye covers in
// that time and, far away, by the angle a near house corner sweeps.
const slack=1,sweep=.02
const box=new T.Box3(),sphere=new T.Sphere()

function boundsOf(mesh:T.Mesh,out=box){
  const instanced=mesh as unknown as {boundingSphere?:T.Sphere|null;computeBoundingSphere?():void}
  if('boundingSphere' in mesh){
    // The same bounds that Three culls by; they cover every instance.
    if(!instanced.boundingSphere)instanced.computeBoundingSphere?.()
    if(!instanced.boundingSphere)return null
    return sphere.copy(instanced.boundingSphere).applyMatrix4(mesh.matrixWorld).getBoundingBox(out)
  }
  const {geometry}=mesh
  if(!geometry.boundingBox&&(geometry.attributes.position as T.BufferAttribute|undefined)?.array?.length)geometry.computeBoundingBox()
  if(geometry.boundingBox)return out.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld)
  if(!geometry.boundingSphere)return null
  return sphere.copy(geometry.boundingSphere).applyMatrix4(mesh.matrixWorld).getBoundingBox(out)
}
// How far a box grows on every side for an eye that moved `step` metres.
export const margin=(distance:number,step:number)=>slack+step*4+distance*Math.min(.12,sweep+step*.1)

export class HiddenDraws{
  // Meshes left out of the last frame.
  count=0
  // Mobile TBDR GPUs stall on WebGL2 occlusion queries and query readbacks;
  // nearPages is already small on handhelds, so default off on mobile.
  enabled=!device.mobile
  private readonly items=new Map<T.Mesh,Item>()
  private readonly order:Item[]=[]
  private readonly movers=new Map<object,Mover>()
  private readonly out:T.Mesh[]=[]
  private readonly eye=new T.Vector3(NaN,NaN,NaN)
  private readonly frustum=new T.Frustum()
  private readonly view=new T.Matrix4()
  private readonly test:T.Mesh<T.BoxGeometry,T.ShaderMaterial>
  private readonly gl:WebGL2RenderingContext
  private places?:{program:WebGLProgram;low:WebGLUniformLocation|null;high:WebGLUniformLocation|null}
  private frame=0
  private step=0
  private cutAt=0
  private readAt=-1
  private key=NaN
  private readonly roots:()=>Iterable<T.Object3D>
  constructor(renderer:T.WebGLRenderer,scene:T.Scene,roots:()=>Iterable<T.Object3D>){
    this.roots=roots
    this.gl=renderer.getContext() as WebGL2RenderingContext
    const material=new T.ShaderMaterial({
      uniforms:{low:{value:new T.Vector3()},high:{value:new T.Vector3()}},
      side:T.DoubleSide,colorWrite:false,depthWrite:false,
      vertexShader:'uniform vec3 low,high;void main(){gl_Position=projectionMatrix*viewMatrix*vec4(mix(low,high,position),1.);}',
      fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
    })
    this.test=new T.Mesh(new T.BoxGeometry().translate(.5,.5,.5),material)
    this.test.name='hidden-draws'
    this.test.frustumCulled=false
    // Last of the opaque meshes: glass writes depth and must hide nothing.
    this.test.renderOrder=1e6
    this.test.visible=false
    this.test.onAfterRender=(r,_scene,camera)=>this.ask(r,camera)
    scene.add(this.test)
    // Three lists the meshes first, then draws shadows, then the picture.
    const {shadowMap}=renderer,shadows=shadowMap.render
    shadowMap.render=(...args)=>{
      this.restore()
      shadows.apply(shadowMap,args)
    }
  }
  // Around the one render call that draws the city for the player.
  begin(camera:T.PerspectiveCamera,cut:number){
    this.count=0
    if(!this.enabled)return
    this.frame++
    this.step=camera.position.distanceTo(this.eye)
    this.eye.copy(camera.position)
    // A jump shows a new street at once, so forget what was hidden.
    if(cut!==this.key||!(this.step<8)){this.key=cut;this.forget()}
    if(this.frame%30===1)this.collect()
    this.read()
    for(const {mesh,hidden} of this.order)if(hidden&&mesh.visible){mesh.visible=false;this.out.push(mesh)}
    this.count=this.out.length
    this.test.visible=true
  }
  end(){
    this.restore()
    this.test.visible=false
  }
  // True while houses cover the box around a moving thing. Call before the
  // frame is drawn, once per thing, with the camera that will draw it.
  covers(key:object,camera:T.Camera,x:number,y:number,z:number,half:number,height:number){
    if(!this.enabled)return false
    // The answers that arrived since the last frame come first: a car that is
    // one frame late round a corner would pop up in plain view.
    if(this.readAt!==this.frame){this.readAt=this.frame;this.read()}
    let item=this.movers.get(key)
    if(!item)this.movers.set(key,item={min:new T.Vector3(),max:new T.Vector3(),query:null,asked:0,covered:0,hidden:false,step:0,used:-1})
    // Out of sight for a while, or moved to another street: nothing is known.
    const known=item.used>=this.frame,step=known?Math.hypot(x-(item.min.x+item.max.x)/2,z-(item.min.z+item.max.z)/2):0
    if(!known||step>8||!(camera.position.distanceTo(this.eye)<8)){item.covered=0;item.hidden=false}
    item.step=step
    item.used=this.frame+1
    item.min.set(x-half,y,z-half)
    item.max.set(x+half,y+height,z+half)
    return item.hidden
  }
  forget(){
    this.cutAt=this.frame
    for(const item of this.order){item.hidden=false;item.covered=0}
    for(const item of this.movers.values()){item.hidden=false;item.covered=0}
  }
  private restore(){
    for(const mesh of this.out)mesh.visible=true
    this.out.length=0
  }
  private collect(){
    const live=new Set<T.Mesh>()
    for(const root of this.roots())root.traverseVisible(o=>{
      const mesh=o as T.Mesh
      if(!mesh.isMesh||!mesh.frustumCulled)return
      const bounds=boundsOf(mesh)
      if(!bounds||bounds.isEmpty())return
      live.add(mesh)
      const old=this.items.get(mesh)
      if(old){old.min.copy(bounds.min);old.max.copy(bounds.max);return}
      this.items.set(mesh,{mesh,min:bounds.min.clone(),max:bounds.max.clone(),query:null,asked:0,covered:0,hidden:false})
    })
    this.order.length=0
    for(const [mesh,item] of this.items){
      if(live.has(mesh)){this.order.push(item);continue}
      if(item.query)this.gl.deleteQuery(item.query)
      this.items.delete(mesh)
    }
    for(const [key,item] of this.movers){
      if(item.used>=this.frame-30)continue
      if(item.query)this.gl.deleteQuery(item.query)
      this.movers.delete(key)
    }
  }
  private read(){
    for(const item of this.order)this.answer(item)
    for(const item of this.movers.values())this.answer(item)
  }
  private answer(item:Omit<Item,'mesh'>){
    const {gl}=this
    if(!item.query||!item.asked||!gl.getQueryParameter(item.query,gl.QUERY_RESULT_AVAILABLE))return
    const seen=!!gl.getQueryParameter(item.query,gl.QUERY_RESULT),old=item.asked<=this.cutAt
    item.asked=0
    if(old)return
    item.covered=seen?0:item.covered+1
    item.hidden=item.covered>=sure
  }
  private ask(renderer:T.WebGLRenderer,camera:T.Camera){
    const {gl,order,frame,step}=this,program=(renderer.properties.get(this.test.material) as {currentProgram?:{program:WebGLProgram}}).currentProgram?.program
    if(!program)return
    let {places}=this
    if(!places||places.program!==program){
      // Its shader may still be building, and then another one is bound here.
      // Verify once per program instance instead of stalling the pipeline every frame.
      if(gl.getParameter(gl.CURRENT_PROGRAM)!==program)return
      places=this.places={program,low:gl.getUniformLocation(program,'low'),high:gl.getUniformLocation(program,'high')}
    }
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let turn=0
    for(const item of order)this.askAbout(item,turn++,step,places,restHidden)
    for(const item of this.movers.values())if(item.used>=frame)this.askAbout(item,turn++,step+item.step,places,1)
    // The next box is not what Three believes it uploaded.
    this.test.material.uniformsNeedUpdate=true
  }
  private askAbout(item:Omit<Item,'mesh'>,turn:number,step:number,places:{low:WebGLUniformLocation|null;high:WebGLUniformLocation|null},rest:number){
    const {gl,eye,frame}=this
    if(item.asked||(frame+turn)%(item.covered?rest:restSeen))return
    box.set(item.min,item.max)
    box.expandByScalar(margin(box.distanceToPoint(eye),step))
    // Off screen nothing is known, and from inside the box is no cover.
    if(!this.frustum.intersectsBox(box)||box.containsPoint(eye)){item.covered=0;item.hidden=false;return}
    gl.uniform3f(places.low,box.min.x,box.min.y,box.min.z)
    gl.uniform3f(places.high,box.max.x,box.max.y,box.max.z)
    item.query??=gl.createQuery()
    if(!item.query)return
    item.asked=frame
    gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,item.query)
    gl.drawElements(gl.TRIANGLES,this.test.geometry.index!.count,gl.UNSIGNED_SHORT,0)
    gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
  }
}
