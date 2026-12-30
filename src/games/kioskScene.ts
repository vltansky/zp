import {tr} from '../i18n.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {World} from '../geography.ts'
import type {Person} from '../footTraffic.ts'
import {hospitalAngle,hospitalRow,unitDetail} from '../hospitalRow.ts'
import {places,trayRoom,type Food,type Guest,type Kiosk} from './kiosk.ts'
import {castSeed,customer,walkTo,type Look} from './customers.ts'
import {Kit,canvas,discard,finished,grain,patch,type Vec} from './kit.ts'

// The shawarma row on Peremohy Street by the hospital stop. The booth is
// ts/1346 of hospitalRow.ts, the small one by the walk to the hospital. Its window is seen from inside, so
// the counter below is staged just in front of the mapped facade.
const mapped=unitDetail(hospitalRow.get('ts/1346')!)
export const booth={x:mapped.p[0][0],z:mapped.p[0][1],angle:hospitalAngle}
export const boothPoint=(u:number,v:number):[number,number]=>{
  const c=Math.cos(booth.angle),s=Math.sin(booth.angle)
  return [booth.x+u*c-v*s,booth.z+u*s+v*c]
}
// The lens stays outside the mapped facade. The staged counter begins far
// enough away for the buttons below it not to cover the food.
const eye={y:1.66,z:1.5},line=4.56,stand=1
const foods:Food[]=['pie','kvass','coffee','shawarma']

// What a trade adds to a face. The guest says who they are, the seed does the
// rest, and a name missing here is still the right person. Shirts are places
// in the crowd's own palette.
const wear:{[name:string]:Pick<Look,'cap'|'shirt'>}={
  Медсестра:{shirt:1},Лікар:{shirt:1},Таксист:{cap:true},Металург:{shirt:0},Дачник:{cap:true,shirt:7},Рибалка:{cap:true,shirt:7},Двірник:{shirt:4},'Кур’єр':{cap:true}
}
// The shop calls its customers in the player's language.
const worn=Object.fromEntries(Object.entries(wear).map(([name,look])=>[tr(name),look]))

const steel=0xb4aea4,dark=0x23272a
const slab=(w:number,h:number,d:number,r=.02)=>new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.01,h/2.01,d/2.01))
// A baked pyrizhok: pointed ends and a pinched seam along the top.
function pyrizhok(seed:number){
  const geo=new T.SphereGeometry(1,26,16),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),end=1-.34*x*x*x*x
    const seam=Math.max(0,y)*Math.exp(-(((z+.05*Math.sin(x*4+seed))/.13)**2))*(.1+.05*Math.sin(x*19+seed*2))
    const lump=1+.03*Math.sin(x*3.1+seed)*Math.cos(z*4+seed*1.7)
    p.setXYZ(i,x*.066,(y<0?y*.7:y+seam)*.031*lump,z*end*.036*lump)
  }
  geo.computeVertexNormals()
  return geo
}
// A turned solid from a [radius, height] outline.
const lathe=(line:[number,number][],sides=28)=>new T.LatheGeometry(line.map(([r,y])=>new T.Vector2(r,y)),sides)
const dish:{[k in Food]:(k:Kit)=>Kit}={
  pie:k=>k.finish(.9).box([0,.003,0],[.17,.002,.11],0xe9e4d6,[0,.12,0]).finish(.55,0,grain.crust).shape(pyrizhok(3),[0,.026,0],0xc98d45),
  // A clear plastic cup reads as its drink, so the wall takes its colour.
  kvass:k=>k.finish(.08).shape(lathe([[0,.001],[.031,.001],[.033,.006],[.0405,.112],[.0405,.113],[0,.113]]),[0,0,0],0x4a200c)
    .finish(.12).shape(lathe([[.0405,.112],[.0425,.137],[.0445,.139],[.0435,.141],[.041,.137],[.0395,.125]]),[0,0,0],0xd9d3c6)
    .finish(.95,0,grain.crust).shape(new T.SphereGeometry(.0405,22,8,0,Math.PI*2,0,Math.PI/2),[0,.111,0],0xd8bf94,[1,.36,1]),
  coffee:k=>k.finish(.75).shape(lathe([[0,.002],[.026,.002],[.027,0],[.0355,.092],[.0375,.094],[.0368,.0965],[.0345,.094],[.0335,.086]]),[0,0,0],0xeeebe3)
    .finish(.95,0,grain.wood).shape(lathe([[.0305,.024],[.0318,.024],[.0362,.07],[.0348,.07]]),[0,0,0],0xa97a4d)
    .finish(.35,0,grain.crust).shape(new T.CylinderGeometry(.0342,.0342,.002,24),[0,.085,0],0x7a4a26),
  shawarma:k=>k.finish(.8,0,grain.bread).shape(lathe([[0,-.1],[.03,-.098],[.036,-.06],[.039,.05],[.036,.085],[.026,.093]],18),[0,.038,0],0xe0c08c,[1,1,.88],[0,.1,Math.PI/2])
    .finish(.34,.55,grain.brushed).shape(lathe([[0,-.104],[.031,-.103],[.0385,-.06],[.041,.008],[.0405,.012]],18),[.0,.0385,0],0xc4c6c4,[1,1,.9],[0,.1,Math.PI/2])
    .finish(.6).shape(new T.SphereGeometry(.012,8,6),[-.093,.046,.008],0x6e9a3a,[.8,1,1.6]).shape(new T.SphereGeometry(.011,8,6),[-.094,.033,-.01],0xb23a26,[.8,1,1.3])
    .finish(.7,0,grain.meat).shape(new T.SphereGeometry(.014,8,6),[-.091,.036,.012],0x96603a,[.8,1,1.2])
}

