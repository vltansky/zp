// Three releases the binding states of an instance by scanning every geometry.
// Unlink a page immediately, but amortize those scans over subsequent frames.
type Instance={dispose():void}
const time=()=>performance.now()
export class PageRetirement{
  private queue:Instance[]=[]
  private cursor=0
  add(mesh:Instance){this.queue.push(mesh)}
  flush(deadline:number,now=time){
    while(this.cursor<this.queue.length){
      this.queue[this.cursor++].dispose()
      if(now()>=deadline)break
    }
    // Don't retain a whole trip's worth of pages under continuous load.
    if(this.cursor===this.queue.length||this.cursor>=128){
      this.queue.splice(0,this.cursor)
      this.cursor=0
    }
  }
}
