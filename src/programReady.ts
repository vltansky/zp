import * as T from 'three'
import {lightUniforms,type Uniforms} from './lightUniforms.ts'
import type {Blocker} from './shaderWait.ts'

type Program=NonNullable<T.WebGLRenderer['info']['programs']>[number]&{isReady():boolean;getUniforms():Uniforms}
type Draw=T.WebGLRenderer['renderBufferDirect']

// The driver links shaders on its own threads, but the first uniform lookup
// waits for the link and freezes the frame for 30-500 ms. During play a mesh
// whose program is still linking sits out a few frames instead.
const counters=new WeakMap<T.WebGLRenderer,()=>number>()
// Images kept for later frames (cached shadows, reflections) call this before
// a pass; the result tells afterwards whether a mesh was left out of it.
export function leftOut(renderer:T.WebGLRenderer){
  const count=counters.get(renderer),before=count?.()
  return ()=>count?.()!==before
}
type Pending={at:number;tick:number}

// Defer the first COMPLETION_STATUS_KHR poll during paced play so ANGLE/Metal's
// background compiler finishes asynchronously without CommandBufferHelper::Finish
// stalling the main thread on the just-submitted frame.
const linkGraceMs=24,linkGraceTicks=2,maxPollsPerFrame=2

export function programReady(renderer:T.WebGLRenderer,scene:T.Scene,now=()=>performance.now(),askEveryMs=0){
  const waiting=new Map<Program,Pending>(),linking=Symbol('linking')
  // Programs a draw had to skip. The rest were queued beside the picture.
  const needed=new Set<Program>()
  const lights=lightUniforms(()=>renderer.info.render.frame)
  // Materials and shapes a pass has met. The first draw of each uploads it and writes its shader.
  const met=new WeakSet<object>()
  let share=Infinity,spent=0,unmet=false,peak=0
  let hooked:Program[]|undefined,holding=false,active=false,skipped=0,tick=0
  const adopt=(program:Program)=>{
    // Three deletes a program with its last material. Streets come back with
    // the same few hundred variants, so keep each one until the context dies.
    program.usedTimes++
    waiting.set(program,{at:now(),tick})
    peak=Math.max(peak,waiting.size)
    // Each question is a synchronous trip to Safari's GPU process. Loading asked
    // 13 000 a second and took that time from the very builds it waited for.
    if(askEveryMs){
      const ask=program.isReady
      let ready=false,next=0
      program.isReady=function(){
        const time=now()
        if(ready||time<next)return ready
        next=time+askEveryMs
        return ready=ask.call(program)
      }
    }
    const lookup=program.getUniforms
    // Three asks for uniforms after it has started the link and before it
    // touches GL state, so leaving here keeps the renderer consistent.
    program.getUniforms=function(){
      if(holding&&waiting.has(program)){needed.add(program);throw linking}
      program.getUniforms=lookup
      waiting.delete(program)
      needed.delete(program)
      const uniforms=lookup.call(program)
      lights(uniforms)
      return uniforms
    }
  }
  // A restored context brings a new, empty program list.
  const hook=()=>{
    const programs=renderer.info.programs as Program[]|null
    if(!programs||programs===hooked)return
    hooked=programs
    waiting.clear()
    needed.clear()
    peak=0
    programs.forEach(adopt)
    programs.push=(...added)=>{
      added.forEach(adopt)
      return Array.prototype.push.apply(programs,added)
    }
  }
  hook()
  const direct:Draw=renderer.renderBufferDirect
  renderer.renderBufferDirect=(camera,drawScene,geometry,material,object,group)=>{
    if(!active&&!holding){
      direct.call(renderer,camera,drawScene,geometry,material,object,group)
      return
    }
    // Three passes no scene for shadows and an empty one for full-screen
    // effects. A picture without its last effect is black, so those wait.
    if(!active||holding||(drawScene!==null&&drawScene!==scene)){
      // The first mesh under a new sky makes Three filter the sky in the middle
      // of that mesh's draw. Finish such an inner pass, or it starts over for
      // every mesh.
      const outer=holding
      holding=false
      try{direct.call(renderer,camera,drawScene,geometry,material,object,group)}
      finally{holding=outer}
      return
    }
    const fresh=share<Infinity&&!(met.has(material)&&met.has(geometry))
    if(fresh&&spent>=share){skipped++;unmet=true;return}
    const from=fresh?now():0
    holding=true
    try{direct.call(renderer,camera,drawScene,geometry,material,object,group)}
    catch(error){
      if(error!==linking)throw error
      skipped++
    }finally{
      holding=false
      if(fresh){
        met.add(material).add(geometry)
        spent+=now()-from
      }
    }
  }
  counters.set(renderer,()=>skipped)
  return {
    get skipped(){return skipped},
    get waiting(){return waiting.size},
    // True while the driver still builds a shader that a draw asked for.
    get linking(){return this.blocker!==undefined},
    // Needed shaders are asked first, so 'other' means the picture has all of its own.
    get blocker():Blocker|undefined{
      for(const program of needed)if(!program.isReady())return 'needed'
      for(const program of waiting.keys())if(!program.isReady())return 'other'
      return undefined
    },
    // True while a linked shader still waits for its turn in frame().
    get finished(){
      for(const program of waiting.keys())if(program.isReady())return true
      return false
    },
    // Loading screens and captures need complete pictures and may wait.
    set active(value:boolean){active=value},
    get active(){return active},
    // Milliseconds one pass may give to meshes it has not met. The rest wait for
    // the next pass, so a page in use can answer in between.
    set share(ms:number){share=ms},
    // The last pass used up its share. Another one asks for more shaders while the driver builds the first.
    get unmet(){return unmet},
    // Call before the frame's first draw. Even a linked program answers its
    // first lookup only after the queued GPU commands, so do it on an empty
    // queue and stop at the budget.
    // Paced frames are for play: fresh programs get a grace period and only a
    // few are asked. Otherwise every waiting program is asked until the budget
    // or the limit ends the frame's turn.
    frame(budget=1.5,limit=Infinity,paced=Number.isFinite(budget)&&Number.isFinite(limit)){
      hook()
      spent=0;unmet=false
      tick++
      if(!active||!waiting.size)return
      const start=now(),stop=start+budget
      const maxPolls=paced?Math.max(maxPollsPerFrame,limit):Infinity
      let done=0,polls=0,remaining=waiting.size
      for(const [program,meta] of waiting){
        if(remaining--<=0)break
        if(paced&&(tick-meta.tick<linkGraceTicks||start-meta.at<linkGraceMs))continue
        polls++
        if(!program.isReady()){
          if(paced){
            meta.at=start
            meta.tick=tick
            waiting.delete(program)
            waiting.set(program,meta)
          }
          if(polls>=maxPolls||now()>=stop)return
          continue
        }
        program.getUniforms()
        if(++done>=limit||polls>=maxPolls||now()>=stop)return
      }
    },
    // Loading frames. In the lobby the player taps, so start a few linked programs
    // per frame, paced like play: flushing them all froze a press for over 3 s.
    // After the last button nobody is waiting on input, so start what fits in about
    // two frames. A phone still starts at most four: each one it draws builds a Metal
    // pipeline, and more at once froze an iPhone. A lookup
    // also waits for the GPU work queued before it, so a slow Metal build ends the turn.
    rehearse(choosing:boolean,phone:boolean){
      if(choosing)this.frame(12,phone?2:4,true)
      else this.frame(28,phone?4:Infinity,false)
    },
    // Share of the most programs ever waiting at once that have been started since.
    get released(){
      return peak?1-waiting.size/peak:1
    }
  }
}
