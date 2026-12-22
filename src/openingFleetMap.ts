import * as T from 'three'

// One trim atlas for the whole fleet. A white cell leaves solid vertex
// colours untouched. The seven other cells hold small, distance-filtered details.
export function openingFleetMap(){
  if(typeof document==='undefined')return null
  const tile=document.createElement('canvas')
  tile.width=256;tile.height=128
  const c=tile.getContext('2d')!
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  rect('#fff',0,0,256,128)
  const pane=c.createLinearGradient(0,0,0,64)
  pane.addColorStop(0,'#acc3cd');pane.addColorStop(.32,'#6e8998')
  pane.addColorStop(.64,'#293742');pane.addColorStop(1,'#39454d')
  c.fillStyle=pane;c.fillRect(64,0,64,64)
  for(let i=0;i<18;i++)rect('#17253355',64+i*3.4,20+i%4*3,4,24)
  rect('#202128',64,52,64,3);rect('#b5b6b3',64,56,64,2)
  rect('#222322',128,0,64,64)
  for(let i=0;i<7;i++)rect('#838689',130,6+i*8,60,2)
  rect('#232325',192,0,64,64);rect('#ede8d5',195,6,58,52)
  rect('#214ba5',195,6,6,52);rect('#fec631',195,18,6,8)
  c.fillStyle='#202127';c.font='bold 32px sans-serif';c.fillText('AP 8051',204,43,46)
  for(const x of [0,64]){
    rect(x?'#fff5ce':'#da2f1c',x,64,64,64)
    rect(x?'#eca536':'#f7c479',x+42,65,21,61)
    for(let i=0;i<7;i++)rect('#59150544',x,66+9*i,64,3)
    rect('#fff5cf77',x+2,72,58,10)
  }
  rect('#171819',128,64,64,64)
  c.save();c.translate(160,96)
  for(const [r,tone] of [[23,'#b2b3b4'],[18,'#525458'],[9,'#dbd7c7']] as const){
    c.fillStyle=tone;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()
  }
  for(let i=0;i<9;i++){
    c.rotate(Math.PI*2/9);rect('#b6b9ba',-2,5,4,15)
  }
  c.restore()
  const enamel=c.createLinearGradient(0,64,0,128)
  enamel.addColorStop(0,'#fff');enamel.addColorStop(.44,'#ddd')
  enamel.addColorStop(.46,'#bcbab7');enamel.addColorStop(.49,'#e7e7e4')
  enamel.addColorStop(1,'#999590')
  c.fillStyle=enamel;c.fillRect(192,64,64,64)
  const map=new T.CanvasTexture(tile)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function fleetUV(g:T.BufferGeometry,index:number){
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,((index%4)*64+3+uv.getX(i)*58)/256,1-(Math.floor(index/4)*64+61-uv.getY(i)*58)/128)
  }
}
