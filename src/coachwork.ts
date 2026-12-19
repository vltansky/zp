import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'

// Fit details in garage coordinates before the traffic snapshot. All the
// fixed trim on one body shares one draw, including both mirror housings.
export function coachwork(car:T.Group){
  const parts:T.BufferGeometry[]=[]
  const black=0x202226,alloy=0xc4c4ba,amber=0xe98525,lens=0xe9e4cf
  function add(g:T.BufferGeometry,color:number){
    const geo=g.index?g.toNonIndexed():g
    const c=new T.Color(color),values=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<values.length;i+=3)c.toArray(values,i)
    geo.setAttribute('color',new T.BufferAttribute(values,3))
    parts.push(geo)
  }
  function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0){
    add(new T.BoxGeometry(w,h,d).rotateX(a).translate(x,y,z),c)
  }
  function tag(y:number,z:number){
    const label=plate(fleetPlates[car.name as keyof typeof fleetPlates])
    label.position.set(0,y,z)
    if(z<0)label.rotation.y=Math.PI
    car.add(label)
    box(black,0,y,z-Math.sign(z)*.011,.514,.132,.016)
  }
  function mirrors(x:number,y:number,z:number,c:number){
    for(const s of [-1,1]){
      box(black,s*(x-.105),y-.033,z,.172,.034,.051)
      add(new RoundedBoxGeometry(.158,.097,.061,2,.024).rotateY(-s*.23).translate(x*s,y,z),c)
      add(new RoundedBoxGeometry(.135,.074,.009,1,.004).rotateY(-s*.23).translate((x-.008)*s,y,z+.031),0x91a3ab)
    }
  }
  function wipers(z:number,y:number,slope:number){
    for(const s of [-1,1]){
      const x=s*.285
      add(new T.BoxGeometry(.43,.014,.015).rotateZ(.074).rotateX(slope).translate(x,y,z),black)
      add(new T.BoxGeometry(.243,.015,.014).rotateZ(.34).rotateX(slope).translate(x-.036,y-.026,z-.039),black)
    }
  }
  // Rubber mud flaps hang behind the rear arches of the Soviet cars, leaning
  // back at the hem. Sizes are typical, not measured on these bodies.
  function flaps(x:number,z:number,w=.19,h=.25){
    for(const s of [-1,1])box(0x17181a,s*x,.065+h/2,z,w,h,.012,-.1)
  }
  // Whip aerial on a small base, raked backwards.
  function aerial(x:number,y:number,z:number,length:number){
    box(black,x,y+.006,z,.026,.018,.026)
    add(new T.CylinderGeometry(.0028,.0045,length,4,1,true).translate(0,length/2,0).rotateX(.3).translate(x,y,z),0x2b2c2e)
  }
  // Tailpipe with a sooted mouth under the rear valance.
  function exhaust(x:number,y:number,z:number){
    add(new T.CylinderGeometry(.024,.024,.14,8,1,true).rotateX(Math.PI/2).translate(x,y,z),0x403c38)
    add(new T.CircleGeometry(.022,8).translate(x,y,z+.05),0x0d0c0c)
  }
  switch(car.name){
    case 'VAZ-2101':
      flaps(.63,1.39,.17,.22)
      aerial(.62,.85,-1.02,.72)
      exhaust(.42,.2,1.85)
      mirrors(.812,.937,-.674,alloy)
      tag(.552,2.036)
      wipers(-.971,.943,.83)
      box(black,0,.622,-1.978,1.07,.218,.024)
      for(let i=0;i<7;i++)box(alloy,0,.529+i*.031,-1.995,1.07,.011,.016)
      box(0x8a1611,0,.631,-2.012,.064,.089,.024)
      for(const s of [-1,1]){
        for(const [r,z,c] of [[.115,-1.985,alloy],[.103,-2.006,black],[.093,-2.026,lens]])
          add(new T.CylinderGeometry(r,r,.035,32).rotateX(Math.PI/2).translate(s*.596,.63,z),c)
        box(amber,s*.607,.483,-1.991,.108,.043,.042)
        box(alloy,s*.765,.725,.035,.018,.017,2.63)
        for(const z of [.109,.928])box(alloy,s*.774,.791,z,.031,.033,.14)
        box(black,s*.516,.63,2.005,.263,.099,.035)
        box(0xb72412,s*.483,.63,2.026,.176,.077,.022)
        box(amber,s*.606,.63,2.026,.064,.077,.022)
      }
      break
    case 'VAZ-2107':
      tag(.42,-2.096)
      for(const s of [-1,1]){
        box(0x9f9b8c,s*.533,.684,-2.019,.264,.143,.025)
        box(amber,s*.706,.684,-2.007,.058,.146,.026)
        for(let i=0;i<14;i++)box(lens,s*(.415+.018*i),.684,-2.033,.006,.123,.005)
      }
      break
    case 'VAZ-2104':
      tag(.446,-2.069)
      flaps(.68,1.36)
      mirrors(.864,1.007,-.737,black)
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
      flaps(.69,1.48,.16,.2)
      exhaust(-.4,.2,1.69)
      box(alloy,.36,.735,1.812,.15,.022,.01,-.35)
      box(black,0,.678,-1.831,.622,.104,.021)
      for(let i=0;i<3;i++)box(0x535457,0,.643+.033*i,-1.845,.595,.009,.009)
      box(alloy,0,.675,-1.855,.071,.043,.013)
      box(black,0,.867,1.825,1.13,.026,.035)
      add(new T.BoxGeometry(.453,.022,.023).rotateZ(-.13).rotateX(-.74).translate(-.144,.953,1.734),black)
      break
    case 'ВАЗ-2109':
      flaps(.6,1.64)
      aerial(-.42,1.272,-.12,.5)
      exhaust(.45,.21,1.87)
      box(alloy,-.42,.79,1.912,.13,.022,.01)
      wipers(-.711,.894,.857)
      for(const s of [-1,1]){
        box(0xb7aba0,s*.467,.347,-1.999,.201,.061,.021)
        box(0x9daab1,s*.791,.934,-.535,.133,.073,.008)
      }
      break
    default:return
  }
  const trim=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.26}))
  trim.castShadow=trim.receiveShadow=true
  car.add(trim)
}
