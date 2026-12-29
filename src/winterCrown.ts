import {canopyCards} from './crownGeometry.ts'
import {random} from './geography.ts'

// Bare crowns for the snowy season, drawn here instead of shipped as pictures.
// A crown grows towards points scattered inside the outline of its species, so
// a poplar stays a column and a lime stays wide. Every branch then carries the
// snow that would lie on it: more on a flat bough, none on an upright one.

type Node={x:number;y:number;parent:number;load:number;way:number}
type Pen=Pick<CanvasRenderingContext2D,'lineCap'|'lineJoin'|'strokeStyle'|'lineWidth'|'beginPath'|'moveTo'|'lineTo'|'stroke'>

function outline(species:number){
  const g=canopyCards[species],uv=g.getAttribute('uv')
  const rows=Array.from({length:4},(_,r)=>({v:uv.getY(r*2),left:.5-uv.getX(r*2),right:uv.getX(r*2+1)-.5})).reverse()
  return {bottom:rows[0].v,top:rows[3].v,
    at(v:number){
      const i=v<rows[1].v?0:v<rows[2].v?1:2,a=rows[i],b=rows[i+1],t=Math.max(0,Math.min(1,(v-a.v)/(b.v-a.v)))
      return {left:a.left+(b.left-a.left)*t,right:a.right+(b.right-a.right)*t}
    }}
}

/** Branches of one species in the unit square, y up. The root is node 0. */
export function growCrown(species:number,twigs=1500){
  const r=random(4099+species*61),shape=outline(species),column=species===9,weeping=species===10
  const height=shape.top-shape.bottom,nodes:Node[]=[{x:.5,y:Math.max(0,shape.bottom-.12),parent:-1,load:0,way:0}]
  const step=.017,put=(x:number,y:number,parent:number)=>{
    const p=nodes[parent]
    return nodes.push({x,y,parent,load:0,way:p.way+Math.hypot(x-p.x,y-p.y)})-1
  }
  // The stem runs on into the crown and leans a little on its way.
  const crest=shape.bottom+height*(column?.93:.5)
  while(nodes.at(-1)!.y<crest){
    const p=nodes.at(-1)!
    put(p.x+(r()-.5)*.006+(.5-p.x)*.08,p.y+step,nodes.length-1)
  }
  // Allocate twig tips to lateral sprays instead of filling the whole
  // card. Alternating leaders keep distinct gaps even in the small mips.
  const sprays=Array.from({length:column?18:24},(_,i)=>{
    const t=.13+.79*(i+r())/(column?18:24)
    const end=column?.86:1.-.58*Math.max(0,(t-.65)/.35)
    return {t,side:i%2?1:-1,out:end*(.46+.51*r()),spread:.08+.14*r()}
  })
  const goals=Array.from({length:twigs},(_,i)=>{
    // Solitary leaders soften the forks between sprays, especially on
    // foreshortened cards viewed from above.
    if(i%4===0){
      const t=.08+.91*r(),v=shape.bottom+height*t,side=shape.at(v)
      const sign=r()<.5?-1:1,dx=(sign<0?side.left:side.right)*Math.sqrt(r())*.94
      return {x:.5+sign*dx,y:v,far:dx+.35*t+.12*r()}
    }
    const spray=sprays[Math.floor(i*.75)%sprays.length]
    const angle=r()*Math.PI*2,reach=Math.sqrt(r())
    const along=reach*Math.cos(angle),across=reach*Math.sin(angle)
    const t=Math.max(.04,Math.min(.992,spray.t+.095*along+.046*across))
    const v=shape.bottom+height*t,side=shape.at(v)
    const out=Math.max(.025,Math.min(.982,spray.out+spray.spread*across+.09*along))
    const wide=spray.side<0?side.left:side.right
    return {x:.5+spray.side*wide*out,y:v,far:out*wide+.35*t+.12*r()}
  }).sort((a,b)=>a.far-b.far)
  for(const goal of goals){
    let best=0,least=Infinity
    for(const [i,n] of nodes.entries()){
      const dx=goal.x-n.x,dy=goal.y-n.y
      // Wood grows outward and up. A twig that turns back down costs more, and
      // so does a long way round: boughs run straight out from the stem.
      const cost=Math.hypot(dx,dy)+Math.max(0,(column?.35*Math.abs(dx):.1*Math.abs(dx))-dy)*.9+.42*n.way
      if(cost<least){least=cost;best=i}
    }
    const from=nodes[best],length=Math.hypot(goal.x-from.x,goal.y-from.y)
    if(length<.008)continue
    const n=Math.max(1,Math.round(length/step)),bow=(r()-.35)*.16*length,dx=(goal.x-from.x)/length
    let at=best
    for(let k=1;k<=n;k++){
      const t=k/n,arch=4*t*(1-t)*bow
      put(from.x+(goal.x-from.x)*t+(r()-.5)*.005,from.y+(goal.y-from.y)*t-arch*Math.abs(dx)-(weeping?.05*t*t:0),at)
      at=nodes.length-1
    }
  }
  for(let i=nodes.length-1;i>0;i--){
    if(!nodes[i].load)nodes[i].load=1
    nodes[nodes[i].parent].load+=nodes[i].load
  }
  return nodes
}

