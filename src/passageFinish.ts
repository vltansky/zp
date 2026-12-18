import * as T from 'three'

// Physical sizes are in metres. Generate continuous mortar and aggregate
// coordinates from each instance, so the tiles don't stretch on long runs.
// The three finishes share one program: tile size, grout and grain are uniforms.
function ceramic(size:number,grout:number,grain:number){
  const material=new T.MeshStandardMaterial({roughness:.61,metalness:.045})
  const finish={value:new T.Vector3(size,grout,grain)}
  material.customProgramCacheKey=()=>'passage'
  material.onBeforeCompile=shader=>{
    shader.uniforms.ceramic=finish
    const vary='varying vec2 finishUV; varying vec3 extent;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 scale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      extent=scale;
      vec3 q=position*scale;
      finishUV=abs(normal.y)>.5?q.xz:abs(normal.z)>.5?q.xy:q.zy;
    `)
    shader.fragmentShader=vary+'uniform vec3 ceramic;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=finishUV/ceramic.x;
      float px=max(.0001,max(fwidth(uv.x),fwidth(uv.y)));
      vec2 seams=abs(fract(uv)-.5);
      float joint=smoothstep(.5-ceramic.y-px,.5,max(seams.x,seams.y));
      float shade=fract(sin(dot(floor(uv),vec2(15.61,91.42)))*132.8);
      vec2 q=fract(floor(finishUV*294.)*vec2(.1031,.11369));
      float grain=fract(39.15*dot(q,q.yx))-.5;
      float speck=grain*ceramic.z*(1.-smoothstep(.03,.28,px));
      diffuseColor.rgb*=(.91+shade*.13+speck)*(1.-joint*.37*(1.-smoothstep(.05,.31,px)));
      // Fluorescent light pools follow the fixture spacing along the gallery.
      if(extent.x>19.){
        float bays=max(1.,round(extent.x/4.18));
        float lamp=pow(max(0.,cos(6.283185*(finishUV.x/extent.x+.5)*bays-3.141593)*.5+.5),1.7);
        float along=abs(finishUV.y)/(extent.z>.4?extent.z:extent.y)*2.;
        float edge=smoothstep(.59,1.,along);
        float bright=(.66+.33*lamp)*(1.-.43*edge);
        if(extent.z<.4)bright*=.82+finishUV.y*.19;
        diffuseColor.rgb*=bright*vec3(.95,.983,.922);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.55,.53,.46)*(.25+lamp*.75);
      }
    `)
  }
  return material
}
export const granite=ceramic(.61,.005,.32)
export const tile=ceramic(.198,.009,.097)
export const paving=ceramic(.384,.006,.234)
export const light=new T.MeshBasicMaterial({color:0xfff6df})
export const strip=new T.MeshStandardMaterial({roughness:.45,emissive:0xd4cfb0,emissiveIntensity:.18})
export const roofSkin=new T.MeshStandardMaterial({roughness:.65,emissive:0xa8a39a,emissiveIntensity:.16,transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide})
