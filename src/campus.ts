import type {Face, Vertex} from './masonry.ts'

// Building rings may be reversed when the street-facing wall is built.
// The caller passes the edge number in the original survey, shared with entrances.
export const civicFront=(id:number,edge:number)=>id===156580012?[17,18,19,20,21,22,23,24,25].includes(edge):
  id===5674898&&[7,9,11].includes(edge)
export const collegeBays=(w:number)=>Array.from({length:6},(_,i)=>1.42+i*(w-2.84)/5)
export const stationPiers=(w:number)=>[.5,w/2,w-.5]

const stone=0xffe5c9,peach=0xf8cba0,granite=0x575552

function arch(f:Face,x:number,y:number,d:number,w:number,h:number,depth:number,c=stone){
  const point=(j:number,t:number,k:number):Vertex=>{
    const a=j/16
    return [x+(a-.5)*w,y+4*h*a*(1-a)+t,d-k]
  }
  for(let i=0;i<16;i++){
    f.poly(point(i,0,0),point(i+1,0,0),point(i+1,.18,0),point(i,.18,0),c)
    f.poly(point(i,0,depth),point(i+1,0,depth),point(i+1,0,0),point(i,0,0),c,.69)
    f.poly(point(i,.18,.043),point(i+1,.18,.043),[x+((i+1)/16-.5)*w,y+h+.23,d-.043],[x+(i/16-.5)*w,y+h+.23,d-.043],peach)
  }
}
function rail(f:Face,x:number,y:number,w:number,d:number,c:number){
  f.box(x,y,w,.09,d,.24,c,true)
  f.box(x,y+.09,w-.067,.09,d-.043,.2,stone,true)
}

function sash(f:Face,x:number,y:number,w:number,h:number,d:number,tint:number,c:number){
  f.panel(x,y-.048,w+.119,h+.118,d,0x302823)
  f.pane(x,y,w,h,d+.013,2,tint)
  for(const side of [-.5,0,.5])f.box(x+side*w,y,.063,h,d+.071,.078,c)
  for(const t of [0,.66,1])f.box(x,y+t*h,w,.059,d+.082,.091,c)
  f.box(x,y-.122,w+.25,.116,d+.134,.149,0x8c7967)
}

function seal(f:Face,x:number,y:number,d:number,r:number){
  const p=(i:number,s:number,v:number):Vertex=>[x+r*s*Math.cos(i*Math.PI/20),y+r*s*Math.sin(i*Math.PI/20),v]
  for(let i=0;i<40;i++){
    f.poly([x,y,d],p(i,.951,d),p(i+1,.951,d),[x,y,d],0xe5d5bf)
    f.poly(p(i,.864,d+.11),p(i,1,d),p(i+1,1,d),p(i+1,.864,d+.11),stone)
    f.poly(p(i,.864,d+.11),p(i+1,.864,d+.11),p(i+1,.777,d),p(i,.777,d),0xc5b299)
    if(i%2===0)f.poly(p(i,.26,d),p(i,.76,d+.051),p(i+1,.76,d+.051),p(i,.26,d),0xf6e9d4)
  }
}

