import * as T from 'three'
import type {World} from './geography.ts'
import type {RiverBridge,XYZ} from './bridgePlan.ts'
import {Batch} from './street.ts'
import {lens} from './lampGlow.ts'
import {concreteMaps} from './tramStreet.ts'
import {texture} from './surface.ts'
import asphalt from '../assets/worn_asphalt.webp'
import grain from '../assets/worn_asphalt_n.webp'

const box=new T.BoxGeometry()
const iron=new T.MeshStandardMaterial({roughness:.76,metalness:.22})
const stone=new T.MeshStandardMaterial({...concreteMaps,roughness:.96,normalScale:new T.Vector2(.35,.35)})
const road=new T.MeshStandardMaterial({map:texture(asphalt),normalMap:texture(grain,false),
  normalScale:new T.Vector2(.42,.42),roughness:.93})

// World coordinates keep the weathering continuous through short chords.
// Project upright concrete onto a vertical plane to avoid stretching the scan.
for(const m of [stone,road])m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vec3 pDeck=(instanceMatrix*vec4(position,1.)).xyz;
    vec3 nDeck=abs(normalize(mat3(instanceMatrix)*normal));
    vMapUv=(nDeck.y>.59?pDeck.xz:(nDeck.x>.69?pDeck.zy:pDeck.xy))*.203;
    vNormalMapUv=vMapUv;
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float wearL=dot(sampledDiffuseColor.rgb,vec3(.33,.45,.22));
    diffuseColor.rgb=diffuseColor.rgb*.54+vColor.rgb*(.24+.52*wearL);
  `)
}

type Material=T.MeshStandardMaterial
function beam(batch:Batch,p:XYZ,q:XYZ,h:number,w:number,color:number,m:Material=iron,lap=.018){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],len=Math.hypot(dx,dy,dz)
  if(len<.001)return
  const rot=new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(dz,dx),Math.asin(dy/len),'YXZ'))
  batch.stamp(box,m,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,len+lap,h,w,rot,color)
}

const sides=[-1,1]
function build(c:RiverBridge,w:World){
  const {span,count,first,half,curb}=c.profile
  const {steel,length}=c
  const pos=c.pos.bind(c)
  const main=new Batch()
  // Cull fine bars by strip. A walker at one end cannot resolve the
  // individual pickets at the opposite end of a 680 m bridge.
  const strips=Array.from({length:Math.ceil(length/88)},()=>new Batch())
  const edge=half-.09,web=steel?5.36:3.98
  const grey=0xaca391,dark=0x494342,rust=0x6d4d3f
  const ribs=steel?0x915943:0xd5c6ac
  // The steel approach and arch use the same ~12.8 m post rhythm.
  // Concrete portals retain the collision stations from RiverBridge.
  const bay=span/(steel?16:span===140?12:20)
  const post=(b:Batch,s:number,t:number,base:number,cap:number,a:number,d:number,color:number,m:Material=iron)=>{
    if(cap<=base)return
    const [x,y,z]=pos(s,t,(base+cap)*.5)
    const e=c.segments.find(e=>s<=e.end)??c.segments.at(-1)!
    const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-Math.atan2(e.v,e.u))
    b.stamp(box,m,x,y,z,a,cap-base,d,rotation,color)
  }
  const cross=(b:Batch,s:number,t:number,h:number,d:number,width:number,color:number,m=iron)=>
    beam(b,pos(s,-t,h),pos(s,t,h),d,width,color,m)
  const line=(b:Batch,s:number,end:number,t:number,h:number,d:number,width:number,color:number,m=iron)=>
    beam(b,pos(s,t,h),pos(end,t,h),d,width,color,m,
      width>1.4&&c.segments.some(e=>s===e.start||end===e.end)?.11*width:.018)
  const fromLand=(s:number,t:number)=>{
    const [x,y,z]=pos(s,t)
    return Math.min(-2,w.height(x,z)-y-1.3)
  }

  // Each arch has one global rhythm independent of the road vertices and
  // streaming cells. Keep the complete silhouette visible from either shore.
  const ribHeight=steel?1.55:span>200?3.25:2.74
  const end=first+count*span
  for(let k=0;k<count;k++){
    const a=first+k*span
    const at=(u:number)=>a+span*u
    const rise=(u:number)=>{
      const foot=c.top(at(u))-(steel?19.6:19.1)
      const depth=steel?3.04:3.32
      // Scale the circular steel profile to the retained terrain anchors.
      // A literal 190 m radius with our chord would bury the shoes.
      const d=2*u-1
      const sag=steel?(190-Math.sqrt(190**2-(d*span/2)**2))/(190-Math.sqrt(190**2-(span/2)**2)):d*d
      return -depth-(foot-depth)*sag
    }
    const n=steel?48:span>150?44:32
    for(let j=0;j<n;j++){
      const l=j/n,r=(j+1)/n
      for(const sign of sides){
        const t=web*sign
        const low=pos(at(l),t,rise(l)),high=pos(at(r),t,rise(r))
        beam(main,low,high,ribHeight,steel?.48:1.75,ribs,steel?iron:stone,.16)
        for(const f of sides){
          const lip=(.47*ribHeight)*f
          beam(main,pos(at(l),t,rise(l)+lip),pos(at(r),t,rise(r)+lip),steel?.12:.17,
            steel?1.16:1.92,steel?dark:0x93836f,iron,.14)
        }
        if(steel||j%2===0)beam(main,low,pos(at(Math.min(1,l+(steel?1:2)/n)),-t,
          rise(Math.min(1,l+(steel?1:2)/n))),steel?.24:.47,steel?.21:.41,steel?dark:0x8c806f)
      }
      if(steel){
        for(const sign of sides){
          const offset=sign*(web-.47)
          beam(main,pos(at(l),offset,rise(l)-.69),pos(at(r),offset,rise(r)+.69),.14,.13,dark)
          post(main,at(l),offset,rise(l)-.67,rise(l)+.71,.11,.12,0x473c36)
        }
      }
      if(j%2===0)cross(main,at(l),web,rise(l),steel?.46:1.05,.62,steel?dark:grey)
    }
    for(let i=1;i<span/bay-.01;i++){
      const u=i*bay/span,s=at(u),h=rise(u)
      for(const sign of sides){
        const t=sign*web
        post(main,s,t,h,-1.12,steel?.51:.97,steel?.58:1.04,steel?rust:grey,steel?iron:stone)
        post(main,s,t,-2.06,-1.21,steel?.75:1.42,steel?.83:1.35,steel?dark:0x887a6b)
        if(steel&&h< -5)beam(main,pos(s,t,h+.1),pos(s,-t,-1.68),.2,.22,dark)
      }
      cross(main,s,web,-1.41,.65,.82,steel?dark:0x817568)
    }
  }

  for(let k=0;k<=count;k++){
    const s=first+k*span,floor=fromLand(s,0)
    const toe=(steel?19.6:19.1)-c.top(s)
    post(main,s,0,floor,toe+.21,steel?5.2:9.6,web*2+4,0x938677,stone)
    post(main,s,0,toe-.57,toe+.4,steel?5.6:10.3,web*2+4.45,0x756b60,stone)
    // A wider, darker footing meets the bank or river bed. Omit it
    // where the terrain already covers the arch springing.
    if(floor<toe-1.2)post(main,s,0,floor,toe-1.18,steel?6:10.8,web*2+4.8,0x665e53,stone)
    for(const sign of sides){
      const t=sign*web
      post(main,s,t,toe,-.8,steel?.73:4.14,steel?.82:2.54,steel?rust:grey,steel?iron:stone)
      if(steel){
        post(main,s,t,toe+.39,toe+.86,2.84,1.69,dark)
        post(main,s,t,toe+.86,toe+1.18,1.68,1.41,rust)
        continue
      }
      // The tower is cantilevered beyond the railway. Continuing the
      // lower pier straight up would put both tracks through masonry.
      const tower=sign*6.96
      post(main,s,t,-2.68,6.44,4.22,1.09,0xb2a38b,stone)
      post(main,s,t,-.61,-.09,4.9,2.95,0x706355)
      post(main,s,sign*5.73,6.32,7.50,4.65,4.55,0xbbaa92,stone)
      for(const side of sides){
        const at=s+side*1.62
        beam(main,pos(at,t,4.45),pos(at,tower,6.62),.68,.86,grey,stone)
        post(main,at,tower,7.47,11.52,.98,1.79,0xc6b49a,stone)
        post(main,s+side*1.97,t+sign*.53,-2.2,6.35,.37,.49,0x93846f,stone)
      }
      for(const h of [6.32,7.32,11.4]){
        post(main,s,tower,h,h+.29,4.9,2.32,0x706355)
        post(main,s,tower,h+.29,h+.52,4.65,2.16,0xc9b89f,stone)
      }
      post(main,s,tower,11.91,12.27,4.19,2.02,0x574e45)
    }
  }

  for(let i=Math.ceil(-first/bay);first+i*bay<length;i++){
    const s=first+i*bay,outside=s<first-.2||s>end+.2
    const portal=Math.abs((s-first)/span-Math.round((s-first)/span))<.01
    for(const sign of sides){
      const t=sign*web
      if(outside){
        const floor=fromLand(s,t)
        post(main,s,t,floor,-1,steel?.68:1.6,steel?.77:1.36,steel?rust:grey,steel?iron:stone)
        if(steel)post(main,s,t,floor,floor+1.85,2.28,2.16,grey,stone)
      }
      if(steel||portal)continue
      post(main,s,t,-.65,6.56,.78,.68,0xb7ab99,stone)
      post(main,s,t,.12,.6,1.03,.81,0x827c71,stone)
      post(main,s,t,4.54,4.79,1.06,.91,0xa49782,stone)
      post(main,s,t,4.79,4.9,1.18,1.01,0x746b60)
      for(const side of sides)beam(main,pos(s,t,4.82),pos(s+1.37*side,t,6.33),.49,.63,grey,stone)
      beam(main,pos(s,t,4.85),pos(s,t*.6,6.32),.56,.56,grey,stone)
    }
    if(!steel)cross(main,s,web,6.25,.58,.86,0x908777,stone)
  }

  for(const e of c.segments){
    const n=Math.ceil(e.len/4)
    for(let j=0;j<n;j++){
      const s=e.start+j*e.len/n,b=e.start+(j+1)*e.len/n,d=b-s
      const detail=strips[Math.floor(s/88)]
      line(main,s,b,0,-.49,.86,2*half,steel?0x716e65:0x8c8273,stone)
      line(main,s,b,0,-.054,.11,curb*2,steel?0xcac9c4:0xbababa,road)
      if(steel){
        line(main,s,b,.072,.009,.012,.094,0xb0aa98)
        line(main,s,b,-.072,.009,.012,.094,0xb0aa98)
      }else line(main,s,b,0,.009,.012,.12,0xb0aa98)
      if(j===0||j%8===0){
        cross(detail,s,curb,.006,.009,.071,0x514d48)
        for(const sign of sides)line(detail,s,s+d*.57,sign*1.53,.007,.009,.017,0x685f59)
      }
      if(!steel){
        line(main,s,b,0,6.97,1.16,11.92,0xa39a87,stone)
        for(const offset of [-2.2,2.2])line(main,s,b,offset,6.29,.36,.38,0x817863,stone)
      }
      for(const sign of sides){
        const t=edge*sign
        line(main,s,b,sign*(half+curb)/2,.033,.223,half-curb,0xbbb5a8,stone)
        line(main,s,b,sign*web,-1.17,1.14,steel?.66:1.31,steel?dark:0x877c6d)
        line(main,s,b,t,-.38,.16,.31,steel?rust:0x74695d)
        line(main,s,b,t,1.24,.105,.104,0x454c4d)
        line(main,s,b,t,.36,.07,.08,0x656362)
        post(main,s,t,.14,1.24,.088,.088,0x525453)
        post(detail,s,t,.145,.265,.174,.162,0x383c3d)
        for(let k=1;k<15;k++)post(detail,s+k*d/15,t,.36,1.21,.033,.033,0x565a57)
        line(main,s,b,sign*(curb-.21),.011,.012,.106,0xa6a599)
        if(steel){
          for(let k=0;k<4;k++)line(detail,s+d*k/4,s+d*(k+1)/4,sign*(curb+.133),.109,.18,.311,k%2?0xd4d0c0:0x585950)
          line(main,s,s+d*.53,sign*curb*.5,.013,.012,.107,0xaaa896)
          beam(main,pos(s,sign*web,-1.54),pos(s,t,-.6),.23,.18,dark)
        }else{
          line(main,s,b,sign*4.19,6.33,.68,1.14,0x746b60)
          line(main,s,b,sign*5.83,7.55,.31,.27,0x8e826e,stone)
          line(main,s,b,sign*5.81,8.54,.071,.072,0x3e4140)
          post(main,s,sign*5.81,7.36,8.54,.074,.077,0x50514e)
        }
      }
    }
  }
  for(let s=6;s<length;s+=steel?16:46){
    if(steel)for(const sign of sides){
      const t=sign*(curb+.68)
      post(main,s,t,.15,7.13,.132,.132,0xcacbc3)
      post(main,s,t,.12,1.15,.32,.32,0x74736a)
      beam(main,pos(s,t,7.06),pos(s,t-sign*2.68,9.02),.113,.111,0xdadbd6)
      post(main,s,t-sign*2.68,8.86,9.16,.29,.77,0x8a8c88)
      post(main,s,t-sign*2.68,8.79,8.87,.25,.67,0xe8e1cb)
      lens(main,...pos(s,t-sign*2.68,8.76))
    }
    else{
      post(main,s,0,7.45,14.62,.19,.22,0x4d4940)
      for(const sign of sides){
        beam(main,pos(s,0,13.7),pos(s,sign*4.5,13.18),.09,.088,0x444340)
        beam(main,pos(s,0,12.3),pos(s,sign*3.19,13.37),.066,.06,0x515151)
        line(main,s,Math.min(length,s+46),sign*3.16,13.12,.045,.041,0x353634)
        // The girder soffit is at 5.99 m. Keep the lens below both
        // the concrete and its housing so the depth test admits the glow.
        const fixture=Math.abs(s-first-Math.round((s-first)/bay)*bay)<2.75?s+3.6:s
        if(fixture>=length)continue
        post(main,fixture,sign*4.19,5.82,6.01,1.08,.48,dark)
        post(main,fixture,sign*4.19,5.76,5.83,.97,.39,0xeee1bd)
        lens(main,...pos(fixture,sign*4.19,5.73),2.12)
      }
    }
  }
  // Keep the original upper track alignments, including their tails beyond
  // the road endpoints. No independent ground-level railway slab is left.
  for(const track of c.tracks){
    const heights=w.bridges.get(track)!
    for(let i=1;i<track.p.length;i++){
      const [x,z]=track.p[i-1],[x1,z1]=track.p[i],len=Math.hypot(x1-x,z1-z)
      const at=(f:number,d:number,h:number):XYZ=>{
        const a=x+(x1-x)*f,b=z+(z1-z)*f,s=c.locate(a,b).s
        const tip=i===1&&f===0?0:i===track.p.length-1&&f===1?1:-1
        const y=tip===0?heights[0]:tip===1?heights[1]:c.top(s)+7.52
        return [a-d*(z1-z)/len,y+h,b+d*(x1-x)/len]
      }
      // Split long OSM ways at the rail approaches so a low endpoint never
      // pulls a full stretch of ballast through the ceiling below.
      const pieces=Math.ceil(len/8)
      for(let j=0;j<pieces;j++){
        const a=j/pieces,b=(j+1)/pieces
        beam(main,at(a,0,-.176),at(b,0,-.176),.42,4.06,0x5b544a)
        for(const t of [-.762,.762])beam(main,at(a,t,.084),at(b,t,.084),.139,.09,0x454441)
      }
    }
  }
  const outer=main.finish(true),fine=strips.map((batch,i)=>{
    const group=batch.finish(true)
    group.name='parapet-'+c.road.id+'-'+i
    return group
  })
  outer.name='span-'+c.road.id
  return {outer,fine}
}

export function riverSpans(w:World,scene:T.Scene){
  const models=[...new Set(w.riverBridges.values())].map(run=>({run,group:undefined as ReturnType<typeof build>|undefined}))
  // A span can cross six pages. Load it once on approach and share it
  // between all visible pages so the far end never vanishes mid-crossing.
  return (x:number,z:number,quality:number)=>{
    for(const model of models){
      const {run}=model
      const {s,t}=run.locate(x,z),d=Math.hypot(t,Math.max(0,-s,s-run.length))
      if(!model.group&&d<1050){
        model.group=build(run,w);scene.add(model.group.outer,...model.group.fine)
      }
      if(!model.group)continue
      model.group.outer.visible=d<1050
      model.group.fine.forEach((group,i)=>{
        const gap=Math.max(i*88-s,s-(i+1)*88,0)
        group.visible=Math.hypot(t,gap)<[70,118,178][quality]
      })
    }
  }
}
