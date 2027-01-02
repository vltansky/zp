import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {footEdge,hasPoliakSpan,pierSites,railEdge,spanEast,spanPoint,spanRise,spanWest,spanYaw} from './poliakSpan.ts'
import {texture} from './surface.ts'
import {glow,nightPower} from './lampGlow.ts'
import asphalt from '../assets/asphalt_diffuse.png'
import paving from '../assets/pavement_diffuse.png'

const box=new T.BoxGeometry(),round=new T.SphereGeometry(.5,device.mobile?7:10,device.mobile?5:7)
const cylinder=new T.CylinderGeometry(.5,.5,1,device.mobile?8:12),rod=new T.CylinderGeometry(.5,.5,1,6)
const lathe=(p:number[][],sides=12)=>new T.LatheGeometry(p.map(([r,h])=>new T.Vector2(r,h)),sides)
const white=0xe9e6db,shadow=0xb1a997,steel=0x2a292c
const cap=lathe([[.399,0],[.415,.038],[.426,.139],[.445,.166],[.445,.2],[.493,.241],
  [.493,.274],[.534,.331],[.568,.512],[.594,.549],[.59,.596],[.513,.607]])
const column=new T.CylinderGeometry(.404,.489,5.48,16)
const urn=lathe([[.38,0],[.36,.165],[.399,.289],[.424,.8],[.48,1.08],[.56,1.241],
  [.663,1.309],[.62,1.37],[.379,1.432],[.191,1.68],[.128,1.854],[.147,1.924],
  [.193,1.961],[.193,2.029],[.154,2.062],[.094,2.077]],16)
const foot=lathe([[.352,0],[.38,.06],[.498,.13],[.51,.193],[.494,.231],[.25,.245]])
const sconce=lathe([[.047,0],[.121,.051],[.149,.143],[.194,.151],[.244,.194],[.239,.213],[.037,.229]],8)
const globe=new T.MeshStandardMaterial({roughness:.49,emissive:0xffcc86})
globe.customProgramCacheKey=()=>'poliak-globe'
globe.onBeforeCompile=shader=>{
  shader.uniforms.poliakLamps=nightPower
  shader.fragmentShader='uniform float poliakLamps;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>','totalEmissiveRadiance *= poliakLamps * 2.8;')
}
const halo=new T.PlaneGeometry()
const disk=new T.TorusGeometry(.055,.012,3,device.mobile?5:8)
const scroll=new T.TorusGeometry(.12,.032,4,8)

