import * as T from 'three'
import summerWear from '../assets/people.glb'
import winterWear from '../assets/people-winter.glb'
import {device} from './deviceProfile.ts'
import {figureShader} from './figure.ts'
import {crowdRoom} from './peerCrowd.ts'
import {rematrix,uploadFrom0} from './instanceTint.ts'
import {loadModel} from './models.ts'
import {winter} from './season.ts'
import {ownSnow} from './snowCover.ts'
import {overFlecks,scanCloth,type ClothMeans} from './scanCloth.ts'
import {turnOf,type ScanFace} from './scanFace.ts'
import {stockScans} from './playerScan.ts'
import {coatOf,hairOf,hatOf,trousersOf} from './wardrobe.ts'

// Passers-by scanned from real people (HSRD-100), fitted to Sam's skeleton by
// data/scan_people.mjs. They read the same poses as he does.
const realNear=9
const unit=1/8000

type RealLook={shirt:T.Color;legs:T.Color;hair:T.Color;female:boolean;rare:boolean;dyed:boolean;grey:boolean;trousers:boolean;hat:boolean;pack?:T.BufferGeometry}
const mix=(n:number)=>Math.imul(n^(n>>>15),0x2c1b3c6d)>>>0
type Pool={mesh:T.InstancedMesh;phases:T.InstancedBufferAttribute;slopes:T.InstancedBufferAttribute;gaze:T.InstancedBufferAttribute;dyes:T.InstancedBufferAttribute;crowns:T.InstancedBufferAttribute;room:T.Box3}

function headTurn(s:T.WebGLProgramParametersWithUniforms){
  // The whole head turns about the neck; the collar follows by its weights.
  s.vertexShader='attribute vec4 gaze;\n'+s.vertexShader
    .replace('#include <beginnormal_vertex>',`
      float turning=dot(skinWeight,step(abs(skinIndex-51.),vec4(.5)))+.45*dot(skinWeight,step(abs(skinIndex-50.),vec4(.5)));
      vec2 ahead=${turnOf};
      mat2 turn=mat2(mix(1.,ahead.y,turning),ahead.x*turning,-ahead.x*turning,mix(1.,ahead.y,turning));
      #include <beginnormal_vertex>
      objectNormal.xz=turn*objectNormal.xz;
    `)
    .replace('#include <begin_vertex>',`
      vec3 transformed=position*${unit};
      transformed.xz=turn*(transformed.xz-vec2(0.,.043))+vec2(0.,.043);
    `)
}

