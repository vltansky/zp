type Upload=(location:WebGLUniformLocation|null,data:Float32Array)=>void
type MatrixUpload=(location:WebGLUniformLocation|null,transpose:boolean,data:Float32Array)=>void

// Three compares single uniforms with the last value but sends every array
// again on each material switch: shadow matrices, porch lights, ground rows.
// A program keeps its uniforms, so a repeat is wasted work, and on phones each
// call also crosses into the browser's GPU process. A location belongs to one
// linked program, so relinking or a restored context starts with no entry.
export function cacheArrayUniforms(gl:Pick<WebGL2RenderingContext,'uniform4fv'|'uniformMatrix4fv'>){
  const sent=new WeakMap<WebGLUniformLocation,Float32Array>()
  const repeated=(location:WebGLUniformLocation,data:Float32Array)=>{
    const last=sent.get(location)
    if(last?.length!==data.length){
      sent.set(location,data.slice())
      return false
    }
    for(let i=0;i<data.length;i++)if(last[i]!==data[i]){
      last.set(data)
      return false
    }
    return true
  }
  const vectors=gl.uniform4fv.bind(gl) as Upload,matrices=gl.uniformMatrix4fv.bind(gl) as MatrixUpload
  gl.uniform4fv=((location,data)=>{
    if(!location||!(data instanceof Float32Array)||!repeated(location,data))vectors(location,data as Float32Array)
  }) as Upload as typeof gl.uniform4fv
  gl.uniformMatrix4fv=((location,transpose,data)=>{
    // Three.js already caches single mat4 uniforms; modelViewMatrix changes on
    // every draw call, so only cache multi-matrix arrays (>16 floats).
    if(!location||!(data instanceof Float32Array)||data.length<=16||!repeated(location,data))matrices(location,transpose,data as Float32Array)
  }) as MatrixUpload as typeof gl.uniformMatrix4fv
}