// Sun-bleached canvas with seams, seen from below against the light.
const awningCloth=()=>canvas(1024,320,g=>{
  const n=14,w=1024/n
  for(let i=0;i<n;i++){
    g.fillStyle=i%2?'#d8cfba':'#96463a';g.fillRect(i*w,0,w+1,320)
    g.fillStyle='#0002';g.fillRect(i*w-1,0,2,320)
  }
  // Dust gathers along the frame, rain leaves runs, the sun bleaches the rest.
  for(let i=0;i<260;i++){
    const x=(i*397)%1024,y=(i*211)%300,l=30+(i*53)%110
    const run=g.createLinearGradient(0,y,0,y+l);run.addColorStop(0,'#4a3c2c00');run.addColorStop(.5,i%3?'#4a3c2c12':'#fff6e214');run.addColorStop(1,'#4a3c2c00')
    g.fillStyle=run;g.fillRect(x,y,3+(i*17)%16,l)
  }
  const fold=g.createLinearGradient(0,0,0,320)
  fold.addColorStop(0,'#1a120c66');fold.addColorStop(.16,'#1a120c10');fold.addColorStop(.78,'#1a120c00');fold.addColorStop(.8,'#1a120c50');fold.addColorStop(.83,'#1a120c00');fold.addColorStop(1,'#1a120c22')
  g.fillStyle=fold;g.fillRect(0,0,1024,320)
  // Scallops of the valance.
  g.globalCompositeOperation='destination-out';g.beginPath()
  for(let i=0;i<n;i++){g.moveTo(i*w,320);g.lineTo(i*w,294);g.quadraticCurveTo(i*w+w/2,342,i*w+w,294);g.lineTo(i*w+w,320)}
  g.fill()
})
function awning(){
  const wide=4.5,cols=56,rows=14,geo=new T.PlaneGeometry(1,1,cols,rows),p=geo.attributes.position,uv=geo.attributes.uv
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i),slope=Math.min(1,v/.8),drop=Math.max(0,(v-.8)/.2)
    // The cloth hangs a little between five arms.
    const sag=-.028*Math.abs(Math.sin(u*Math.PI*4))*Math.sin(slope*Math.PI)
    p.setXYZ(i,(u-.5)*wide,2.62-slope*.36+sag-drop*.17,2.5+slope*1.14+.012*drop*Math.sin(u*60))
  }
  geo.computeVertexNormals()
  const map=awningCloth()
  const cloth=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.95,alphaTest:.5,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.16})
  return new T.Mesh(geo,cloth)
}
const label=()=>canvas(256,128,g=>{
  g.fillStyle='#d9a72b';g.fillRect(0,0,256,128)
  g.strokeStyle='#5c2a12';g.lineWidth=5;g.strokeRect(9,9,238,110)
  g.fillStyle='#5c2a12';g.textAlign='center';g.textBaseline='middle'
  g.font='700 66px "Arial Narrow",Arial,sans-serif';g.fillText('КВАС',128,57)
  g.font='600 20px Arial,sans-serif';g.fillText('хлібний, холодний',128,101)
})
const note=()=>canvas(256,320,g=>{
  g.fillStyle='#efe9d8';g.fillRect(0,0,256,320)
  g.fillStyle='#24408f';g.textAlign='center';g.font='italic 700 34px "Segoe Script","Comic Sans MS",cursive'
  ;['Здача з 500','— тільки','після обіду!'].forEach((s,i)=>g.fillText(s,128,92+i*58))
  g.fillStyle='#d8d0b8aa';g.fillRect(88,0,80,26)
})

