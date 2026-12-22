// Self-contained so the same renderer can run on a worker or the UI thread.
function flight(port){
  let canvas,width,height,stopped=false,finish=false,gl
  port.onmessage=({data:m})=>{
    if(m.stop){stopped=true;return}
    if(m.dispose){
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      return
    }
    if(m.finish)finish=true
    if(m.width){width=m.width;height=m.height}
    if(m.canvas){
      canvas=m.canvas
      init(m.data).catch(()=>port.postMessage('failed'))
    }
  }

  async function init(encoded){
    const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
    const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))
    const {pose,x0,z0,size,n,hills,cover,roads,areas,buildings,trees,stems}=await new Response(stream).json()
    if(stopped)return
    const [cx,cy,cz,yaw]=pose
    gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
    const program=gl.createProgram()
    function shader(type,source){
      const s=gl.createShader(type)
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+source)
      gl.compileShader(s)
      gl.attachShader(program,s)
    }
    shader(gl.VERTEX_SHADER,`
      in vec3 position, colour, detail;
      uniform vec3 eye, rightAxis, upAxis, forward;
      uniform vec2 screen;
      out vec3 rgb, uv, world;
      out float depth;
      void main(){
        world=position;
        vec3 d=position-eye;
        depth=dot(d,forward);
        gl_Position=vec4(1.66428*vec2(dot(d,rightAxis)*screen.y/screen.x,dot(d,upAxis)),depth*1.00008-.5,depth);
        gl_PointSize=detail.x*.83214*screen.y/max(1.,depth);
        rgb=colour;uv=detail;
      }`)
    shader(gl.FRAGMENT_SHADER,`
      in vec3 rgb, uv, world;
      in float depth;
      uniform sampler2D city, street, grain;
      uniform vec3 extent;
      uniform vec2 centre;
      out vec4 colour;
      float noise(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      void main(){
        vec3 c=rgb;
        if(uv.z<.5){
          vec2 nearUV=(world.xz-centre)/280.;
          vec3 road=texture(street,nearUV+.5).rgb;
          vec3 farLand=texture(city,(world.xz-extent.xy)/extent.z).rgb;
          c*=mix(road,farLand,smoothstep(.41,.50,max(abs(nearUV.x),abs(nearUV.y))));
          // Mipmapped, world-locked detail across the river and canopy.
          if(c.b>c.r+.12){
            c+=.085*(texture(grain,world.xz*vec2(.0006,.003)).r-.5);
          }else{
            float grove=smoothstep(.015,.12,c.g-c.r);
            float crown=texture(grain,world.xz/554.).r-.5;
            float coverTone=texture(grain,world.zx/1850.).r-.5;
            float amount=.32+.68*smoothstep(140.,800.,depth);
            c*=1.+amount*((.14+.58*grove)*crown+(.13+.31*grove)*coverTone-.15*grove);
          }
        }else if(uv.z<1.5){
          vec2 gap=abs(fract(uv.xy)-.5);
          float fade=1.-smoothstep(.35,1.4,length(fwidth(uv.xy)));
          if(gap.x<.29&&gap.y<.34)c=mix(c,vec3(.19,.26,.31)+.22*noise(floor(uv.xy)),fade);
          c*=.76+.24*smoothstep(0.,5.,uv.y);
        }else if(uv.z<2.5){
          // Local axes keep panel seams and stair housings aligned to each roof.
          vec2 d=abs(fract(uv.xy)-.5);
          float fade=1.-smoothstep(.08,.4,length(fwidth(uv.xy)));
          float value=d.y>.46?.77:1.;
          if(d.x<.18&&d.y<.21&&noise(floor(uv.xy)+rgb.xy)>.38)
            value=d.x<.11&&d.y<.16?1.32:.69;
          c*=mix(1.,value,fade);
        }else if(uv.z<3.5){
          vec2 p=gl_PointCoord*2.-1.;
          float r=dot(p,p);
          float leaf=noise(floor(p*16.));
          float branch=noise(floor(p*6.+rgb.xy));
          if(r>.63+leaf*.21+branch*.16)discard;
          c*=.54+.55*sqrt(1.-r)-.22*p.y-.28*p.x+.46*(leaf-.5)+.35*branch;
        }
        float haze=smoothstep(50.,3100.,depth);
        colour=vec4(mix(c,vec3(.88,.87,.77),haze*.29)+.018*(noise(gl_FragCoord.xy)-.5),1.);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Aerial shader link')
    gl.useProgram(program)
    const location=name=>gl.getUniformLocation(program,name)
    gl.uniform3f(location('extent'),x0,z0,size)
    gl.uniform2f(location('centre'),cx,cz)
    for(const [i,j,code] of trees){
      const b=atob(code)
      for(let k=0;k<b.length;k+=3){
        const size=b.charCodeAt(k+2)
        stems.push([128*i+b.charCodeAt(k)*.5+.25,128*j+b.charCodeAt(k+1)*.5+.25,size&31,3+(size>>5)])
      }
    }

    // Drape two mipmapped scales over the relief mesh. The close pass keeps
    // road markings, projected shadows and pavement edges crisp at street level.
    function surface(local){
      const pixels=local?1536:2048
      function layer(w){
        const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,w):document.createElement('canvas')
        c.width=c.height=w
        return c.getContext('2d')
      }
      const c=layer(pixels),scale=pixels/(local?280:size)
      if(local){
        c.fillStyle='#9b995e';c.fillRect(0,0,pixels,pixels)
      }else{
        const survey=layer(n*2),img=survey.createImageData(n*2,n*2)
        cover.forEach((g,k)=>img.data.set([187-g*7,168-g*3.6,135-g*4.2,255],k*4))
        survey.putImageData(img,0,0)
        c.drawImage(survey.canvas,0,0,pixels,pixels)
      }
      c.scale(scale,scale)
      c.translate(local?140-cx:-x0,local?140-cz:-z0)
      function path(p,dx=0,dz=0){
        c.moveTo(p[0]+dx,p[1]+dz)
        for(let i=2;i<p.length;i+=2)c.lineTo(p[i]+dx,p[i+1]+dz)
      }
      const colours={sand:'#d5bd89',pedestrian:'#bbb09a',parking:'#918b81',water:'#407987',
        park:'#87904f',wood:'#516d40',grass:'#9ba060',pitch:'#949659'}
      for(const [type,...rings] of areas){
        if(!colours[type])continue
        c.beginPath()
        for(const p of rings){path(p);c.closePath()}
        c.fillStyle=colours[type];c.fill('evenodd')
      }
      c.lineJoin=c.lineCap='round'
      if(!local){
        c.strokeStyle='#73804c'
        for(const [w,,p] of roads)if(w>8&&Math.hypot(p[0]-cx,p[1]-cz)<1350){
          c.beginPath();path(p);c.lineWidth=w+13;c.stroke()
        }
      }
      for(const shoulder of [true,false])for(const [w,,p] of roads){
        if(shoulder&&w<=4)continue
        c.beginPath();path(p)
        c.strokeStyle=shoulder?'#c5b6a0':w>4?'#746d69':'#b3a796'
        c.lineWidth=w+(shoulder?3.2:0);c.stroke()
      }
      if(!local){
        c.beginPath()
        for(const [w,lanes,p] of roads)if(w>8&&lanes>1)path(p)
        c.lineWidth=.8;c.strokeStyle='#d0bd95';c.stroke()
      }else{
        c.lineCap='butt';c.setLineDash([2,3]);c.lineWidth=.18;c.strokeStyle='#f1e6ce'
        c.beginPath()
        for(const [w,lanes,p] of roads)for(let i=2;i<p.length;i+=2){
          const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z
          for(let j=1;j<lanes;j++){
            const s=w*(j/lanes-.5)/Math.hypot(dx,dz)
            c.moveTo(x-s*dz,z+s*dx);c.lineTo(x+dx-s*dz,z+dz+s*dx)
          }
        }
        c.stroke()
      }
      // A few car-sized roofs and their offset shadows break up the
      // boulevard at aerial scale. Street-level motion uses the traffic sim.
      c.setLineDash([])
      for(const [w,lanes,p] of roads)if(w>8&&lanes>=2){
        for(let i=2;i<p.length;i+=2){
          const x=p[i-2],z=p[i-1],a=p[i]-x,b=p[i+1]-z,len=Math.hypot(a,b)
          if(len<24||Math.hypot(x-cx,z-cz)>850)continue
          c.save();c.translate(x,z);c.rotate(Math.atan2(b,a))
          for(let at=11+Math.abs(x%17);at<len-8;at+=33){
            if(Math.hypot(x+a*at/len-cx,z+b*at/len-cz)<48)continue
            const y=w*(.5-.5/lanes)*(Math.sin(at+x)>0?1:-1)
            c.fillStyle='#343035';c.fillRect(at-.6,y-1,4.8,2.2)
            c.fillStyle=['#dad6c9','#955749','#435570','#a5a2a0'][Math.floor(at)%4]
            c.fillRect(at,y-.86,4,1.72)
          }
          c.restore()
        }
      }
      c.fillStyle='rgba(26,31,43,.58)'
      for(const [h,,p] of buildings){
        if(local&&Math.hypot(p[0]-cx,p[1]-cz)>370)continue
        c.beginPath();path(p,-h*.67,-h*.17);c.closePath()
        c.fill()
      }
      c.fillStyle='rgba(21,29,25,.49)'
      c.beginPath()
      for(const [x,z,h,d] of stems){
        c.moveTo(x-h*.44+d*.5,z-h*.11);c.arc(x-h*.44,z-h*.11,d*.5,0,Math.PI*2)
      }
      c.fill()
      const T=gl.TEXTURE_2D
      gl.activeTexture(local?gl.TEXTURE1:gl.TEXTURE0)
      gl.bindTexture(T,gl.createTexture())
      gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c.canvas)
      gl.generateMipmap(T)
      gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.uniform1i(location(local?'street':'city'),Number(local))
    }
    surface(false);surface(true)
    const grain=new Uint8Array(128*128)
    let seed=101
    for(let i=0;i<grain.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      grain[i]=seed>>>24
    }
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,128,128,0,gl.RED,gl.UNSIGNED_BYTE,grain)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.uniform1i(location('grain'),2)

    const step=size/n
    function altitude(x,z){
      const a=Math.max(0,Math.min(n-.001,(x-x0)/step)),b=Math.max(0,Math.min(n-.001,(z-z0)/step))
      const k=Math.floor(a)+Math.floor(b)*(n+1),u=a%1,v=b%1
      return .5*((hills[k]*(1-u)+hills[k+1]*u)*(1-v)+(hills[k+n+1]*(1-u)+hills[k+n+2]*u)*v)
    }
    // One static vertex buffer and two draws. No geometry work while flying.
    const buffer=new Float32Array((n*n*6+buildings.reduce((sum,[,,p,roof])=>sum+p.length*3+roof.length,0)+stems.length+128)*9)
    let k=0
    function vertex(x,y,z,c,u=0,v=0,kind=2){
      buffer[k++]=x;buffer[k++]=y;buffer[k++]=z
      buffer[k++]=c[0];buffer[k++]=c[1];buffer[k++]=c[2]
      buffer[k++]=u;buffer[k++]=v;buffer[k++]=kind
    }
    const quad=[0,1,2,0,2,3]
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const index=j*(n+1)+i
      const light=1+Math.max(-.14,Math.min(.13,(hills[index]-hills[index+1])*.006))
      const c=[light,light,light]
      for(const v of quad){
        const a=Number(v===1||v===2),b=Number(v>=2)
        vertex(x0+step*(i+a),hills[index+a+b*(n+1)]*.5,z0+step*(j+b),c,0,0,0)
      }
    }
    for(const [h,t,p,roof] of buildings){
      const top=altitude(p[0],p[1])+h
      const colour=[[.56,.51,.46],[.49,.46,.44],[.63,.53,.45],[.51,.53,.51]][t]
      const dx=p[2]-p[0],dz=p[3]-p[1],len=Math.hypot(dx,dz)||1
      for(const i of roof){
        const x=p[2*i],z=p[2*i+1],a=x-p[0],b=z-p[1]
        vertex(x,top,z,colour,(a*dx+b*dz)/(len*18),(b*dx-a*dz)/(len*9))
      }
      for(let i=0;i<p.length;i+=2){
        const j=(i+2)%p.length,x=p[i],z=p[i+1],a=p[j],b=p[j+1]
        const length=Math.hypot(x-a,z-b),bottom=Math.min(altitude(x,z),altitude(a,b))-1
        const wall=Math.abs(a-x)>length*.6?[.92,.82,.68]:[.67,.60,.54]
        for(const v of quad){
          const end=v===1||v===2
          vertex(end?a:x,v<2?bottom:top,end?b:z,wall,end?Math.round(length/3.1):0,v<2?0:Math.round(h/3.15),1)
        }
      }
    }

    const C=Math.cos(yaw),S=Math.sin(yaw),base=altitude(cx,cz)
    function car(w,front,back,h,c){
      for(const i of quad){
        const l=i===1||i===2?w:-w,f=i<2?front:back
        vertex(cx+C*l+S*f,base+h,cz+S*l-C*f,c,0,0,4)
      }
    }
    car(.96,1.93,-2,.18,[.23,.21,.19])
    car(.79,1.855,-1.855,.86,[.81,.78,.68])
    car(.73,1.06,-1.55,1.04,[.21,.25,.28])
    car(.67,.52,-.98,1.38,[.44,.53,.45])
    const triangles=k/9
    for(const [x,z,h,d] of stems){
      const tone=Math.abs(Math.sin(x*3+z))*.16
      vertex(x,altitude(x,z)+h*.68,z,[.24+tone,.35+tone*.65,.16],d*.96,0,3)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,buffer.subarray(0,k),gl.STATIC_DRAW)
    for(const [i,name] of ['position','colour','detail'].entries()){
      const a=gl.getAttribLocation(program,name)
      gl.enableVertexAttribArray(a)
      gl.vertexAttribPointer(a,3,gl.FLOAT,false,36,12*i)
    }
    gl.enable(gl.DEPTH_TEST)
    gl.clearColor(.82,.83,.75,1)
    const eye=location('eye'),right=location('rightAxis'),up=location('upAxis'),forward=location('forward'),screen=location('screen')
    let last,t=0,ending,duration
    function frame(now){
      if(stopped)return
      last??=now
      t+=Math.min(.085,(now-last)*.001)
      last=now
      if(finish&&ending===undefined){
        ending=t
        duration=1.05+Math.max(0,1.15-t)
      }
      const f=ending===undefined?0:Math.min(1,(t-ending)/duration)
      const w=1-f*f*(3-2*f)
      const far=Math.exp(-t*.64)*w
      const angle=yaw-1.13*far+.21*Math.sin(t*.57)*w
      const tilt=.48*far+.26*w
      const s=Math.sin(angle),c=Math.cos(angle),a=Math.sin(tilt),b=Math.cos(tilt)
      const finalHeight=54/Math.max(1,width/height/2)*Math.tan((31+Math.max(0,1-width/height)*16)*Math.PI/180)/.60086
      const h=finalHeight+(144-finalHeight)*w+215*far
      const arc=39*w*Math.sin(t*.7)
      if(!t||canvas.width!==width||canvas.height!==height){
        canvas.width=width;canvas.height=height
        gl.viewport(0,0,width,height)
        gl.uniform2f(screen,width,height)
      }
      gl.uniform3f(eye,cx+135*far-h*a*s+arc*c,cy+h,cz+95*far+h*a*c+arc*s)
      gl.uniform3f(right,c,0,s)
      gl.uniform3f(up,s*b,a,-c*b)
      gl.uniform3f(forward,s*a,-b,-c*a)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,triangles)
      gl.drawArrays(gl.POINTS,triangles,stems.length)
      // Make visibility and handoff contingent on a completed GPU frame.
      if(t===0||f===1)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
      if(t===0)port.postMessage('shown')
      if(f===1)port.postMessage('landed')
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }
}
