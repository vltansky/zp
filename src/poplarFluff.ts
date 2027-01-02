import * as T from 'three'
import {aim,burnTrail,returnTime,speed} from './poplarBurn.ts'
import {poplarFlame} from './poplarFlame.ts'
import {wind,windTime,windGust} from './breeze.ts'
import {vehicleShell} from './cabinMode.ts'
import {fluffSupply} from './streetSpecies.ts'
import {fluffCapacity,fluffRooms,fluffRule,lift,shelterFluff} from './fluffShelter.ts'
import {rainBlend} from './rain.ts'
import {roofShader} from './snowShelter.ts'
import {device} from './deviceProfile.ts'
import {distance,key,nearest,random,size,type Edge,type World} from './geography.ts'
import type {Player} from './motion.ts'
import {banksOf,calm,wake,type Bank} from './poplarPlan.ts'
import {poplarTexture} from './poplarTexture.ts'
import {groundFluff,ashWindow,yardPile} from './yardFluff.ts'
import type {Motorist} from './traffic.ts'
import {damp,rainfall} from './wetness.ts'

// Piles fade in this far ahead, where they are a few pixels tall.
const reach=device.mobile?30:48,capacity=device.mobile?160:320
// A few seeds at a time: a denser cloud reads as snow and hides the street.
const foreground=device.mobile?200:480,floating=device.mobile?820:2000,bursts=device.mobile?48:120

// Busy streets near the eye, enough for a wide junction in the centre.
const busyRoads=24

function deposits(map:T.Texture){
  // The gutter follows the terrain in both axes. Shadows come from the same
  // sun and trees as the road, so the piles stay shaded under the canopy.
  const shape=new T.PlaneGeometry().rotateX(-Math.PI/2)
  const seedPile=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  shape.setAttribute('seedPile',seedPile)
  const material=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  material.customProgramCacheKey=()=>'poplar-banks'
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 seedPile; varying float cover; varying vec2 fire;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv=vec2(.5*mod(seedPile.x,2.),.4375-.25*floor(seedPile.x*.5))+uv*vec2(.5,.25);
      fire=vec2(seedPile.z,(uv.x-.5)*length(instanceMatrix[0].xyz)-seedPile.w);
      cover=seedPile.y*(1.-smoothstep(${(reach*.3).toFixed(1)},${reach}.,distance(cameraPosition.xz,instanceMatrix[3].xz)));
    `)
    s.fragmentShader='varying float cover; varying vec2 fire;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float age=fire.x-abs(fire.y)/${speed}-.1*(1.-diffuseColor.a);
      float ash=smoothstep(.0,.14,age)*(1.-smoothstep(${returnTime-45}.,${returnTime}.,age));
      diffuseColor.a*=cover*(1.-.66*ash);
      diffuseColor.rgb*=1.-.96*ash;
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(4.1,.54,.013)*smoothstep(-.035,.025,age)*(1.-smoothstep(.03,.21,age));
    `)
  }
  const mesh=new T.InstancedMesh(shape,material,capacity)
  mesh.name='Poplar banks'
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  return {mesh,seedPile}
}

