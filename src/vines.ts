import {leaf} from './climbers.ts'
import {Face,hash,type Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'
import {arborDepth,arborPosts} from './courtPlan.ts'
import {strip} from './fittings.ts'

// TV5 00:28, 01:17, 03:37. The shoots were bare during filming. The
// density and drop of summer leaves are estimates, tied to the trellis.
function arbor(f:Face,base:number,ground:(u:number,d:number)=>number){
  const depth=arborDepth,top=base+2.747,steel=0x51443a
  for(const u of arborPosts){
    const y=ground(u,depth)
    f.box(u,y-.086,.053,top-y+.13,depth+.028,.057,steel,true)
    for(const v of [.09,2.26,2.67])f.box(u,y+v,.069,.049,depth+.039,.078,0x6f5242,true)
    f.box(u,top,.043,.041,depth+.036,depth+.04,steel,true)
    f.box(u,top-.073,.086,.137,.144,.151,0x584334)
  }
  for(let j=0;j<8;j++)f.box(3.79,top+.034,5.679,j===7?.052:.016,.34+j*.568,j===7?.054:.017,steel,true)
  for(let j=0;j<10;j++)f.box(1+j*.611,top+.061,.018,.017,depth,depth,0x45392f,true)
  for(const [u,sign] of [[1.18,1],[6.364,-1]]){
    const y=ground(u,depth)
    const branch=(i:number,t:number)=>u+Math.sin(t*9+i*.77)*.071+sign*(t*.22+.065*Math.cos(t*13))
    for(let j=0;j<25;j++){
      const a=j/25,b=(j+1)/25
      for(let k=0;k<3;k++)strip(f,branch(k,a),y+a*(top-y),branch(k,b),y+b*(top-y),depth+.015*k,.044-k*.007,[0x3d3124,0x5a402e,0x725238][k])
      if(j>5)strip(f,branch(0,a),y+a*(top-y),branch(1,b),y+b*(top-y),depth+.03,.009,0x463227)
    }
  }
  const greens=[0x6f963b,0x81b555,0x5b852e,0x839d44,0x588849,0x42733a,0x6b923f,0x557730]
  for(let i=0;i<43;i++){
    const x=1.09+hash(771+i)*5.283,z=.41+hash(551+i)*3.76
    const hang=i%5===0,length=hang?.312+hash(191+i)*.622:.081
    const stem=(a:number):Vertex=>[x+Math.sin(1.4*i)*a*.61+Math.sin(8*a)*.071,
      top+.149-length*a*a+.071*Math.sin(6*a+i),z+.22*Math.sin(i+4*a)]
    for(let j=0;j<18;j++){
      const [a,h,d]=stem(j/18),[q,t]=stem((j+1)/18)
      strip(f,a,h,q,t,d,.013,0x68502e)
      for(let k=0;k<6;k++){
        const id=i*533+6*j+k,sz=.121+hash(id+722)*.118,r=k===0?0:.293
        const yy=h+r*(hash(id+673)-.27)
        leaf(f,[a+(hash(id+725)-.47)*r*2,yy,d+(hash(id+91)-.5)*r*2],
          sz,sz*.92,hash(id+442)*3-1.5,hash(id+521)*6.27,greens[id%8],hash(id+131)*1.77-.92)
      }
    }
  }
  // Cable and runners continue across the first two white frames on the right.
  for(let j=0;j<77;j++){
    const pos=(k:number)=>top+.49+Math.sin(k*.18)*.057+.37*k/77
    const x=4.61+j*.145
    strip(f,x,pos(j),x+.145,pos(j+1),.244,.029,0x604027)
    if(j%4===0)strip(f,x,pos(j),x+.231,pos(j)+.237,.246,.013,0x5f462b)
    for(let k=0;k<4;k++)leaf(f,[x+hash(j*19+k)*.19,pos(j)+.232*hash(j+99*k),.26+hash(j+34)*.2],
      .12,.134,k-1.72,hash(j+k)-.58,greens[(j+k)%8],.43)
  }
}

// The red loops at 04:01 are viewed from inside the path. A flat strip
// facing the plants disappears at that angle, so give each line a cross section.
function tie(f:Face,x:number,span:number,d:number,left:number,right:number,low:boolean){
  const point=(i:number,k:number):Vertex=>{
    const t=i/36,theta=Math.PI*k/2,r=low?.009:.013
    const sag=(low?.105:.138)*4*t*(1-t)
    return [x+t*span,left+(right-left)*t-sag+r*Math.cos(theta),d+.021+r*Math.sin(theta)]
  }
  for(let i=0;i<36;i++)for(let k=0;k<4;k++){
    const tone=low?0x9b4b31:i%3===0?0xc15b3a:0xb43321
    f.poly(point(i,k),point(i,k+1),point(i+1,k+1),point(i+1,k),tone)
  }
}

function edging(f:Face,start:number,end:number,d:number,ground:(u:number,d:number)=>number,curb:boolean){
  const n=Math.max(1,Math.round((end-start)/1.62)),step=(end-start)/n
  for(let i=0;i<=n;i++){
    const x=start+step*i,y=ground(x,d),t=.532+hash(i*135)*.169
    f.box(x,y-.066,.039,t+.078,d+.024,.047,0x715044,true)
    f.box(x,y+t,.083,.027,d+.038,.066,0x57433b,true)
    if(i===n)continue
    const h=ground(x+step,d),v=.532+hash((i+1)*135)*.169
    if(curb&&start>7){
      tie(f,x,step,d,y+t*.82,h+v*.82,false)
      tie(f,x,step,d,y+t*.644,h+v*.644,true)
    }else for(const row of [.168,.414]){
      const wire=(a:number)=>(y+row*t/.55)*(1-a)+(h+row*v/.55)*a-.069*a*(1-a)*4
      for(let k=0;k<5;k++)strip(f,x+step*k/5,wire(k/5),x+step*(k+1)/5,wire((k+1)/5),d+.027,.008,0x8b7962)
    }
    if(!curb)continue
    for(let k=0;k<2;k++){
      const u=x+step*(k*.5+.25),b=ground(u,d)
      f.box(u,b-.088,step*.5-.017,.17+hash(i*64+k)*.043,d+.19,.132,0x918779,true)
      f.panel(u,b-.043,step*.5-.024,.12,d+.192,0xd1c6b3,f.batches.basement,1.33,.83)
    }
  }
}

export function vineBeds(f:Face,height:Elevation,short:boolean){
  const ground=(u:number,d:number)=>height(f.x+f.u*u-f.v*d,f.z+f.v*u+f.u*d)
  if(short){
    arbor(f,ground(4,1.6),ground)
    edging(f,.42,6.53,4.59,ground,true)
    edging(f,.41,6.47,1.36,ground,false)
  }else{
    planters(f,ground)
    edging(f,7.04,19.92,2.985,ground,true)
    edging(f,22.99,32.54,2.99,ground,false)
  }
  for(let i=0;i<(short?139:105);i++){
    const u=short?.59+hash(731+i)*5.8:7.58+hash(431+i)*11.72
    const d=short?1.56+hash(i+52)*2.74:3.445+hash(i+41)*.37
    const y=ground(u,d),sz=.127+.21*hash(i+347)
    for(let j=0;j<7;j++){
      const a=j*2.39+i,b=a*.74
      leaf(f,[u+.064*Math.cos(a),y+sz*.23,d+.071*Math.sin(a)],sz*.29,sz,b%2.43-1.24,a,
        [0x709244,0x6ba050,0x54754e,0x8da453][(i+j)%4],Math.sin(a*.48)*.37)
    }
  }
}

// Low, repurposed tyres flank a tree at 00:15. The exact planting spot
// cannot be triangulated, so leave the doors and through paths clear.
function planters(f:Face,ground:(u:number,d:number)=>number){
  for(const [u,z] of [[11.81,3.95],[13.07,4.28],[14.18,4.09]]){
    const y=ground(u,z)
    const point=(i:number,r:number,h:number):Vertex=>[u+r*Math.sin(i*Math.PI/16),y+h,z+r*Math.cos(i*Math.PI/16)]
    const profile=[[.338,-.06],[.359,.028],[.363,.075],[.352,.086],[.363,.097],[.357,.151],[.329,.172],[.253,.19],[.207,.186],[.198,.159],[.198,.122]]
    for(let i=0;i<32;i++){
      for(let j=1;j<profile.length;j++){
        const a=(k:number,t:number)=>point(k,profile[t][0],profile[t][1])
        f.poly(a(i,j-1),a(i+1,j-1),a(i+1,j),a(i,j),j===4?0x221f1f:j>6?0x474642:0x393735,.77+.21*hash(i))
      }
      f.poly([u,y+.127,z],point(i,.207,.124),point(i+1,.207,.124),[u,y+.127,z],0x493a27)
    }
    for(let j=0;j<69;j++){
      const a=j*2.4,r=.189*hash(j+941)
      leaf(f,[u+Math.cos(a)*r,y+.215+.13*hash(j+813),z+Math.sin(a)*r],.075,.177,1.07*Math.sin(a),a,0x779344,.38)
    }
  }
}
