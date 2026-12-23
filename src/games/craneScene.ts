import * as T from 'three'
import {random} from '../geography.ts'
import {barge,bins,box,crane,heap,pile,quay,water,type Crane} from './crane.ts'
import {Kit,discard,patch,type Vec} from './kit.ts'

// The wharf below the long warehouse on Portova Street. The shoreline, the
// water level and the warehouse are mapped. The quay slab, the crane and the
// barge are staged for the game and stand only while it runs.
export const berth={x:-590,z:-1888,level:51.3,angle:Math.atan2(-.111,-.994)}

const steel=0xc9a13b,dark=0x3c4347,rust=0x7c4a34,concrete=0x9a968c
const tones=[0x2f6f8f,0xa8482f,0x4d7a4b,0xb98a2f]

function lattice(k:Kit,a:Vec,b:Vec,w0:number,w1:number,color:number,n:number){
  // Four chords and zigzag bracing between two square ends along z or y.
  const from=new T.Vector3(...a),to=new T.Vector3(...b),axis=to.clone().sub(from).normalize()
  const side=new T.Vector3(1,0,0),rise=new T.Vector3().crossVectors(axis,side).normalize()
  const corner=(t:number,i:number):Vec=>{
    const w=(w0+(w1-w0)*t)/2,at=from.clone().lerp(to,t)
    at.addScaledVector(side,i&1?w:-w).addScaledVector(rise,i&2?w:-w)
    return [at.x,at.y,at.z]
  }
  for(let i=0;i<4;i++)k.rod(corner(0,i),corner(1,i),.085,color)
  for(let j=0;j<n;j++)for(const [p,q] of [[0,1],[1,3],[3,2],[2,0]]){
    k.rod(corner(j/n,p),corner((j+1)/n,q),.045,color,4)
    k.rod(corner(j/n,p),corner(j/n,q),.045,color,4)
  }
}

function container(tone:number){
  const k=new Kit(),color=tones[tone%tones.length],shade=new T.Color(color).multiplyScalar(.8).getHex(),{u,v,h}=box
  k.box([0,h/2,0],[u-.12,h-.12,v-.12],shade)
  for(const s of [-1,1]){
    for(const y of [.07,h-.07])k.box([0,y,s*(v/2-.06)],[u,.14,.12],color)
    for(const e of [-1,1]){
      k.box([e*(u/2-.07),h/2,s*(v/2-.07)],[.14,h,.14],color)
      for(const y of [.06,h-.06])k.box([e*(u/2-.08),y,s*(v/2-.08)],[.18,.13,.18],dark)
    }
    for(let i=0;i<20;i++)k.box([-u/2+.35+i*.28,h/2,s*(v/2-.05)],[.14,h-.28,.07],color)
  }
  for(let i=0;i<8;i++)k.box([-u/2+.02,h/2,-v/2+.3+i*.26],[.06,h-.28,.13],color)
  // Door leaves with four locking bars.
  for(const s of [-1,1])k.box([u/2-.03,h/2,s*.57],[.05,h-.26,1.08],color)
  for(const z of [-.85,-.35,.35,.85])k.rod([u/2+.02,.15,z],[u/2+.02,h-.15,z],.025,0xb8bcbc)
  for(let i=0;i<11;i++)k.box([-u/2+.4+i*.525,h-.04,0],[.2,.05,v-.3],color)
  return k
}

