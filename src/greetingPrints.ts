import {device} from './deviceProfile.ts'
import {finishPrint,wash} from './printSurface.ts'
import {pen} from './sobornyiPrints2016.ts'
import type {Design} from './sobornyiAds2015.ts'

export type Greeting='independence'|'fireworks'|'spruce'
/** The city's greeting on a citylight. Winter replaces both Independence Day posters. */
export function greetingOn(id:Design,winter:boolean):Greeting|undefined{
  if(id==='independence')return winter?'fireworks':'independence'
  if(id==='freeborn'&&winter)return 'spruce'
}

// State emblem in the proportions of the official drawing (public domain,
// Wikimedia Commons, Lesser Coat of Arms of Ukraine). Centre at x=0, height 230.
const shield='M-81.25 1.25h162.5v172.5a31.25 31.25 0 0 1-18.578 28.565L0 228.867l-62.672-27.802A31.25 31.25 0 0 1-81.25 172.5z'
const middle='M5.986 78.824a104.079 104.079 0 0 0 14.053 56.017 55 55 0 0 1-13.219 70.637A20 20 0 0 0 0 212.5a20 20 0 0 0-6.82-7.022 55 55 0 0 1-13.219-70.637A104.079 104.079 0 0 0-5.986 78.824l-1.599-45.261A30.104 30.104 0 0 1 0 12.5a30.104 30.104 0 0 1 7.585 21.063zM5 193.625a45 45 0 0 0 6.396-53.755A114.079 114.079 0 0 1 0 112.734a114.079 114.079 0 0 1-11.396 27.136A45 45 0 0 0-5 193.625V162.5H5z'
const wing='M27.78 75.175A62.65 62.65 0 0 1 60 27.5v145H0l-5-10a22.5 22.5 0 0 1 17.561-21.951l14.634-3.293a10 10 0 1 0-4.427-19.504zm5.998 34.354a20 20 0 0 1-4.388 37.483l-14.634 3.293A12.5 12.5 0 0 0 5 162.5h45V48.265a52.65 52.65 0 0 0-12.284 28.038zM42 122.5h10v10H42z'
function emblem(g:CanvasRenderingContext2D,x:number,y:number,height:number){
  g.save();g.translate(x,y);g.scale(height/230,height/230)
  const field=new Path2D(shield),side=new Path2D(wing)
  g.fillStyle='#005bbb';g.fill(field)
  g.strokeStyle=g.fillStyle='#ffd500';g.lineWidth=5;g.stroke(field)
  g.fill(new Path2D(middle));g.fill(side);g.scale(-1,1);g.fill(side)
  g.restore()
}

// Snow banks up against the cases, so the lowest quarter carries no words.
export function greetingPrint(c:HTMLCanvasElement,id:Greeting){
  const w=192,h=288,detail=2,scale=Math.min(1,device.textureSize/(h*detail))
  c.width=Math.round(w*detail*scale);c.height=Math.round(h*detail*scale)
  const g=c.getContext('2d')!
  g.scale(c.width/w,c.height/h)
  const {rect,oval,text,shape}=pen(g),paper='#fff9e9',gold='#ffd97a'
  const star=(x:number,y:number,r:number,points:number,color:string,inner=.42)=>
    shape(color,...Array.from({length:points*2},(_,i)=>{
      const a=i*Math.PI/points,k=i%2?r*inner:r
      return [x+Math.sin(a)*k,y-Math.cos(a)*k]
    }).flat())
  const snow=(count:number,floor:number)=>{
    for(let i=0;i<count;i++)oval(8+i*67%178,8+i*101%floor,.8+i%3*.5,.8+i%3*.5,'#ffffffb0')
  }
  if(id==='independence'){
    // Frame 172. The pedestrian covers the right edge of the greeting.
    rect(0,0,w,h,wash(g,0,h,'#132d68','#5078bb','#e6ad3d','#f8d359'))
    for(const [i,line] of ['З ДНЕМ','НЕЗАЛЕЖНОСТІ','УКРАЇНИ!'].entries())text(line,96,34+33*i,26,173,paper)
    for(const side of [-1,1])for(let i=0;i<9;i++){
      oval(96+side*(14+i*5),229-i*i*.69,12,5,'#327349',side*(1-i*.24))
      oval(96+side*(4+i*3),229-i%3*6,5,5,i%2?'#a72021':'#d43521')
    }
    emblem(g,96,112,100)
  }else if(id==='fireworks'){
    rect(0,0,w,h,wash(g,0,h,'#0c1b46','#1f4482','#5d86b8'))
    snow(46,190)
    for(const [x,y,r,color] of [[96,150,44,gold],[42,136,25,'#ff8d7a'],[152,140,27,'#8fe0ff']] as const){
      const glow=g.createRadialGradient(x,y,1,x,y,r*1.3)
      glow?.addColorStop(0,color+'88');glow?.addColorStop(1,color+'00')
      rect(x-r*1.3,y-r*1.3,r*2.6,r*2.6,glow)
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,k=i%2?r*.7:r,u=Math.sin(a),v=-Math.cos(a)
        shape(color,x+u*r*.2,y+v*r*.2,x+u*k-v*1.3,y+v*k+u*1.3,x+u*k+v*1.3,y+v*k-u*1.3)
        oval(x+u*k,y+v*k,2.2,2.2,paper)
      }
    }
    text('ЩАСЛИВОГО',96,42,31,174,paper);text('НОВОГО РОКУ!',96,76,31,174,gold)
    oval(40,268,96,50,'#dce8f4');oval(158,274,92,50,'#f4f8fc')
    for(const [x,y] of [[44,212],[142,220]] as const){
      rect(x-19,y,38,25,'#fbf4e4');rect(x-6,y+7,12,11,'#ffc24d');rect(x-.8,y+7,1.6,11,'#6b4a2d')
      shape('#8a6236',x-27,y+3,x,y-21,x+27,y+3);shape('#ffffff',x-27,y-1,x,y-25,x+27,y-1,x,y-16)
    }
  }else{
    rect(0,0,w,h,wash(g,0,h,'#8f1626','#c22a33','#7c1220'))
    snow(40,250)
    text('З НОВИМ',96,42,33,174,paper);text('РОКОМ!',96,77,33,150,gold)
    oval(96,262,120,34,'#f4f8fc')
    rect(89,226,14,22,'#5b3a22')
    for(const [y,half,tall] of [[230,58,52],[198,46,48],[166,33,46]] as const){
      shape('#1d6b45',96-half,y,96,y-tall,96+half,y)
      shape('#f4f8fc',96-half,y,96-half*.62,y-tall*.38,96-half*.5,y-6)
      shape('#f4f8fc',96+half,y,96+half*.62,y-tall*.38,96+half*.5,y-6)
    }
    for(const [i,[x,y]] of ([[96,144],[84,160],[108,162],[78,186],[99,182],[119,192],[70,221],[91,212],[112,220],[133,223]] as const).entries())
      oval(x,y,4.4,4.4,['#ffd54f','#e8443a','#6fb7e8'][i%3])
    star(96,116,15,5,gold)
  }
  finishPrint(g,w,h,'glass')
}
