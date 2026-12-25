import * as T from 'three'
import {device} from './deviceProfile.ts'
import {uploadOnce} from './uploadOnce.ts'

// Original weathering patterns. The 2013 study shows chipped rings and
// overlapping faded paint on the drum, not legible lettering to reproduce.
export function agedFinish(kind:'drum'|'band'|'door'){
  const c=document.createElement('canvas')
  const w=kind==='door'?256:1024,h=kind==='band'?96:512
  const scale=Math.min(1,device.textureSize/Math.max(w,h))
  c.width=Math.round(w*scale);c.height=Math.round(h*scale)
  const g=c.getContext('2d')!
  if(scale<1)g.scale(scale,scale)
  // Use a local generator so creating this material cannot change other assets.
  let state=3375
  function r(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  g.fillStyle=kind==='drum'?'#c5c4b9':kind==='band'?'#5b8792':'#2e516f'
  g.fillRect(0,0,w,h)
  for(let i=0;i<950;i++){
    const x=r()*w,y=r()*h
    g.fillStyle=r()<.6?'#3428200a':'#fff9dc0c'
    g.fillRect(x,y,r()*6,r()*82)
  }
  if(kind!=='band'){
    const lower=g.createLinearGradient(0,h*.68,0,h)
    lower.addColorStop(0,'#342e2300');lower.addColorStop(1,'#30292173')
    g.fillStyle=lower;g.fillRect(0,0,w,h)
    for(let i=0;i<(kind==='door'?4:21);i++){
      const x=r()*w,y=(.27+r()*.62)*h
      g.strokeStyle=['#20292ca3','#455e7699','#6b433472','#30433688','#a75b4977','#25272599'][i%6]
      g.lineWidth=1.4+r()*4;g.lineJoin='round'
      g.beginPath();g.moveTo(x,y)
      for(let k=0;k<6;k++)g.quadraticCurveTo(x+k*15-14,y-66*r(),x+k*17,y+25*r())
      g.stroke()
    }
  }
  for(let i=0;i<(kind==='band'?210:32);i++){
    const x=r()*w,y=r()<.5?r()*12:h-r()*14
    g.fillStyle=i%3?'#55342692':'#7b41298a'
    for(let k=0;k<32;k++)g.fillRect(x+r()*13,y+r()*18-7,r()*6,r()*7)
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.81,side:T.DoubleSide})
}
