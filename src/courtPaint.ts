type Stroke=(u:number,v:number,u2:number,v2:number)=>void

// These are scaled school-yard layouts. Keep the measured outline and
// fittings fixed, then fit the paint inside even on a short practice court.
export function courtPaint(sport:string,half:number,side:number,lod:number,mark:Stroke){
  if(lod>=2)return
  if(sport==='volleyball'){
    for(const x of [-half/3,half/3])mark(x,-side,x,side)
    return
  }
  const basketball=sport==='basketball'
  if(!basketball&&sport!=='football'&&sport!=='soccer')return
  const scale=basketball?Math.min(1,half/14,side/7.5):Math.min(1,half/52.5,side/34)
  const radius=(basketball?1.8:9.15)*scale
  const divisions=lod===0?24:12
  function arc(x:number,r:number,dir:number,full=false){
    const pieces=full?divisions:divisions/2
    let u=x,v=-r
    for(let i=1;i<=pieces;i++){
      const angle=2*Math.PI*i/divisions
      const a=x+dir*r*Math.sin(angle),b=-r*Math.cos(angle)
      mark(u,v,a,b)
      u=a;v=b
    }
  }
  arc(0,radius,1,true)
  for(const dir of [-1,1]){
    const end=dir*half
    function box(depth:number,width:number){
      const x=end-dir*depth*scale,v=width*scale/2
      mark(end,-v,x,-v)
      mark(x,-v,x,v)
      mark(x,v,end,v)
      return x
    }
    if(basketball){
      const line=box(5.8,4.9)
      arc(line,radius,-dir)
      if(lod===0){
        // The hoop centre is 1.17 m inside the baseline in detailPlay.
        const hoop=end-dir*1.17
        const r=Math.min(6.75*scale,side-.25)
        arc(hoop,r,-dir)
        for(const v of [-r,r])mark(end,v,hoop,v)
      }
    }else{
      box(16.5,40.32)
      if(lod===0)box(5.5,18.32)
    }
  }
}
