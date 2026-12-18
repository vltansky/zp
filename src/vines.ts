import {roundSection} from './roundSection.ts'
import {leaf} from './climbers.ts'
import {Face,hash,type Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'
import {arborDepth,arborPosts,tyreCentres} from './courtPlan.ts'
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
  grapevine(f,top,ground)
}

// Carry each older cane from the soil, round the supporting steel, then over
// the grid. Its branches must survive an approach from beneath the trellis.
function grapevine(f:Face,top:number,ground:(u:number,d:number)=>number){
  const d=arborDepth
  const greens=[0x63843e,0x83a955,0x587438,0x7b9c42,0x4e7742,0x42733a,0x6b923f,0x557730]
  for(const [root,side] of [[1.158,1],[6.364,-1]]){
    const y=ground(root,d)
    const stalk=(j:number,k:number):Vertex=>{
      const t=j/30,a=t*11+k*Math.PI
      return [root+side*(.015-.131*t+.043*Math.cos(a)+.069*Math.sin(t*12)),
        y-.064+(top-y+.094)*t,d+.056*Math.sin(a)+.04*Math.cos(t*8)]
    }
    for(let i=0;i<2;i++){
      const p=Array.from({length:31},(_,j)=>stalk(j,i))
      roundSection(f,p,i?.023:.041,i?0x604128:0x483020,6,i?.017:.028)
      const arm=(t:number):Vertex=>[p[30][0]+side*(.193*Math.sin(t*7)+2.778*t),
        top+.051+.034*Math.sin(t*22),d-t*3.861+.077*Math.sin(7*t+i)]
      const train=[p[30],...Array.from({length:21},(_,j)=>arm((j+1)/21))]
      roundSection(f,train,.031,0x55381e,6,.012)
      if(i)continue
      for(let j=1;j<=9;j++){
        const [x,h,z]=arm(j/10)
        const span=(j%2?-1:1)*side
        const reach=(t:number):Vertex=>[x+span*1.362*t,h+.049*Math.sin(7*t),z+.158*Math.sin(t*6+j)]
        roundSection(f,[[x,h,z],...Array.from({length:8},(_,j)=>reach((j+1)/8))],.017,0x654325,4,.005)
      }
      const tie=stalk(22,0)
      roundSection(f,[tie,[tie[0]+side*.021,tie[1]+.033,d-.073],
        [tie[0]-.028*side,tie[1]+.056,d+.076],stalk(23,1)],.007,0x886f53,4)
    }
  }
  // Every shoot starts at a cross-wire. Alternate leaves on short petioles so
  // the underside reads as vines, with gaps between the hanging shoots.
  for(let i=0;i<47;i++){
    const x=1.056+(i%9)*.611,z=.646+hash(551+i)*3.355
    const hang=i%5===0,drop=hang?.312+hash(191+i)*.622:.081
    const point=(t:number):Vertex=>[x+Math.sin(1.4*i)*t*.61+Math.sin(8*t)*.071,
      top+.073+.118*Math.sin(Math.PI*t)-drop*t*t+.062*Math.sin(7*t),z+.22*Math.sin(i+4*t)]
    const shoot=Array.from({length:16},(_,j)=>point(j/15))
    roundSection(f,shoot,.009,0x68502e,4,.003)
    for(let j=1;j<16;j++){
      const [u,h,q]=shoot[j]
      for(const side of [-1,1]){
        const id=i*533+6*j+side,sz=.137+hash(id+722)*.114
        const a=hash(id+521)*6.27
        const foot:Vertex=[u+side*.127*Math.cos(a),h+.093*(hash(id+34)-.45),q+side*.133*Math.sin(a)]
        roundSection(f,[shoot[j],foot],.004,0x66793d,3,.002)
        for(let k=0;k<2;k++){
          const [x,y,z]=foot,tilt=side*(.397+hash(id+k+44)*1.22),size=k?sz*.76:sz
          leaf(f,[x+Math.sin(tilt)*Math.cos(a)*size*.28,y-.024*k,z+Math.sin(tilt)*Math.sin(a)*size*.28],
            size,size*.94,tilt,a+k*.87,greens[(id+k)%8],hash(id+k+131)*1.47-.73)
        }
      }
    }
  }
  // TV5 shows a runner above the short-wing grille. Its precise summer
  // extension and leafing are estimates. Keep it embedded in the support.
  const point=(k:number):Vertex=>[4.61+k*.145,top+.49+Math.sin(k*.18)*.057+.37*k/77,.312+.024*Math.sin(k*.37)]
  const runner=Array.from({length:78},(_,i)=>point(i))
  roundSection(f,[[3.756,top+.053,.464],[4.37,top+.159,.288],...runner],.027,0x604027,6,.009)
  for(let j=0;j<77;j++){
    const [x,h,z]=runner[j]
    const sign=j%3?1:-1,len=sign*(.061+hash(j+76)*.168)
    if(j%2===0)roundSection(f,[runner[j],[x+.121,h+len*.66,z+.045],[x+.229,h+len,z+.106]],.008,0x5f462b,4,.003)
    for(let k=0;k<4;k++){
      leaf(f,[x+hash(j*19+k)*.19,h+len*hash(j+99*k),z+.084*hash(j+34)],
        .113,.14,k-1.72,hash(j+k)-.58,greens[(j+k)%8],.43)
    }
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
  for(const [u,z] of tyreCentres){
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
