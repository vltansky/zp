import {Face,type Batches,type Vertex} from './masonry.ts'
import {glinkaRearMasonry} from './glinkaRearMasonry.ts'
import {glinkaRearService} from './quarter07Facades.ts'
import type {Elevation,Point} from './types.ts'

const limestone=0xd6bda0,trim=0xe5d1b7,shadow=0x977960,bronze=0x392e29

function portico(f:Face,x:number,y:number,lod:number){
  f.box(x,y,1.68,.24,.15,1.7,shadow,true)
  f.box(x,y+.24,1.49,.25,.075,1.55,trim,true)
  f.box(x,y+.49,1.17,11.37,-.08,1.25,limestone,true)
  f.box(x,y+11.86,1.4,1.27,.018,1.48,trim,true)
  f.box(x,y+13.13,1.75,.24,.18,1.79,trim,true)
  if(lod===2)return
  for(const h of [.48,.62,7.29,7.42,11.78,12.02,13.06])
    f.box(x,y+h,1.45,.072,.065,1.51,h===7.29?shadow:trim)
  if(lod)return
  for(let i=-3;i<=3;i++){
    const u=x+i*.19
    f.poly([u-.024,y+12.11,.04],[u+.024,y+12.11,.04],
      [u+i*.04+.075,y+13.05,.16],[u+i*.04-.075,y+13.05,.16],shadow)
    f.box(u,y+12.17,.065,.56,.1,.09,limestone)
  }
  for(let i=1;i<16;i++)f.panel(x,y+.5+i*.69,1.17,.014,-.072,0xb69c80)
}

function foyer(f:Face,x:number,y:number,outer:boolean,lod:number){
  if(outer){
    f.box(x,y+6.15,2.96,3.77,-1.86,.18,shadow)
    f.pane(x,y+6.24,2.5,3.49,-1.81,4)
    f.box(x,y+6,3.5,.32,-.81,1.25,trim)
    f.box(x,y+7.15,3.41,.14,-.81,.24,trim)
    if(lod<2)for(let i=-5;i<=5;i++)f.box(x+i*.3,y+6.3,.13,.85,-.86,.16,limestone)
    f.box(x,y+3.83,3.45,.27,-1.39,.64,trim)
    f.box(x,y+3.6,3.05,.24,-1.49,.55,limestone)
  }else{
    f.panel(x,y,4.17,13.34,-1.95,bronze)
    for(let i=0;i<8;i++)f.pane(x,y+.1+i*1.65,3.93,1.53,-1.92,5+i%3,0xc4d5d7)
    for(const s of [-1,1])f.box(x+s*1.28,y,.108,13.35,-1.8,.19,bronze)
  }
  f.box(x,y,2.54,3.67,-1.7,.31,bronze)
  for(const s of [-1,1]){
    const u=x+s*.596
    f.panel(u,y+.03,1.12,3.41,-1.67,0x593329)
    if(lod===2)continue
    for(let i=0;i<4;i++){
      f.panel(u,y+.31+i*.79,.86,.61,-1.65,0x351e19)
      f.pane(u,y+.38+i*.79,.72,.47,-1.63,i,0xefcb91)
    }
    f.box(x+s*.18,y+1.21,.05,.56,-1.54,.15,0xd8a45d)
    f.box(x+s*2.07,y+4.16,.19,.69,-1.49,.53,bronze)
    f.box(x+s*2.07,y+4.78,.36,.39,-1.38,.38,0xffefc8)
  }
}

function crown(f:Face,c:number,y:number,depth:number,lod:number){
  const l=c-14,r=c+14,t=y+6.32,a=-2.74,d=-depth+.28
  f.box(c,y-1.4,28,1.4,a,a-d,limestone,true)
  f.poly([l,y,a],[r,y,a],[c,t,a],[c,t,a],limestone)
  f.poly([r,y,d],[l,y,d],[c,t,d],[c,t,d],limestone)
  for(const s of [-1,1]){
    // Each mirrored slope must face upwards and both halves of the relief
    // must face the street because the shared stone material culls back faces.
    const mirror=(a:Vertex,b:Vertex,d:Vertex,e:Vertex,color:number)=>{
      if(s===1)f.poly(a,b,d,e,color)
      else f.poly(e,d,b,a,color)
    }
    const end=c+14.34*s
    mirror([c,t+.19,a+.31],[end,y+.04,a+.31],[end,y+.04,d],[c,t+.19,d],0x807d75)
    for(let i=0;i<3;i++){
      const h=t+.19-i*.18,k=y+.04-i*.18,z=a+.31-i*.08
      mirror([c,h-.19,z],[end,k-.19,z],[end,k,z],[c,h,z],[0x88857a,trim,shadow][i])
    }

    for(let i=0;i<4;i++){
      const u=c+s*(1.6+i*.84),v=y+3.67-i*.95
      mirror([c,y-.59,-1.07],[u+s*.73,v-1.44,-1.15],[u+s*.49,v,-1],[u,v-.88,-1.07],i%2?shadow:trim)
    }
    mirror([c,y,-.75],[c+s*1.18,y+.91,-.74],[c+s*.89,y+1.47,-.74],[c,y+.65,-.75],trim)
    f.box(c+s*.99,y+.91,.24,2.03,-.71,.44,trim,true)
    f.box(c+s*.99,y+2.89,.48,.32,-.62,.52,trim,true)
  }
  if(lod<2){
    const star=(i:number):Vertex=>{
      const a=i*Math.PI/5,r=i%2?.31:.75
      return [c+r*Math.sin(a),y+3.57+r*Math.cos(a),-.59]
    }
    for(let i=0;i<10;i++)f.poly([c,y+3.57,-.44],star(i+1),star(i),[c,y+3.57,-.44],i%2?trim:shadow)
  }
  f.box(c,y+2.78,2.18,.18,-.7,.24,trim,true)
  f.box(c,y-.61,2.86,.64,-.54,1.48,limestone,true)
  if(lod<2)for(let i=-3;i<=3;i++)f.box(c+i*.21,y+.61,.052,2.18,-.73,.1,0x957c56)
}

