// Uniform hash grid for a few dozen moving agents, after the 2D hash-grid
// broad phase of Godot 3. Buckets are doubly linked lists in typed arrays,
// so inserting, moving and querying allocate nothing per step. Agents are
// identified by their index in the caller's array. A query returns indices
// in ascending order, so a scan visits neighbours in the same order as a
// loop over the whole array and keeps tie-breaking identical.
export class AgentGrid{
  readonly cell:number
  count=0
  private mask:number
  private head:Int32Array
  private next=new Int32Array(0)
  private prev=new Int32Array(0)
  private bucket=new Int32Array(0)
  // Cell of each agent. A short list is quicker to read through than to look up.
  private ix=new Int32Array(0)
  private iz=new Int32Array(0)
  private seen=new Uint32Array(0)
  private stamp=0
  constructor(cell:number,capacity=64,buckets=256){
    this.cell=cell
    // A power of two keeps the bucket a mask of the mixed cell key.
    let n=1;while(n<buckets)n<<=1
    this.mask=n-1
    this.head=new Int32Array(n).fill(-1)
    this.grow(capacity)
  }
  private grow(capacity:number){
    const copy=(a:Int32Array)=>{const b=new Int32Array(capacity);b.set(a);return b}
    this.next=copy(this.next);this.prev=copy(this.prev);this.bucket=copy(this.bucket)
    this.ix=copy(this.ix);this.iz=copy(this.iz)
    const seen=new Uint32Array(capacity);seen.set(this.seen);this.seen=seen
  }
  private key(ix:number,iz:number){
    return (Math.imul(ix,0x8da6b343)^Math.imul(iz,0xd8163841))>>>0&this.mask
  }
  private link(i:number,b:number){
    const h=this.head[b]
    this.bucket[i]=b;this.prev[i]=-1;this.next[i]=h
    if(h>=0)this.prev[h]=i
    this.head[b]=i
  }
  private unlink(i:number){
    const p=this.prev[i],n=this.next[i]
    if(p>=0)this.next[p]=n
    else this.head[this.bucket[i]]=n
    if(n>=0)this.prev[n]=p
  }
  // Empty only the buckets in use, not the whole table.
  clear(){
    for(let i=0;i<this.count;i++)this.head[this.bucket[i]]=-1
    this.count=0
  }
  // Index n must equal the current count: agents are appended in array order.
  add(x:number,z:number){
    const i=this.count++
    if(i>=this.next.length)this.grow(Math.max(16,this.next.length*2))
    const ix=this.ix[i]=Math.floor(x/this.cell),iz=this.iz[i]=Math.floor(z/this.cell)
    this.link(i,this.key(ix,iz))
    return i
  }
  move(i:number,x:number,z:number){
    const ix=Math.floor(x/this.cell),iz=Math.floor(z/this.cell)
    if(ix===this.ix[i]&&iz===this.iz[i])return
    this.ix[i]=ix;this.iz[i]=iz
    const b=this.key(ix,iz)
    if(b===this.bucket[i])return
    this.unlink(i)
    this.link(i,b)
  }
  // Indices of every agent whose cell overlaps the closed box. Hash
  // collisions may add distant agents; callers keep their exact test.
  query(x0:number,z0:number,x1:number,z1:number,out:Int32Array){
    const c=this.cell,a=Math.floor(x0/c),b=Math.floor(z0/c),e=Math.floor(x1/c),f=Math.floor(z1/c)
    // Past a few cells, reading the whole short list costs less than the buckets.
    if(this.count<=(e-a+1)*(f-b+1)*4){
      const ix=this.ix,iz=this.iz
      let n=0
      for(let i=0;i<this.count;i++)if(ix[i]>=a&&ix[i]<=e&&iz[i]>=b&&iz[i]<=f)out[n++]=i
      return n
    }
    // Wrap the stamp before it repeats a value still stored in `seen`.
    if(++this.stamp===0xffffffff){this.seen.fill(0);this.stamp=1}
    const stamp=this.stamp
    let n=0
    // A box wider than the table visits each bucket once.
    if((e-a+1)*(f-b+1)>this.mask+1){
      for(let i=0;i<this.count;i++)out[n++]=i
      return n
    }
    for(let i=a;i<=e;i++)for(let j=b;j<=f;j++){
      for(let k=this.head[this.key(i,j)];k>=0;k=this.next[k]){
        if(this.seen[k]===stamp)continue
        this.seen[k]=stamp
        // Insertion keeps the result sorted; a query returns a handful.
        let m=n++
        while(m>0&&out[m-1]>k){out[m]=out[m-1];m--}
        out[m]=k
      }
    }
    return n
  }
}
