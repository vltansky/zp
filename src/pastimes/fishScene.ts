import * as T from 'three'
import type {Cast} from './fishing.ts'

// The rod in the hand, the line and the float, and the neighbour's tackle
// that waits on the bank. A telescopic rod of the kind sold at the bazaar.
const length=3.4,parts=14
const dark=new T.MeshStandardMaterial({color:0x2b3238,roughness:.45}),cork=new T.MeshStandardMaterial({color:0xa67b52,roughness:.9})
function rodShape(){
  const g=new T.CylinderGeometry(.0022,.0115,length,6,parts)
  g.translate(0,length/2-.18,0)
  return g
}
function handle(){
  const g=new T.Group()
  const grip=new T.Mesh(new T.CylinderGeometry(.015,.017,.34,8),cork),reel=new T.Mesh(new T.CylinderGeometry(.028,.028,.035,12),dark)
  reel.rotation.z=Math.PI/2;reel.position.set(0,.2,.045)
  grip.position.y=.02
  g.add(grip,reel)
  return g
}
/** What stands at a place where people fish: a rod on a fork, a bucket, a box to sit on. */
function tackle(){
  const g=new T.Group(),steel=new T.MeshStandardMaterial({color:0x8d979c,roughness:.5,metalness:.5}),wood=new T.MeshStandardMaterial({color:0x7d6447,roughness:.95})
  const add=(geometry:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,turn?:T.Euler)=>{
    const o=new T.Mesh(geometry,m)
    o.position.set(x,y,z);if(turn)o.rotation.copy(turn)
    o.castShadow=o.receiveShadow=true;g.add(o)
  }
  // The rod leans out over the water, which lies towards minus z.
  add(rodShape(),dark,.35,.42,.1,new T.Euler(-1.15,0,0))
  add(new T.CylinderGeometry(.009,.009,.75,5),wood,.35,.34,-.2)
  add(new T.CylinderGeometry(.14,.105,.26,14,1,true),new T.MeshStandardMaterial({color:0x5f7f8c,roughness:.5,metalness:.3,side:T.DoubleSide}),-.3,.13,-.15)
  add(new T.CircleGeometry(.125,14),steel,-.3,.17,-.15,new T.Euler(-Math.PI/2,0,0))
  add(new T.BoxGeometry(.42,.3,.3),wood,-.35,.15,.55)
  add(new T.BoxGeometry(.46,.03,.34),wood,-.35,.315,.55)
  return g
}
// The catch, held up for a moment. Body, tail and fins of one colour per kind.
const skins:{[id:string]:[number,number]}={bleak:[0xb9c6c8,.24],roach:[0xa9b2a8,.36],goby:[0x5f5138,.3],perch:[0x6f7a43,.38],crucian:[0x9c8140,.46],
  bream:[0x8f8a70,.5],zander:[0x7b8068,.26],pike:[0x5e6b3c,.2],carp:[0x8a6d35,.38],catfish:[0x3f4038,.24]}