function pavilion(f:Face,base:number,top:number){
  const m=f.length/2,roof=top+2.56
  f.box(m,top-.39,f.length,3.01,.534,3.564,peach,true)
  f.panel(m,base,f.length,top-base-.387,.064,peach,f.batches.stucco,2.3)
  const piers=stationPiers(f.length)
  for(const x of piers){
    f.box(x,base-.16,1.32,roof-base-.51,2.91,1.44,peach,true)
    f.box(x,base-1.7,1.52,3.06,3.07,1.78,granite,true)
    f.panel(x,base-1.68,1.505,3.01,3.077,0x999895,f.batches.basement,1.7)
    for(let i=0;i<20;i++)f.panel(x,base+1.69+.517*i,1.305,.009,2.915,0xcfaa8a)
    f.box(x,base+6.91,1.687,.076,3.087,1.837,0x776452,true)
    f.box(x,base+1.34,1.53,.078,3.075,1.79,0x88817a,true)
    for(const y of [base+6.62,roof-1.59]){
      f.box(x,y,1.46,.18,3,1.58,0xc59773,true)
      f.box(x,y+.188,1.67,.129,3.09,1.74,stone,true)
      f.box(x,y+.318,1.88,.148,3.155,1.94,0xcfab89,true)
      f.box(x,y+.47,1.95,.106,3.196,2,stone,true)
      for(let k=-4;k<=4;k++)f.box(x+k*.141,y-.12,.089,.193,2.975,.1,stone)
    }
    f.box(x,roof-1.017,1.65,1.75,3.097,1.91,peach,true)
    rail(f,x,roof-.32,1.87,3.219,0xb89374)
  }
  for(const sign of [-1,1]){
    const u=m+sign*(m-.5)*.5
    arch(f,u,roof-1.11,3.217,m-.43,.469,3.24)
    f.box(u,base-1.95,m-.33,1.955,2.963,2.99,granite)
    f.panel(u,base-1.94,m-.33,1.921,2.967,0xa39c91,f.batches.basement,1.61)
    for(let k=-6;k<=6;k++)f.box(u+.216*k,base-.085,.024,.553,2.884,.033,0x3b3a35,true)
    f.box(u,base+.42,m-.45,.042,2.89,.046,0x3b3a35,true)
    for(let j=0;j<3;j++)sash(f,u,base+.35+j*3.8,1.22,1.89,.093,0x897868,0x47382d)
  }
  for(let i=0;i<=4;i++){
    f.box(.06+(f.length-.12)*i/4,roof+.315,.054,1.28,3.094,.058,0xcaa17e)
  }
  f.box(m,roof-.346,f.length+.42,2.015,3.063,6.15,peach,true)
  f.box(m,roof-.337,f.length+.63,.181,3.19,6.4,0xd4ab84,true)
  f.box(m,roof+.237,f.length+.63,.061,3.192,6.448,0xa4795b,true)
  f.box(m,roof+.081,f.length+1.1,.182,3.319,6.56,stone,true)
  f.box(m,roof+1.616,f.length+.61,.094,3.128,6.26,0x967c6a,true)
  for(let j=0;j<6;j++){
    const x=.72+j*(f.length-1.44)/5
    f.box(x,roof+1.696,.049,.66,3.02,.059,0x504944,true)
    f.box(x,roof+1.691,.52,.04,3.081,.272,0x443b33,true)
  }
  f.sign(m,roof+1.798,f.length,1.44,3.12,f.z<6091?2:3)
  f.panel(m,base+1.76,.89,.52,.134,0x4b4945)
  f.box(m,base+4.82,.063,1.65,.45,.082,0x433f33,true)
  for(const [y,c] of [[5.77,0x2559b0],[5.44,0xefc648]])f.poly(
    [m-1.07,base+y-.1,.941],[m,base+y,.47],[m,base+y+.34,.47],[m-1.07,base+y+.24,.941],c)
}

function crown(f:Face,x:number,y:number){
  // Model the silhouette over the booking hall. The flanking reliefs have
  // indistinct contours in the available photograph, so omit facial detail.
  for(let i=-2;i<=2;i++)f.box(x+i*.854,y-.481,.077,.484,.823,.866,0x736e67,true)
  f.box(x,y,4.05,.119,.84,1.11,granite,true)
  f.box(x,y+.125,3.06,.475,.632,1.29,0xddd2bb,true)
  seal(f,x,y+1.282,.738,.795)
  for(const side of [-1,1]){
    const u=x+side*1.14
    f.box(u,y+.581,.358,1.282,.616,.483,0xd7cebd,true)
    for(let i=-3;i<=3;i++)f.box(u+i*.095,y+1.11,.095,.76-.033*i*i,.656-.013*i*i,.464,0xddd5c1,true)
    f.box(u+side*.364,y+1.3,.483,.133,.649,.142,0xdec9ad,true)
    f.box(u+side*.454,y+2.09,.27,.226,.624,.263,0xdcd5c3,true)
    for(let j=-2;j<=2;j++)f.box(u+j*.086,y+.61,.052,1.034,.677,.19,0xf3e9d5)
    seal(f,u,y+2.034,.61,.201)
    f.box(u+side*.25,y+.675,.13,1.08,.561,.185,0xd7cebd,true)
    f.box(u+side*.45,y+.62,.083,1.76,.513,.15,0xc8beaa,true)
  }
  f.panel(x,y+1.949,.52,.625,.812,0x264180)
  for(const j of [-1,0,1])f.box(x+j*.139,y+2.08,.047,j?.312:.416,.832,.043,0xd5bb69)
}

