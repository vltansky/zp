import * as T from 'three'

/** Parts with a colour each in one geometry. */
export function merge(parts:readonly (readonly [T.BufferGeometry,number])[]){
  const position:number[]=[],normal:number[]=[],colour:number[]=[],c=new T.Color()
  for(const [part,tone] of parts){
    const g=part.index?part.toNonIndexed():part,p=g.getAttribute('position'),n=g.getAttribute('normal'),own=g.getAttribute('color')
    c.set(tone)
    for(let i=0;i<p.count;i++){
      position.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i))
      if(own)colour.push(own.getX(i),own.getY(i),own.getZ(i));else colour.push(c.r,c.g,c.b)
    }
    if(g!==part)g.dispose()
    part.dispose()
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(position,3))
  out.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  out.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  return out
}

/** An air bunker: a can of radius `a`, or a cushion of half sizes `a` and `b`, with a
 * bulging wall, a white band and a dark foot. Nothing reaches beyond its size in the rules. */
export function inflatable(a:number,b:number|undefined,h:number,tone:number){
  const corner=b===undefined?a:Math.min(a,b)*.72,x=a-corner,z=(b??a)-corner,round=Math.min(.3,a*.55)
  const edge=Array.from({length:40},(_,i)=>{const t=i/40*Math.PI*2+1e-4,c=Math.cos(t),s=Math.sin(t);return [Math.sign(c)*x+c*corner,Math.sign(s)*z+s*corner,c,s]})
  // Height, how far the wall is drawn in, and the slope of the wall there.
  const rows:[y:number,inset:number,up:number,colour:number][]=[]
  const wall=(y:number)=>.035*(1-Math.sin(Math.PI*Math.min(1,Math.max(0,(y/h)*3%1))))
  const foot=0x2a2d33,band=0xf2f3f5
  const stripe=(from:number,to:number,colour:number)=>{for(let k=0;k<=4;k++){const y=from+(to-from)*k/4;rows.push([y,wall(y),0,colour])}}
  stripe(0,h*.08,foot);stripe(h*.08,h*.62,tone);stripe(h*.62,h*.74,band);stripe(h*.74,h-round,tone)
  for(let k=1;k<=6;k++){const t=k/6*Math.PI/2;rows.push([h-round+Math.sin(t)*round,round*(1-Math.cos(t))+.02,Math.sin(t),tone])}
  const position:number[]=[],normal:number[]=[],colour:number[]=[],index:number[]=[],c=new T.Color()
  for(const [y,inset,up,ink] of rows){
    c.set(ink)
    for(const [ex,ez,nx,nz] of edge){
      position.push(ex-nx*inset,y,ez-nz*inset)
      const flat=Math.sqrt(1-up*up)
      normal.push(nx*flat,up,nz*flat);colour.push(c.r,c.g,c.b)
    }
  }
  const n=edge.length
  for(let r=0;r+1<rows.length;r++)for(let i=0;i<n;i++){
    const p=r*n+i,q=r*n+(i+1)%n
    index.push(p,p+n,q,q,p+n,q+n)
  }
  const top=position.length/3
  c.set(tone);position.push(0,h,0);normal.push(0,1,0);colour.push(c.r,c.g,c.b)
  for(let i=0;i<n;i++)index.push((rows.length-1)*n+i,top,(rows.length-1)*n+(i+1)%n)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  g.setIndex(index)
  return g
}
/** A blot of paint in the plane of x and y. */
export function blot(){
  const n=26,position=[0,0,0],index:number[]=[]
  for(let i=0;i<n;i++){
    const t=i/n*Math.PI*2,r=.72+.2*Math.sin(t*3+1)+.16*Math.sin(t*7)+(i%5===0?.3:0)
    position.push(Math.cos(t)*r,Math.sin(t)*r,0);index.push(0,i+1,(i+1)%n+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(position.map((_,i)=>Number(i%3===2)),3))
  g.setIndex(index)
  return g
}
