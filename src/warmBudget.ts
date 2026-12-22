// Count synchronous driver submission only. Waiting for a parallel
// compile or GPU fence does not block steering on the main thread.
export class WarmBudget{
  size:number
  private max:number
  private mobile:boolean
  constructor(mobile:boolean,max:number){
    this.mobile=mobile
    this.max=max
    this.size=mobile?Math.ceil(max/2):max
  }
  record(ms:number){
    if(!this.mobile)return
    if(ms>4)this.size=Math.max(1,Math.floor(this.size/2))
    else if(ms<2)this.size=Math.min(this.max,this.size+1)
  }
}
