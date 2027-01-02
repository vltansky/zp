import {hasTitan,titan,titanStands} from './places/scenery/titan.ts'
import {glow,backlit,globeLight} from './lampGlow.ts'
import {loopMast,loopWire} from './places/scenery/kichkasLoop.ts'
import {gate,wheel,hasGrove} from './places/scenery/dubovyiPlan.ts'
import type {Swing} from './swing.ts'
import {flagCloth,flagDepth} from './flagCloth.ts'
import {recreationSites} from './labourRecreation.ts'
import {device} from './deviceProfile.ts'
import {handGeometry,boulevardHands} from './clockHands.ts'
import {registerBasin} from './poolMirror.ts'
import {drawPlayground} from './labourPlayground.ts'
import {gloryBeds} from './gloryPlan.ts'
import {miTwo} from './miTwo.ts'
import {labourGarden} from './labourGarden.ts'
import {bowlJets,domeJets,festivalJets,lifeJets,poliakJets,pondJets,upright} from './sprayPlan.ts'
import {mappedBasin} from './mappedBasin.ts'
import {fountainKind,mappedPool} from './basinPlan.ts'
import {festivalYaw} from './civicGardenPlan.ts'
import {festivalBasin,unionGarden} from './civicGardens.ts'
import {lifeFountain,lifeLevel} from './lifeFountain.ts'
import {monumentSites} from './monuments.ts'
import {genericMonumentSites} from './genericMonuments.ts'
import {fountainSpray,poolSurface} from './fountainSpray.ts'
import {bell,film,polishedGranite,sheet} from './fountainWater.ts'
import {bloom} from './flowerbeds.ts'
import {poolJets,promenadeBeds,alongBoulevard,boulevardLights,basinKind,clockAngle} from './boulevard.ts'
import {football} from './football.ts'
import {slavutychArena} from './slavutychArena.ts'
import {arenaCampus,arenaCentre} from './arenaPlan.ts'
import {gymnasiumFence} from './gymnasiumGrounds.ts'
import {pintaBasin} from './pintaBasin.ts'
import {buildAprilKiosk} from './aprilKiosk.ts'
import {embankment} from './embankment.ts'
import {aprilKiosk,pavedAtPoliak,basinRadius} from './aprilPlan.ts'
import * as T from 'three'
import {poliakBridge} from './poliakBridge.ts'
import {riverMasts} from './riverMasts.ts'
import {bankRise,wallTop,apronLength,balkaCentre,radius,depth,dishes,fountainAngle,jumpingCentre,roundGarden,medians,medianX,artFrames} from './labourParkPlan.ts'
import {LandmarkStream,landmarkBounds,type LandmarkWork} from './landmarkStream.ts'
import type {Area,Item,Point} from './types.ts'
import {playSites,playTrees} from './labourParkMemory.ts'
import {labourBeds} from './monumentPlan.ts'
import {gardenArcs,gardenCenter} from './civicGardenPlan.ts'
import {fields} from './footballPlan.ts'
import {at as schoolAt,campus,gymnasiumId} from './gymnasiumPlan.ts'
import {axis as damAxis} from './damba.ts'
import {riverMastSites} from './riverMastPlan.ts'
import {hasPoliakSpan,spanEast,spanPoint,spanWest} from './poliakSpan.ts'
import {bay,bridgePoint,parkFountain,terrace} from './parkPlan.ts'
import {centreRegions} from './centre/plan.ts'
import {cityDay} from './cityDay/mode.ts'
import {regions as fairRegions} from './cityDay/plan.ts'
import {railRegions} from './childRail/plan.ts'
import {oakPlace,oakRegions} from './oakGlade/plan.ts'
import {islandRegions} from './khortytsia/plans.ts'
import {trailBoards} from './khortytsiaTrailPlan.ts'
import {finish} from './startupWork.ts'
import {random,type World} from './geography.ts'
import {texture} from './surface.ts'
import grass from '../assets/grass_diffuse.png'
import hedge from '../assets/hedge_diffuse.png'
import plaster from '../assets/plaster_wall_diffuse.png'
import pavement from '../assets/pavement_diffuse.png'
import {uploadOnce} from './uploadOnce.ts'
import {still} from './still.ts'
import {scenes,ownsFountain} from './places/towns/scene.ts'
import {markCullBox} from './sceneCull.ts'

const tau=Math.PI*2,bit=new T.BoxGeometry(),rod=new T.CylinderGeometry(.5,.5,1,12)
const ball=new T.SphereGeometry(.5,10,6),needle=new T.ConeGeometry(.5,1,8)
const beam=new T.CylinderGeometry(.5,.5,1,7)
const mat=new T.MeshStandardMaterial({roughness:.69})
const wall=new T.MeshStandardMaterial({map:texture(plaster),roughness:.91})
const plant=new T.MeshStandardMaterial({map:texture(hedge),roughness:.87})
const stone=new T.MeshStandardMaterial({map:texture(pavement),roughness:.75})
const basinDrum=new T.CylinderGeometry(.5,.5,1,52)
// Chamfered coping stones are separated by radial seams over the drum.
const coping=new T.LatheGeometry([[.461,-.63],[.499,-.63],[.5,.21],[.498,.5],[.462,.5],[.46,.23],[.46,-.63]]
  .map(([r,h])=>new T.Vector2(r,h)),3,-Math.PI/52+.0012,tau/52-.0024)
const wetStone=new T.MeshStandardMaterial({roughness:.42,metalness:.04})
const water=new T.MeshStandardMaterial({roughness:.13,metalness:.17})
const up=new T.Vector3(0,1,0)
type Stamp=[T.Matrix4,T.Color]
const siteCell=128,siteSplit=16000,coalesceCell=128,coalesceTriLimit=8000
const frame=(x:number,y:number,z:number,yaw=0)=>new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z)

