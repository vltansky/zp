import * as T from 'three'

export class CourtyardProbe{
  private camera:T.CubeCamera
  private key=''
  private face=0
  readonly target:T.WebGLCubeRenderTarget
  constructor(target:T.WebGLCubeRenderTarget,coordinates:T.CoordinateSystem,position:T.Vector3){
    this.target=target
    this.camera=new T.CubeCamera(.32,105,target)
    this.camera.coordinateSystem=coordinates
    this.camera.updateCoordinateSystem()
    this.camera.position.copy(position)
    this.camera.updateMatrixWorld()
  }
  get texture(){return this.target.texture}
  ready(key:string){return this.key===key&&this.face===6}
  // `render` returns false when the face is incomplete: draw it again later.
  update(key:string,render:(face:number,camera:T.PerspectiveCamera)=>boolean|void){
    // Fixed probes overwrite a single texture. Invalidate the old sky before
    // the first write, even if the weather reverts or a render throws.
    if(this.key!==key){this.key=key;this.face=0}
    const end=Math.min(6,this.face+2)
    for(;this.face<end;this.face++){
      // Generate mips only when all six faces share the same sky.
      this.texture.mipmapsAutoUpdate=this.face===5
      if(render(this.face,this.camera.children[this.face] as T.PerspectiveCamera)===false)return
    }
  }
}
