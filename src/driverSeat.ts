import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {coat} from './carFinish.ts'
import {paneTint} from './cabinDash.ts'

// The fleet and parked instances already hold their own references.
// Only the player needs a transparent cabin and a seated driver.
export function fitDriver(choices:T.Group[],driver:T.BufferGeometry){
  const cloth=new T.MeshStandardMaterial({color:0x292b2f,roughness:.85})
  const occupant=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,color:0x999b9e})
  const parts:T.BufferGeometry[]=[],dashParts:T.BufferGeometry[]=[]
  for(const x of [-.32,.32]){
    parts.push(new RoundedBoxGeometry(.482,.49,.113,2,.045).rotateX(.17).translate(x,.72,.213))
    parts.push(new RoundedBoxGeometry(.25,.185,.116,2,.04).translate(x,1.006,.265))
  }
  parts.push(new RoundedBoxGeometry(1.14,.33,.155,2,.065).translate(0,.678,.946))
  dashParts.push(new RoundedBoxGeometry(1.135,.18,.262,1,.041).translate(0,.754,-.55))
  dashParts.push(new T.TorusGeometry(.153,.017,8,30).rotateX(-.42).translate(-.32,.792,-.298).toNonIndexed())
  parts.push(new RoundedBoxGeometry(1.12,.055,.636,1,.02).translate(0,.763,1.326))
  parts.push(new RoundedBoxGeometry(1.12,.342,.056,1,.024).translate(0,.579,1.605))
  parts.push(new RoundedBoxGeometry(1.13,.068,1.62,1,.021).translate(0,.474,.18))
  // Apart from the seats: the cabin view swaps this plain dash for a detailed one.
  const seats=mergeGeometries(parts),dash=mergeGeometries(dashParts)
  // Only the upper body is visible over the dashboard. Keep shoes and
  // shins within the floor pan instead of protruding under the car.
  const seated=driver.clone(),pos=seated.getAttribute('position')
  for(let i=0;i<pos.count;i++)pos.setY(i,Math.max(-.21,pos.getY(i)))
  for(const [index,body] of choices.entries()){
    const zaz=index===2
    body.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const m=o.material
      if(!['Windows','material_23','Glass','Material.001'].includes(m.name))return
      if(m.name==='Glass'&&o.geometry.boundingBox.max.y<.8)return
      const pane=o.material=m.clone()
      coat(pane,zaz?'tavria':'glass')
      pane.transparent=true
      pane.opacity=zaz?1:paneTint
      pane.side=T.DoubleSide
      pane.depthWrite=true
      o.renderOrder=1
    })
    const passenger=new T.Mesh(seated,occupant)
    passenger.rotation.y=Math.PI/2
    passenger.scale.setScalar(.85)
    passenger.position.set(-.32,zaz?.593:index===0?.568:.506,.047)
    passenger.name='Seated driver'
    body.add(passenger)
    if(index!==0){
      const seatsMesh=new T.Mesh(seats,cloth)
      const dashMesh=new T.Mesh(dash,cloth)
      dashMesh.name='Plain dash';seatsMesh.name='Plain seats'
      if(zaz)seatsMesh.position.y=dashMesh.position.y=.08
      body.add(seatsMesh,dashMesh)
    }
  }
}
