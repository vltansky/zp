// Page side of qa/freezes.mjs. Playwright serializes both functions, so
// neither may use module scope.

// Runs before the game. Each animation frame gets exclusive times per scope:
// a shader link inside a render is charged to gl.program, not to render.
export function installProbe(){
  const now=()=>performance.now()
  const probe=window.freezeProbe={frames:[],stack:[],current:undefined,on:false}
  const charge=(name,ms,bytes=0,note)=>{
    const frame=probe.current
    if(!frame)return
    const row=frame.scopes[name]??={ms:0,n:0,max:0,bytes:0}
    row.ms+=ms;row.n++;row.bytes+=bytes
    if(ms>row.max){row.max=ms;row.worst=note}
  }
  probe.span=(name,fn,bytes,note)=>{
    if(!probe.on)return fn()
    const scope={child:0},start=now()
    probe.stack.push(scope)
    try{return fn()}finally{
      const total=now()-start
      probe.stack.pop()
      const parent=probe.stack.at(-1)
      if(parent)parent.child+=total
      charge(name,total-scope.child,bytes,note)
    }
  }
  probe.wrap=(object,method,name,bytes,note)=>{
    const original=object[method]
    if(typeof original!=='function')throw Error('Nothing to measure at '+method)
    object[method]=function(...args){
      return probe.on?probe.span(name,()=>original.apply(this,args),bytes?.(args),note?.(args)):original.apply(this,args)
    }
  }
  const size=args=>args.reduce((n,a)=>Math.max(n,a?.byteLength??0),0)
  const gl=WebGL2RenderingContext.prototype
  for(const [name,methods] of Object.entries({
    'gl.compile':['compileShader','linkProgram'],
    // The first question about a program waits for its link to finish.
    'gl.link-wait':['getProgramParameter','getShaderParameter','getProgramInfoLog','getShaderInfoLog'],
    'gl.reflect':['getActiveUniform','getActiveAttrib','getUniformLocation','getAttribLocation'],
    'gl.buffer':['bufferData','bufferSubData'],
    'gl.texture':['texImage2D','texSubImage2D','texSubImage3D','texImage3D','texStorage2D','texStorage3D','compressedTexSubImage2D','generateMipmap'],
    'gl.wait':['readPixels','clientWaitSync','getSyncParameter','finish','getBufferSubData'],
    'gl.draw':['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced','blitFramebuffer','flush','fenceSync'],
    'gl.delete':['deleteBuffer','deleteTexture','deleteVertexArray','deleteFramebuffer','deleteProgram']
  }))for(const method of methods)probe.wrap(gl,method,name,size,args=>method+(name==='gl.link-wait'?' '+args[1]?.toString(16):''))
  probe.wrap(CanvasRenderingContext2D.prototype,'getImageData','canvas.readback',undefined,args=>args[2]+'x'+args[3])
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=callback=>raf(time=>{
    const start=now()
    // A gap runs from one callback to the next. Everything between them,
    // worker messages included, belongs to the earlier frame.
    if(probe.on&&probe.current&&start>probe.current.at){probe.current.gap=start-probe.current.at;probe.frames.push(probe.current)}
    if(probe.on)probe.current={at:start,gap:0,work:0,scopes:{},heap:performance.memory?.usedJSHeapSize??0}
    try{callback(time)}finally{if(probe.current)probe.current.work+=now()-start}
  })
}

