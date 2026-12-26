import * as T from 'three'
import {destination,stops,type Spot,type Trip,type Side} from './summerTrip.ts'

// Props belong to this pair only. All dimensions and the flight use metres.
export function picnic(scene:T.Scene,ground:(x:number,z:number)=>number){
  const root=new T.Group()
  root.name='summer-picnic'
  scene.add(root)
  const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(.15,16,12)
  const materials=new Map<number,T.MeshStandardMaterial>()
  function paint(color:number){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color}))
    return materials.get(color)!
  }
  function group(){
    const g=new T.Group()
    root.add(g)
    return g
  }
  function box(g:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number){
    const part=new T.Mesh(cube,paint(color))
    part.scale.set(w,h,d);part.position.set(x,y,z)
    g.add(part)
    return part
  }
  const [x,z]=stops.sand.p
  const mat=group(),grill=group(),meal=group(),skewers=group(),heat=group()
  mat.position.set(x,ground(x,z)+.055,z)
  grill.position.set(x-1.55,ground(x-1.55,z),z)
  mat.add(meal);grill.add(skewers,heat)
  box(mat,0,0,0,2,.022,1.6,0xffe9bb)
  for(let i=-4;i<=4;i++)box(mat,i*.21,.012,0,.107,.005,1.6,0xe15c40)
  for(const sign of [-1,1]){
    box(mat,0,.017,.71*sign,2,.004,.06,0xab3423)
    box(mat,.66*sign,.04,.5,.34,.06,.38,0x268c8b)
    box(mat,.66*sign,.085,.5,.32,.04,.36,0xffd68a)
    box(meal,.39*sign,.047,0,.42,.04,.32,0xfffcef)
    for(let i=-1;i<=1;i++)box(meal,.39*sign+i*.09,.1,0,.073,.07,.21,i?0xce5924:0x85ab41)
    for(const t of [-1,1])box(grill,.35*sign,.33,.19*t,.037,.66,.037,0x383735)
  }
  box(grill,0,.67,0,.86,.19,.5,0x333335)
  for(let i=-3;i<=3;i++){
    const coals=box(heat,i*.11,.77,0,.095,.04,.41,0xf64d14)
    coals.material.emissive.setHex(0xd43608)
    box(skewers,i*.11,.84,0,.017,.016,.72,0xd5dacb)
    box(skewers,i*.11,.84,.38,.032,.035,.14,0x864829)
    for(let j=-1;j<=1;j++)box(skewers,i*.11,.84,j*.105,.085,.085,.09,[0xd45222,0x78a744,0xffc640][j+1])
  }
  // Cooler with an inset lid, handle and bottles on the corner of the rug.
  box(mat,.67,.17,-.47,.41,.31,.32,0x087d87)
  box(mat,.67,.345,-.47,.43,.055,.34,0xfff4db)
  box(mat,.67,.255,-.296,.14,.04,.025,0xf9bd49)
  for(const i of [-1,1]){
    box(mat,-.71+.074*i,.15,-.5,.11,.25,.11,i>0?0xcc562d:0x247869)
    box(mat,-.71+.074*i,.30,-.5,.05,.09,.05,0xf3d598)
    box(mat,-.71+.074*i,.17,-.5,.115,.08,.115,0xf9cc65)
    box(grill,.46*i,.715,0,.085,.025,.29,0x52392c)
  }
  const crates=[group(),group()]
  for(const g of crates){
    box(g,0,0,0,.42,.33,.34,0xc18e51)
    for(const y of [-.14,.14])box(g,0,y,0,.44,.04,.36,0x79532f)
    box(g,0,0,0,.08,.34,.35,0xf2cf80)
  }
  const ball=new T.Mesh(orb,paint(0xffac21))
  const stripe=new T.TorusGeometry(.147,.007,5,32)
  for(const a of [0,Math.PI/2]){
    const band=new T.Mesh(stripe,paint(0x243a42))
    band.rotation.y=a;ball.add(band)
  }
  root.add(ball)
  const goal=group()
  for(const s of [-1,1])box(goal,.16*s,0,0,.48,.105,.12,0xffbd36).rotation.z=s*.65
  // The grill and the striped rug use dozens of little pieces. Batch each
  // movable assembly separately so it only costs one draw while visible.
  const batches:T.InstancedMesh[]=[]
  function batch(g:T.Group,turned=false){
    const parts=g.children.filter((m):m is T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>=>m instanceof T.Mesh&&!(m instanceof T.InstancedMesh))
    const mesh=new T.InstancedMesh(cube,g===heat?paint(0xf64d14):paint(0xffffff),parts.length)
    parts.forEach((part,i)=>{
      if(g===skewers)part.rotation.z=turned?Math.PI/4:0
      part.updateMatrix()
      mesh.setMatrixAt(i,part.matrix)
      if(g!==heat)mesh.setColorAt(i,part.material.color)
    })
    if(!turned)g.remove(...parts)
    g.add(mesh)
    batches.push(mesh)
    return mesh
  }
  for(const g of [mat,grill,meal,heat,...crates,goal])batch(g)
  const cooked=batch(skewers,true),raw=batch(skewers)
  const start=new T.Vector3()
  let last=-1,began=0,flight=0,current=''
  function hand(v:T.Vector3,p:Spot,sign:number){
    v.set(p.x+.39*sign*Math.cos(p.yaw)+.27*Math.sin(p.yaw),p.y+1.05,p.z+.39*sign*Math.sin(p.yaw)-.27*Math.cos(p.yaw))
  }
  return {
    frame(t:Trip,side:Side,me:Spot,friend:Spot,walking:boolean,otherWalking:boolean,now:number){
      const [a,b]=t.steps
      const close=Math.hypot(me.x-x,me.z-z)<150
      mat.visible=close&&b>=4;grill.visible=close&&a>=4;heat.visible=a>=5&&b<6
      heat.scale.y=1+.015*Math.sin(now*.013)
      meal.visible=b>=6
      skewers.visible=b===5
      cooked.visible=a>=6;raw.visible=!cooked.visible
      const n=t.steps[side],stop=destination(n)
      if(current!==stop.name){
        current=stop.name
        const [u,v]=stop.p
        goal.position.set(u,ground(u,v)+3.6,v)
      }
      goal.visible=n<7
      goal.rotation.y=now*.0014
      for(let i=0;i<2;i++){
        const c=crates[i],p=i===side?me:friend
        c.visible=!t.trunk&&(i===side?walking:otherWalking)&&(t.steps[i]===1||t.steps[i]===3)
        if(c.visible){hand(c.position,p,-1);c.rotation.y=-p.yaw}
      }
      const mine=t.passes%2===side
      if(last!==t.passes){
        hand(start,mine?friend:me,1)
        began=now;flight=last<0?0:900
        last=t.passes
      }
      ball.visible=mine?walking:otherWalking
      hand(ball.position,mine?me:friend,1)
      if(flight&&now<began+flight){
        const k=Math.max(0,(now-began)/flight)
        ball.position.lerp(start,1-k)
        ball.position.y+=4.905*.81*k*(1-k)
        ball.rotation.x=k*2*Math.PI
      }
    },
    dispose(){
      root.removeFromParent()
      for(const batch of batches)batch.dispose()
      cube.dispose();orb.dispose();stripe.dispose()
      for(const m of materials.values())m.dispose()
    }
  }
}
