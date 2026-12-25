import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {craftFinish,looks,type Look} from './craftFinish.ts'

// A white stork in metres, x forward, y up, z to the right, feet at zero.
// Field-guide size: 1.1 m from bill to tail, two metres across the wings.
// Every flight feather has a bone of its own, so one skinned mesh spreads,
// beats, closes for a dive and folds along the flanks without a second model.
export type StorkPose={open:number;beat:number;effort:number;tuck:number;gear:number;step:number;pace:number;clatter:number;turn:number;soar:number;seconds:number}
type P=T.Vector3
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const coat={white:0xe8e4da,shade:0xd6d0c3,black:0x15161a,sheen:0x23262c,red:0xcc3f26,skin:0x1b1517,eye:0x090808}

const primaries=11,secondaries=13,coverts=9
const neckBones=7,neckStep=.052
const arm={humerus:.2,forearm:.25,hand:.15}
const leg={tibia:.2,tarsus:.235}

// Sequential bone names keep the pose code readable.
const order=['body','tail','head','jaw',...Array.from({length:neckBones},(_,i)=>'neck'+i)]
for(const s of ['L','R']){
  order.push('humerus'+s,'forearm'+s,'hand'+s,'tibia'+s,'tarsus'+s,'foot'+s)
  for(let i=0;i<primaries;i++)order.push('primary'+s+i)
  for(let i=0;i<secondaries;i++)order.push('secondary'+s+i)
  for(let i=0;i<coverts;i++)order.push('covert'+s+i)
}
const slot=new Map(order.map((name,i)=>[name,i]))

function piece(g:T.BufferGeometry,color:number|((x:number,y:number,z:number,out:T.Color)=>void),look:Look,bone:string){
  const geo=g.index?g:g.setIndex([...Array(g.attributes.position.count).keys()])
  for(const name of Object.keys(geo.attributes))if(name!=='position'&&name!=='normal')geo.deleteAttribute(name)
  const at=geo.attributes.position,n=at.count,tone=new T.Color(),colors=new Float32Array(n*3),finish=new Float32Array(n*4),index=new Uint16Array(n*4),weight=new Float32Array(n*4)
  if(typeof color==='number')tone.set(color)
  for(let i=0;i<n;i++){
    if(typeof color!=='number')color(at.getX(i),at.getY(i),at.getZ(i),tone)
    tone.toArray(colors,i*3);finish.set(looks[look],i*4);index[i*4]=slot.get(bone)!;weight[i*4]=1
  }
  return geo.setAttribute('color',new T.BufferAttribute(colors,3)).setAttribute('finish',new T.BufferAttribute(finish,4))
    .setAttribute('skinIndex',new T.BufferAttribute(index,4)).setAttribute('skinWeight',new T.BufferAttribute(weight,4))
}
// A tube along x through [x, y, half height, half width] rings.
function loft(rings:readonly (readonly [number,number,number,number])[],sides:number){
  const position:number[]=[],index:number[]=[]
  for(const [x,y,h,w] of rings)for(let k=0;k<=sides;k++){
    const a=k/sides*2*Math.PI
    position.push(x,y+Math.cos(a)*h,Math.sin(a)*w)
  }
  const row=sides+1
  for(let i=0;i+1<rings.length;i++)for(let k=0;k<sides;k++){
    const a=i*row+k,b=a+1,c=a+row,d=c+1
    index.push(a,b,c,b,d,c)
  }
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(position,3)).setIndex(index)
  g.computeVertexNormals()
  // Close the shading seam where the first and the last side meet.
  const n=g.attributes.normal,p=v(),q=v()
  for(let i=0;i<rings.length;i++){
    p.fromBufferAttribute(n,i*row).add(q.fromBufferAttribute(n,i*row+sides)).normalize()
    n.setXYZ(i*row,p.x,p.y,p.z);n.setXYZ(i*row+sides,p.x,p.y,p.z)
  }
  return g
}
// One feather, a unit long and a unit wide, cambered, with a rounded tip.
function feather(narrow:number,steps=6){
  const position:number[]=[],index:number[]=[],across=[-1,-.12,.12,1]
  for(let i=0;i<=steps;i++){
    const t=i/steps,round=Math.sqrt(Math.max(0,1-Math.max(0,(t-.8)/.2)**2.2))
    const wide=.5*(.55+.45*Math.min(1,t*5))*(1-narrow*Math.max(0,t-.45)/.55)*Math.max(.05,round)
    for(const u of across)position.push(t,(1-u*u)*.05-.035*t*t,u*wide)
  }
  for(let i=0;i<steps;i++)for(let k=0;k<3;k++){
    const a=i*4+k,b=a+1,c=a+4,d=c+1
    index.push(a,b,c,b,d,c)
  }
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(position,3)).setIndex(index)
  g.computeVertexNormals()
  return g
}

