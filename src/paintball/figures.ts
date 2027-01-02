import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {footballer} from '../matchday/players.ts'
import {blobMap} from '../matchday/paint.ts'
import {merge} from './shapes.ts'
import {turnTo,type State} from './rules.ts'

// The players: the footballer of the arena (data/footballer.mjs) in overalls and a
// toy helmet. His legs run from his own clips and turn to where he goes; the upper
// body keeps to where he aims, with both hands on a plastic blaster.

const unit=1/8000
/** Blue has a round badge, yellow a triangle. */
export const teamColour=[0x2f7df0,0xffb21e] as const
const paces=[1.5,3.7,6.6]
/** Where the shoulders turn up and down. */
const pivot=new T.Vector3(0,1.42,0)

type V=[number,number,number]
const v3=(p:V)=>new T.Vector3(...p)
/** Shoulder, elbow and wrist as the figure was made, on his left. */
const rest={s:[.17,1.45,.02] as V,e:[.366,1.235,.042] as V,w:[.5,1.095,.2] as V}
/** The moves of upper arm, forearm and hand that bring a wrist to a point. */
function reach(left:boolean,to:V,pole:V):T.Matrix4[]{
  const x=left?1:-1,flip=([a,b,c]:V)=>new T.Vector3(a*x,b,c),s=flip(rest.s),e=flip(rest.e),w=flip(rest.w)
  const a=s.distanceTo(e),b=e.distanceTo(w),goal=v3(to),line=goal.clone().sub(s),d=Math.min(line.length(),(a+b)*.995)
  line.normalize()
  const along=(a*a-b*b+d*d)/(2*d),side=v3(pole).addScaledVector(line,-v3(pole).dot(line)).normalize()
  const elbow=s.clone().addScaledVector(line,along).addScaledVector(side,Math.sqrt(Math.max(0,a*a-along*along))),wrist=s.clone().addScaledVector(line,d)
  const turn=(from:T.Vector3,to0:T.Vector3,at:T.Vector3,to1:T.Vector3)=>{
    const q=new T.Quaternion().setFromUnitVectors(to0.clone().sub(from).normalize(),to1.clone().sub(at).normalize())
    return new T.Matrix4().makeTranslation(at).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(from.clone().negate()))
  }
  return [turn(s,e,s,elbow),turn(e,w,elbow,wrist),turn(e,w,elbow,wrist)]
}
// Left arm is bones 6 to 8, right arm 13 to 15.
const hold=[...reach(true,[-.05,1.25,.43],[.5,-1,-.2]),...reach(false,[-.15,1.24,.25],[-.8,-.7,-.3])]
const up=[...reach(true,[.34,1.93,.06],[1,0,0]),...reach(false,[-.34,1.93,.06],[-1,0,0])]