function trophy(id:string,grams:number){
  const g=new T.Group()
  if(id==='boot'){
    const rubber=new T.MeshStandardMaterial({color:0x23302a,roughness:.35})
    const leg=new T.Mesh(new T.CylinderGeometry(.062,.055,.27,12,1,true),rubber),foot=new T.Mesh(new T.SphereGeometry(.06,12,8),rubber)
    rubber.side=T.DoubleSide
    leg.position.y=-.14;foot.scale.set(1.9,.8,1);foot.position.set(.055,-.28,0)
    g.add(leg,foot);return g
  }
  const [color,deep]=skins[id],long=(grams/.012)**(1/3)/100,skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.25}),fin=new T.MeshStandardMaterial({color:id==='perch'||id==='roach'?0xa8432b:color,roughness:.5,side:T.DoubleSide})
  const body=new T.SphereGeometry(.5,20,14),p=body.getAttribute('position'),tint=new Float32Array(p.count*3),back=new T.Color(color),belly=new T.Color(0xd9d3bd),mix=new T.Color()
  // Hung by the mouth: blunt at the top, tapering to the tail.
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),k=y<0?1-.72*(y*-2)**1.6*.9:1
    p.setXYZ(i,p.getX(i)*deep*k,y-.5,p.getZ(i)*deep*.42*k)
    // Dark along the back, pale below, barred like a perch or a pike.
    const down=.5-p.getX(i)/deep,bars=id==='perch'||id==='pike'||id==='zander'?.16*Math.max(0,Math.sin(y*46)):0
    mix.copy(back).lerp(belly,T.MathUtils.smoothstep(down,.3,.95)).multiplyScalar(1.15-bars).toArray(tint,i*3)
  }
  body.setAttribute('color',new T.BufferAttribute(tint,3));body.computeVertexNormals()
  const flap=(points:[number,number][])=>{
    const s=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)))
    return new T.Mesh(new T.ShapeGeometry(s),fin)
  }
  g.add(new T.Mesh(body,skin),flap([[0,-.93],[.13,-1.13],[0,-1.07],[-.13,-1.13]]),flap([[deep*.44,-.3],[deep*.72,-.45],[deep*.36,-.68]]),flap([[-deep*.4,-.6],[-deep*.6,-.74],[-deep*.24,-.78]]))
  const eye=new T.Mesh(new T.SphereGeometry(.022,8,6),new T.MeshStandardMaterial({color:0x14130f,roughness:.2}))
  const other=eye.clone();eye.position.set(deep*.09,-.13,deep*.135);other.position.set(deep*.09,-.13,-deep*.135)
  g.add(eye,other);g.scale.setScalar(long)
  return g
}
export function fishScene(){
  const group=new T.Group(),rod=new T.Group(),blank=new T.Mesh(rodShape(),dark)
  rod.add(blank,handle());rod.visible=false
  // Held low and out over the water, not raised for a throw.
  rod.userData.tilt=new T.Euler(-.98,0,.1)
  const rest=Float32Array.from(blank.geometry.getAttribute('position').array)
  const strand=new T.BufferGeometry()
  strand.setAttribute('position',new T.BufferAttribute(new Float32Array(20*3),3).setUsage(T.DynamicDrawUsage))
  const line=new T.Line(strand,new T.LineBasicMaterial({color:0xcfd6d8,transparent:true,opacity:.55}))
  line.name='fishing line'
  const round=strand.boundingSphere=new T.Sphere()
  const float=new T.Group(),red=new T.MeshStandardMaterial({color:0xc93a24,roughness:.5}),white=new T.MeshStandardMaterial({color:0xe9e6dc,roughness:.5})
  const top=new T.Mesh(new T.SphereGeometry(.055,10,6,0,Math.PI*2,0,Math.PI/2),red),bottom=new T.Mesh(new T.SphereGeometry(.055,10,6,0,Math.PI*2,Math.PI/2,Math.PI/2),white)
  const mast=new T.Mesh(new T.CylinderGeometry(.008,.008,.2,5),red);mast.position.y=.12
  float.add(top,bottom,mast)
  const ringGeometry=new T.RingGeometry(.86,1,28);ringGeometry.rotateX(-Math.PI/2)
  const rings=[0,1,2].map(()=>{
    const m=new T.Mesh(ringGeometry,new T.MeshBasicMaterial({color:0xdfe8ea,transparent:true,depthWrite:false,opacity:0}))
    m.visible=false;return m
  })
  group.add(rod,line,float,...rings);group.visible=false
  const tip=new T.Vector3(),at=new T.Vector3()
  let bend=0,ripple=9,prize:T.Group|undefined,shown=0
  const flex=(k:number)=>{
    const p=blank.geometry.getAttribute('position') as T.BufferAttribute
    for(let i=0;i<p.count;i++){
      const y=rest[i*3+1],t=Math.max(0,y/length)
      p.setXYZ(i,rest[i*3],y-k*.35*t**2.6,rest[i*3+2]-k*.95*t**2.3)
    }
    p.needsUpdate=true
  }
  return {
    group,rod,
    /** One set of tackle at every place where a rod waits. */
    stands(at:readonly {x:number;y:number;z:number;yaw:number}[]){
      const all=new T.Group(),one=tackle()
      all.name='fishing tackle'
      for(const {x,y,z,yaw} of at){
        const g=one.clone()
        g.position.set(x+Math.cos(yaw)*.55,y,z+Math.sin(yaw)*.55);g.rotation.y=-yaw
        all.add(g)
      }
      return all
    },
    splash(){ripple=0},
    show(id:string,grams:number){
      if(prize)group.remove(prize)
      prize=trophy(id,grams);shown=3.2;group.add(prize)
    },
    /** Holds the catch up in front of the eyes. True while it is there. */
    hold(cam:T.Camera,dt:number){
      if(!prize)return false
      shown-=dt
      if(shown<=0){group.remove(prize);prize=undefined;group.visible=false;return false}
      const big=Math.max(.2,prize.scale.x)
      group.visible=true;line.visible=float.visible=false;for(const m of rings)m.visible=false
      prize.position.set(.1,.12+big*.42,-.62-big*1.05).applyQuaternion(cam.quaternion).add(cam.position)
      prize.rotation.set(0,Math.atan2(cam.position.x-prize.position.x,cam.position.z-prize.position.z)+.35*Math.sin(shown*2.4),.05*Math.sin(shown*7))
      return true
    },
    frame(cast:Cast,from:{x:number;y:number;z:number},yaw:number,surface:number,dt:number){
      group.visible=cast.active
      if(!cast.active)return
      if(prize){group.remove(prize);prize=undefined}
      line.visible=float.visible=true
      const want=cast.stage==='fight'?.25+.95*cast.tension:cast.stage==='bite'?.12:.03
      if(Math.abs(want-bend)>.004)flex(bend+=(want-bend)*Math.min(1,dt*9))
      rod.updateWorldMatrix(true,true)
      const p=blank.geometry.getAttribute('position') as T.BufferAttribute
      tip.fromBufferAttribute(p,0).applyMatrix4(blank.matrixWorld)
      // On a first frame, or seen from outside, the hand is not placed yet.
      if(!rod.visible)tip.set(from.x+Math.sin(yaw)*2.4,from.y+2.5,from.z-Math.cos(yaw)*2.4)
      const u=Math.sin(yaw),v=-Math.cos(yaw),t=cast.stage==='flight'?Math.min(1,cast.time/.85):1
      const wander=cast.stage==='fight'?Math.sin(cast.time*1.3)*.9*Math.min(1,cast.far/6):0
      at.set(from.x+u*cast.far-v*wander,surface,from.z+v*cast.far+u*wander)
      if(t<1)at.lerpVectors(tip,at.clone(),t).setY(tip.y+(surface-tip.y)*t+2.6*t*(1-t))
      const bob=Math.sin(cast.time*2.1)*.012
      float.position.copy(at).setY(at.y+(t<1?0:.03+bob-.16*cast.sunk))
      // A real float would vanish at twenty metres on a small screen.
      float.scale.setScalar(1+.07*Math.max(0,cast.far-5))
      float.rotation.set(.12*Math.sin(cast.time*1.1),0,cast.stage==='fight'?.8:.1*Math.sin(cast.time*1.7))
      const q=strand.getAttribute('position') as T.BufferAttribute
      const slack=cast.stage==='fight'?.6*(1-Math.min(1,cast.tension*3)):t<1?.1:.5
      for(let i=0;i<20;i++){
        const s=i/19,y=tip.y+(float.position.y+.05-tip.y)*s-slack*4*s*(1-s)*.35
        q.setXYZ(i,tip.x+(float.position.x-tip.x)*s,t<1?y:Math.max(surface+.01,y),tip.z+(float.position.z-tip.z)*s)
      }
      q.needsUpdate=true
      round.center.addVectors(tip,float.position).multiplyScalar(.5);round.radius=tip.distanceTo(float.position)/2+.5
      ripple+=dt
      rings.forEach((m,i)=>{
        const age=(cast.stage==='fight'?cast.time*1.4:ripple)-i*.35,k=cast.stage==='fight'?age%1.4:age
        m.visible=t>=1&&k>0&&k<1.4
        if(!m.visible)return
        m.position.set(at.x,surface+.025,at.z);m.scale.setScalar(.12+k*.75)
        m.material.opacity=.34*(1-k/1.4)
      })
    }
  }
}