function airborne(map:T.Texture){
  const shape=new T.BufferGeometry(),roll=random(19453)
  // Pack the ambient box at submillimetre resolution. Wakes use camera-relative
  // coordinates so even a distant district fits in the same 16-bit attribute.
  // The unused fourth value keeps each seed on a 4-byte step. Macs convert any
  // other step while drawing, again after every change: 1.2 ms a frame here.
  const position=new T.BufferAttribute(new Uint16Array((floating+bursts)*4),4,true).setUsage(T.DynamicDrawUsage)
  const style=new T.BufferAttribute(new Uint16Array((floating+bursts)*2),2,true).setUsage(T.DynamicDrawUsage)
  for(let i=0;i<floating;i++){
    position.setXYZ(i,roll(),roll()*20/72,roll())
    style.setXY(i,roll(),0)
  }
  shape.setAttribute('position',position);shape.setAttribute('style',style)
  const uniforms={snowRule:fluffRule,snowRooms:fluffRooms,shell:{value:new T.Vector4()},shellAt:{value:new T.Vector3()},
    atlas:{value:map},clock:windTime,wind:{value:new T.Vector2(...wind)},light:{value:1},sun:{value:new T.Vector3()},pixels:{value:1},density:{value:1},
    roads:{value:Array.from({length:busyRoads},()=>new T.Vector4())},verge:{value:Array.from({length:busyRoads},()=>new T.Vector2())},roadCount:{value:0}}
  const mesh=new T.Points(shape,new T.ShaderMaterial({
    uniforms,...rainBlend,
    vertexShader:`
      uniform float clock,pixels,light,density;
      uniform vec2 wind;
      uniform vec3 sun,shellAt;
      uniform vec4 shell;
      uniform vec4 roads[${busyRoads}];
      uniform vec2 verge[${busyRoads}];
      uniform int roadCount;
      attribute vec2 style;
      varying vec4 tint;
      varying vec3 spin;
      ${roofShader(fluffCapacity)}
      void main(){
        float seed=style.x,phase=seed*121.,t=clock;
        bool ambient=gl_VertexID<${floating};
        bool fine=ambient&&gl_VertexID>=${foreground};
        vec3 p=ambient?position*72.:cameraPosition+(position-.5)*80.;
        float alpha=style.y;
        if(ambient){
          // Wrap in world space so walking past a seed never drags it along.
          vec3 box=vec3(72.,20.,72.);
          p.xz+=wind*t*(.63+.17*seed);
          p.y-=t*(.09+.08*seed);
          // A travelling roll in the vertical plane of the wind. Evaluate
          // before wrapping so crossing a cell boundary cannot reset the gust.
          vec2 across=vec2(-wind.y,wind.x);
          float along=dot(p.xz,wind),crosswind=dot(p.xz,across);
          float wave=.78*along-1.34*t+.45*sin(crosswind*.61);
          float level=.78*p.y+.35*sin(.49*t);
          float surge=.72+.3*sin(crosswind*.53+t*.63);
          p.xz+=wind*surge*sin(wave)*cos(level)+across*.32*sin(.91*along-.31*t);
          p.y-=surge*cos(wave)*sin(level);
          // A loose tuft tumbles independently inside that shared eddy.
          p+=.105*vec3(sin(phase+t*1.8),sin(phase+t*2.4),cos(phase+t*1.35));
          // The window sits above the eye, since the ground hides the rest.
          vec3 lift=vec3(0.,4.,0.);
          vec3 delta=mod(p-cameraPosition-lift+box*.5,box)-box*.5+lift;
          p=cameraPosition+delta;
          // A seed gains its light evenly over the whole way here. Any short
          // fade reads as fluff appearing in mid-air once the player drives.
          alpha=clamp((35.-length(delta.xz))/29.,0.,1.)
            *(1.-smoothstep(8.5,13.4,delta.y))*(1.-smoothstep(3.6,5.8,-delta.y));
          // Traffic sweeps the air over main streets. The change is spread
          // over the verge, so a drifting seed dissolves over several metres.
          float keep=1.;
          for(int i=0;i<roadCount;i++){
            vec2 along=roads[i].zw,from=p.xz-roads[i].xy;
            float gap=length(from-along*clamp(dot(from,along)/max(dot(along,along),.01),0.,1.));
            keep=min(keep,mix(verge[i].y,1.,smoothstep(verge[i].x,verge[i].x+18.,gap)));
          }
          alpha*=1.-smoothstep(keep*1.5-.5,keep*1.5,fract(seed*97.3));
          if(fine)alpha*=.75+.25*sin(dot(p.xz,vec2(.53,.31))+t*.38);
        }
        if(shell.z>0.){
          vec3 rel=p-shellAt;
          vec2 local=abs(vec2(dot(rel.xz,shell.xy),dot(rel.xz,vec2(-shell.y,shell.x))));
          float edge=max(max(local.x-shell.z,local.y-shell.w),abs(rel.y)-3.6);
          alpha*=smoothstep(0.,.18,edge);
        }
        // Per seed, so a window or a doorway still shows the street beyond it.
        if(alpha>0.&&underRoof(p-vec3(0.,${lift},0.))){
          tint=vec4(0.);spin=vec3(0.);gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec3 ray=p-cameraPosition;
        float d=max(.001,length(ray)),rim=pow(max(0.,dot(ray/d,sun)),6.);
        float a=phase+sin(t*1.41+phase)+t*(seed-.5);
        spin=vec3(cos(a),sin(a),floor(seed*4.));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        float diameter=pixels*abs(projectionMatrix[1][1])*(.015+.022*seed)/max(.3,gl_Position.w);
        if(fine)diameter*=.48;
        gl_PointSize=clamp(diameter,fine?2.15:2.2,64.);
        tint=vec4(mix(vec3(.73,.79,.88),vec3(1.,.97,.86),light)*(.075+light*(.85+rim*1.35)),
          density*alpha*smoothstep(.28,.9,d)*min(1.,diameter*(fine?1.25:.45))*(.78+.21*sin(phase+t)));
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      varying vec4 tint;
      varying vec3 spin;
      void main(){
        vec2 p=mat2(spin.x,spin.y,-spin.y,spin.x)*(gl_PointCoord-.5)+.5;
        if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))discard;
        vec4 fibre=texture2D(atlas,(vec2(spin.z,3.)+p)*.25);
        gl_FragColor=vec4(fibre.rgb*tint.rgb,min(1.,fibre.a*1.65)*tint.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  mesh.name='Poplar seeds'
  shape.boundingSphere=new T.Sphere(new T.Vector3(),reach+8)
  return {mesh,position,style,uniforms}
}

export function poplarFluff(world:World){
  const group=new T.Group(),map=poplarTexture(),ground=deposits(map),air=airborne(map)
  const trail=burnTrail(),flame=poplarFlame()
  group.add(ground.mesh,air.mesh,flame.mesh)
  // Group and children stay at world origin with identity transforms.
  group.matrixAutoUpdate=group.matrixWorldAutoUpdate=false
  ground.mesh.matrixAutoUpdate=ground.mesh.matrixWorldAutoUpdate=false
  air.mesh.matrixAutoUpdate=air.mesh.matrixWorldAutoUpdate=false
  flame.mesh.matrixAutoUpdate=flame.mesh.matrixWorldAutoUpdate=false
  const nearby:Bank[]=[],roadBanks:Bank[]=[],roadIndices:number[]=[],heights:number[]=[],matrix=new T.Matrix4(),roll=random(91237)
  const pool=Array.from({length:bursts},()=>({x:0,y:0,z:0,u:0,v:0,side:0,power:0,seed:0,age:5}))
  const lifted=new WeakMap<Bank,number>()
  const cabin={x:0,y:0,z:0,yaw:0,half:0,length:0}
  const own={x:0,z:0,u:0,v:0,speed:0}
  let cx=Infinity,cz=Infinity,clock=0,cursor=0,seedDirty=true,settlingPiles=false,hasWakes=false,lastDrawCount=-1
  const pages: (Bank[]|undefined)[]=[]
  function gather(eye:T.Vector3){
    const x=Math.round(eye.x/3)*3,z=Math.round(eye.z/3)*3,far=reach+3
    let changed=x!==cx||z!==cz,n=0
    for(let i=Math.floor((x-far)/size);i<=Math.floor((x+far)/size);i++)
      for(let j=Math.floor((z-far)/size);j<=Math.floor((z+far)/size);j++){
        const cell=world.cells.get(key(i,j)),plan=cell&&banksOf(cell)
        if(pages[n]!==plan)changed=true
        pages[n++]=plan
      }
    if(!changed&&pages.length===n)return
    pages.length=n;cx=x;cz=z
    sweep(eye)
    nearby.length=0
    for(const plan of pages)if(plan)for(const b of plan){
      if((b.x-x)**2+(b.z-z)**2>far*far)continue
      nearby.push(b)
    }
    if(nearby.length>capacity){
      const dist=(b:Bank)=>(b.x-x)**2+(b.z-z)**2
      nearby.sort((a,b)=>dist(a)-dist(b));nearby.length=capacity
    }
    roadBanks.length=0;roadIndices.length=0
    for(let i=0;i<nearby.length;i++){
      const b=nearby[i],{x,z,dx,dz,width}=b,k=width/Math.hypot(dx,dz)
      const h=world.height,y=heights[i]=h(x,z)+.017
      const slope=h(x+dx*.5,z+dz*.5)-h(x-dx*.5,z-dz*.5)
      const cross=h(x-dz*k*.5,z+dx*k*.5)-h(x+dz*k*.5,z-dx*k*.5)
      matrix.set(dx,0,-dz*k,x,slope,1,cross,y,dz,0,dx*k,z,0,0,0,1)
      ground.mesh.setMatrixAt(i,matrix)
      if(b.road){roadBanks.push(b);roadIndices.push(i)}
    }
    ground.mesh.count=nearby.length
    ground.mesh.instanceMatrix.needsUpdate=true
    ground.mesh.boundingSphere=null
    seedDirty=true
  }
  function sweep(eye:T.Vector3){
    const found=new Map<Edge,number>(),far=54
    for(let i=Math.floor((eye.x-far)/size);i<=Math.floor((eye.x+far)/size);i++)
      for(let j=Math.floor((eye.z-far)/size);j<=Math.floor((eye.z+far)/size);j++)
        for(const e of world.cells.get(key(i,j))?.edges??[]){
          if(calm(e.r)===1||found.has(e))continue
          const gap=distance([eye.x,eye.z],nearest(eye.x,eye.z,e.a,e.b))-e.r.w/2
          if(gap<far)found.set(e,gap)
        }
    const {roads,verge,roadCount}=air.uniforms
    const close=[...found].sort((a,b)=>a[1]-b[1]).slice(0,busyRoads)
    close.forEach(([{a,b,r}],n)=>{
      roads.value[n].set(a[0],a[1],b[0]-a[0],b[1]-a[1])
      verge.value[n].set(r.w/2,calm(r))
    })
    roadCount.value=close.length
  }
  function disturb(car:typeof own){
    if(!roadBanks.length||Math.abs(car.speed)<2.5||(car.x-cx)**2+(car.z-cz)**2>(reach+5)**2)return
    for(let i=0;i<roadBanks.length;i++){
      const b=roadBanks[i]
      // wake() max Euclidean reach is sqrt(9^2 + 4.6^2) = 10.11 m for buses.
      if(Math.abs(car.x-b.x)>10.2||Math.abs(car.z-b.z)>10.2||trail.spent(b)||clock-(lifted.get(b)??-10)<3)continue
      const side=wake(b,car)
      if(Math.abs(side)<.1)continue
      lifted.set(b,clock);seedDirty=true;hasWakes=true
      const hy=heights[roadIndices[i]]
      for(let j=0;j<1+4*Math.abs(side);j++){
        const s=pool[cursor++%bursts],offset=(roll()-.5)*.65
        s.x=b.x+offset*b.dx;s.z=b.z+offset*b.dz;s.y=hy
        s.u=car.u*Math.sign(car.speed);s.v=car.v*Math.sign(car.speed)
        s.seed=roll();s.power=Math.abs(side)*(.6+roll());s.side=Math.sign(side*car.speed);s.age=0
      }
    }
  }
  const cover=(x:number,z:number)=>Math.abs(x-cx)<reach&&Math.abs(z-cz)<reach&&yardPile(world,x,z)
  const available=(x:number,z:number)=>!trail.cleared(x,z)&&cover(x,z)
  function target(p:Player){
    if(!group.visible||rainfall.value>0||damp.value>.1||trail.active.size)return
    return aim(p,nearby,trail.spent,available)
  }
  function ignite(p:Player){
    const first=target(p)
    if(!first)return false
    const yard=!nearby.includes(first)
    return trail.ignite(first,nearby,yard?first.x:p.x,yard?first.z:p.z,cover)
  }
  // Walking and gusts borrow the car wake pool. A teleport or a jump
  // must not drag a trail across the courtyard.
  let footX=Infinity,footZ=Infinity,lastGust=0
  let ashX=Infinity,ashZ=Infinity,nextAsh=0
  function scatter(x:number,z:number,u:number,v:number,power:number){
    const y=world.height(x,z)+.025
    hasWakes=true
    for(let i=0;i<5;i++){
      const s=pool[cursor++%bursts]
      s.x=x+(roll()-.5)*.36;s.z=z+(roll()-.5)*.36;s.y=y
      s.u=u;s.v=v;s.seed=roll();s.power=power*(.5+roll());s.side=i%2?1:-1;s.age=0
    }
  }
  function footsteps(p:Player){
    const dx=p.x-footX,dz=p.z-footZ,d=Math.hypot(dx,dz)
    if(d<.62)return
    footX=p.x;footZ=p.z
    if(d>1.5||Math.abs(p.y-world.height(p.x,p.z))>.25)return
    let hit=available(p.x,p.z)
    for(const b of nearby){
      if(Math.abs(p.x-b.x)>3||Math.abs(p.z-b.z)>3||trail.spent(b))continue
      const t=Math.min(.4,Math.max(-.4,((p.x-b.x)*b.dx+(p.z-b.z)*b.dz)/(b.dx*b.dx+b.dz*b.dz)))
      if(Math.hypot(p.x-b.x-t*b.dx,p.z-b.z-t*b.dz)<.28+.17*b.width){
        lifted.set(b,clock);seedDirty=true;hit=true
      }
    }
    if(hit)scatter(p.x,p.z,dx/d,dz/d,.24)
  }
  function frame(eye:T.Vector3,p:Player,cars:Motorist[],dt:number,enabled:boolean,light:number,sun:T.Vector3,height:number,burnDt=dt){
    group.visible=enabled&&!p.inClub&&!p.passage&&!p.belowStreet&&!p.swim&&!p.craft?.active&&eye.y-world.height(eye.x,eye.z)<14
    groundFluff.value=enabled?1-.88*damp.value:0
    trail.step(burnDt,!enabled||rainfall.value>0||damp.value>.1)
    // Once the flash is over, the packed fade changes only every few seconds.
    if(trail.active.size||trail.now>=nextAsh||ashX!==Math.round(eye.x)||ashZ!==Math.round(eye.z)){
      ashX=Math.round(eye.x);ashZ=Math.round(eye.z)
      ashWindow(trail,ashX,ashZ)
      nextAsh=trail.now+(trail.active.size?0:.5)
    }
    flame.begin(trail.active.size)
    if(group.visible)for(const b of trail.active){
      if(!trail.isYard(b))continue
      const f=trail.marks.get(b)!,age=trail.now-f.start
      if(age>=0&&age<.8)flame.add(b,f,age,world.height(b.x,b.z)+.017)
    }
    if(!group.visible){
      footX=footZ=Infinity
      flame.mesh.visible=false
      if(air.mesh.visible){if(hasWakes){for(const s of pool)s.age=5;hasWakes=false}air.mesh.visible=false}
      return
    }
    gather(eye)
    shelterFluff(world,eye.x,eye.z,p)
    clock+=dt
    const density=(1-damp.value)*Math.max(0,1-rainfall.value)
    if(dt&&density>.4&&!p.drive&&!p.trip&&!p.ride&&!p.seat&&!p.roof&&Math.abs(p.vertical)<.1)footsteps(p)
    else footX=footZ=Infinity
    if(dt&&density>.4){
      if(p.drive){
        own.x=p.x;own.z=p.z;own.u=Math.sin(p.yaw);own.v=-Math.cos(p.yaw);own.speed=p.speed
        disturb(own)
      }
      // Mirrored traffic has no lane or deck height. Only known street cars
      // can lift deposits without disturbing the road below a bridge.
      for(const car of cars)if(car.lane&&!car.lane.road.bridge)disturb(car)
    }
    const gust=dt>0&&density>.4&&windGust.value>.56&&lastGust<=.56
    lastGust=windGust.value
    if(nearby.length&&(seedDirty||settlingPiles||trail.active.size>0||gust)){
      let activePiles=false
      for(let i=0;i<nearby.length;i++){
        const b=nearby[i],age=clock-(lifted.get(b)??-10)
        if(gust&&age>6&&b.seed>.78&&!trail.spent(b)&&(b.x-eye.x)**2+(b.z-eye.z)**2<100){
          lifted.set(b,clock)
          scatter(b.x,b.z,wind[0],wind[1],.54)
        }
        const curAge=clock-(lifted.get(b)??-10)
        const front=trail.marks.get(b),elapsed=front?trail.now-front.start:-1
        if(curAge<6||front!==undefined&&elapsed<returnTime)activePiles=true
        if(front&&elapsed>=0&&elapsed<2.5&&trail.active.has(b))flame.add(b,front,elapsed,heights[i])
        ground.seedPile.setXYZW(i,Math.floor(b.seed*4),(.76+.24*b.seed)*(1-.57*Math.max(0,1-curAge/6)),elapsed,front?.offset??0)
      }
      ground.seedPile.needsUpdate=true
      seedDirty=false
      settlingPiles=activePiles
    }
    flame.flush(height)
    ground.mesh.material.opacity=groundFluff.value
    air.mesh.visible=density>0
    const {uniforms,mesh,position,style}=air
    const shell=vehicleShell(p,cabin)
    if(shell){
      uniforms.shell.value.set(Math.cos(shell.yaw),Math.sin(shell.yaw),shell.half,shell.length)
      uniforms.shellAt.value.set(shell.x,shell.y,shell.z)
    }else uniforms.shell.value.set(1,0,0,0)
    uniforms.light.value=light;uniforms.sun.value.copy(sun);uniforms.pixels.value=height;uniforms.density.value=density*(.18+.82*fluffSupply(eye.x,eye.z))
    mesh.geometry.boundingSphere!.center.copy(eye)
    let n=floating
    if(hasWakes){
      let alive=false
      for(const s of pool){
        if(s.age>=3)continue
        s.age+=dt
        const t=s.age/(1.65+1.3*s.seed)
        if(t>=1)continue
        alive=true
        const arc=Math.sin(t*Math.PI),turn=t*(6+s.seed*5),lift=s.power*arc
        const along=s.power*(1-Math.exp(-5*t))*3,curl=s.side*lift*(.9-Math.cos(turn))
        const x=s.x+s.u*along-s.v*curl+wind[0]*t-eye.x
        const y=s.y+.04+lift*(1.45+.48*Math.sin(turn))-eye.y
        const z=s.z+s.v*along+s.u*curl+wind[1]*t-eye.z
        // A teleport can put an old wake beyond the packed range.
        if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>=40)continue
        position.setXYZ(n,.5+x/80,.5+y/80,.5+z/80)
        style.setXY(n++,s.seed,Math.min(1,(1-t)*3,t*2.5))
      }
      hasWakes=alive
    }
    if(n!==lastDrawCount){mesh.geometry.setDrawRange(0,n);lastDrawCount=n}
    if(n>floating){
      // The airborne seeds are immutable. Stream only the short wake tail.
      position.addUpdateRange(floating*4,(n-floating)*4)
      style.addUpdateRange(floating*2,(n-floating)*2)
      position.needsUpdate=style.needsUpdate=true
    }
  }
  return {group,frame,canIgnite:(p:Player)=>!!target(p),ignite}
}
