import * as T from 'three'

// A car of the garage may already stand on the street, steered and leaning,
// when something copies its shape. Read it the way it was built: at the
// origin, with straight wheels at rest height. The pose is back afterwards.
const origin=new T.Vector3()
const pivotName=/^Wheel(Front|Rear)(Left|Right)$/
// Whoever moves a wheel calls this first, so that its rest place stays known.
export function restOf(wheel:T.Object3D):T.Vector3{
  return wheel.userData.rest??=wheel.position.clone()
}
export function atRest<R>(car:T.Object3D,read:()=>R):R{
  const moved=[{node:car,rest:origin}]
  car.traverse(o=>{if(o!==car&&pivotName.test(o.name)&&o.userData.rest)moved.push({node:o,rest:o.userData.rest})})
  const poses=moved.map(({node})=>({position:node.position.clone(),rotation:node.rotation.clone()}))
  for(const {node,rest} of moved){
    node.position.copy(rest)
    node.rotation.set(0,0,0)
  }
  car.updateMatrixWorld(true)
  try{return read()}finally{
    moved.forEach(({node},i)=>{
      node.position.copy(poses[i].position)
      node.rotation.copy(poses[i].rotation)
    })
    car.updateMatrixWorld(true)
  }
}