export function kioskScene(scene:T.Scene,world:World,game:Kiosk,cast:Person[]){
  const root=new T.Group(),paint=finished()
  root.name='Kiosk game'
  root.position.set(booth.x,world.ground(...boothPoint(0,3)),booth.z);root.rotation.y=-booth.angle
  const add=(k:Kit,parent:T.Object3D=root)=>{const mesh=k.mesh(paint);parent.add(mesh);return mesh}
  const front=new T.Group();front.position.z=stand;root.add(front)
  const white=0xd9d8d2,rubber=0x1c1d1e,k=new Kit()
  // Worn laminate counter with a steel lip, and the aluminium window over it.
  k.finish(.48,0,grain.wood).shape(slab(4.4,.045,.7,.012),[0,.9825,2.17],0xb98f5e)
  k.finish(.34,.5,grain.brushed).shape(slab(4.4,.026,.04,.008),[0,1.0,2.525],steel).box([0,.985,1.815],[4.4,.05,.012],steel)
  k.finish(.6).box([0,.5,2.44],[4.4,.95,.06],white).box([0,.48,1.86],[4.4,.95,.02],0xa9a698)
  for(const x of [-2.08,2.08])k.finish(.42).shape(slab(.3,1.62,.1,.012),[x,1.8,2.47],white).finish(.3,.5,grain.brushed).box([x*.93,1.8,2.47],[.022,1.62,.05],steel).finish(.9).box([x*.922,1.8,2.47],[.006,1.62,.03],rubber)
  k.finish(.42).shape(slab(4.46,.34,.1,.012),[0,2.66,2.47],white).finish(.3,.5,grain.brushed).box([0,2.482,2.47],[4.1,.022,.05],steel).box([0,2.47,2.44],[4.1,.008,.012],steel)
  // Awning arms.
  for(let i=0;i<5;i++)k.finish(.45,.6).rod([-2.24+i*1.12,2.6,2.52],[-2.24+i*1.12,2.24,3.63],.011,0x8c877e,8)
  k.rod([-2.25,2.25,3.63],[2.25,2.25,3.63],.013,0x8c877e,8)
  // Warm glass case with a tray of pies on baking paper.
  k.finish(.36,.5,grain.brushed).shape(slab(.68,.06,.42,.014),[.86,1.036,2.2],steel).shape(slab(.68,.035,.42,.012),[.86,1.375,2.2],steel)
  k.finish(.4).shape(slab(.6,.028,.012,.005),[.86,1.036,1.989],dark).finish(.3).shape(new T.SphereGeometry(.007,10,8),[1.1,1.036,1.981],0xff5a2a)
  for(const x of [.535,1.185])for(const z of [2.005,2.395])k.finish(.36,.75).box([x,1.21,z],[.014,.3,.014],steel)
  k.finish(.5,.7).shape(slab(.58,.012,.34,.005),[.86,1.074,2.2],0x74797a).finish(.92).box([.86,1.082,2.2],[.56,.002,.32],0xe2d9c3,[0,.03,0])
  k.finish(.55,0,grain.crust)
  for(let i=0;i<14;i++){
    const upper=i>=12,row=Math.floor(i/4),at:Vec=upper?[.74+(i-12)*.17,1.158,2.2]:[.655+(i%4)*.138,1.108,2.095+row*.1]
    k.shape(pyrizhok(i),at,[0xc98d45,0xc08440,0xd19a50][i%3],[1,1,1],[0,.16*Math.sin(i*2.3)+(upper?.5:0),.04*Math.sin(i*5)])
  }
  // Steel kvass keg with rubber rims, a sticker and a tap over a drip tray.
  k.finish(.3,.5,grain.brushed).shape(lathe([[.0,0],[.145,0],[.165,.02],[.165,.1],[.172,.108],[.172,.122],[.165,.13],[.165,.3],[.172,.308],[.172,.322],[.165,.33],[.165,.4],[.14,.44],[.05,.452],[0,.452]],36),[1.39,1.03,2.2],steel)
  k.finish(.85).shape(lathe([[.13,0],[.169,0],[.172,.02],[.166,.03]],36),[1.39,1.006,2.2],rubber).shape(new T.TorusGeometry(.132,.008,8,32),[1.39,1.484,2.2],0x3b3c3c,[1,1,1],[Math.PI/2,0,0])
  k.finish(.22,.95).rod([1.39,1.13,2.04],[1.39,1.13,1.945],.013,steel,12).rod([1.39,1.135,1.95],[1.39,1.085,1.945],.0095,steel,12).shape(new T.SphereGeometry(.018,12,10),[1.39,1.132,1.952],steel).finish(.4).shape(slab(.017,.075,.017,.006),[1.39,1.182,1.952],0x231c18)
  k.finish(.4,.7,grain.brushed).shape(slab(.2,.014,.13,.005),[1.39,1.012,1.925],0x89847b)
  // Two-group espresso machine, its working side towards the seller.
  k.finish(.32,.5,grain.brushed).shape(slab(.6,.33,.36,.03),[-.84,1.235,2.27],0xa39d93).shape(slab(.62,.03,.38,.012),[-.84,1.415,2.27],steel).shape(slab(.6,.055,.2,.012),[-.84,1.04,2.06],steel)
  k.finish(.42).shape(slab(.56,.075,.02,.008),[-.84,1.352,2.085],0x5d1f1a).shape(slab(.54,.155,.012,.005),[-.84,1.195,2.088],dark)
  k.finish(.5,.5).box([-.84,1.0685,2.05],[.55,.003,.165],0x191b1c)
  for(let i=0;i<19;i++)k.finish(.3,.9).box([-1.102+i*.029,1.0715,2.05],[.008,.004,.165],steel)
  for(const x of [-.98,-.7]){
    k.finish(.2,.95).shape(lathe([[0,0],[.034,0],[.04,.012],[.04,.045],[.046,.05],[.046,.07],[0,.07]],24),[x,1.222,2.03],steel).shape(lathe([[.012,-.018],[.03,0],[.036,0],[.036,.018],[0,.018]],20),[x,1.205,2.03],steel)
    k.finish(.45).rod([x,1.21,2],[x+.015,1.2,1.88],.0115,0x18120f,12).shape(new T.SphereGeometry(.0135,12,8),[x+.0153,1.2,1.878],0x18120f)
    for(let i=0;i<3;i++)k.finish(.35).shape(new T.CylinderGeometry(.0095,.0095,.008,14),[x-.035+i*.035,1.352,2.072],[0xd8d4c8,0x4f9a58,0xd8d4c8][i],[1,1,1],[Math.PI/2,0,0])
  }
  k.finish(.25,.9).shape(new T.TorusGeometry(.03,.005,8,24),[-.84,1.352,2.074],steel).finish(.5).shape(new T.CylinderGeometry(.029,.029,.006,24),[-.84,1.352,2.076],0xeceae2,[1,1,1],[Math.PI/2,0,0]).box([-.832,1.359,2.0715],[.003,.026,.002],0xa32a20,[0,0,-.5])
  for(const s of [-1,1])k.finish(.2,.95).rod([-.84+s*.265,1.24,2.06],[-.84+s*.275,1.1,1.985],.006,steel,10)
  // Paper cups warm on top of it.
  k.finish(.78)
  for(let i=0;i<5;i++){
    const x=-1.04+i*.095,z=2.3+(i%2)*.06,top=i%2?2:3
    k.shape(lathe([[.0275,.09],[.0375,0]],20),[x,1.431,z],0xdfdacd)
    for(let n=0;n<top;n++)k.shape(lathe([[.0355,0],[.0385,.002],[.0385,.007],[.0355,.009]],20),[x,1.519+n*.0125,z],n%2?0xe8e4da:0xd6d1c4)
  }
  // Sauces, napkins and the change dish every such window has.
  for(const [x,c] of [[.34,0xb02a1c],[.42,0xe9e1c6]])k.finish(.38).shape(lathe([[0,0],[.027,0],[.029,.006],[.029,.105],[.024,.128],[.013,.136],[.012,.15],[.005,.182],[0,.183]],22),[x,1.005,2.4],c)
  k.finish(.4,.7,grain.brushed).shape(slab(.13,.008,.09,.003),[-.42,1.009,2.4],steel).box([-.42,1.05,2.36],[.12,.08,.003],steel).box([-.42,1.05,2.44],[.12,.08,.003],steel).finish(.95)
  for(let i=0;i<9;i++)k.box([-.42+.002*(i%3),1.062,2.368+i*.0078],[.115,.1,.004],i%4?0xf0ede4:0xe6e1d4,[.02*(i%3-1),0,0])
  k.finish(.3).shape(lathe([[0,.004],[.06,.004],[.075,.014],[.078,.013],[.064,0],[0,0]],28),[0,1.005,2.41],0x3a5f78)
  for(let i=0;i<6;i++)k.finish(.35,.85).shape(new T.CylinderGeometry(.0115,.0115,.002,18),[-.025+(i*37%50)/1000,1.0105+i*.0012,2.395+(i*23%34)/1000],i%3?0xb9b6ac:0xc09a4a)
  const grills=game.day.foods.includes('shawarma')
  if(grills){
    k.finish(.36,.5,grain.brushed).shape(slab(.44,.05,.4,.012),[-1.38,1.03,2.2],0x9b958b).shape(slab(.42,.74,.05,.012),[-1.38,1.42,2.42],0x7d786f).shape(slab(.44,.05,.36,.012),[-1.38,1.8,2.24],0x9b958b)
    for(const s of [-1,1])k.box([-1.38+s*.205,1.42,2.37],[.012,.72,.1],0x88827a,[0,s*-.3,0])
    k.finish(.5,.4).shape(lathe([[.02,0],[.13,0],[.165,.022],[.162,.024],[.128,.006]],30),[-1.38,1.055,2.17],0x6e7374).finish(.25,.9).rod([-1.38,1.05,2.17],[-1.38,1.8,2.17],.007,steel,10)
    // Ceramic burners glow through a wire guard.
    for(let i=0;i<4;i++)k.finish(.9,0,grain.glow).box([-1.38,1.19+i*.155,2.391],[.31,.115,.006],0xd8481a)
    k.finish(.5,.6)
    for(let i=0;i<13;i++)k.box([-1.53+i*.025,1.42,2.383],[.0025,.62,.0025],0x3a3634)
  }
  add(k,front)
  front.add(awning())
  // Case panes and their reflections of the street.
  const pane=new T.MeshStandardMaterial({color:0xdfeceb,transparent:true,opacity:.13,side:T.DoubleSide,roughness:.04,metalness:0,depthWrite:false})
  front.add(new T.Mesh(mergeGeometries([[.86,2.395,.64,0],[.86,2.005,.64,0],[.535,2.2,.38,1],[1.185,2.2,.38,1]].map(([x,z,w,turn])=>
    new T.PlaneGeometry(w,.3).rotateY(turn?Math.PI/2:Math.PI).translate(x,1.21,z))),pane))
  const sticker=new T.Mesh(new T.CylinderGeometry(.1665,.1665,.155,20,1,true,Math.PI-.75,1.5),new T.MeshStandardMaterial({map:label(),roughness:.5}))
  sticker.position.set(1.39,1.245,2.2);front.add(sticker)
  const paper=new T.Mesh(new T.PlaneGeometry(.13,.165).rotateY(Math.PI),new T.MeshStandardMaterial({map:note(),roughness:.95}))
  paper.position.set(2.05,1.78,2.415);paper.rotation.z=.04;front.add(paper)
  // The room behind the glass is dim: things sit in their own soft shade.
  for(const [x,z,w,d] of [[.86,2.2,.95,.66],[1.39,2.17,.52,.52],[-.84,2.16,.9,.66],[0,2.1,1.14,.46],...grills?[[-1.38,2.2,.7,.62]]:[]]){
    const shade=patch([w,d]);shade.position.set(x,1.0065,z);front.add(shade)
  }
  const spit=grills?new T.Group():undefined
  if(spit){
    // Uneven slices pressed on the spit, cut flat where the knife went.
    const outline:[number,number][]=Array.from({length:46},(_,i)=>{
      const h=i/45,wide=.072+.062*Math.sin(Math.min(1,h*1.15)*Math.PI*.62)
      return [h===0||h===1?.004:wide+(i%3?.004:-.005)+.004*Math.sin(i*2.7),h*.56]
    })
    const geo=lathe(outline,30),p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.05*Math.sin(a*3+y*21)+.035*Math.sin(a*7-y*47)
      p.setX(i,x*k);p.setZ(i,z*k)
    }
    geo.computeVertexNormals()
    spit.position.set(-1.38,0,2.17)
    add(new Kit().finish(.5,0,grain.meat).shape(geo,[0,1.13,0],0xa0633a).finish(.6).shape(new T.SphereGeometry(.036,14,10),[0,1.715,0],0xb8371f,[1,.8,1]),spit);front.add(spit)
  }
  // Tray for finished orders.
  add(new Kit().finish(.36,.5,grain.brushed).shape(slab(.92,.008,.32,.004),[0,1.012,2.1],0x9d978d).shape(slab(.92,.016,.01,.004),[0,1.02,1.942],steel).shape(slab(.92,.016,.01,.004),[0,1.02,2.258],steel)
    .shape(slab(.01,.016,.32,.004),[-.458,1.02,2.1],steel).shape(slab(.01,.016,.32,.004),[.458,1.02,2.1],steel),front)
  const dishes=foods.map(f=>Array.from({length:trayRoom},(_,i)=>{
    const mesh=add(dish[f](new Kit()),front)
    mesh.position.set(.3-i*.2,1.017,2.1);mesh.rotation.y=.12*Math.sin(i*2.4+1);mesh.visible=false
    return mesh
  }))
  scene.add(root)

  const people=new Map<number,{w:Person;side:number;leave:number}>()
  let gap=.95,t=0
  const drop=(id:number)=>{
    const i=cast.indexOf(people.get(id)!.w)
    people.delete(id)
    if(i>=0)cast.splice(i,1)
  }
  const at=(g:Guest)=>-(g.place-(places-1)/2)*gap
  // Out of the picture on either side, a step back from the queue.
  const edge=4.3,back=line+.75
  const from=new T.Vector3(),to=new T.Vector3()
  const facing=(x:number)=>{
    const a=boothPoint(x,line),b=boothPoint(x*.25,eye.z)
    return Math.atan2(b[0]-a[0],b[1]-a[1])
  }
  return {
    root,
    frame(dt:number,calm:boolean){
      t+=dt
      if(spit)spit.rotation.y=calm?0:t*.5
      foods.forEach((f,n)=>dishes[n].forEach((mesh,i)=>{mesh.visible=game.tray[i]===f}))
      const here=new Set<number>()
      for(const g of game.queue)if(g){
        here.add(g.id)
        const x=at(g),spot=boothPoint(x,line+.05*Math.sin(g.id*2.1))
        let p=people.get(g.id)
        if(!p){
          const look:Look={...worn[g.name],woman:g.woman,age:g.age},side=g.place>1?-1:1,start=calm?spot:boothPoint(side*edge,back)
          p={w:customer(world,castSeed(g.look,look),start[0],start[1],facing(x),look.shirt),side,leave:0}
          people.set(g.id,p);cast.push(p.w)
        }
        const left=1-g.wait/g.patience
        walkTo(p.w,world,spot[0],spot[1],facing(x),dt,calm?0:Math.max(0,1-left/.45))
      }
      for(const [id,p] of people)if(!here.has(id)){
        p.leave+=dt
        const away=boothPoint(p.side*(edge+.6),back+.3)
        if(walkTo(p.w,world,away[0],away[1],p.w.heading,dt)<.7||calm||p.leave>5)drop(id)
      }
    },
    look(camera:T.PerspectiveCamera){
      const wide=camera.aspect>1,fov=wide?56:72
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
      // A phone held upright sees a narrow slice, so the queue closes up.
      gap=Math.min(.95,Math.tan(fov*Math.PI/360)*camera.aspect*(line-eye.z)*.7)
      from.set(0,eye.y,eye.z);to.set(0,wide?1.42:1.3,line)
      camera.position.copy(root.localToWorld(from));camera.lookAt(root.localToWorld(to))
    },
    dispose(){
      for(const id of [...people.keys()])drop(id)
      discard(root)
    }
  }
}
