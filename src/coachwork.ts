import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Fittings,type FinishName} from './carFittings.ts'
import {plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'

// Fit details in garage coordinates before the traffic snapshot. All the
// fixed trim on one body shares one draw, including both mirror housings.
export function coachwork(car:T.Group){
  const trim=new Fittings()
  const add=(g:T.BufferGeometry,look:FinishName)=>trim.add(g,look)
  const box=(look:FinishName,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>trim.box(look,x,y,z,w,h,d,r)
  function tag(y:number,z:number){
    const label=plate(fleetPlates[car.name as keyof typeof fleetPlates])
    label.position.set(0,y,z)
    if(z<0)label.rotation.y=Math.PI
    car.add(label)
    box('plastic',0,y,z-Math.sign(z)*.011,.536,.128,.016,.006)
  }
  // A tapered shell on a stalk, with the glass set into its rear face.
  function mirrors(x:number,y:number,z:number,look:FinishName){
    for(const s of [-1,1]){
      const shell=new RoundedBoxGeometry(.166,.102,.078,4,.034),at=shell.attributes.position
      for(let i=0;i<at.count;i++){
        const taper=1-.26*T.MathUtils.smoothstep(-at.getZ(i),-.01,.039)
        at.setXY(i,at.getX(i)*taper,at.getY(i)*taper)
      }
      shell.computeVertexNormals()
      add(new RoundedBoxGeometry(.15,.026,.036,2,.012).rotateZ(s*.12).translate(s*(x-.105),y-.036,z),'plastic')
      add(shell.rotateY(-s*.2).translate(x*s,y,z),look)
      add(new RoundedBoxGeometry(.143,.08,.006,2,.003).translate(0,0,.037).rotateY(-s*.2).translate(x*s,y,z),'void')
      add(new RoundedBoxGeometry(.134,.072,.006,2,.003).translate(0,0,.0395).rotateY(-s*.2).translate(x*s,y,z),'mirror')
    }
  }
  function wipers(z:number,y:number,slope:number){
    for(const s of [-1,1]){
      const x=s*.285
      add(new T.BoxGeometry(.43,.014,.015).rotateZ(.074).rotateX(slope).translate(x,y,z),'rubber')
      add(new T.BoxGeometry(.243,.015,.014).rotateZ(.34).rotateX(slope).translate(x-.036,y-.026,z-.039),'plastic')
    }
  }
  switch(car.name){
    case 'VAZ-2101':
      mirrors(.812,.937,-.674,'chrome')
      tag(.552,2.036)
      wipers(-.971,.943,.83)
      box('void',0,.622,-1.978,1.07,.218,.024)
      box('chrome',0,.736,-1.994,1.09,.014,.022,.005)
      box('chrome',0,.513,-1.994,1.09,.014,.022,.005)
      for(let i=0;i<9;i++)box('chrome',0,.534+i*.0225,-1.992,1.06,.006,.018,.0025)
      box('chrome',0,.631,-2.004,.078,.103,.018,.008)
      box('red',0,.631,-2.013,.058,.083,.014,.006)
      for(const s of [-1,1]){
        trim.round(s*.596,.63,-2.012,.094,-1)
        add(new T.CylinderGeometry(.115,.12,.05,40).rotateX(Math.PI/2).translate(s*.596,.63,-1.99),'void')
        trim.lens('amber',s*.607,.483,-1.995,.108,.037,-1,'chrome')
        box('chrome',s*.765,.725,.035,.018,.014,2.63,.005)
        for(const z of [.109,.928])box('chrome',s*.777,.791,z,.026,.024,.14,.01)
        box('chrome',s*.516,.63,2.008,.268,.104,.035,.012)
        trim.lens('red',s*.483,.63,2.022,.172,.076,1)
        trim.lens('amber',s*.607,.63,2.022,.058,.076,1)
      }
      break
    case 'VAZ-2107':
      tag(.42,-2.096)
      for(const s of [-1,1]){
        trim.lens('headlamp',s*.533,.684,-2.02,.262,.137,-1)
        trim.lens('amber',s*.706,.684,-2.012,.056,.137,-1)
      }
      break
    case 'VAZ-2104':
      tag(.446,-2.069)
      mirrors(.864,1.007,-.737,'plastic')
      break
    case 'Daewoo Nexia':
      tag(.637,2.108)
      tag(.411,-2.127)
      wipers(-.858,.921,.92)
      break
    case 'Skoda Octavia':
      tag(.698,2.155)
      break
    case 'ЗАЗ-1102 Таврія':
      tag(.453,-1.858)
      box('void',0,.678,-1.831,.622,.104,.021)
      for(let i=0;i<4;i++)box('plastic',0,.64+.025*i,-1.845,.6,.009,.014,.003)
      box('chrome',0,.675,-1.855,.071,.043,.013,.005)
      box('plastic',0,.867,1.825,1.13,.026,.035,.01)
      add(new T.BoxGeometry(.453,.022,.023).rotateZ(-.13).rotateX(-.74).translate(-.144,.953,1.734),'plastic')
      break
    case 'ВАЗ-2109':
      wipers(-.711,.894,.857)
      for(const s of [-1,1]){
        trim.lens('fog',s*.467,.347,-2.0,.186,.066,-1)
        box('mirror',s*.791,.934,-.535,.133,.073,.006,.002)
      }
      break
    default:return
  }
  car.add(trim.mesh())
}
