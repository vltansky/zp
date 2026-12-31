import * as T from 'three'
import {Fittings,type Corner,type Finish,type FinishName} from './carFittings.ts'
import type {Pool,Stage} from './busFleet.ts'
import {bikeModel} from './motorcycle.ts'
import {tracks} from './vehiclePose.ts'

type FinishLike=Finish|FinishName
const jacket:Finish=[0x323638,.69,.02,.13,0],stripe:Finish=[0xda9c32,.62,.02,.11,0]
const denim:Finish=[0x233d56,.87,0,0,0],helmet:Finish=[0xebe9db,.22,.12,.72,0],visor:Finish=[0x142537,.12,.54,.65,0]
const lacquer:Finish=[0x9d2323,.23,.28,.7,0],boots:Finish=[0x211d1a,.69,0,.14,0]
const signs=[-1,1] as const
const radius=.311
const up=new T.Vector3(0,1,0)
function rod(f:Fittings,finish:FinishLike,r:number,a:Corner,b:Corner,end=r){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a)),h=v.length()
  const turn=new T.Quaternion().setFromUnitVectors(up,v.normalize())
  f.add(new T.CylinderGeometry(end,r,h,10).applyQuaternion(turn).translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),finish)
}
function oval(f:Fittings,finish:FinishLike,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0){
  f.add(new T.SphereGeometry(1,18,12).scale(w,h,d).rotateX(tilt).translate(x,y,z),finish)
}
function wheel(front:boolean){
  const f=new Fittings(),t=front?.054:.065
  f.add(new T.TorusGeometry(radius-t,t,20,40).rotateY(Math.PI/2),'tyre')
  f.add(new T.TorusGeometry(.209,.021,7,32).rotateY(Math.PI/2),'alloy')
  rod(f,'steel',.048,[-.071,0,0],[.071,0,0])
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    rod(f,'alloy',.017,[0,0,0],[0,.211*Math.cos(a),.211*Math.sin(a)],.01)
  }
  f.add(new T.RingGeometry(.067,.127,24).rotateY(Math.PI/2).translate(-.039,0,0),'silver')
  const pivot=new T.Group(),mesh=f.mesh()
  pivot.name=front?'WheelFront':'WheelRear'
  pivot.position.set(0,radius,front?-tracks[bikeModel][0]:tracks[bikeModel][1])
  pivot.add(mesh)
  return pivot
}

