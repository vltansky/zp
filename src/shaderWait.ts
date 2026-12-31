export type Blocker='needed'|'other'

// The first city frame repeats until its shaders are built. A stalled phone
// reports only "94 %", so split that time by what held it: shaders the picture
// asked for, shaders queued beside it by cars and people, or the redraws.
export function shaderWait(clock=()=>performance.now()){
  const ms={needed:0,other:0,draw:0}
  let kind:keyof typeof ms|undefined,since=0,left=0,redraws=0,begun=false
  function charge(){
    const now=clock()
    if(kind)ms[kind]+=now-since
    since=now
  }
  return {
    blocked(by:Blocker,waiting:number){charge();begun=true;kind=by;left=waiting},
    redraw(waiting:number){charge();begun=true;kind='draw';left=waiting;redraws++},
    end(waiting:number){
      if(!kind)return
      charge();kind=undefined;left=waiting
    },
    // Read while the page closes: never ask the driver here, it may block.
    fields():Record<string,number>{
      if(!begun)return {}
      charge()
      return {shader_needed_ms:Math.round(ms.needed),shader_other_ms:Math.round(ms.other),
        shader_draw_ms:Math.round(ms.draw),shader_left:left,shader_redraws:redraws}
    }
  }
}
