import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {arenaGrass,arenaPoint,arenaTilt} from '../arenaPlan.ts'
import {device} from '../deviceProfile.ts'
import {nameTags} from '../modes/tags.ts'
import type {Sight} from './mirror.ts'
import {arena,base,blocks,side,type Ball} from './rules.ts'

// The field on the arena's grass: inflatable bunkers, two bases, the flag, the
// paint in the air and the paint that stays. All of it is invented; the real
// stadium never had it. Toy colours on purpose: nothing here looks like an army.

/** Words on the stadium's own screen, in Ukrainian like every sign in the city. */
export const screen={homeName:'МАЛИНОВІ',awayName:'БІРЮЗОВІ',subtitle:'ПЕЙНТБОЛ'}
export const screenClock=(round:number,over:boolean)=>over?'КІНЕЦЬ':round+' РАУНД'
/** The paint of the two sides. */
export const paints=[0xe0125a,0x00b3bd] as const

const tint=(g:T.BufferGeometry,pick:(x:number,y:number,z:number)=>number)=>{
  const at=g.getAttribute('position'),ink=new Float32Array(at.count*3),c=new T.Color()
  for(let i=0;i<at.count;i++)c.set(pick(at.getX(i),at.getY(i),at.getZ(i))).toArray(ink,i*3)
  g.setAttribute('color',new T.BufferAttribute(ink,3))
  return g
}
const plain=(g:T.BufferGeometry)=>g.index?g.toNonIndexed():g
/** Air under vinyl: everything is a little fuller in the middle, with a seam round the foot and the top. */
function bunkers(){
  const sun=0xf6c12d,navy=0x24345f,cream=0xf4efe2
  return mergeGeometries(blocks.flatMap((b,i)=>{
    const wall=i%3===1?cream:sun,parts:T.BufferGeometry[]=[]
    if(b.round){
      const r=b.a,line=[[0,0],[r*.94,0],[r,.07],[r,b.h*.5],[r,b.h-.2],[r*.93,b.h-.07],[r*.72,b.h],[0,b.h+.015]].map(([x,y])=>new T.Vector2(x,y))
      parts.push(tint(plain(new T.LatheGeometry(line,28)),(_x,y)=>y<.3||y>b.h-.25?navy:wall))
      for(const y of [.3,b.h*.5,b.h-.25])parts.push(tint(plain(new T.TorusGeometry(r+.004,.014,6,28).rotateX(Math.PI/2).translate(0,y,0)),()=>navy))
    }else{
      const g=new RoundedBoxGeometry(b.a*2,b.h,b.b*2,4,Math.min(.17,b.a*.45,b.b*.45)).translate(0,b.h/2,0)
      parts.push(tint(plain(g),(_x,y)=>y<.16?navy:wall))
      // Seams across the long side, as if sewn from tubes.
      const long=b.a>b.b,size=long?b.a:b.b,n=Math.max(1,Math.round(size*2/.62))
      for(let k=1;k<n;k++){
        const at=-size+k*size*2/n,strap=new T.BoxGeometry(long?.028:b.a*2+.02,b.h-.12,long?b.b*2+.02:.028).translate(long?at:0,b.h/2,long?0:at)
        parts.push(tint(plain(strap),()=>navy))
      }
    }
    return parts.map(g=>{g.deleteAttribute('uv');return g.translate(b.u,0,b.v)})
  }))!
}
/** Lines, the two bases and the spot of the flag, flat on the grass. */
function ground(){
  const flat=(u:number,v:number,a:number,b:number,color:number)=>tint(plain(new T.PlaneGeometry(a*2,b*2).rotateX(-Math.PI/2).translate(u,0,v)),()=>color)
  const {half,side:w}=arena,white=0xf3f6f4
  const parts=[flat(-w,0,.06,half,white),flat(w,0,.06,half,white),flat(0,-half,w,.06,white),flat(0,half,w,.06,white),flat(0,0,w,.04,white),
    // Each base is a mat at the end its own side starts from.
    flat(0,-(base.v+half)/2,base.u,(half-base.v)/2-.1,paints[0]),flat(0,(base.v+half)/2,base.u,(half-base.v)/2-.1,paints[1]),
    tint(plain(new T.RingGeometry(.8,.95,40).rotateX(-Math.PI/2)),()=>white)]
  for(const g of parts)g.deleteAttribute('uv')
  return mergeGeometries(parts)!
}
/** Four splashes in one picture, white with soft drops round them. */
function splashes(){
  const size=Math.min(512,device.textureSize),canvas=document.createElement('canvas'),cell=size/2
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d')!
  let s=7
  const random=()=>(s=s*16807%2147483647)/2147483647
  g.fillStyle='#fff'
  for(let i=0;i<4;i++){
    const x=(i%2+.5)*cell,y=(Math.floor(i/2)+.5)*cell,n=11+i*2
    const blob=(u:number,v:number,r:number)=>{g.beginPath();g.arc(u,v,r,0,7);g.fill()}
    blob(x,y,cell*.17)
    for(let k=0;k<n;k++){
      const a=(k+random()*.8)/n*Math.PI*2,far=cell*(.17+random()*.2),r=cell*(.018+random()*.035)
      // A ray that thins out and ends in a drop.
      g.beginPath();g.moveTo(x+Math.cos(a+.24)*cell*.15,y+Math.sin(a+.24)*cell*.15)
      g.quadraticCurveTo(x+Math.cos(a)*far*.7,y+Math.sin(a)*far*.7,x+Math.cos(a)*far,y+Math.sin(a)*far)
      g.quadraticCurveTo(x+Math.cos(a)*far*.7,y+Math.sin(a)*far*.7,x+Math.cos(a-.24)*cell*.15,y+Math.sin(a-.24)*cell*.15);g.fill()
      blob(x+Math.cos(a)*far,y+Math.sin(a)*far,r)
      if(random()<.5)blob(x+Math.cos(a+.1)*far*1.18,y+Math.sin(a+.1)*far*1.18,r*.5)
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
/** The marker: a bright toy with a hopper on top. White parts take the colour of the side. */
function markerShape(){
  const white=0xffffff,dark=0x23262e,grey=0xb9c0c8,tube=(r:number,l:number,z:number,y:number,ink:number,to=r)=>tint(plain(new T.CylinderGeometry(to,r,l,12).rotateX(Math.PI/2).translate(0,y,z)),()=>ink)
  const box=(a:number,h:number,l:number,y:number,z:number,ink:number,tilt=0)=>tint(plain(new T.BoxGeometry(a,h,l).rotateX(tilt).translate(0,y,z)),()=>ink)
  const parts=[tube(.017,.36,.3,0,white),tube(.022,.05,.47,0,dark),box(.046,.07,.27,-.008,.02,white),box(.036,.11,.05,-.09,-.03,dark,.25),box(.034,.1,.04,-.08,.16,dark,-.1),
    tube(.038,.2,-.2,-.05,grey,.034),tint(plain(new T.SphereGeometry(.038,12,8).translate(0,-.05,-.3)),()=>grey),
    tint(plain(new T.SphereGeometry(.07,16,10).scale(.85,.75,1.35).translate(0,.1,.02)),()=>white),tint(plain(new T.CylinderGeometry(.02,.02,.05,10).translate(0,.045,.03)),()=>dark)]
  for(const g of parts)g.deleteAttribute('uv')
  return mergeGeometries(parts)!
}
/** The mask over the face, from the brow to the chin, with a dark lens. Everybody on the field wears one. */
function maskShape(){
  const shell=new T.SphereGeometry(1,20,14,0,Math.PI,.5,2.1).scale(.1,.135,.118),lens=new T.SphereGeometry(1,20,8,.32,Math.PI-.64,1.02,.55).scale(.106,.14,.126)
  const strap=new T.TorusGeometry(1,.1,6,24).rotateX(Math.PI/2).scale(.098,.12,.118).translate(0,.035,0)
  const parts=[tint(plain(shell),(_x,y)=>y<-.055?0x23262e:0xffffff),tint(plain(lens),()=>0x15171d),tint(plain(strap),()=>0x23262e)]
  for(const g of parts){g.deleteAttribute('uv');g.translate(0,1.668,.058)}
  return mergeGeometries(parts)!
}
const markerAt=new T.Matrix4().makeTranslation(-.068,1.42,.3)

const marks=device.mobile?140:360,drops=90,flying=48
type Drop={x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,team:0|1,left:number}
export type Splash={u:number,v:number,h:number,nu:number,nv:number,nh:number}
export function paintballScene(){
  const group=new T.Group()
  group.name='Paintball'
  const [x,z]=arenaPoint(0,0)
  // Inside the group x is u and z is v.
  group.position.set(x,arenaGrass,z);group.rotation.y=arenaTilt
  const all=new T.Sphere(new T.Vector3(),arena.half+arena.side),ink=paints.map(c=>new T.Color(c))
  const add=<M extends T.Mesh>(mesh:M,name:string)=>{mesh.name='Paintball '+name;group.add(mesh);return mesh}
  const many=(g:T.BufferGeometry,m:T.Material,n:number,name:string)=>{
    const mesh=add(new T.InstancedMesh(g,m,n),name)
    mesh.count=0;mesh.boundingSphere=all;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0,ink[0])
    return mesh
  }
  const vinyl=add(new T.Mesh(bunkers(),new T.MeshStandardMaterial({vertexColors:true,roughness:.34})),'bunkers')
  vinyl.castShadow=vinyl.receiveShadow=true
  const lines=add(new T.Mesh(ground(),new T.MeshStandardMaterial({vertexColors:true,roughness:.9,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),'ground')
  lines.position.y=.014;lines.receiveShadow=true
  const wet=new T.MeshStandardMaterial({map:splashes(),transparent:true,depthWrite:false,roughness:.22,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
  const sheet=new T.PlaneGeometry(1,1),tile=new T.InstancedBufferAttribute(new Float32Array(marks),1)
  sheet.setAttribute('tile',tile)
  wet.customProgramCacheKey=()=>'paintball-splash'
  wet.onBeforeCompile=s=>{
    s.vertexShader='attribute float tile;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=uv*.5+vec2(mod(tile,2.),floor(tile*.5+.1))*.5;')
  }
  const stains=many(sheet,wet,marks,'splashes'),wetBall=new T.MeshStandardMaterial({roughness:.2})
  const balls=many(new T.IcosahedronGeometry(1,1),wetBall,flying+drops,'balls')
  const gear=new T.MeshStandardMaterial({vertexColors:true,roughness:.4})
  const markers=many(markerShape(),gear,side*2,'markers'),masks=many(maskShape(),gear,side*2,'masks')
  // Paint on whoever was hit, three patches each.
  const patches=many(new T.IcosahedronGeometry(1,2),wetBall,side*6,'patches'),worn=new Map<number,T.Matrix4[]>()
  const pole=add(new T.Mesh(tint(new T.CylinderGeometry(.018,.022,1.9,8).translate(0,.95,0),()=>0xe9ecef),gear),'pole')
  const cloth=new T.PlaneGeometry(.78,.5,10,4).translate(.4,0,0),flag=add(new T.Mesh(cloth,new T.MeshStandardMaterial({color:0xfff3c4,roughness:.8,side:T.DoubleSide})),'flag')
  const still=cloth.getAttribute('position').clone()
  for(const mesh of [balls,markers,masks,patches])mesh.castShadow=false
  const tags=nameTags(group,side),m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),n=new T.Vector3(),face=new T.Vector3(0,0,1),spin=new T.Quaternion()
  const into=new T.Matrix4(),spray:Drop[]=[]
  group.updateMatrixWorld(true);into.copy(group.matrixWorld).invert()
  let next=0,time=0
  return {
    group,names:tags.show,
    /** What the figures carry and wear. */
    gear(i:number,hands:T.Matrix4,head:T.Matrix4,out:boolean){
      const color=ink[i<side?0:1]
      m.copy(into).multiply(head)
      masks.setMatrixAt(i,m);masks.setColorAt(i,color)
      m.copy(into).multiply(hands)
      for(const [k,at] of (worn.get(i)??[]).entries()){patches.setMatrixAt(i*3+k,new T.Matrix4().multiplyMatrices(m,at));patches.setColorAt(i*3+k,ink[i<side?1:0])}
      // Who is out holds the hands up, and nothing in them.
      if(out)m.makeScale(0,0,0);else m.multiply(markerAt)
      markers.setMatrixAt(i,m);markers.setColorAt(i,color)
      masks.count=markers.count=side*2;patches.count=side*6
      for(const mesh of [masks,markers,patches]){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true}
    },
    /** A new round: clean shirts. The paint on the bunkers stays. */
    wash(){worn.clear();for(let i=0;i<side*6;i++)patches.setMatrixAt(i,m.makeScale(0,0,0))},
    /** Paint on the body: `from` is where the ball came from, as an angle against the way he faces. */
    smear(i:number,h:number,from:number){
      worn.set(i,[0,1,2].map(k=>{
        const a=from+(k-1)*.5*(k?1:-1),y=Math.max(1.02,Math.min(1.5,h+(k-1)*.07)),r=.125
        return new T.Matrix4().compose(new T.Vector3(Math.sin(a)*(r+.045),y,Math.cos(a)*r),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a),new T.Vector3(.085-k*.018,.095-k*.02,.022))
      }))
    },
    stain(at:Splash,team:0|1){
      const i=next++%marks,size=(at.nh?.5:.36)*(.75+Math.random()*.6)
      n.set(at.nu,at.nh,at.nv)
      q.setFromUnitVectors(face,n).multiply(spin.setFromAxisAngle(face,Math.random()*6.28))
      stains.setMatrixAt(i,m.compose(p.set(at.u,at.h,at.v).addScaledVector(n,.012+i%7*.0006),q,s.set(size,size*(.85+Math.random()*.3),1)))
      stains.setColorAt(i,ink[team]);tile.setX(i,Math.floor(Math.random()*4))
      stains.count=Math.min(next,marks)
      stains.instanceMatrix.needsUpdate=tile.needsUpdate=stains.instanceColor!.needsUpdate=true
    },
    burst(at:Splash,team:0|1,amount:number){
      for(let i=0;i<amount;i++){
        if(spray.length>=drops)spray.shift()
        const a=Math.random()*Math.PI*2,v=.6+Math.random()*2.2
        spray.push({x:at.u,y:at.h,z:at.v,vx:Math.cos(a)*v+at.nu*2.4,vy:.6+Math.random()*2+at.nh*1.5,vz:Math.sin(a)*v+at.nv*2.4,size:.01+Math.random()*.02,team,left:.35+Math.random()*.35})
      }
    },
    draw(sight:Sight,air:readonly Ball[],dt:number){
      time+=dt
      let i=0
      for(const b of air){
        if(i>=flying)break
        // From the end of the barrel, a little aside of the body. Drawn long, as the eye sees something fast.
        const speed=Math.hypot(b.vu,b.vh,b.vv)
        if(b.age*speed<.75)continue
        q.setFromUnitVectors(face,n.set(b.vu,b.vh,b.vv).divideScalar(speed))
        balls.setMatrixAt(i,m.compose(p.set(b.u,b.h,b.v),q,s.set(.034,.034,.13)));balls.setColorAt(i++,ink[b.by<side?0:1])
      }
      for(let k=spray.length;k--;){
        const d=spray[k]
        d.left-=dt;d.vy-=9.81*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt
        if(d.left<=0||d.y<.01){spray[k]=spray.at(-1)!;spray.pop()}
      }
      q.identity()
      for(const d of spray){balls.setMatrixAt(i,m.compose(p.set(d.x,d.y,d.z),q,s.setScalar(d.size)));balls.setColorAt(i++,ink[d.team])}
      balls.count=i;balls.visible=i>0
      if(i)balls.instanceMatrix.needsUpdate=balls.instanceColor!.needsUpdate=true
      // The flag stands on its spot, or sticks up from the back of whoever carries it.
      const {flag:f}=sight,by=f.by>=0?sight.men[f.by]:undefined,yaw=by?.yaw??0
      pole.position.set(f.u-Math.sin(yaw)*(by?.25:0),by?(by.crouch?.15:.55):0,f.v-Math.cos(yaw)*(by?.25:0))
      flag.position.copy(pole.position);flag.position.y+=1.62
      flag.rotation.y=by?yaw+Math.PI/2:.6
      const at=cloth.getAttribute('position')
      for(let k=0;k<at.count;k++){const u=still.getX(k);at.setZ(k,Math.sin(u*7-time*6)*.09*u/.8);at.setY(k,still.getY(k)-.06*u*u)}
      at.needsUpdate=true;cloth.computeVertexNormals()
    },
    dispose(){
      group.removeFromParent();tags.dispose()
      group.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        o.geometry.dispose();(o.material as T.Material).dispose()
        if(o instanceof T.InstancedMesh)o.dispose()
      })
      wet.map!.dispose()
    }
  }
}
