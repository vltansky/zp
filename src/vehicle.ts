import * as T from 'three'
import type {Player} from './motion.ts'
const up=new T.Vector3(0,1,0),v=new T.Vector3(),q=new T.Quaternion()
const cube=new T.BoxGeometry()
const scale=new T.Vector3()
type Fit=[number,number,number,number]
function shell(profiles:Fit[]){
  const positions:number[]=[],idx:number[]=[]
  for(const [x,w,base,h] of profiles){
    const i=positions.length/3
    for(const [dy,dz] of [[0,-.87],[.14,-1],[.76,-.98],[.97,-.83],[1,0],[.97,.83],[.76,.98],[.14,1],[0,.87]])positions.push(x,base+h*dy,w*dz)
    if(i)for(let j=0;j<9;j++){
      const a=i+j,b=i+(j+1)%9
      idx.push(a,a-9,b,b,a-9,b-9)
    }
  }
  const end=positions.length/3-9
  for(let i=1;i<8;i++)idx.push(0,i,i+1,end,end+i+1,end+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals()
  return g
}
const sedan=shell([[-2.23,.72,.25,.51],[-2.08,.876,.21,.63],[-1.68,.91,.19,.69],[-.94,.91,.18,.69],[.89,.9,.19,.65],[1.74,.881,.21,.59],[2.13,.79,.22,.48],[2.18,.66,.29,.32]])
const cabin=shell([[-1.62,.836,.78,.06],[-.91,.744,.79,.58],[-.67,.724,.79,.64],[.44,.726,.79,.62],[.64,.741,.79,.56],[1.36,.829,.77,.056]])
const tire=new T.CylinderGeometry(.315,.315,.21,22).rotateX(Math.PI/2)
const hub=new T.CylinderGeometry(.202,.202,.023,18).rotateX(Math.PI/2)
const finish=new T.MeshStandardMaterial({metalness:.32,roughness:.32,side:T.DoubleSide})
const glass=new T.MeshStandardMaterial({metalness:.53,roughness:.15,side:T.DoubleSide,envMapIntensity:1.55})
const paints=[0xb8b5af,0xe4e3da,0x33465a,0x832626,0x36373b,0x939ba5,0x253936,0xc6cfd7,0x4c4446]
export type Parked=[number,number,number,number,number,number]
export function cars(data:Parked[],detail=false){
  const out=new T.Group(),bins=new Map<T.BufferGeometry,[T.Matrix4,T.Color][]>()
  for(const [x,y,z,a,grade,n] of data){
    const paint=paints[Math.floor(n*paints.length)]
    const root=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,a,grade,'YXZ')).setPosition(x,y,z)
    const add=(g:T.BufferGeometry,c:number,x=0,y=0,z=0,l=1,h=1,d=1,rot=0)=>{
      if(!bins.has(g))bins.set(g,[])
      bins.get(g)!.push([new T.Matrix4().compose(v.set(x,y,z),q.setFromAxisAngle(up,rot),scale.set(l,h,d)).premultiply(root),new T.Color(c)])
    }
    add(sedan,paint);add(cabin,detail?0x475a6a:0x293a46)
    add(cube,paint,-.132,1.398,0,1.28,.04,1.26)
    for(const side of [-1,1]){
      const z=side*.848
      for(const dx of [-1.4,1.34]){
        add(tire,0x19191a,dx,.32,z)
        add(hub,0x979690,dx,.32,z+side*.109)
      }
      add(cube,0x191a1e,0,.305,z,4.21,.074,.076)
      add(cube,0x202125,-.11,1.067,side*.797,.092,.58,.06)
      add(cube,0x1f2225,.84,.97,side*.942,.19,.12,.2,-.23*side)
      add(cube,0xa9b0b0,.155,.743,side*.902,.21,.039,.028)
      add(cube,0xb5140c,-2.211,.64,side*.56,.098,.164,.391)
      add(cube,0xffedd6,2.126,.564,side*.547,.122,.152,.378)
      add(cube,0xe4e5da,side*2.192,.408,0,.09,.126,.49)
    }
    if(detail){
      for(const side of [-1,1]){
        add(cube,0x363533,-.124,.76,side*.91,2.918,.055,.033)
        add(cube,0x343230,-.225,.51,side*.904,.012,.48,.029)
        add(cube,0x97988e,-.895,.712,side*.913,.21,.04,.032)
        for(const dx of [-1.4,1.34]){
          for(let i=0;i<9;i++){
            const a=i*Math.PI*2/9
            add(cube,0x515051,dx+.146*Math.sin(a),.32+.146*Math.cos(a),side*.974,.04,.041,.018)
          }
          add(hub,0x6c6863,dx,.32,side*.98,.46,.46,.52)
        }
        add(cube,0xe7c698,-2.221,.64,side*.414,.05,.079,.093)
        add(cube,0x302f2e,-2.021,.345,side*.765,.26,.083,.152)
      }
      // Recess the grille between the light lenses and expose the bumper lip.
      add(cube,0x242422,2.165,.334,0,.057,.094,1.17)
      add(cube,0x706d65,2.183,.28,0,.039,.022,1.19)
      add(cube,0x202020,2.201,.399,0,.077,.147,.552)
      add(cube,0xe1dcd0,2.241,.397,0,.012,.117,.515)
      for(let j=-5;j<=5;j++)add(cube,0x57554f,2.248,.399,j*.036,.006,.056,j===0?.006:.02)
      for(let j=0;j<4;j++)add(cube,0x857e6d,2.205,.507+j*.041,0,.014,.013,.59)
      for(const sign of [-1,1]){
        add(cube,0x4d4844,2.15,.562,.536*sign,.105,.181,.42)
        add(cube,0xd7d1b8,2.178,.564,.534*sign,.068,.141,.383)
        add(cube,0xc78129,2.182,.545,.691*sign,.073,.105,.059)
        for(let j=0;j<16;j++)add(cube,0xbbb8ab,2.212,.562,sign*(.37+.018*j),.006,.132,.006)
        add(cube,0x373532,2.164,.36,.683*sign,.065,.097,.14)
        add(cube,0x939994,2.186,.356,.683*sign,.031,.064,.095)
      }
      add(cube,0x222427,-2.251,.443,0,.037,.149,.572)
      add(cube,0xe3dcc3,-2.274,.442,0,.016,.117,.507)
      for(let j=-5;j<=5;j++)add(cube,0x433d37,-2.285,.442,j*.037,.006,.059,.017)
      for(const sign of [-1,1]){
        add(cube,0xcaa180,-2.265,.674,sign*.669,.013,.058,.137)
        add(cube,0xbcb9a9,-2.265,.603,sign*.453,.015,.055,.132)
        add(cube,0x6e2523,-2.262,.644,sign*.544,.006,.012,.355)
        for(let j=0;j<21;j++){
          const t=j/20
          add(cube,0x393532,-1.62+t*.744,.833+t*.531,sign*(.76-t*.099),.064,.042,.036)
        }
      }
      for(let j=0;j<7;j++)add(cube,0x47484a,-1.571+j*.093,.874+j*.068,0,.016,.011,1.36-j*.027)
      add(cube,0x403f39,-2.233,.53,0,.048,.176,.556)
      add(cube,0x999991,-2.264,.553,0,.018,.043,.48)
      add(cube,0x353634,-2.237,.337,0,.062,.064,1.44)
      add(cube,0xa59790,-2.19,.761,0,.062,.023,1.323)
    }
    add(cube,0x242529,2.143,.57,0,.11,.157,.59)
  }
  for(const [g,cars] of bins){
    const m=new T.InstancedMesh(g,g===cabin?glass:finish,cars.length)
    cars.forEach(([tr,c],i)=>{m.setMatrixAt(i,tr);m.setColorAt(i,c)})
    m.castShadow=m.receiveShadow=true
    out.add(m)
  }
  return out
}

