import type {Object3D} from 'three'

// Three recomposes the matrices of every object before every picture. A subtree
// that never moves needs that once. Call after it has its place in the scene.
// Showing, hiding and switching detail levels still work.
export function still(root:Object3D){
  root.updateWorldMatrix(true,true)
  root.traverse(o=>{o.matrixAutoUpdate=false})
}
