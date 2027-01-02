// Non-stalling async GPU frame timer using EXT_disjoint_timer_query_webgl2.
// Samples every 5th frame into a 4-deep ring and drains completed queries without
// blocking pipeline flushes or synchronous state readbacks.
type TimerExt={readonly TIME_ELAPSED_EXT:number}

const sampleEvery=5
const maxPending=4
const ringSize=8

export class GpuTimer {
  private readonly gl:WebGL2RenderingContext|null
  private readonly ext:TimerExt|null
  private readonly pending:WebGLQuery[]=[]
  private readonly samples=new Float32Array(ringSize)
  private count=0
  private cursor=0
  private tick=0
  private active=false
  private lastSample=0

  constructor(gl:WebGLRenderingContext|WebGL2RenderingContext|null|undefined){
    const gl2=gl&&typeof (gl as WebGL2RenderingContext).createQuery==='function'?gl as WebGL2RenderingContext:null
    const ext=gl2?(gl2.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt|null):null
    this.gl=ext?gl2:null
    this.ext=ext
  }

  get supported(){return this.gl!==null}
  get lastMs(){return this.lastSample}

  // Drain any completed queries without blocking, and start a new one every 5th frame.
  begin(){
    if(!this.gl||!this.ext)return
    this.drain()
    this.tick++
    if(this.tick%sampleEvery!==0||this.pending.length>=maxPending)return
    const q=this.gl.createQuery()
    if(!q)return
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT,q)
    this.pending.push(q)
    this.active=true
  }

  end(){
    if(!this.active||!this.gl||!this.ext)return
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)
    this.active=false
  }

  private drain(){
    const gl=this.gl!
    while(this.pending.length){
      const q=this.pending[0]
      if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break
      this.pending.shift()
      const ns=Number(gl.getQueryParameter(q,gl.QUERY_RESULT))
      gl.deleteQuery(q)
      const ms=ns*1e-6
      // Discard disjoint/suspended outliers outside a plausible single-frame range.
      if(Number.isFinite(ms)&&ms>0.05&&ms<250){
        this.lastSample=ms
        this.samples[this.cursor]=ms
        this.cursor=(this.cursor+1)%ringSize
        if(this.count<ringSize)this.count++
      }
    }
  }

  // Median of recent completed GPU frames, or 0 when unsupported / no samples yet.
  medianMs(){
    if(!this.count)return 0
    const copy=Array.from(this.samples.subarray(0,this.count)).sort((a,b)=>a-b)
    return copy[copy.length>>1]
  }

  // Drop in-flight queries on tab hide or context loss so suspended gaps never pollute samples.
  reset(){
    if(this.gl){
      if(this.active&&this.ext){try{this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)}catch{}}
      for(const q of this.pending){try{this.gl.deleteQuery(q)}catch{}}
    }
    this.pending.length=0
    this.active=false
    this.lastSample=0
  }
}
