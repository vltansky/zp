import * as T from 'three'
import source from '../../assets/footballer.glb'
import {arenaCentre,arenaGrass,arenaLevel,arenaPoint,arenaTilt} from '../arenaPlan.ts'
import {device} from '../deviceProfile.ts'
import {loadModel} from '../models.ts'
import {crouchCycle,heldRows,holdPivot} from './hold.ts'
import {shirtNumbers,type MatchState} from './match.ts'
import {ballMap,blobMap,numberMap} from './paint.ts'

// The players and the referee on the pitch of the arena: one footballer
// (data/footballer.mjs) in every kit, skinned on the GPU from the clips of his
// file. Haircut, hair, complexion, build and face differ from man to man. All
// figures are instances of one of three levels of detail, so with the ball and
// the contact shadows that is three to five draw calls for the whole match.

const unit=1/8000,ballRadius=.11
// Kits of 4 July 2010: pattern (1 stripes, 2 chest band, 3 collar, plus 10 for
// the long sleeves and the gloves of a keeper, plus 20 for long trousers too), shirt, trim, shorts, socks and
// the ink of the number.
const kits:[number,number,number,number,number,number][]=[
  [1,0xf26522,0x15120f,0x15120f,0xf26522,0xffffff],
  [10,0x52b848,0x2d6a2a,0x1d2124,0x52b848,0x15120f],
  [2,0xf3f5f8,0x1b57b5,0xf3f5f8,0xf3f5f8,0x1b57b5],
  [10,0xe8c22a,0x8c6c12,0x1d2124,0xe8c22a,0x15120f],
  [3,0x181a1d,0xd9dcdf,0x181a1d,0x181a1d,0xffffff],
  // Not football: the two sides of src/paintball.
  [22,0xc8174f,0xf6e9e2,0x2b2f38,0x2b2f38,0xffffff],
  [22,0x0aa3ad,0xf6e9e2,0x2b2f38,0x2b2f38,0xffffff],
]
const clipNames=['idle','walk','jog','run','kick','pass','slide','diveRight','diveLeft','trip','celebrate','clap'] as const
type Clip=typeof clipNames[number]|'crouch'|'hold'
type Poses={texture:T.DataTexture;data:Float32Array;bones:number;frames:number;cycles:number[];contact:{kick:number;pass:number};row(clip:Clip):number}
type Footballer={levels:T.BufferGeometry[];map:T.Texture;poses:Poses}

export async function footballer():Promise<Footballer>{
  const {scene}=await loadModel(source),levels:T.BufferGeometry[]=[]
  let map:T.Texture|undefined,extras:{clips:string[];frames:number;bones:number;poses:string;cycles:number[];contact:{kick:number;pass:number}}|undefined
  scene.traverse(o=>{
    if(o.userData.clips)extras=o.userData as typeof extras
    if(!(o instanceof T.Mesh))return
    levels.push(o.geometry)
    map??=(o.material as T.MeshStandardMaterial).map!
  })
  if(!extras||!map||levels.length!==3)throw Error('Matchday: unexpected footballer')
  const {clips,frames,bones,cycles,contact}=extras,raw=new Int16Array(Uint8Array.from(atob(extras.poses),c=>c.charCodeAt(0)).buffer)
  // Three texels a bone, one row a frame.
  const data=new Float32Array(raw.length+(frames+2)*bones*12),all=[...clips,'crouch','hold']
  for(let i=0;i<raw.length;i++)data[i]=raw[i]/8192
  data.set(heldRows(bones,frames),raw.length)
  const texture=new T.DataTexture(data,bones*3,data.length/bones/12,T.RGBAFormat,T.FloatType)
  texture.needsUpdate=true
  map.anisotropy=Math.min(4,device.anisotropy)
  return {levels,map,poses:{texture,data,bones,frames,cycles,contact,row:clip=>all.indexOf(clip)*frames}}
}

