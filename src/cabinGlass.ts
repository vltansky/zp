import * as T from 'three'
import type {Cockpit} from './cabinDash.ts'
import {rainBlend} from './rain.ts'

// Water on the outside of the windscreen and the blades that clear it. Both
// read the same phase, so the dry fans always follow the arms exactly.
const parked=.06,sweep=1.72,inner=.09
export const pivots=[-.4,.1] as const
export const reachOf=(c:Cockpit)=>Math.min(.46,Math.hypot(c.brow[0]-c.sill[0],c.brow[1]-c.sill[1])*.86)

// One stroke there and back takes `stroke` seconds, then the arms may rest.
export const wiperBeat=(storm:boolean)=>storm?{stroke:.95,cycle:.95}:{stroke:1.35,cycle:2.9}
export const armAngle=(phase:number,stroke:number)=>phase<stroke?parked+sweep*(1-Math.cos(Math.PI*2*phase/stroke))/2:parked

// The inner face of the glass in the cabin's own frame, texture coordinates in
// metres up and across the pane.
export function screenPane(c:Cockpit){
  const slant=Math.hypot(c.brow[0]-c.sill[0],c.brow[1]-c.sill[1]),g=new T.PlaneGeometry(1,1,18,6),at=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<at.count;i++){
    const v=at.getY(i)+.5,x=at.getX(i)*2*(c.half[0]+(c.half[1]-c.half[0])*v)
    at.setXYZ(i,x,c.sill[0]+(c.brow[0]-c.sill[0])*v,c.sill[1]+(c.brow[1]-c.sill[1])*v+c.bow*x*x+.012);uv.setXY(i,x,v*slant)
  }
  g.computeVertexNormals()
  return g.toNonIndexed()
}

