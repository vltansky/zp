import {plantingPixels} from './plantingPixels.ts'
import {vergePlants} from './vergePlants.ts'
import {vergeSpecies} from './herbaceous.ts'
import * as T from 'three'
import {key,size} from './geography.ts'
import type {District} from './stream.ts'
import {bladeCluster,coverAt,capacity,groundNoise,reach,lawnPoints,sodCapacity,sodReach,terrainStep,terrainY,turfPatch} from './lawnField.ts'
import {device} from './deviceProfile.ts'
import {aerial} from './aerial.ts'
import {upright} from './foliage.ts'
import {uploadFrom0} from './instanceTint.ts'

// The same circle as 'lawn' in surface.ts.
function campusLawn(x:number,z:number){
  const t=Math.min(1,Math.max(0,(Math.hypot(x+3170,z+2391)-18)/8))
  return 1-t*t*(3-2*t)
}

function skipStaticMatrixWorld(this:T.Object3D,force?:boolean){
  if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
}

// Phones keep the sparse clumps. A computer draws turf in two rings.
const rich=!device.mobile,far=rich?sodReach:reach,room=rich?sodCapacity:capacity

// Clumps shrink between 4 and 7.6 m. Turf of the first ring (up to .4 m wide)
// hands over to the larger sods, which end at 15.5 m. Every plant shifts its
// own distances, so no ring shows on the lawn.
const clumpFade='transformed.y*=1.-smoothstep(3.8,7.6,range);'
const turfFade=`
      float shy=fract(dot(instanceMatrix[3].xz,vec2(3.71,5.93)));
      float sod=step(.5,length(instanceMatrix[0].xyz));
      float grown=mix(1.-smoothstep(4.6,7.6,range+1.6*shy),smoothstep(4.,6.6,range+1.4*shy)*(1.-smoothstep(9.,15.5,range+3.*shy)),sod);
      transformed*=vec3(min(1.,3.*grown),grown,min(1.,3.*grown));`