function shape(){
  const list:T.BufferGeometry[]=[]
  const plumage=(x:number,y:number,_z:number,out:T.Color)=>out.set(coat.white).lerp(shadeTone,Math.max(0,Math.min(1,-y*5+.1)))
  list.push(piece(loft([[-.27,.03,.012,.02],[-.23,.022,.04,.052],[-.16,.006,.074,.08],[-.07,-.008,.1,.1],[.03,-.012,.112,.108],[.12,-.004,.1,.098],[.19,.012,.078,.078],[.235,.026,.056,.056],[.26,.034,.03,.03]],18),plumage,'cloth','body'))
  // Tail: seven broad white feathers in one fan.
  for(let i=-3;i<=3;i++){
    const g=feather(.1,4).scale(.21-.006*Math.abs(i),1,.062).rotateY(Math.PI-i*.13).translate(0,.004*(3-Math.abs(i)),i*.009)
    list.push(piece(g,i%2?coat.white:coat.shade,'cloth','tail'))
  }
  // The neck bends smoothly: each ring is shared by two neighbouring bones.
  const rows=neckBones*3,rings=Array.from({length:rows+1},(_,i)=>{
    const t=i/rows,r=.026+.036*(1-t)**2.1
    return [t*neckBones*neckStep,-.012*(1-t)*Math.sin(t*Math.PI),r*1.06,r] as const
  })
  const neck=piece(loft(rings,14),coat.white,'cloth','neck0'),skin=neck.attributes.skinIndex,weight=neck.attributes.skinWeight
  for(let i=0;i<skin.count;i++){
    const s=neck.attributes.position.getX(i)/neckStep-.5,a=Math.max(0,Math.min(neckBones-1,Math.floor(s))),b=Math.min(neckBones-1,a+1),k=Math.max(0,Math.min(1,s-a))
    skin.setXYZW(i,slot.get('neck'+a)!,slot.get('neck'+b)!,0,0);weight.setXYZW(i,1-k,k,0,0)
  }
  list.push(neck)
  // Head, dark skin round the eye, the long red bill in two halves.
  list.push(piece(loft([[-.032,-.002,.006,.006],[-.026,0,.022,.021],[-.006,.005,.032,.028],[.02,.006,.034,.029],[.046,.002,.027,.023],[.066,-.002,.0185,.016]],14),coat.white,'cloth','head'))
  for(const s of [-1,1]){
    list.push(piece(new T.SphereGeometry(1,10,6).scale(.0125,.007,.004).rotateY(s*-.22).translate(.037,.0085,s*.0225),coat.skin,'vinyl','head'))
    list.push(piece(new T.SphereGeometry(.0052,8,6).translate(.035,.0095,s*.0247),coat.eye,'lens','head'))
  }
  const bill=(x:number,_y:number,_z:number,out:T.Color)=>out.set(coat.red).multiplyScalar(x<.075?.72:1)
  list.push(piece(loft([[.058,.002,.0135,.0125],[.075,.001,.0125,.0105],[.13,-.001,.0085,.0068],[.19,-.004,.005,.0042],[.236,-.0068,.0012,.0012]],10),bill,'vinyl','head'))
  list.push(piece(loft([[-.006,-.002,.0085,.0105],[.012,-.002,.0085,.0095],[.07,-.001,.006,.0062],[.13,0,.0038,.0038],[.172,.001,.001,.001]],10),bill,'vinyl','jaw'))
  for(const side of ['L','R']){
    const s=side==='L'?-1:1
    list.push(piece(loft([[-.03,0,.034,.036],[.04,0,.038,.05],[.13,0,.028,.044],[arm.humerus+.01,0,.022,.032]],10),coat.white,'cloth','humerus'+side))
    list.push(piece(loft([[-.012,0,.022,.03],[.08,0,.022,.034],[.18,0,.016,.026],[arm.forearm+.008,0,.013,.02]],10),coat.white,'cloth','forearm'+side))
    list.push(piece(loft([[-.01,0,.013,.02],[.06,0,.012,.022],[.12,0,.008,.016],[arm.hand+.02,0,.002,.004]],8),coat.white,'cloth','hand'+side))
    for(let i=0;i<primaries;i++)list.push(piece(feather(.5,7).scale(1,.5,1),quill(i>5?coat.black:coat.sheen),'cloth','primary'+side+i))
    for(let i=0;i<secondaries;i++)list.push(piece(feather(.12,5).scale(1,.5,1),quill(i>9?coat.white:coat.black),'cloth','secondary'+side+i))
    // Two rows of white coverts close the wing above and below the quills.
    for(let i=0;i<coverts;i++){
      const tone=i%2?coat.white:0xe1dcd1
      list.push(piece(mergeGeometries([feather(.15,4).scale(1,.5,1).translate(0,.011,0),feather(.15,4).scale(.92,.5,1).translate(0,-.013,0),feather(.2,3).scale(.6,.5,1.05).translate(-.01,.017,0)]),tone,'cloth','covert'+side+i))
    }
    // Feathered thigh, then bare red shins, joints and toes.
    list.push(piece(loft([[-.03,0,.03,.03],[.03,0,.04,.036],[.09,0,.024,.022],[.115,0,.0095,.0095]],10),coat.white,'cloth','tibia'+side))
    list.push(piece(new T.CylinderGeometry(.0072,.0068,leg.tibia-.09,8).rotateZ(-Math.PI/2).translate(.09+(leg.tibia-.09)/2,0,0),coat.red,'vinyl','tibia'+side))
    list.push(piece(new T.SphereGeometry(.0125,8,6).scale(1.25,1,.9),coat.red,'vinyl','tarsus'+side))
    list.push(piece(new T.CylinderGeometry(.0058,.0066,leg.tarsus,8).rotateZ(-Math.PI/2).translate(leg.tarsus/2,0,0),coat.red,'vinyl','tarsus'+side))
    for(const [turn,length] of [[-.42,.068],[0,.078],[.42,.066],[Math.PI,.024]]){
      list.push(piece(new T.CylinderGeometry(.0024,.0056,length,6).rotateZ(-Math.PI/2).translate(length/2,.005,0).rotateY(turn),coat.red,'vinyl','foot'+side))
    }
  }
  const g=mergeGeometries(list)
  for(const part of list)part.dispose()
  return g
}
const shadeTone=new T.Color(coat.shade)
// The shaft catches light, the web darkens towards the inner edge.
function quill(tone:number){
  return (x:number,_y:number,z:number,out:T.Color)=>out.set(tone).multiplyScalar((Math.abs(z)<.1?1.35:1)*(.92+.16*x))
}