export function windscreen(c:Cockpit){
  const slant=Math.hypot(c.brow[0]-c.sill[0],c.brow[1]-c.sill[1]),reach=reachOf(c)
  // Local x across, y up the glass, z out of it towards the street.
  // Not a Group: garage.ts spins every Group child of a body as a wheel.
  const frame=new T.Object3D()
  frame.position.set(0,c.sill[0],c.sill[1])
  const lean=Math.atan2(c.brow[1]-c.sill[1],c.brow[0]-c.sill[0])
  // Facing the driver: local +y climbs the glass and local -z is outside.
  frame.rotation.x=lean
  const pane=new T.PlaneGeometry(1,1,16,6),at=pane.attributes.position
  const metres=new Float32Array(at.count*2)
  for(let i=0;i<at.count;i++){
    const v=at.getY(i)+.5,x=at.getX(i)*2*(c.half[0]+(c.half[1]-c.half[0])*v),y=v*slant
    // The screen curves back towards its pillars.
    at.setXYZ(i,x,y,c.bow*x*x+.006)
    metres[i*2]=x;metres[i*2+1]=y
  }
  pane.setAttribute('metres',new T.BufferAttribute(metres,2))
  const uniforms={
    clock:{value:0},airflow:{value:0},travel:{value:0},phase:{value:0},beat:{value:new T.Vector2(1.35,2.9)},wet:{value:0},heavy:{value:0},body:{value:1},
    bright:{value:new T.Color()},dark:{value:new T.Color()},lamp:{value:new T.Color()},
    reach:{value:reach},slant:{value:slant}
  }
  const water=new T.ShaderMaterial({...rainBlend,side:T.DoubleSide,uniforms,vertexShader:`
    attribute vec2 metres;
    varying vec2 at;
    void main(){at=metres;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
    uniform float clock,airflow,travel,phase,wet,heavy,body,reach,slant;
    uniform vec2 beat;
    uniform vec3 bright,dark,lamp;
    varying vec2 at;
    float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    // Seconds since a blade last crossed this point, 99 outside both fans.
    float wiped(vec2 p){
      float since=99.;
      for(int i=0;i<2;i++){
        vec2 d=p-vec2(i==0?${pivots[0]}:${pivots[1]},-.02);
        float r=length(d),q=(atan(d.y,d.x)-${parked})/${sweep};
        if(r<${inner}||r>reach||q<0.||q>1.)continue;
        float there=acos(1.-2.*q)/6.28318*beat.x;
        since=min(since,min(mod(phase-there,beat.y),mod(phase-beat.x+there,beat.y)));
      }
      return since;
    }
    // Drops are tiny lenses: the street appears upside down in them, so the
    // bright sky sits at the bottom and the dark road at the top.
    vec4 lens(vec2 n,float r2){
      float up=n.y+.25*n.x;
      vec3 tone=mix(bright*1.15,dark,smoothstep(-.35,.55,up));
      tone*=1.-.5*smoothstep(.55,1.,r2);
      tone+=lamp*smoothstep(.16,0.,length(n-vec2(.28,-.42)));
      tone+=bright*.55*smoothstep(.09,0.,length(n-vec2(-.34,.4)));
      return vec4(tone,(.4+.4*r2)*body*(1.-smoothstep(.8,1.,r2)));
    }
    void main(){
      float age=wiped(at);
      vec4 sum=vec4(0.);
      for(int k=0;k<3;k++){
        float cell=k==0?.0215:k==1?.0135:.0078;
        // Integrate airflow outside the shader so braking slows the
        // beads without pulling them back. Wipers stay in glass space.
        vec2 q=(at-vec2(0.,travel*(k==0?1.:k==1?.6:.25)))/cell+float(k)*19.7,id=floor(q),f=fract(q)-.5;
        float h=hash(id),slow=clock*(.05+.09*h)+h*7.;
        // Undisturbed drops merge and run off now and then, then refill.
        vec2 turn=id+floor(slow)*3.7;
        float a=hash(turn+1.3),b=hash(turn+8.1),born=hash(turn+4.7);
        float life=min(age,fract(slow)/(.05+.09*h));
        float grown=smoothstep(born*(k==0?3.6:1.7)/(.6+heavy),born*(k==0?3.6:1.7)/(.6+heavy)+.12,life);
        float density=(k==0?.42:.62)*wet*(.75+.25*heavy);
        if(h>density||grown<=0.)continue;
        float radius=(.2+.24*b)*mix(.72,1.,grown);
        vec2 n=(f-(vec2(a,b)-.5)*(.9-2.*radius)*.9)/radius;
        n.x*=1.+.16*(a-.5);n.y*=.86-.17*airflow;
        float r2=dot(n,n);
        if(r2>1.)continue;
        vec4 drop=lens(n,r2);
        drop.a*=grown;
        sum=drop.a>sum.a?drop:sum;
      }
      // Rivulets outside the fans, wandering down the glass.
      if(age>50.){
        float column=at.x/.047,id=floor(column),h=hash(vec2(id,3.));
        float fall=clock*(.11+.16*h)+h*5.;
        float head=1.-fract(fall),y=at.y/slant,wander=.22*sin(at.y*31.+h*40.+floor(fall)*2.)+.08*sin(at.y*83.+h*11.);
        float x=(fract(column)-.5-wander)*.047,above=y-head;
        float line=smoothstep(.0042,.0008,abs(x))*step(0.,above)*(1.-smoothstep(0.,.42,above))*step(h,.55*wet+.25*heavy);
        sum=mix(sum,vec4(mix(bright,dark,.35+.4*step(0.,x)),.42*body),line*(1.-sum.a));
      }else if(age<.3){
        // The film the rubber leaves for a moment.
        float r=length(at-vec2(at.x<${pivots[1]}?${pivots[0]}:${pivots[1]},-.02));
        float smear=(1.-age/.3)*(.35+.65*hash(vec2(floor(r*420.),2.)));
        sum=mix(vec4(bright,.13*smear*wet),sum,step(.02,sum.a));
      }
      if(sum.a<.004)discard;
      gl_FragColor=sum;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
  const glass=new T.Mesh(pane,water)
  glass.name='Wet windscreen';glass.renderOrder=4
  frame.add(glass)
  const rubber=new T.MeshStandardMaterial({color:0x0c0c0d,roughness:.62})
  const arms=pivots.map(x=>{
    // Follow the curve: stand the sweep plane on the glass at the middle of
    // the fan instead of at the pivot.
    const stand=new T.Group(),arm=new T.Group(),middle=x+reach*.35
    stand.position.set(x,-.02,c.bow*x*x-.016);stand.rotation.y=-Math.atan(2*c.bow*middle)
    const bar=(length:number,w:number,d:number,from:number,y:number,z:number)=>new T.Mesh(new T.BoxGeometry(length,w,d).translate(from+length/2,y,z),rubber)
    arm.add(bar(reach*.62,.009,.006,0,0,-.008),bar(reach-inner,.006,.012,inner,0,.002),bar(reach*.45,.012,.004,reach*.36,0,-.006),
      new T.Mesh(new T.CylinderGeometry(.013,.016,.02,14).rotateX(Math.PI/2),rubber))
    stand.add(arm);frame.add(stand)
    return arm
  })
  return {frame,glass,uniforms,arms,dispose(){
    frame.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
    water.dispose();rubber.dispose()
  }}
}