export function station(f:Face,y:number,top:number,edge:number){
  const m=f.length/2,base=y+1
  f.box(m,y-1.51,f.length,2.51,.189,.29,granite)
  if(edge===19||edge===23){pavilion(f,base,top);return}
  if(edge%2===0){
    f.panel(m,base,f.length,top-base,.111,peach,f.batches.stucco,2.61)
    for(const t of [base+6.88,top-.413])rail(f,m,t,f.length,.261,0xc39a75)
    for(let j=0;j<3;j++)sash(f,m,base+.71+j*3.8,.662,1.556,.15,0x8e8275,0x463f36)
    return
  }
  const central=edge===21
  const cornice=central?top:top-1.54
  f.panel(m,base,f.length,top-base,.058,peach,f.batches.stucco,2.8)
  f.box(m,cornice-.471,f.length+.108,.921,.355,.418,peach)
  rail(f,m,cornice+.451,f.length+.33,.49,0xdfaf86)
  rail(f,m,cornice-.569,f.length+.165,.422,0xc39976)
  const n=central?3:Math.round(f.length/4.26),spacing=f.length/n
  for(let i=0;i<n;i++){
    const x=(i+.5)*spacing,w=spacing*(central?.73:.633)
    for(let j=0;j<2;j++){
      const h=(cornice-base-.996)/2
      sash(f,x,base+.12+j*h,w,h-.192,.109,0xbab4a8,0x473a33)
      arch(f,x,base+h+j*h-.27,.331,w+.386,.215,.149)
    }
  }
  if(!central)return
  for(let i=0;i<4;i++){
    const x=.39+(f.length-.78)*i/3
    f.box(x,base,.66,top-base-.51,.421,.43,peach)
    for(const v of [base+5.4,top-1.05])rail(f,x,v,.932,.536,0xc49b7d)
  }
  f.box(m,base,4.48,5.934,.727,.784,peach)
  for(const s of [-1,1]){
    const x=m+s*1.964
    f.box(x,base,.636,5.97,.871,.352,peach)
    rail(f,x,base+5.78,1.02,.98,0xbd936f)
  }
  f.panel(m,base+3.44,3.29,2.423,.731,0xc0a991,f.batches.stucco,1.6)
  seal(f,m,base+4.714,.752,.938)
  for(const side of [-1,1])for(let k=0;k<5;k++){
    seal(f,m+side*(.394+.222*k),base+5.621-.033*k*k,.781,.175)
    seal(f,m+side*(.556+.202*k),base+3.793+.041*k*k,.766,.119)
  }
  arch(f,m,base+3.071,.96,3.31,.67,.244)
  f.panel(m,base+3.05,1.847,.462,.957,0x382d27)
  f.box(m,base+3.164,1.278,.301,.995,.052,0x292529)
  for(let i=-1;i<=1;i++)f.box(m+i*.476,base+3.506,.033,.109,.997,.044,0x382c22)
  f.box(m,base,4.57,3.122,1.34,1.35,0x484644)
  f.box(m,base+3.081,4.75,.09,1.43,1.516,0x6e5a52)
  for(let i=-2;i<=2;i++){
    const x=m+i*.827
    f.pane(x,base+.12,.775,2.746,1.364,2,0xa2dbbe)
    f.box(x+.387,base+.07,.046,2.882,1.394,.081,0x5c4740)
    f.panel(x,base+1.469,.131,.131,1.381,0xd5a250)
  }
  crown(f,m,top+.639)
}