// Drives the prescribed route. Returns every frame and the page state at its end.
export async function drive({points,speed,mode,seconds,stay=false}){
  const {player:p,district,landmarkStream,ui,world,renderer,sky,traffic,foot,trams,glazing,grass,loose,jump}=sim,probe=freezeProbe
  if(!probe.ready){
    probe.ready=true
    const assemble=district.assemble
    district.assemble=function*(request,data){
      const steps=assemble.call(this,request,data)
      for(let n=0;;n++){
        const step=probe.span('stream.assemble',()=>steps.next())
        if(step.done)return step.value
        yield
      }
    }
    for(const name of ['commit','schedule','batch','plan','update','load'])probe.wrap(district,name,'stream.'+name)
    if(landmarkStream)probe.wrap(landmarkStream,'load','landmarks')
    probe.wrap(renderer,'render','render')
    probe.wrap(renderer,'setSize','resize')
    probe.wrap(sky,'frame','sky.frame')
    probe.wrap(glazing,'refresh','glazing')
    probe.wrap(ui,'frame','ui.frame')
    // Older builds in a paired run do not expose every system.
    for(const [name,object] of Object.entries({traffic,foot,trams,grass,loose}))if(object)probe.wrap(object,'frame',name+'.frame')
  }
  const ends=[0]
  for(let i=1;i<points.length;i++)ends.push(ends[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]))
  const [from,to]=points
  if(!stay)jump({id:'probe',name:'',current:'',note:'',p:from,target:to})
  if((mode==='drive')!==p.drive){p.toggle('opening');p.drive=mode==='drive'}
  const length=Math.min(ends.at(-1),speed*seconds),frame=ui.frame
  let metres=0,start=performance.now(),before=start,yaw=Math.atan2(to[0]-from[0],from[1]-to[1])
  const turn=(goal,limit)=>{
    const delta=Math.atan2(Math.sin(goal-yaw),Math.cos(goal-yaw))
    yaw+=Math.max(-limit,Math.min(limit,delta))
  }
  ui.frame=function(...args){
    frame.apply(this,args)
    const time=performance.now(),dt=(time-before)/1000
    before=time
    metres=Math.min(length,(time-start)*speed/1000)
    const i=Math.max(1,ends.findIndex(end=>end>=metres&&end>0))
    const [x,z]=points[i-1],[a,b]=points[i],t=(metres-ends[i-1])/(ends[i]-ends[i-1]||1)
    p.x=x+(a-x)*t;p.z=z+(b-z)*t;p.y=world.ground(p.x,p.z,p.y)
    const seconds=(time-start)/1000
    // A walker looks over a shoulder and back every four seconds.
    turn(Math.atan2(a-x,z-b)+(mode==='walk'&&seconds%4>2?2.6:0),(mode==='walk'?4:1.8)*dt)
    p.yaw=yaw;p.speed=speed
  }
  probe.frames=[];probe.current=undefined;probe.on=true
  // A key that comes back was compiled, destroyed with its last material and
  // compiled again.
  const live=new Set(renderer.info.programs),births=[]
  probe.keys??=new Set(renderer.info.programs.map(p=>p.cacheKey))
  const hash=text=>{let h=0;for(let i=0;i<text.length;i++)h=Math.imul(h,31)+text.charCodeAt(i)|0;return (h>>>0).toString(36)}
  const census=()=>{for(const p of renderer.info.programs)if(!live.has(p)){
    live.add(p)
    births.push({at:performance.now(),name:p.name||p.type,key:hash(p.cacheKey),rebuilt:probe.keys.has(p.cacheKey)})
    probe.keys.add(p.cacheKey)
  }}
  const programs=renderer.info.programs.length,worker={...district.workerStats}
  performance.mark('freeze-origin',{detail:performance.now()})
  const origin=performance.now()
  // Meshes left out while their shader links: pop-in the frame times hide.
  const skips={draws:0,frames:0,longest:0,at:[]}
  let left=sim.shaders?.skipped??0,streak=0
  const absent=()=>{
    const n=(sim.shaders?.skipped??0)-left
    left+=n;skips.draws+=n;skips.frames+=Number(n>0)
    streak=n?streak+1:0;skips.longest=Math.max(skips.longest,streak)
    if(n)skips.at.push([Math.round(performance.now()-origin),n])
  }
  try{
    while(metres<length){await new Promise(requestAnimationFrame);census();absent()}
  }finally{probe.on=false;ui.frame=frame}
  const frames=probe.frames.map(f=>({...f,at:f.at-origin}))
  return {frames,metres,origin,skips,births:births.map(b=>({...b,at:b.at-origin})),programs:[programs,renderer.info.programs.length],
    queue:district.queue.length,pages:district.pages.size,scale:renderer.getPixelRatio(),reduced:sky.reduced,
    worker:{used:district.workerStats.used-worker.used,failed:district.workerStats.failed},
    size:[renderer.domElement.width,renderer.domElement.height]}
}
