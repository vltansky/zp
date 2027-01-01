import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {uploadOnce} from '../uploadOnce.ts'

// Club cloth of the 2010 Super Cup drawn afresh as text: no crests, Ukrainian
// words only. Shakhtar in orange and black, Tavriya in white and royal blue.
const orangeInk='#f26522',blackInk='#15120f',blueInk='#1b57b5',whiteInk='#f3f5f8'

function canvasTexture(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void,colour=true){
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d')!
  const scale=Math.max(w,h)>512?Math.min(1,device.textureSize/Math.max(w,h)):1
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));g.scale(scale,scale)
  draw(g)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  if(colour)map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
function fit(g:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size:number,font='bold'){
  g.font=`${font} ${size}px Arial`
  const w=g.measureText(text).width
  if(w>width)g.font=`${font} ${size*width/w}px Arial`
  g.fillText(text,x,y)
}

/** Four squares of lettering for the backs of shirts, white on black, top to bottom. */
export const backLetters=()=>canvasTexture(256,1024,g=>{
  g.fillStyle='#000';g.fillRect(0,0,256,1024)
  g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
  fit(g,'ШАХТАР',128,128,236,64)
  fit(g,'ДОНЕЦЬК',128,256+64,236,44);fit(g,'12',128,256+160,200,130)
  fit(g,'12',128,512+128,220,200)
  fit(g,'ТАВРІЯ',128,768+64,236,60);fit(g,'СІМФЕРОПОЛЬ',128,768+170,236,30)
},false)

/** Two knitted scarves along u: Shakhtar above, Tavriya below. Fringed
 * stripes at both ends, the name in the middle. */
export const scarfMap=()=>canvasTexture(512,128,g=>{
  const scarf=(top:number,ground:string,band:string,text:string)=>{
    g.fillStyle=ground;g.fillRect(0,top,512,64)
    for(let i=0;i<4;i++){g.fillStyle=i%2?ground:band;g.fillRect(8+i*16,top,10,64);g.fillRect(494-i*16,top,10,64)}
    g.fillStyle=band;g.fillRect(80,top+6,352,52)
    g.fillStyle=ground;g.textAlign='center';g.textBaseline='middle'
    fit(g,text,256,top+34,330,44)
  }
  scarf(0,orangeInk,blackInk,'ШАХТАР')
  scarf(64,whiteInk,blueInk,'ТАВРІЯ')
})

/** The player's flag: orange over black with the club's name. */
export const flagMap=()=>canvasTexture(1024,640,g=>{
  g.fillStyle=orangeInk;g.fillRect(0,0,1024,320)
  g.fillStyle=blackInk;g.fillRect(0,320,1024,320)
  for(let x=0;x<1024;x+=128){g.fillStyle=blackInk;g.fillRect(x+96,0,32,40);g.fillStyle=orangeInk;g.fillRect(x+32,600,32,40)}
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle=blackInk;fit(g,'ШАХТАР',512,180,900,210)
  g.fillStyle=orangeInk;fit(g,'ДОНЕЦЬК',512,470,760,140)
})

/** Cloths tied along the parapets. */
export const bannerMap=(text:string,ground:string,ink:string,edge:string)=>canvasTexture(1024,128,g=>{
  g.fillStyle=ground;g.fillRect(0,0,1024,128)
  g.fillStyle=edge;g.fillRect(0,0,1024,10);g.fillRect(0,118,1024,10)
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
  fit(g,text,512,68,980,96)
})
export const ink={orange:orangeInk,black:blackInk,blue:blueInk,white:whiteInk}

/** Smoke puff, white with alpha: a dense core with a crisp, lumpy rim, so a
 * few layered puffs read as a plume and not as a pale disc. */
export const puffMap=()=>canvasTexture(128,128,g=>{
  const r=g.createRadialGradient(64,64,2,64,64,60)
  r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(.4,'rgba(255,255,255,.7)');r.addColorStop(.72,'rgba(255,255,255,.22)');r.addColorStop(1,'rgba(255,255,255,0)')
  g.fillStyle=r;g.fillRect(0,0,128,128)
  for(let i=0;i<18;i++){
    const a=i*2.4,d=14+(i*37%26),x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,s=g.createRadialGradient(x,y,0,x,y,18)
    s.addColorStop(0,'rgba(255,255,255,.5)');s.addColorStop(.6,'rgba(255,255,255,.2)');s.addColorStop(1,'rgba(255,255,255,0)')
    g.fillStyle=s;g.fillRect(0,0,128,128)
  }
},false)

/** Shirt numbers, white on black, in cells of 64 px: eight across, four down. */
export const numberMap=(numbers:readonly number[])=>canvasTexture(512,256,g=>{
  g.fillStyle='#000';g.fillRect(0,0,512,256)
  g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
  numbers.forEach((n,i)=>fit(g,String(n),(i%8)*64+32,Math.floor(i/8)*64+35,58,58))
},false)

/** A ball of twelve black pentagons among white hexagons, on the sphere's
 * own longitude and latitude so that the seams stay crisp. */
export const ballMap=()=>canvasTexture(256,128,g=>{
  const t=(1+Math.sqrt(5))/2,norm=(p:number[])=>{const l=Math.hypot(...p);return p.map(x=>x/l)}
  const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const five:number[][]=[]
  for(const a of [-1,1])for(const b of [-t,t])five.push(norm([0,a,b]),norm([a,b,0]),norm([b,0,a]))
  // Hexagons sit over the faces of the icosahedron, three neighbouring corners each.
  const six:number[][]=[]
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++){
    const [p,q,r]=[five[i],five[j],five[k]]
    if(dot(p,q)>.4&&dot(q,r)>.4&&dot(p,r)>.4)six.push(norm([p[0]+q[0]+r[0],p[1]+q[1]+r[1],p[2]+q[2]+r[2]]))
  }
  const centres=[...five,...six],image=g.createImageData(256,128)
  for(let y=0;y<128;y++)for(let x=0;x<256;x++){
    const phi=x/256*Math.PI*2,theta=y/128*Math.PI
    const n=[-Math.cos(phi)*Math.sin(theta),Math.cos(theta),Math.sin(phi)*Math.sin(theta)]
    let best=-2,second=-2,which=0
    centres.forEach((c,i)=>{
      const d=dot(c,n)
      if(d>best){second=best;best=d;which=i}else if(d>second)second=d
    })
    const seam=best-second<.012,v=seam?110:which<12?22:240,o=(y*256+x)*4
    image.data[o]=image.data[o+1]=image.data[o+2]=v;image.data[o+3]=255
  }
  g.putImageData(image,0,0)
})

/** A soft dark disc for contact shadows. */
export const blobMap=()=>canvasTexture(64,64,g=>{
  const r=g.createRadialGradient(32,32,0,32,32,31)
  r.addColorStop(0,'rgba(0,0,0,.75)');r.addColorStop(.55,'rgba(0,0,0,.4)');r.addColorStop(1,'rgba(0,0,0,0)')
  g.fillStyle=r;g.fillRect(0,0,64,64)
},false)