type Man=Awaited<ReturnType<typeof footballer>>
function suit({map,poses}:Man){
  const m=new T.MeshStandardMaterial({map,roughness:.78,side:T.DoubleSide})
  m.name='Paintball players'
  m.customProgramCacheKey=()=>'paintball-player'
  m.onBeforeCompile=s=>{
    s.uniforms.paintPoses={value:poses.texture};s.uniforms.paintHold={value:hold};s.uniforms.paintUp={value:up}
    s.uniforms.paintTeams={value:teamColour.map(c=>new T.Color(c))}
    s.vertexShader=`
      #define USE_SKINNING
      attribute vec4 skinIndex,skinWeight;
      attribute vec4 paintPose,paintBody;
      attribute vec2 paintTeam;
      attribute float _part;
      const mat4 bindMatrix=mat4(1.);
      const mat4 bindMatrixInverse=mat4(1.);
      uniform highp sampler2D paintPoses;
      uniform mat4 paintHold[6],paintUp[6];
      varying vec3 vBody;
      flat varying float vPart,vTeam;
      vec4 paintRow(int x,float t){
        int y=int(t);
        return mix(texelFetch(paintPoses,ivec2(x,y),0),texelFetch(paintPoses,ivec2(x,y+1),0),fract(t));
      }
      mat3x4 paintBone(int x,float t){return mat3x4(paintRow(x,t),paintRow(x+1,t),paintRow(x+2,t));}
      mat4 paintTurnX(float a,vec3 p){float c=cos(a),s=sin(a);return mat4(1.,0.,0.,0., 0.,c,s,0., 0.,-s,c,0., 0.,p.y-c*p.y+s*p.z,p.z-s*p.y-c*p.z,1.);}
      mat4 paintTurnY(float a){float c=cos(a),s=sin(a);return mat4(c,0.,-s,0., 0.,1.,0.,0., s,0.,c,0., 0.,0.,0.,1.);}
      // paintBody: how far the hips are from where they stand still, aim up, turn of the legs.
      mat4 getBoneMatrix(float index){
        int b=int(index+.5);
        mat4 lift=mat4(1.);
        lift[3].y=paintBody.x;lift[3].z=paintBody.y;
        if(b>=6&&b<=8||b>=13&&b<=15){
          int i=b>8?b-10:b-6;
          return lift*paintTurnX(-paintBody.z*(1.-paintPose.w),vec3(0.,${pivot.y.toFixed(2)},0.))*(paintHold[i]*(1.-paintPose.w)+paintUp[i]*paintPose.w);
        }
        if(b>=2&&b<=5||b==12)return lift;
        mat3x4 a=paintBone(b*3,paintPose.x);
        if(paintPose.z>.001)a=a*(1.-paintPose.z)+paintBone(b*3,paintPose.y)*paintPose.z;
        return paintTurnY(b==1?paintBody.w*.4:paintBody.w)*transpose(mat4(a[0],a[1],a[2],vec4(0.,0.,0.,1.)));
      }
    `+s.vertexShader
      .replace('#include <skinning_pars_vertex>','')
      .replace('#include <begin_vertex>',`
        vec3 transformed=position*${unit};
        vBody=transformed;vPart=_part;vTeam=paintTeam.x;
        // The helmet is over the head: no hair, no face.
        if(_part>4.5||transformed.y>1.56)transformed=vec3(0.,1.55,0.);
        // Loose overalls.
        else if(_part<3.5)transformed+=normal*.012;
      `)
    s.fragmentShader=`
      uniform vec3 paintTeams[2];
      varying vec3 vBody;
      flat varying float vPart,vTeam;
    `+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      {
        int part=int(vPart+.5);
        float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)),side=abs(vBody.x);
        vec3 b=vBody,team=paintTeams[vTeam>.5?1:0],dark=vec3(.035,.042,.055);
        float arm=dot(vec3(side-.207,b.y-1.417,b.z-.022),vec3(.58,-.67,.47))*step(.19,side)*step(.7,b.y);
        if(part==0)diffuseColor.rgb=b.y>1.47?vec3(.03):arm>.41?vec3(.05):arm>.0?team*(.75+.5*value):dark*(.8+value);
        else if(part==1){
          // The badge of the team on the back and the chest: a disc or a triangle.
          vec2 q=vec2(b.x,b.y-1.27);
          float disc=step(length(q),.085),tri=step(-.07,q.y)*step(abs(q.x),(.1-q.y)*.56);
          vec3 cloth=mix(team,vec3(.95),(vTeam>.5?tri:disc)*step(.03,abs(b.z)));
          if(b.y<1.05)cloth=team*.55;
          diffuseColor.rgb=cloth*clamp(value/.36,.45,1.2);
        }else if(part==4)diffuseColor.rgb=vec3(.3,.3,.31)*(.6+value);
        else diffuseColor.rgb=dark*(1.+value);
        // Knee pads.
        if(part!=1&&part!=4&&abs(b.y-.5)<.075&&b.z>.0)diffuseColor.rgb=team*.8;
        diffuseColor.a=1.;
      }
    `)
  }
  return m
}

const box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new T.BoxGeometry(w,h,d).translate(x,y,z)
const tube=(r:number,l:number,x:number,y:number,z:number,n=10)=>new T.CylinderGeometry(r,r,l,n).rotateX(Math.PI/2).translate(x,y,z)
/** A toy, and made to look like one: fat, bright and round. Along z, the grip near the right hand. */
const blaster=(team:number)=>merge([
  [box(.075,.1,.34,-.14,1.35,.36),team],[tube(.05,.1,-.14,1.36,.19),0xf4f5f7],
  [tube(.026,.26,-.14,1.37,.64),0xf4f5f7],[tube(.042,.05,-.14,1.37,.77),0xff7a2f],
  [box(.05,.13,.055,-.14,1.25,.27),0x23262c],[box(.05,.1,.06,-.1,1.27,.45),0x23262c],
  // The hopper with the balls.
  [new T.SphereGeometry(.078,12,8).scale(1,.8,1.25).translate(-.14,1.49,.36),0xff7a2f],[new T.CylinderGeometry(.026,.03,.06,8).translate(-.14,1.42,.38),0x23262c],
])
const helmet=(team:number)=>merge([
  [new T.SphereGeometry(1,16,12).scale(.132,.158,.158).translate(0,1.69,.03),team],
  // The visor and a stripe over the top.
  [new T.SphereGeometry(1,16,8,Math.PI*1.12,Math.PI*.76,Math.PI*.33,Math.PI*.26).rotateY(Math.PI).scale(.139,.165,.17).translate(0,1.69,.03),0x10202c],
  [box(.03,.02,.2,0,1.845,.03),0xf4f5f7],
  [new T.SphereGeometry(1,12,8).scale(.075,.06,.07).translate(0,1.59,.13),0x23262c],
  [new T.CylinderGeometry(.03,.03,.03,10).rotateZ(Math.PI/2).translate(.13,1.67,.02),0xf4f5f7],[new T.CylinderGeometry(.03,.03,.03,10).rotateZ(Math.PI/2).translate(-.13,1.67,.02),0xf4f5f7],
])

export type Body={u:number,v:number,y:number,vu:number,vv:number,yaw:number,pitch:number,team:0|1,state:State,
  /** Seconds since he was painted. */
  out:number}
type Motion={yaw:number,cycle:number,speed:number,legs:number,up:number}
/** Seconds a painted player stands with his hands up before he leaves. */
export const standing=1.15

export async function figures(size:number){
  const man=await footballer(),{poses}=man,group=new T.Group(),last=poses.frames-1,data=poses.texture.image.data as Float32Array,wide=poses.texture.image.width
  group.name='Paintball players'
  const cloth=suit(man),plastic=new T.MeshStandardMaterial({vertexColors:true,roughness:.35})
  const sphere=new T.Sphere(new T.Vector3(),40)
  const fixed=<M extends T.InstancedMesh>(m:M)=>{m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.boundingSphere=sphere;m.count=0;m.receiveShadow=true;group.add(m);return m}
  const levels=(device.mobile?[[1,11],[2,1e9]]:[[0,6],[1,24],[2,1e9]]).map(([level,far])=>{
    const from=man.levels[level],g=new T.BufferGeometry()
    for(const [key,a] of Object.entries(from.attributes))g.setAttribute(key,a)
    g.setIndex(from.index)
    const many=(n:number)=>new T.InstancedBufferAttribute(new Float32Array(size*n),n).setUsage(T.DynamicDrawUsage)
    const pose=many(4),body=many(4),team=many(2)
    g.setAttribute('paintPose',pose);g.setAttribute('paintBody',body);g.setAttribute('paintTeam',team)
    return {mesh:fixed(new T.InstancedMesh(g,cloth,size)),pose,body,team,far}
  })
  const gear=teamColour.map(c=>({blaster:fixed(new T.InstancedMesh(blaster(c),plastic,size)),helmet:fixed(new T.InstancedMesh(helmet(c),plastic,size))}))
  const shade=fixed(new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:blobMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),size))
  shade.renderOrder=1
  const motion:Motion[]=Array.from({length:size},(_,i)=>({yaw:0,cycle:i*.37%1,speed:0,legs:0,up:0}))
  const matrix=new T.Matrix4(),part=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Vector3(0,1,0),at=new T.Vector3(),one=new T.Vector3(1,1,1),axis=new T.Vector3(1,0,0),eye=new T.Vector3()
  /** How far the hips of a pose are from those of the standing figure. */
  const hips=(row:number,line:number)=>{const k=Math.floor(row)*wide*4+line*4,f=row%1,at=(k:number)=>data[k+1]*.98+data[k+3]-(line===1?.98:0);return at(k)*(1-f)+at(k+wide*4)*f}
  return {
    group,
    frame(men:readonly(Body|undefined)[],dt:number,camera:T.Vector3){
      eye.copy(camera);group.worldToLocal(eye)
      for(const l of levels)l.mesh.count=0
      for(const g of gear)g.blaster.count=g.helmet.count=0
      shade.count=0
      men.forEach((m,i)=>{
        if(!m||m.state==='bench'||m.state==='out'&&m.out>standing)return
        const o=motion[i],ease=(rate:number)=>1-Math.exp(-dt*rate)
        o.yaw+=turnTo(o.yaw,m.yaw)*(dt?ease(24):1)
        const fast=m.state==='out'?0:Math.hypot(m.vu,m.vv)
        o.speed+=(fast-o.speed)*ease(10)
        // The legs go where he goes; backwards they run backwards.
        let way=fast>.4?turnTo(o.yaw,Math.atan2(m.vv,m.vu)):0
        const back=Math.abs(way)>1.9
        if(back)way=turnTo(0,way+Math.PI)
        o.legs+=(Math.max(-1.2,Math.min(1.2,way))-o.legs)*ease(9)
        o.up+=(Number(m.state==='out')-o.up)*ease(12)
        const g=o.speed<paces[1]?Math.max(0,(o.speed-paces[0])/(paces[1]-paces[0])):1+Math.min(1,(o.speed-paces[1])/(paces[2]-paces[1]))
        const from=Math.min(1,Math.floor(g)),mix=g-from,length=poses.cycles[from]*(1-mix)+poses.cycles[from+1]*mix
        o.cycle=(o.cycle+dt*(o.speed<.25?.45:Math.max(.5,o.speed/length)*(back?-1:1))+1)%1
        const c=o.cycle*last,a=poses.row(from?'jog':'walk')+c
        let b=poses.row(from?'run':'jog')+c,k=mix
        if(o.speed<1){b=poses.row('idle')+c;k=1-Math.max(0,(o.speed-.25)/.75)}
        const y=hips(a,1)*(1-k)+hips(b,1)*k,z=Math.max(-.05,Math.min(.09,hips(a,2)*(1-k)+hips(b,2)*k))
        const size=.97+(i*7%5)*.014
        q.setFromAxisAngle(turn,Math.PI/2-o.yaw)
        matrix.compose(at.set(m.u,m.y,m.v),q,one.setScalar(size))
        const l=levels.find(l=>eye.distanceTo(at)<l.far)!,n=l.mesh.count++
        l.mesh.setMatrixAt(n,matrix)
        l.pose.setXYZW(n,a,b,k,o.up);l.body.setXYZW(n,y,z,m.pitch,-o.legs);l.team.setXY(n,m.team,i)
        const kit=gear[m.team],lift=(p:number)=>part.makeTranslation(0,y+pivot.y,z).multiply(new T.Matrix4().makeRotationFromQuaternion(q.setFromAxisAngle(axis,-p))).multiply(new T.Matrix4().makeTranslation(0,-pivot.y,0)).premultiply(matrix)
        kit.helmet.setMatrixAt(kit.helmet.count++,lift(m.pitch*.5))
        if(m.state!=='out')kit.blaster.setMatrixAt(kit.blaster.count++,lift(m.pitch))
        shade.setMatrixAt(shade.count++,matrix.compose(at.set(m.u,m.y+.025,m.v),q.identity(),one.set(1.15,1,1.15)))
      })
      for(const {mesh,pose,body,team} of levels){mesh.visible=mesh.count>0;for(const a of [mesh.instanceMatrix,pose,body,team])a.needsUpdate=true}
      for(const g of gear)for(const m of [g.blaster,g.helmet]){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true}
      shade.instanceMatrix.needsUpdate=true
    },
    dispose(){
      group.removeFromParent()
      for(const o of group.children)if(o instanceof T.InstancedMesh){o.geometry.dispose();o.dispose()}
      cloth.dispose();plastic.dispose();poses.texture.dispose()
      const m=shade.material as T.MeshBasicMaterial;m.map?.dispose();m.dispose()
    }
  }
}
export type Figures=Awaited<ReturnType<typeof figures>>
