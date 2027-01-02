import {refreshPanes} from './carPaint.ts'
import {registerPane,untuned} from './tuningFinish.ts'
import {ownerParts} from './periodAccessories.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {coat} from './carFinish.ts'
import {paneTint} from './cabinDash.ts'
import {lightBody} from './bounceLight.ts'
import type {Riders} from './seated.ts'

// Passengers borrow the figure and the clothes of the seated driver.
let figure:{shape:T.BufferGeometry;cloth:T.Material}|undefined
// Sideways and backwards from the driver's own seat, by place. The front
// seat first, then the bench behind it.
export const carSeats=[[.64,0],[0,.73],[.64,.73],[.32,.75]] as const
const filled=new WeakMap<T.Object3D,{people:T.Mesh[];shown:string}>()
// Seat other players in a car. Meshes appear with the first passenger.
export function fillSeats(car:T.Object3D,taken:readonly number[]){
  let set=filled.get(car)
  if(!set&&(!taken.length||!figure))return
  if(!set){
    const driver=car.children.find(o=>o.name==='Seated driver')
    if(!driver)return
    const people=carSeats.map(([side,back])=>{
      const m=new T.Mesh(figure!.shape,figure!.cloth)
      m.name='Seated passenger';m.rotation.copy(driver.rotation);m.scale.copy(driver.scale)
      m.position.copy(driver.position);m.position.x+=side;m.position.z+=back
      return m
    })
    car.add(...people)
    filled.set(car,set={people,shown:'?'})
  }
  const shown=taken.join()
  if(set.shown===shown)return
  set.shown=shown
  for(const [i,m] of set.people.entries())m.visible=taken.includes(i+1)
}

// A driver can switch cameras before pedestrians finish loading.
// Clone each pane once, whichever arrives first.
const glazing=new WeakMap<T.Group,T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]>()
export function playerGlass(body:T.Group){
  const ready=glazing.get(body)
  if(ready)return ready
  const panes:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
  body.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material
    if(!['Windows','material_23','Glass'].includes(m.name))return
    if(m.name==='Glass'&&o.geometry.boundingBox.max.y<.8)return
    const outside=untuned(m)
    const pane=o.material=outside.clone()
    registerPane(body,pane,outside)
    coat(pane,'glass')
    if(body.name==='ВАЗ-2109'||body.name==='Daewoo Nexia')pane.defines={...pane.defines,REAR_FILM:1}
    pane.transparent=true
    pane.opacity=paneTint
    pane.side=T.DoubleSide
    pane.depthWrite=true
    o.renderOrder=1
    panes.push(o)
  })
  glazing.set(body,panes)
  refreshPanes(body)
  return panes
}

// Only the upper body is visible over the dashboard. Keep shoes and
// shins above the floor pan without changing the shared bus and tram rider.
export function carOccupant(g:T.BufferGeometry){
  const made=g.clone(),pos=made.getAttribute('position')
  for(let i=0;i<pos.count;i++)pos.setY(i,Math.max(-.21,pos.getY(i)))
  return made
}