// Frozen landmark subtrees never move; skip Three's per-pass child recursion
// unless a caller explicitly passes force=true.
function skipStaticMatrixWorld(this:T.Object3D,force?:boolean){
  if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
}
function freezeSubtree(root:T.Object3D){
  still(root)
  root.traverse(o=>{o.matrixWorldAutoUpdate=false})
  root.updateMatrixWorld=skipStaticMatrixWorld
}
function isIdentityTransform(o:T.Object3D){
  return o.position.x===0&&o.position.y===0&&o.position.z===0&&
    o.scale.x===1&&o.scale.y===1&&o.scale.z===1&&
    o.quaternion.x===0&&o.quaternion.y===0&&o.quaternion.z===0&&o.quaternion.w===1
}
function mergeInstanced(a:T.InstancedMesh,b:T.InstancedMesh){
  const total=a.count+b.count
  const merged=new T.InstancedMesh(a.geometry,a.material,total)
  const dst=merged.instanceMatrix.array as Float32Array
  dst.set((a.instanceMatrix.array as Float32Array).subarray(0,a.count*16),0)
  dst.set((b.instanceMatrix.array as Float32Array).subarray(0,b.count*16),a.count*16)
  merged.instanceMatrix.needsUpdate=true
  if(a.instanceColor&&b.instanceColor){
    const colors=new Float32Array(total*3)
    colors.set((a.instanceColor.array as Float32Array).subarray(0,a.count*3),0)
    colors.set((b.instanceColor.array as Float32Array).subarray(0,b.count*3),a.count*3)
    merged.instanceColor=new T.InstancedBufferAttribute(colors,3)
    merged.instanceColor.needsUpdate=true
  }
  merged.castShadow=a.castShadow
  merged.receiveShadow=a.receiveShadow
  merged.frustumCulled=a.frustumCulled
  merged.renderOrder=a.renderOrder
  merged.customDepthMaterial=a.customDepthMaterial
  merged.customDistanceMaterial=a.customDistanceMaterial
  merged.computeBoundingSphere()
  merged.matrixAutoUpdate=false
  merged.matrixWorldAutoUpdate=false
  return merged
}

