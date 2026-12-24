import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Fittings,lampFace,type Corner,type FinishName} from './carFittings.ts'
import {plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'

type Quad=[Corner,Corner,Corner,Corner]
const lift=(q:Quad,by=0)=>q.map(([x,y,z])=>[x,y,z-.004-by]) as unknown as Quad

// Fit details in garage coordinates before the traffic snapshot. All the
// fixed trim on one body shares one draw, including both mirror housings.
export function coachwork(car:T.Group){
  const trim=new Fittings()
  const add=(g:T.BufferGeometry,look:FinishName)=>trim.add(g,look)
  const box=(look:FinishName,x:number,y:number,z:number,w:number,h:number,d:number,r=0,tilt=0)=>trim.box(look,x,y,z,w,h,d,r,tilt)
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
  // Rubber mud flaps hang behind the rear arches of the Soviet cars, leaning
  // back at the hem. Sizes are typical, not measured on these bodies.
  function flaps(x:number,z:number,w=.19,h=.25){
    for(const s of [-1,1])box('rubber',s*x,.065+h/2,z,w,h,.012,0,-.1)
  }
  // Whip aerial on a small base, raked backwards.
  function aerial(x:number,y:number,z:number,length:number){
    box('plastic',x,y+.006,z,.026,.018,.026,.006)
    add(new T.CylinderGeometry(.0028,.0045,length,4,1,true).translate(0,length/2,0).rotateX(.3).translate(x,y,z),'steel')
  }
  // A pressed chrome blade that wraps round the corners, with two overriders.
  // Its section bulges in the middle and folds back along both edges.
  function bumper(y:number,z:number,forward:1|-1,half:number,back:number){
    const section=[[.056,-.02],[.052,-.004],[.036,.007],[.012,.012],[-.012,.012],[-.036,.007],[-.052,-.004],[-.056,-.02]]
    const g=new T.PlaneGeometry(1,1,40,section.length-1),at=g.attributes.position
    for(let i=0;i<at.count;i++){
      const u=at.getX(i)*2,[rise,out]=section[Math.round((.5-at.getY(i))*(section.length-1))]
      const span=Math.min(1,Math.abs(u)/.8),corner=Math.max(0,Math.abs(u)-.8)/.2,turn=T.MathUtils.smoothstep(corner,0,.5)
      const x=half*(span*.965+.035*Math.sin(corner*Math.PI/2))+out*turn
      const depth=forward*(out*(1-turn)-.02*span*span)+(back-z)*corner**1.7
      at.setXYZ(i,forward*Math.sign(u)*x,y+rise,z+depth)
    }
    g.computeVertexNormals()
    add(g,'chrome')
    for(const s of [-1,1]){
      const horn=new RoundedBoxGeometry(.042,.2,.06,4,.02).translate(s*.36,y,z+forward*.012)
      add(horn,'chrome')
      box('rubber',s*.36,y+.01,z+forward*.043,.022,.13,.01,.005)
    }
  }
  // Tailpipe with a sooted mouth under the rear valance.
  function exhaust(x:number,y:number,z:number){
    add(new T.CylinderGeometry(.024,.024,.14,18,1,true).rotateX(Math.PI/2).translate(x,y,z),'pipe')
    add(new T.CircleGeometry(.022,18).translate(x,y,z+.05),'void')
  }
  // Set a reflector and a fluted lens into the lamp openings of the body.
  function lamps(material:string,look:FinishName,forward:1|-1,sink:number,band?:readonly [number,number]){
    for(const o of car.children)if(o instanceof T.Mesh&&o.material.name===material&&(o.geometry.computeBoundingBox(),o.geometry.boundingBox!.max.y<.85))
      add(lampFace(o.geometry,forward,sink,band),look)
  }
  switch(car.name){
    case 'VAZ-2101':
      flaps(.63,1.39,.17,.22)
      aerial(.62,.85,-1.02,.72)
      exhaust(.42,.2,1.85)
      mirrors(.812,.937,-.674,'chrome')
      tag(.552,2.036)
      wipers(-.971,.943,.83)
      box('void',0,.622,-1.978,1.07,.218,.024)
      for(const y of [.513,.736])box('chrome',0,y,-1.994,1.09,.014,.022,.005)
      for(let i=0;i<9;i++)box('chrome',0,.534+i*.0225,-1.992,1.06,.006,.018,.0025)
      bumper(.415,-2.03,-1,.76,-1.86)
      bumper(.41,2.03,1,.74,1.84)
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
      tag(.654,2.016)
      for(const s of [-1,1]){
        trim.lens('headlamp',s*.533,.684,-2.02,.262,.137,-1)
        trim.lens('amber',s*.706,.684,-2.012,.056,.137,-1)
      }
      break
    case 'VAZ-2104':
      tag(.446,-2.069)
      flaps(.68,1.36)
      mirrors(.864,1.007,-.737,'plastic')
      lamps('Glass','headlamp',-1,-.0015,[0,.612])
      lamps('Glass','amber',-1,-.0015,[.612,1])
      break
    case 'Daewoo Nexia':
      tag(.637,2.108)
      tag(.411,-2.127)
      wipers(-.858,.921,.92)
      lamps('Glass','headlamp',-1,-.0015,[0,.62])
      lamps('Glass','amber',-1,-.0015,[.62,1])
      break
    case 'Skoda Octavia':
      tag(.698,2.155)
      break
    case 'ЗАЗ-1102 Таврія':
      tag(.453,-1.858)
      flaps(.69,1.48,.16,.2)
      exhaust(-.4,.2,1.69)
      box('void',0,.678,-1.831,.622,.104,.021)
      for(let i=0;i<4;i++)box('plastic',0,.64+.025*i,-1.845,.6,.009,.014,.003)
      box('chrome',0,.675,-1.855,.071,.043,.013,.005)
      // Corners were sampled on the body, whose two sides are not mirror images.
      for(const [lens,turn] of [
        [[[.41,.788,-1.708],[.693,.788,-1.665],[.693,.648,-1.735],[.4,.648,-1.77]],[[.702,.788,-1.655],[.733,.788,-1.606],[.733,.648,-1.665],[.702,.648,-1.727]]],
        [[[-.643,.785,-1.671],[-.37,.785,-1.709],[-.36,.648,-1.769],[-.643,.648,-1.738]],[[-.684,.785,-1.625],[-.652,.785,-1.665],[-.652,.648,-1.733],[-.684,.648,-1.684]]]
      ] as [Quad,Quad][]){
        trim.pane('void',lift(lens),-1,.05)
        trim.pane('headlamp',lift(lens,.005),-1)
        trim.pane('amber',lift(turn,.005),-1)
      }
      box('plastic',0,.867,1.825,1.13,.026,.035,.01)
      add(new T.BoxGeometry(.453,.022,.023).rotateZ(-.13).rotateX(-.74).translate(-.144,.953,1.734),'plastic')
      break
    case 'ВАЗ-2109':
      flaps(.6,1.64)
      aerial(-.42,1.272,-.12,.5)
      exhaust(.45,.21,1.87)
      box('chrome',-.42,.79,1.912,.13,.022,.01,.003)
      wipers(-.711,.894,.857)
      lamps('material_22','headlamp',-1,.004)
      lamps('HazardGlass','amber',-1,-.0015)
      for(const s of [-1,1]){
        trim.lens('fog',s*.467,.347,-2,.186,.066,-1)
        box('mirror',s*.791,.934,-.535,.133,.073,.006,.002)
      }
      break
    default:return
  }
  car.add(trim.mesh())
}