function heapShape(scrap:boolean,seed:number,pieces:number){
  const r=random(seed),k=new Kit()
  for(let i=0;i<8;i++)r()
  if(!scrap){
    const cone=new T.ConeGeometry(1,1,36,8),at=cone.attributes.position as T.BufferAttribute
    for(let i=0;i<at.count;i++){
      const y=at.getY(i),a=Math.atan2(at.getZ(i),at.getX(i)),f=.96+.025*Math.sin(a*3+y*4)+.018*Math.sin(a*7-y*9)
      at.setXYZ(i,at.getX(i)*f,(y+.5)*(.97+.05*f),at.getZ(i)*f)
    }
    cone.computeVertexNormals()
    return k.shape(cone,[0,0,0],0xcbb07c)
  }
  k.shape(new T.ConeGeometry(.9,.8,11,1),[0,.4,0],0x4b3b33)
  const colors=[rust,0x8b5a3c,0x5c5f60,0x3f5c6b,0x8f8f88,0x6d3528,0x7d8a8c]
  for(let i=0;i<pieces;i++){
    const d=Math.sqrt(r())*.96,a=r()*Math.PI*2,y=(1-d)*.95,x=Math.cos(a)*d,z=Math.sin(a)*d,color=colors[Math.floor(r()*colors.length)],turn:Vec=[r()*3,r()*3,r()*3]
    const l=.12+r()*.24
    if(i%3===0)k.rod([x,y,z],[x+(r()-.5)*.5,Math.max(.02,y+(r()-.5)*.3),z+(r()-.5)*.5],.012+r()*.012,color,5)
    else k.box([x,y,z],[l,l*(.1+r()*.5),l*(.3+r()*.7)],color,turn)
  }
  return k
}

