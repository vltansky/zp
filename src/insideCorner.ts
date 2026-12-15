import {Face,hash,type Vertex} from './masonry.ts'
import {opening,strip} from './fittings.ts'
import {repair,rim} from './windowDetails.ts'

// TV5 04:00–04:02 gives the silhouette, rail and fascia. The interior
// joinery is inferred from adjacent doors. Leave the recess behind it dark.
export function gallery(f:Face,x:number,y:number){
  const frame=0x754936,metal=0x58352e,d=1.06
  f.panel(x,y,1.75,2.76,.034,0x422e24)
  f.pane(x+.36,y+.096,.818,2.486,.049,9,0xb8a89f)
  f.pane(x-.435,y+.82,.726,1.755,.047,6,0xaea69c)
  f.box(x+.363,y+.05,.824,.624,.079,.045,frame)
  for(const u of [-.815,-.056,.764])f.box(x+u,y+.026,.067,2.582,.108,.08,frame)
  for(const h of [.727,2.08,2.588])f.box(x,y+h,1.655,.053,.119,.074,frame)
  f.box(x,y-.206,2.209,.216,d,d+.026,0x5b3e33,true)
  f.panel(x,y-.171,2.173,.171,d+.009,0x966853,f.batches.basement,1.24)
  f.box(x,y-.072,2.251,.063,d+.033,d+.079,metal,true)
  for(const s of [-1,1]){
    f.box(x+s*1.067,y,.041,.975,d,.041,metal,true)
    for(let j=0;j<8;j++)f.box(x+s*1.067,y,.019,.945,j*.144+.019,.023,metal,true)
    for(const h of [.114,.794,.954])f.box(x+s*1.067,y+h,.044,.032,d+.041,d+.067,metal,true)
    f.box(x+s*.775,y-.38,.057,.186,d-.101,d-.14,metal,true)
  }
  for(const h of [.084,.78,.94])f.box(x,y+h,2.192,h>.9?.054:.032,d+.03,.051,metal,true)
  for(let j=0;j<=16;j++){
    const u=x+(j-8)*.132
    f.box(u,y+.008,.018,.935,d,.026,j%3?metal:0x804531,true)
    if(j<16)for(const s of [-1,1])strip(f,u+.066,y+.634,u+.066+s*.066,y+.425,d+.023,.016,0x744031)
  }
  f.patina(x,y-.65,2.127,.42,.049,0)
}

// At grazing angles the ribbed end and soffit cover more of the photograph
// than the windows. Project real ribs around the end of the neighbouring bay.
export function linedBay(f:Face,x:number,y:number){
  const d=1.189,w=2.91,ivory=0xeee0ca
  f.box(x,y-.157,w+.075,.167,d+.047,d+.1,0x796254,true)
  f.box(x,y-.17,w,.025,d+.04,d+.05,0xbcab92,true)
  f.box(x,y-.04,w,1.05,d,d+.052,ivory,true)
  f.panel(x,y-.032,w,1.038,d+.011,0xffefe4,f.batches.steel,1.51)
  for(let i=0;i<47;i++){
    const u=x+(i-23)*.061
    f.box(u,y-.023,.014,1.019,d+.029,.025,0xe2d3c9)
  }
  for(let i=0;i<5;i++){
    const u=x+(i-2)*.562
    f.pane(u,y+1,.558,1.587,d-.029,[6,1,4,8,5][i],0xe2e6db)
  }
  for(let i=0;i<6;i++)f.box(x+(i-2.5)*.562,y+.973,.05,1.67,d+.015,.092,0xe5dcc9)
  for(const h of [.977,2.301,2.564])f.box(x,y+h,w,.057,d+.074,.152,0xe1dace)
  for(const s of [-1,1]){
    const edge=x+s*w*.5
    f.box(edge,y-.109,.042,2.728,d+.019,d+.033,ivory,true)
    for(let i=0;i<19;i++)f.box(edge+s*.026,y-.032,.024,2.584,.043+i*.061,.015,0xe1d9cc,true)
    for(const v of [.085,.974,2.446])for(const z of [.18,.895])f.box(edge+s*.037,y+v,.017,.023,z,.024,0x837569,true)
    f.box(edge,y-.116,.094,.072,d+.063,d+.09,0x765749,true)
  }
  f.box(x,y+2.616,w+.188,.09,d+.139,d+.195,0x5c4f45,true)
  f.box(x,y+2.69,w+.195,.037,d+.153,d+.207,0x9e8068,true)
  f.patina(x,y-.62,w,.447,.043,0)
}

export function landingWindow(f:Face,x:number,y:number,upper:boolean){
  const w=1.332,h=1.654,col=upper?0x917256:0x755438
  opening(f,x,y,w,h,4,true)
  rim(f,x,y,w,h,col,4)
  for(const k of [-1,1])f.panel(x+k*.224,y+.071,.029,1.499,.118,col)
  f.box(x,y-.069,w+.174,.084,.224,.181,0x9f8676)
  f.patina(x,y-.487,w+.186,.391,.032,0)
}

