export type Obstacle=[number,number,number,number]
export const plaqueWidth=(n:string)=>Math.max(.38,.109*n.length+.068)

export function mount(length:number,width:number,base:number,height:number,
  grade:(x:number)=>number,occupied:Obstacle[],fixed?:'home'|'post',blocked?:(x:number)=>boolean){
  // A gap in the corner grille at No. 6 is only 48 cm wide. Keep the
  // hand-modelled address there even when the archive facade is re-batched.
  const offsets=fixed==='home'?[.711]:fixed==='post'?[1.49]:[.85,1.14,.65,1.48,1.88,2.29,2.63,3,3.45,4,4.5,5,5.52,6.2]
  for(const step of fixed?[0]:[0,.23,-.24,.48,-.47,.75,-.68,1]){
    for(const offset of offsets)for(const x of fixed==='home'?[offset]:fixed==='post'?[length-offset]:[offset,length-offset]){
      if(offset>length/2||x-width/2<.31)continue
      const y=base+step,up=y-grade(x)
      if(up<1.5||up+height>3.95)continue
      if(!occupied.some(([l,r,b,t])=>x+width/2+.035>l&&x-width/2-.035<r&&y+height+.05>b&&y-.05<t)&&!blocked?.(x))return {x,y}
    }
  }
}