const bark=[0x46403c,0x423c39,0x423c39,0x55514d,0x2f3a2c,0x3c3633,0x474039,0x403a36,0x46413c,0x514e49,0xb9b4aa,0x494039]
const css=(hex:number,light:number)=>`rgb(${[16,8,0].map(s=>Math.min(255,Math.round((hex>>s&255)*light))).join()})`

/** Draw into a canvas whose y axis already points up, `size` pixels wide. */
function drawCrown(g:Pen,size:number,species:number){
  const nodes=growCrown(species),r=random(77+species),heaviest=nodes[0].load
  const wide=(load:number)=>Math.max(1.15,size*.031*(load/heaviest)**.54)
  g.lineCap='round';g.lineJoin='round'
  // Thin wood first, so the boughs lie over their twigs.
  const order=nodes.map((_,i)=>i).slice(1).sort((a,b)=>nodes[a].load-nodes[b].load)
  for(const i of order){
    const a=nodes[nodes[i].parent],b=nodes[i],w=wide(b.load)
    const flat=Math.abs(b.x-a.x)/(Math.hypot(b.x-a.x,b.y-a.y)||1)
    g.strokeStyle=css(bark[species],.8+.45*r());g.lineWidth=w
    g.beginPath();g.moveTo(a.x*size,a.y*size);g.lineTo(b.x*size,b.y*size);g.stroke()
    if(flat<.26+.3*r())continue
    const deep=Math.max(1.25,w*.5+size/512*(.7+1.1*r()))*(.55+.45*flat),lift=w*.42+deep*.3
    g.strokeStyle=`rgb(${230+Math.round(r()*14)},${236+Math.round(r()*10)},246)`;g.lineWidth=deep
    g.beginPath();g.moveTo(a.x*size,a.y*size+lift);g.lineTo(b.x*size,b.y*size+lift);g.stroke()
  }
}

/** RGBA rows from the bottom up, as a texture without flipY wants them. The
 * colour under clear texels is snow grey: smaller mips would otherwise blend
 * the black of an empty canvas into every twig. */
export function crownPixels(species:number,size:number,canvas:HTMLCanvasElement){
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d',{willReadFrequently:true})!
  g.clearRect(0,0,size,size)
  drawCrown(g,size,species)
  return solidRims(g.getImageData(0,0,size,size).data)
}
function solidRims(data:Uint8ClampedArray){
  for(let i=0;i<data.length;i+=4)if(data[i+3]<8){data[i]=150;data[i+1]=153;data[i+2]=160}
  return data
}

/** One end of a bough for the low shoots: a forked fan with snow along it.
 * Drawn again for every mip level, or thin twigs would fade out by the third. */
export function snowyShoot(levels:HTMLCanvasElement[]){
  const r=random(8953),parts:{x:number;y:number;u:number;v:number;w:number;snow:number;tone:number}[]=[]
  const grow=(x:number,y:number,angle:number,length:number,w:number,depth:number)=>{
    let px=x,py=y,a=angle
    const n=4
    for(let k=0;k<n;k++){
      a+=(r()-.5)*.22
      const u=px+Math.cos(a)*length/n,v=py-Math.sin(a)*length/n
      parts.push({x:px,y:py,u,v,w:w*(1-.13*k),snow:Math.abs(Math.cos(a)),tone:.8+.4*r()})
      px=u;py=v
      if(depth>0&&k>0)for(const s of [-1,1])if(r()<.68)
        grow(px,py,a+s*(.42+.5*r()),length*(.5+.2*r()),w*.55,depth-1)
    }
    if(depth>0)grow(px,py,a+(r()-.5)*.4,length*.62,w*.6,depth-1)
  }
  for(const [a,l] of [[1.57,262],[1.02,240],[2.12,240],[.5,170],[2.64,170]])grow(384,745,a,l,9,3)
  for(const c of levels){
    const g=c.getContext('2d')!,k=c.width/768
    g.lineCap='round'
    // The far levels keep the boughs and leave twigs out, never thinner than a texel.
    const least=c.width>=256?0:c.width>=128?2.2:c.width>=64?3.2:4
    for(const p of parts){
      if(p.w<least)continue
      const w=Math.max(1.1,p.w*k)
      g.strokeStyle=css(0x443e3a,p.tone);g.lineWidth=w
      g.beginPath();g.moveTo(p.x*k,p.y*k);g.lineTo(p.u*k,p.v*k);g.stroke()
      if(p.snow<.3)continue
      const deep=Math.max(1.05,(p.w*.55+3.4*p.snow)*k),lift=w*.4+deep*.3
      g.strokeStyle='#e9eef7';g.lineWidth=deep
      g.beginPath();g.moveTo(p.x*k,p.y*k-lift);g.lineTo(p.u*k,p.v*k-lift);g.stroke()
    }
  }
}
