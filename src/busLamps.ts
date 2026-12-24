import * as T from 'three'
import {Fittings,fittingMaterial,lampFace,type FinishName} from './carFittings.ts'
import type {BodyName} from './busBody.ts'
import type {Pool,Stage} from './busFleet.ts'

type Colour=readonly [number,number,number]
// Lamps in the donor trim, told apart by their linear vertex colour.
type Lamp={look:FinishName;forward:1|-1;colour:Colour;glow?:boolean;band?:readonly [number,number]}
const red:Colour=[.47,.01,.01],amber:Colour=[.78,.24,.02],clear:Colour=[.5,.54,.58]
const donors:Record<BodyName,readonly Lamp[]>={
  Bogdan:[
    {look:'amber',forward:1,colour:amber},
    {look:'red',forward:-1,colour:red,glow:true},
    {look:'white',forward:-1,colour:[.65,.58,.38]},
    {look:'amber',forward:-1,colour:amber}
  ],
  Sprinter:[
    {look:'headlamp',forward:1,colour:clear,glow:true,band:[.56,.76]},
    {look:'red',forward:-1,colour:[.36,.01,.01],glow:true},
    {look:'white',forward:-1,colour:clear}
  ],
  Ruta:[
    {look:'headlamp',forward:1,colour:[.72,.72,.57],glow:true},
    {look:'amber',forward:1,colour:amber},
    {look:'red',forward:-1,colour:red,glow:true},
    {look:'white',forward:-1,colour:[.78,.62,.54]},
    {look:'amber',forward:-1,colour:amber}
  ]
}
// Twin round headlamps of the Bogdan: |z| of each, then x, y and radius.
const twins=[.573,.779],twinX=3.672,twinY=.616,twinR=.073

// The faces of one lamp colour at one end of the body, turned to face +Z.
function faces(trim:T.BufferGeometry,{forward,colour}:Lamp){
  const g=trim.index?trim.toNonIndexed():trim,p=g.attributes.position,c=g.attributes.color,out:number[]=[]
  for(let i=0;i<p.count;i+=3){
    if(p.getX(i)*forward<2.3||p.getY(i)>1.5)continue
    if(Math.abs(c.getX(i)-colour[0])+Math.abs(c.getY(i)-colour[1])+Math.abs(c.getZ(i)-colour[2])>.03)continue
    for(let j=i;j<i+3;j++)out.push(-p.getZ(j),p.getY(j),p.getX(j))
  }
  if(!out.length)throw new Error('Missing lamp faces')
  return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(out,3))
}

export function lampSet(trim:T.BufferGeometry,name:BodyName){
  const f=new Fittings(),glows={head:new Fittings(),tail:new Fittings()}
  for(const lamp of donors[name]){
    const source=faces(trim,lamp)
    f.add(lampFace(source,lamp.forward,-.003),lamp.look)
    if(lamp.glow)glows[lamp.forward>0?'head':'tail'].add(lampFace(source,lamp.forward,-.006,lamp.band),'white')
  }
  if(name==='Bogdan')for(const side of [-1,1])for(const z of twins){
    f.round(side*z,twinY,twinX,twinR,1)
    glows.head.add(new T.CircleGeometry(twinR,24).translate(side*z,twinY,twinX+.018),'white')
  }
  const glow=(g:Fittings)=>{
    const out=g.sideways()
    out.deleteAttribute('color');out.deleteAttribute('finish')
    return out
  }
  return {lenses:f.sideways(),head:glow(glows.head),tail:glow(glows.tail)}
}

export function busLamps(buses:T.Group,pool:Pool,stage:Stage){
  const lit=new T.MeshBasicMaterial({side:T.DoubleSide}),white=new T.Color(),tint=new T.Color()
  const sets=new Map((Object.keys(donors) as BodyName[]).map(name=>{
    const {lenses,head,tail}=lampSet((buses.getObjectByName(name+'_trim') as T.Mesh).geometry,name)
    return [name,{lenses:pool(lenses,fittingMaterial(),1,false),head:pool(head,lit,1,false),tail:pool(tail,lit,1,false)}]
  }))
  return (name:BodyName,pose:T.Matrix4,near:boolean,night:number,braking:boolean)=>{
    const set=sets.get(name)!
    if(near)stage(set.lenses,pose,white)
    if(night>.03)stage(set.head,pose,tint.setHex(0xffe8b4))
    if(braking||night>.03)stage(set.tail,pose,tint.setHex(braking?0xff2714:0x992519))
  }
}
