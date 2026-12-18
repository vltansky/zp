import {sheet,sidePlane} from './cladding.ts'
import {Face,hash} from './masonry.ts'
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
// than the windows. Carry the ribs around the return behind the corner flashing.
export function linedBay(f:Face,x:number,y:number){
  const d=1.189,w=2.91,ivory=0xeee0ca
  f.box(x,y-.157,w+.075,.167,d+.047,d+.1,0x796254,true)
  f.box(x,y-.17,w,.025,d+.04,d+.05,0xbcab92,true)
  f.box(x,y-.04,w,1.05,d,d+.052,ivory,true)
  sheet(f,x,y-.032,w,1.038,d+.012,0xffefe4,.061)
  for(let i=0;i<5;i++){
    const u=x+(i-2)*.562
    f.pane(u,y+1,.558,1.587,d-.029,[6,1,4,8,5][i],0xe2e6db)
  }
  for(let i=0;i<6;i++)f.box(x+(i-2.5)*.562,y+.973,.05,1.67,d+.015,.092,0xe5dcc9)
  for(const h of [.977,2.301,2.564])f.box(x,y+h,w,.057,d+.074,.152,0xe1dace)
  for(const s of [-1,1]){
    const edge=x+s*w*.5
    f.box(edge,y-.109,.042,2.728,d+.019,d+.033,ivory,true)
    const side=new Face(...sidePlane(f,edge+s*.021,d,s),f.batches)
    sheet(side,d/2,y-.032,d,2.584,.009,0xffefe4,.061)
    for(const v of [.085,.974,2.446])for(const z of [.18,.895])f.box(edge+s*.037,y+v,.017,.023,z,.024,0x837569,true)
    f.box(edge,y-.116,.094,.072,d+.063,d+.09,0x765749,true)
  }
  f.box(x,y+2.616,w+.188,.09,d+.139,d+.195,0x5c4f45,true)
  f.box(x,y+2.69,w+.195,.037,d+.153,d+.207,0x9e8068,true)
  f.patina(x,y-.62,w,.447,.043,0)
}

export function landingWindow(f:Face,x:number,y:number,upper:boolean){
  const w=1.332,h=1.654,col=upper?0x917256:0x755438
  opening(f,x,y,w,h,4,true,'landing')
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
  f.panel(x,y-.046,1.487,.068,.316,0xb7a697,b.basement,.54,.54)
  for(let j=0;j<5;j++){
    const a=.15+.031*j
    f.poly([x-.7,y+.026,a],[x+.7,y+.026,a],[x+.7,y+.026,a-.009],[x-.7,y+.026,a-.009],0x6c635a)
  }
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
  // The pull masks the cylinder on axis. Seat the key escutcheon to
  // its left with enough space to turn a key behind the projecting bar.
  f.box(u-.084,y+.902,.065,.106,.121,.033,0x583c33)
  f.box(u-.084,y+.928,.042,.044,.139,.021,0xb99e76)
  f.panel(u-.084,y+.938,.008,.022,.141,0x291e19)
  f.box(u,y+.794,.011,.431,.235,.033,0x9c775e,true)
  f.patina(x-.12,y+.074,1.02,.229,.111,1)
  for(let k=0;k<85;k++){
    const t=k*2.4,r=.025+.139*hash(k*13+101)**2
    const h=y+.95+Math.cos(t)*r*.77,a=u-.084+Math.sin(t)*r
    strip(f,a,h,a+Math.sin(t)*.028,h+.011*Math.cos(t),.099,.002+hash(k+5)*.004,k%3?0xa4694b:0x522e29)
  }
  // Dark folded edges and a bottom return anchor the smaller fixed leaf.
  f.box(x+.315,y+.138,.03,1.986,.113,.024,0x542c29)
  f.panel(x+.308,y+.14,.012,1.978,.115,0xb47359,b.steel,.64)
  f.panel(x+.337,y+.14,.011,1.982,.109,0x25191a)
  for(const dir of [-1,1]){
    const v=x+dir*.64
    f.box(v,y+.035,.033,2.079,.138,.047,0x653833)
    f.panel(v-dir*.012,y+.143,.007,1.956,.141,0xc28a61,b.steel,.77)
  }
  intercom(f,x-.788,y+1.183)
  for(let i=0;i<34;i++){
    const side=i%2?1:-1,dx=x+side*(1.734+hash(i+117)*.38)
    repair(f,dx,y+.58+1.83*hash(i+808),.025+.095*hash(711+i),.013+.079*hash(i+23),i+107,0xf1b095)
  }
}

// The entry is partly blocked in the report. The aluminium call panel
// is an inference and has no flat numbers or working access codes.
function intercom(f:Face,x:number,y:number){
  f.box(x,y,.136,.296,.205,.064,0x463832)
  f.panel(x,y+.005,.124,.284,.207,0xb0a090,f.batches.steel,.27,.67)
  f.box(x,y+.177,.102,.052,.212,.009,0x302d29)
  for(let j=0;j<4;j++)f.panel(x,y+.238+.009*j,.085,.004,.21,0x443d35)
  for(const side of [-1,1]){
    f.panel(x+side*.049,y+.275,.008,.008,.211,0x584c40)
    f.panel(x+side*.049,y+.011,.008,.008,.211,0x584c40)
  }
  f.panel(x,y+.054,.095,.109,.211,0x473b36)
  for(let i=0;i<12;i++){
    const u=x+((i%3)-1)*.03,h=y+.058+Math.floor(i/3)*.026
    f.box(u,h,.024,.021,.218,.009,i%5?0xafa08d:0x90806d)
    f.panel(u,h+.006,.006,.008,.22,0x514a44)
  }
  f.box(x,y+.011,.041,.036,.229,.023,0x39322c)
  f.panel(x,y+.018,.022,.022,.231,0xbaac91)
}