export function glinka(b:Batches,ring:Point[],y:number,bottom:number,lod:number,grade:Elevation){
  // The north-east short wall faces Sobornyi. Use orientation, independent
  // of the ring's starting vertex. The forecourt slopes below the rear.
  const sides=ring.map((p,i)=>new Face(p,ring[(i+1)%ring.length],b))
  const f=sides.find(side=>side.u<0&&side.v<0)!
  const c=f.length/2,depth=sides[(sides.indexOf(f)+1)%4].length
  y-=.48
  f.box(c,bottom,f.length,y+15.91-bottom,-2,depth-2,limestone,true)
  f.box(c,y+15.91,f.length+.63,.37,-1.69,depth-1.43,trim,true)
  f.box(c,y+16.28,f.length+.73,.15,-1.64,depth-1.33,0x87847c,true)
  f.panel(c,y,30,13.41,-1.99,0xaa8d73,b.stucco,3,.57)
  for(const s of [-1,1]){
    const x=c+s*(c+15)/2
    f.box(x,bottom,c-15,y+15.91-bottom,.01,2.04,limestone)
    f.box(x,y+15.91,c-14.6,.41,.3,2.1,trim,true)
    for(const h of [0,7.28,14.41,15.77])f.box(x,y+h,c-14.96,.107,.095,.1,0xbfa78d)
    if(lod===0)for(let j=1;j<23;j++){
      const h=y+j*.69
      f.panel(x,h,c-15,.014,.024,0xb99f87)
      for(let k=-1;k<=1;k++)f.panel(x+k*1.91+(j%2-.5)*.96,h,.012,.69,.024,0xc5ab90)
    }
    f.box(x,y+.07,2.21,4.2,.14,.14,bronze)
    f.panel(x,y+.29,1.92,3.76,.15,0xdab974)
    f.panel(x,y+.39,1.79,3.5,.16,s===1?0x832e26:0x284754)
    f.text('АФІША',x,y+3.21,.49,.17,0xffda8e)
    if(!lod)for(let j=0;j<7;j++)f.panel(x,y+.85+j*.31,j%2?1.41:.92,.07,.17,trim)
  }
  for(let i=0;i<4;i++)f.box(c,bottom,30,y-bottom-.16*i,.29*i-.62,2.1,0xb09c86)
  for(let i=0;i<6;i++)portico(f,c+(i-2.5)*5.62,y,lod)
  for(let i=-2;i<=2;i++)foyer(f,c+i*5.62,y,Math.abs(i)===2,lod)
  f.box(c,y+13.37,30,2.56,.21,2.35,limestone,true)
  for(const [h,w,d,col] of [[13.72,30.1,.31,trim],[14.16,30.27,.39,shadow],[15.37,30.49,.49,trim],[15.56,30.79,.62,shadow],[15.72,31,.72,trim],[15.9,31.39,.83,trim]])
    f.box(c,y+h,w,.19,d,2.94,col,true)
  f.text('КОНЦЕРТНИЙ ЗАЛ',c-4.91,y+14.32,1.02,.25,bronze)
  f.text('імені',c+.41,y+14.35,.64,.25,bronze)
  f.text('М.І. ГЛІНКИ',c+5.21,y+14.32,1.02,.25,bronze)
  if(!lod)for(let i=-49;i<=49;i++)f.box(c+i*.304,y+15.26,.13,.19,.46,.27,trim)
  crown(f,c,y+17.27,depth,lod)
  for(const side of sides){
    if(side===f)continue
    const w=side.length,rear=side.u>0&&side.v>0
    if(rear){
      glinkaRearService(side,grade,lod)
      glinkaRearMasonry(side,y,lod)
      continue
    }
    for(const h of [1.9,5.65,15.46])side.box(w/2,y+h,w,.18,.19,.21,trim)
    if(lod===2)continue
    for(let i=0;i<9;i++){
      const x=(i+.5)*w/9
      side.box(x,y+2.24,2.73,10.8,.1,.15,shadow)
      for(let j=0;j<3;j++)side.pane(x,y+2.46+j*3.53,2.47,3.1,.12,j+4)
      side.box(x,y+1.99,3.07,.26,.36,.41,trim)
      side.box(x,y+13,3.07,.26,.36,.41,trim)
    }
  }
}