// The skeleton is a list of matrices written by hand each frame. Bones carry
// their place in the model directly, which skips three's scene graph.
export function storkRig(){
  const bones=order.map(()=>{const b=new T.Bone();b.matrixAutoUpdate=b.matrixWorldAutoUpdate=false;return b})
  const inverses=order.map(name=>name.startsWith('neck')?new T.Matrix4().makeTranslation(-Number(name.slice(4))*neckStep,0,0):new T.Matrix4())
  const at=(name:string)=>bones[slot.get(name)!].matrixWorld
  const X=v(),Y=v(),Z=v(),frame=new T.Matrix4(),scale=v()
  // Place a bone: x runs along `along`, y as close to `up` as it goes.
  const lay=(name:string,from:P,along:P,up:P,length=1,width=1)=>{
    X.copy(along).normalize();Z.crossVectors(X,up).normalize();Y.crossVectors(Z,X)
    at(name).makeBasis(X,Y,Z).setPosition(from).scale(scale.set(length,1,width))
  }
  const body=new T.Matrix4(),turn=new T.Euler(0,0,0,'YZX')
  const local=(x:number,y:number,z:number)=>v(x,y,z).applyMatrix4(body)
  const dir=(x:number,y:number,z:number)=>v(x,y,z).transformDirection(body)
  function pose(p:StorkPose){
    const shut=1-p.open,flight=p.open,stand=p.gear*shut
    const stride=Math.min(1,Math.abs(p.pace)/.6)*shut
    // Body: level in the air, nose up over the legs on the ground.
    const throb=Math.sin(p.beat),power=p.effort*flight
    turn.set(0,0,mix(.03,.5,shut))
    body.makeRotationFromEuler(turn).setPosition(0,mix(.5,.497-.02*stride,shut)-.035*throb*power+.008*Math.abs(Math.sin(p.step))*stride,0)
    at('body').copy(body)
    const fan=Math.max(p.gear*flight,Math.abs(p.turn)*.4,p.soar*.75)
    lay('tail',local(-.21,.025,0),dir(1,-.05-.35*p.gear*flight+.1*shut,p.turn*.12*flight),dir(0,1,0),1,.5+.7*fan*flight+.12*flight)

    // Neck: stretched out in the air, an S on the ground, thrown back over
    // the shoulders for the bill clatter.
    const call=p.clatter>0?Math.min(1,p.clatter*4,(1.9-p.clatter)*3.2)*shut:0
    const nod=Math.sin(p.step*2)*.1*stride,look=Math.sin(p.seconds*.7)*.12*shut
    let joint=local(.215,.02,0)
    const s=[.55,1.25,1.85,2.05,1.75,1.25,.75],back=[.9,1.6,2.1,2.35,2.55,2.75,2.95]
    for(let i=0;i<neckBones;i++){
      const straight=-.1+.03*i,a=mix(mix(straight,s[i]+(i>3?-nod:nod),shut),back[i],call),side=look*i/neckBones
      const along=v(Math.cos(a)*Math.cos(side),Math.sin(a),Math.sin(side)*Math.cos(a))
      lay('neck'+i,joint,along,v(-Math.sin(a),Math.cos(a),0))
      joint=joint.clone().addScaledVector(along,neckStep)
    }
    const tip=mix(mix(-.02,-.16,shut),2.75,call),face=look*1.6
    const ahead=v(Math.cos(tip)*Math.cos(face),Math.sin(tip),Math.sin(face)*Math.cos(tip)),crown=v(-Math.sin(tip),Math.cos(tip),0)
    lay('head',joint.clone().addScaledVector(ahead,.012),ahead,crown)
    const gape=call*(.09+.09*Math.sin(p.seconds*62)),drop=joint.clone().addScaledVector(ahead,.072).addScaledVector(crown,-.009)
    lay('jaw',drop,ahead.clone().addScaledVector(crown,-gape),crown)

    for(const side of ['L','R'])wing(p,side,side==='L'?-1:1,power)
    for(const side of ['L','R'])limb(p,side,side==='L'?-1:1,stand,stride)
  }
  function wing(p:StorkPose,side:string,s:number,power:number){
    // `fold` closes the joints: fully on the ground, partly in a dive and a
    // little on every upstroke.
    const up=Math.max(0,Math.cos(p.beat))*power
    const fold=Math.max(1-p.open,p.tuck*.62*p.open,up*.24),flat=1-fold
    const beat=(lag:number)=>Math.sin(p.beat-lag)*power
    const rest=(.1+.05*p.soar)*p.open,brake=p.gear*p.open
    const rise=[rest+.52*beat(0)+.16*brake,rest*.45+.62*beat(.45)+.1*brake,rest*.9+.78*beat(.95)+.05*brake].map(a=>a*Math.min(1,flat*1.6)*p.open)
    const run=(sweep:number,lift:number)=>dir(Math.sin(sweep)*Math.cos(lift),Math.sin(lift),s*Math.cos(sweep)*Math.cos(lift))
    const twist=.16*brake+.1*Math.max(0,-Math.cos(p.beat))*power
    // Upper side of the wing: up when open, outwards when folded.
    // The inner feathers lie over the back, the outer ones along the flank.
    const closed=1-p.open,cover=(q:number)=>dir(mix(0,-twist,p.open),mix(mix(1,.3,q),1,p.open),s*closed*mix(.5,1,q)),lid=cover(1)
    const tuckIn=(root:P,q:number)=>root.addScaledVector(dir(0,1,0),closed*mix(.03,-.03,q)).addScaledVector(dir(0,0,-s),closed*mix(.05,.0,q))
    const h=run(mix(-.12,-1.42,fold),rise[0]-.12*(1-p.open)),f=run(mix(.17,1.66,fold),rise[1]-.1*(1-p.open)),k=run(mix(-.14,-1.56,fold),rise[2]-.12*(1-p.open))
    const shoulder=local(.12,.052,s*.07),elbow=shoulder.clone().addScaledVector(h,arm.humerus),wrist=elbow.clone().addScaledVector(f,arm.forearm)
    lay('humerus'+side,shoulder,h,lid);lay('forearm'+side,elbow,f,lid);lay('hand'+side,wrist,k,lid)
    // Secondaries hang from the forearm, the inner ones from the upper arm.
    const aft=(sweep:number,lift:number)=>run(mix(sweep,-1.53,Math.min(1,fold*1.15)),lift)
    const trail=-.05*p.open-.18*brake-.13*(1-p.open)
    for(let i=0;i<secondaries;i++){
      const t=i/(secondaries-1),inner=i>8,share=inner?(i-8)/5:(i+.3)/8.6
      const root=inner?elbow.clone().addScaledVector(h,-arm.humerus*share*.92):wrist.clone().addScaledVector(f,-arm.forearm*share)
      const q=1-t
      tuckIn(root,q).addScaledVector(cover(q),-.009).addScaledVector(dir(-1,0,0),.03*p.open)
      lay('secondary'+side+i,root,aft(-1.4-.12*t,trail+rise[1]*.25*(1-t)),cover(q),mix(inner?.29:.32,inner?.3:.26,closed),inner?.12:.08)
    }
    for(let i=0;i<coverts;i++){
      const t=i/(coverts-1),outer=t<.5,share=outer?t*2:(t-.5)*2
      const root=outer?wrist.clone().addScaledVector(f,-arm.forearm*share):elbow.clone().addScaledVector(h,-arm.humerus*share)
      const q=1-t,top=cover(q)
      tuckIn(root,q).addScaledVector(top,.004+.008*closed).addScaledVector(dir(1,0,0),-.012)
      lay('covert'+side+i,root,aft(-1.42-.1*t,trail*.7),top,.205,mix(.095,.115,p.open))
    }
    // Primaries fan out from the hand; the outer ones part like fingers and
    // bend up under the load.
    const load=(.2*p.soar+.12*(1-power)+.3*Math.max(0,-Math.cos(p.beat))*power+.12*brake)*p.open*(1-p.tuck*.7)
    for(let i=0;i<primaries;i++){
      const t=i/(primaries-1),root=wrist.clone().addScaledVector(k,arm.hand*(.06+.94*t))
      const sweep=mix(-1.36,-.02,t**.92),finger=Math.max(0,t-.45)/.55
      const long=mix(.3,.45,Math.sin(Math.min(1,t*1.25)*Math.PI/2))*(1-.13*Math.max(0,t-.8)/.2)
      root.addScaledVector(lid,-.0025*i*(1-p.open))
      lay('primary'+side+i,root,aft(sweep,rise[2]*.8+load*finger**1.2*(1+.2*(i%2))-.1*(1-p.open)),lid,long*mix(1,.8,1-p.open),mix(.074,.05,finger))
    }
  }
  function limb(p:StorkPose,side:string,s:number,stand:number,stride:number){
    const hip=local(-.045,-.055,s*.05),phase=p.step+(s>0?Math.PI:0)
    const reach=leg.tibia+leg.tarsus
    // Foot: under the body and stepping, let down before a landing, or
    // trailing behind the tail.
    const down=p.open<.5?1:p.gear,swing=Math.cos(phase)*.13*stride,raise=Math.max(0,Math.sin(phase))*.12*stride*Math.sign(p.pace||1)
    const ground=v(.0+swing,.012+Math.abs(raise),s*.045),hang=v(hip.x+.05,hip.y-reach*.96,s*.055),behind=v(hip.x-reach*.99,hip.y+.02,s*.03)
    const foot=behind.lerp(hang.lerp(ground,Math.max(stand,1-p.open)),down*down*(3-2*down))
    const d=foot.clone().sub(hip),length=Math.min(reach*.998,d.length()),along=d.normalize()
    // The joint seen on a bird's leg is its ankle, so it bends backwards.
    const bend=v(-1,-.2,0).addScaledVector(along,-v(-1,-.2,0).dot(along))
    if(bend.lengthSq()<.02)bend.set(0,-1,0).addScaledVector(along,along.y)
    bend.normalize()
    const a=(leg.tibia**2-leg.tarsus**2+length**2)/(2*length),h=Math.sqrt(Math.max(0,leg.tibia**2-a*a))
    const ankle=hip.clone().addScaledVector(along,a).addScaledVector(bend,h),end=hip.clone().addScaledVector(along,length)
    const shin=ankle.clone().sub(hip),cannon=end.clone().sub(ankle),plane=v(0,0,1)
    lay('tibia'+side,hip,shin,plane.clone().cross(shin));lay('tarsus'+side,ankle,cannon,plane.clone().cross(cannon))
    const toe=v(1,0,0).lerp(cannon.clone().normalize(),1-down).add(v(.0,-.5*raise*4,0))
    lay('foot'+side,end.addScaledVector(v(0,1,0),-.012*down),toe,v(-toe.y,Math.max(.05,toe.x),0))
  }
  return {bones,inverses,feathers:bones.filter((_,i)=>order[i].startsWith('primary')),pose}
}

