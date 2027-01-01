import * as T from 'three'
import {put,slope} from './cabinCars.ts'
import {arc,block,font,label,type G} from './cabinDials.ts'
import {black,chrome,dark,satin} from './cabinBody.ts'
import type {Finish} from './cabinFinish.ts'
import {frame,Kit,knob,pad,pipe,pull,ring,sheetOf,type P3,type Placed,type Point} from './cabinKit.ts'

// The dashboard of a large saloon: one soft skin from the windscreen to its
// rolled edge, a box with the dials under the hood, a leaning centre stack and
// a tall front before the passenger. Each car gives its own lines.
const mix=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep
export const hide:Finish=[0x2e2e2f,.5,0,.85],gloss:Finish=[0x0b0b0c,.14,0,0]
type Line=(x:number)=>number
export type Fascia=ReturnType<typeof fascia>
export function fascia(k:Kit,skin:Finish,{w,glass:[gy,gz],curve,brow,edge,down}:{w:number;glass:Point;curve:number;brow:Line;edge:Line;down:readonly Point[]}){
  const top=(x:number,t:number):P3=>[x,mix(gy,brow(x),smooth(t,.35,1))-.012*Math.sin(Math.min(1,t/.8)*Math.PI),mix(gz+curve*x*x,edge(x),t)]
  k.add(skin,sheetOf((u,v)=>top(mix(-w,w,u),1-v),60,13))
  k.add(skin,sheetOf((u,v)=>{
    const [x,y,z]=top(mix(-w,w,u),1),q=(1-v)*Math.PI*.8
    return [x,y-.011*(1-Math.cos(q)),z+.009*Math.sin(q)]
  },60,5))
  // The front below the edge, as depth and drop from it.
  const line=new T.CatmullRomCurve3(down.map(([z,y])=>new T.Vector3(0,y,z)),false,'centripetal'),at=new T.Vector3()
  const front=(x:number,t:number,out=0):P3=>{
    line.getPoint(t,at)
    return [x,brow(x)+at.y,edge(x)+at.z+out]
  }
  // Halved after the coarse steps: a strip laid on coarse ones has a ragged edge.
  const seek=(x:number,y:number)=>{
    for(let t=.1;t<.97;t+=.02)if(front(x,t)[1]<=y){
      let a=t-.02,b=t
      for(let i=0;i<9;i++){const c=(a+b)/2;if(front(x,c)[1]<=y)b=c;else a=c}
      return b
    }
    return .97
  }
  // Just below the shelf at a depth: a wall that runs back level would come
  // through it, because the shelf falls towards the glass.
  const under=(x:number,z:number)=>{
    let y=Infinity
    for(let i=0;i<=30;i++){const p=top(x,i/30);if(Math.abs(p[2]-z)<.04)y=Math.min(y,p[1]-.012)}
    return y
  }
  return {
    w,brow,edge,top,front,seek,
    wall(finish:Finish,x0:number,x1:number){
      k.add(finish,sheetOf((u,v)=>front(mix(x0,x1,u),1-v),30,30))
      for(const [x,s] of [[x0,-1],[x1,1]])k.add(finish,sheetOf((u,v)=>{const [,y,z]=front(x,1-v);const back=mix(z,-.80,s<0?1-u:u);return [x,Math.min(y,under(x,back)),back]},2,16))
    },
    // A card on the front that follows its bends, its brim sunk in the skin.
    band(x0:number,x1:number,y0:number,y1:number,out=.004){
      return (u:number,v:number):P3=>{
        const x=mix(x0,x1,u),q=Math.max(Math.abs(u*2-1)**40,Math.abs(v*2-1)**80)
        return front(x,seek(x,mix(y0,y1,v)),mix(out,-.004,q))
      }
    },
    spot(x:number,y:number,out=0):Placed{
      const a=front(x,seek(x,y+.02)),b=front(x,seek(x,y-.02)),[,,z]=front(x,seek(x,y))
      return [x,y,z+out,slope([a[2],a[1]],[b[2],b[1]])*-1,0]
    },
    // Shelf, cheeks, back and the frame of the instrument glass.
    dials(x0:number,x1:number,low:number,{at,w:fw,h,tilt}:{at:P3;w:number;h:number;tilt:number}){
      const back=at[2]-.05
      k.add(satin,sheetOf((u,v)=>{const x=mix(x0,x1,u),[,y,z]=top(x,1);return [x,y-.021+.006*v,mix(z+.004,back,v)]},24,3))
      k.add(satin,sheetOf((u,v)=>[mix(x0,x1,u),low+.012-.012*v,mix(back,edge(at[0])+.012,v)],10,4))
      k.add(satin,sheetOf((u,v)=>{const z=mix(back,edge(x0)+.004,1-u);return [x0,mix(low,Math.min(brow(x0)-.012,under(x0,z)),v),z]},5,6))
      k.add(satin,sheetOf((u,v)=>{const z=mix(back,edge(x1)+.004,u);return [x1,mix(low,Math.min(brow(x1)-.012,under(x1,z)),v),z]},5,6))
      for(const x of [x0,x1])k.add(satin,sheetOf((u,v)=>{const z=mix(back,edge(x)+.004,x===x0?u:1-u);return [x,mix(low,Math.min(brow(x)-.012,under(x,z)),v),z]},5,6))
      k.add(satin,sheetOf((u,v)=>{const x=mix(x0,x1,u);return [x,mix(low,Math.min(brow(x)-.012,under(x,back)),v),back]},16,4))
      k.add(satin,frame(fw+.022,h+.022,.012,.018,.040),[at[0],at[1],at[2]-.003,tilt])
    },
    // The leaning stack between both footwells, turned towards the driver.
    stack(finish:Finish,side:Finish,{x:cx,half,foot,head,lean,face,turn=0}:{x:number;half:number;foot:number;head:number;lean:number;face:number;turn?:number}){
      const c=Math.cos(turn),s=Math.sin(turn),deep=(y:number)=>face+(head-y)*lean
      const on=(u:number,y:number,out=0,tilt=0):Placed=>[cx+u*c+out*s,y,deep(y)-u*s+out*c,-Math.atan(lean)+tilt,turn]
      const skin=(u:number,y:number,out=0)=>on(u,y,out).slice(0,3) as unknown as P3
      const roof=(u:number)=>Math.min(head,brow(cx+u)-.012)
      k.add(finish,sheetOf((u,v)=>{const a=mix(-half,half,u);return skin(a,mix(foot,roof(a),v),-.007*Math.abs(u*2-1)**10)},24,30))
      for(const q of [-1,1])k.add(side,sheetOf((u,v)=>{const y=mix(foot,roof(q*half),v),[x,,z]=skin(q*half,y,-.007);const back=q<0?1-u:u;return [x,Math.min(y,under(x,mix(z,-.82,back))),mix(z,-.82,back)]},4,12))
      k.add(side,sheetOf((u,v)=>{const a=mix(-half,half,u),[x,y,z]=skin(a,foot,-.007);return [x,y,mix(-.82,z,v)]},8,3))
      return on
    },
    // Knee panel under the column.
    knees(finish:Finish,x1:number,high:number,low:number){
      const z=edge(-.35)
      k.add(finish,pull([[-.84,high],[z+.004,high],[z+.022,high-.022],[z+.008,high-.12],[z-.04,low+.03],[-.84,low]],-w,x1,{radius:.022,edge:.005,bend:(x,y,d)=>[x,y,d-.035*Math.abs(x/w)**5]}))
    },
    // End of the dashboard beside the driver's door.
    end(finish:Finish,x1:number,low:number){
      const mid=(x1-w)/2,wide=(x1+w)/2
      k.add(finish,sheetOf((u,v)=>{const x=mix(-w,x1,u);return [x,mix(low,brow(x)-.014,v),edge(x)-.004-.012*Math.abs((x-mid)/wide)**6]},10,12))
      return [mid,edge(mid)-.003] as const
    }
  }
}
// Leather sack round the foot of a lever.
export function gaiter(k:Kit,finish:Finish,[x,y,z]:P3,w:number,d:number,h:number,lean=0){
  const g=sheetOf((u,v)=>{
    const a=-u*Math.PI*2,c=Math.cos(a),s=Math.sin(a),r=1-v*.78+.05*Math.sin(v*17)*(1-v)
    const q=(Math.abs(c)**4+Math.abs(s)**4)**-.25,f=mix(q,1,v)
    return [x+c*f*w/2*r,y+h*v**.85,z+s*f*d/2*r+lean*v]
  },28,11)
  k.add(finish,g)
}
// Row of small keys with a printed sign on each.
export const keyRow=(k:Kit,prints:T.BufferGeometry[],signs:readonly number[],[w,h]:Point,at:(i:number)=>Placed,finish:Finish=black)=>signs.forEach((sign,i)=>{
  const [x,y,z,a,b]=at(i),face=new T.Vector3(0,0,.0062).applyEuler(new T.Euler(a,b??0,0))
  k.add(finish,pad(w,h,.011,.003,.02),[x,y,z,a,b])
  const s=Math.min(w,h*.8)*.8
  if(sign>=0)put(prints,s*.75,s,iconAt(sign),[x+face.x,y+face.y,z+face.z,a,b])
})
// Extra wings that make a plain seat a sports one.
export function bolsters(k:Kit,finish:Finish,{x,y,z,width:w,back:h}:{x:number;y:number;z:number;width:number;back:number},welt:Finish){
  for(const s of [-1,1])for(const q of [-1,1]){
    k.add(finish,pad(.085,.10,.46,.036,.05),[x*s+q*(w/2-.038),y+.018,z-.07,-.04,0,-q*.22])
    k.add(finish,pad(.085,h*.78,.13,.036,.05),[x*s+q*(w/2-.046),y+h*.45,z+.215,.2,-q*.28])
    k.add(welt,pipe([-.21,-.07,.07,.2].map(d=>[x*s+q*(w/2-.072),y+.064-.004*Math.abs(d)*10*.3,z-.07+d] as P3),.0016,4))
  }
  for(const s of [-1,1])k.add(finish,pad(.20,.05,.07,.022,.03),[x*s,y+h-.005,z+.335,.2])
}
// Flat-bottomed or round rim as one closed tube.
export function rimLoop(k:Kit,finish:Finish,rim:number,tube:number,flat=2){
  const low=-rim*flat,at=Array.from({length:72},(_,i)=>{
    const a=i/72*Math.PI*2,y=Math.sin(a)*rim
    // Rounds the two lower corners where the circle meets the flat.
    return new T.Vector3(Math.cos(a)*rim,y>low+.02?y:low+.02-.02*Math.tanh((low+.02-y)/.02),0)
  })
  k.add(finish,new T.TubeGeometry(new T.CatmullRomCurve3(at,true),84,tube,12,true).toNonIndexed())
}
export const stitches=(k:Kit,colours:readonly Finish[],rim:number,tube:number,from:number,to:number,count=46)=>{
  for(let i=0;i<count;i++){
    const a=mix(from,to,i/(count-1)),r=rim-tube*.86
    k.add(colours[i%colours.length],new T.PlaneGeometry(.0013,.0058).toNonIndexed(),[Math.cos(a)*r,Math.sin(a)*r,tube*.55+.0006,0,0,a+.35])
  }
}
// Twill of woven carbon: two greys in runs two squares long, each row a square
// further on. A run is one quad, so the weave costs half of its squares.
export function carbon(k:Kit,at:(u:number,v:number)=>P3,nu:number,nv:number){
  const sets:number[][]=[[],[]]
  for(let row=0;row<nv;row++)for(let c=-(row%4);c<nu;c+=2){
    const a=Math.max(0,c)/nu,b=Math.min(nu,c+2)/nu,v=row/nv,top=(row+1)/nv
    if(b<=a)continue
    const p=at(a,v),q=at(b,v),r=at(b,top),s=at(a,top)
    sets[(c+row%4)/2%2].push(...p,...q,...r,...p,...r,...s)
  }
  for(const [i,p] of sets.entries()){
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.computeVertexNormals()
    k.add(i?[0x3a3c40,.26,.2,0]:[0x131416,.22,0,0],g)
  }
}
export const dial=(k:Kit,rim:Finish,r:number,depth:number,at:Placed)=>{
  k.add(rim,ring(r,.0016,6,28),at);k.add(black,knob(r*.94,depth,24),at)
}