export function collegeWing(f:Face,y:number,top:number,edge:number){
  const w=f.length,m=w/2,portal=edge===9
  const cream=0xe4d4bb
  f.panel(m,y+1.28,w,top-y-1.28,.063,0xc1ab90,f.batches.stucco,2.48,.81)
  f.panel(m,y-1.94,w,3.24,.068,0x8d392f,f.batches.stucco,2.31,.78)
  for(let i=0;i<7;i++)f.panel(m,y+1.17-i*.395,w,.027,.081,0x622516)
  rail(f,m,y+1.19,w,.238,0x9b513e)
  f.box(m,top-.35,w+.24,.283,.443,.553,0xb79875)
  f.box(m,top-.112,w+.58,.183,.591,.685,cream)
  const n=portal?5:8,space=portal?(w-2.84)/5:(w-1.3)/n
  for(let i=0;i<n;i++){
    const x=m+(i-(n-1)/2)*space
    for(let j=0;j<3;j++){
      const entrance=portal&&j===0&&i>0&&i<4
      const h=entrance?y+1.31:y+1.79+j*4.05
      sash(f,x,h,entrance?2.04:1.939,entrance?3.52:2.71,.107,0xa7a294,0xc8bb9e)
      if(entrance)f.panel(x,h+.096,1.837,.649,.207,0x62422a)
      else f.panel(x,h+2.772,2.091,.25,.111,cream)
    }
    if(portal)continue
    sash(f,x,y-.768,1.643,1.354,.103,0x957f73,0x5b3d32)
    arch(f,x,y+.561,.186,1.996,.111,.092,0x853424)
  }
  if(portal){
    const piers=collegeBays(w)
    for(const [i,x] of piers.entries()){
      f.box(x,y+1.39,.879,11.75,.396,.461,cream)
      if(!i)continue
      const u=(x+piers[i-1])/2
      arch(f,u,top-1.156,3.136,space-.99,.448,3.161,cream)
      f.box(u,top-.478,space-.98,.281,3.093,3.18,cream,true)
    }
    f.box(m,top+5.309,.099,3.199,2.91,.119,0x43392c,true)
    return
  }
  for(let i=0;i<=n;i++){
    const x=.65+i*space
    f.box(x,y+1.31,.418,top-y-1.67,.383,.44,cream)
    f.panel(x,y+1.37,.407,top-y-1.86,.388,0xe5d1ac,f.batches.stucco,2)
    for(const h of [y+1.53,y+5.47,top-.91])rail(f,x,h,.654,.463,0xcfb995)
  }
  // Front hip and the small red roof openings visible in the winter view.
  const inset=edge===11?6.7:0
  f.poly([-.31,top,.465],[w+.31,top,.465],[w+inset-6.7,top+2.615,-7.165],[inset,top+2.615,-7.165],0x8e766a)
  const u=edge===11?w*.607:w*.39
  f.box(u,top+.41,1.66,.869,-1.974,2.361,0x864130,true)
  f.panel(u,top+.687,1.214,.49,-1.938,0x422927)
  for(let i=-4;i<=4;i++)f.panel(u+i*.13,top+.691,.045,.48,-1.925,0x946758)
  const peak:Vertex=[u,top+2.006,-1.796]
  f.poly([u-1,top+1.18,-1.797],[u+1,top+1.18,-1.797],peak,peak,0x723424)
  for(const side of [-1,1]){
    const x=u+side*1.06
    const a:Vertex=[x,top+1.18,-1.75],b:Vertex=[u,top+1.984,-5.141],c:Vertex=[x,top+1.18,-4.03]
    if(side>0)f.poly(peak,a,c,b,0x824334)
    else f.poly(a,peak,b,c,0x824334)
  }
  f.box(edge===11?9.39:w-9.39,top+1.75,.827,1.31,-6.347,.848,0x594a41,true)
  f.box(edge===11?9.39:w-9.39,top+3.066,1.124,.26,-6.2,1.12,0x59483e,true)
}
