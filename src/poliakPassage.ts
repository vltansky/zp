import {fixture} from './porchLights.ts'
import {curve,balcony} from './april.ts'
import {downspout} from './downspout.ts'
import {strip} from './fittings.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Elevation,Point} from './types.ts'
import {jamb,type PoliakPassage} from './poliakPassagePlan.ts'
import {rearLintel} from './polyakYards.ts'

type Lod=0|1|2
const stone=0x795948,iron=0x443833,cream=0xffefd9
const point=(f:Face,x:number):Point=>[f.x+f.u*x,f.z+f.v*x]
const middle=(f:Face)=>point(f,f.length/2)
const onFace=(f:Face,[x,z]:Point,y:number):Vertex=>[
  (x-f.x)*f.u+(z-f.z)*f.v,y,(z-f.z)*f.u-(x-f.x)*f.v
]

// A segmental arc changes span and spring height between the two ends.
// Keep samples paired across the vault so the underside meets both faces.
function mouth(f:Face,base:number,spring:number,rise:number,top:number,steps:number,street:boolean){
  const w=f.length,m=w/2,r=m-jamb,col=street?stone:0xbfa78d
  const cap=spring+rise+.055,wall=f.batches.brick,tint=street?0xfff5e6:0xe8ccac
  // Continue the same bond across the spandrels and the arched cutout.
  // Separate flat panels otherwise leave two pale triangles at the spring.
  const skin=(p:Vertex)=>f.vertex(wall,p,tint,p[0]/2.56,p[1]/2.56,.88)
  const face=(a:Vertex,b:Vertex)=>{
    skin(a);skin(b);skin([b[0],cap,0]);skin([a[0],cap,0])
    wall.quad()
  }
  f.panel(m,cap,w,top-cap,0,tint,wall,2.56,.88)
  const points:Vertex[]=[]
  for(let i=0;i<=steps;i++){
    const u=2*i/steps-1,x=m+u*r,y=spring+rise*(1-u*u)
    const p:Vertex=[x,y,0]
    points.push(p)
    if(!i)continue
    face(points[i-1],p)
  }
  for(const x of [jamb/2,w-jamb/2]){
    f.panel(x,base,jamb,spring-base,0,col,f.batches.basement,2.1,.76)
    face([x-jamb/2,spring,0],[x+jamb/2,spring,0])
  }
  return points
}

function lining(f:Face,y:number,base:number,lod:Lod){
  const w=f.length,m=w/2
  f.panel(m,base,w,y+.78-base,0,0x77635b,f.batches.basement,1.9,.47)
  f.panel(m,y+.78,w,4,0,0xc7bba8,f.batches.paint,2.73,.58)
  f.box(m,y+.73,w,.097,.042,.049,0x554236)
  if(lod===2)return
  f.patina(m,y+.84,w-.031,1.8,.012,3)
  f.box(m,y+3.08,.278,.38,.121,.14,iron,true)
  f.lightStrip(m,y+3.12,.204,.29,.126,0xffe2aa)
  f.batches.plain.porches.push(fixture(f,m,y+3.26,.146,'box','passage'))
  if(lod)return
  for(const x of [m-.086,m,m+.086])f.box(x,y+3.12,.014,.291,.142,.022,iron)
  for(let i=1;i<4;i++)f.panel(i*w/4,base,.013,y+.73-base,.006,iron)
}

export function poliakPassage(link:PoliakPassage,b:Batches,top:number,elevation:Elevation,lod:Lod){
  const street=new Face(...link.front,b),rear=new Face(...link.rear,b)
  // The long block rises away from the square. Its average ground level
  // puts a gap under the supports. The roof alone shares the block datum.
  const y=elevation(...middle(street)),back=elevation(...middle(rear))
  const base=Math.min(...[...link.front,...link.rear].map(p=>elevation(...p)))-.66
  const steps=[20,14,10][lod]
  const front=mouth(street,base,y+4.86,.44,top,steps,true)
  const far=mouth(rear,base,back+3.56,.64,top,steps,false)
  const rev=far.map(([x,h])=>onFace(street,point(rear,x),h)).reverse()
  for(let i=1;i<=steps;i++)street.poly(rev[i-1],rev[i],front[i],front[i-1],0xcab9a5,.58)
  const left=point(street,jamb),right=point(street,street.length-jamb)
  lining(new Face(left,point(rear,rear.length-jamb),b),y,base,lod)
  lining(new Face(point(rear,jamb),right,b),y,base,lod)
  street.poly([0,top,0],[street.length,top,0],onFace(street,link.rear[0],top),onFace(street,link.rear[1],top),iron)
  rearLintel(rear,back,top,lod,elevation)
  stoneFrame(street,y,base,front,lod,true)
  stoneFrame(rear,back,base,far,lod,false)
  streetDetails(street,y,top,elevation,lod)
}