// The fleet and parked instances already hold their own references.
// Only the player needs a transparent cabin and a seated driver.
export function fitDriver(choices:T.Group[],{driver,forward}:Pick<Riders,'driver'|'forward'>){
  const cloth=new T.MeshStandardMaterial({color:0x292b2f,roughness:.85})
  const occupant=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,color:0x999b9e})
  const trim=new T.MeshStandardMaterial({color:0x6d675d,roughness:.94,side:T.BackSide})
  for(const m of [cloth,occupant,trim])lightBody(m,'cabin')
  const parts:T.BufferGeometry[]=[],dashParts:T.BufferGeometry[]=[],low:T.BufferGeometry[]=[]
  // Bake fabric and headrest post colours into one draw per seat set.
  function tint(g:T.BufferGeometry,hex=0x393c40){
    const rgb=new T.Color(hex),colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
    return g.setAttribute('color',new T.BufferAttribute(colors,3))
  }
  for(const x of [-.32,.32]){
    // Sculpt the shoulders and flank the recessed centre with padded wings.
    const back=new RoundedBoxGeometry(.478,.47,.112,3,.05)
    const pos=back.attributes.position
    for(let i=0;i<pos.count;i++){
      const shoulder=T.MathUtils.smoothstep(pos.getY(i),.06,.235)
      pos.setX(i,pos.getX(i)*(1-.18*shoulder))
    }
    back.computeVertexNormals()
    back.rotateX(.17).translate(x,.712,.213)
    parts.push(back,new RoundedBoxGeometry(.255,.142,.108,3,.047).rotateX(.1).translate(x,1.045,.26))
    for(const side of [-1,1]){
      parts.push(tint(new T.CylinderGeometry(.007,.007,.068,8).translate(x+.075*side,.96,.254).toNonIndexed(),0xafb2b3),
        new RoundedBoxGeometry(.081,.374,.112,2,.039).rotateX(.17).translate(x+.182*side,.694,.167))
    }
    for(let row=0;row<6;row++)parts.push(tint(new RoundedBoxGeometry(.292,.053,.028,1,.013)
      .translate(0,row*.055-.145,-.056).rotateX(.17).translate(x,.712,.213),0x66615b))
    // The 965 has low seats without head rests, and its rear bench sits
    // between the wheel arches right in front of the engine.
    low.push(back.clone())
  }
  low.push(new RoundedBoxGeometry(1.06,.30,.13,2,.06).translate(0,.72,.86),
    new RoundedBoxGeometry(1.06,.05,.26,1,.02).translate(0,.80,1.02),
    new RoundedBoxGeometry(1.13,.068,1.13,1,.021).translate(0,.474,-.065))
  parts.push(new RoundedBoxGeometry(1.14,.33,.155,2,.065).translate(0,.678,.946))
  dashParts.push(new RoundedBoxGeometry(1.135,.18,.262,1,.041).translate(0,.754,-.55))
  dashParts.push(new T.TorusGeometry(.153,.017,8,30).rotateX(-.42).translate(-.32,.792,-.298).toNonIndexed())
  parts.push(new RoundedBoxGeometry(1.12,.055,.636,1,.02).translate(0,.763,1.326))
  parts.push(new RoundedBoxGeometry(1.12,.342,.056,1,.024).translate(0,.579,1.605))
  parts.push(new RoundedBoxGeometry(1.13,.068,1.62,1,.021).translate(0,.474,.18))
  // Apart from the seats: the cabin view swaps this plain dash for a detailed one.
  for(const g of [...parts,...low])if(!g.attributes.color)tint(g)
  const seats=mergeGeometries(parts),lowSeats=mergeGeometries(low),dash=mergeGeometries(dashParts)
  // One mesh per seat set. Catch light on the posts and ribbed upholstery
  // without adding material groups to the street or mirror passes.
  const upholstery=new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
  lightBody(upholstery,'cabin')
  const seated=carOccupant(driver)
  figure={shape:carOccupant(forward),cloth:occupant}
  for(const [index,body] of choices.entries()){
    // Our own bodies show their metal from within.
    const own=!!body.userData.own,small=body.name==='ЗАЗ-965 Запорожець'
    playerGlass(body)
    for(const {mesh,player} of ownerParts(body.name))if(player)body.add(mesh)
    if(own){
      // The shell is one-sided, so give the cabin its trim from within.
      const shell=body.children.find((o):o is T.Mesh<T.BufferGeometry,T.Material>=>o instanceof T.Mesh&&o.material.name==='ZAZ enamel')
      if(shell){
        // By default only faces turned from the sun cast, and there is no far
        // side under the bonnet: light came through it.
        shell.material.shadowSide=T.DoubleSide
        // Looked after, unlike most of the street: the lacquer still shines.
        shell.material.defines={...shell.material.defines,CAR_AGE:'.1'}
        shell.material.needsUpdate=true
        const lining=new T.Mesh(shell.geometry,trim)
        lining.name='Lining'
        body.add(lining)
        // Boot walls hide the backs of the tail lamps. The floor and the bars
        // behind the bumpers cast the shadow in place of the 28,000 triangles
        // of trim, which would be drawn once more into the shadow map.
        const boxes=[-.645,.645].map(x=>new T.BoxGeometry(.13,.28,.03).translate(small?x*.8:x,.64,small?1.36:1.56))
        boxes.push(new T.BoxGeometry(small?1.22:1.34,.03,small?1.26:1.46).translate(0,.30,small?-.14:0),new T.BoxGeometry(small?.7:.8,.03,small?2.8:3.1).translate(0,.31,0))
        for(const z of small?[-1.52,1.50]:[-1.69,1.66])boxes.push(new T.BoxGeometry(small?1:1.2,.14,.06).translate(0,.45,z))
        const frame=new T.Mesh(mergeGeometries(boxes),cloth)
        frame.name='Frame'
        frame.castShadow=true
        body.add(frame)
        for(const o of body.children)if(o.name==='Fittings')o.castShadow=false
      }
    }
    const passenger=new T.Mesh(seated,occupant)
    passenger.rotation.y=Math.PI/2
    passenger.scale.setScalar(.85)
    passenger.position.set(-.32,small?.565:own?.593:index===0?.568:.506,.047)
    passenger.name='Seated driver'
    body.add(passenger)
    if(index!==0){
      const seatsMesh=new T.Mesh(small?lowSeats:seats,upholstery)
      const dashMesh=new T.Mesh(dash,cloth)
      dashMesh.name='Plain dash';seatsMesh.name='Plain seats'
      if(own)seatsMesh.position.y=dashMesh.position.y=small?.05:.08
      body.add(seatsMesh,dashMesh)
    }
  }
}
