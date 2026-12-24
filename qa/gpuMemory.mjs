// Counts GPU allocations of a page from inside it. Pass gpuMemory as openGame
// `init`: window.__gpu then holds live textures, renderbuffers and vertex buffers.
export function gpuMemory(){
  // Bytes per texel of the sized formats Three allocates.
  const texel={6408:4,32856:4,6407:3,32849:3,35907:4,33326:4,34836:16,34842:8,34843:6,33327:8,33325:2,6403:1,33321:1,33323:2,35898:4,33189:2,33190:4,36012:4,35056:4,36013:8,36194:2,6409:1,6410:2,6406:1}
  const P=WebGL2RenderingContext.prototype,textures=new Map(),buffers=new Map()
  const binding=(gl,t)=>gl.getParameter(t===gl.TEXTURE_2D?gl.TEXTURE_BINDING_2D:t===gl.TEXTURE_2D_ARRAY?gl.TEXTURE_BINDING_2D_ARRAY:t===gl.TEXTURE_3D?gl.TEXTURE_BINDING_3D:gl.TEXTURE_BINDING_CUBE_MAP)
  const face=t=>t>=34069&&t<=34074
  // Each record holds the bytes of every level and face uploaded so far.
  const add=(tex,key,bytes,size)=>{if(!tex)return;const r=textures.get(tex)??{levels:new Map(),size:''};r.levels.set(key,bytes);if(size)r.size=size;textures.set(tex,r)}
  const storage2D=P.texStorage2D
  P.texStorage2D=function(t,levels,f,w,h){
    const faces=t===this.TEXTURE_CUBE_MAP?6:1,tex=binding(this,t)
    textures.delete(tex)
    for(let l=0;l<levels;l++)add(tex,'s'+l,Math.max(1,w>>l)*Math.max(1,h>>l)*faces*(texel[f]??4),w+'x'+h+(faces>1?' cube':''))
    return storage2D.apply(this,arguments)
  }
  const storage3D=P.texStorage3D
  P.texStorage3D=function(t,levels,f,w,h,d){
    const tex=binding(this,t)
    textures.delete(tex)
    for(let l=0;l<levels;l++)add(tex,'s'+l,Math.max(1,w>>l)*Math.max(1,h>>l)*(t===this.TEXTURE_3D?Math.max(1,d>>l):d)*(texel[f]??4),w+'x'+h+'x'+d)
    return storage3D.apply(this,arguments)
  }
  const image2D=P.texImage2D
  P.texImage2D=function(t,level,f,...a){
    let w,h
    if(a.length>=6){w=a[0];h=a[1]}else{const s=a.at(-1);w=s?.width??s?.videoWidth;h=s?.height??s?.videoHeight}
    if(w&&h)add(binding(this,face(t)?this.TEXTURE_CUBE_MAP:t),t+':'+level,w*h*(texel[f]??4),level?'':w+'x'+h+(face(t)?' cube':''))
    return image2D.apply(this,[t,level,f,...a])
  }
  const image3D=P.texImage3D
  P.texImage3D=function(t,level,f,w,h,d){add(binding(this,t),'3:'+level,w*h*d*(texel[f]??4),level?'':w+'x'+h+'x'+d);return image3D.apply(this,arguments)}
  const generate=P.generateMipmap
  // Immutable storage already includes the mip chain. Only estimate it
  // for mutable images, or large atlases count their lower levels twice.
  P.generateMipmap=function(t){const r=textures.get(binding(this,t));if(r&&!r.levels.has('s0')&&!r.levels.has('mips'))r.levels.set('mips',[...r.levels.values()].reduce((s,b)=>s+b,0)/3);return generate.apply(this,arguments)}
  const drop=P.deleteTexture
  P.deleteTexture=function(t){textures.delete(t);return drop.apply(this,arguments)}
  const storage=P.renderbufferStorage
  P.renderbufferStorage=function(t,f,w,h){buffers.set(this.getParameter(this.RENDERBUFFER_BINDING),{w,h,bytes:w*h*(texel[f]??4)});return storage.apply(this,arguments)}
  const multisample=P.renderbufferStorageMultisample
  P.renderbufferStorageMultisample=function(t,s,f,w,h){buffers.set(this.getParameter(this.RENDERBUFFER_BINDING),{w,h,bytes:w*h*(texel[f]??4)*Math.max(1,s)});return multisample.apply(this,arguments)}
  const dropBuffer=P.deleteRenderbuffer
  P.deleteRenderbuffer=function(r){buffers.delete(r);return dropBuffer.apply(this,arguments)}
  const vertices=new Map(),targets={34962:34964,34963:34965,35345:35368}
  const data=P.bufferData
  P.bufferData=function(t,source){
    if(targets[t])vertices.set(this.getParameter(targets[t]),typeof source==='number'?source:source?.byteLength??0)
    return data.apply(this,arguments)
  }
  const dropVertices=P.deleteBuffer
  P.deleteBuffer=function(b){vertices.delete(b);return dropVertices.apply(this,arguments)}
  window.__gpu={textures,buffers,vertices}
}
