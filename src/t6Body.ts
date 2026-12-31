import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Fittings,type Finish} from './carFittings.ts'
import {tramDoors} from './trams.ts'

// The two local T6B5 liveries in docs/trams.md. The same bogies, couplers,
// boarding points and roof contact as the T3 keep the simulation unchanged.
export function t6Body(){
  const f=new Fittings(),panes:T.BufferGeometry[]=[]
  const paint=(c:number):Finish=>[c,.38,.12,1,0]
  const base=paint(0xe2d9c6),belt=paint(0xa73c43)
  const win=(x:number,y:number,z:number,w:number,h:number,yaw=0)=>{
    panes.push(new T.PlaneGeometry(w,h).rotateY(yaw).translate(x,y,z))
  }
  f.box('bumper',0,.74,0,13.72,.21,1.88)
  f.box(base,0,2.99,0,13.35,.13,2.49)
  f.box('silver',-2.4,3.106,0,2.46,.14,1.33)
  f.box('bumper',-2.4,3.18,0,2.25,.015,1.15)
  for(let i=-4;i<=4;i++)f.box('steel',-2.4+i*.25,3.21,0,.043,.063,1.19)
  for(const s of [-1,1]){
    // Recess the skirt at both bogies. Right side has four folding
    // leaves per opening, each with dark rubber edges and split panes.
    const z=s*1.225
    const bay=(a:number,b:number,n:number)=>{
      const w=(b-a)/n
      f.box(belt,(a+b)/2,1.13,z,b-a,.62,.045)
      f.box(base,(a+b)/2,1.51,z,b-a,.14,.045)
      f.box(base,(a+b)/2,2.805,z,b-a,.245,.045)
      for(let i=0;i<n;i++){
        const x=a+(i+.5)*w
        win(x,2.13,z,w-.07,1.12,s<0?Math.PI:0)
        for(const k of [-1,1]){
          f.box(base,x+k*(w/2-.023),2.13,z,.046,1.11,.043)
          f.box('rubber',x+k*(w/2-.06),2.13,z,.029,1.11,.041)
          f.box('rubber',x,2.13+k*.54,z,w-.1,.032,.041)
        }
        f.box('rubber',x,2.37,z,w-.1,.03,.043)
      }
    }
    if(s<0)bay(-6.63,6.63,10)
    else{
      bay(-6.63,-5.8,1);bay(-4.6,-.6,3);bay(.6,4.6,3);bay(5.8,6.63,1)
      for(const x of tramDoors){
        f.box(base,x,2.73,z,1.2,.39,.045)
        f.box('steel',x,.52,z,1.2,.047,.046)
        for(let i=0;i<4;i++){
          const dx=x+(i-1.5)*.3
          for(const k of [-1,1])f.box(base,dx+k*.123,1.54,z,.05,2,.04)
          f.box('rubber',dx+.149,1.54,z,.012,2,.04)
          for(const y of [.68,1.51,2.46])f.box(base,dx,y,z,.2,y<1?.28:.15,.04)
          win(dx,1.58,z,.2,1.61)
        }
      }
    }
    for(const k of [-1,1]){
      f.box(base,k*5.54,.661,z,2.18,.318,.04)
      for(let i=-2;i<=2;i++)f.box('bumper',k*3.89,1.12+i*.034,s*1.249,.31,.016,.009)
    }
    f.box(base,0,.661,z,3.92,.318,.04)
    // Flat screen, boxed header and bevels on both ends.
    const x=s*6.89
    f.box(belt,x,1.13,0,.04,.62,2.02)
    f.box(base,x,1.51,0,.04,.14,2.02)
    f.box(base,x,2.8,0,.04,.25,2.02)
    f.box(base,s*6.77,2.99,0,.285,.13,2.04)
    f.box(base,s*6.92,.79,0,.14,.12,2.06)
    f.box('rubber',s*6.8,.584,0,.14,.305,1.87)
    f.box('pipe',s*6.971,.824,0,.08,.263,.135)
    f.box('steel',s*6.95,3.004,0,.081,.053,2.08)
    f.box('pipe',s*6.98,.54,0,.51,.105,.118)
    f.box('bumper',s*7.24,.54,0,.12,.18,.22)
    win(x,2.13,0,2,1.115,s*Math.PI/2)
    for(const k of [-1,1]){
      f.box('rubber',x,2.13,k*.977,.048,1.11,.055)
      f.box('rubber',x,2.13+k*.54,0,.048,.034,1.98)
      const cut=(look:Finish,y:number,h:number)=>f.add(new T.BoxGeometry(.37,h,.044)
        .rotateY(s*k*.72).translate(s*6.76,y,k*1.115),look)
      cut(base,.661,.318);cut(belt,1.13,.62);cut(base,2.25,1.62)
      f.box('amber',s*6.703,1.08,k*1.184,.076,.14,.036)
    }
    f.box('plastic',6.56,1.86,s*1.28,.045,.045,.27)
    f.box('bumper',6.56,1.99,s*1.375,.06,.26,.115)
    f.box('mirror',6.525,1.99,s*1.375,.015,.226,.09)
    f.add(new T.CylinderGeometry(.113,.113,.019,20).rotateZ(Math.PI/2)
      .translate(6.921,1.08,s*.66),'rubber')
    f.add(new T.BoxGeometry(.017,.021,.77).rotateX(s*.78).translate(6.93,1.869,s*.57),'plastic')
  }
  // The blue band on 423 dips to a point above the fleet number.
  const point=new T.BufferGeometry().setIndex([0,1,2])
  point.setAttribute('position',new T.Float32BufferAttribute([6.912,1.44,-1,6.912,1.305,0,6.912,1.44,1],3))
  point.computeVertexNormals()
  f.add(point,belt)
  // Only the paint changes for car 423. Share positions, normals and
  // surface finishes between liveries but keep per-instance wear separate.
  const body=f.geometry(),blue=new T.BufferGeometry().setIndex(body.index)
  for(const [name,a] of Object.entries(body.attributes))blue.setAttribute(name,a)
  const rgb=body.attributes.color.clone()
  for(const [old,next] of [[base[0],0x184379],[belt[0],0xecebe7]]){
    const a=new T.Color(old),b=new T.Color(next)
    for(let i=0;i<rgb.count;i++)if(rgb.getX(i)===Math.fround(a.r)&&rgb.getY(i)===Math.fround(a.g)&&rgb.getZ(i)===Math.fround(a.b))
      rgb.setXYZ(i,b.r,b.g,b.b)
  }
  const tip=new T.Color(0x184379)
  for(let i=rgb.count-3;i<rgb.count;i++)rgb.setXYZ(i,tip.r,tip.g,tip.b)
  blue.setAttribute('color',rgb)
  return {body,blue,glass:mergeGeometries(panes)}
}