// The warm stone arch, service signs and balcony share a single vertical
// axis. Narrow bands return into the reveals even on a grazing approach.
function archivolt(f:Face,edge:Vertex[],width:number,d:number,col:number){
  const m=f.length/2,r=m-edge[0][0]
  const rim=([x,y]:Vertex,w:number,z:number):Vertex=>{
    const u=(x-m)/r
    return [x+u*w,y+(1-u*u)*w,z]
  }
  for(let i=1;i<edge.length;i++){
    const a=edge[i-1],b=edge[i]
    f.poly(rim(a,0,d),rim(b,0,d),rim(b,width,d),rim(a,width,d),col)
    f.poly(a,b,rim(b,0,d),rim(a,0,d),col,.61)
    f.poly(rim(a,width,d),rim(b,width,d),rim(b,width,0),rim(a,width,0),col,.83)
  }
  return edge.map(p=>rim(p,width,d))
}

// The workshop's yellow header follows the arch in the 2014 and 2015
// photographs. Only its legible service lettering is reconstructed.
function workshop(f:Face,edge:Vertex[],centre:number,lod:Lod){
  const m=f.length/2,r=m-jamb
  function band(top:number,bottom:number,d:number,c:number){
    const at=([x,y]:Vertex,h:number,z:number):Vertex=>[x,y-h,z]
    for(let i=1;i<edge.length;i++){
      const a=edge[i-1],b=edge[i]
      f.poly(at(a,bottom,d),at(b,bottom,d),at(b,top,d),at(a,top,d),c)
      f.poly(at(a,bottom,-.021),at(b,bottom,-.021),at(b,bottom,d),at(a,bottom,d),iron,.58)
      f.poly(at(b,bottom,-.021),at(a,bottom,-.021),at(a,top,-.021),at(b,top,-.021),0x735f4b)
    }
  }
  band(0,.806,.056,0xd9a048)
  band(.796,.848,.086,iron)
  band(.848,1.313,.041,0xd9c592)
  band(1.306,1.354,.066,0x70523f)
  if(lod===2)return
  const label=(text:string,h:number,height:number,d:number,colour:number)=>{
    for(const [i,c] of [...text].entries()){
      const u=(i-(text.length-1)/2)*height*.555
      f.text(c,m+u,centre-h-(centre-edge[0][1])*(u/r)**2,height,d,colour)
    }
  }
  label('МАРІО',.456,.438,.083,0x73322d)
  label('МАГАЗИН  МАЙСТЕРНЯ',.764,.237,.082,0x752326)
  label('ВИГОТОВЛЕННЯ',1.244,.322,.059,0x88312b)
  if(lod)return
  for(const s of [-1,1]){
    const x=m+s*(r+.09)
    for(let i=0;i<12;i++)curve(f,x,centre-1.53-.228*i,.061,.136,.032,0xb39777,0,2*Math.PI)
    f.box(m+s*1.43,centre-1.93,.072,1.39,.086,.17,0x70523f,true)
  }
}

function stoneFrame(f:Face,y:number,base:number,points:Vertex[],lod:Lod,street:boolean){
  const m=f.length/2,r=m-jamb,h=points[0][1],colour=street?0x795244:0xb39b85
  const over=archivolt(f,points,.18,.116,colour)
  if(lod<2){
    const outer=archivolt(f,over,.072,.184,street?0xa17a5e:0xd6c5ab)
    if(street)archivolt(f,outer,.117,.128,0x66483d)
  }
  for(const s of [-1,1]){
    const u=m+s*(r+jamb/2)
    f.box(u,base,jamb,h-base,.112,.124,colour,true)
    f.box(u,base,jamb+.018,y+.63-base,.145,.152,0x645149,true)
    if(lod===2)continue
    f.box(u,h-.104,jamb+.044,.127,.177,.194,colour,true)
    const x=m+s*(r+.211)
    f.box(x,y+.62,.072,h-y-.59,.18,.127,street?0x987358:0xd6c5ab,true)
    f.box(u,y+.56,jamb+.073,.127,.186,.19,0x755d4e,true)
    if(street){
      const label=s<0?'ФОТО':'КСЕРОКС',step=.264
      const height=label.length*step+.104
      f.box(x,h-height-.18,.29,height,.201,.046,0xe9e0c8,true)
      for(const [i,c] of [...label].entries())f.text(c,x,h-.524-i*step,.337,.21,0x953f38)
    }
  }
  if(!street)return
  const centre=points[(points.length-1)/2][1]
  workshop(f,points,centre,lod)
  f.poly([m-.17,centre-.088,.198],[m+.17,centre-.088,.198],[m+.263,centre+.47,.198],[m-.263,centre+.47,.198],0x704b39)
  if(lod===2)return
  f.box(m,centre+.384,.56,.16,.254,.26,0x543d32,true)
  f.box(m,centre-.089,.368,.076,.241,.25,0x936c52,true)
  f.box(m,centre+.521,.698,.081,.226,.24,0x99785d,true)
  for(let i=-1;i<=1;i++)f.box(m+i*.107,centre+.015,.037,.355,.231,.117,0x976c53,true)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12
    const peak=(t:number):Vertex=>[m+.874*Math.cos(t),centre+.036+.874*Math.sin(t),.076]
    f.poly([peak(b)[0],centre+.036,.076],[peak(a)[0],centre+.036,.076],peak(a),peak(b),0x843b38)
  }
  curve(f,m,centre+.036,.976,.107,.087,0x8d644a)
  curve(f,m,centre+.036,.891,.126,.108,0xc6a16c)
  if(!lod){
    for(const sign of [-1,1])for(let i=0;i<4;i++){
      const u=sign*(.419+i*.287)
      curve(f,m+u,centre+.084-.44*(u/r)**2,.062,.132,.029,0xb39777,0,2*Math.PI)
    }
    f.text('DVD',m-.47,centre+.352,.178,.133,cream)
    f.text('ВІДЕО',m+.463,centre+.352,.154,.133,cream)
  }
}

