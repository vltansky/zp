// Runs only in the poster generator. All dimensions before rasterisation
// are world metres. The photographs supply broad tones, not street detail.
export async function bakeSurface({data,sheet,satellite}){
  const {n,hills,size,x0,z0,cover,buildings,roads,areas,trees,crossings}=data
  const [,left,top,span,res]=sheet,scale=res/span
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=res
  const c=canvas.getContext('2d',{willReadFrequently:true})
  const photo=new Image()
  photo.src=satellite
  await photo.decode()
  c.scale(scale,scale)
  c.translate(-left,-top)
  c.drawImage(photo,-4114,-3336,11445,10563)
  // Light the relief from the southeast. Smoothly interpolate the DEM
  // gradients rather than quantising the light to one face per 25 m cell.
  const shade=new Float32Array((n+1)**2)
  for(let j=1;j<n;j++)for(let i=1;i<n;i++){
    const k=j*(n+1)+i
    shade[k]=Math.max(-.28,Math.min(.22,((hills[k-1]-hills[k+1])*.8+(hills[k-n-1]-hills[k+n+1])*.45)*n/(4*size)))
  }
  const img=c.getImageData(0,0,res,res),pixels=img.data
  const step=span/res*n/size
  for(let j=0;j<res;j++){
    const z=(top-z0)*n/size+j*step,b=z%1
    for(let i=0;i<res;i++){
      const x=(left-x0)*n/size+i*step,a=x%1,k=Math.floor(z)*(n+1)+Math.floor(x)
      const slope=(shade[k]*(1-a)+shade[k+1]*a)*(1-b)+(shade[k+n+1]*(1-a)+shade[k+n+2]*a)*b
      const g=cover[Math.floor(z*2)*n*2+Math.floor(x*2)]/15
      const at=(j*res+i)*4,light=1+slope
      pixels[at]=(pixels[at]*.58+84-49*g)*light
      pixels[at+1]=(pixels[at+1]*.58+79-29*g)*light
      pixels[at+2]=(pixels[at+2]*.51+73-42*g)*light
    }
  }
  c.putImageData(img,0,0)
  const inside=(x,z,r=60)=>x>=left-r&&z>=top-r&&x<=left+span+r&&z<=top+span+r
  const path=(p,dx=0,dz=0)=>{
    c.moveTo(p[0]+dx,p[1]+dz)
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i]+dx,p[i+1]+dz)
  }
  const stroke=(colour,w)=>{c.strokeStyle=colour;c.lineWidth=w;c.stroke()}
  const fill=(colour)=>{c.fillStyle=colour;c.fill('evenodd')}
  const palette={sand:'#d8bb85',pedestrian:'#b7afa1',grass:'#9caa5a88',park:'#80944688',wood:'#3b602fc0',
    parking:'#898780',pitch:'#729055',concrete:'#afa292',flowerbed:'#77482a',water:'#386f80'}
  c.lineJoin=c.lineCap='round'
  for(const [kind,...rings] of areas){
    if(!palette[kind])continue
    c.beginPath()
    for(const ring of rings){path(ring);c.closePath()}
    if(kind==='water'){
      stroke('#dfc59499',8)
      fill(palette.water)
      c.save();c.clip('evenodd')
      for(const [w,col] of [[32,'#75b6a32a'],[15,'#8ac9a944'],[5,'#afdbbe77'],[1.8,'#e9ebcaac']])stroke(col,w)
      c.restore()
    }else{
      fill(palette[kind])
      if(kind==='parking'||kind==='pitch')stroke('#ebe2ceaa',1)
    }
  }
  // Shoulders, paths, pavement, rails and dashed lane separators.
  const ordered=roads.slice().sort(([a],[b])=>a-b)
  for(const [w,,p,kind] of ordered){
    c.beginPath();path(p)
    if(w>=4)stroke('#54504399',w+4.6)
    stroke(kind===1?'#ac966b':w<4?'#a79b85':'#ccc1a9',w+(w>=4?3.4:1))
  }
  for(const [w,lanes,p,kind] of ordered){
    c.beginPath();path(p)
    stroke(kind===2?'#524d43':kind===1?'#c3ad85':w<4?'#c8bda7':w<7?'#88847b':'#646263',w)
    if(kind===2){stroke('#a5967d',1);continue}
    if(w<6)continue
    c.save()
    c.lineCap='butt'
    for(let j=0;j<=lanes;j++){
      const edge=!j||j===lanes
      const offset=(w-.9)*(j/lanes-.5)
      c.beginPath()
      for(let i=2;i<p.length;i+=2){
        const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z
        const s=offset/(Math.hypot(dx,dz)||1)
        c.moveTo(x-s*dz,z+s*dx);c.lineTo(x+dx-s*dz,z+dz+s*dx)
      }
      c.setLineDash(edge?[]:[3,5])
      stroke(edge?'#b3afa58c':'#f8efd9ed',edge ? .29 : .42)
    }
    c.restore()
  }
  for(const [x,z,angle,w] of crossings){
    c.save();c.translate(x,z);c.rotate(angle);c.fillStyle='#ede6d1'
    for(let i=.2-w/2;i<w/2-.5;i++)c.fillRect(-1.6,i,3.2,.48)
    c.restore()
  }
  // A repeatable distribution of cars on the larger streets. Leave the
  // landing clear so the real starter and its shadow are never duplicated.
  let seed=127
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(const [w,lanes,p] of ordered)if(w>=8&&lanes>=2){
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,len=Math.hypot(dx,dz)
      c.save();c.translate(x,z);c.rotate(Math.atan2(dz,dx))
      for(let u=10+random()*14;u<len-8;u+=13+random()*25){
        if(Math.hypot(x+u*dx/len-data.pose[0],z+u*dz/len-data.pose[2])<65)continue
        const v=w*((Math.floor(random()*lanes)+.5)/lanes-.5)
        c.fillStyle='#2a2623aa';c.fillRect(u-1,v-1.5,5,2.5)
        c.fillStyle=['#e9ddc6','#913e2b','#485469','#aaa9a0','#292b2f'][Math.floor(random()*5)]
        c.fillRect(u,v-1,4.3,2);c.fillStyle='#232932';c.fillRect(u+2.8,v-.8,.9,1.6)
      }
      c.restore()
    }
  }
  // Project the roof AND the connecting side faces, including concave wings.
  // Each building has one silhouette, so overlapping faces cannot darken it.
  const mask=document.createElement('canvas')
  mask.width=mask.height=res
  const m=mask.getContext('2d')
  m.setTransform(c.getTransform())
  m.fillStyle='#202136'
  for(const [h,,p] of buildings){
    if(!inside(p[0],p[1],300))continue
    const dx=-h*.72,dz=-h*.32
    c.beginPath();path(p);c.closePath()
    stroke('#28221f30',6);stroke('#352f2855',2)
    const shadow=new Path2D()
    shadow.moveTo(p[0]+dx,p[1]+dz)
    for(let i=2;i<p.length;i+=2)shadow.lineTo(p[i]+dx,p[i+1]+dz)
    shadow.closePath()
    m.fill(shadow)
    for(let i=0;i<p.length;i+=2){
      const j=(i+2)%p.length
      m.beginPath();m.moveTo(p[i],p[i+1]);m.lineTo(p[j],p[j+1])
      m.lineTo(p[j]+dx,p[j+1]+dz);m.lineTo(p[i]+dx,p[i+1]+dz);m.fill()
    }
  }
  c.save();c.resetTransform();c.globalAlpha=.48
  c.drawImage(mask,0,0);c.restore()
  mask.width=1
  const stems=data.stems.slice()
  for(const [i,j,code] of trees){
    const b=atob(code)
    for(let k=0;k<b.length;k+=3){
      const packed=b.charCodeAt(k+2)
      stems.push([128*i+b.charCodeAt(k)*.5+.25,128*j+b.charCodeAt(k+1)*.5+.25,packed&31,3+(packed>>5)])
    }
  }
  for(const [x,z,h,d] of stems){
    if(!inside(x,z))continue
    const a=x-h*.49,b=z-h*.22
    c.beginPath();c.ellipse(a,b,d*.63,d*.46,.42,0,Math.PI*2)
    fill('#1221277d')
    c.beginPath();c.arc(x,z,d*.52,0,Math.PI*2);fill('#34421f70')
  }
  return canvas.toDataURL('image/webp',.80).split(',')[1]
}