function kitMaterial({map,poses}:Footballer,numbers:T.Texture){
  const m=new T.MeshStandardMaterial({map,roughness:.8,side:T.DoubleSide})
  m.name='Matchday players'
  const colour=new T.Color(),table=kits.flatMap(([pattern,...inks])=>inks.map((c,i)=>{
    colour.set(c)
    return new T.Vector4(colour.r,colour.g,colour.b,i?0:pattern)
  }))
  m.customProgramCacheKey=()=>'matchday-footballer'
  m.onBeforeCompile=s=>{
    s.uniforms.playerPoses={value:poses.texture}
    s.uniforms.playerNumbers={value:numbers}
    s.uniforms.playerKits={value:table}
    s.vertexShader=`
      #define USE_SKINNING
      attribute vec4 skinIndex;
      attribute vec4 skinWeight;
      attribute vec4 playerPose,playerOld,playerKit;
      attribute float _part;
      const mat4 bindMatrix=mat4(1.);
      const mat4 bindMatrixInverse=mat4(1.);
      uniform highp sampler2D playerPoses;
      flat varying vec4 vKit;
      varying vec3 vBody;
      flat varying float vPart;
      vec4 playerRow(int x,float t){
        int y=int(t);
        return mix(texelFetch(playerPoses,ivec2(x,y),0),texelFetch(playerPoses,ivec2(x,y+1),0),fract(t));
      }
      mat3x4 playerBone(int x,float t){return mat3x4(playerRow(x,t),playerRow(x+1,t),playerRow(x+2,t));}
      // Two gaits at one moment of the stride, over the fading end of the last move.
      mat4 getBoneMatrix(float index){
        int i=int(index);
        // Arms that hold something keep it steady: they follow the chest, not the stride.
        bool holds=playerPose.w>.5&&(i>5&&i<9||i>12&&i<16);
        int x=(holds?2:i)*3;
        mat3x4 a=playerBone(x,playerPose.x);
        if(playerPose.z>.001)a=a*(1.-playerPose.z)+playerBone(x,playerPose.y)*playerPose.z;
        if(playerOld.y>.001)a=a*(1.-playerOld.y)+playerBone(x,playerOld.x)*playerOld.y;
        if(holds){
          vec4 s=vec4(${holdPivot.map(n=>n.toFixed(3)).join()},1.);
          vec3 to=s*a;
          float up=playerPose.w-2.,c=cos(up),n=sin(up);
          a=playerBone(i*3,${poses.row('hold').toFixed(1)});
          a[0].w+=to.x-s.x;a[1].w-=s.y;a[2].w-=s.z;
          vec4 y=a[1]*c+a[2]*n,z=a[2]*c-a[1]*n;
          y.w+=to.y;z.w+=to.z;
          a[1]=y;a[2]=z;
        }
        return transpose(mat4(a[0],a[1],a[2],vec4(0.,0.,0.,1.)));
      }
    `+s.vertexShader
      .replace('#include <skinning_pars_vertex>','')
      .replace('#include <begin_vertex>',`
        vec3 transformed=position*${unit};
        vBody=transformed;
        vKit=playerKit;
        vPart=_part;
        // Another haircut than his own shrinks to nothing.
        if(_part>6.5&&abs(_part-7.-playerOld.z)>.5)transformed=vec3(0.,1.6,0.);
        // Faces: wider or longer, a stronger or a weaker jaw.
        else if(transformed.y>1.53&&abs(transformed.x)<.13){
          float up=smoothstep(1.53,1.6,transformed.y);
          transformed.x*=1.+up*playerOld.w*(.05+.5*max(0.,1.68-transformed.y));
          transformed.y+=up*playerOld.w*-.07*(transformed.y-1.6);
        }
      `)
    s.fragmentShader=`
      uniform sampler2D playerNumbers;
      uniform vec4 playerKits[${kits.length*5}];
      flat varying vec4 vKit;
      varying vec3 vBody;
      flat varying float vPart;
    `+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      {
        int part=int(vPart+.5),k=int(vKit.x+.5)*5,tone=int(vKit.w+.5);
        if(part>5&&diffuseColor.a<.42)discard;
        float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        vec4 shirt=playerKits[k];
        vec3 trim=playerKits[k+1].rgb,shorts=playerKits[k+2].rgb,socks=playerKits[k+3].rgb,ink=playerKits[k+4].rgb,b=vBody;
        bool keeper=shirt.w>9.;
        bool trousers=shirt.w>19.;
        float style=trousers?shirt.w-20.:keeper?shirt.w-10.:shirt.w,side=abs(b.x);
        vec3 hair=vKit.z<.5?vec3(.018,.013,.011):vKit.z<1.5?vec3(.06,.034,.02):vKit.z<2.5?vec3(.3,.18,.08):vec3(.12,.06,.03);
        if(part==0){
          // Down the arm from the shoulder; the wrist is at .43.
          float arm=dot(vec3(side-.207,b.y-1.417,b.z-.022),vec3(.58,-.67,.47))*step(.19,side)*step(.7,b.y);
          if(trousers&&b.y<.96&&side<.36)diffuseColor.rgb=shorts*(.7+value*.9);
          else if(keeper&&arm>.05)diffuseColor.rgb=arm>.42?vec3(.72)*(.6+value):arm>.39?trim:shirt.rgb*(.7+value*.9);
          else diffuseColor.rgb*=tone==0?vec3(1.):tone==1?vec3(.93,.85,.79):tone==2?vec3(.62,.48,.38):vec3(.27,.18,.13);
        }else if(part==1){
          float t=style>2.5?0.:style>1.5?step(1.2,b.y)*step(b.y,1.34)*step(side,.235)*step(.02,b.z):style>.5?step(.5,fract(b.x*5.5+.25)):0.;
          // The collar and the cuffs.
          if(length(b.xz-vec2(0.,.02))<.088&&b.y>1.4||dot(vec2(side-.207,b.y-1.417),vec2(.66,-.75))>.148&&side>.2&&b.y>1.15)t=style>.5&&style<1.5?1.:style>2.5||keeper||style>1.5?1.:t;
          vec3 cloth=mix(shirt.rgb,trim,t);
          // The number on the back, from the sheet of all numbers tonight.
          if(vKit.y>-.5&&b.z<.0){
            vec2 q=vec2((.13-b.x)/.26,(b.y-1.07)/.28);
            if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
              float col=mod(vKit.y,8.),row=floor(vKit.y/8.+.01);
              cloth=mix(cloth,ink,texture2D(playerNumbers,vec2((col+q.x)/8.,1.-(row+1.-q.y)/4.)).r);
            }
          }
          diffuseColor.rgb=cloth*clamp(value/.36,.3,1.25);
        }else if(part==2)diffuseColor.rgb=mix(shorts,trim,trousers?0.:step(b.y,.628))*clamp(value/.25,.3,1.3);
        else if(part==3)diffuseColor.rgb=mix(socks,trim,trousers?0.:step(.435,b.y))*(.85+.25*value);
        else if(part==4)diffuseColor.rgb=mix(vec3(.016),vec3(.06),value)*1.6;
        else if(part==6)diffuseColor.rgb=hair*.8;
        else if(part>6)diffuseColor.rgb=hair*clamp(value/(part==7?.055:.018),.35,2.4);
        diffuseColor.a=1.;
      }
    `)
  }
  return m
}

type Batch={mesh:T.InstancedMesh;pose:T.InstancedBufferAttribute;old:T.InstancedBufferAttribute;kit:T.InstancedBufferAttribute}
function batch(g:T.BufferGeometry,m:T.Material,size:number,centre:T.Vector3):Batch{
  const geometry=new T.BufferGeometry()
  for(const [key,a] of Object.entries(g.attributes))geometry.setAttribute(key,a)
  geometry.setIndex(g.index)
  const four=()=>new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage)
  const pose=four(),old=four(),kit=four()
  geometry.setAttribute('playerPose',pose);geometry.setAttribute('playerOld',old);geometry.setAttribute('playerKit',kit)
  const mesh=new T.InstancedMesh(geometry,m,size)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.castShadow=false
  mesh.receiveShadow=true
  // The whole pitch and its surrounds; figures never leave it.
  mesh.boundingSphere=new T.Sphere(centre,82)
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  return {mesh,pose,old,kit}
}

/** What a man is doing: `move` is undefined while he stands, walks or runs. */
type Motion={u:number;v:number;speed:number;yaw:number;cycle:number;move?:Clip;since:number;pose:number;old:number;fade:number;rate:number}
// How long the single moves last, in seconds, as they were recorded.
const lasts:Partial<Record<Clip,number>>={slide:.56,diveRight:.72,diveLeft:.72,trip:.6}
/** Paces in m/s at which the walk, the jog and the run are right as they are. */
const paces=[1.5,3.7,6.6]

export function players(man:Footballer){
  const {poses}=man,last=poses.frames-1
  const group=new T.Group()
  group.name='Matchday match'
  const numbers=numberMap(shirtNumbers),m=kitMaterial(man,numbers)
  const [cx,cz]=arenaCentre,centre=new T.Vector3(cx,arenaLevel,cz),size=23
  // Every level with the distance it is used to; phones keep to the lighter two.
  const levels=(device.mobile?[[1,22],[2,1e9]]:[[0,7],[1,34],[2,1e9]]).map(([level,reach])=>({...batch(man.levels[level],m,size,centre),reach}))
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
  group.add(...levels.map(l=>l.mesh),blobs,ball)
  const motion:Motion[]=Array.from({length:size},(_,i)=>({u:0,v:0,speed:0,yaw:0,cycle:i*.37%1,since:0,pose:0,old:0,fade:0,rate:6}))
  const matrix=new T.Matrix4(),q=new T.Quaternion(),roll=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const at=new T.Vector3(),scale=new T.Vector3(),flat=new T.Matrix4()
  const cos=Math.cos(arenaTilt),sin=Math.sin(arenaTilt)
  // Arena directions to the world: u and v turn by the arena's tilt.
  const bone=(i:number,t:number,w:number,out:Float32Array)=>{
    const y=Math.floor(t),f=t-y
    for(let k=0;k<12;k++){const at=(y*poses.bones+i)*12+k;out[k]+=(poses.data[at]*(1-f)+(f?poses.data[at+poses.bones*12]*f:0))*w}
  }
  const rows=new Float32Array(12),hands=new T.Matrix4(),head=new T.Matrix4(),local=new T.Matrix4(),pivot=new T.Vector3(...holdPivot),tilt=new T.Matrix4()
  /** The bone of a figure as the shader has it, on the figure at `base`. */
  function body(i:number,o:Motion,second:number,gait:number){
    rows.fill(0)
    const old=o.fade*o.fade*(3-2*o.fade)
    bone(i,o.pose,(1-gait)*(1-old),rows)
    if(gait)bone(i,second,gait*(1-old),rows)
    if(old)bone(i,o.old,old,rows)
    return local.set(...rows as unknown as [number,number,number,number,number,number,number,number,number,number,number,number],0,0,0,1)
  }
  const world=(du:number,dv:number)=>[du*cos+dv*sin,-du*sin+dv*cos] as const
  let fresh=true,triangles=0
  const lastBall=new T.Vector3(),spin=new T.Vector3()

  function frame(s:MatchState,dt:number,eye:T.Vector3){
    const step=Math.max(dt,1e-4)
    for(const l of levels)l.mesh.count=0
    triangles=0
    let shadows=0
    const [bx,bz]=arenaPoint(s.ball[0],s.ball[2])
    s.figures.forEach((f,i)=>{
      const o=motion[i]
      const du=f.u-o.u,dv=f.v-o.v
      // A paused match stands still without anyone slowing down.
      if(dt>0){
        const speed=fresh?0:Math.min(9,Math.hypot(du,dv)/step)
        o.speed+=(speed-o.speed)*Math.min(1,step*8)
      }
      o.u=f.u;o.v=f.v
      if(!f.visible)return
      // Face the way he runs, or where he was told to, or the ball.
      const [x,z]=arenaPoint(f.u,f.v),[gx,gz]=world(du,dv)
      let wx:number,wz:number
      if(f.face)[wx,wz]=world(f.face[0],f.face[1])
      else if(o.speed>1.1&&!fresh){wx=gx;wz=gz}
      else{wx=bx-x;wz=bz-z}
      const want=Math.atan2(wx,wz)
      let turn=want-o.yaw
      turn=Math.atan2(Math.sin(turn),Math.cos(turn))
      o.yaw=fresh?want:o.yaw+turn*Math.min(1,step*(f.face?12:7))
      // A keeper throws himself to one of his own sides.
      const [lx,lz]=world(Math.sign(f.roll),0),left=Math.cos(o.yaw)*lx-Math.sin(o.yaw)*lz>0
      const move:Clip|undefined=f.crouch?'crouch':f.pose==='dive'?o.move==='diveLeft'||o.move==='diveRight'?o.move:f.roll?left?'diveLeft':'diveRight':undefined:f.pose
      if(move!==o.move){
        o.old=o.pose;o.fade=fresh?0:1
        // Into a kick at once; up from the grass slowly.
        o.rate=move==='kick'||move==='pass'?16:move?9:o.move&&lasts[o.move]?2.6:6
        o.move=move;o.since=0
      }else o.since+=dt
      o.fade=Math.max(0,o.fade-step*o.rate)
      let gait=0,second=0
      if(move==='crouch'){
        const back=f.face&&gx*Math.sin(o.yaw)+gz*Math.cos(o.yaw)<0?-1:1
        if(dt>0)o.cycle=(o.cycle+step*o.speed/crouchCycle*back+1)%1
        o.pose=poses.row(move)+o.cycle*last
      }else if(!move||move==='celebrate'||move==='clap'){
        // The stride follows the ground covered, backwards too, and the gait the pace.
        const g=o.speed<paces[1]?Math.max(0,(o.speed-paces[0])/(paces[1]-paces[0])):1+Math.min(1,(o.speed-paces[1])/(paces[2]-paces[1]))
        const from=Math.min(1,Math.floor(g)),part=g-from,length=poses.cycles[from]*(1-part)+poses.cycles[from+1]*part
        const back=f.face&&gx*Math.sin(o.yaw)+gz*Math.cos(o.yaw)<-.2*Math.hypot(gx,gz)?-1:1
        const pace=move==='clap'?.9:move==='celebrate'?Math.max(1.1,o.speed/length):o.speed<.25?.45:Math.max(.5,o.speed/length)*back
        if(dt>0)o.cycle=(o.cycle+step*pace+1)%1
        const c=o.cycle*last
        o.pose=poses.row(move??(from?'jog':'walk'))+c
        if(!move){
          second=poses.row(from?'run':'jog')+c;gait=part
          // Below a walk he comes to a stand.
          if(o.speed<1){second=poses.row('idle')+c;gait=1-Math.max(0,(o.speed-.25)/.75)}
        }
      }else{
        let t=o.since/(lasts[move]??1)
        // The foot meets the ball a little after the middle of a kick.
        if(move==='kick'||move==='pass'){
          const hit=poses.contact[move]
          t=f.poseAt<.52?f.poseAt/.52*hit:hit+(f.poseAt-.52)/.48*(.9-hit)
        }
        o.pose=poses.row(move)+Math.min(.999,t)*last
      }
      const away=eye.distanceTo(at.set(x,arenaGrass+1,z)),b=levels.find(l=>away<l.reach)!,k=b.mesh.count++
      q.setFromAxisAngle(up,o.yaw)
      const tall=i===22?.98:.97+(i*7%5)*.014,wide=tall*(.97+(i*3%4)*.022)
      matrix.compose(at.set(x,arenaGrass,z),q,scale.set(wide,tall,wide))
      b.mesh.setMatrixAt(k,matrix)
      b.pose.setXYZW(k,o.pose,second,gait,f.hold===undefined?0:f.hold+2)
      if(s.gear){
        const to=pivot.clone().applyMatrix4(body(2,o,second,gait))
        hands.copy(matrix).multiply(tilt.makeRotationX(-(f.hold??0)).setPosition(to)).multiply(tilt.makeTranslation(-pivot.x,-pivot.y,-pivot.z))
        s.gear(i,hands,head.copy(matrix).multiply(body(4,o,second,gait)))
      }
      b.old.setXYZW(k,o.old,o.fade*o.fade*(3-2*o.fade),[0,1,2,1,0,3,1,0,2][i%9],(i*5%7)/3-1)
      // Shakhtar had its Brazilians; fair hair goes with fair skin.
      const tone=(f.kit<2?[0,1,0,2,0,3,1]:[0,1,0,0,1,0,2])[i%7]
      b.kit.setXYZW(k,f.kit,f.number,tone>1?0:[1,0,2,1,0,0,3,1][i*3%8],tone)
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
    // Size 0: a game of its own kind, without a football.
    ball.visible=s.ballSize!==0
    const shade=ball.visible?.42*(1-Math.min(1,(h-ballRadius)/8)*.55):0
    flat.compose(at.set(x,arenaGrass+.02,z),q.identity(),scale.set(shade,1,shade))
    blobs.setMatrixAt(shadows++,flat)
    blobs.count=shadows
    for(const b of levels){
      b.mesh.visible=b.mesh.count>0
      for(const a of [b.mesh.instanceMatrix,b.pose,b.old,b.kit]){a.clearUpdateRanges();a.addUpdateRange(0,b.mesh.count*a.itemSize);a.needsUpdate=true}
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
