import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {random} from '../geography.ts'
import {uploadOnce} from '../uploadOnce.ts'

// Painted things of the fair on one sheet: flower columns in the manner of
// Petrykivka on the huts, and eight views of a steppe district for the stage.
// The views are invented: the photographs on the real wall are not copied.
const size=1024
let sheet:T.MeshStandardMaterial|undefined
export function paintings(){
  if(sheet)return sheet
  const c=document.createElement('canvas'),k=Math.min(1,device.textureSize/2048),r=random(1897)
  c.width=c.height=size*k
  const g=c.getContext('2d')!
  g.scale(k,k)
  const petal=(x:number,y:number,a:number,l:number,w:number,colour:string)=>{
    g.save();g.translate(x,y);g.rotate(a);g.fillStyle=colour
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.35,-w,l,0);g.quadraticCurveTo(l*.35,w,0,0);g.fill();g.restore()
  }
  const flower=(x:number,y:number,s:number,outer:string,inner:string)=>{
    for(let i=0;i<11;i++)petal(x,y,i*Math.PI*2/11,s,s*.28,outer)
    for(let i=0;i<9;i++)petal(x,y,.3+i*Math.PI*2/9,s*.62,s*.2,inner)
    g.fillStyle='#f2c53a';g.beginPath();g.arc(x,y,s*.2,0,7);g.fill()
  }
  // The left quarter is a column 256 wide and 1024 high.
  g.fillStyle='#efece3';g.fillRect(0,0,256,1024)
  g.strokeStyle='#2f6d36';g.lineWidth=7;g.beginPath();g.moveTo(128,1010)
  for(let y=1010;y>20;y-=10)g.lineTo(128+34*Math.sin(y*.0125),y)
  g.stroke()
  for(let y=980,i=0;y>30;y-=34,i++){
    const x=128+34*Math.sin(y*.0125),side=i%2?1:-1
    for(let q=0;q<5;q++)petal(x+side*q*9,y-q*7,side>0?-.5-q*.16:Math.PI+.5+q*.16,44-q*5,9,q%2?'#3f8a45':'#2c6b38')
    for(let q=0;q<4;q++){g.fillStyle=i%3?'#c2302c':'#e08a1e';g.beginPath();g.arc(x-side*(26+q*11),y-10-q*9,6.5-q,0,7);g.fill()}
  }
  for(const [i,y] of [110,330,540,760,930].entries())flower(128+34*Math.sin(y*.0125),y,i%2?62:78,['#c8322e','#2b5fae','#e07a22','#c8322e','#8f2c6a'][i],['#f0a63a','#e9eef4','#f6dc7a','#f3b9b0','#f0c9dc'][i])
  for(let n=0;n<8;n++){
    const x=256+n%2*384,y=Math.floor(n/2)*256,w=384,h=256,horizon=y+h*(.42+.14*r())
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
    const sky=g.createLinearGradient(0,y,0,horizon),field=g.createLinearGradient(0,horizon,0,y+h)
    const dusk=n===3||n===6
    sky.addColorStop(0,dusk?'#54739f':'#4f8fcb');sky.addColorStop(1,dusk?'#f0b98a':'#cfe2ec')
    const tints=[['#a89a3a','#d8b02c'],['#6c8a3c','#93a84c'],['#c7a452','#e2c273'],['#4d6a36','#6f8a45']][n%4]
    field.addColorStop(0,tints[0]);field.addColorStop(1,tints[1])
    g.fillStyle=sky;g.fillRect(x,y,w,h)
    for(let q=0;q<46;q++){g.fillStyle=`rgba(255,255,255,${.05+.09*r()})`;g.beginPath();g.ellipse(x+w*(.2+.6*r()),y+h*(.08+.24*r()),18+36*r(),7+12*r(),0,0,7);g.fill()}
    g.fillStyle=field;g.fillRect(x,horizon,w,y+h-horizon)
    for(let q=0;q<70;q++){g.fillStyle=r()>.5?'#3f5a34':'#557043';g.beginPath();g.arc(x+w*r(),horizon-2-5*r(),4+9*r(),0,7);g.fill()}
    if(n%4===0)for(let row=0;row<15;row++)for(let q=0;q<46;q++){
      const d=(row+1)/15,px=x+w*(q/45)+(row%2)*5,py=horizon+(y+h-horizon)*d*d,s=1.2+8*d*d
      g.fillStyle='#4a6a2a';g.fillRect(px-1,py,2,s*1.6);g.fillStyle='#edb71d';g.beginPath();g.arc(px,py,s,0,7);g.fill();g.fillStyle='#4a2c12';g.beginPath();g.arc(px,py,s*.45,0,7);g.fill()
    }
    if(n%4===1){
      g.fillStyle='#7fa6c6';g.beginPath();g.moveTo(x+w*.5,horizon);g.bezierCurveTo(x+w*.2,y+h*.7,x+w*.9,y+h*.78,x+w*.3,y+h);g.lineTo(x+w*.85,y+h);g.bezierCurveTo(x+w*1.05,y+h*.8,x+w*.45,y+h*.68,x+w*.56,horizon);g.fill()
    }
    if(n%4===2)for(let q=0;q<5;q++){
      const px=x+30+q*72,py=horizon+6
      g.fillStyle='#ece5d6';g.fillRect(px,py-26,46,28);g.fillStyle=['#9a4a34','#7c8894','#a8603c'][q%3];g.beginPath();g.moveTo(px-5,py-25);g.lineTo(px+23,py-46);g.lineTo(px+51,py-25);g.fill();g.fillStyle='#46627a';g.fillRect(px+9,py-19,10,11);g.fillRect(px+28,py-19,10,11)
    }
    if(n%4===3){
      g.fillStyle='#8f8a80';for(let q=0;q<4;q++){g.fillRect(x+110+q*40,horizon-62,34,66);g.beginPath();g.ellipse(x+127+q*40,horizon-62,17,6,0,0,7);g.fill()}
      g.fillStyle='#a39b8c';g.fillRect(x+104,horizon-88,172,20)
    }
    // Paper grain and faded edges of a print.
    for(let q=0;q<900;q++){g.fillStyle=`rgba(${r()>.5?'255,255,255':'0,0,0'},.05)`;g.fillRect(x+w*r(),y+h*r(),2,2)}
    g.strokeStyle='#f4f2ec';g.lineWidth=16;g.strokeRect(x,y,w,h)
    g.restore()
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  sheet=new T.MeshStandardMaterial({map,roughness:.7})
  sheet.name='Fair paintings'
  return sheet
}
function cut(x:number,y:number,w:number,h:number){
  const g=new T.PlaneGeometry(),uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+uv.getX(i)*w)/size,1-(y+(1-uv.getY(i))*h)/size)
  return g
}
export const column=cut(2,0,252,1024)
export const views=Array.from({length:8},(_,n)=>cut(256+n%2*384,Math.floor(n/2)*256,384,256))