// The photographs from 2014 and 2017 show the same taper, square abacus,
// suspended scrolls and pink blockwork. The hidden rear courses are inferred.
function pylon(p:Site,sign:number){
  for(let j=0;j<4;j++)for(let k=0;k<3;k++){
    p.put(0,.086+j*.297,(k-1)*.907,2.34-j*.026,.291,.899,
      [0xc79380,0xc59785,0xcda28c,0xcb9f89,0xbf917e][(j*3+k)%5])
  }
  for(const [y,d,w,c] of [[.004,.15,2.891,0xa47a68],[1.123,.129,2.763,0xdbaf98],[1.206,.071,2.658,0xd8b29b]]){
    p.put(0,y,0,2.399,d,w,c)
  }
  for(let j=0;j<3;j++)p.put(sign*(1.883-j*.155),j*.28+.107,0,1.716-j*.276,.298,1.51-j*.035,0xc49a87)
  p.put(1.873*sign,.839,0,1.127,.104,1.183,0xcca48f)
  p.put(1.873*sign,.929,0,.728,.107,.728,shadow,cylinder)
  p.put(1.873*sign,1.414,0,1.03,1.03,1.03,white,round)
  for(const side of [-1,1]){
    const t=side*.656
    p.put(0,4.216,t,1,1,1,0xf3efe4,column)
    for(const [y,d,h,tint] of [[1.297,1.119,.123,white],[1.389,1.05,.068,shadow],
      [1.445,1.072,.071,white],[1.518,1.02,.076,white],[6.682,.847,.059,white],
      [6.832,.866,.058,shadow],[6.891,.876,.073,white]]){
      p.put(0,y,t,d,h,d,tint,cylinder)
    }
    p.put(0,6.927,t,1,1,1,white,cap)
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9
      p.put(.519*Math.cos(a),7.319,t+.519*Math.sin(a),.078,.163,.078,white,round)
    }
    p.put(0,7.572,t,1.266,.136,1.24,white)
  }
  for(const [y,w,h,c] of [[7.989,2.175,.754,0xe4ded2],[8.355,2.324,.132,shadow],
    [8.452,2.389,.14,white],[8.713,2.579,.145,white],[8.826,2.706,.101,shadow],
    [8.916,2.81,.107,white],[9.076,2.002,.221,0xd4cfc3],[9.236,2.227,.119,white],
    [9.339,1.814,.095,shadow],[9.425,1.664,.084,0x776f64]])p.put(0,y,0,w,h,w,c)
  for(let j=-2;j<=2;j++)for(const side of [-1,1]){
    p.put(.472*j,8.561,1.19*side,.192,.253,.243,white)
    p.put(1.19*side,8.561,.472*j,.243,.253,.192,white)
  }
  p.put(0,9.62,0,1.081,.354,1.081,steel,cylinder)
  p.put(0,9.981,0,1,1,1,steel,foot)
  p.put(0,10.19,0,1,1,1,white,urn)
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12,u=Math.cos(a),v=Math.sin(a)
    p.bar(.381*u,10.356,.381*v,.46*u,11.146,.46*v,.041,white,rod)
    p.bar(.46*u,11.146,.46*v,.609*u,11.479,.609*v,.065,white,rod)
    p.put(.602*u,11.487,.602*v,.163,.112,.157,white,round)
  }
  p.put(0,12.387,0,.361,.361,.361,white,round)
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,u=Math.cos(a),v=Math.sin(a)
    p.bar(.23*u,9.603,.23*v,1.26*u,9.926,1.26*v,.146,steel)
    p.bar(.88*u,9.802,.88*v,1.326*u,9.815,1.326*v,.132,steel)
    p.put(1.217*u,9.662,1.217*v,1,1,1,steel,scroll,undefined,-a)
    p.put(1.217*u,9.662,1.217*v,.074,.074,.074,0x413b36,round)
    p.put(1.363*u,9.835,1.363*v,1,1,1,steel,sconce)
    p.put(1.363*u,10.205,1.363*v,.416,.416,.416,0xf3f0e6,round,globe)
    p.put(1.363*u,10.205,1.363*v,1.57,1.57,1.57,0xffffff,halo,glow)
  }
}

// One repeated iron casting per bay. Cast the thinner pickets together in
// the site batch, so distant posts never depend on a street page loading.
function fence(p:Site,w:World,t:number){
  const n=29,step=(spanEast-spanWest-2.34)/n
  const at=(s:number)=>w.height(...spanPoint(s,t))+spanRise(s,t)
  for(let i=0;i<=n;i++){
    const s=spanWest+1.17+i*step,y=at(s)
    const [x,z]=spanPoint(s,t)
    p.at(x,y,z,spanYaw)
    for(const side of [-1,1]){
      p.put(.089*side,.68,0,.103,1.314,.141,0x384556)
      p.put(.089*side,1.375,0,.126,.107,.161,steel)
      p.put(.089*side,1.489,0,.157,.236,.154,side<0?0xb19557:0x40648c,round)
    }
    p.put(0,.071,0,.31,.147,.273,0x41413f)
    p.put(0,.68,0,.216,.232,.143,0x87734d,round)
    if(i===n)break
    const rise=at(s+step)-y
    for(const h of [.133,.965,1.174]){
      const size=h>1?.067:.036
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.atan2(rise,step))
      p.put(step/2,h+rise/2,0,step+.011,size,size*1.47,h>1?0x416384:0x40444a,box,undefined,0,q)
    }
    for(let j=1;j<15;j++){
      const f=j/15
      p.put(step*f,.556+rise*f,0,.027,.87,.038,0x303337)
      p.put(step*f,1.071+rise*f,0,1,1,1,0x4e6879,disk)
    }
  }
}