function blades(){
  const {positions,colors,indices}=rich?turfPatch():bladeCluster()
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  m.customProgramCacheKey=()=>rich?'lawn-turf':'lawn-clump'
  m.onBeforeCompile=(shader,renderer)=>{
    upright(shader,renderer)
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float range=distance(cameraPosition.xz,instanceMatrix[3].xz);
      ${rich?turfFade:clumpFade}`)
  }
  return {geometry,m}
}

type Ground=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
type Sample={pixels:Uint8Array;stone?: (i:number)=>number;y:(i:number)=>number}
const rate=4,span=(size+2)*rate
const cache=new WeakMap<Ground,Sample>()
function sample(ground:Ground){
  const cached=cache.get(ground)
  if(cached)return cached
  const pixels=plantingPixels(ground.material.map!.image as HTMLCanvasElement)
  if(pixels.length!==span*span)throw Error('Unexpected near terrain resolution')
  const p=ground.geometry.getAttribute('position')
  const pos=p.array,stride=p.itemSize
  const rock=ground.geometry.getAttribute('mineral')
  const value={pixels,stone:rock?(i:number)=>rock.getX(i):undefined,y:(i:number)=>pos[i*stride+1]}
  cache.set(ground,value)
  return value
}

export function lawns(district:District){
  const edge=vergePlants(district.world)
  const template=blades()
  const mesh=new T.InstancedMesh(template.geometry,template.m,room)
  mesh.name='lawn'
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(room*3),3)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  mesh.updateMatrixWorld=skipStaticMatrixWorld
  edge.group.matrixAutoUpdate=edge.group.matrixWorldAutoUpdate=false
  edge.group.updateMatrixWorld=skipStaticMatrixWorld
  const drawnMatrices=mesh.instanceMatrix.array as Float32Array
  const drawnColors=mesh.instanceColor.array as Float32Array
  // Turf is planted all round the camera, but only what the view can hold goes
  // to the GPU: about four plants in ten.
  const matrices=rich?new Float32Array(room*16):drawnMatrices
  const colors=rich?new Float32Array(room*3):drawnColors
  const {width,height,data:buffer}=aerial.image
  if(!(buffer instanceof Uint8Array))throw Error("Vegetation must load before the lawn field")
  const data=buffer
  const reach2=reach*reach,cols=size/terrainStep
  let lastX=Infinity,lastZ=Infinity
  const owners=new Map<number,Ground>()
  const sources=new Map<number,Sample>()
  let curCx=0,curCz=0,count=0,lastTileId=NaN,lastTile:Sample|undefined
  function plant(x:number,z:number,seed:number){
    // The anchor is at most sqrt(8) metres away. Cull outside the
    // 7.6 m fade plus that margin without popping on the next square.
    const dx0=x-curCx,dz0=z-curCz
    if(dx0*dx0+dz0*dz0>reach2)return
    const i=Math.floor(x/size),j=Math.floor(z/size),tileId=key(i,j)
    if(tileId!==lastTileId){lastTileId=tileId;lastTile=sources.get(tileId)}
    const tile=lastTile
    if(!tile)return
    const u=x-i*size,v=z-j*size
    if(tile.stone&&terrainY(u,v,cols,tile.stone)>.68)return
    const at=(Math.floor((v+1)*rate)*span+Math.floor((u+1)*rate))
    if(!tile.pixels[at]||!tile.pixels[at-1]||!tile.pixels[at+1]||!tile.pixels[at-span]||!tile.pixels[at+span])return
    const herb=vergeSpecies(tile.pixels,at,span,seed)
    if(herb)edge.add(herb,x,terrainY(u,v,cols,tile.y),z,seed)
    const green=coverAt(data,width,height,(x+4114)/11445,1-(z+3336)/10563)
    const strength=tile.pixels[at]/255
    // Separate acceptance from rotation and height. Sharing their bits
    // made all the surviving stems on a dry verge lean the same way.
    const word=Math.imul(seed^0x713f,0x7feb352d)
    const form=(word^(word>>>16))>>>0
    const patch=.87+.20*Math.sin(x*2.14+z*.62+Math.sin(z*1.28))+.16*Math.cos(z*3.18-x)
    if((seed&255)>255*strength*(.23+.76*green)*patch)return
    const angle=(form&255)*.02454
    const h=(.045+.109*((form>>>8)&255)/255)*(.72+.69*green)*patch
    const w=.31+.19*((form>>>16)&255)/255
    const dx=w*Math.cos(angle),dz=w*Math.sin(angle)
    const y=terrainY(u,v,cols,tile.y)
    const o=count<<4
    matrices[o]=dx;matrices[o+1]=0;matrices[o+2]=-dz;matrices[o+3]=0
    matrices[o+4]=0;matrices[o+5]=h;matrices[o+6]=0;matrices[o+7]=0
    matrices[o+8]=dz;matrices[o+9]=0;matrices[o+10]=dx;matrices[o+11]=0
    matrices[o+12]=x;matrices[o+13]=y-.012;matrices[o+14]=z;matrices[o+15]=1
    const gain=.67+.53*(form>>>24)/255
    const c=count*3
    colors[c]=gain*(1.1-.34*green)
    colors[c+1]=gain*(.78+.24*green)
    colors[c+2]=gain*.84
    count++
  }
  // Colour of the soil under a plant, as lawnDetail paints it: straw, green
  // clumps a step across and grey dust.
  function sow(x:number,z:number,seed:number,sod:boolean){
    const dx0=x-curCx,dz0=z-curCz
    if(dx0*dx0+dz0*dz0>(sod?sodReach*sodReach:reach2))return
    const i=Math.floor(x/size),j=Math.floor(z/size),tileId=key(i,j)
    if(tileId!==lastTileId){lastTileId=tileId;lastTile=sources.get(tileId)}
    const tile=lastTile
    if(!tile)return
    const u=x-i*size,v=z-j*size
    if(tile.stone&&terrainY(u,v,cols,tile.stone)>.68)return
    const at=(Math.floor((v+1)*rate)*span+Math.floor((u+1)*rate)),px=tile.pixels
    if(!px[at])return
    const rim=!px[at-1]||!px[at+1]||!px[at-span]||!px[at+span]
    // A sod is wider than its cell. Keep it clear of the paving.
    if(sod&&rim)return
    if(!sod&&!rim){
      const herb=vergeSpecies(px,at,span,seed)
      if(herb)edge.add(herb,x,terrainY(u,v,cols,tile.y),z,seed)
    }
    const green=coverAt(data,width,height,(x+4114)/11445,1-(z+3336)/10563)
    const word=Math.imul(seed^0x713f,0x7feb352d),form=(word^(word>>>16))>>>0
    const bare=groundNoise(x*.58+23,z*.58+23)*.7+groundNoise(x*2.9,z*2.9)*.3
    const thin=Math.min(1,Math.max(0,(bare-.47)*7))*(1.2-.7*green)*(1-campusLawn(x,z))
    if((seed&255)>255*(rim?1.1:.97+.2*green)-240*thin)return
    const clump=groundNoise(x*1.35,z*1.35)*.6+groundNoise(x*3.7+11,z*3.7+11)*.4+(groundNoise(x*.21+17,z*.21+17)-.5)*.55
    const lush=Math.min(1,Math.max(0,(clump-.42)/.22))*.75+.5*(green-.35)
    // The institute's tended lawn is painted bright by hand in the shader.
    const tended=campusLawn(x,z)
    const fresh=Math.max(tended,Math.min(1,Math.max(0,lush)))
    // The mower misses the last hand's breadth beside a kerb.
    const h=(.042+.062*((form>>>8)&255)/255)*(.7+.85*fresh)*(.75+.5*green)*(rim?1.35:1)*(1-.45*Math.min(1,thin))
    const w=(sod?.62+.2*((form>>>16)&255)/255:.3+.09*((form>>>16)&255)/255)
    const angle=(form&255)*.02454,dx=w*Math.cos(angle),dz=w*Math.sin(angle)
    const o=count<<4
    matrices[o]=dx;matrices[o+1]=0;matrices[o+2]=-dz;matrices[o+3]=0
    matrices[o+4]=0;matrices[o+5]=sod?h*1.15:h;matrices[o+6]=0;matrices[o+7]=0
    matrices[o+8]=dz;matrices[o+9]=0;matrices[o+10]=dx;matrices[o+11]=0
    matrices[o+12]=x;matrices[o+13]=terrainY(u,v,cols,tile.y)-.006;matrices[o+14]=z;matrices[o+15]=1
    const gain=.8+.42*(form>>>24)/255,c=count*3
    colors[c]=gain*(.17-.085*fresh+.03*tended)
    colors[c+1]=gain*(.143-.005*fresh+.05*tended)
    colors[c+2]=gain*(.062-.032*fresh)
    count++
  }
  const inner=(x:number,z:number,seed:number)=>sow(x,z,seed,false)
  const outer=(x:number,z:number,seed:number)=>sow(x,z,seed,true)

  // Refill the drawn buffers after a quarter of a metre or four degrees. The
  // margins below cover more than that, so nothing is missing at the borders.
  const eye=new T.Vector3(Infinity,0,0),gaze=new T.Vector3(),look=new T.Vector3()
  const projection=new T.Matrix4(),frustum=new T.Frustum(),inverse=new T.Matrix4()
  let lens=0
  function select(view:T.PerspectiveCamera,force:boolean){
    view.getWorldDirection(look)
    if(!force&&eye.distanceToSquared(view.position)<.0625&&look.dot(gaze)>.9975&&lens===view.fov*view.aspect)return
    eye.copy(view.position);gaze.copy(look);lens=view.fov*view.aspect
    // getWorldDirection has just brought matrixWorld up to date.
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix,inverse.copy(view.matrixWorld).invert()))
    const planes=frustum.planes
    let n=0
    for(let k=0;k<count;k++){
      const o=k<<4,x=matrices[o+12],y=matrices[o+13],z=matrices[o+14]
      const slack=-.9-.075*Math.hypot(x-eye.x,z-eye.z)
      // From a helicopter the drawn soil is enough.
      let seen=eye.y-y<18
      for(let p=0;p<4&&seen;p++){
        const {normal,constant}=planes[p]
        seen=normal.x*x+normal.y*y+normal.z*z+constant>slack
      }
      if(!seen)continue
      const to=n<<4
      for(let t=0;t<16;t++)drawnMatrices[to+t]=matrices[o+t]
      drawnColors[n*3]=colors[k*3];drawnColors[n*3+1]=colors[k*3+1];drawnColors[n*3+2]=colors[k*3+2]
      n++
    }
    show(n)
  }
  function show(n:number){
    mesh.count=n
    mesh.visible=n>0
    if(n){
      uploadFrom0(mesh.instanceMatrix,n*16)
      uploadFrom0(mesh.instanceColor!,n*3)
      // Everything stands within one square of the eye. Going over each plant
      // on every turn of the head would cost more than the selection itself.
      if(rich)(mesh.boundingSphere??=new T.Sphere()).set(eye,sodReach+4)
      else mesh.computeBoundingSphere()
    }
  }
  function frame(view:T.PerspectiveCamera){
    const changed=replant(view.position)
    if(rich)select(view,changed)
    else if(changed)show(count)
  }
  function replant(camera:T.Vector3){
    const cx=4*Math.floor(camera.x/4)+2,cz=4*Math.floor(camera.z/4)+2
    let changed=cx!==lastX||cz!==lastZ
    if(changed)owners.clear()
    const i0=Math.floor((cx-far)/size),i1=Math.floor((cx+far)/size)
    const j0=Math.floor((cz-far)/size),j1=Math.floor((cz+far)/size)
    for(let i=i0;i<=i1;i++){
      for(let j=j0;j<=j1;j++){
        const id=key(i,j),page=district.pages.get(id)
        const ground=page?.lod===0?page.ground:undefined
        if(owners.get(id)===ground)continue
        changed=true
        if(ground)owners.set(id,ground)
        else owners.delete(id)
      }
    }
    if(!changed)return false
    lastX=cx;lastZ=cz
    edge.reset(cx,cz)
    sources.clear()
    for(const [id,ground] of owners)sources.set(id,sample(ground))
    curCx=cx;curCz=cz;count=0;lastTileId=NaN;lastTile=undefined
    if(rich){
      lawnPoints(cx,cz,inner)
      lawnPoints(cx,cz,outer,sodReach,2)
    }else lawnPoints(cx,cz,plant)
    edge.finish()
    return true
  }
  return {mesh:edge.group.add(mesh),frame}
}
