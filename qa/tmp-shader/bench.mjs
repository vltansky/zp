import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
const all=JSON.parse(readFileSync(process.argv[2])),res={}
const mac=process.platform==='darwin'
const args=['--disable-gpu-program-cache','--disable-gpu-shader-disk-cache','--ignore-gpu-blocklist',mac?'--use-angle=metal':'--use-angle=d3d11']
for(const [name,progs] of Object.entries(all)){
  for(const mode of ['each','together']){
    const b=await chromium.launch({channel:'chrome',headless:true,args}),p=await b.newPage()
    p.setDefaultTimeout(0)
    await p.goto('about:blank')
    const r=await p.evaluate(async({progs,mode})=>{
      const gl=document.createElement('canvas').getContext('webgl2'),K=gl.getExtension('KHR_parallel_shader_compile')
      for(const e of ['EXT_color_buffer_float','EXT_color_buffer_half_float','OES_texture_float_linear','WEBGL_multi_draw','EXT_texture_filter_anisotropic','EXT_clip_control'])gl.getExtension(e)
      const info=gl.getExtension('WEBGL_debug_renderer_info'),gpu=gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
      const tick=()=>new Promise(d=>{const c=new MessageChannel;c.port1.onmessage=d;c.port2.postMessage(0)})
      const start=p=>{const o=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,p.a],[gl.FRAGMENT_SHADER,p.c]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(o,h)}gl.linkProgram(o);return o}
      const done=async o=>{while(!gl.getProgramParameter(o,K.COMPLETION_STATUS_KHR))await tick()}
      const draw=o=>{gl.useProgram(o);let u=0;const n=gl.getProgramParameter(o,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const x=gl.getActiveUniform(o,i);if([0x8B5E,0x8B5F,0x8B60,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DD2,0x8DCA,0x8DCF,0x8DD3,0x8DD4,0x8DD7].includes(x.type)){const l=gl.getUniformLocation(o,x.name);const a=[];for(let k=0;k<x.size;k++)a.push(u++);gl.uniform1iv(l,a)}}gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))}
      const out={gpu,parallel:!!K,cores:navigator.hardwareConcurrency,rows:[]}
      if(mode==='each')for(const p of progs){const t=performance.now(),o=start(p);await done(o);const m=performance.now(),ok=gl.getProgramParameter(o,gl.LINK_STATUS);if(ok)draw(o);out.rows.push([Math.round(m-t),Math.round(performance.now()-m),ok?gl.getError():String(gl.getProgramInfoLog(o)).slice(0,120)])}
      else{const t=performance.now(),os=progs.map(start);out.issue=Math.round(performance.now()-t);for(const o of os){await done(o);out.rows.push(Math.round(performance.now()-t))}out.linked=Math.round(performance.now()-t);for(const o of os)if(gl.getProgramParameter(o,gl.LINK_STATUS))draw(o);out.drawn=Math.round(performance.now()-t)}
      return out
    },{progs,mode})
    res[name+' '+mode]=r
    const nm=q=>q.pct+' '+(q.c.match(/#define SHADER_NAME (.*)/)?.[1]||q.c.match(/#define SHADER_TYPE (.*)/)?.[1]||'?')
    console.log('=====',name,mode,r.gpu,'cores',r.cores,'parallel',r.parallel)
    if(mode==='each'){
      const s=r.rows.map((x,i)=>[i,...x,nm(progs[i])]);console.log('sum link',s.reduce((a,x)=>a+x[1],0),'sum draw',s.reduce((a,x)=>a+x[2],0))
      console.log(s.sort((a,b)=>b[1]+b[2]-a[1]-a[2]).map(x=>x.join(' ')).join('\n'))
    }else console.log('issue',r.issue,'all linked',r.linked,'drawn',r.drawn)
    await b.close()
  }
}
