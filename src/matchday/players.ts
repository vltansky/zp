import * as T from 'three'
import {arenaCentre,arenaGrass,arenaLevel,arenaPoint,arenaTilt} from '../arenaPlan.ts'
import {device} from '../deviceProfile.ts'
import type {Scan} from './fans.ts'
import {shirtNumbers,type MatchState} from './match.ts'
import {ballMap,blobMap,numberMap} from './paint.ts'
import {poseFrames,poseRow,type Baked,type PoseName} from './poses.ts'

// The 22 players and the referee of the Super Cup: one scanned passer-by of
// the street crowd in every kit, skinned on the GPU from the baked poses.
// All figures are instances of the 2200-triangle level; on a desktop the few
// within 12 m of the eye take the full scan. With the ball and the contact
// shadows that is three or four draw calls for the whole match.

const unit=1/8000,ballRadius=.11
// Kits of 4 July 2010: pattern (1 stripes, 2 chest band, 3 collar), shirt,
// trim, shorts, socks and the ink of the number.
const kits:[number,number,number,number,number,number][]=[
  [1,0xf26522,0x15120f,0x15120f,0xf26522,0xffffff],
  [0,0x52b848,0x2d6a2a,0x1d2124,0x52b848,0x15120f],
  [2,0xf3f5f8,0x1b57b5,0xf3f5f8,0xf3f5f8,0x1b57b5],
  [0,0xe8c22a,0x8c6c12,0x1d2124,0xe8c22a,0x15120f],
  [3,0x181a1d,0xd9dcdf,0x181a1d,0x181a1d,0xffffff],
]

/** Share of each vertex on the legs and, below the waist, the pelvis: shorts,
 * socks and boots go there whatever the scanned person wore. The head is negative:
 * there the scan marks the hair the way it marks the shirt below. */
function withLegs(g:T.BufferGeometry,baked:Baked){
  const legs=new Set(baked.names.flatMap((n,i)=>/^(thigh|calf|foot|ball)/.test(n)?[i]:[])),pelvis=baked.names.indexOf('pelvis'),head=baked.names.indexOf('head')
  const index=g.getAttribute('skinIndex'),weight=g.getAttribute('skinWeight'),position=g.getAttribute('position')
  const share=new Float32Array(index.count)
  for(let i=0;i<index.count;i++)for(let c=0;c<4;c++){
    const bone=index.getComponent(i,c)
    if(bone===head)share[i]-=weight.getComponent(i,c)
    else if(legs.has(bone)||bone===pelvis&&position.getY(i)*unit<.98)share[i]+=weight.getComponent(i,c)
  }
  const out=new T.BufferGeometry()
  for(const [key,a] of Object.entries(g.attributes))out.setAttribute(key,a)
  out.setIndex(g.index)
  out.setAttribute('playerLeg',new T.BufferAttribute(share,1))
  return out
}

