import * as T from 'three'
import {random} from './geography.ts'
import {device} from './deviceProfile.ts'

// Four loose seed tufts above four longer, matted piles. A transparent
// margin keeps neighbouring fibres out of the first few mip levels.
export function poplarTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const g=canvas.getContext('2d')!,r=random(17201)
  function tuft(x:number,y:number,size:number,count:number){
    const phase=r()*6.28
    g.save();g.translate(x,y);g.rotate(phase)
    for(let k=0;k<count;k++){
      const a=(r()-.5)*5.75,l=size*(.33+.67*r()),u=Math.cos(a)*l,v=Math.sin(a)*l
      g.strokeStyle=k%5?'rgba(255,253,242,.48)':'rgba(202,198,182,.42)'
      g.lineWidth=.45+r()*.82
      g.beginPath();g.moveTo(r()-.5,r()-.5)
      g.quadraticCurveTo(u*.4-v*(r()-.28),v*.4+u*(r()-.3),u,v*.82);g.stroke()
    }
    g.fillStyle='#ab8d61a0'
    g.beginPath();g.ellipse(-size*.05,0,size*.09,size*.04,0,0,Math.PI*2);g.fill()
    g.restore()
  }
  for(let i=0;i<4;i++){
    tuft(64+i*128,64,53,370)
    for(let k=0;k<18;k++){
      const t=r()-.5,cx=128+(i%2)*256+t*171,cy=224+128*Math.floor(i/2)+Math.sin(t*9+i)*8+(r()-.5)*19
      const n=4+Math.floor(r()*32)
      for(let j=0;j<n;j++){
        const spread=j<6?32:17
        tuft(cx+(r()-r())*spread,cy+(r()-r())*spread,1.6+r()*5.7,11)
      }
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=Math.min(4,device.anisotropy)
  map.colorSpace=T.SRGBColorSpace
  return map
}
