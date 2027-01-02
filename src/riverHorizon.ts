import {skyGlow} from './newYear/skyGlow.ts'
import {crossingSkyline} from './crossingSkyline.ts'
import {farView} from './wetness.ts'
import {resumeLater} from './startupWork.ts'
import {patientImage} from './retry.ts'
import {permanentGranite} from './outcrops.ts'
import * as T from 'three'
import {distantWoods} from './distantWoods.ts'
import {riverLight,riverSun,riverSunColor,bankAngles,syncRiverSun} from './riverWater.ts'
import raster from '../assets/horizon.webp'
import {aerial} from './aerial.ts'
import {farLamps} from './farLamplight.ts'
import {bankProfile,coastWeight,downsampleHorizon,projectGranite,reachGrid} from './horizonGrid.ts'
import {device} from './deviceProfile.ts'
import type {World} from './geography.ts'
import {town} from './towns.ts'
import {townHorizon} from './townHorizon.ts'
import {worksSkyline} from './works/skyline.ts'
import {skylineWalls} from './riverSkyline.ts'
import {buildingHooks} from './places/registry.ts'
import {distantFragment,distantVertex,blocksVertex,blocksFragment} from './horizonShader.ts'
import type {Atmosphere} from './light.ts'

export const preloadHorizon=()=>town?undefined:patientImage(raster)

async function homeHorizon(world:World,ready?:Promise<HTMLImageElement>){
  const [left,top,right,bottom]=world.city.bounds
  const image=await (ready??patientImage(raster))
  const {width,height}=image
  if(width!==Math.ceil((right-left)/10)||height!==Math.ceil((bottom-top)/10))
    throw Error('Rebuild horizon.webp for current map bounds')
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')!
  ctx.drawImage(image,0,0)
  const rawPixels=new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer)
  // The survey is 2635 px wide. Give its canvas back now, not at a later GC.
  canvas.width=canvas.height=0
  projectGranite(rawPixels,width,height,left,top,world.cells.values())
  // Handhelds halve the 10 m distant survey to 20 m (1318x968), freeing ~15 MB
  // GPU VRAM and ~15 MB JS heap while keeping water/land channels unblended.
  const step=device.mobile?2:1
  const sampled=step>1?downsampleHorizon(rawPixels,width,height,step):{pixels:rawPixels,width,height}
  return {...sampled,cell:10*step}
}