// An inset number is an orientation aid based on the resident's description.
// Keep the wear around and below the lock local to this one sheet of steel.
export function entranceTwo(f:Face,x:number,y:number){
  const b=f.batches
  f.box(x-.108,y+2.295,.241,.208,.146,.082,0x342f2a)
  f.panel(x-.108,y+2.305,.217,.184,.15,0xe2dbcd,b.steel,.42)
  f.text('2',x-.108,y+2.311,.168,.158,0x5c3127)
  for(const dx of [-.092,.092])f.box(x-.108+dx,y+2.39,.013,.012,.168,.022,0x5b4d41)
  f.box(x,y-.046,1.49,.071,.314,.37,0x93887c,true)
  f.panel(x,y+.031,1.298,.098,.113,0x49312a,b.steel,.93)
  f.panel(x,y+.047,1.253,.042,.118,0x624436,b.basement,1.32)
  for(const v of [.19,1.763]){
    f.box(x+.647,y+v,.063,.169,.155,.072,0x312923,true)
    for(const end of [0,.111])f.box(x+.647,y+v+end,.069,.014,.16,.077,0x714938)
  }
  for(const a of [-1,1]){
    const u=x+a*.627
    f.panel(u,y+.064,.008,2.01,.11,0x261e1b)
    f.panel(x+.742*a,y+.067,.026,2.016,.18,0x573b31)
    for(let k=0;k<11;k++){
      const h=y+.25+hash(k+77)*1.56
      f.panel(u-.024*a,h,.009,.014+.055*hash(k+96),.125,0x936f58)
    }
  }
  const u=x-.378
  f.box(u,y+.805,.091,.411,.124,.024,0x322522)
  f.box(u,y+.928,.043,.041,.147,.039,0x95877d)
  f.panel(u,y+.937,.016,.016,.153,0x291e19)
  f.box(u,y+.794,.011,.431,.235,.033,0x9c775e,true)
  f.patina(x-.12,y+.074,1.02,.229,.111,1)
  for(let k=0;k<198;k++){
    const t=k*2.4,r=.297*hash(k*13+101)
    const h=y+1.015+Math.cos(t)*r*.78
    f.panel(u+Math.sin(t)*r,h,.003+hash(987+k)*.015,.002+.009*hash(77+k),.117,k%4?0x68443b:0x896556)
  }
  for(let i=0;i<34;i++){
    const side=i%2?1:-1,dx=x+side*(1.734+hash(i+117)*.38)
    repair(f,dx,y+.58+1.83*hash(i+808),.025+.095*hash(711+i),.013+.079*hash(i+23),i+107,0xf1b095)
  }
}

// Eroded lime coat at the asphalt edge. Sample fixed seeds so the contour
// stays stable when the courtyard unloads and streams back into view.
export function spalledBase(f:Face,y:number){
  // The broken top edge casts a shallow continuous shadow. The return
  // is trimmed at the two metal doors rather than crossing the threshold.
  for(const [l,r] of [[.24,3.58],[7.02,19.64],[23.108,34.67]]){
    const n=Math.ceil((r-l)/.074)
    const point=(i:number,k:number):Vertex=>[
      l+(r-l)*i/n,y+.375+hash(i*11)*.045+k*.073,.072+hash(i*7)*.027+.037*Math.sin(i*.28)-k*.011
    ]
    for(let i=0;i<n;i++){
      const a=point(i,0),b=point(i+1,0),c=point(i+1,1),d=point(i,1)
      f.poly(a,b,c,d,0xb5a89d,.73+hash(538+i)*.34)
      f.poly(d,c,[c[0],c[1],0],[d[0],d[1],0],0xc9b7a8)
      f.poly([a[0],a[1]-.063,.024],[b[0],b[1]-.063,.024],b,a,0x9e9187,.71)
    }
  }
  const count=326
  for(let i=0;i<count;i++){
    const u=1+hash(i*36+81)*22.5
    if(Math.abs(u-5.298)<1.74||Math.abs(u-21.38)<1.74)continue
    const h=y+.357-.55*hash(i+481)**1.95,w=.033+.171*hash(i*2+963)
    const ring=(k:number):Vertex=>{
      const a=k*Math.PI/6,r=.61+hash(i*23+(k%12))*.62
      return [u+Math.cos(a)*w*r,h+Math.sin(a)*w*.426*r,.038+.012*hash(i*32+k%12)]
    }
    for(let k=0;k<12;k++){
      const m:Vertex=[u,h,.049+.006*hash(i)],tone=[0xb5a99d,0xb5aca0,0xbba999,0xc5b8ac][i%4]
      for(const v of [m,ring(k),ring(k+1),m])f.vertex(f.batches.paint,v,tone,v[0]*1.59,v[1]*1.59,.91+.17*hash(i+k+65))
      f.batches.paint.quad()
    }
  }
}
