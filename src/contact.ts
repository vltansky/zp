import * as T from 'three'

export function contact(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const g=canvas.getContext('2d')!,shade=g.createRadialGradient(32,32,0,32,32,32)
  shade.addColorStop(0,'#0c0804ee');shade.addColorStop(.56,'#110e0ac0');shade.addColorStop(1,'#100c0400')
  g.fillStyle=shade;g.fillRect(0,0,64,64)
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
}
