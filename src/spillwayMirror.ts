import {intakeEnd} from './powerhousePlan.ts'
import {spillwayLight} from './spillwayLight.ts'
import * as T from 'three'
import {time,waterWaves} from './surface.ts'
import {nightPower} from './lampGlow.ts'
import {type DamCrossing,type spillwaySections} from './dniproHesPlan.ts'
import {mirrorStrip} from './spillwayReflection.ts'

// Beyond screen reflections, project each bay's virtual image onto the
// lower pool. A shared strip keeps the reflection continuous around the bend.
export function spillwayMirror(run:DamCrossing,sections:ReturnType<typeof spillwaySections>,level:number){
  const {xyz,uv,idx,flow,outward}=mirrorStrip(run,sections,level)
  const firstOpen=(intakeEnd-sections[0].s)/(sections[1].s-sections[0].s)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('openBay',new T.Float32BufferAttribute(flow,1))
  g.setAttribute('downstream',new T.Float32BufferAttribute(outward,2))
  g.setIndex(idx)
  // The projected vertices slide toward the viewer outside the original wall.
  g.computeBoundingSphere()
  g.boundingSphere!.radius+=310
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    // The compositor stores road and water classification in destination alpha.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{clock:time,pool:{value:level},wind:{value:waterWaves},night:nightPower},
    vertexShader:`
      uniform float pool;
      attribute float openBay;
      attribute vec2 downstream;
      varying vec2 at,grid;
      varying float falling,visibility;
      void main(){
        float eye=cameraPosition.y-pool;
        float depth=position.y-pool;
        float part=depth/(max(eye,1.)+depth);
        float reach=distance(position.xz,cameraPosition.xz);
        // Bound the projection to its culling margin at grazing angles.
        at=mix(position.xz,cameraPosition.xz,min(part,310./max(reach,1.)));
        grid=uv;
        falling=openBay;
        visibility=smoothstep(2.,12.,eye)*smoothstep(125.,300.,reach)*(1.-smoothstep(820.,1390.,reach));
        visibility*=smoothstep(.04,.31,dot(cameraPosition.xz-position.xz,downstream)/max(reach,1.));
        gl_Position=projectionMatrix*viewMatrix*vec4(at.x,pool+.09,at.y,1.);
      }`,
    fragmentShader:spillwayLight+`
      uniform sampler2D wind;
      uniform float clock,night;
      varying vec2 at,grid;
      varying float falling,visibility;
      void main(){
        vec2 ripple=texture2D(wind,at/68.+clock*vec2(.009,-.006),-.7).rg-.5;
        ripple+=texture2D(wind,at.yx/27.-clock*.013,-.8).gr-.5;
        vec2 q=grid+ripple*vec2(.84,.54)*(.22+grid.y);
        float pier=smoothstep(.32,.43,abs(fract(q.x)-.5));
        float lintel=smoothstep(.33,.38,q.y)*(1.-smoothstep(.49,.57,q.y));
        float foam=falling*(1.-pier)*.56;
        vec3 shade=mix(vec3(.042,.038,.033),vec3(.105,.103,.091),pier+lintel*.48);
        shade=mix(shade,vec3(.42,.51,.55),foam);
        float fade=(1.-smoothstep(.16,.83,q.y))*(1.-smoothstep(.71,1.,grid.y));
        // The intake terrace hides the eastern bays from the lower pool.
        vec3 reflected=floodlight(q.x,15.+q.y*45.)*smoothstep(${firstOpen.toFixed(3)},${(firstOpen+1).toFixed(3)},grid.x);
        gl_FragColor=vec4(shade*mix(1.,.06,night)+night*reflected*.53,visibility*fade*(.77-.22*grid.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,material)
  mesh.renderOrder=1
  return mesh
}