// Unfaired road bike, nose towards -Z in the fleet's modelling coordinates.
export function motorcycleBody(){
  const car=new T.Group(),f=new Fittings()
  car.name='Road motorcycle'
  const [front,rear]=tracks[bikeModel]
  car.add(wheel(true),wheel(false))
  f.box('steel',0,.463,-.06,.331,.276,.341,.069)
  f.box('rubber',0,.641,-.128,.291,.168,.241,.027)
  f.box('plastic',0,.592,.147,.264,.26,.291,.05)
  f.box('plastic',0,.647,.361,.184,.152,.278,.055)
  f.box('rubber',0,.56,-.341,.246,.236,.059,.021,-.2)
  for(let i=0;i<6;i++)f.box('steel',0,.478+i*.033,-.362+i*.005,.221,.006,.024)
  for(let i=0;i<6;i++)f.box('silver',0,.562+.025*i,-.136,.32,.012,.252)
  // Steel frame, raised tank and stepped saddle.
  oval(f,lacquer,0,.849,-.217,.182,.143,.33,-.095)
  oval(f,'plastic',0,.748,.371,.165,.086,.444,.103)
  oval(f,lacquer,0,.693,.268,.15,.07,.307,.144)
  f.box('plastic',0,.743,.754,.219,.056,.294,.022)
  rod(f,'plastic',.038,[0,.882,-.442],[0,.952,-.392])
  rod(f,'silver',.063,[0,.905,-.412],[0,.942,-.412])
  f.box(lacquer,0,.794,.773,.275,.127,.394,.048,.134)
  f.box('plastic',0,.673,.962,.194,.171,.031,.007,-.42)
  f.box('silver',0,.681,.984,.169,.112,.008,0,-.42)
  f.lens('red',0,.844,.982,.174,.065,1)
  f.round(0,.903,-.725,.087,-1)
  f.box('rubber',0,.9,-.62,.189,.178,.176,.07)
  f.box('rubber',0,.976,-.521,.231,.072,.122,.028)
  rod(f,'chrome',.025,[-.102,.884,-.481],[.102,.884,-.481])
  f.add(new T.TorusGeometry(.325,.042,8,24,2.16).rotateZ(.432).rotateY(Math.PI/2).translate(0,radius,-front),lacquer)
  for(const s of signs){
    const hub:Corner=[s*.092,radius,-front]
    rod(f,'silver',.029,hub,[s*.092,.966,-.457])
    rod(f,'alloy',.039,hub,[s*.092,.576,-.603])
    rod(f,'steel',.023,[s*.092,.874,-.493],[s*.086,.904,-.637])
    rod(f,'rubber',.018,[s*.12,.709,.546],[s*.115,.723,.88])
    rod(f,'steel',.013,[s*.113,.871,.534],[s*.113,.896,.831])
    rod(f,'steel',.013,[s*.113,.896,.831],[s*.111,.839,.854])
    rod(f,'steel',.013,[s*.113,.871,.534],[s*.113,.796,.525])
    rod(f,'steel',.031,[s*.093,radius,rear],[s*.093,.353,.04])
    rod(f,'chrome',.029,[s*.107,radius,rear],[s*.107,.758,.523])
    rod(f,'plastic',.047,[s*.107,.509,.614],[s*.107,.724,.525])
    rod(f,'plastic',.028,[s*.128,.334,.196],[s*.115,.813,-.465])
    rod(f,'rubber',.023,[s*.109,.771,.755],[s*.13,.316,.084])
    rod(f,'rubber',.022,[s*.119,.326,.151],[s*.263,.326,.151])
    rod(f,'silver',.023,[s*.076,.591,-.164],[s*.11,.242,-.277])
    rod(f,'silver',.023,[s*.11,.242,-.277],[s*.133,.249,.317])
    rod(f,'alloy',.086,[s*.13,.454,-.084],[s*.187,.454,-.084])
    rod(f,'chrome',.015,[0,.941,-.424],[s*.306,1.017,-.371])
    rod(f,'rubber',.021,[s*.203,1.017,-.371],[s*.355,1.017,-.371])
    rod(f,'plastic',.008,[s*.228,1.017,-.371],[s*.325,1.181,-.461])
    oval(f,'plastic',s*.325,1.193,-.465,.063,.043,.023)
    oval(f,'mirror',s*.325,1.193,-.45,.056,.035,.009)
    rod(f,'plastic',.01,[0,.891,-.661],[s*.193,.891,-.661])
    rod(f,'plastic',.012,[0,.798,.924],[s*.193,.798,.924])
    f.lens('amber',s*.196,.89,-.675,.068,.048,-1)
    f.lens('amber',s*.197,.798,.936,.065,.046,1)
  }
  rod(f,'chrome',.013,[-.113,.896,.831],[.113,.896,.831])
  rod(f,'silver',.033,[.131,.249,.28],[.153,.297,.423])
  rod(f,'chrome',.061,[.153,.297,.423],[.153,.395,.928])
  rod(f,'void',.039,[.153,.395,.928],[.153,.397,.934])
  // The rider reaches the grips. Knees clear the tank, boots rest on the
  // pegs. The supporting left leg is articulated separately at walking pace.
  oval(f,denim,0,.885,.211,.172,.118,.17)
  oval(f,jacket,0,1.149,.111,.213,.318,.171,-.334)
  oval(f,'rubber',0,.966,.174,.183,.055,.148,-.19)
  oval(f,jacket,0,1.313,.062,.244,.118,.153)
  rod(f,'rubber',.095,[0,1.288,.025],[0,1.491,-.048])
  oval(f,helmet,0,1.534,-.071,.141,.159,.162,-.122)
  oval(f,visor,0,1.551,-.145,.137,.086,.105)
  oval(f,'rubber',0,1.661,-.156,.073,.016,.024)
  oval(f,'rubber',0,1.519,.082,.075,.012,.014)
  oval(f,stripe,0,1.276,.226,.151,.023,.027)
  oval(f,'rubber',0,1.471,.041,.093,.029,.031)
  oval(f,helmet,0,1.466,-.134,.129,.063,.113)
  for(const s of signs){
    const shoulder:Corner=[s*.185,1.315,.058],elbow:Corner=[s*.27,1.11,-.108],hand:Corner=[s*.281,1.024,-.362]
    rod(f,jacket,.091,shoulder,elbow,.069)
    rod(f,stripe,.093,[s*.204,1.27,.022],[s*.214,1.244,-.001],.089)
    oval(f,jacket,...shoulder,.095,.099,.092)
    oval(f,jacket,...elbow,.068,.065,.071)
    rod(f,jacket,.067,elbow,hand,.042)
    rod(f,stripe,.064,[s*.273,1.087,-.173],[s*.276,1.073,-.21],.059)
    oval(f,boots,...hand,.062,.048,.068)
    oval(f,'rubber',s*.133,1.532,-.069,.012,.036,.033)
  }
  rod(f,denim,.112,[.105,.879,.194],[.209,.639,-.127],.079)
  rod(f,denim,.083,[.209,.639,-.127],[.213,.372,.154],.055)
  oval(f,denim,.209,.639,-.127,.08,.082,.081)
  oval(f,boots,.218,.386,.095,.065,.067,.129)
  car.add(f.mesh())
  return car
}

