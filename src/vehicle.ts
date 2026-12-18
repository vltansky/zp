import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {parkedLadas,ladaReady} from './parkedLada.ts'
import * as T from 'three'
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
const wagon=shell([[-2.09,.79,.78,.14],[-1.89,.765,.79,.62],[-1.68,.715,.79,.71],[.44,.712,.79,.69],[.68,.744,.8,.61],[1.36,.829,.77,.056]])
// Short high-roof shuttle proportions from the September 2015 avenue
// photograph. Keep the overhangs within the same swept collision hull.
const shuttle=shell([[-2.27,.88,.29,.68],[-2.16,.968,.214,.772],[1.59,.968,.214,.766],[2.09,.93,.242,.635],[2.226,.857,.28,.483]])
const saloon=shell([[-2.264,.881,.884,1.18],[-2.16,.949,.88,1.38],[.971,.943,.88,1.38],[1.21,.926,.884,1.27],[1.915,.897,.854,.092]])
// Each roof follows its own window profile. Merge the pillars once so
// parked rows still use a single instance batch per style and page.
function surround(estate:boolean){
  const pieces:T.BufferGeometry[]=[]
  function bar(a:T.Vector3,b:T.Vector3,width:number,depth:number){
    const mid=a.clone().lerp(b,.5),axis=b.clone().sub(a)
    pieces.push(new T.BoxGeometry(width,axis.length(),depth)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize())).translate(mid.x,mid.y,mid.z))
  }
  for(const sign of [-1,1]){
    const top=new T.Vector3(.55,estate?1.43:1.381,.675*sign)
    const back=new T.Vector3(estate?-1.78:-.805,estate?1.446:1.37,.675*sign)
    const foot=new T.Vector3(1.305,.814,.776*sign)
    bar(foot,top,.055,.095)
    bar(top,back,.059,.113)
    bar(back,new T.Vector3(estate?-2.026:-1.568,.835,.784*sign),estate?.099:.114,.116)
    bar(new T.Vector3(estate?-2.025:-1.569,.836,.791*sign),foot,.034,.042)
  }
  return mergeGeometries(pieces)
}
const sedanFrame=surround(false),wagonFrame=surround(true)
const roof=shell([[-.84,.651,1.37,.024],[-.73,.715,1.369,.069],[.44,.709,1.366,.064],[.59,.658,1.354,.025]])
const shoulder=new T.LatheGeometry([[.185,-.109],[.281,-.107],[.309,-.088],[.315,-.065],[.315,.065],[.309,.088],[.281,.107],[.185,.109]].map(([r,y])=>new T.Vector2(r,y)),24).rotateX(Math.PI/2)
const tire=new T.CylinderGeometry(.315,.315,.21,22).rotateX(Math.PI/2)
const hub=new T.CylinderGeometry(.202,.202,.023,18).rotateX(Math.PI/2)
const centerCap=new T.CylinderGeometry(.088,.088,.02,10).rotateX(Math.PI/2)
const finish=new T.MeshStandardMaterial({metalness:.32,roughness:.32,side:T.DoubleSide})
const enamel=new T.MeshPhysicalMaterial({metalness:.22,roughness:.31,clearcoat:.68,clearcoatRoughness:.19,side:T.DoubleSide})
const rubber=new T.MeshStandardMaterial({roughness:.86,side:T.DoubleSide})
const glass=new T.MeshStandardMaterial({metalness:.53,roughness:.15,side:T.DoubleSide,envMapIntensity:1.55})
const windscreen=new T.MeshPhysicalMaterial({metalness:.12,roughness:.115,ior:1.53,clearcoat:1,clearcoatRoughness:.084,side:T.DoubleSide})
// Use the existing panorama, but expose it for glossy glass rather than
// diffuse masonry. Keep twilight and weather in sync with the sky.
export function carReflections(sky:T.Texture,brightness:number,rotation:number){
  enamel.envMap=sky
  enamel.envMapIntensity=brightness*.54
  enamel.envMapRotation.y=rotation
  windscreen.envMap=sky
  windscreen.envMapIntensity=brightness*1.85
  windscreen.envMapRotation.y=rotation
}
const paints=[0xb8b5af,0xe4e3da,0x33465a,0x832626,0x36373b,0x939ba5,0x253936,0xc6cfd7,0x4c4446]
export type Parked=[x:number,y:number,z:number,yaw:number,grade:number,paint:number,roll?:number,variant?:number]
export function cars(data:Parked[],detail=false,near=false,minibus=false){
  const out=new T.Group(),bins=new Map<T.BufferGeometry,[T.Matrix4,T.Color][]>()
  const classics:[T.Matrix4,number][]=[]
  for(const [x,y,z,a,grade,n,roll=0,variant] of data){
    const paint=paints[Math.floor(n*paints.length)]
    const root=new T.Matrix4().makeRotationFromEuler(new T.Euler(roll,a,grade,'YZX')).setPosition(x,y,z)
    // Limit the full 20k-triangle model to two per nearby page. The three
    // hand-placed cars at No. 6 keep their authored shape and finish.
    if(near&&variant!==undefined&&variant>.68&&variant<.85&&classics.length<2&&ladaReady()){
      classics.push([root,paint])
      continue
    }
    const estate=variant!==undefined&&variant<.36
    if(variant!==undefined&&variant>.85)root.scale(new T.Vector3(.89,.98,.93))
    const add=(g:T.BufferGeometry,c:number,x=0,y=0,z=0,l=1,h=1,d=1,rot=0)=>{
      if(!bins.has(g))bins.set(g,[])
      bins.get(g)!.push([new T.Matrix4().compose(v.set(x,y,z),q.setFromAxisAngle(up,rot),scale.set(l,h,d)).premultiply(root),new T.Color(c)])
    }
    if(minibus){
      add(shuttle,paint);add(saloon,0x384956)
      add(cube,paint,-.516,2.236,0,3.141,.165,1.704)
      add(cube,paint,-.53,2.325,0,3.024,.052,1.339)
      add(cube,paint,-2.252,1.507,0,.068,1.19,.068)
      add(cube,0x333438,-2.249,.348,0,.126,.145,1.79)
      add(cube,0x1a1d22,2.194,.601,0,.081,.232,.669)
      for(const s of [-1,1]){
        add(cube,paint,-.51,2.104,s*.804,3.268,.198,.16)
        add(cube,paint,-.326,1.016,s*.933,3.754,.298,.064)
        for(const [x,width] of [[-2.144,.15],[-1.118,.06],[-.22,.113],[.868,.057]]){
          add(cube,paint,x,1.546,s*.883,width,.984,.145)
        }
        add(cube,0x151922,-.511,1.156,s*.95,3.28,.045,.034)
        add(cube,0x17191b,-.196,.694,s*.971,3.89,.082,.025)
        add(cube,0x202328,-.288,.985,s*.982,.185,.067,.041)
        add(cube,paint,-.199,.71,s*.959,.037,.482,.042)
        add(cube,0xb11c0d,-2.242,.804,s*.787,.093,.512,.157)
        add(cube,0x292b2e,1.389,1.131,s*.981,.151,.205,.124)
        for(let j=0;j<9;j++){
          const x=1.08+j*.085,y=2.092-j*.131
          add(cube,paint,x,y,s*(.851+.006*j),.109,.177,.077)
        }
      }
    }else{
      add(sedan,paint)
      add(estate?wagonFrame:sedanFrame,paint)
      add(estate?wagon:cabin,detail?0x475a6a:0x384956)
    }
    if(!minibus&&estate){
      add(cube,paint,-.58,1.487,0,2.31,.042,1.28)
      for(const side of [-1,1]){
        add(cube,0x383733,-.61,1.538,side*.54,1.83,.058,.055)
        add(cube,paint,-1.874,1.09,side*.757,.136,.6,.086)
        add(cube,0x292b2c,-1.04,1.08,side*.771,.078,.68,.066)
        add(cube,0x922818,-2.096,.871,side*.707,.068,.286,.126)
      }
    }else if(!minibus)add(roof,paint)
    for(const side of [-1,1]){
      const z=side*.848
      for(const dx of [-1.4,1.34]){
        add(near||detail?shoulder:tire,0x19191a,dx,.32,z)
        add(hub,0x979690,dx,.32,z+side*.109)
      }
      add(cube,0x191a1e,0,.305,z,4.21,.074,.076)
      if(!minibus)add(cube,0x202125,-.11,1.067,side*.797,.092,.58,.06)
      if(!minibus)add(cube,0x1f2225,.84,.97,side*.942,.19,.12,.2,-.23*side)
      add(cube,0xa9b0b0,.155,.743,side*.902,.21,.039,.028)
      add(cube,0xb5140c,-2.211,.64,side*.56,.098,.164,.391)
      add(cube,0xffedd6,2.126,.564,side*.547,.122,.152,.378)
      add(cube,0xe4e5da,side*2.192,.408,0,.09,.126,.49)
    }
    if(near&&!detail){
      for(const side of [-1,1]){
        for(const axle of [-1.4,1.34]){
          add(centerCap,0x686967,axle,.32,side*.974)
          for(let j=0;j<10;j++){
            const phase=j*Math.PI*2/10
            add(cube,0x353636,axle+Math.sin(phase)*.137,.32+Math.cos(phase)*.137,side*.975,.033,.033,.013)
          }
        }
        add(cube,0x29292b,2.148,.565,.543*side,.107,.18,.409)
        add(cube,0xe6dfcc,2.192,.565,.543*side,.034,.138,.373)
        add(cube,0xcf7923,2.197,.561,.711*side,.035,.128,.055)
        add(cube,0x27282a,-.994,.526,side*.906,.008,.428,.018)
        add(cube,0x27282a,.817,.522,side*.903,.008,.423,.017)
        add(cube,0x323236,.846,.951,side*.853,.146,.058,.15)
        add(cube,0x889399,.742,.972,side*.922,.02,.083,.143,-.23*side)
        add(cube,0x292b2e,-2.226,.335,side*.628,.091,.098,.389)
        add(cube,0x292b2e,2.153,.325,side*.63,.099,.106,.357)
        add(cube,0x282928,-.14,.775,side*.911,2.94,.043,.024)
        add(cube,0x292724,-.207,.52,side*.912,.012,.44,.017)
        add(cube,0xb5b4ae,-1.13,.71,side*.914,.19,.041,.026)
        add(cube,0xc58239,2.138,.555,side*.713,.132,.114,.074)
        add(cube,0xd9baa3,-2.219,.651,side*.443,.098,.059,.113)
        add(cube,0x39393b,2.131,.343,side*.655,.102,.087,.283)
      }
      for(let j=0;j<4;j++)add(cube,0x757677,2.202,.52+j*.036,0,.014,.014,.578)
      for(const side of [-1,1]){
        add(cube,0x303033,side*2.232,.414,0,.04,.156,.544)
        add(cube,0xe6e3d4,side*2.258,.412,0,.018,.113,.503)
        add(cube,0x364a72,side*2.27,.412,side*.217,.01,.112,.04)
        for(let j=-4;j<5;j++)add(cube,0x5e5d5a,side*2.27,.41,j*.041,.01,.052,j===0?.007:.019)
      }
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
  if(classics.length)out.add(parkedLadas(classics))
  for(const [g,cars] of bins){
    const window=g===cabin||g===wagon||g===saloon
    const body=g===sedan||g===sedanFrame||g===wagonFrame||g===roof
    const m=new T.InstancedMesh(g,window?(detail?glass:windscreen):body?enamel:g===shoulder?rubber:finish,cars.length)
    cars.forEach(([tr,c],i)=>{m.setMatrixAt(i,tr);m.setColorAt(i,c)})
    if(g===sedan&&!detail)m.name="parked-body"
    m.castShadow=m.receiveShadow=true
    out.add(m)
  }
  return out
}
