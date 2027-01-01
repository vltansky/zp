import {Mesh} from 'three'
import {loadModel} from './models.ts'
import patrol from '../assets/patrol.glb'
import ambulance from '../assets/ambulance.glb'

// Both GLBs have -Z forward, Y up and four Wheel_* hubs for streetFleet.
export async function responseDetail(id:11|12){
  const {scene}=await loadModel(id===11?patrol:ambulance)
  scene.name=id===11?'Toyota Prius patrol':'Peugeot Boxer 103'
  // Fit the short van's existing 4.92 m lamp span and 2.50 m beacon.
  if(id===12)scene.scale.set(.95,.95,.91)
  scene.traverse(o=>{
    if(o instanceof Mesh)o.castShadow=!o.material.transparent
  })
  return scene
}
