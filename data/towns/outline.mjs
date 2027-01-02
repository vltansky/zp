// Plane geometry for the town importer: rings from split ways, clipping to
// the map edge and thinning that keeps shared junctions.
const key=([x,z])=>x+','+z
export const area=ring=>{
  let s=0
  for(let i=0,j=ring.length-1;i<ring.length;j=i++)s+=(ring[j][0]-ring[i][0])*(ring[j][1]+ring[i][1])
  return s/2
}
export function inside([x,z],ring){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i],[bx,bz]=ring[j]
    if(az>z!==bz>z&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit
  }
  return hit
}

// Relation members arrive in any order and direction. Returns closed rings
// without the repeated last point; `open` holds chains that never close.
export function joinRings(lines){
  const left=lines.filter(l=>l.length>1).map(l=>[...l]),rings=[],open=[]
  while(left.length){
    const ring=left.pop()
    for(let grown=true;grown&&key(ring[0])!==key(ring.at(-1));){
      grown=false
      for(let i=0;i<left.length;i++){
        const l=left[i],end=key(ring.at(-1))
        if(key(l[0])!==end&&key(l.at(-1))!==end)continue
        ring.push(...(key(l[0])===end?l:l.reverse()).slice(1))
        left.splice(i,1)
        grown=true
        break
      }
    }
    if(key(ring[0])===key(ring.at(-1))){ring.pop();if(ring.length>2)rings.push(ring)}
    else open.push(ring)
  }
  return {rings,open}
}

const sides=([l,t,r,b])=>[[0,l,1],[0,r,-1],[1,t,1],[1,b,-1]]
// Sutherland–Hodgman. A concave shape may keep edges along the map border,
// which lie outside the drivable area.
export function clipRing(ring,box){
  for(const [axis,limit,sign] of sides(box)){
    const out=[]
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j],b=ring[i],da=(a[axis]-limit)*sign,db=(b[axis]-limit)*sign
      if(da<0!==db<0){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
      if(db>=0)out.push(b)
    }
    ring=out
    if(ring.length<3)return []
  }
  return ring
}
export function clipLine(line,box){
  const parts=[]
  let part=[]
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i]
    let t0=0,t1=1
    for(const [axis,limit,sign] of sides(box)){
      const da=(a[axis]-limit)*sign,db=(b[axis]-limit)*sign
      if(da<0&&db<0){t1=-1;break}
      if(da<0)t0=Math.max(t0,da/(da-db))
      else if(db<0)t1=Math.min(t1,da/(da-db))
    }
    if(t0>=t1){if(part.length>1)parts.push(part);part=[];continue}
    const at=t=>t===0?a:t===1?b:[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    if(t0>0||!part.length)part=[at(t0)]
    part.push(at(t1))
    if(t1<1){parts.push(part);part=[]}
  }
  if(part.length>1)parts.push(part)
  return parts
}

export function thin(line,tolerance,keep=()=>false){
  const used=new Uint8Array(line.length)
  used[0]=used[line.length-1]=1
  for(let i=1;i<line.length-1;i++)if(keep(line[i]))used[i]=1
  const walk=(a,b)=>{
    const [ax,az]=line[a],dx=line[b][0]-ax,dz=line[b][1]-az,length=Math.hypot(dx,dz)
    let far=tolerance,at=0
    for(let i=a+1;i<b;i++){
      const px=line[i][0]-ax,pz=line[i][1]-az,d=length?Math.abs(px*dz-pz*dx)/length:Math.hypot(px,pz)
      if(d>far){far=d;at=i}
    }
    if(at){used[at]=1;walk(a,at);walk(at,b)}
  }
  for(let a=0,i=1;i<line.length;i++)if(used[i]){walk(a,i);a=i}
  return line.filter((_,i)=>used[i])
}
export function thinRing(ring,tolerance){
  // Two far corners anchor the ring, otherwise its first point never goes.
  let half=0,far=0
  ring.forEach((p,i)=>{const d=Math.hypot(p[0]-ring[0][0],p[1]-ring[0][1]);if(d>far){far=d;half=i}})
  const out=[...thin(ring.slice(0,half+1),tolerance),...thin([...ring.slice(half),ring[0]],tolerance).slice(1,-1)]
  return out.length>2?out:ring
}
