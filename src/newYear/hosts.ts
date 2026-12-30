import * as T from 'three'
import {Kit} from './kit.ts'
import {hostFaces} from './hostFaces.ts'
import {random} from '../geography.ts'

type Ring=[height:number,width:number,depth:number]
function robe(k:Kit,rings:Ring[],colour:number){
  const n=64,xyz:number[]=[],idx:number[]=[]
  for(const [i,[h,w,d]] of rings.entries())for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n,r=1+(.045*Math.cos(a*13+h)+.022*Math.cos(a*7-h*2))*Math.max(.2,1-h)
    xyz.push(Math.sin(a)*w*r,h,Math.cos(a)*d*r)
    const p=i*n+j,q=i*n+(j+1)%n
    if(i)idx.push(p-n,q-n,p,q-n,q,p)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  k.put(geo,colour,0,0,0)
}
function coat(old:boolean){
  const k=new Kit(),fur=0xf3ebdc,trim=old?0xe8af48:0xd5eaff,velvet=old?0x98112a:0x246693
  const rnd=random(old?93:88),hem=old?.39:.34,waist=old?.21:.153
  const profile:Ring[]=[[.1,hem,.28],[.26,hem-.02,.265],[.64,hem-.088,.225],[.99,waist,.158],
    [1.13,waist+.024,.18],[1.32,.236,.172],[1.41,.215,.14],[1.47,.115,.112]]
  robe(k,profile,velvet)
  robe(k,[[.085,hem+.014,.305],[.112,hem+.029,.319],[.188,hem+.014,.3],[.21,hem-.006,.278]],fur)
  robe(k,[[.235,hem,.287],[.25,hem,.287]],trim)
  robe(k,[[.975,waist+.014,.176],[1.047,waist+.018,.182]],old?0x50271c:trim)
  for(let i=1;i<profile.length;i++){
    const [a,,z]=profile[i-1],[b,,v]=profile[i],l=Math.hypot(b-a,v-z)
    k.box(.06,l+.008,.022,fur,0,(a+b)/2,(z+v)/2+.012,0,Math.atan2(v-z,b-a))
  }
  for(let i=0;i<5;i++)k.ball(.016,trim,0,1.08+i*.065,.21)
  for(let j=0;j<25;j++){
    const a=(j-12)*.126
    k.box(.04,.04,.015,trim,.366*Math.sin(a)*hem/.39,.307,.274*Math.cos(a),a,0,.785)
  }
  for(const s of [-1,1]){
    k.rod(.076,.082,.19,0x311e1b,.135*s,.105,0)
    k.put(new T.SphereGeometry(.09,12,8).scale(1,.62,1.64),0x271d1c,.135*s,.061,.045)
    // Bent elbows, separate mittens and fur cuffs.
    const arm=new T.Vector3(.21*s,1.35,0),elbow=new T.Vector3(.335*s,1.04,.035)
    const hand=old&&s===1?new T.Vector3(.43,1.22,.32):new T.Vector3(s*(old?.22:.086),1.06,.285)
    const segment=(a:T.Vector3,b:T.Vector3,r:number,r2:number,c:number)=>{
      const v=b.clone().sub(a),mid=a.clone().lerp(b,.5)
      k.put(new T.CylinderGeometry(r2,r,v.length(),18).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())),c,...mid.toArray())
    }
    k.ball(.108,velvet,...arm.toArray());segment(arm,elbow,.109,.086,velvet)
    k.ball(.087,velvet,...elbow.toArray());segment(elbow,hand,.087,.077,velvet)
    segment(elbow.clone().lerp(hand,.66),elbow.clone().lerp(hand,.85),.096,.094,fur)
    segment(elbow.clone().lerp(hand,.56),elbow.clone().lerp(hand,.61),.091,.091,trim)
    k.ball(.064,old?0x681729:fur,...hand.toArray(),1.32)
    k.ball(.032,fur,hand.x-s*.047,hand.y+.035,hand.z+.02,1.4)
  }
  // Irregular individual locks around the collar and brim.
  for(let i=0;i<48;i++){
    const a=i*2*Math.PI/48
    k.put(new T.IcosahedronGeometry(.064+rnd()*.019,1),fur,.177*Math.cos(a),1.458-.04*Math.sin(a),.154*Math.sin(a))
  }
  k.rod(.09,.101,.15,0xd19677,0,1.525,.035)
  k.rod(.073,.132,.13,velvet,0,1.807,.032)
  k.ball(.082,velvet,0,1.862,.032,.51)
  k.rod(.136,.139,.058,fur,0,1.753,.032)
  k.rod(.127,.131,.014,trim,0,1.79,.032)
  k.ball(.042,fur,0,1.916,.032)
  if(old){
    k.rod(.016,.019,2.04,trim,.43,1.025,.32)
    k.put(new T.OctahedronGeometry(.086).scale(1,1.55,1),0x9edfff,.43,2.105,.32)
    for(let i=0;i<64;i++){
      const u=rnd()*2-1,a=Math.abs(u),l=.19+.13*(1-a)+rnd()*.05
      const v=1.584+a*.05
      k.put(new T.SphereGeometry(.022,6,6).scale(1,l/.04,1.35),i%3?0xeae4d8:0xbbb8b1,u*.085,v-l*.5,.175-a*.078+l*.14,0,-.32,u*.17)
    }
    for(const s of [-1,1])k.put(new T.SphereGeometry(.021,10,7).scale(2.25,.85,1),fur,s*.037,1.603,.162,0,0,-s*.31)
  }else for(const s of [-1,1])for(let i=0;i<14;i++)
    k.ball(.032-i*.001,0xc69953,s*(.13+.009*Math.cos(i*Math.PI)),1.676-i*.036,.018+Math.min(.19,i*.024),1.42)
  return k.mesh(old?'Father Frost':'Snow Maiden')
}

// The GLB stores bind-space positions in eighths of a millimetre. Use
// only triangles above the scarf and inside the hat, preserving scan UVs.
export function hostsAt(g:T.Group,h:number){
  const group=new T.Group()
  for(const old of [true,false]){
    const scan=hostFaces.get(old)
    if(!scan)return
    const {geometry,map}=scan,index=geometry.index!,pos=geometry.getAttribute('position')
    const face=new T.BufferGeometry(),ids:number[]=[]
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
      const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/24000
      if(y>1.488&&y<1.765)ids.push(a,b,c)
    }
    for(const attr of ['position','normal','uv'])face.setAttribute(attr,geometry.getAttribute(attr))
    face.setIndex(ids)
    const head=new T.Mesh(face,new T.MeshStandardMaterial({map,roughness:.84}))
    head.scale.setScalar(1/8000)
    const dressed=coat(old)
    dressed.add(head)
    dressed.rotation.y=old?.19:-.16
    dressed.position.set(old?-4.26:-2.96,h,.88)
    dressed.scale.setScalar(old?1.045:.946)
    group.add(dressed)
  }
  g.add(group)
  group.updateMatrixWorld(true)
  return group
}
