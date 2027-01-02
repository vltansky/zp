import {winter} from './season.ts'
import * as T from 'three'
import {birdShape,shapes,type BirdDetail,type Species} from './birdModel.ts'
import {carReach,Flock,personReach,Soarers,trafficThreat,type Bird,type Threat} from './birdFlight.ts'
import {birdPlan} from './birdPlan.ts'
import {rematrix,uploadFrom0} from './instanceTint.ts'
import {birdActive,takeoffs} from './localBirds.ts'
import {key,size,type World} from './geography.ts'
import {raining} from './wetness.ts'

// Mixes the three stored postures and beats the wings from the shoulder and
// the wrist. The depth material runs the same code, so shadows move too.
const postures=`
  attribute vec3 standing,standingNormal,pecking;
  attribute vec4 rig,pose;
  attribute vec2 arm;
  vec3 birdPlace,birdNormal;
  void birdPosture(){
    float open=pose.x,reach=arm.x+arm.y,side=sign(reach);
    vec3 p=position,n=normal;
    if(reach!=0.){
      float a=pose.y,b=pose.y+pose.w,inner=abs(arm.x),outer=abs(arm.y),turn=(outer>0.?b:a)*side;
      p.z+=side*(inner*cos(a)+outer*cos(b)-inner-outer);
      p.y+=inner*sin(a)+outer*sin(b);
      n.yz=vec2(n.y*cos(turn)+n.z*sin(turn),n.z*cos(turn)-n.y*sin(turn));
    }
    vec3 q=mix(standing,pecking,pose.z);
    // On foot pose.w is the step: the head thrusts forward and holds.
    q.x+=(rig.x*sin(pose.w*2.)*.011+rig.y*sin(pose.w)*.03*clamp(1.-standing.y/.08,0.,1.))*(1.-open);
    birdPlace=mix(q,p,open);
    birdNormal=normalize(mix(standingNormal,n,open)+vec3(0.,1e-4,0.));
  }
`
function posed(m:T.MeshStandardMaterial|T.MeshDepthMaterial,cacheKey:string){
  const lit=m instanceof T.MeshStandardMaterial
  m.onBeforeCompile=s=>{
    s.vertexShader=postures+(lit?'attribute vec4 coat;\nvarying vec4 birdCoat;\nvarying vec3 birdWing;\n':'')+s.vertexShader
    if(lit){
      s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','birdPosture();\nvec3 objectNormal=birdNormal;')
        .replace('#include <begin_vertex>',`vec3 transformed=birdPlace;
          birdCoat=vec4(coat.rgb,rig.z<0.?0.:coat.a);birdWing=vec3(rig.z,rig.w,pose.x);`)
      s.fragmentShader='varying vec4 birdCoat;\nvarying vec3 birdWing;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,birdCoat.rgb,birdCoat.a);
        float bars=smoothstep(.5,.56,birdWing.y)*(1.-smoothstep(.66,.72,birdWing.y))+smoothstep(.82,.88,birdWing.y);
        diffuseColor.rgb*=1.-.78*bars*clamp(birdWing.x,0.,1.)*(1.-.7*birdCoat.a);`)
    }else s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','birdPosture();\nvec3 transformed=birdPlace;')
      // The sun's depth bias is 5 cm (src/light.ts), half a pigeon. Move the
      // bird that much nearer to the light, or its shadow is lost.
      .replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z-=.00036;')
  }
  m.customProgramCacheKey=()=>cacheKey
  return m
}

// Birds that never land: how far off they show and how many parties at once.
const aloft=[{species:'gull',far:300,most:3},{species:'pigeon',far:230,most:1},{species:'swift',far:150,most:1}] as const

// Feral pigeons come in more than one colour: most are blue-grey, some dark,
// a few white or rusty. The last number is how much of the plumage it covers.
const coats:[upto:number,tone:number,amount:number][]=[[.62,0x808080,0],[.85,0x2c3038,.62],[.92,0xdedcd6,.9],[1,0x7a4a35,.6]]

type Pool={mesh:T.InstancedMesh;around:T.Box3;pose:T.InstancedBufferAttribute;coat:T.InstancedBufferAttribute;limit:number}
type Person={x:number;z:number;speed?:number;y?:number}
type Player=Person&{y:number;drive:boolean;side:number;belowStreet:boolean}
type Car={x:number;z:number;u:number;v:number;speed:number}
type Sky={hour:number;weather:string}

export class Birds{
  readonly group=new T.Group()
  readonly flocks=new Map<number,Flock>()
  readonly soarers=new Map<number,Soarers>()
  private readonly world:World
  private readonly plan:ReturnType<typeof birdPlan>
  private readonly pools=new Map<string,Pool>()
  private readonly poolList:Pool[]=[]
  private readonly speciesPools={} as Record<Species,{near?:Pool;far:Pool;nearRange:number}>
  private readonly threats:Threat[]=[]
  private readonly clear:(x:number,z:number,r:number)=>boolean
  private readonly mobile:boolean
  private clock=0;private look=0
  private x=NaN;private z=NaN;private hour=NaN
  private hadVisible=false
  constructor(world:World,blocked:(x:number,z:number,r:number)=>boolean,mobile=false){
    this.world=world;this.mobile=mobile;this.plan=birdPlan(world)
    this.clear=(x,z,r)=>!blocked(x,z,r)
    const feather=posed(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.72}),'bird')
    feather.name='Bird'
    const depth=posed(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),'bird-depth')
    const limits:Record<Species,[number,number]>={pigeon:[34,64],crow:[6,12],gull:[8,36],swift:[0,24]}
    const nearBase=mobile?9:15
    for(const species of Object.keys(shapes) as Species[]){
      let nearPool:Pool|undefined,farPool:Pool|undefined
      for(const [i,detail] of (['near','far'] as BirdDetail[]).entries()){
        const limit=limits[species][i]
        if(!limit)continue
        const g=birdShape(species,detail),four=()=>new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage)
        const pose=four(),coat=four(),mesh=new T.InstancedMesh(g,feather,limit)
        g.setAttribute('pose',pose);g.setAttribute('coat',coat)
        mesh.name=`bird-${species}-${detail}`
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.customDepthMaterial=depth
        mesh.boundingSphere=new T.Sphere();mesh.count=0;mesh.visible=false
        mesh.receiveShadow=true;mesh.castShadow=species!=='swift'
        mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
        const entry:Pool={mesh,around:new T.Box3(),pose,coat,limit}
        this.pools.set(species+detail,entry)
        this.poolList.push(entry)
        if(detail==='near')nearPool=entry
        else farPool=entry
        this.group.add(mesh)
      }
      this.speciesPools[species]={near:nearPool,far:farPool!,nearRange:nearBase*shapes[species].scale}
    }
    this.group.name='birds'
    this.group.matrixAutoUpdate=this.group.matrixWorldAutoUpdate=false
    this.group.updateMatrixWorld=function(force?:boolean){
      if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
    }
  }
  // The horn sends up everything within earshot.
  horn=({x,z}:{x:number;z:number})=>{
    for(const f of this.flocks.values())if(Math.hypot(f.perch.x-x,f.perch.z-z)<28)this.flush(f,{x,z})
  }
  private flush(f:Flock,from:{x:number;z:number}){
    if(f.startle(from))this.clap(f)
  }
  private clap(f:Flock){
    if(takeoffs.length>2)takeoffs.shift()
    takeoffs.push({x:f.perch.x,z:f.perch.z,count:f.birds.length})
  }
  // Who is about. After a cut they stand where they stand. While the player
  // moves, birds only arrive at the edge, where a pigeon is a few pixels.
  private gather(x:number,z:number,high:number,{hour,weather}:Sky,cut:boolean){
    const rain=raining(weather),day=birdActive(hour,false),share=(this.mobile?.6:1)*(rain?.5:1)
    const reach=high>45?0:this.mobile?52:78
    if(cut){this.flocks.clear();this.soarers.clear()}
    for(const [id,f] of this.flocks)if(Math.hypot(f.perch.x-x,f.perch.z-z)>(f.airborne?140:reach+14))this.flocks.delete(id)
    if(day&&reach){
      let count=0
      for(const f of this.flocks.values())count+=f.birds.length
      for(let i=Math.floor((x-reach)/size);i<=(x+reach)/size;i++)for(let j=Math.floor((z-reach)/size);j<=(z+reach)/size;j++)
        for(const [n,p] of this.plan.perchesIn(i,j).entries()){
          const id=key(i,j)*8+n,d=Math.hypot(p.x-x,p.z-z)
          if(d>reach||!cut&&d<reach-16||count>(this.mobile?26:64)||this.flocks.has(id)||!this.clear(p.x,p.z,.6))continue
          const flock=new Flock(this.world,p,this.clear,share)
          this.flocks.set(id,flock);count+=flock.birds.length
        }
    }
    const flying=birdActive(hour,rain)
    for(const {species,far,most} of aloft){
      // Swifts spend the winter in Africa.
      if(winter&&species==='swift')continue
      const reach=this.mobile?far*.7:far
      let have=0
      for(const [id,{loft}] of this.soarers)if(loft.species===species){
        if(Math.hypot(loft.x-x,loft.z-z)>reach+50)this.soarers.delete(id)
        else have++
      }
      if(flying)for(const loft of this.plan.loftsNear(species,x,z,reach)){
        const d=Math.hypot(loft.x-x,loft.z-z)
        if(have>=most||!cut&&d<reach*.6||this.soarers.has(loft.seed))continue
        this.soarers.set(loft.seed,new Soarers(loft,share));have++
      }
    }
  }
  frame(dt:number,cam:T.PerspectiveCamera,p:Player,cars:readonly Car[],people:readonly Person[],sky:Sky){
    if(p.belowStreet){this.draw(undefined);return}
    const eye=cam.position
    this.clock+=dt
    const cut=!(Math.abs(eye.x-this.x)+Math.abs(eye.z-this.z)<40&&Math.abs(sky.hour-this.hour)<.4)
    this.x=eye.x;this.z=eye.z;this.hour=sky.hour
    if((this.look-=dt)<=0||cut){
      this.look=.5
      this.gather(eye.x,eye.z,eye.y-this.world.height(eye.x,eye.z),sky,cut)
    }
    if(dt>0){
      if(this.flocks.size){
        const speed=Math.hypot(p.speed??0,p.side),pReach=p.drive?carReach(speed):personReach(speed)
        const threats=this.threats
        let playerAirChecked=false,playerNearGround=false
        for(const f of this.flocks.values()){
          const {x,z}=f.perch
          threats.length=0
          if(Math.abs(p.x-x)+Math.abs(p.z-z)<40){
            if(!playerAirChecked){playerNearGround=p.y<this.world.height(p.x,p.z)+12;playerAirChecked=true}
            if(playerNearGround)threats.push({x:p.x,z:p.z,reach:pReach})
          }
          for(let ci=0;ci<cars.length;ci++){
            const danger=trafficThreat(cars[ci],x,z)
            if(danger)threats.push(danger)
          }
          for(let wi=0;wi<people.length;wi++){
            const w=people[wi]
            if(Math.abs(w.x-x)+Math.abs(w.z-z)<7)threats.push({x:w.x,z:w.z,reach:.75})
          }
          const before=f.mode
          f.frame(dt,this.clock,threats)
          if(before!=='air'&&f.mode==='air')this.clap(f)
        }
      }
      for(const s of this.soarers.values())s.frame(dt)
    }
    this.draw(cam)
  }
  private showBird(b:Bird,cx:number,cy:number,cz:number,e8:number,e9:number,e10:number,edge:number){
    const dx=b.x-cx,dy=b.y-cy,dz=b.z-cz,d=Math.sqrt(dx*dx+dy*dy+dz*dz)
    // Out of the picture. From close by a shadow can still fall into it.
    if(d>8&&-(dx*e8+dy*e9+dz*e10)<d*edge)return
    const sp=this.speciesPools[b.species]
    const pool=sp.near&&d<sp.nearRange&&sp.near.mesh.count<sp.near.limit?sp.near:sp.far
    if(pool.mesh.count<pool.limit)this.write(pool,b)
  }
  private draw(cam:T.PerspectiveCamera|undefined){
    const hasBirds=this.flocks.size>0||this.soarers.size>0
    if(!hasBirds&&!this.hadVisible)return
    const list=this.poolList
    for(let i=0;i<list.length;i++){list[i].mesh.count=0;list[i].around.makeEmpty()}
    if(cam&&hasBirds){
      const e=cam.matrixWorld.elements,cx=cam.position.x,cy=cam.position.y,cz=cam.position.z
      const e8=e[8],e9=e[9],e10=e[10]
      const half=Math.tan(cam.fov*Math.PI/360),edge=.96/Math.hypot(1,half,half*cam.aspect)
      for(const f of this.flocks.values())for(let i=0;i<f.birds.length;i++)this.showBird(f.birds[i],cx,cy,cz,e8,e9,e10,edge)
      for(const s of this.soarers.values())for(let i=0;i<s.birds.length;i++)this.showBird(s.birds[i],cx,cy,cz,e8,e9,e10,edge)
    }
    let anyVisible=false
    for(let i=0;i<list.length;i++){
      const {mesh,around,pose,coat}=list[i]
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      anyVisible=true
      // Both the picture and the sun's map skip a flock outside of them.
      around.expandByScalar(.8).getBoundingSphere(mesh.boundingSphere!)
      uploadFrom0(mesh.instanceMatrix,mesh.count*16)
      uploadFrom0(pose,mesh.count*4);uploadFrom0(coat,mesh.count*4)
    }
    this.hadVisible=anyVisible
  }
  private write({mesh,around,pose,coat}:Pool,b:Bird){
    const i=mesh.count++
    around.expandByPoint(spot.set(b.x,b.y,b.z))
    // The model faces +X; the game's heading runs clockwise from north.
    turn.set(b.bank,Math.PI/2-b.yaw,b.pitch)
    place.makeRotationFromEuler(turn).scale(grown.setScalar(b.size)).setPosition(b.x,b.y,b.z)
    rematrix(mesh.instanceMatrix,i,place)
    pose.setXYZW(i,b.open,b.flap,b.peck,b.open>.5?b.hand:b.step)
    if(b.species==='pigeon'){
      const t=b.tone,c=t<=coats[0][0]?coats[0]:t<=coats[1][0]?coats[1]:t<=coats[2][0]?coats[2]:coats[3]
      paint.set(c[1]);coat.setXYZW(i,paint.r,paint.g,paint.b,c[2])
    }else coat.setXYZW(i,0,0,0,0)
  }
}
const turn=new T.Euler(0,0,0,'YZX'),place=new T.Matrix4(),grown=new T.Vector3(),spot=new T.Vector3(),paint=new T.Color()