const glide:StorkPose={open:1,beat:0,effort:0,tuck:0,gear:0,step:0,pace:0,clatter:0,turn:.5,soar:1,seconds:0}

// The player's bird: one mesh, one draw.
export function storkModel(){
  const geometry=shape(),material=craftFinish(),rig=storkRig()
  const mesh=new T.SkinnedMesh(geometry,material),skeleton=new T.Skeleton(rig.bones,rig.inverses)
  mesh.name='stork'
  // The bones already stand in model space: nothing to undo.
  mesh.bindMode=T.DetachedBindMode
  mesh.bind(skeleton,new T.Matrix4())
  // Three would measure the bones. Every posture fits this ball.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.5,0),1.4)
  mesh.castShadow=mesh.receiveShadow=true
  const group=new T.Group()
  group.name='player-stork'
  group.rotation.order='YZX'
  group.add(mesh)
  rig.pose(glide)
  // The same bird frozen on open wings, for the ones circling far away.
  function soaring(count:number){
    rig.pose(glide)
    const g=geometry.clone(),at=g.attributes.position,normal=g.attributes.normal,skin=g.attributes.skinIndex,weight=g.attributes.skinWeight
    const m=rig.bones.map((b,i)=>new T.Matrix4().multiplyMatrices(b.matrixWorld,rig.inverses[i])),p=v(),q=v(),sum=v()
    for(let i=0;i<at.count;i++){
      p.fromBufferAttribute(at,i);sum.set(0,0,0)
      for(let k=0;k<2;k++)if(weight.getComponent(i,k))sum.addScaledVector(q.copy(p).applyMatrix4(m[skin.getComponent(i,k)]),weight.getComponent(i,k))
      at.setXYZ(i,sum.x,sum.y-.5,sum.z)
      q.fromBufferAttribute(normal,i).transformDirection(m[skin.getX(i)])
      normal.setXYZ(i,q.x,q.y,q.z)
    }
    g.deleteAttribute('skinIndex').deleteAttribute('skinWeight')
    const flock=new T.InstancedMesh(g,material,count)
    flock.name='soaring-storks';flock.count=0
    flock.boundingSphere=new T.Sphere()
    return flock
  }
  return {group,mesh,pose:rig.pose,soaring,
    dispose(){geometry.dispose();material.dispose();skeleton.dispose();group.removeFromParent()}}
}