export function craneScene(scene:T.Scene,game:Crane,mobile:boolean){
  const root=new T.Group(),paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.12})
  root.name='River port game'
  root.position.set(berth.x,berth.level,berth.z);root.rotation.y=berth.angle
  const solid=(k:Kit,parent:T.Object3D=root)=>{const mesh=k.mesh(paint);parent.add(mesh);return mesh}

  // Wharf.
  const k=new Kit(),len=quay.half*2,depth=quay.edge-quay.back,mid=(quay.edge+quay.back)/2,r=random(77)
  k.box([0,-2.6,mid],[len,5.2,depth],0x87837a)
  for(let i=0;i<18;i++)for(let j=0;j<6;j++){
    const tone=new T.Color(concrete).multiplyScalar(.9+.16*r()).getHex()
    k.box([-quay.half+(i+.5)*3,.004,quay.back+(j+.5)*depth/6],[2.97,.03,depth/6-.03],tone)
  }
  k.box([0,.02,quay.edge-.3],[len,.12,.62],0xb5b0a4)
  for(let i=0;i<27;i++)k.box([-quay.half+1+i*2,.083,quay.edge-.3],[1,.012,.62],i%2?0xd9b23a:0x2f3133)
  for(const z of [crane.v-4,crane.v+4]){k.box([0,.05,z-.05],[len,.1,.08],0x5b4a42);k.box([0,.03,z],[len,.05,.34],0x6b675f)}
  for(let i=0;i<7;i++){
    const u=-24+i*8
    k.shape(new T.CylinderGeometry(.2,.26,.42,12),[u,.24,quay.edge-.95],0x2f3436).shape(new T.CylinderGeometry(.31,.31,.12,12),[u,.48,quay.edge-.95],0x2f3436)
    k.shape(new T.TorusGeometry(.42,.17,8,16),[u+3.5,-1.1,quay.edge+.14],0x17191a)
    k.rod([u+3.5,-.7,quay.edge+.1],[u+3.5,-.05,quay.edge+.02],.025,0x6d6a63,5)
  }
  solid(k)

  // Portal and tower.
  const p=new Kit(),z0=crane.v
  for(const x of [-3.6,3.6])for(const z of [-4,4]){
    p.box([x,.45,z0+z],[2.1,.5,.62],dark)
    for(const e of [-.6,.6])p.shape(new T.CylinderGeometry(.28,.28,.2,14),[x+e,.32,z0+z],0x24282a,[1,1,1],[Math.PI/2,0,0])
    p.rod([x,.7,z0+z],[x*.62,6.3,z0+z*.62],.3,steel,8)
  }
  for(const s of [-1,1]){
    p.box([0,3.1,z0+s*3.25],[6,.34,.3],steel)
    p.box([s*2.92,3.1,z0],[.3,.34,6.5],steel)
  }
  p.box([0,6.5,z0],[5.4,.6,6],steel).shape(new T.CylinderGeometry(1.5,1.8,1.3,20),[0,7.4,z0],dark)
  for(let i=0;i<14;i++)p.box([-3.05,.9+i*.4,z0-2.4+i*.02],[.5,.035,.05],0xd8d6cc)
  for(const z of [-2.65,-2.15])p.rod([-3.3,.6,z0+z],[-2.8,6.8,z0+z],.03,0xd8d6cc,5)
  solid(p)

  // Slewing part: machine house, cab, frame and boom.
  const top=new T.Group();top.position.z=crane.v;root.add(top)
  const t=new Kit()
  t.box([0,8.25,-1.2],[3.4,.35,6.4],dark).box([0,9.9,-2.7],[3.2,3,3.2],0xd9d3c1).box([0,11.5,-2.7],[3.5,.18,3.5],0x6d7472)
  for(let i=0;i<5;i++)t.box([-1.63,9.3+i*.18,-2.7],[.04,.07,1.4],0x77796f)
  t.box([0,9.3,-4.9],[3,1.9,1.1],0x55595a)
  // Cab on the left, so the boom does not hide the load.
  t.box([2.1,8.75,1.3],[1.5,.12,1.9],dark).box([2.1,10.95,1.3],[1.6,.12,2],0xd9d3c1).box([2.1,9.85,.36],[1.5,2.1,.08],0xd9d3c1)
  for(const x of [1.38,2.82])for(const z of [.4,2.22])t.box([x,9.85,z],[.07,2.1,.07],dark)
  t.box([2.1,9.05,2.22],[1.5,.5,.06],0xd9d3c1)
  for(const x of [-1,1]){t.rod([x,8.4,1.6],[x*.5,16.5,-1.2],.13,steel,7);t.rod([x,8.4,-3.8],[x*.5,16.5,-1.2],.1,steel,7)}
  t.rod([-.5,16.5,-1.2],[.5,16.5,-1.2],.2,dark,10)
  solid(t,top)
  const boom=new T.Group();boom.position.set(0,crane.foot,2);top.add(boom)
  const b=new Kit()
  lattice(b,[0,0,0],[0,0,3],.5,1.25,steel,2);lattice(b,[0,0,3],[0,0,crane.boom-2.4],1.25,.7,steel,12);lattice(b,[0,0,crane.boom-2.4],[0,0,crane.boom],.7,.4,steel,2)
  b.shape(new T.CylinderGeometry(.42,.42,.24,18),[0,.05,crane.boom],dark,[1,1,1],[0,0,Math.PI/2])
  solid(b,boom)

  // Barge.
  const hull=new T.Group();hull.position.set(0,0,barge.v);root.add(hull)
  const h=new Kit(),{half:hl,beam:hb,hold,width}=barge,y0=water-.9,side=0x54352f
  for(const s of [-1,1]){
    h.box([0,(y0+barge.rim)/2,s*(width+(hb-width)/2)],[hl*2-4,barge.rim-y0,hb-width],side)
    h.box([0,barge.rim+.09,s*width],[hold*2+.3,.22,.14],0x8e8a80)
    h.box([0,barge.rim-.28,s*(hb+.03)],[hl*2-4,.16,.12],0x26282a)
    for(let i=0;i<9;i++)h.box([-hold+i*hold/4,barge.rim-.35,s*(width-.03)],[.12,2.1,.06],0x6e5a50)
    // Bow and stern close the hull with a raked wedge.
    const wedge=new T.CylinderGeometry(hb,hb*.72,barge.rim-y0,20,1,false,0,Math.PI)
    h.shape(wedge,[s*(hl-2),(y0+barge.rim)/2,0],side,[.55,1,1],[0,s>0?0:Math.PI,0])
    h.box([s*(hold+(hl-2-hold)/2),(y0+barge.rim)/2,0],[hl-2-hold,barge.rim-y0,width*2],side)
    h.box([s*(hold+.02),barge.rim+.09,0],[.14,.22,width*2],0x8e8a80)
    for(const z of [-2.6,2.6])h.shape(new T.CylinderGeometry(.13,.15,.4,10),[s*(hl-2.6),barge.rim+.2,z],0x24282a).shape(new T.CylinderGeometry(.13,.15,.4,10),[s*(hl-3.2),barge.rim+.2,z],0x24282a)
  }
  h.box([0,barge.floor-.06,0],[hold*2,.12,width*2],0x57524d)
  for(const z of [-1.7,1.7])h.rod([-hl+2.6,barge.rim+.4,z],[-hl+2.6,barge.rim+1.3,z],.03,0xd8d6cc,5)
  h.rod([-hl+2.6,barge.rim+1.3,-1.7],[-hl+2.6,barge.rim+1.3,1.7],.03,0xd8d6cc,5)
  solid(h,hull)
  // Mooring lines sit on the root: they stay with the quay.
  const ropes=new Kit()
  for(const s of [-1,1])ropes.rod([s*24,.45,quay.edge-.95],[s*(hl-2.6),barge.rim+.35,barge.v-2.6],.035,0xb9ad8c,5)
  solid(ropes)

  // Cargo.
  const boxes=game.loads.map(l=>solid(container(l.tone)))
  const slots=new T.MeshBasicMaterial({color:0xffc64d})
  game.shift.slots.forEach(q=>{
    const line=new Kit(),y=barge.floor+.03,a=box.u/2+.14,c=box.v/2+.14
    for(const s of [-1,1]){line.box([q.u,y,q.v+s*c],[a*2,.03,.1],0xffffff);line.box([q.u+s*a,y,q.v],[.1,.03,c*2],0xffffff)}
    root.add(line.mesh(slots))
  })
  const scrap=game.shift.cargo==='scrap'
  const stock=game.bulk?solid(heapShape(scrap,5,mobile?80:170)):undefined
  stock?.position.set(heap.u,.02,heap.v)
  const bays=game.bulk?game.hold.map((_,i)=>{
    const mesh=solid(heapShape(scrap,31+i,mobile?28:60))
    mesh.position.set(((i+.5)/bins*2-1)*barge.hold,barge.floor,barge.v);mesh.visible=false
    return mesh
  }):[]

  // Hook block with a spreader or a clamshell grab.
  const hook=new T.Group();root.add(hook)
  const o=new Kit()
  const jaws:T.Group[]=[]
  if(game.bulk){
    o.box([0,2.15,0],[.7,.5,.7],0xd9b23a).box([0,1.6,0],[1,.22,.9],dark)
    solid(o,hook)
    for(const s of [-1,1]){
      // A closed quarter drum on each side of the pivot.
      const jaw=new T.Group(),j=new Kit(),side=new T.Shape();jaw.position.set(0,1.2,0)
      side.moveTo(0,0);side.lineTo(s*1.15,0);side.absarc(0,0,1.15,s>0?0:Math.PI,-Math.PI/2+(s>0?0:Math.PI*2),s>0);side.lineTo(0,0)
      j.shape(new T.ExtrudeGeometry(side,{depth:1.7,bevelEnabled:false,curveSegments:10}),[0,0,-.85],0x6b7275)
      for(const z of [-.88,.88]){j.box([s*.57,-.05,z],[1.16,.12,.07],dark);j.rod([s*.9,-.02,z],[s*.25,.42,z*.45],.05,dark)}
      solid(j,jaw);hook.add(jaw);jaws.push(jaw)
    }
  }else{
    o.box([0,1.5,0],[.6,.6,.45],0xd9b23a).box([0,.2,0],[box.u*.96,.18,.3],0xd9b23a)
    for(const x of [-1,1]){
      o.box([x*box.u*.47,.16,0],[.24,.2,box.v*.98],0xd9b23a)
      for(const z of [-1,1]){o.box([x*box.u*.47,.04,z*box.v*.46],[.2,.12,.2],dark);o.rod([0,1.3,0],[x*box.u*.4,.28,z*.12],.025,0x35393b,5)}
    }
    solid(o,hook)
  }
  const fill=game.bulk?solid(new Kit().shape(new T.SphereGeometry(.85,12,8,0,Math.PI*2,0,Math.PI/2),[0,1.17,0],scrap?rust:0xcbb07c,[1.2,.45,.92]),hook):undefined
  const line=new T.CylinderGeometry(.035,.035,1,6),cable=new T.MeshStandardMaterial({color:0x2a2d2e,roughness:.6})
  const cables=[-1,1].map(()=>{const mesh=new T.Mesh(line,cable);root.add(mesh);return mesh})
  const stream=new T.Mesh(new T.CylinderGeometry(.42,.75,1,12,1,true),new T.MeshStandardMaterial({color:scrap?rust:0xcbb07c,transparent:true,opacity:.8,roughness:1,side:T.DoubleSide}))
  stream.visible=false;root.add(stream)
  const shadow=patch(game.bulk?[3.6,3.6]:[box.u*1.25,box.v*1.45]);root.add(shadow)
  const aim=new T.Mesh(new T.RingGeometry(.42,.58,28).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffc64d,transparent:true,opacity:.95,depthTest:false}))
  aim.renderOrder=3;root.add(aim)
  scene.add(root)

  const up=new T.Vector3(0,1,0),a=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3(),eye=new T.Vector3(),goal=new T.Vector3(),focus=new T.Vector3()
  let fresh=true,list=0
  return {
    root,
    frame(dt:number,calm:boolean){
      top.rotation.y=game.phi
      boom.rotation.x=-Math.acos(T.MathUtils.clamp((game.radius-2)/crane.boom,-1,1))
      const [tu,tv]=game.tip()
      a.set(tu,game.tipHeight,tv)
      hook.position.set(game.u,game.hook,game.v)
      // The hook hangs in line with its rope.
      d.subVectors(a,hook.position).normalize()
      hook.quaternion.setFromUnitVectors(up,d)
      cables.forEach((mesh,i)=>{
        c.set(game.u+(i?-.16:.16),game.hook+(game.bulk?2.3:1.7),game.v)
        const len=a.distanceTo(c)
        mesh.position.addVectors(a,c).multiplyScalar(.5);mesh.scale.y=len
        mesh.quaternion.setFromUnitVectors(up,d.subVectors(a,c).normalize())
      })
      game.loads.forEach((l,i)=>{
        const mesh=boxes[i]
        if(l!==game.held){mesh.position.set(l.u,l.y,l.v);mesh.quaternion.identity();return}
        // A hanging container leans with its spreader.
        mesh.quaternion.copy(hook.quaternion)
        mesh.position.copy(hook.position).add(d.set(0,-box.h,0).applyQuaternion(hook.quaternion))
      })
      const floor=game.support()
      shadow.position.set(game.u,floor+.05,game.v);aim.position.set(game.u,floor+.07,game.v)
      const gap=game.hook-(game.held?box.h:0)-floor
      shadow.material.opacity=T.MathUtils.clamp(1-gap/16,.35,.95)
      const ready=gap<.45&&game.sway<1.5
      aim.material.color.setHex(ready?0x57f0a8:0xffc64d)
      if(stock){
        const s=Math.cbrt(Math.max(.02,game.pileMass)/(game.shift.target*1.5))
        stock.scale.set(pile.r*(.45+.55*s),game.heapHeight,pile.r*(.45+.55*s))
        bays.forEach((mesh,i)=>{
          const m=game.hold[i]/game.shift.target
          mesh.visible=m>.003
          mesh.scale.set(2+Math.min(1.6,m*5),Math.min(2.2,.25+m*4.4),Math.min(barge.width-.1,1.7+m*5))
        })
        const open=game.pouring?1:game.bucket?0:.75
        jaws.forEach((jaw,i)=>{jaw.rotation.z+=((i?1:-1)*open*.6-jaw.rotation.z)*(1-Math.exp(-dt*9))})
        fill!.visible=game.bucket>.05
        stream.visible=game.pouring
        const drop=Math.max(.1,game.hook+.6-floor)
        stream.position.set(game.u,floor+drop/2,game.v);stream.scale.y=drop
        list+=(-game.trim*.035-list)*(1-Math.exp(-dt*(calm?20:1.2)))
        hull.rotation.z=list
      }
    },
    // From the operator's window: high enough to see over the rim, always
    // turned to the load.
    look(camera:T.PerspectiveCamera,dt:number,calm:boolean){
      const s=Math.sin(game.phi),co=Math.cos(game.phi),wide=camera.aspect>1
      goal.set(2.7*co+3.4*s,12.2,crane.v+3.4*co-2.7*s)
      c.set(game.u,T.MathUtils.lerp(game.hook,game.support(),.55),game.v)
      const k=fresh?1:1-Math.exp(-dt*(calm?14:5))
      fresh=false
      eye.lerp(goal,k);focus.lerp(c,k)
      camera.position.copy(eye);root.localToWorld(camera.position)
      camera.lookAt(root.localToWorld(d.copy(focus)))
      const fov=wide?58:74
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    },
    dispose(){discard(root)}
  }
}