export async function riverHorizon(world:World,background=false,ready?:Promise<HTMLImageElement>){
  const {bounds}=world.city
  const [left,top]=bounds
  const {pixels,width:fw,height:fh,cell}=town?townHorizon(world):await homeHorizon(world,ready)
  const field=new T.DataTexture(pixels,fw,fh)
  field.magFilter=field.minFilter=T.LinearFilter
  field.needsUpdate=true
  let lastX=Infinity,lastZ=Infinity
  const fallbackLut=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1,T.RGBAFormat,T.UnsignedByteType)
  fallbackLut.needsUpdate=true
  const uniforms={
    ...farLamps,
    bankAngles,
    riverSun,
    ...skyGlow,riverSunColor,
    sunVector:{value:new T.Vector3()},
    atmosphereLut:{value:fallbackLut},
    field:{value:field},aerial:{value:aerial},
    region:{value:new T.Vector4(left,top,fw*cell,fh*cell)},
    strength:{value:0},haze:{value:new T.Color()},daylight:{value:1},rain:{value:0},
    bearing:{value:0},arc:{value:1},aloft:{value:0},seconds:{value:0},edge:{value:475}
  }
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:distantVertex,fragmentShader:distantFragment,
    transparent:true,side:T.DoubleSide
  })
  material.forceSinglePass=true
  const grids=new Map<number,T.BufferGeometry>()
  function geometry(quality:number){
    const existing=grids.get(quality)
    if(existing)return existing
    const {positions,indices}=reachGrid(quality)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(positions,3))
    g.setIndex(new T.BufferAttribute(indices,1))
    grids.set(quality,g)
    return g
  }
  const mesh=new T.Mesh(geometry(0),material)
  mesh.name='distant-shore'
  // The vertices are angle and range pairs. Their CPU bounds are meaningless.
  // Draw behind glass and foliage, leaving the opaque street depth untouched.
  mesh.frustumCulled=false
  mesh.renderOrder=-200
  mesh.visible=false
  // Share the terrain uniforms so weather and page hand-off stay in sync.
  if(background)await resumeLater()
  const walls=skylineWalls(world.city.buildings,world.height,buildingHooks)
  const blocks=new T.BufferGeometry()
  blocks.setAttribute('position',new T.BufferAttribute(walls.positions,3))
  blocks.setAttribute('grid',new T.BufferAttribute(walls.grid,4))
  blocks.setAttribute('tint',new T.BufferAttribute(walls.tint,4))
  const active=new Uint32Array(walls.indices.length)
  const index=new T.BufferAttribute(active,1).setUsage(T.DynamicDrawUsage)
  blocks.setIndex(index)
  blocks.setDrawRange(0,0)
  // Inland streets need the same distant ground as the skyline. Otherwise
  // the sky shows through below the walls where streamed road tiles end.
  const silhouette=new T.ShaderMaterial({
    uniforms,vertexShader:blocksVertex,fragmentShader:blocksFragment,
    transparent:true,side:T.DoubleSide
  })
  silhouette.forceSinglePass=true
  const towers=new T.Mesh(blocks,silhouette)
  towers.name='distant-skyline'
  towers.renderOrder=-199
  towers.frustumCulled=false
  const coast={value:0}
  if(background)await resumeLater()
  const woods=distantWoods(world.city.trees?.woodland,{...uniforms,strength:coast})
  mesh.add(woods.mesh)
  if(background)await resumeLater()
  const crossings=crossingSkyline(world,uniforms)
  const works=worksSkyline(world,uniforms)
  const group=new T.Group()
  group.name='distant-horizon'
  group.add(mesh,towers,crossings.group,works.mesh,permanentGranite(world))
  group.updateMatrixWorld(true)
  group.traverse(o=>{
    o.matrixAutoUpdate=false
    o.matrixWorldAutoUpdate=false
  })
  group.updateMatrixWorld=function(force?:boolean){
    if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
  }
  const direction=new T.Vector3()
  const edgeByQuality=[315,475,640] as const
  // `covered` hides the tall blocks while aerialCity.ts draws every building.
  function frame(camera:T.PerspectiveCamera,sky:Atmosphere,seconds:number,covered=false){
    const {x,z}=camera.position
    const fog=sky.scene.fog as T.FogExp2
    const strength=coastWeight(pixels,fw,fh,x-left,z-top,cell)
    const clear=farView(sky.weather)
    mesh.visible=clear
    towers.visible=clear&&!covered
    if(towers.visible){
      const count=walls.select(x,z,active)
      if(count!==undefined){
        blocks.setDrawRange(0,count)
        index.clearUpdateRanges()
        if(count){
          index.addUpdateRange(0,count)
          index.needsUpdate=true
        }
      }
    }
    uniforms.strength.value=clear?1:0
    const nearShore=clear&&strength>.002
    woods.mesh.visible=nearShore
    coast.value=nearShore?strength:0
    sky.shoreHaze(coast.value)
    // Preserve contrast along the open reach from the dam to the headland.
    if(nearShore){
      const view=1-T.MathUtils.smoothstep(Math.hypot(x+2300,z+1780),900,1170)
      fog.density=T.MathUtils.lerp(fog.density,Math.min(fog.density,.00039),view*strength)
    }
    const light=riverLight.value
    light[0]=coast.value
    light[2]=sky.light
    light[3]=sky.weather==='Overcast'?1:0
    syncRiverSun(sky.dir,sky.sun.color,sky.light,sky.weather)
    uniforms.edge.value=edgeByQuality[sky.quality]
    uniforms.daylight.value=sky.light
    uniforms.sunVector.value.copy(sky.dir)
    uniforms.atmosphereLut.value=sky.atmosphereLut
    uniforms.haze.value.copy(fog.color)
    uniforms.rain.value=sky.weather==='Overcast'?1:0
    crossings.frame(camera,clear)
    works.frame(camera,clear)
    if(!mesh.visible)return
    // The 10 m (20 m mobile) survey changes slowly; inland views see only distant
    // banks (>1 km) so a coarser stride keeps the reflection identical at a fraction of the raymarches.
    const stride=nearShore?(device.mobile?10:4):32
    if((x-lastX)**2+(z-lastZ)**2>stride*stride){
      bankProfile(pixels,fw,fh,x-left,z-top,bankAngles.value,cell)
      lastX=x;lastZ=z
    }
    light[1]=seconds
    const q=sky.reduced||!nearShore?0:sky.quality
    mesh.geometry=geometry(q)
    camera.getWorldDirection(direction)
    uniforms.bearing.value=Math.atan2(direction.x,-direction.z)
    uniforms.arc.value=Math.min(Math.PI,Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)+Math.abs(direction.y)*1.2+.12)
    uniforms.seconds.value=seconds
    uniforms.aloft.value=sky.aloft
    if(nearShore)woods.frame(x,z,uniforms.bearing.value,uniforms.arc.value,uniforms.edge.value)
  }
  return {mesh:group,frame,uniforms}
}