// Each site has separate bounds for frustum culling. Decorative parts share
// geometry, materials and one draw per combination even along the entire palisade.
export class Site {
  // Whoever moves the parts put from now on: a swing or a caged bird.
  swing?:Pick<Swing,'bind'>
  private moving?:Map<T.Matrix4,Pick<Swing,'bind'>>
  bins=new Map<T.Material,Map<T.BufferGeometry,Stamp[]>>()
  coating:T.Material=mat
  // Thin railings and small props skip the shadow pass.
  shadows=true
  // Caps how far parts are drawn. Long thin steel is under a pixel wide long
  // before its length says so.
  range=Infinity
  local=new T.Matrix4()
  at(x:number,y:number,z:number,yaw=0){this.local=frame(x,y,z,yaw)}
  put(x:number,y:number,z:number,sx:number,sy:number,sz:number,tint:number,
    geo:T.BufferGeometry=bit,m:T.Material=this.coating,yaw=0,q?:T.Quaternion){
    const tr=frame(x,y,z,yaw)
    if(q)tr.makeRotationFromQuaternion(q).setPosition(x,y,z)
    tr.scale(new T.Vector3(sx,sy,sz)).premultiply(this.local)
    if(!this.bins.has(m))this.bins.set(m,new Map())
    const bin=this.bins.get(m)!
    if(!bin.has(geo))bin.set(geo,[])
    if(this.swing)(this.moving??=new Map()).set(tr,this.swing)
    bin.get(geo)!.push([tr,new T.Color(tint)])
  }
  bar(x:number,y:number,z:number,x2:number,y2:number,z2:number,d:number,color:number,geo:T.BufferGeometry=rod){
    const delta=new T.Vector3(x2-x,y2-y,z2-z),len=delta.length()
    this.put((x+x2)/2,(y+y2)/2,(z+z2)/2,d,len,d,color,geo,this.coating,0,new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
  }
  finish(out:T.Group){finish(this.finishSteps(out))}
  *finishSteps(out:T.Group){
    for(const [m,bin] of this.bins)for(const [g,stamps] of bin){
      // A heavy bin spread along a boulevard or palisade has one bounding
      // sphere for the whole run and is never culled, not even by the sun.
      // Split it by ground cell so only nearby parts are drawn.
      // Compact squares stay one draw per bin.
      const tris=(g.index?g.index.count:g.attributes.position.count)/3
      const xs=stamps.map(s=>s[0].elements[12]),zs=stamps.map(s=>s[0].elements[14])
      const spread=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))
      const split=tris*stamps.length>siteSplit&&spread>2*siteCell
      const parts=new Map<string,Stamp[]>()
      for(const stamp of stamps){
        const e=stamp[0].elements
        const k=split?Math.floor(e[12]/siteCell)+','+Math.floor(e[14]/siteCell):''
        const part=parts.get(k)
        if(part)part.push(stamp)
        else parts.set(k,[stamp])
      }
      for(const part of parts.values()){
        const mesh=new T.InstancedMesh(g,m,part.length)
        part.forEach(([matrix,color],i)=>{this.moving?.get(matrix)?.bind(mesh,i,matrix);mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
        if(!g.boundingSphere)g.computeBoundingSphere()
        const size=2*g.boundingSphere!.radius*Math.max(...part.map(([matrix])=>matrix.getMaxScaleOnAxis()))
        // Sub-65 cm props are sub-texel in the sun shadow map; keep benches, poles, bollards, trees and buildings casting.
        mesh.castShadow=this.shadows&&size>=.65&&m!==water&&m!==poolSurface&&!m.userData.noShadow
        mesh.receiveShadow=!(m instanceof T.ShaderMaterial)
        if(m===flagCloth){
          // The shadow trails the cloth by a tick, so it must not fall on it.
          mesh.customDepthMaterial=flagDepth
          mesh.receiveShadow=false
        }
        mesh.computeBoundingSphere()
        // Drop small parts once they shrink below about two pixels. Phones have
        // half the viewport width so sub-1.2 m ornaments shrink below 2 px sooner.
        const {center,radius}=mesh.boundingSphere!
        const smallReach=size<1.2?Math.max(device.mobile?48:70,size*(device.mobile?360:550)):Math.max(90,size*700)
        const reach=Math.min(this.range,smallReach)+radius
        if(reach>1200)out.add(mesh)
        else{
          const lod=new T.LOD()
          lod.position.copy(center)
          mesh.position.copy(center).negate()
          lod.addLevel(mesh,0)
          lod.addLevel(new T.Object3D(),reach)
          out.add(lod)
        }
        yield
      }
    }
  }
}

const halo=new T.PlaneGeometry()

function dial(){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const g=c.getContext('2d')!
  g.fillStyle='#f4f2e9';g.fillRect(0,0,512,512)
  g.translate(256,256)
  g.fillStyle='#242428';g.textAlign='center';g.font='bold 78px Georgia'
  for(let i=0;i<60;i++){
    const a=i*tau/60
    if(i%15===0)g.fillText(String(i/5||12),185*Math.sin(a),-185*Math.cos(a)+24)
    else{
      g.save();g.rotate(a);g.fillRect(-2,-231,i%5?3:6,i%5?14:49);g.restore()
    }
  }
  g.beginPath();g.arc(0,0,14,0,tau);g.fill()
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace
  return backlit(new T.MeshStandardMaterial({map,roughness:.45,emissive:0xffe5bb}))
}

function heart(){
  const h=new T.Shape()
  h.moveTo(0,-.5)
  h.bezierCurveTo(-.17,-.29,-.52,-.14,-.52,.18)
  h.bezierCurveTo(-.52,.48,-.22,.63,0,.32)
  h.bezierCurveTo(.22,.63,.52,.48,.52,.18)
  h.bezierCurveTo(.52,-.14,.17,-.29,0,-.5)
  return new T.ExtrudeGeometry(h,{depth:1,bevelSegments:2,bevelSize:.008,bevelThickness:.01})
}

function clock(w:World,s:Site){
  const [x,z]=w.city.items.find(i=>i.type==='clock')!.p,y=w.height(x,z),angle=clockAngle
  const charcoal=0x433b39,ivory=0xfdfdf8
  s.at(x,y,z,angle)
  s.put(0,0,0,3.9,.47,3.9,0x827c76,bit,wall)
  s.put(0,3,0,.97,5.8,.97,0x8b765c,bit,wall)
  for(const side of [-1,1])for(const p of [-1,1])s.put(side*.46,3.02,p*.46,.29,5.9,.29,charcoal,bit,wall)
  const face=dial(),plane=new T.PlaneGeometry(),hands=handGeometry()
  for(let i=0;i<4;i++){
    s.at(x,y,z,angle+i*Math.PI/2)
    for(let j=0;j<48;j++){
      s.put(0,.464+j*.089,.53,.62,.079,.128,[0x7c624c,0x8c7456,0x9e8463][j%3],bit,wall)
    }
    for(const side of [-1,1]){
      s.put(.433*side,3,.61,.31,5.914,.102,0x493f41,bit,wall)
      s.put(.291*side,3,.638,.022,5.914,.108,0x746563)
      s.put(.194*side,4.579,.695,.045,.483,.051,0x443127)
    }
    s.put(0,5.314,.716,1.12,1.08,.248,0x352f30)
    s.put(0,5.314,.849,1.015,.996,.008,0x665859)
    s.put(0,5.314,.865,.914,.914,1,ivory,plane,face)
    s.put(0,5.314,.873,.56,.56,.56,0xffffff,hands,boulevardHands)
    s.put(.19,6.13,.19,.06,.76,.06,charcoal,rod)
  }
  s.at(x,y,z,angle)
  s.put(0,6.588,0,.696,.696,.696,0x393737,ball)
  // Low granite kerbs flank the reflecting tray behind the sign.
  for(const side of [-1,1]){
    s.put(side*1.03,.276,2.165,.173,.311,1.96,0xbcb4a8,bit,wall)
    s.put(0,.276,2.165+side*.908,2.21,.311,.161,0xbcb4a8,bit,wall)
  }
  s.put(0,.258,2.168,1.86,.025,1.68,0x506155,bit,water)
  for(let i=-8;i<=8;i++)if(Math.abs(i)>4){
    s.put(i*.72,-.12,1.15,.78,.95,2.52,0xbdb3a4,bit,wall)
    for(let j=0;j<3;j++){
      s.put(i*.72,.72,j*.71+.44,.82,1.01,.83,0xb2cc7d,ball,plant)
      s.put(i*.72,.933,j*.71+.44,.568,.819,.619,0xc3cb8a,ball,plant)
    }
  }
  // The freestanding letters are individual solids, including nested red hearts.
  s.put(0,-.10,3.6,5.86,1.12,.72,0x485463,bit,wall)
  const letter=(u:number,v:number,dx:number,dy:number,d=.26)=>s.put(u,v,3.6,dx,dy,d,ivory)
  letter(-2.31,1.32,.22,1.72)
  s.put(-2.31,1.32,3.743,.151,1.64,.019,0xd6cfc7)
  for(const h of [.54,2.09]){
    letter(-2.31,h,.61,.15)
    letter(1.05,h,.99,.15)
  }
  s.bar(.64,.61,3.6,1.46,2.02,3.6,.245,ivory,bit)
  s.bar(.64,.61,3.739,1.46,2.02,3.739,.161,0xd4d0ca,bit)
  const p=new T.Shape()
  p.moveTo(0,0);p.lineTo(0,1.72);p.lineTo(.51,1.72)
  p.bezierCurveTo(1.13,1.72,1.13,.77,.51,.77)
  p.lineTo(.2,.77);p.lineTo(.2,0);p.closePath()
  const hole=new T.Path()
  hole.moveTo(.2,.9);hole.lineTo(.47,.9)
  hole.bezierCurveTo(.84,.9,.84,1.59,.47,1.59)
  hole.lineTo(.2,1.59);hole.closePath()
  p.holes.push(hole)
  s.put(1.78,.46,3.47,1,1,1,ivory,new T.ExtrudeGeometry(p,{depth:.26,bevelSize:.012,bevelThickness:.02}))
  for(const u of [-2.31,1.39,.68,1.88]){
    letter(u,.485,.42,.077)
    letter(u,2.135,.42,.077)
  }
  const icon=heart()
  for(const [u,v,size,d,c] of [[-.68,1.49,2.14,3.45,ivory],[-.68,1.56,2.02,3.64,0xd51030],
      [-.68,1.53,1.40,3.7,ivory],[-.45,1.56,.65,3.79,0xcd0624],[-.99,1.47,.42,3.8,0xd90d2f],[-.99,1.47,.18,3.88,ivory]]){
    s.put(u,v,d,size,size,d===3.45?.23:.09,c,icon)
  }
  const shrub=random(431),foliage=new T.SphereGeometry(.5,7,5),petunia=new T.IcosahedronGeometry(.5,0)
  for(const side of [-1,1])for(const d of [18,31,41,55,85]){
    const [px,pz]=alongBoulevard(side<0?-9.65:10.15,d)
    s.at(px,w.height(px,pz),pz,angle)
    for(let k=0;k<6;k++){
      const h=.7+shrub()*.81
      s.put(shrub()*.74-.37,h*.34,shrub()*4-2,1.24,h,1.62,shrub()<.35?0x95ad65:0x7e9955,foliage,plant)
    }
  }
  // Pool-side planting continues along the narrowing apron. Keep these
  // soft beds outside the parallel footways and below sight lines.
  const annual=new T.PlaneGeometry()
  for(const [px,pz] of promenadeBeds){
    if(w.wet(px,pz)||w.wall(px,pz,1))continue
    s.at(px,w.height(px,pz),pz,angle)
    for(let j=0;j<9;j++){
      const z=(j-4)*.38
      s.put(0,.15,z,.86,.52,.69,j%2?0x627837:0x566c32,foliage,plant)
      s.put(.123*Math.sin(j*5),.368,z,.85,.47,1,j%3?0xde2245:0xffc47a,annual,bloom,j*1.3)
    }
  }
  const basket=new T.CylinderGeometry(.34,.18,.27,10),rnd=random(729)
  for(const [px,pz] of boulevardLights([x,z])){
    s.at(px,w.height(px,pz),pz,angle)
    s.put(0,2.21,0,.095,4.5,.095,0x4e3726,rod)
    s.put(0,.52,0,.22,1.05,.22,0x583724,rod)
    for(const dir of [-1,1]){
      s.bar(0,4.06,0,dir*.8,4.24,0,.045,0x51322b)
      s.put(dir*.8,4.43,0,.36,.36,.36,ivory,ball,globeLight)
      s.put(dir*.8,4.43,0,2,2,2,ivory,halo,glow)
      // The paired bowls sit on steel brackets below the globes.
      s.bar(0,2.95,0,dir*.51,3.15,0,.039,0x44362e)
      s.put(dir*.51,3.22,0,1,1,1,0xa75531,basket)
      s.put(dir*.51,3.35,0,.69,.062,.69,0xc87d48,rod)
      for(let k=0;k<22;k++){
        const a=tau*k/22,d=.19+rnd()*.16
        s.put(dir*.51+Math.cos(a)*d,3.4+rnd()*.18,Math.sin(a)*d,.2,.21,.17,
          rnd()<.45?0xcd205b:0x456335,petunia)
      }
    }
  }
}

function boulevardPools(w:World,out:T.Group,areas:Area[]){
  const s=new Site()
  const hearts=heart()
  for(const a of areas){
    const kind=basinKind(a)
    if(!kind)continue
    for(let i=0;i<a.p.length;i++){
      const [u,v]=a.p[i],[r,t]=a.p[(i+1)%a.p.length]
      s.bar(u,w.height(u,v)+.045,v,r,w.height(r,t)+.045,t,.196,0x514940,bit)
      s.bar(u,w.height(u,v)+.14,v,r,w.height(r,t)+.14,t,.088,0x887769,bit)
    }
    const u=a.p.reduce((sum,p)=>sum+p[0],0)/a.p.length,v=a.p.reduce((sum,p)=>sum+p[1],0)/a.p.length
    const y=w.height(u,v)
    s.at(u,y,v,clockAngle)
    const jets=poolJets(a)
    if(jets.length){
      // Each long pool follows local grade. Keep the waterline at the
      // nozzle, even when the ground slopes toward the river.
      s.at(0,0,0)
      for(const [x,z] of jets){
        const base=w.height(x,z)
        s.put(x,base+.044,z,.21,.115,.21,0x536359,rod)
        s.put(x,base+.112,z,.14,.045,.14,0xb1a78f,rod)
      }
      const floor=Math.min(...jets.map(p=>w.height(...p)))
      out.add(fountainSpray(u,floor,v,jets.map(([x,z])=>{
        const h=w.height(x,z)-floor
        return {...upright(x-u,z-v,h+.12,h+1.25),floor:h}
      })))
    }else if(kind==='hearts'){
      s.put(0,.15,0,1.38,.34,1.1,0x433e38,basinDrum)
      s.put(0,.36,0,2.26,.12,2.26,0xbdb2a8,bit,stone,Math.PI/4)
      s.bar(-.97,.43,-.46,.19,1.08,-.46,.064,0x897969)
      s.put(.19,1.08,-.46,.19,.19,.19,0xaa9686,ball)
      for(const side of [-1,1])s.put(side*.49,1.09,side*.15-.21,1.44,1.35,.34,0x5a4038,hearts)
    }else if(kind==='jet'){
      // The upright sphere sits behind the smaller pierced stone on the
      // approach from the river, leaving the water jet visible in silhouette.
      s.put(-.29,.47,-.55,1.19,1.19,1.19,0x796353,ball,water)
      s.put(0,.145,.36,.94,.63,.94,0x936450,ball,water)
      out.add(fountainSpray(u+.36*Math.sin(clockAngle),y+.14,v+.36*Math.cos(clockAngle)))
    }else{
      // Water welling from the crown runs down the ball as a film and
      // sheds a low bell into the pool.
      s.put(0,.13,0,1.7,.39,1.7,0x645345,ball,polishedGranite)
      s.put(0,.8,0,1.18,1.17,1.18,0x6e5a4b,ball,polishedGranite)
      s.put(0,.8,0,1.21,1.2,1.21,0x6a6a6a,film,sheet)
      out.add(fountainSpray(u,y,v,domeJets(1.42,.76)))
    }
    s.at(0,0,0)
  }
  s.finish(out)
}

function fountain(w:World,out:T.Group,reflections:T.Group,f:Item){
    const [x,z]=f.p,b=new Site()
    b.at(x,w.height(x,z),z)
    const kind=fountainKind(w.city,f)
    if(kind==='cascade')return
    if(kind==='festival'){
      const level=festivalBasin(b,w,x,z,poolSurface,polishedGranite,mappedPool(f))
      out.add(fountainSpray(x,level,z,festivalJets(),festivalYaw,false,true))
    }else if(kind==='life'){
      lifeFountain(b,poolSurface)
      out.add(fountainSpray(x,w.height(x,z)+lifeLevel,z,lifeJets(),0,false,true))
    }else if(kind==='pinta'){
      pintaBasin(b,x,w.height(x,z),z,stone,poolSurface,basinDrum)
    }else if(kind==='pond'){
      out.add(fountainSpray(x,w.height(x,z),z,pondJets(),0,false,true))
    }else if(kind==='mapped'){
      out.add(mappedBasin(b,w,f.p,mappedPool(f)!,stone,f.basin?.way))
    }else if(kind==='outlet'){
      out.add(fountainSpray(x,w.height(x,z),z,[upright(0,0,.06,3.1,2400)]))
    }else if(kind==='poliak'){
      // The near-side pavement rises 19 cm across the basin. Lift the
      // rim over the uphill edge while keeping the foot embedded below.
      b.at(x,w.height(x,z)+.14,z)
      const width=2*basinRadius
      b.put(0,-.263,0,width-.16,.81,width-.16,0x756b60,basinDrum,wall)
      b.put(0,.094,0,width-.073,.124,width-.073,0x766259,basinDrum,stone)
      b.put(0,.169,0,width-.017,.097,width-.017,0x6f5f53,basinDrum)
      for(let i=0;i<52;i++){
        const a=i*tau/52
        const col=[0x948375,0xa39484,0x94887b,0x9c8f80,0x877b71][(i*7)%5]
        b.put(0,.212,0,width,.075,width,col,coping,wetStone,a)
      }
      b.put(0,.238,0,width-.68,.031,width-.68,0x395957,basinDrum,poolSurface)
      b.put(0,.438,0,.37,.43,.37,0x53625a,rod)
      b.put(0,.746,0,.54,.219,.54,0x6f6557,rod)
      b.put(0,.883,0,.69,.07,.69,0x6c7769,rod)
      // A continuous column feeds each arc. Only the moving droplets leave
      // the nozzles, following the same gravity and scene clock as the city.
      const jets=poliakJets()
      for(const j of jets){
        const reach=Math.hypot(j.dx,j.dz)
        if(reach<2)continue
        const dx=j.dx/reach,dz=j.dz/reach
        b.bar(dx*.16,.806,dz*.16,dx*.225,.929,dz*.225,.044,0x938875,beam)
      }
      out.add(fountainSpray(x,w.height(x,z)+.394,z,jets,0,true))
    }else{
      b.put(0,.13,0,5.1,.43,5.1,0xaa9886,rod,wall)
      b.put(0,.35,0,4.66,.09,4.66,0x598582,rod,poolSurface)
      b.put(0,.86,0,.42,1.09,.42,0x867d69,rod)
      b.put(0,1.34,0,1.48,.19,1.48,0xb0a08d,rod)
      b.put(0,1.44,0,1.42,.012,1.42,0x527a80,rod,water)
      // Overflow from the upper dish, widening as it falls.
      b.put(0,.87,0,2.6,.95,2.6,0xffffff,bell,sheet)
      out.add(fountainSpray(x,w.height(x,z)+.395,z,bowlJets()))
    }
    registerBasin(reflections,b,poolSurface)
    b.finish(out)
}

function* plantGlory(w:World,boulevard:Site,beds:ReturnType<typeof gloryBeds>){
  const globe=new T.SphereGeometry(.19,8,6),flower=new T.OctahedronGeometry(.19)
  for(const {x,z,angle,length} of beds){
    const a=Math.cos(angle),b=Math.sin(angle)
    const place=(u:number,v:number)=>{
      const px=x+a*u+b*v,pz=z-b*u+a*v
      boulevard.at(px,w.ground(px,pz),pz,angle)
    }
    const rows=Math.ceil(length/.73),step=length/rows
    for(let i=0;i<rows;i++){
      const v=(i+.5)*step-length/2
      for(const sign of [-1,1]){
        place(sign*5.1,v)
        boulevard.put(0,.14,0,.48,.54,step+.025,0x40572d,bit,plant)
      }
      for(let j=-6;j<=6;j++){
        place(j*.74,v)
        const stripe=Math.abs(j-2*Math.sin(v*.39))<1.3
        boulevard.put(0,.053,0,.76,.19,step+.02,0x48612b,bit,plant)
        for(let k=0;k<3;k++)boulevard.put((k-1)*.21,.176,.21*Math.sin(i+j+k*4),.74,.50,.84,
          stripe?0xf5bb42:k===0?0xa92e35:0xd94343,flower)
      }
      if(i%4===3)yield
    }
    for(const side of [-1,1]){
      place(side*6.48,0)
      boulevard.put(0,1.96,0,.083,4.14,.083,0x535457,rod)
      boulevard.put(0,.32,0,.25,.79,.25,0x989997,rod)
      boulevard.put(0,4.19,0,1,1,1,0xf6f4de,globe,globeLight)
      boulevard.put(0,4.19,0,2,2,2,0xffffff,halo,glow)
    }
  }
}

export type RegisterLandmark=(name:string,points:Point[],margin:number,draw:(group:T.Group)=>void|Generator<void>)=>void

export function landmarks(w:World){
  const group=new T.Group(),work:LandmarkWork[]=[]
  group.name='landmarks'
  const coalesced=new T.Group()
  coalesced.name='landmarks-coalesced'
  group.add(coalesced)
  freezeSubtree(group)
  const objectIds=new WeakMap<object,number>()
  let nextId=1
  const idOf=(obj:object|null|undefined)=>{
    if(!obj)return 0
    let id=objectIds.get(obj)
    if(!id)objectIds.set(obj,id=nextId++)
    return id
  }
  const buckets=new Map<string,T.InstancedMesh>()
  const defaultBeforeRender=T.Object3D.prototype.onBeforeRender
  const coalesce=(root:T.Group)=>{
    const candidates:T.InstancedMesh[]=[]
    const collect=(node:T.Object3D)=>{
      if((node as T.LOD).isLOD||!isIdentityTransform(node))return
      for(const child of node.children){
        if((child as T.InstancedMesh).isInstancedMesh)candidates.push(child as T.InstancedMesh)
        else if((child as T.Group).isGroup)collect(child)
      }
    }
    collect(root)
    for(const mesh of candidates){
      if(mesh.name==='swing'||!mesh.visible||!mesh.count||Array.isArray(mesh.material)||!isIdentityTransform(mesh))continue
      if(mesh.onBeforeRender!==defaultBeforeRender||mesh.geometry.userData?.sway)continue
      if(!mesh.boundingSphere)mesh.computeBoundingSphere()
      const bs=mesh.boundingSphere
      if(!bs||bs.radius>coalesceCell)continue
      const pos=mesh.geometry.attributes.position
      if(!pos)continue
      const tris=(mesh.geometry.index?mesh.geometry.index.count:pos.count)/3
      if(tris*mesh.count>coalesceTriLimit)continue
      const cx=Math.floor(bs.center.x/coalesceCell),cz=Math.floor(bs.center.z/coalesceCell)
      const key=`${cx},${cz}|${idOf(mesh.geometry)}|${idOf(mesh.material)}|${mesh.castShadow?1:0}|${mesh.receiveShadow?1:0}|${mesh.frustumCulled?1:0}|${mesh.renderOrder}|${mesh.instanceColor?1:0}|${idOf(mesh.customDepthMaterial)}|${idOf(mesh.customDistanceMaterial)}`
      const existing=buckets.get(key)
      if(!existing){
        buckets.set(key,mesh)
        continue
      }
      if(tris*(existing.count+mesh.count)>coalesceTriLimit)continue
      const merged=mergeInstanced(existing,mesh)
      existing.removeFromParent()
      existing.dispose()
      mesh.removeFromParent()
      mesh.dispose()
      coalesced.add(merged)
      buckets.set(key,merged)
    }
  }
  const makeWork=(name:string,points:Point[],margin:number,draw:(group:T.Group)=>void|Generator<void>):LandmarkWork=>({
    bounds:landmarkBounds(points,margin),
    *build(){
      const out=new T.Group()
      out.name=name
      const steps=draw(out)
      if(steps)yield* steps
      if(out.children.length){
        coalesce(out)
        if(out.children.length){group.add(out);freezeSubtree(out);markCullBox(out)}
      }
    }
  })
  const add:RegisterLandmark=(name,points,margin,draw)=>{
    if(!points.length)return
    work.push(makeWork(name,points,margin,draw))
  }
  const stampWork=(name:string,points:Point[],margin:number,draw:(site:Site,out:T.Group)=>void|Generator<void>):LandmarkWork=>
    makeWork(name,points,margin,function*(out){
      const site=new Site(),steps=draw(site,out)
      if(steps)yield* steps
      else yield
      yield* site.finishSteps(out)
    })
  const stamp=(name:string,points:Point[],margin:number,draw:(site:Site,out:T.Group)=>void|Generator<void>)=>{
    if(!points.length)return
    work.push(stampWork(name,points,margin,draw))
  }
  const lazy=(points:Point[],margin:number,load:()=>Promise<LandmarkWork[]>)=>{
    if(!points.length)return
    work.push({bounds:landmarkBounds(points,margin),load})
  }
  const clockPoint=!w.city.town&&w.city.items.find(i=>i.type==='clock')?.p
  if(clockPoint)stamp('boulevard-clock',[clockPoint,...boulevardLights(clockPoint),...promenadeBeds],12,s=>clock(w,s))
  const glory=gloryBeds(w.city)
  stamp('glory-beds',glory.map(({x,z})=>[x,z]),Math.max(0,...glory.map(({length})=>length*.5))+10,s=>plantGlory(w,s,glory))
  for(const scene of scenes)stamp(scene.name,scene.points,scene.margin,(s,out)=>scene.draw(w,s,out))
  monumentSites(w,()=>new Site(),add)
  genericMonumentSites(w,()=>new Site(),add)
  const helicopters=w.city.items.filter(i=>i.type==='monument'&&i.name==='Мі-2').map(i=>i.p)
  add('mi-two',helicopters,18,out=>miTwo(w,new Site(),out))
  const upperPark=[jumpingCentre,roundGarden,...artFrames,...medians.flatMap(([a,b]):Point[]=>[[medianX,a],[medianX,b]]),
    ...labourBeds.map(({p}):Point=>[...p])]
  add('labour-garden',upperPark,18,out=>labourGarden(w,new Site(),out,plant))
  add('labour-playground',[...Object.values(playSites),...playTrees],20,out=>drawPlayground(w,new Site(),out))
  recreationSites(w,()=>new Site(),add)

  const pools=w.city.areas.filter(a=>basinKind(a))
  add('boulevard-pools',pools.flatMap(a=>a.p),7,out=>boulevardPools(w,out,pools))
  for(const item of w.city.items)if(item.type==='fountain'&&parkFountain(...item.p)!=='cascade'&&!ownsFountain(item.p)){
    add('fountain-'+item.p.join(','),[item.p,...(mappedPool(item)??[])],64,out=>fountain(w,out,group,item))
  }
  stamp('union-garden',[gardenCenter,...gardenArcs.flat()],10,s=>unionGarden(s,w,plant))
  if(w.city.campuses?.some(c=>c.id===arenaCampus))stamp('slavutych-arena',[arenaCentre],95,(s,out)=>slavutychArena(w,s,out))
  stamp('football-grounds',fields.map(({x,z})=>[x,z]),75,s=>football(s))
  if(w.city.buildings.some(b=>b.id===gymnasiumId))stamp('gymnasium-fence',[
    schoolAt(campus.west,campus.street),schoolAt(campus.east,campus.street),
    schoolAt(campus.west,campus.back),schoolAt(campus.east,campus.back)
  ],6,school=>{school.shadows=false;gymnasiumFence(w,school)})
  add('damba-embankment',[damAxis(4,0),damAxis(779,0)],35,out=>{out.add(embankment())})
  add('april-kiosk',[aprilKiosk.center],6,out=>{out.add(buildAprilKiosk(w.height))})
  add('river-mast-crossing',riverMastSites.flatMap(shore=>shore.map(({p})=>p)),20,out=>{out.add(...riverMasts(w))})
  if(hasPoliakSpan(w.city))add('poliak-bridge',[spanPoint(spanWest,0),spanPoint(spanEast,0)],24,out=>poliakBridge(w,new Site(),out))
  stamp('balka',[balkaCentre],20,s=>balka(w,s))
  const khortytsiaParts={bit,rod,beam,needle,wall}
  let khortytsiaChunk:Promise<typeof import('./khortytsia/index.ts')>|undefined
  const loadKhortytsia=()=>khortytsiaChunk??=import('./khortytsia/index.ts')
  const stockade=w.city.areas.find(a=>a.type==='palisade')?.p??[]
  const sichPoints:Point[]=[[-2603.96,-848.17],...stockade]
  lazy(sichPoints,120,async()=>{
    const {sich}=await loadKhortytsia()
    return [stampWork('sich',sichPoints,120,s=>sich(w,s,khortytsiaParts))]
  })
  const trailPoints=trailBoards.map(({p})=>p)
  lazy(trailPoints,8,async()=>{
    const {khortytsiaTrail}=await loadKhortytsia()
    return [stampWork('khortytsia-trail',trailPoints,8,s=>khortytsiaTrail(w,s))]
  })
  for(const region of islandRegions){
    lazy(region.points,region.margin,async()=>{
      const mod=await loadKhortytsia()
      return mod.islandRegionSites(region.id).map(site=>stampWork(site.name,site.points,site.margin,(s,out)=>site.draw(w,s,out)))
    })
  }
  let centreChunk:Promise<typeof import('./centre/index.ts')>|undefined
  for(const {id,points,margin} of centreRegions)lazy([...points],margin,async()=>{
    const {centreSites}=await (centreChunk??=import('./centre/index.ts'))
    return [stampWork(id,[...points],margin,(s,out)=>{s.range=700;centreSites[id](w,s,out)})]
  })
  if(cityDay)for(const {id,side,points,margin} of fairRegions)lazy(points,margin,async()=>{
    const {fair}=await import('./cityDay/index.ts')
    return [stampWork(id,points,margin,(s,out)=>{s.range=420;fair(w,s,out,side)})]
  })
  let railChunk:Promise<typeof import('./childRail/index.ts')>|undefined
  for(const {id,points,margin} of railRegions)lazy([...points],margin,async()=>{
    const {railSites}=await (railChunk??=import('./childRail/index.ts'))
    return [stampWork(id,[...points],margin,(s,out)=>{s.range=420;railSites[id](w,s,out)})]
  })
  let oakChunk:Promise<typeof import('./oakGlade/draw.ts')>|undefined
  if(w.city.places.some(p=>p.id===oakPlace.id))for(const {id,points,margin} of oakRegions)lazy([...points],margin,async()=>{
    const {oakSites}=await (oakChunk??=import('./oakGlade/draw.ts'))
    return [stampWork(id,[...points],margin,(s,out)=>oakSites[id](w,s,out))]
  })
  const loop=loopWire(w.city)
  stamp('kichkas-mast',loop,6,s=>loopMast(w,s,loop))
  if(hasTitan(w.city))stamp('titan',[titan],70,s=>titanStands((x,z)=>w.height(x,z),s))
  if(hasGrove(w.city)){
    lazy([gate],26,async()=>{
      const {drawGate}=await import('./places/scenery/dubovyiGate.ts')
      return [stampWork('dubovyi-gate',[gate],26,s=>drawGate(w,s))]
    })
    lazy([wheel],18,async()=>{
      const {drawWheel}=await import('./places/scenery/dubovyiWheel.ts')
      return [stampWork('dubovyi-wheel',[wheel],18,(s,out)=>drawWheel(w,s,out))]
    })
  }
  let parkDetailsChunk:Promise<typeof import('./parkDetails.ts')>|undefined
  const loadParkDetails=()=>parkDetailsChunk??=import('./parkDetails.ts')
  const rainbowPoints:Point[]=[terrace(0,-bay),terrace(0,6*bay)]
  lazy(rainbowPoints,45,async()=>{
    const {rainbow}=await loadParkDetails()
    return [stampWork('rainbow-cascade',rainbowPoints,45,(s,out)=>rainbow(w,s,out))]
  })
  const lake=w.city.areas.filter(a=>a.type==='water'&&a.p.some(([x,z])=>Math.hypot(x-570,z-1824)<50))
  const lakesidePoints:Point[]=[bridgePoint(0,0),...lake.flatMap(a=>a.p)]
  lazy(lakesidePoints,20,async()=>{
    const {lakeside}=await loadParkDetails()
    return [stampWork('lakeside',lakesidePoints,20,s=>lakeside(w,s))]
  })
  return {group,stream:new LandmarkStream(work)}
}

function* concrete(){
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/1536)
  canvas.width=Math.max(1,Math.round(1536*scale));canvas.height=Math.max(1,Math.round(256*scale))
  const ctx=canvas.getContext('2d')!,rnd=random(7943)
  if(scale<1)ctx.scale(canvas.width/1536,canvas.height/256)
  const bg=ctx.createLinearGradient(0,0,0,256)
  bg.addColorStop(0,'#827d61');bg.addColorStop(.47,'#95845c');bg.addColorStop(.86,'#47432c')
  ctx.fillStyle=bg;ctx.fillRect(0,0,1536,256)
  for(let i=0;i<3100;i++){
    const x=rnd()*1536,y=rnd()*245,r=1+rnd()*43
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,['#31382950','#baba9635','#4951145c','#9a612b45'][i%4])
    g.addColorStop(1,'#66735500');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
    if(i%128===127)yield
  }
  for(let i=0;i<1000;i++){
    ctx.fillStyle=i%3?'#282b261e':'#decab31c'
    ctx.fillRect(rnd()*1536,rnd()*96,1+rnd()*4,20+rnd()*141)
  }
  for(let i=0;i<15;i++){
    ctx.strokeStyle='#221e2366';ctx.lineWidth=1.2
    let x=i*109
    ctx.beginPath();ctx.moveTo(x,0)
    for(let y=0;y<250;y+=6){x+=rnd()*6-3;ctx.lineTo(x,y)}
    ctx.stroke()
  }
  // Faded, non-textual paint strokes use the colours of the retaining wall reference.
  ctx.lineJoin='round'
  for(const x of [342,972]){
    const path=new Path2D()
    path.moveTo(x,141)
    for(let i=0;i<(x<600?4:7);i++){
      const start=x+i*31
      path.bezierCurveTo(start+rnd()*63,47+rnd()*71,start-rnd()*47,147+rnd()*53,start+32,99+rnd()*43)
      path.lineTo(start+18+rnd()*36,77+rnd()*62)
    }
    for(const [stroke,width] of [[x<600?'#8a27288a':'#58374e9e',15],['#dbd4c28c',10],['#e5dbcc54',6]] as const){
      ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(path)
    }
  }
  for(let i=0;i<29000;i++){
    ctx.fillStyle=i%2?'#312f234f':'#c9c7af30'
    ctx.fillRect(rnd()*1536,rnd()*256,2,1)
    if(i%2048===2047)yield
  }
  const map=uploadOnce(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,side:T.DoubleSide,bumpMap:map,bumpScale:.13,roughness:.95})
}