// Lower strip of a sheet: a wide screen, two small displays and twelve signs.
export const regions={screen:[0,388,236,122],climate:[242,388,228,58],radio:[242,450,228,60],shift:[960,388,60,60]} as const
export const iconAt=(i:number)=>[476+i%10*48,388+Math.floor(i/10)*62,45,60] as const
export const signs={hazard:0,lamp:1,seat:2,rear:3,fan:4,lock:5,auto:6,menu:7,plus:8,snow:9,left:10,right:11,note:12,phone:13,flag:14,car:15,brake:16,start:17,minus:18}
export function icons(g:G,ink='#ece8dc'){
  for(let i=0;i<19;i++){
    const [x,y]=iconAt(i),cx=x+22,cy=y+30
    block(g,x-1,y-1,47,62,'#131314',0)
    g.strokeStyle=g.fillStyle=i===0?'#e2462f':ink;g.lineWidth=3;g.beginPath()
    if(i===0){g.moveTo(cx,cy-15);g.lineTo(cx+17,cy+13);g.lineTo(cx-17,cy+13);g.closePath();g.moveTo(cx,cy-4);g.lineTo(cx+7,cy+8);g.lineTo(cx-7,cy+8);g.closePath()}
    else if(i===1){g.arc(cx,cy,8,0,7);for(let q=0;q<8;q++){const a=q*Math.PI/4;g.moveTo(cx+Math.cos(a)*12,cy+Math.sin(a)*12);g.lineTo(cx+Math.cos(a)*17,cy+Math.sin(a)*17)}}
    else if(i===2)for(let q=0;q<3;q++){g.moveTo(cx-10+q*9,cy+12);g.quadraticCurveTo(cx-2+q*9,cy,cx-10+q*9,cy-12)}
    else if(i===3){g.rect(cx-15,cy-10,30,20);g.moveTo(cx-6,cy+6);g.lineTo(cx-6,cy-6);g.moveTo(cx+6,cy+6);g.lineTo(cx+6,cy-6)}
    else if(i===4)for(let q=0;q<3;q++){const a=q*2.1;g.moveTo(cx,cy);g.arc(cx+Math.cos(a)*8,cy+Math.sin(a)*8,7,a+2.2,a+5.2)}
    else if(i===5){g.rect(cx-10,cy-2,20,14);g.moveTo(cx-6,cy-2);g.arc(cx,cy-5,6,Math.PI,0)}
    else if(i===9)for(let q=0;q<3;q++){const a=q*Math.PI/3;g.moveTo(cx-Math.cos(a)*14,cy-Math.sin(a)*14);g.lineTo(cx+Math.cos(a)*14,cy+Math.sin(a)*14)}
    else if(i===10||i===11){const s=i===10?-1:1;g.moveTo(cx+s*12,cy);g.lineTo(cx-s*6,cy-11);g.lineTo(cx-s*6,cy+11);g.closePath()}
    else if(i===12){g.arc(cx-5,cy+9,5,0,7);g.moveTo(cx,cy+9);g.lineTo(cx,cy-13);g.lineTo(cx+10,cy-9)}
    else if(i===13){g.arc(cx,cy+6,14,Math.PI*1.1,Math.PI*1.9);g.rect(cx-16,cy+2,7,7);g.rect(cx+9,cy+2,7,7)}
    else if(i===14){g.moveTo(cx-9,cy+15);g.lineTo(cx-9,cy-14);g.lineTo(cx+11,cy-7);g.lineTo(cx-9,cy)}
    else if(i===15){g.moveTo(cx-17,cy+7);g.lineTo(cx-15,cy);g.lineTo(cx-7,cy-2);g.lineTo(cx-3,cy-9);g.lineTo(cx+7,cy-9);g.lineTo(cx+12,cy-1);g.lineTo(cx+17,cy+2);g.lineTo(cx+17,cy+7);g.closePath()}
    else if(i===16){g.arc(cx,cy,11,0,7);g.moveTo(cx-16,cy-10);g.arc(cx,cy,18,Math.PI*1.2,Math.PI*.8,true)}
    g.stroke()
    const word=({6:'AUTO',7:'MENU',8:'+',17:'START',18:'−'} as Record<number,string>)[i]
    if(word)label(g,word,cx,cy,word.length>1?16:34,ink)
  }
}
// A made-up street plan with the river and the route on a colour screen.
export function streetMap(g:G,[x,y,w,h]:readonly number[],{ground,street,water,ink}:{ground:string;street:string;water:string;ink:string}){
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y)
  g.fillStyle=ground;g.fillRect(0,0,w,h)
  g.strokeStyle=water;g.lineWidth=30;g.beginPath();g.moveTo(w*.12,-10);g.bezierCurveTo(w*.3,h*.3,w*-.02,h*.6,w*.2,h+12);g.stroke()
  g.strokeStyle=street
  for(const [a,b,c,d,s] of [[.2,.1,1,.35,3],[.15,.55,1,.7,5],[.3,0,.45,1,3],[.55,0,.62,1,5],[.8,0,.85,1,3],[.2,.9,1,.95,2],[.4,.3,.95,1,2],[.3,.4,1,.1,2]]){g.lineWidth=s;g.beginPath();g.moveTo(w*a,h*b);g.lineTo(w*c,h*d);g.stroke()}
  g.strokeStyle='#e8a02c';g.lineWidth=5;g.beginPath();g.moveTo(w*.59,h*.62);g.lineTo(w*.57,h*.30);g.lineTo(w*.83,h*.27);g.lineTo(w*.82,-4);g.stroke()
  g.fillStyle='#f4f4f0';g.beginPath();g.moveTo(w*.59,h*.55);g.lineTo(w*.62,h*.70);g.lineTo(w*.59,h*.66);g.lineTo(w*.56,h*.70);g.fill()
  g.fillStyle=ground;g.globalAlpha=.82;g.fillRect(0,0,w,18);g.fillRect(0,h-18,w,18);g.globalAlpha=1
  g.fillStyle=ink;g.textBaseline='middle';font(g,13);g.textAlign='left';g.fillText('12:40',6,10);g.fillText('350 m',6,h-8);g.textAlign='right';g.fillText('47.84  35.14',w-6,10);g.fillText('1:10 000',w-6,h-8)
  g.restore()
}
export function climate(g:G,[x,y,w,h]:readonly number[],back:string,ink:string){
  block(g,x,y,w,h,back,0);g.fillStyle=ink;g.textBaseline='middle';g.textAlign='center'
  font(g,28,500);g.fillText('21.5',x+38,y+h/2);g.fillText('21.5',x+w-38,y+h/2)
  for(let i=0;i<6;i++)g.fillRect(x+w/2-30+i*11,y+h/2+8-i*3,7,8+i*3)
}
export function text(g:G,[x,y,w,h]:readonly number[],back:string,ink:string,words:string){
  block(g,x,y,w,h,back,0);g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';font(g,h*.48,600);g.fillText(words,x+w/2,y+h/2)
}
// Six gears and reverse, as etched on the cap of the knob.
export function shiftPlan(g:G,[x,y,w,h]:readonly number[]){
  block(g,x,y,w,h,'#b9babb',0);g.strokeStyle='#1b1b1d';g.lineWidth=2.5;g.beginPath()
  for(let i=0;i<3;i++){g.moveTo(x+20+i*12,y+18);g.lineTo(x+20+i*12,y+42)}
  g.moveTo(x+9,y+30);g.lineTo(x+44,y+30);g.moveTo(x+9,y+30);g.lineTo(x+9,y+18);g.stroke()
  for(const [s,a,b] of [['1',20,10],['3',32,10],['5',44,10],['2',20,51],['4',32,51],['6',44,51],['R',9,10]] as const)label(g,s,x+a,y+b,11,'#1b1b1d')
}
export const redZone=(g:G,x:number,y:number,r:number,from:number,to:number,colour='#cf3423',width=.09)=>arc(g,x,y,r,from,to,colour,r*width)
const brim=(k:Kit,finish:Finish,[x,y,z]:P3,w:number,h:number,tilt=0)=>k.add(finish,frame(w,h,.004,.006,.010),[x,y,z,tilt])
