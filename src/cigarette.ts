import * as T from 'three'
import {device} from './deviceProfile.ts'
import {skyDay} from './skyLighting.ts'
import type {Smoking} from './smoking.ts'
import {aim,rotate} from './stride.ts'

const pos=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3())
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const {lerp}=T.MathUtils

// A king size cigarette: 84 mm, 25 mm of it filter. The origin is the grip
// between the fingers, 13 mm ahead of the mouth end, and it burns towards -z.
const mouthEnd=.013,filterLength=.025,paperLength=.059,radius=.0039
const tube=(length:number,r=radius)=>new T.CylinderGeometry(r,r,length,14).rotateX(Math.PI/2)

function cigarette(){
  const group=new T.Group()
  const paper=new T.Mesh(tube(1),new T.MeshStandardMaterial({color:0xf2efe6,roughness:.9}))
  const filter=new T.Mesh(tube(filterLength,radius*1.02),new T.MeshStandardMaterial({color:0xc58a4a,roughness:.85}))
  const ash=new T.Mesh(tube(1,radius*.95),new T.MeshStandardMaterial({color:0x77746f,roughness:1}))
  // The coal shows as a ring between the paper and the ash, from behind too.
  const hotSkin=new T.MeshBasicMaterial({color:0xff5a1c})
  const ember=new T.Mesh(new T.SphereGeometry(radius*.93,12,8),hotSkin),ring=new T.Mesh(tube(1,radius*1.03),hotSkin)
  const joint=mouthEnd-filterLength
  filter.position.z=mouthEnd-filterLength/2
  group.add(paper,filter,ash,ember,ring)
  const tip=v(0,0,0),hot=new T.Color(1,.17,.022),cold=new T.Color(.05,.045,.04)
  return {
    group,tip,
    set(burn:number,glow:number,flicker:number){
      const left=paperLength*(1-.88*burn),end=joint-left,grey=glow>0?.0055*(1-.5*glow):.004
      paper.scale.z=left-grey;paper.position.z=joint-(left-grey)/2
      ash.scale.z=grey;ash.position.z=end+grey/2
      ember.position.z=end+.0004
      ring.scale.z=.0012+.0024*glow;ring.position.z=end+grey
      ember.scale.set(1,1,.55+.35*glow)
      hotSkin.color.copy(cold).lerp(hot,Math.min(1,glow*3)).multiplyScalar(1.2+glow*(2.8+.5*flicker))
      tip.set(0,0,end)
    }
  }
}

// A disposable gas lighter. The origin is the middle of the body, flame up.
function lighter(){
  const group=new T.Group()
  const body=new T.Mesh(new T.CapsuleGeometry(.0105,.045,4,14).scale(1,1,.62),new T.MeshStandardMaterial({color:0x1f5fae,roughness:.22}))
  const metal=new T.MeshStandardMaterial({color:0xb9bdc2,roughness:.3,metalness:.85})
  const hood=new T.Mesh(new T.CylinderGeometry(.0072,.0092,.015,12).scale(1,1,.72),metal);hood.position.y=.0375
  const wheel=new T.Mesh(new T.CylinderGeometry(.0042,.0042,.006,12).rotateX(Math.PI/2),metal);wheel.position.set(.0065,.044,0)
  const flame=new T.Mesh(new T.SphereGeometry(.0052,12,12).scale(1,2.5,1).translate(0,.0125,0),
    new T.MeshBasicMaterial({color:new T.Color(3.4,1.6,.42),transparent:true,opacity:.82,depthWrite:false}))
  const core=new T.Mesh(new T.SphereGeometry(.0026,10,10).scale(1,1.7,1).translate(0,.006,0),
    new T.MeshBasicMaterial({color:new T.Color(.35,.7,2.4),transparent:true,opacity:.7,depthWrite:false}))
  flame.position.y=core.position.y=.045
  group.add(body,hood,wheel,flame,core)
  return {group,light(power:number,flicker:number){
    flame.visible=core.visible=power>.02
    flame.scale.set(power*(1-.08*flicker),power*(1+.14*flicker),power)
    core.scale.setScalar(Math.max(.01,power))
  }}
}

