import * as T from 'three'
import {device} from './deviceProfile.ts'
import {SmoothScreen} from './smoothScreen.ts'

// The phone's screen belongs to the street until the first city frame.
// A warmup can yield with the HDR target bound. Never render the street
// into it or leave the next city batch using the starter's lighting.
export function streetRenderer(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,hud:HTMLElement,lost:()=>boolean,detailed=false){
  const canvas=renderer.domElement,textureSize=renderer.capabilities.maxTextureSize
  const screen=new SmoothScreen(renderer,device.antialias)
  let cover:CanvasRenderingContext2D|null=null
  function draw(){
    const target=renderer.getRenderTarget(),tone=renderer.toneMapping,exposure=renderer.toneMappingExposure
    const shadows=renderer.shadowMap.enabled,limit=renderer.capabilities.maxTextureSize
    try{
      renderer.setRenderTarget(null)
      if(!detailed){
        renderer.toneMapping=T.NoToneMapping
        renderer.toneMappingExposure=1
        renderer.shadowMap.enabled=false
      }
      renderer.capabilities.maxTextureSize=textureSize
      screen.render(scene,camera)
      if(cover){
        if(cover.canvas.width!==canvas.width)cover.canvas.width=canvas.width
        if(cover.canvas.height!==canvas.height)cover.canvas.height=canvas.height
        cover.drawImage(canvas,0,0)
      }
    }finally{
      renderer.capabilities.maxTextureSize=limit
      renderer.shadowMap.enabled=shadows
      renderer.toneMapping=tone
      renderer.toneMappingExposure=exposure
      renderer.setRenderTarget(target)
    }
  }
  // Only the direct path primes visible triangles on the actual screen.
  // Cover those partial draws with the last playable frame, refreshing
  // the copy only on street draws. HDR needs no copy.
  function coverScreen(){
    const layer=document.createElement('canvas')
    cover=layer.getContext('2d',{alpha:false})
    if(!cover)return false
    layer.style.cssText='position:absolute;inset:0;width:100%;height:100%'
    draw()
    hud.prepend(layer)
    return true
  }
  return {renderer,lost,release:()=>screen.release(),draw,coverScreen,detailed,lens:()=>camera.fov}
}