export function realPeople(group:T.Group,pose:(m:T.MeshStandardMaterial|T.MeshDepthMaterial)=>void){
  const kinds:{near:Pool;far:Pool;look:RealLook}[]=[]
  const spot=new T.Vector3()
  let ready=false
  // How many of each body stood near the camera last frame, those counted so
  // far in this one, and those just picked.
  const crowded=new Float32Array(32),about=new Float32Array(32),arrived=new Float32Array(32)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  const bend=(m:T.MeshStandardMaterial|T.MeshDepthMaterial,key:string)=>{
    pose(m)
    const skinned=m.onBeforeCompile
    m.customProgramCacheKey=()=>key
    m.onBeforeCompile=(s,renderer)=>{
      skinned.call(m,s,renderer)
      // These bodies have shoulders and waists of their own.
      s.vertexShader=s.vertexShader.replace(figureShader,'')
      headTurn(s)
      if(m===depth){
        s.vertexShader=s.vertexShader.replace('#include <skinbase_vertex>','#include <skinbase_vertex>\nfloat turning=0.;mat2 turn=mat2(1.);')
        return
      }
      scanCloth(s,m.userData as ClothMeans)
    }
  }
  bend(depth,'real-person-depth')
  void loadModel(winter?winterWear:summerWear).then(({scene})=>{
    const added:T.InstancedMesh[]=[]
    for(const node of scene.children){
      const pools:Pool[]=[]
      let look:RealLook|undefined
      node.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        const loaded=o.material as T.MeshStandardMaterial
        const {shirt,legs,hair,hat,sex,tags,face}=loaded.userData as {shirt:number[];legs:number[];hair:number[];hat:boolean;sex:string;tags:string[];face:ScanFace}
        look??={shirt:new T.Color(...shirt),legs:new T.Color(...legs),hair:new T.Color(...hair),female:sex==='female',
          rare:tags.includes('rare'),dyed:tags.includes('shirt')||tags.includes('coat'),grey:tags.includes('hair'),trousers:tags.includes('trousers'),hat}
        const map=loaded.map!
        map.anisotropy=Math.min(4,device.anisotropy)
        // The folds of a real jacket would catch snow in shreds. Both sides are
        // drawn: where a sleeve was cut from the coat one sees cloth, not the street.
        const m=ownSnow(new T.MeshStandardMaterial({map,roughness:.82,side:T.DoubleSide}))
        m.name='Real | '+node.name
        m.userData.shirtMean=.2126*shirt[0]+.7152*shirt[1]+.0722*shirt[2]
        m.userData.hairMean=.2126*hair[0]+.7152*hair[1]+.0722*hair[2]
        m.userData.legsMean=.2126*legs[0]+.7152*legs[1]+.0722*legs[2]
        // Read by the ?matchday fans, which dress the same scans.
        m.userData.look=look
        m.userData.face=face
        bend(m,'real-person')
        const g=new T.BufferGeometry()
        for(const [key,a] of Object.entries(o.geometry.attributes))g.setAttribute(key,a as T.BufferAttribute)
        g.setIndex(o.geometry.index)
        // The shape a rucksack is fitted to.
        if(tags.includes('pack'))look.pack??=g
        const pool=()=>new T.InstancedBufferAttribute(new Float32Array(4*crowdRoom),4).setUsage(T.DynamicDrawUsage)
        const phases=pool(),slopes=pool(),gaze=pool(),dyes=pool(),crowns=pool()
        g.setAttribute('stepPhase',phases);g.setAttribute('walkSlope',slopes);g.setAttribute('gaze',gaze);g.setAttribute('dye',dyes);g.setAttribute('crown',crowns)
        const mesh=new T.InstancedMesh(g,m,crowdRoom)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.customDepthMaterial=depth
        mesh.count=0
        mesh.visible=false
        mesh.castShadow=mesh.receiveShadow=true
        mesh.renderOrder=overFlecks
        mesh.boundingSphere=new T.Sphere()
        mesh.matrixAutoUpdate=false
        mesh.matrixWorldAutoUpdate=false
        pools.push({mesh,phases,slopes,gaze,dyes,crowns,room:new T.Box3()})
        added.push(mesh)
      })
      kinds.push({near:pools[0],far:pools[1],look:look!})
    }
    group.add(...added)
    stockScans(kinds.map(({near,look})=>({geometry:near.mesh.geometry,material:near.mesh.material as T.MeshStandardMaterial,look})))
    ready=true
  }).catch(error=>console.warn('Using Sam for every passer-by',error))
  return {
    get ready(){return ready},
    kind(seed:number,soft:boolean){
      const hash=mix(seed)
      let best=0,least=Infinity
      // Whoever is least about already, so that twins do not share a pavement.
      for(let i=0;i<kinds.length;i++){
        const at=(i+(hash>>>8))%kinds.length,{look}=kinds[at]
        if(look.female!==soft||look.rare!==(hash%29===0)||crowded[at]+arrived[at]>=least)continue
        least=crowded[at]+arrived[at];best=at
      }
      arrived[best]++
      return best
    },
    seen(kind:number,distance:number){about[kind]+=distance<60?1+Math.max(0,24-distance)/6:0},
    look(kind:number){return kinds[kind].look},
    /** The game's colour for the shirt or the jacket, if this person takes one. */
    wear(kind:number,seed:number,shirt:T.Color|undefined){return kinds[kind].look.dyed?winter?coatOf(seed):shirt:undefined},
    legs(kind:number,seed:number){return kinds[kind].look.trousers?trousersOf(seed):undefined},
    /** The colour of a knitted hat, or of grey hair. */
    hair(kind:number,seed:number){const {hat,grey}=kinds[kind].look;return hat?hatOf(seed):grey?hairOf(seed):undefined},
    start(){
      crowded.set(about);about.fill(0);arrived.fill(0)
      for(let i=0;i<kinds.length;i++){
        const {near,far}=kinds[i]
        near.mesh.count=0;near.room.makeEmpty()
        far.mesh.count=0;far.room.makeEmpty()
      }
    },
    add(kind:number,distance:number,root:T.Matrix4,t:number,blend:number,rest:number,swing:number,grade:T.Vector2,yaw:number,eyes:number,shirt:T.Color|undefined,hair:T.Color|undefined,legs:T.Color|undefined){
      const pool=distance<realNear?kinds[kind].near:kinds[kind].far,i=pool.mesh.count++
      rematrix(pool.mesh.instanceMatrix,i,root)
      pool.room.expandByPoint(spot.setFromMatrixPosition(root))
      pool.phases.setXYZW(i,t,blend,rest,swing)
      pool.slopes.setXYZW(i,grade.x,grade.y,legs?.r??0,legs?.g??0)
      pool.gaze.setXYZW(i,Math.sin(yaw)*eyes,Math.cos(yaw)*eyes,legs?.b??0,legs?1:0)
      pool.dyes.setXYZW(i,shirt?.r??0,shirt?.g??0,shirt?.b??0,shirt?1:0)
      pool.crowns.setXYZW(i,hair?.r??0,hair?.g??0,hair?.b??0,hair?1:0)
    },
    finish(){
      const flush=({mesh,phases,slopes,gaze,dyes,crowns,room}:Pool)=>{
        const n=mesh.count
        mesh.visible=n>0
        if(!n)return
        // Head to feet and a stride around everybody in this batch.
        room.getBoundingSphere(mesh.boundingSphere!).radius+=2.2
        uploadFrom0(mesh.instanceMatrix,n*16)
        uploadFrom0(phases,n*4);uploadFrom0(slopes,n*4);uploadFrom0(gaze,n*4)
        uploadFrom0(dyes,n*4);uploadFrom0(crowns,n*4)
      }
      for(let i=0;i<kinds.length;i++){flush(kinds[i].near);flush(kinds[i].far)}
    }
  }
}