const asphaltMap=texture(asphalt),walkMap=texture(paving)
const pavement=new T.MeshStandardMaterial({map:walkMap,roughness:.93,side:T.DoubleSide,color:0xaea599})
const bitumen=new T.MeshStandardMaterial({map:asphaltMap,roughness:.9,color:new T.Color(2.41,2.38,2.43)})
const roadPaint=new T.MeshStandardMaterial({roughness:.87,color:0xc8c2af})

// Sample the same rise as collision. The roadways have different lengths
// in OSM, so basing either edge on a single way would create a centre seam.
function decks(w:World,p:Site,group:T.Group){
  const y=(s:number,t:number)=>w.height(...spanPoint(s,t))+spanRise(s,t)
  const start=spanWest-2.8,end=spanEast+2.8
  const buckets=new Map<T.Material,{xyz:number[];uv:number[];index:number[]}>()
  function strip(a:number,b:number,cuts:number[],material:T.Material,repeat:number,h=.008){
    let bucket=buckets.get(material)
    if(!bucket){bucket={xyz:[],uv:[],index:[]};buckets.set(material,bucket)}
    const base=bucket.xyz.length/3
    const n=Math.ceil((b-a)/1.81),m=cuts.length
    for(let j=0;j<=n;j++)for(const [k,t] of cuts.entries()){
      const s=a+(b-a)*j/n,[x,z]=spanPoint(s,t)
      bucket.xyz.push(x,y(s,t)+h,z)
      bucket.uv.push(s/repeat,t/repeat)
      if(k&&j){
        const q=base+j*m+k
        bucket.index.push(q-m-1,q-m,q,q-m-1,q,q-1)
      }
    }
  }
  strip(start,end,[-footEdge,-6,-3,0,3,6,footEdge],bitumen,6)
  for(const side of [-1,1]){
    strip(start,end,[footEdge,footEdge+.066,12.7,railEdge+.18].map(t=>t*side),pavement,3.5)
    const marker=(s:number,u:number,t:number,wide:number)=>strip(s,u,[t-wide/2,t+wide/2],roadPaint,1,.031)
    marker(start+1,end-1,.103*side,.094)
    for(let s=start+3;s<end-2.8;s+=7.65)for(const d of [3.768,7.162])marker(s,s+2.57,d*side,.127)
    const n=Math.ceil((end-start)/1.98),ds=(end-start)/n
    for(let j=0;j<n;j++){
      const s=start+(j+.5)*ds,t=side*(footEdge+.072),[x,z]=spanPoint(s,t)
      const a=y(s-ds/2,t),b=y(s+ds/2,t)
      p.at(x,(a+b)/2,z,spanYaw)
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.atan2(b-a,ds))
      p.put(0,-.072,0,ds-.013,.19,.209,j%2?0xb8af9e:0xa39879,box,undefined,0,q)
    }
  }
  for(const [material,{xyz,uv,index}] of buckets){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(index)
    geo.computeVertexNormals()
    const plane=new T.Mesh(geo,material)
    plane.receiveShadow=true
    group.add(plane)
  }
}

export function poliakBridge(w:World,p:Site,group:T.Group){
  if(!hasPoliakSpan(w.city))return
  decks(w,p,group)
  for(const t of [-railEdge,railEdge])fence(p,w,t)
  for(const {s,t,sign} of pierSites){
    const [x,z]=spanPoint(s,t)
    p.at(x,w.height(x,z)+spanRise(s,t),z,spanYaw)
    pylon(p,sign)
  }
  p.finish(group)
}
