import * as T from 'three'
import {ownSnow} from '../snowCover.ts'
import {device} from '../deviceProfile.ts'
import {Kit} from './kit.ts'
import {hostFaces} from './hostFaces.ts'
import {random} from '../geography.ts'

type Ring=[height:number,width:number,depth:number]
function robe(k:Kit,rings:Ring[],colour:number,z=0,fold=.04){
  const n=64,xyz:number[]=[],idx:number[]=[]
  for(const [i,[h,w,d]] of rings.entries())for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n,r=1+fold*(Math.cos(a*13+h*3)+.48*Math.cos(a*7-h*2)+.28*Math.sin(a*24+h*7))*Math.max(.28,1-h)
    xyz.push(Math.sin(a)*w*r,h,z+Math.cos(a)*d*r)
    const p=i*n+j,q=i*n+(j+1)%n
    if(i)idx.push(p-n,q-n,p,q-n,q,p)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  k.put(geo,colour,0,0,0)
}
// Taper each lock along the curve, keeping the root inside the hairline.
function lock(k:Kit,points:number[][],radius:number,colour:number){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3().fromArray(p)))
  const n=points.length*(device.mobile?1:2),g=new T.TubeGeometry(curve,n,radius,5),p=g.attributes.position
  const v=new T.Vector3()
  for(let i=0;i<=n;i++){
    const center=curve.getPointAt(i/n)
    for(let j=i*6;j<i*6+6;j++){
      v.fromBufferAttribute(p,j).lerp(center,(i/n)**3)
      p.setXYZ(j,v.x,v.y,v.z)
    }
  }
  g.computeVertexNormals()
  k.put(g,colour,0,0,0)
}
// Object-space grain follows the garments without an extra texture or pass.
const cloth=ownSnow(new T.MeshStandardMaterial({vertexColors:true,roughness:.94}))
cloth.customProgramCacheKey=()=>'holiday-cloth'
cloth.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 seam;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nseam=position;')
  shader.fragmentShader='varying vec3 seam;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 cell=fract(floor(seam*470.)*vec3(.1031,.103,.0973));
    cell+=dot(cell,cell.yzx+33.33);
    float yarn=fract((cell.x+cell.y)*cell.z);
    float wool=smoothstep(.42,.7,diffuseColor.g);
    float detail=1.-smoothstep(.002,.009,length(fwidth(seam)));
    float grain=(yarn-.5)*detail;
    float underCollar=1.-smoothstep(.0,.14,abs(seam.y-1.36));
    float beneath=1.-smoothstep(.12,.23,seam.z);
    diffuseColor.rgb*=(.94+(.12+.19*wool)*grain)*(1.-.38*underCollar*beneath);
    diffuseColor.rgb*=.65+.35*smoothstep(.08,.23,seam.y);
    // Gold and silver thread along the lower velvet border.
    if(seam.y>.285 && seam.y<.371 && abs(seam.x)>.034){
      float x=atan(seam.x,seam.z)*12.7324;
      float d=abs(fract(x)-.5)+abs(seam.y-.328)*10.;
      float embroidery=1.-smoothstep(.035,.095,abs(d-.35));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.r>diffuseColor.b?vec3(.72,.39,.085):vec3(.58,.75,.93),embroidery);
    }`)
}
function coat(old:boolean){
  const k=new Kit(),fur=0xf3ebdc,trim=old?0xe8af48:0xd5eaff,velvet=old?0x74122a:0x235582
  const rnd=random(old?93:88),hem=old?.354:.296,waist=old?.208:.151
  const profile:Ring[]=[[.1,hem,.28],[.26,hem-.02,.265],[.64,hem-.088,.225],[.99,waist,.158],
    [1.07,waist+.015,.166],[1.13,waist+.02,.17],[1.26,old?.238:.196,.178],
    [1.35,old?.236:.195,.146],[1.41,old?.215:.18,.128],[1.47,.115,.102]]
  robe(k,profile,velvet,0,.075)
  robe(k,[[.085,hem+.014,.305],[.112,hem+.029,.319],[.188,hem+.014,.3],[.21,hem-.006,.278]],fur)
  robe(k,[[.235,hem,.287],[.25,hem,.287]],trim)
  robe(k,[[.975,waist+.014,.176],[1.047,waist+.018,.182]],old?0x50271c:trim)
  for(let i=1;i<profile.length;i++){
    const [a,,z]=profile[i-1],[b,,v]=profile[i],l=Math.hypot(b-a,v-z)
    k.box(.06,l+.008,.022,fur,0,(a+b)/2,(z+v)/2+.012,0,Math.atan2(v-z,b-a))
  }
  for(let i=0;i<4;i++)k.ball(.012,trim,0,1.09+i*.059,.198)
  robe(k,[[.275,hem-.006,.277],[.283,hem-.007,.276]],trim,0,.075)
  for(const s of [-1,1]){
    k.rod(.076,.082,.19,0x311e1b,.135*s,.105,0)
    k.put(new T.SphereGeometry(.09,12,8).scale(1,.62,1.64),0x271d1c,.135*s,.061,.045)
    // Bent elbows, separate mittens and fur cuffs.
    const arm=new T.Vector3((old?.204:.166)*s,1.345,0),elbow=new T.Vector3((old?.303:.264)*s,1.045,.034)
    const hand=old&&s===1?new T.Vector3(.43,1.22,.32):new T.Vector3(s*(old?.186:.057),old?1.015:1.105,.277)
    const segment=(a:T.Vector3,b:T.Vector3,r:number,r2:number,c:number)=>{
      const v=b.clone().sub(a),mid=a.clone().lerp(b,.5)
      k.put(new T.CylinderGeometry(r2,r,v.length(),18).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())),c,...mid.toArray())
    }
    const width=old?.103:.086
    k.ball(width,velvet,...arm.toArray())
    // Ease the sleeves into the shoulder and gather the cloth at the elbow.
    const sleeve=new T.CatmullRomCurve3([arm,arm.clone().lerp(elbow,.63),arm.clone().lerp(elbow,.83),elbow])
    const shell=new T.TubeGeometry(sleeve,24,width,18),p=shell.attributes.position
    const v=new T.Vector3()
    for(let i=0;i<=24;i++){
      const t=i/24,center=sleeve.getPointAt(t)
      for(let j=0;j<=18;j++){
        const a=j*Math.PI/9,idx=i*19+j
        const crease=.057*Math.sin(t*31+1.9*Math.cos(a))+.029*Math.cos(5*a+t*5)
        v.fromBufferAttribute(p,idx).lerp(center,.194*t+crease*t)
        p.setXYZ(idx,v.x,v.y,v.z)
      }
    }
    shell.computeVertexNormals()
    k.put(shell,velvet,0,0,0)
    k.ball(width*.82,velvet,...elbow.toArray())
    const along=(t:number)=>elbow.clone().lerp(hand,t)
    segment(elbow,along(.78),width*.79,width*.92,velvet)
    segment(along(.62),along(.81),width,width*.96,fur)
    for(const t of [.51,.56])segment(along(t),along(t+.022),width*.92,width*.94,trim)
    const mitten=old?0x571728:0xc7dbeb
    segment(along(.78),hand,.052,.058,mitten)
    k.ball(.058,mitten,...hand.toArray(),1.15)
    k.ball(.024,mitten,hand.x-s*.042,hand.y+.036,hand.z+.014,1.45)
  }
  // Rounded shawl collar, high at the nape and open below the chin.
  const collar=Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12
    return new T.Vector3((old?.162:.132)*Math.sin(a),1.455-.071*Math.cos(a),.028+.147*Math.cos(a))
  })
  k.put(new T.TubeGeometry(new T.CatmullRomCurve3(collar,true),64,.064,14,true),fur,0,0,0)
  k.rod(.088,.11,.092,velvet,0,1.49,.024)
  const scarf=old?0x5a1624:0x34658a
  for(let j=0;j<3;j++)k.put(new T.TorusGeometry(.102-j*.006,.027,9,36),scarf,0,1.466+j*.03,.034,j%2?.34:-.19,1.49+j*.04,0)
  const brim=old?1.715:1.696
  robe(k,[[brim,.115,.127],[brim+.054,.113,.12],[brim+.098,.096,.101],
    [brim+.125,.065,.066],[brim+.134,.001,.001]],velvet,.042,.11)
  robe(k,[[brim+.04,.118,.126],[brim+.049,.116,.125]],trim,.042)
  robe(k,[[brim-.012,.102,.115],[brim-.005,.122,.138],[brim+.014,.128,.14],
    [brim+.035,.123,.135],[brim+.043,.11,.119]],fur,.042,.09)
  k.ball(.036,fur,0,brim+.139,.042)
  if(old){
    k.rod(.013,.016,2.04,0x80501e,.43,1.025,.32)
    for(const y of [.06,1.125,1.32,2.01])k.rod(.023,.022,.035,trim,.43,y,.32)
    k.put(new T.OctahedronGeometry(.075).scale(1,1.55,1),0x9edfff,.43,2.105,.32)
    const locks=device.mobile?55:92
    for(let i=0;i<locks;i++){
      const u=2*i/locks-1,a=Math.abs(u),x=u*.094,depth=rnd()*.032,phase=rnd()*6
      const start=1.565+.087*a*a,end=1.284+.149*a*a+rnd()*.087
      const path=Array.from({length:9},(_,j)=>{
        const t=j/8
        return [x*(1+.15*Math.sin(t*3.8))+.007*Math.sin(phase+t*14),start+(end-start)*t,
          .155-.094*a*a+depth+(.081+.023*a)*Math.sin(t*2.35)+.007*Math.cos(phase+t*12)]
      })
      lock(k,path,.009+rnd()*.008,[0xd8d3ca,0xfff8ef,0xbab6ab,0xeae5de][i%4])
    }
    for(const s of [-1,1])for(let i=0;i<10;i++){
      const y=1.578+i*.002
      lock(k,[[0,y,.161],[s*.026,y-.005,.173],[s*.055,y-.024,.161],[s*.076,y-.043-rnd()*.03,.143]],.007,fur)
    }
  }else for(const s of [-1,1]){
    for(let i=0;i<16;i++){
      const x=s*(.078+rnd()*.032),z=rnd()*.068
      lock(k,[[x,1.718,z],[x,1.61,z+.035],[x*1.18,1.54,.072+z*.6],[x*1.25,1.458,.156+z*.54],[x,1.334+rnd()*.04,.228]],.008,[0x673921,0x995d34,0x804521][i%3])
    }
    lock(k,[[s*.09,1.69,.01],[s*.095,1.58,.072],[s*.115,1.455,.18],[s*.105,1.34,.219],[s*.08,1.14,.2]],.027,0x693619)
    for(let i=0;i<3;i++)lock(k,Array.from({length:30},(_,j)=>{
      const a=j*.86+i*2*Math.PI/3,t=j/29
      return [s*(.113-.031*t+.015*Math.sin(a)),1.398-.263*t,.226+.009*Math.cos(2*a)-.021*t]
    }),.014,[0x844828,0xa76a3c,0x693619][i])
  }
  const mesh=k.mesh(old?'Father Frost':'Snow Maiden')
  mesh.material=cloth
  return mesh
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
      if(y>(old?1.576:1.49)&&y<(old?1.8:1.735))ids.push(a,b,c)
    }
    for(const attr of ['position','normal','uv'])face.setAttribute(attr,geometry.getAttribute(attr))
    face.setIndex(ids)
    const head=new T.Mesh(face,ownSnow(new T.MeshStandardMaterial({map,roughness:.84})))
    head.scale.setScalar(1/8000)
    head.position.y=old?-.044:0
    head.castShadow=head.receiveShadow=true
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