// The upper fan is a solid relief. Its radial ribs and recessed discs
// sit above the three-part window and do not admit daylight.
function fan(f:Face,y:number,lod:Lod){
  const m=f.length/2,r=1.54,n=lod===2?12:26
  const arc=(angle:number,radius:number,d:number):Vertex=>[m+radius*Math.cos(angle),y+radius*Math.sin(angle),d]
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,b=(i+1)*Math.PI/n
    f.poly([arc(b,r,0)[0],y,.048],[arc(a,r,0)[0],y,.048],arc(a,r,.048),arc(b,r,.048),0xd8c7ad)
    f.poly(arc(a,r,.18),arc(b,r,.18),arc(b,r,.036),arc(a,r,.036),cream)
    f.poly(arc(a,r-.126,.18),arc(a,r,.18),arc(b,r,.18),arc(b,r-.126,.18),cream)
    f.poly(arc(a,r-.126,.052),arc(a,r-.126,.18),arc(b,r-.126,.18),arc(b,r-.126,.052),0xb59b7d)
  }
  for(let i=0;i<=10;i++){
    const a=i*Math.PI/10
    const [x,v]=arc(a,.99,0),[u,w]=arc(a,1.418,0)
    strip(f,x,v,u,w,.119,.103,cream)
    if(lod===0){
      const [p,q]=arc(a,.785,0)
      curve(f,p,q,.072,.084,.034,0xbba07e,0,Math.PI*2)
      const [sx,sy]=arc(a,.49,0)
      strip(f,m,y,sx,sy,.13,.064,cream)
    }
  }
  curve(f,m,y,.989,.117,.086,cream)
  if(lod<2)curve(f,m,y,.542,.141,.064,cream)
}

function streetDetails(f:Face,y:number,top:number,elevation:Elevation,lod:Lod){
  const w=f.length,m=w/2,band=top-7.04
  const floor=band-3.66
  f.roomWindow(m,floor,1.14,2.56,.087,3)
  balcony(f,m,floor,2.48,false,lod)
  if(!lod)for(const s of [-1,1]){
    f.box(m+s*.286,floor-.346,.142,.141,.91,.982,0x998370)
    f.box(m+s*.286,floor-.474,.11,.132,.593,.694,0xbcab96)
  }
  for(const s of [-1,1])f.box(m+.631*s,floor,.112,2.71,.162,.17,cream)
  f.box(m,floor+2.56,1.48,.138,.19,.2,cream)
  for(const h of [band,top-.29]){
    f.box(m,h-.144,w+.084,.131,.176,.196,0xba9d81)
    f.box(m,h-.016,w+.08,.227,.256,.27,cream)
  }
  const ledge=band+.38
  for(const i of [-1,0,1]){
    const x=m+i*1.012,span=i===0?1.066:.368
    f.roomWindow(x,ledge,span,1.876,.061,i?4:2)
    if(!lod)f.box(x,ledge+1.42,span,.048,.088,.095,0xdbcab2)
    if(i===0)f.box(x,ledge,.056,1.879,.087,.094,cream)
  }
  for(const i of [-1.37,-.682,.682,1.37]){
    const x=m+i
    f.box(x,ledge,.236,1.938,.18,.186,cream)
    f.box(x,ledge+1.786,.336,.148,.216,.22,0xd8bc99)
  }
  const head=ledge+1.916
  f.box(m,head,3.16,.275,.193,.23,0xe1ceb4)
  f.box(m,head+.235,3.294,.122,.287,.326,cream)
  fan(f,head+.355,lod)
  if(lod===2)return
  for(const i of [-1.219,-.617,.617,1.219])f.box(m+i,head,.126,.235,.279,.161,0xbba38d)
  f.box(m,top-.58,w,.243,.238,.253,0xc5ab8a)
  f.box(m,top-.096,w+.242,.186,.479,.531,cream,true)
  for(const x of [.144,w+.122])downspout(f,x,top-.089,elevation,'grey',lod===0,band)
  if(lod)return
  for(let i=0;i<19;i++)f.box((i+.5)*w/19,top-.582,.109,.207,.342,.122,cream,true)
  f.patina(m,y+5.61,w-.11,2.153,.022,3)
  f.patina(m,band-.55,w-.21,.54,.023,0)
}