export function cockpit(scene:T.Scene){
  const body=new T.Group(),wheel=new T.Group()
  scene.add(body)
  const rubber=new T.MeshStandardMaterial({color:0x18191b,roughness:.82})
  const trim=new T.MeshStandardMaterial({color:0x5d666c,metalness:.38})
  const bodywork=new T.MeshStandardMaterial({color:0x304255,metalness:.65,roughness:.25})
  const block=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,rx=0,group=body)=>{
    const b=new T.Mesh(cube,m)
    b.scale.set(w,h,d);b.position.set(x,y,z);b.rotation.x=rx;group.add(b)
    return b
  }
  block(.32,-.34,-1.35,1.73,.1,1.04,bodywork,-.078)
  block(.32,-.392,-.62,1.76,.248,.47,rubber,.05)
  block(.32,-.315,-.445,1.73,.018,.03,trim)
  for(const side of [-1,1]){
    block(.31+.84*side,-.005,-.538,.051,1.5,.064,rubber,-.67)
    block(.31+.84*side,-.35,.19,.09,.26,1.68,rubber)
  }
  block(.32,.565,-.988,1.92,.125,.225,rubber)
  const rim=new T.Mesh(new T.TorusGeometry(.181,.019,12,56),rubber)
  wheel.add(rim);wheel.position.set(0,-.309,-.436);body.add(wheel)
  block(0,0,0,.326,.04,.031,rubber,0,wheel)
  block(0,-.085,0,.046,.16,.033,trim,0,wheel)
  block(0,0,.02,.155,.115,.033,rubber,0,wheel)
  const c=document.createElement('canvas');c.width=512;c.height=196
  const g=c.getContext('2d')!,t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  const panel=new T.Mesh(new T.PlaneGeometry(.35,.134),new T.MeshBasicMaterial({map:t,toneMapped:false}))
  panel.position.set(0,-.267,-.535);panel.rotation.x=-.12;body.add(panel)
  let last=-1
  return (p:Player,eye:T.Vector3,tilt:number)=>{
    body.visible=p.drive
    if(!p.drive)return
    body.position.copy(eye);body.rotation.set(tilt,-p.yaw,-p.steer*p.speed*.004,'YXZ')
    wheel.rotation.z=-p.steer*2.35
    const speed=Math.round(Math.abs(p.speed)*3.6)
    if(last===speed)return
    last=speed;g.fillStyle='#16191c';g.fillRect(0,0,512,196)
    for(const cx of [105,407]){
      for(let j=0;j<=36;j++){
        const a=(.75+j/24)*Math.PI
        const mark=(r:number)=>[cx+Math.cos(a)*r,101+Math.sin(a)*r] as const
        g.beginPath();g.moveTo(...mark(j%3?76:70));g.lineTo(...mark(82));g.strokeStyle=j>29?'#ee6241':'#e7e9e5';g.lineWidth=3;g.stroke()
      }
      const a=(.75+(cx<200?speed/100:speed/57))*Math.PI
      g.beginPath();g.moveTo(cx,101);g.lineTo(cx+Math.cos(a)*65,101+Math.sin(a)*65);g.strokeStyle='#fe5738';g.lineWidth=5;g.stroke()
    }
    g.fillStyle='white';g.font='bold 45px Arial';g.textAlign='center';g.fillText(String(speed),256,92);g.font='20px Arial';g.fillText('km/h',256,125);t.needsUpdate=true
  }
}
