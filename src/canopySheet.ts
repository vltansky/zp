import {BoxGeometry,MeshStandardMaterial} from 'three'

// One instanced sheet for both gallery and single-bay roofs. Derive the
// direction from each strip's long axis so a rib continues over the crown
// even when the roof is rebuilt from fewer strips on distant pages.
export const stopSheet=new BoxGeometry()
export const enamel=new MeshStandardMaterial({roughness:.61,metalness:.18})
enamel.customProgramCacheKey=()=>'canopy-sheet'
enamel.onBeforeCompile=s=>{
  const vary='varying vec4 canopyFrame;\n'
  s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 axis=instanceMatrix[0].xyz;
    float width=length(axis);
    vec3 point=(instanceMatrix*vec4(position,1.)).xyz;
    vec2 crossAxis=vec2(-axis.z,axis.x)/width;
    canopyFrame=vec4((position.x+.5)*width,dot(point.xz,crossAxis),width,normal.y);
  `)
  s.fragmentShader=vary+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float u=canopyFrame.x;
    float width=canopyFrame.z;
    float across=canopyFrame.y;
    float px=max(.0001,fwidth(u));
    float panels=max(2.,floor(width/.74+.5));
    float panelWidth=width/panels;
    float face=abs(canopyFrame.w);
    float fold=fract(u/panelWidth+.5)-.5;
    float lip=1.-smoothstep(.005,.013+px*.6,abs(fold)*panelWidth);
    float close=1.-smoothstep(.03,.14,px);
    float fade=1.-smoothstep(.12,.37,px);
    float corrugation=cos(fold*62.831853);
    float age=sin(floor(u/panelWidth)*41.13+sin(width));
    float stain=.5+.5*sin(u*9.4+sin(u*16.2)+.58*sin(across*3.7));
    float edge=1.-smoothstep(.0,.19,min(u,width-u));
    float shade=1.-.17*edge-.055*stain+.039*age*fade;
    shade-=.245*lip*fade+.034*corrugation*close;
    // A dull warm underside retains sky bounce, with dirt concentrated at sheet laps.
    if(width>1.){
      diffuseColor.rgb*=shade*(.86+.14*face);
      diffuseColor.rgb+=vec3(.012,.009,.004)*lip*stain*fade;
    }
  `)
}