function kitMaterial(scan:Scan,baked:Baked,numbers:T.Texture){
  const m=new T.MeshStandardMaterial({map:scan.map,roughness:.8})
  m.name='Matchday players'
  const colour=new T.Color(),table=kits.flatMap(([pattern,...inks])=>inks.map((c,i)=>{
    colour.set(c)
    return new T.Vector4(colour.r,colour.g,colour.b,i?0:pattern)
  }))
  m.customProgramCacheKey=()=>'matchday-player'
  m.onBeforeCompile=s=>{
    s.uniforms.fanPoses={value:baked.texture}
    s.uniforms.playerNumbers={value:numbers}
    s.uniforms.playerKits={value:table}
    s.uniforms.shirtMean={value:scan.shirtMean}
    s.uniforms.hairMean={value:scan.hairMean}
    s.vertexShader=`
      #define USE_SKINNING
      attribute vec4 skinIndex;
      attribute vec4 skinWeight;
      attribute vec4 playerPose,playerKit;
      attribute float playerLeg;
      const mat4 bindMatrix=mat4(1.);
      const mat4 bindMatrixInverse=mat4(1.);
      uniform highp sampler2D fanPoses;
      flat varying vec4 vKit;
      varying vec3 vBody;
      varying float vLeg;
      vec4 playerJoint(int x,float t){
        int y=int(t);
        return mix(texelFetch(fanPoses,ivec2(x,y),0),texelFetch(fanPoses,ivec2(x,y+1),0),fract(t));
      }
      mat4 playerBone(int x,float t){return mat4(playerJoint(x,t),playerJoint(x+1,t),playerJoint(x+2,t),playerJoint(x+3,t));}
      // Two rows of poses at one moment of the cycle, the second fading out.
      mat4 getBoneMatrix(float index){
        int x=int(index)*4;
        float c=playerPose.y*${poseFrames}.;
        mat4 a=playerBone(x,playerPose.x+c);
        if(playerPose.w<.001)return a;
        mat4 b=playerBone(x,playerPose.z+c);
        return a*(1.-playerPose.w)+b*playerPose.w;
      }
    `+s.vertexShader
      .replace('#include <skinning_pars_vertex>','')
      .replace('#include <begin_vertex>',`
        vec3 transformed=position*${unit};
        vBody=transformed;
        vKit=playerKit;
        vLeg=playerLeg;
      `)
    s.fragmentShader=`
      uniform sampler2D playerNumbers;
      uniform vec4 playerKits[${kits.length*5}];
      uniform float shirtMean,hairMean;
      flat varying vec4 vKit;
      varying vec3 vBody;
      varying float vLeg;
    `+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      {
        float marked=smoothstep(.85,.4,diffuseColor.a),value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        int k=int(vKit.x+.5)*5;
        vec4 shirt=playerKits[k];
        vec3 trim=playerKits[k+1].rgb,shorts=playerKits[k+2].rgb,socks=playerKits[k+3].rgb,ink=playerKits[k+4].rgb,b=vBody;
        // Hair and complexion differ from man to man; 0 is the scan as it is.
        bool skin=diffuseColor.r>diffuseColor.b*1.25&&marked<.5;
        if(skin)diffuseColor.rgb*=mix(vec3(1.),vec3(.8,.74,.7),vKit.w);
        if(vLeg<-.4){
          vec3 hair=vKit.z<.5?vec3(.035,.025,.02):vKit.z<1.5?vec3(.1,.055,.03):vKit.z<2.5?vec3(.33,.2,.09):vec3(.16,.14,.13);
          diffuseColor.rgb=mix(diffuseColor.rgb,hair*min(value/hairMean,2.6),marked);
        }else if(vLeg>.5){
          // Boots, socks with a band at the top, shorts with a hem.
          vec3 c=b.y<.1?vec3(.025):b.y<.5?mix(socks,trim,step(.45,b.y)):mix(shorts,trim,step(b.y,.56));
          diffuseColor.rgb=c*(.82+.36*clamp(value*2.2,0.,1.));
        }else if(marked>.01){
          float p=shirt.w;
          float t=p>2.5?step(1.45,b.y):p>1.5?step(1.29,b.y)*step(b.y,1.42):p>.5?step(.5,fract(b.x*5.5+.25)):0.;
          vec3 cloth=mix(shirt.rgb,trim,t);
          // The number on the back, from the sheet of all numbers tonight.
          if(vKit.y>-.5&&b.z< -.02){
            vec2 q=vec2((.15-b.x)/.3,(b.y-1.03)/.32);
            if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
              float col=mod(vKit.y,8.),row=floor(vKit.y/8.+.01);
              cloth=mix(cloth,ink,texture2D(playerNumbers,vec2((col+q.x)/8.,1.-(row+1.-q.y)/4.)).r);
            }
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,cloth*min(.74*value/shirtMean,1.2),marked);
        }
        diffuseColor.a=1.;
      }
    `)
  }
  return m
}

type Batch={mesh:T.InstancedMesh;pose:T.InstancedBufferAttribute;kit:T.InstancedBufferAttribute}
function batch(g:T.BufferGeometry,m:T.Material,size:number,centre:T.Vector3):Batch{
  const geometry=new T.BufferGeometry()
  for(const [key,a] of Object.entries(g.attributes))geometry.setAttribute(key,a)
  geometry.setIndex(g.index)
  const pose=new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage)
  const kit=new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('playerPose',pose);geometry.setAttribute('playerKit',kit)
  const mesh=new T.InstancedMesh(geometry,m,size)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.castShadow=false
  mesh.receiveShadow=true
  // The whole pitch and its surrounds; figures never leave it.
  mesh.boundingSphere=new T.Sphere(centre,82)
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  return {mesh,pose,kit}
}

/** Cycle lengths in metres: two steps of the walk and of the run. */
const walkLength=1.53,runLength=3.06
type Motion={u:number;v:number;speed:number;yaw:number;cycle:number;row:number;was:number;fade:number}

export function players(scans:Scan[],baked:Baked){
  // A man whose shirt the street crowd already dyes: his scan marks the shirt.
  const scan=scans.find(s=>s.dyed&&!s.female&&!s.grey)??scans.find(s=>s.dyed)??scans[0]
  const group=new T.Group()
  group.name='Matchday match'
  const numbers=numberMap(shirtNumbers),m=kitMaterial(scan,baked,numbers)
  const [cx,cz]=arenaCentre,centre=new T.Vector3(cx,arenaLevel,cz),size=23
  const far=batch(withLegs(scan.far,baked),m,size,centre)
  // Phones keep to the lighter level for everyone.
  const near=device.mobile?undefined:batch(withLegs(scan.near,baked),m,size,centre)
  const ball=new T.Mesh(new T.SphereGeometry(ballRadius,24,16),new T.MeshStandardMaterial({map:ballMap(),roughness:.5}))
  ball.name='Matchday ball'
  ball.castShadow=false
  const blobs=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:blobMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),size+1)
  blobs.name='Matchday contact shadows'
  blobs.instanceMatrix.setUsage(T.DynamicDrawUsage)
  blobs.boundingSphere=new T.Sphere(centre,82)
  blobs.matrixAutoUpdate=blobs.matrixWorldAutoUpdate=false
  blobs.renderOrder=1
  group.add(far.mesh,blobs,ball,...near?[near.mesh]:[])
  const motion:Motion[]=Array.from({length:size},()=>({u:0,v:0,speed:0,yaw:0,cycle:0,row:poseRow('idle'),was:poseRow('idle'),fade:0}))
  const matrix=new T.Matrix4(),q=new T.Quaternion(),roll=new T.Quaternion(),up=new T.Vector3(0,1,0),ahead=new T.Vector3(0,0,1),across=new T.Vector3(1,0,0)
  const at=new T.Vector3(),scale=new T.Vector3(),flat=new T.Matrix4()
  const cos=Math.cos(arenaTilt),sin=Math.sin(arenaTilt)
  // Arena directions to the world: u and v turn by the arena's tilt.
  const world=(du:number,dv:number)=>[du*cos+dv*sin,-du*sin+dv*cos] as const
  let fresh=true,triangles=0
  const lastBall=new T.Vector3(),spin=new T.Vector3()
  const pick=(name:PoseName)=>poseRow(name)

  function frame(s:MatchState,dt:number,eye:T.Vector3){
    const step=Math.max(dt,1e-4)
    far.mesh.count=0;if(near)near.mesh.count=0
    triangles=0
    let shadows=0
    const [bx,bz]=arenaPoint(s.ball[0],s.ball[2])
    s.figures.forEach((f,i)=>{
      const o=motion[i]
      const du=f.u-o.u,dv=f.v-o.v
      const speed=fresh?0:Math.min(9,Math.hypot(du,dv)/step)
      o.speed+=(speed-o.speed)*Math.min(1,step*8)
      o.u=f.u;o.v=f.v
      if(!f.visible)return
      // Face the way he runs, or where he was told to, or the ball.
      const [x,z]=arenaPoint(f.u,f.v)
      let wx:number,wz:number
      if(f.face)[wx,wz]=world(f.face[0],f.face[1])
      else if(o.speed>1.1&&!fresh)[wx,wz]=world(du,dv)
      else{wx=bx-x;wz=bz-z}
      const want=Math.atan2(wx,wz)
      let turn=want-o.yaw
      turn=Math.atan2(Math.sin(turn),Math.cos(turn))
      o.yaw=fresh?want:o.yaw+turn*Math.min(1,step*(f.face?12:7))
      // The pose: told, or from the pace.
      let row:number,cycle=o.cycle
      if(f.pose==='kick'){row=pick('kick');cycle=Math.min(.999,f.poseAt)}
      else if(f.pose==='dive'){row=pick('dive');cycle=.5}
      else if(f.pose==='clap'){row=pick('clap');o.cycle=(o.cycle+step*1.8)%1;cycle=o.cycle}
      else{
        const pace=f.pose==='celebrate'?Math.max(1.3,o.speed/runLength):o.speed<.3?.12:o.speed<2.7?o.speed/walkLength:o.speed/runLength
        o.cycle=(o.cycle+step*pace)%1;cycle=o.cycle
        row=f.pose==='celebrate'?pick('celebrate'):o.speed<.3?pick('idle'):o.speed<2.7?pick('jog'):pick('run')
      }
      if(row!==o.row){o.was=o.row;o.row=row;o.fade=fresh?0:1}
      o.fade=Math.max(0,o.fade-step*5)
      const b=near&&eye.distanceTo(at.set(x,arenaGrass+1,z))<12?near:far,k=b.mesh.count++
      q.setFromAxisAngle(up,o.yaw)
      let lift=0
      if(f.lean){
        // Back on his heels for a slide, forward when he stumbles.
        q.multiply(roll.setFromAxisAngle(across,-f.lean))
        lift=.1*Math.abs(f.lean)
      }
      if(f.roll){
        // A dive: the body turned about its facing so the hands reach the ball.
        const [lx,lz]=world(Math.sign(f.roll),0),side=Math.cos(o.yaw)*lx-Math.sin(o.yaw)*lz
        roll.setFromAxisAngle(ahead,-Math.sign(side)*Math.abs(f.roll)*1.3)
        q.multiply(roll)
        lift=.32*Math.abs(f.roll)
      }
      matrix.compose(at.set(x,arenaGrass+lift,z),q,scale.setScalar(i===22?.97:.99+(i*7%5)*.012))
      b.mesh.setMatrixAt(k,matrix)
      b.pose.setXYZW(k,row,cycle,o.was,o.fade)
      b.kit.setXYZW(k,f.kit,f.number,i*7%4,i*5%7/7)
      triangles+=b.mesh.geometry.index!.count/3
      flat.compose(at.set(x,arenaGrass+.02,z),q.identity(),scale.set(1.15,1,1.15))
      blobs.setMatrixAt(shadows++,flat)
    })
    // The ball: rolling spin on the ground, the last spin kept in the air.
    const [u,h,v]=s.ball,[x,z]=arenaPoint(u,v)
    at.set(x,arenaGrass+h,z)
    if(!fresh){
      const move=at.clone().sub(lastBall)
      if(move.length()<6){
        if(h<ballRadius+.05)spin.set(move.z,0,-move.x).divideScalar(ballRadius*step)
        const w=spin.length()
        if(w>1e-3)ball.quaternion.premultiply(roll.setFromAxisAngle(spin.clone().divideScalar(w),w*step))
      }else spin.set(0,0,0)
    }
    lastBall.copy(at)
    ball.position.copy(at)
    ball.scale.setScalar(s.ballSize??1)
    ball.updateMatrix();ball.updateMatrixWorld()
    const shade=.42*(1-Math.min(1,(h-ballRadius)/8)*.55)
    flat.compose(at.set(x,arenaGrass+.02,z),q.identity(),scale.set(shade,1,shade))
    blobs.setMatrixAt(shadows++,flat)
    blobs.count=shadows
    for(const b of near?[far,near]:[far]){
      b.mesh.visible=b.mesh.count>0
      for(const a of [b.mesh.instanceMatrix,b.pose,b.kit]){a.clearUpdateRanges();a.addUpdateRange(0,b.mesh.count*a.itemSize);a.needsUpdate=true}
    }
    blobs.instanceMatrix.clearUpdateRanges();blobs.instanceMatrix.addUpdateRange(0,shadows*16);blobs.instanceMatrix.needsUpdate=true
    fresh=false
  }
  return {
    group,frame,
    get triangles(){return triangles},
    /** After a jump of the clock: no speed or spin from the old place. */
    reset(){fresh=true},
  }
}
