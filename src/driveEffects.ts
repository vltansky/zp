import * as T from 'three'
import {impacts} from './impact.ts'
import type {Player} from './motion.ts'
import {playerFleet,tracks} from './vehiclePose.ts'

// A single bounded pool. Smoke expands behind the rear contact patches,
// sparks leave the struck side and fall under gravity.
export function driveEffects(){
  const capacity=48
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  const velocity=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('velocity',velocity)
  const style=new T.BufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('style',style)
  const mesh=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 velocity;
      attribute vec2 style;
      varying vec2 streak;
      varying vec2 particle;
      void main(){
        particle=style;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float depth=max(1.,gl_Position.w);
        vec2 travel=(modelViewMatrix*vec4(velocity,0.)).xy;
        streak=travel/max(.001,length(travel));
        float size=style.y<0.?42.+12.*length(travel):120.+410.*(1.-style.x);
        if(style.y< -1.5)size=style.y< -2.5?34.:54.;
        gl_PointSize=clamp(size/depth,2.,90.);
      }`,
    fragmentShader:`
      varying vec2 streak;
      varying vec2 particle;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float across=dot(uv,streak.yx);
        float r=particle.y<0.?sqrt(dot(uv,uv)+12.*across*across):length(uv);
        float alpha=particle.x*(1.-smoothstep(.05,.5,r));
        gl_FragColor=particle.y<0.?vec4(1.,.24+.64*particle.x,.04+.52*particle.x*particle.x,min(1.,alpha*1.8)):vec4(.65,.68,.7,alpha*particle.y);
        if(particle.y< -1.5){
          // Rain droplets and tumbling fragments share the spark pool.
          float chip=max(abs(dot(uv,vec2(streak.x,-streak.y))),abs(across)*1.6);
          vec3 tint=particle.y< -2.5?vec3(.56,.78,.95):particle.y< -2.1?vec3(.035,.04,.05):vec3(.68,.86,.9);
          gl_FragColor=vec4(tint,particle.x*(1.-smoothstep(.27,.46,chip)));
        }
        #include <colorspace_fragment>
      }`
  }))
  mesh.visible=false
  const pool=Array.from({length:capacity},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0,tint:0}))
  const read=impacts()
  let cursor=0,credit=0,scrapeCredit=0,version=-1
  function emit(x:number,y:number,z:number,vx:number,vy:number,vz:number,tint:number){
    const a=pool[cursor]
    mesh.visible=true
    cursor=(cursor+1)%capacity
    a.x=x;a.y=y;a.z=z;a.vx=vx;a.vy=vy;a.vz=vz;a.life=1;a.tint=tint
  }
  let sprayCredit=0,allowSpray=false,sprays=0
  function spray(x:number,y:number,z:number,u:number,v:number,slip:number,dist:number,wet:boolean){
    if(!allowSpray||sprays>=6)return
    sprayCredit+=Math.min(1,dist*Math.min(1,slip*.08)*(wet?1.5:.8))
    if(sprayCredit<1)return
    sprayCredit--;sprays++
    const speed=wet?2+Math.random()*3:.65,fan=(Math.random()-.5)*speed
    emit(x,y+.08,z,-u*speed-v*fan,wet?1.4+Math.random()*1.8:.55+Math.random()*.6,
      -v*speed+u*fan,wet?-3:Math.min(.46,.06*slip))
  }
  function update(p:Player,dt:number,enabled:boolean,wet:boolean){
    allowSpray=enabled&&p.drive&&dt>0
    sprays=0
    const hit=read(p.impact)
    if(!enabled||!p.drive||version!==p.poseVersion){
      if(mesh.visible)for(const a of pool)a.life=0
      mesh.visible=false;version=p.poseVersion;credit=scrapeCredit=sprayCredit=0
      if(!enabled||!p.drive)return
    }
    if(dt<=0)return
    if(!mesh.visible&&!hit&&!p.scrape&&!(p.skid>.32)){
      credit=scrapeCredit=0
      return
    }
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    const slip=Math.min(1,Math.abs(p.side)/Math.max(2,Math.abs(p.speed)*.23))
    if(!wet&&!p.rollHit&&!p.collisionSpin&&!p.impactDelay&&p.skid>.32&&slip>.3&&p.speed>6){
      const [,rear,width]=tracks[playerFleet[p.model]]
      credit+=dt*22*slip
      while(credit>=1){
        credit--
        for(const side of [-width,width]){
          emit(p.x-rear*sin+side*cos,p.y+.14,p.z+rear*cos+side*sin,
            sin*1.7+side,.6+Math.random()*.5,-cos*1.7,.24*slip)
        }
      }
    }else credit=0
    if(hit&&hit.strength>3&&(hit.kind==='car'||hit.kind==='bus'||hit.kind==='tram')){
      const x=hit.contact?.x??p.x+hit.x*.93,z=hit.contact?.z??p.z+hit.z*.93
      const energy=Math.min(1,(hit.strength-3)/15)
      // Fan out along both panels, even when the car has come to a stop.
      const count=5+Math.round(20*energy)
      for(let i=0;i<count;i++){
        const along=(i%2?1:-1)*(.8+Math.random()*(3+6*energy))
        const normal=(Math.random()-.5)*2
        emit(x,p.y+.44,z,hit.z*along+hit.x*normal,.3+Math.random()*(2+4*energy),
          -hit.x*along+hit.z*normal,-1)
      }
      if(energy>.38){
        for(let i=0;i<Math.ceil(energy*7);i++){
          const along=(Math.random()-.5)*9
          emit(x,p.y+.46,z,hit.z*along-hit.x,.6+Math.random()*2.5,-hit.x*along-hit.z,i%2?-2:-2.25)
        }
      }
      if(!wet&&energy>.4){
        for(const side of [-1,1]){
          emit(x,p.y+.5,z,side*hit.z*2,1,-side*hit.x*2,.26*energy)
        }
      }
    }else if(hit&&p.speed>7&&hit.strength>3&&(hit.kind!=='prop'||hit.metal)){
      for(let i=0;i<9;i++){
        const pace=Math.random()*6
        emit(p.x+hit.x*.93,p.y+.25,p.z+hit.z*.93,sin*pace-hit.x,Math.random()*2,-cos*pace-hit.z,-1)
      }
    }
    // Slide down the touching panel using the same point pool as the burst.
    // Distance-based emission keeps long scrapes independent of refresh rate.
    const scrape=p.scrape
    if(scrape){
      scrapeCredit+=Math.min(32,scrape.speed*1.8)*Math.min(dt,.1)
      while(scrapeCredit>=1){
        scrapeCredit--
        const carry=.15+.32*Math.random()
        emit(scrape.x,p.y+.39,scrape.z,scrape.vx*carry,.45+Math.random()*1.6,scrape.vz*carry,-1)
      }
    }else scrapeCredit=0
    if(!mesh.visible)return
    let count=0
    for(const a of pool){
      if(a.life<=0)continue
      if(a.tint<0)a.vy-=9.81*dt
      a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt
      a.life=Math.max(0,a.life-dt*(a.tint< -1.5?2.65:a.tint<0?3.6:1.35))
      position.setXYZ(count,a.x,a.y,a.z)
      velocity.setXYZ(count,a.vx,a.vy,a.vz)
      style.setXY(count++,a.life,a.tint)
    }
    mesh.visible=count>0
    if(!count){cursor=0;return}
    geometry.setDrawRange(0,count)
    position.needsUpdate=velocity.needsUpdate=style.needsUpdate=true
    geometry.boundingSphere??=new T.Sphere()
    geometry.boundingSphere.center.set(p.x,p.y,p.z)
    geometry.boundingSphere.radius=55
  }
  return {mesh,update,spray}
}
