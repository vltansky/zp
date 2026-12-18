import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {plate} from './carFinish.ts'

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
  function tag(text:string,y:number,z:number){
    const label=plate(text)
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
  switch(car.name){
    case 'VAZ-2101':
      mirrors(.812,.937,-.674,alloy)
      tag('AP  1983  AK',.552,2.036)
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
      tag('AP  7621  BA',.42,-2.096)
      for(const s of [-1,1]){
        box(0x9f9b8c,s*.533,.684,-2.019,.264,.143,.025)
        box(amber,s*.706,.684,-2.007,.058,.146,.026)
        for(let i=0;i<14;i++)box(lens,s*(.415+.018*i),.684,-2.033,.006,.123,.005)
      }
      break
    case 'VAZ-2104':
      tag('AP  4204  EK',.446,-2.069)
      mirrors(.864,1.007,-.737,black)
      break
    case 'Daewoo Nexia':
      tag('AP  7215  CO',.637,2.108)
      tag('AP  7215  CO',.411,-2.127)
      wipers(-.858,.921,.92)
      break
    case 'Skoda Octavia':
      tag('AP  5284  CE',.698,2.155)
      break
    case 'ЗАЗ-1102 Таврія':
      tag('AP  1102  AT',.453,-1.858)
      box(black,0,.678,-1.831,.622,.104,.021)
      for(let i=0;i<3;i++)box(0x535457,0,.643+.033*i,-1.845,.595,.009,.009)
      box(alloy,0,.675,-1.855,.071,.043,.013)
      box(black,0,.867,1.825,1.13,.026,.035)
      add(new T.BoxGeometry(.453,.022,.023).rotateZ(-.13).rotateX(-.74).translate(-.144,.953,1.734),black)
      break
    case 'ВАЗ-2109':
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