// In fleet coordinates the nose is +X. Solve the knee as the intersection
// of the fixed-length thigh and shin arcs as the rider puts a foot down.
export function supportLeg(pool:Pool,stage:Stage){
  const cloth=new T.MeshStandardMaterial({roughness:.86})
  const leg=pool(new T.CylinderGeometry(.074,.088,1,9),cloth,2,false,true)
  const boot=pool(new T.SphereGeometry(1,12,8).scale(.124,.058,.058),cloth,1,false,true)
  const jeans=new T.Color(denim[0]),shoe=new T.Color(boots[0])
  const hip=new T.Vector3(-.194,.879,-.122),knee=new T.Vector3(),ankle=new T.Vector3(),axis=new T.Vector3()
  const matrix=new T.Matrix4(),turn=new T.Quaternion(),scale=new T.Vector3(),centre=new T.Vector3()
  function segment(pose:T.Matrix4,a:T.Vector3,b:T.Vector3,size:number){
    axis.subVectors(b,a)
    scale.set(size,axis.length()+.044,size)
    turn.setFromUnitVectors(up,axis.normalize())
    matrix.compose(centre.lerpVectors(a,b,.5),turn,scale)
    stage(leg,matrix.premultiply(pose),jeans)
  }
  return (pose:T.Matrix4,speed:number)=>{
    const moving=T.MathUtils.smoothstep(speed,.25,2.4)
    ankle.set(-.036-.118*moving,.064+.314*moving,-.301+.088*moving)
    axis.subVectors(ankle,hip)
    const reach=Math.sqrt(Math.max(0,.425**2-axis.lengthSq()/4))
    knee.set(-axis.y,axis.x,0).normalize().multiplyScalar(reach).add(centre.lerpVectors(hip,ankle,.5))
    segment(pose,hip,knee,1.12)
    segment(pose,knee,ankle,.86)
    stage(boot,matrix.makeTranslation(ankle.x+.059,ankle.y,ankle.z).premultiply(pose),shoe)
  }
}