function* balka(w:World,s:Site){
  const rnd=random(441),[x,z]=balkaCentre
  s.at(x,w.height(x,z),z,fountainAngle)
  const base=new T.CylinderGeometry(.5,.5,1,52),rock=new T.DodecahedronGeometry(.52),leaf=new T.OctahedronGeometry(.52)
  // A half-ellipse cut into the slope, with a straight, open front.
  const floor=new T.CylinderGeometry(1,1,1,54,1,false,Math.PI/2,Math.PI)
  s.put(0,-.25,0,radius,.66,depth,0x999486,floor,stone)
  s.put(0,-.25,apronLength/2,radius*2,.66,apronLength,0x999486,bit,stone)
  // Matching inner face, coping, outer face and grass bank. The latter
  // meets the terrain below grade so the seam stays buried on the slope.
  const lining=yield* concrete()
  const bank=new T.MeshStandardMaterial({map:texture(grass),roughness:1,side:T.DoubleSide})
  function strip(inner:number,outer:number,y0:(a:number)=>number,y1:(a:number)=>number,material:T.Material,tint:number){
    const g=new T.PlaneGeometry(1,1,54,1)
    const pos=g.getAttribute('position'),uv=g.getAttribute('uv')
    for(let i=0;i<pos.count;i++){
      const a=((i%55)/54-.5)*Math.PI,k=i<55?inner:outer
      const u=-radius*Math.sin(a)*k,v=-depth*Math.cos(a)*k
      pos.setXYZ(i,u,(i<55?y0:y1)(a),v)
      if(material===bank)uv.setXY(i,u/4,v/4)
    }
    g.computeVertexNormals()
    s.put(0,0,0,1,1,1,tint,g,material)
  }
  const bottom=()=>-.35
  strip(1.035,1,wallTop,bottom,lining,0xffffff)
  strip(1.035,1.075,wallTop,wallTop,lining,0xb8b099)
  strip(1.075,1.075,wallTop,bottom,lining,0xa99984)
  strip(1.04,1.46,bankRise,()=>-.24,bank,0x90965f)
  for(let i=-13;i<=13;i++){
    const a=i*Math.PI/27,h=wallTop(a)
    const u=-radius*Math.sin(a),v=-depth*Math.cos(a)
    if(i%3===0&&i<6){
      s.put(u*.992,h-.49,v*.992,.83,.54,.86,0x897f6b,rock,wall,a)
      s.put(u*.953,h-.56,v*.953,.39,.2,.34,0x372921,rock,wall,a)
    }
  }
  for(const side of [-1,1]){
    const wing=new T.BoxGeometry(),p=wing.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i)
      p.setY(i,p.getY(i)<0?-.35:z>0?.1:wallTop(-side*Math.PI/2))
    }
    wing.computeVertexNormals()
    s.put(side*(radius+.36),0,apronLength/2,.8,1,apronLength,0xada48f,wing,lining)
  }
  const dish=new T.LatheGeometry([[.01,0],[.32,.02],[1.1,.12],[1.47,.33],[1.47,.44],[1.32,.43],[1.18,.29],[.72,.21],[.01,.2]].map(([a,b])=>new T.Vector2(a,b)),32)
  const concreteBowl=lining
  for(const [u,h,v] of dishes){
    s.put(u,h*.5+.12,v,.86,h+.22,.86,0x8a876c,rod,wall)
    s.put(u,h+.12,v,1,1,1,0xa3a07c,dish,concreteBowl)
    s.put(u,h+.389,v,2.268,.022,2.268,0x4a4a31,base,water)
    s.put(u,h+.496,v,.126,.265,.126,0x67432d,rod)
    for(let j=0;j<59;j++){
      const a=rnd()*tau,r=.93*rnd()
      s.put(u+Math.cos(a)*r,h+.395,v+Math.sin(a)*r,.087,.042,.129,j%3?0x897247:0x776346,rock,wall,a)
    }
  }
  for(let i=0;i<9;i++)s.put(.055*i-.22,.102,3.38,.042,.025,.47,0x413e38)
  for(const [u,h,v] of dishes){
    for(let i=0;i<72;i++){
      const a=i*tau/72
      s.put(u+Math.sin(a)*1.394,h+.553,v+Math.cos(a)*1.394,.148,.026+rnd()*.044,.14,
        [0x838069,0x736b53,0x96937d,0x93876e][i%4],rock,wall,a)
      if(i%4===0)s.put(u+Math.sin(a)*1.24,h+.418,v+Math.cos(a)*1.24,.22,.069,.15,0x72612e,rock,wall,a)
    }
  }
  // Fallen leaves and moss darken the outside of the basin.
  for(let i=0;i<1480;i++){
    const a=rnd()*Math.PI-Math.PI/2,r=.98-rnd()**2*.17
    s.put(-radius*r*Math.sin(a),.1+rnd()*.046,-depth*r*Math.cos(a),.11+rnd()*.21,.037,.106+rnd()*.094,
      [0xa06133,0x754325,0x9f723a,0x623e27,0x987945][i%5],leaf,wall,rnd()*tau)
  }
  for(let i=0;i<510;i++){
    const a=rnd()*tau,d=5.4-Math.pow(rnd(),3)*5
    s.put(Math.sin(a)*d,.091,Math.cos(a)*d,.11+rnd()*.11,.016,.062+rnd()*.06,rnd()>.47?0xaf8450:0x69503d,leaf,wall,rnd()*tau)
  }
}