// Round soft puffs that always face the eye. They live in the world, so a
// walker leaves the smoke behind. One draw call, nothing while not smoking.
function haze(){
  const capacity=device.mobile?44:76
  const geometry=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1)
  geometry.index=plane.index
  geometry.setAttribute('position',plane.attributes.position)
  const place=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  const look=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('place',place);geometry.setAttribute('look',look)
  geometry.instanceCount=0
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,fog:true,
    // The terrain keeps its water tag in alpha for the mirror pass, see boatWake.ts.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),skyDay},
    vertexShader:`
      attribute vec4 place;
      attribute vec2 look;
      varying vec3 puff;
      varying vec2 at;
      #include <fog_pars_vertex>
      void main(){
        at=position.xy*2.;
        vec4 mvPosition=viewMatrix*vec4(place.xyz,1.);
        // Smoke against the lens would grey the whole picture.
        puff=vec3(look.x*smoothstep(.09,.42,-mvPosition.z),look.y,0.);
        mvPosition.xy+=position.xy*place.w;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform float skyDay;
      varying vec3 puff;
      varying vec2 at;
      #include <fog_pars_fragment>
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float r=length(at);
        vec2 q=at*1.7+puff.y*37.;
        float curl=noise(q)*.65+noise(q*2.3+4.)*.35;
        float alpha=puff.x*(1.-smoothstep(.12,1.,r))*smoothstep(.22,.74,curl);
        if(alpha<.003)discard;
        gl_FragColor=vec4(vec3(.74,.77,.81)*mix(.07,1.,skyDay),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='cigarette-smoke';mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false
  type Puff={p:T.Vector3;v:T.Vector3;age:number;life:number;from:number;to:number;alpha:number;seed:number;drag:number}
  const puffs:Puff[]=[]
  return {
    mesh,
    get count(){return puffs.length},
    clear(){puffs.length=0;mesh.visible=false},
    add(p:T.Vector3,velocity:T.Vector3,life:number,from:number,to:number,alpha:number,drag:number){
      if(puffs.length>=capacity)puffs.shift()
      puffs.push({p:p.clone(),v:velocity.clone(),age:0,life,from,to,alpha,seed:Math.random(),drag})
    },
    frame(dt:number,clock:number){
      for(let i=puffs.length;i--;)if((puffs[i].age+=dt)>=puffs[i].life)puffs.splice(i,1)
      for(const [i,s] of puffs.entries()){
        const k=s.age/s.life,slow=Math.exp(-s.drag*dt)
        // The breath slows down, then a light breeze and its own heat carry it.
        s.v.x=lerp(.09,s.v.x,slow);s.v.z=lerp(.05,s.v.z,slow);s.v.y=lerp(.13,s.v.y,slow)
        s.p.addScaledVector(s.v,dt)
        const sway=.05*k*dt
        s.p.x+=Math.sin(clock*1.7+s.seed*9+s.p.y*7)*sway;s.p.z+=Math.cos(clock*1.3+s.seed*7+s.p.y*8)*sway
        place.setXYZW(i,s.p.x,s.p.y,s.p.z,lerp(s.from,s.to,Math.sqrt(k)))
        look.setXY(i,s.alpha*Math.min(1,k*9)*(1-k)**1.4,s.seed)
      }
      geometry.instanceCount=puffs.length
      mesh.visible=puffs.length>0
      place.needsUpdate=look.needsUpdate=true
    }
  }
}

// The right forearm alone, on the skeleton and skin of the café view arms.
function rightArm(arms:T.Group){
  const group=new T.Group()
  for(const o of arms.children){
    if(!(o instanceof T.SkinnedMesh))continue
    const x=o.geometry.attributes.position,index=o.geometry.index!,kept:number[]=[]
    for(let i=0;i<index.count;i+=3)if(x.getX(index.getX(i))<0)kept.push(index.getX(i),index.getX(i+1),index.getX(i+2))
    const geometry=new T.BufferGeometry()
    for(const name of Object.keys(o.geometry.attributes))geometry.setAttribute(name,o.geometry.attributes[name])
    geometry.setIndex(kept)
    const mesh=new T.SkinnedMesh(geometry,o.material)
    mesh.bind(o.skeleton,o.bindMatrix)
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}

// Hand directions in the frame of the eye: x right, y up, -z ahead.
// `along` runs from the wrist to the knuckles, `palm` out of the palm.
type Grip={at:T.Vector3;along:T.Vector3;palm:T.Vector3}
const rest:Grip={at:v(.1,-.14,-.38),along:v(-.62,.42,-.66),palm:v(-.42,-.72,.5)}
const mouth:Grip={at:v(.004,-.09,-.165),along:v(-.94,.3,-.12),palm:v(.02,-.3,1)}
const flameUp:Grip={at:v(.014,-.139,-.245),along:v(-.62,.34,-.7),palm:v(-.72,.1,.69)}
const flameRest:Grip={at:v(.2,-.36,-.3),along:v(-.5,.4,-.75),palm:v(-.8,.1,.6)}
// A person seen from outside keeps the hand by the chest and smokes at real lips.
const chest:Grip={at:v(.1,-.46,-.36),along:v(-.42,.34,-.84),palm:v(-.72,-.62,.1)}
const outerMouth:Grip={at:v(.004,-.062,-.128),along:v(-.5,.84,-.06),palm:v(0,-.12,1)}
const outerFlame:Grip={at:v(.012,-.118,-.205),along:v(-.5,.72,-.4),palm:v(-.6,.05,.8)}

export function smoker(body:T.Group,arms:T.Group,ground:(x:number,z:number,y:number)=>number){
  const group=new T.Group();group.name='Cigarette'
  const cig=cigarette(),fire=lighter(),smoke=haze(),arm=rightArm(arms),stub=cigarette()
  stub.set(.85,0,0)
  group.add(cig.group,fire.group,smoke.mesh,arm,stub.group)
  stub.group.visible=false
  for(const g of [cig.group,fire.group])g.visible=false
  arm.visible=false
  const bone=(name:string)=>body.getObjectByName(name)!
  const upper=bone('upperarm_r'),elbow=bone('lowerarm_r'),hand=bone('hand_r'),knuckle=bone('middle_01_r'),head=bone('head')
  const digits=['index','middle','ring','pinky','thumb'].map(name=>[1,2,3].map(i=>bone(name+'_0'+i+'_r')))
  const bones=[upper,elbow,hand,...digits.flat()]
  const saved=bones.map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const at=new T.Vector3(),turn=new T.Euler()
  let applied=false,clock=0,wisp=0,breath=0,held=true,drop:{v:T.Vector3;spin:number;y:number;rest:number}|undefined
  const eye=new T.Vector3(),frame=new T.Quaternion(),q=new T.Quaternion(),basis=new T.Matrix4()
  const flip=new T.Quaternion().setFromAxisAngle(v(0,1,0),Math.PI)
  const world=(d:T.Vector3)=>d.clone().applyQuaternion(frame)
  const mix=(a:Grip,b:Grip,k:number):Grip=>{
    const along=a.along.clone().normalize().lerp(b.along.clone().normalize(),k).normalize()
    const palm=a.palm.clone().normalize().lerp(b.palm.clone().normalize(),k)
    palm.addScaledVector(along,-palm.dot(along)).normalize()
    // The hand swings out on its way, it does not cut through the chin.
    const p=a.at.clone().lerp(b.at,k);p.x+=.04*4*k*(1-k)*.5;p.y-=.03*4*k*(1-k)*.5
    return {at:p,along,palm}
  }
  function orient(along:T.Vector3,palm:T.Vector3){
    aim(hand,pos(knuckle).sub(pos(hand)),along.clone())
    // Right hand: index to pinky crossed with the fingers gives the palm.
    const across=pos(digits[3][0]).sub(pos(digits[0][0]))
    const out=pos(knuckle).sub(pos(hand)).cross(across).projectOnPlane(along).normalize()
    rotate(hand,q.setFromAxisAngle(along,Math.atan2(along.dot(out.clone().cross(palm)),out.dot(palm))).clone())
  }
  function curl(along:T.Vector3,palm:T.Vector3,lighting:boolean){
    // Bend of each joint from the line of the palm, in radians.
    const bends=lighting?[[.75,1.75,2.6],[.8,1.85,2.7],[.85,1.9,2.75],[.9,1.95,2.8]]:[[.16,.42,.6],[.22,.5,.7],[.6,1.35,1.9],[.75,1.55,2.1]]
    const side=along.clone().cross(palm)
    for(let d=0;d<4;d++)for(let j=0;j<2;j++){
      const from=pos(digits[d][j+1]).sub(pos(digits[d][j])),b=bends[d][j]
      const to=along.clone().multiplyScalar(Math.cos(b)).addScaledVector(palm,Math.sin(b))
      // Two fingers part by the width of a cigarette.
      if(!lighting&&d<2)to.addScaledVector(side,d?-.05:.07)
      aim(digits[d][j],from,to)
    }
    const thumb=digits[4]
    aim(thumb[0],pos(thumb[1]).sub(pos(thumb[0])),along.clone().multiplyScalar(.75).addScaledVector(side,.45).addScaledVector(palm,.5))
    aim(thumb[1],pos(thumb[2]).sub(pos(thumb[1])),along.clone().multiplyScalar(lighting?.55:.9).addScaledVector(side,lighting?.75:.1).addScaledVector(palm,.35))
  }
  const between=(lighting:boolean)=>lighting
    ?pos(digits[0][1]).add(pos(digits[1][1])).multiplyScalar(.5).lerp(pos(digits[4][2]),.45)
    :pos(digits[0][1]).lerp(pos(digits[0][2]),.55).add(pos(digits[1][1]).lerp(pos(digits[1][2]),.45)).multiplyScalar(.5)
  function pose(g:Grip,lighting:boolean,firstPerson:boolean){
    const along=world(g.along),palm=world(g.palm),target=world(g.at).add(eye)
    if(firstPerson){
      // Put the open cuff behind the lens, as seatPose does.
      const anchor=pos(upper).add(world(v(.02,-.16,.16)))
      upper.position.copy(upper.parent!.worldToLocal(anchor))
    }
    orient(along,palm);curl(along,palm,lighting)
    const wrist=target.sub(between(lighting).sub(pos(hand)))
    const shoulder=pos(upper),axis=wrist.clone().sub(shoulder)
    const a=shoulder.distanceTo(pos(elbow)),b=pos(elbow).distanceTo(pos(hand))
    // The lens can ask for a longer arm than Sam has. Slide the elbow then.
    const reach=axis.length(),first=Math.max(a,reach-b+.02)
    axis.normalize()
    const along1=T.MathUtils.clamp((first*first+reach*reach-b*b)/(2*reach),-first,first)
    const pole=world(firstPerson?v(.75,-1,.1):v(.3,-1,.12));pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const joint=shoulder.clone().addScaledVector(axis,along1).addScaledVector(pole,Math.sqrt(Math.max(0,first*first-along1*along1)))
    aim(upper,pos(elbow).sub(shoulder),joint.clone().sub(shoulder))
    elbow.position.copy(upper.worldToLocal(joint.clone()))
    aim(elbow,pos(hand).sub(pos(elbow)),wrist.clone().sub(joint))
    hand.position.copy(elbow.worldToLocal(wrist))
    orient(along,palm);curl(along,palm,lighting)
    return {point:between(lighting),along,palm}
  }
  const set=(o:T.Object3D,p:T.Vector3,z:T.Vector3,y:T.Vector3)=>{
    const back=z.clone().normalize(),x=y.clone().cross(back).normalize()
    o.quaternion.setFromRotationMatrix(basis.makeBasis(x,back.clone().cross(x),back))
    o.position.copy(p)
  }
  return {
    group,
    get puffs(){return smoke.count},
    // Before the walker animates, like seatPose.
    restore(){
      if(!applied)return
      for(const s of saved){s.node.quaternion.copy(s.q);s.node.position.copy(s.p)}
      body.position.copy(at);body.rotation.copy(turn)
      applied=false
    },
    clear(){smoke.clear();stub.group.visible=false;drop=undefined},
    // `hidden` covers the 3D map, where the lens is nobody's eye.
    frame(s:Smoking,cam:T.PerspectiveCamera,dt:number,hidden:boolean,carry:{x:number;z:number}){
      clock+=dt
      const outside=body.visible,showing=s.stage!=='out'&&!hidden,flicker=Math.sin(clock*23)*.5+Math.sin(clock*37)*.5
      const holding=s.holding
      cig.group.visible=showing&&(s.lips||holding==='cigarette')
      fire.group.visible=showing&&holding==='lighter'&&s.shown>.01
      arm.visible=showing&&!outside&&s.shown>.01
      if(showing){
        for(const x of saved){x.q.copy(x.node.quaternion);x.p.copy(x.node.position)}
        at.copy(body.position);turn.copy(body.rotation);applied=true
        if(outside){
          body.updateWorldMatrix(true,true)
          frame.setFromAxisAngle(v(0,1,0),body.rotation.y+Math.PI)
          // Sam's lower lip against the head pivot, as in seated.ts.
          eye.copy(pos(head)).add(world(v(0,.035,-.02)))
        }else{
          eye.copy(cam.position);frame.copy(cam.quaternion)
          body.quaternion.copy(frame).multiply(flip)
          body.position.copy(eye).sub(v(0,1.62,0).applyQuaternion(frame))
          body.updateMatrixWorld(true)
        }
        const lighting=holding==='lighter'||s.stage==='light'&&holding==='nothing'&&s.raise<.02
        const low=outside?chest:lighting?flameRest:rest,high=lighting?outside?outerFlame:flameUp:outside?outerMouth:mouth
        const grip=mix(low,high,s.raise)
        if(!outside){
          // A phone held upright sees less than half as far to the side.
          grip.at.x=Math.min(grip.at.x,.32*Math.tan(cam.fov*Math.PI/360)*cam.aspect*-grip.at.z+.03*s.raise)
          grip.at.y-=.24*(1-s.shown);grip.at.x+=.05*(1-s.shown)
          // The hand is never as still as a tripod.
          grip.at.x+=Math.sin(clock*.9)*.0022*(1-s.raise);grip.at.y+=Math.sin(clock*1.6)*.003*(1-s.raise)
        }
        if(s.wrist){grip.along.addScaledVector(grip.palm,-.55*s.wrist).normalize();grip.palm.addScaledVector(grip.along,-grip.palm.dot(grip.along)).normalize()}
        const k=outside?T.MathUtils.smoothstep(s.shown,0,1):1
        if(k>0){
          const {point,along,palm}=pose(grip,lighting,!outside)
          if(holding==='cigarette')set(cig.group,point,palm,along)
          if(lighting){
            const up=world(v(-.05,1,.06))
            set(fire.group,point,palm,up)
            // Upright whatever the wrist does, or the flame would lean.
            fire.group.quaternion.setFromUnitVectors(v(0,1,0),up.normalize())
          }
          if(k<1){
            for(const x of saved){x.node.quaternion.slerp(x.q,1-k);x.node.position.lerp(x.p,1-k)}
            body.updateMatrixWorld(true)
            if(holding==='cigarette')cig.group.position.copy(between(false))
          }
        }
        if(s.lips){
          const g=outside?outerMouth:mouth,p=g.at.clone()
          if(!outside)p.y-=.09*(1-s.lipsIn)
          set(cig.group,world(p).add(eye),world(g.palm),world(g.along))
        }
        cig.set(s.burn,s.glow,flicker)
        fire.light(s.flame,flicker)
        cig.group.updateMatrixWorld(true)
        const tip=cig.group.localToWorld(cig.tip.clone())
        const lit=s.glow>0
        wisp=lit?wisp+dt:0
        const every=device.mobile?.11:.065
        while(wisp>every){
          wisp-=every
          smoke.add(tip,v((Math.random()-.5)*.03,.2+Math.random()*.06,(Math.random()-.5)*.03),2.1+Math.random()*.5,.007,.075,.3,.5)
        }
        breath+=s.exhale*dt*(device.mobile?17:30)
        while(breath>1){
          breath--
          const from=world(outside?v(0,-.065,-.11):v(0,-.085,-.13)).add(eye)
          const blow=world(v((Math.random()-.5)*.3,-.03+(Math.random()-.5)*.24,-.55-Math.random()*1.25))
          blow.x+=carry.x;blow.z+=carry.z
          smoke.add(from,blow,1.8+Math.random()*1.5,.03,.3+Math.random()*.3,device.mobile?.26:.19,1+Math.random()*1.3)
        }
        // The stub leaves the fingers once, in the middle of the flick.
        const now=holding==='cigarette'
        if(held&&!now&&s.stage==='flick'){
          stub.group.visible=true
          stub.group.position.copy(cig.group.position);stub.group.quaternion.copy(cig.group.quaternion)
          const throwing=world(v(.55,.7,-2.6));throwing.x+=carry.x;throwing.z+=carry.z
          drop={v:throwing,spin:14,y:NaN,rest:0}
        }
        held=now
      }else held=false
      if(drop&&dt>0){
        const o=stub.group
        if(drop.rest)drop.rest+=dt
        else{
          drop.v.y-=9.81*dt
          o.position.addScaledVector(drop.v,dt);o.rotateX(drop.spin*dt)
          const floor=ground(o.position.x,o.position.z,o.position.y)+radius
          if(o.position.y<=floor){
            o.position.y=floor;o.rotation.set(0,clock*7,0);drop.rest=dt
          }
        }
        if(drop.rest>40){drop=undefined;o.visible=false}
      }
      if(dt>0)smoke.frame(dt,clock)
    }
  }
}
