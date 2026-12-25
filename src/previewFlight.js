// Offline only. Bake the same geometry and lighting at successive stages.
async function bakeApril(encoded,layers,lighting,canvas,{height:h,tilt,lens:focal}){
    const {width,height}=canvas
    const maps=layers.map(async([url])=>createImageBitmap(await (await fetch(url)).blob()))
    const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
    const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))
    const {survey,foliage,crossings,pose,x0,z0,size,n,hills,cover,roads,areas,buildings,trees,stems,runway}=await new Response(stream).json()
    const [cx,cy,cz,yaw]=pose
    const bitmap=data=>typeof createImageBitmap==='function'?createImageBitmap(
      new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/webp'})
    ).catch(()=>null):null
    const [photo,oak]=await Promise.all([bitmap(survey),bitmap(foliage)])
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
    const program=gl.createProgram()
    function shader(type,source){
      const s=gl.createShader(type)
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+source)
      gl.compileShader(s)
      gl.attachShader(program,s)
    }
    shader(gl.VERTEX_SHADER,`
      in vec3 position, colour, detail;
      in vec2 assembly;
      uniform vec3 eye, rightAxis, upAxis, forward;
      uniform vec2 screen;
      uniform float lens, built;
      out vec3 rgb, uv, world;
      out float depth;
      void main(){
        float rise=assembly.y<0.?1.:step(assembly.y,built);
        world=vec3(position.x,mix(assembly.x,position.y,rise),position.z);
        vec3 d=world-eye;
        depth=dot(d,forward);
        gl_Position=vec4(lens*vec2(dot(d,rightAxis)*screen.y/screen.x,dot(d,upAxis)),depth*1.00008-.5,depth);
        if(rise==0.)gl_Position=vec4(2.,2.,2.,1.);
        gl_PointSize=rise*detail.x*.5*lens*screen.y/max(1.,depth);
        rgb=colour;uv=detail;
      }`)
    shader(gl.FRAGMENT_SHADER,`
      in vec3 rgb, uv, world;
      in float depth;
      uniform sampler2D city, street, grain, canopy, river, avenue;
      uniform vec3 riverBox, avenueBox;
      uniform vec2 loaded;
      uniform vec3 extent;
      uniform vec2 centre;
      uniform vec3 lightTint, fogTint;
      uniform float day, wet, fogDensity;
      uniform float seconds;
      out vec4 colour;
      float noise(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      void main(){
        vec3 c=rgb;
        float lamps=0.;
        if(uv.z<.5){
          vec2 nearUV=(world.xz-centre)/280.;
          vec3 road=texture(street,nearUV+.5).rgb;
          vec3 farLand=texture(city,(world.xz-extent.xy)/extent.z).rgb;
          vec2 r=(world.xz-riverBox.xy)/riverBox.z;
          vec2 v=(world.xz-avenueBox.xy)/avenueBox.z;
          vec2 er=abs(r-.5),ev=abs(v-.5);
          float west=loaded.x*(1.-smoothstep(.43,.50,max(er.x,er.y)));
          float east=loaded.y*(1.-smoothstep(.43,.50,max(ev.x,ev.y)));
          vec3 ground=mix(farLand,texture(river,r).rgb,west);
          ground=mix(ground,texture(avenue,v).rgb,east);
          float close=1.-smoothstep(.25,.495,max(abs(nearUV.x),abs(nearUV.y)));
          c*=mix(ground,road,close*(1.-.42*east*smoothstep(70.,200.,depth)));
          // Fine surface variation stays registered as the camera turns.
          float fleck=texture(grain,world.zx/73.).r-.5;
          // Mipmapped, world-locked detail across the river and canopy.
          if(c.b>c.r+.12){
            vec2 p=world.xz*vec2(.0008,.004);
            p.y+=.035*texture(grain,world.xz/3100.).r;
            float waves=texture(grain,p+vec2(.002,.008)*seconds).r;
            float ripple=texture(grain,p*2.5-vec2(.003,.009)*seconds).r;
            float glint=pow(max(0.,waves*.6+ripple*.4),5.);
            float deep=texture(grain,world.xz/6300.).r;
            c=c*vec3(.73,.94,1.02)+vec3(.13,.15,.13)*(deep-.5)+.045*(waves-.5)+.18*glint*day*(1.-wet);
            c+=vec3(.10,.115,.10)*(texture(grain,world.xz/12000.).r-.5);
          }else{
            float grove=smoothstep(.015,.12,c.g-c.r);
            float crown=texture(grain,world.xz/554.).r-.5;
            float coverTone=texture(grain,world.zx/1850.).r-.5;
            float amount=.32+.68*smoothstep(140.,800.,depth);
            c*=1.+amount*((.10+.37*grove)*crown+(.10+.24*grove)*coverTone-.09*grove);
            c+=(.05+.085*grove)*fleck;
            c*=1.-.11*wet;
          }
        }else if(uv.z<1.5){
          vec2 gap=abs(fract(uv.xy)-.5);
          float fade=1.-smoothstep(.35,1.4,length(fwidth(uv.xy)));
          if(gap.x<.29&&gap.y<.34){
            float pane=noise(floor(uv.xy));
            vec3 glass=mix(vec3(.14,.18,.20),vec3(.50,.56,.58),pane);
            float frame=step(.254,gap.x)+step(.30,gap.y)+1.-step(.021,gap.x);
            c=mix(c,mix(glass,c*.84,min(frame,1.)),fade);
            lamps=.34*(1.-day)*step(.76,pane)*(1.-min(frame,1.))*fade;
          }
          c*=.90+.10*smoothstep(.02,.15,fract(uv.y));
          c*=.76+.24*smoothstep(0.,5.,uv.y);
        }else if(uv.z<2.5){
          // Roof coordinates are metres along the longest facade. Seams
          // disappear before they get narrower than a screen pixel.
          vec2 d=abs(fract(uv.xy/vec2(3.,1.2))-.5);
          float fade=1.-smoothstep(.25,1.6,length(fwidth(uv.xy)));
          float seam=smoothstep(.41,.49,max(d.x,d.y));
          float wear=texture(grain,world.xz/260.).r-.5;
          float sheet=noise(floor(uv.xy/vec2(3.,1.2)))-.5;
          c*=1.+.21*wear+fade*(.09*sheet-.15*seam);
          if(uv.z<2.1){
            vec2 q=uv.xy/vec2(11.,7.);
            vec2 box=abs(fract(q)-.5);
            if(noise(floor(q)+rgb.xy)>.62&&box.x<.14&&box.y<.16)
              c*=mix(1.,box.x<.10&&box.y<.12?1.32:.60,fade);
          }
        }else if(uv.z<3.5){
          vec2 p=gl_PointCoord*2.-1.;
          float r=dot(p,p);
          vec4 leaf=texture(canopy,vec2(p.x*.5+.5,p.y*.35+.64));
          // A bitten outline that differs from tree to tree. Even bright discs
          // made the city look like a board game.
          float bite=texture(grain,p*.05+world.xz*.37).r*.6+texture(grain,p*.13+world.zx*.21).r*.4;
          if(leaf.a<.44||r>.62+.85*bite)discard;
          c*=mix(.62,1.5,leaf.g)*(.83+.28*sqrt(max(0.,1.-r))-.14*p.y-.11*p.x);
        }
        c=c*lightTint+lamps*vec3(1.,.66,.34);
        // Use the live weather's haze with the same altitude compensation
        // as the game camera in its aerial overview.
        float distanceInFog=fogDensity*depth;
        float haze=1.-exp(-distanceInFog*distanceInFog);
        colour=vec4(mix(c,fogTint,haze)+.012*(noise(gl_FragCoord.xy)-.5),1.);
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
        const x=128*i+b.charCodeAt(k)*.5+.25,z=128*j+b.charCodeAt(k+1)*.5+.25
        stems.push([x,z,size&31,3+(size>>5)])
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
        const survey=layer(n/2),img=survey.createImageData(n/2,n/2)
        cover.forEach((g,k)=>img.data.set([187-g*7,168-g*3.6,135-g*4.2,255],k*4))
        survey.putImageData(img,0,0)
        c.drawImage(survey.canvas,0,0,pixels,pixels)
      }
      c.scale(scale,scale)
      c.translate(local?140-cx:-x0,local?140-cz:-z0)
      if(photo){
        c.globalAlpha=local ? .29 : .54
        c.drawImage(photo,-4114+26*11445/1144,-3336+2*10563/1056,448*11445/1144,448*10563/1056)
        c.globalAlpha=1
      }
      function path(p,dx=0,dz=0){
        c.moveTo(p[0]+dx,p[1]+dz)
        for(let i=2;i<p.length;i+=2)c.lineTo(p[i]+dx,p[i+1]+dz)
      }
      const colours={concrete:'#a79c8c',sand:'#d5bd89',pedestrian:'#bbb09a',parking:'#918b81',water:'#407987',
        park:'#87904f',wood:'#516d40',grass:'#9ba060',pitch:'#949659'}
      for(const [type,...rings] of areas){
        if(type==='pier'){
          c.beginPath();path(rings[0]);c.strokeStyle='#635d55';c.lineWidth=5;c.stroke()
          continue
        }
        if(!colours[type])continue
        c.beginPath()
        for(const p of rings){path(p);c.closePath()}
        c.globalAlpha=photo&&['park','wood','grass'].includes(type) ? .47 : 1
        c.fillStyle=colours[type];c.fill('evenodd')
        c.globalAlpha=1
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
        c.fillStyle='#eae1cc'
        for(const [x,z,angle,w] of crossings){
          c.save();c.translate(x,z);c.rotate(angle)
          for(let i=.2-w/2;i<w/2-.5;i++)c.fillRect(-1.6,i,3.2,.48)
          c.restore()
        }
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
        c.beginPath();path(p,-h*.72,-h*.32);c.closePath()
        c.fill()
      }
      // Two soft overlapping silhouettes avoid detached black discs on the road.
      for(const radius of [.54,.40]){
        c.fillStyle='rgba(21,29,25,.29)'
        c.beginPath()
        for(const [x,z,h,d] of stems){
          const u=x-h*.49,v=z-h*.22
          if(local&&Math.max(Math.abs(u-cx),Math.abs(v-cz))>160)continue
          c.moveTo(u+d*radius,v)
          c.ellipse(u,v,d*radius,d*radius*.84,0,0,Math.PI*2)
        }
        c.fill()
      }
      const T=gl.TEXTURE_2D
      gl.activeTexture(local?gl.TEXTURE1:gl.TEXTURE0)
      gl.bindTexture(T,gl.createTexture())
      gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c.canvas)
      gl.generateMipmap(T)
      gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.uniform1i(location(local?'street':'city'),Number(local))
    }
    surface(false);surface(true)
    // Read the survey once. Sample roof neighbourhoods rather than
    // assigning one of four paints by OSM identifier.
    let photoData
    if(photo){
      const raster=typeof OffscreenCanvas==='function'?new OffscreenCanvas(photo.width,photo.height):document.createElement('canvas')
      raster.width=photo.width;raster.height=photo.height
      const ctx=raster.getContext('2d')
      ctx.drawImage(photo,0,0)
      photoData=ctx.getImageData(0,0,photo.width,photo.height)
      photo.close()
    }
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

    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    if(oak){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,oak)
      oak.close()
    }else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([95,84,55,255]))
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform1i(location('canopy'),3)

    const loaded=location('loaded')
    const uploads=layers.map(async([,x,z,span],i)=>{
      const name=i?'avenue':'river',unit=4+i
      gl.uniform3f(location(name+'Box'),x,z,span)
      // Both samplers point at a complete texture until each sheet is ready.
      gl.uniform1i(location(name),0)
      const image=await maps[i]
      if(!image)return
      if(image.width>gl.getParameter(gl.MAX_TEXTURE_SIZE)){image.close();return}
      gl.activeTexture(gl.TEXTURE0+unit)
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
      image.close()
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      gl.uniform1i(location(name),unit)
    })
    await Promise.all(uploads)
    const step=size/n
    function altitude(x,z){
      const a=Math.max(0,Math.min(n-.001,(x-x0)/step)),b=Math.max(0,Math.min(n-.001,(z-z0)/step))
      const k=Math.floor(a)+Math.floor(b)*(n+1),u=a%1,v=b%1
      return .5*((hills[k]*(1-u)+hills[k+1]*u)*(1-v)+(hills[k+n+1]*(1-u)+hills[k+n+2]*u)*v)
    }
    // One static vertex buffer and two draws. Only the shader changes the height.
    const piers=areas.filter(([type])=>type==='pier').map(([,p])=>p)
    const stride=11
    const buffer=new Float32Array((n*n*6+buildings.reduce((sum,[,,p,roof])=>sum+p.length*3+Math.max(18,roof.length),0)+stems.length+piers.length*54+128)*stride)
    let k=0
    function vertex(x,y,z,c,u=0,v=0,kind=2,ground=0,buildAt=-1){
      buffer[k++]=x;buffer[k++]=y;buffer[k++]=z
      buffer[k++]=c[0];buffer[k++]=c[1];buffer[k++]=c[2]
      buffer[k++]=u;buffer[k++]=v;buffer[k++]=kind
      buffer[k++]=ground;buffer[k++]=buildAt
    }
    const houses=[]
    const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(tilt),b=Math.cos(tilt)
    const setback=h*Math.tan(tilt)
    // Project the actual roof and wall vertices. Leave distant detail in the
    // base image and keep the larger silhouettes separate for the compositor.
    function house(start){
      let left=width,top=height,right=0,bottom=0
      for(let i=start;i<k;i+=stride){
        const x=buffer[i]-cx,z=buffer[i+2]-cz,y=buffer[i+1]-cy-h
        const along=x*s-z*c+setback,depth=along*a-y*b
        if(depth<=0)return
        const scale=height*.5*focal/depth
        const u=width*.5+scale*(x*c+z*s),v=height*.5-scale*(along*b+y*a)
        left=Math.min(left,u);right=Math.max(right,u)
        top=Math.min(top,v);bottom=Math.max(bottom,v)
      }
      left=Math.max(0,Math.floor(left)-2);right=Math.min(width,Math.ceil(right)+2)
      top=Math.max(0,Math.floor(top)-2);bottom=Math.min(height,Math.ceil(bottom)+2)
      if(right-left<12||bottom-top<10)return
      const area=(right-left)*(bottom-top)
      const distance=Math.hypot(left+right-width,top+bottom-height)/height
      houses.push({left,right,top,bottom,start,end:k,distance,score:area/(1+distance)})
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
    // Give each spillway pier a sunlit cap, shaded sides and a recessed gate.
    function face(points,colour){
      for(const i of quad)vertex(...points[i],colour,0,0,4)
    }
    for(const [i,[x,z,a,b]] of piers.entries()){
      const length=Math.hypot(a-x,b-z),dx=(b-z)*2/length,dz=(x-a)*2/length
      const y=Math.max(altitude(x,z),altitude(a,b))+5
      const left=[x-dx,y,z-dz],right=[x+dx,y,z+dz]
      const back=[a+dx,y,b+dz],far=[a-dx,y,b-dz]
      const base=([u,,v])=>[u,y-18,v]
      face([left,right,back,far],[.84,.78,.69])
      face([left,far,base(far),base(left)],[.38,.34,.31])
      face([right,back,base(back),base(right)],[.53,.49,.43])
      face([left,right,base(right),base(left)],[.47,.42,.38])
      if(i){
        const [u,v,c,d]=piers[i-1]
        const p=[x+(a-x)*.21,y-2,z+(b-z)*.21],q=[u+(c-u)*.21,y-2,v+(d-v)*.21]
        face([p,q,base(q),base(p)],[.26,.30,.31])
      }
    }
    // The raised deck and both rails follow the same stations as the
    // crane track in dniproHesDetails. Omit sub-pixel braces at altitude.
    const deck=runway.map(([x,z],i)=>{
      const [a,b]=runway[Math.max(0,i-1)],[u,v]=runway[Math.min(i+1,runway.length-1)]
      const length=Math.hypot(u-a,v-b),y=altitude(x,z)+5.81
      return (t,h=0)=>[x+(v-b)*t/length,y+h,z+(a-u)*t/length]
    })
    for(let i=1;i<deck.length;i++){
      const p=deck[i-1],q=deck[i]
      face([p(-3),p(3),q(3),q(-3)],[.78,.76,.70])
      face([p(-3),p(-3,-2),q(-3,-2),q(-3)],[.34,.32,.28])
      for(const t of [-2.2,2.2])face([p(t-.23,.28),p(t+.23,.28),q(t+.23,.28),q(t-.23,.28)],[.23,.24,.25])
    }
    for(const [h,t,p,roof] of buildings){
      const ground=altitude(p[0],p[1]),top=ground+h
      let dx=1,dz=0,len=0,mx=0,mz=0,area=0,edge=0
      for(let i=0;i<p.length;i+=2){
        const j=(i+2)%p.length,x=p[j]-p[i],z=p[j+1]-p[i+1],d=Math.hypot(x,z)
        if(d>len){dx=x/d;dz=z/d;len=d;edge=i}
        mx+=p[i];mz+=p[i+1];area+=p[i]*p[j+1]-p[i+1]*p[j]
      }
      mx*=2/p.length;mz*=2/p.length
      const start=k,buildAt=-1
      const variation=((t%256)/255-.5),warm=variation*.13
      const colour=[.50+warm,.47+warm*.45,.43-warm*.55]
      if(photoData){
        const {width,height,data}=photoData
        const a=Math.floor(((mx+4114)*1144/11445-26)*width/448)
        const b=Math.floor(((mz+3336)*1056/10563-2)*height/448)
        if(a>=0&&a<width&&b>=0&&b<height){
          const k=(a+b*width)*4
          const tone=(data[k]+data[k+1]+data[k+2])/765
          for(let i=0;i<3;i++)colour[i]+=.38*(tone-.46)+.48*(data[k+i]/255-tone)
        }
      }
      function cap(x,z,y,c,kind){
        vertex(x,y,z,c,(x-mx)*dx+(z-mz)*dz,(z-mz)*dx-(x-mx)*dz,kind,ground,buildAt)
      }
      // Only form a ridge when the opposite eaves actually make a rectangle.
      const breadth=Math.abs(area)/(2*len)
      const pitched=t>=256&&p.length===8&&breadth>4
      const corner=i=>[p[(edge+i*2)%8],p[(edge+i*2+1)%8]]
      const rectangular=pitched&&[0,1,2,3].every(i=>{
        const [x,z]=corner(i)
        return Math.abs(Math.abs((x-mx)*dx+(z-mz)*dz)-len/2)<.8&&
          Math.abs(Math.abs((z-mz)*dx-(x-mx)*dz)-breadth/2)<.8
      })
      if(rectangular){
        const rise=Math.min(3.5,breadth*.22),run=(len-breadth)*.5
        const ridge=side=>[mx+side*dx*run,mz+side*dz*run,top+rise]
        const eave=i=>[...corner(i),top]
        for(let i=0;i<4;i++){
          const a=eave(i),b=eave(i+1),r=ridge(i===0||i===3?-1:1),s=ridge(i<2?1:-1)
          const light=1+.24*Math.sign(area)*((b[1]-a[1])*.9-(b[0]-a[0])*.4)/(Math.hypot(b[0]-a[0],b[1]-a[1])||1)
          const tint=colour.map(v=>v*light)
          for(const q of i%2?[a,b,r]:[a,b,r,b,s,r])cap(...q,tint,2.2)
        }
      }else for(const i of roof)cap(p[2*i],p[2*i+1],top,colour,2)
      for(let i=0;i<p.length;i+=2){
        const j=(i+2)%p.length,x=p[i],z=p[i+1],a=p[j],b=p[j+1]
        const length=Math.hypot(x-a,z-b),bottom=Math.min(altitude(x,z),altitude(a,b))-1
        const sun=Math.max(0,Math.sign(area)*((b-z)*.91-(a-x)*.41)/(length||1))
        const wall=[.88+warm,.80+warm*.62,.69-warm*.35].map(v=>v*(.66+.42*sun))
        for(const v of quad){
          const end=v===1||v===2
          vertex(end?a:x,v<2?bottom:top,end?b:z,wall,end?Math.round(length/3.1):0,v<2?0:Math.round(h/3.15),1,v<2?bottom:ground,buildAt)
        }
      }
      house(start)
    }
    // Each sheet doubles as a sprite atlas. No two crops on it may intersect.
    const sheets=[[],[],[],[]]
    const limit=width>height?104:72
    const selected=houses.sort((x,y)=>y.score-x.score).slice(0,limit)
    for(const box of selected.sort((x,y)=>x.distance-y.distance)){
      const {left,right,top,bottom,start,end}=box
      const index=sheets.findIndex(sheet=>sheet.length<limit/4&&sheet.every(([x,y,w,h])=>
        x+w<left||x>right||y+h<top||y>bottom))
      if(index<0)continue
      sheets[index].push([left,top,right-left,bottom-top])
      for(let i=start;i<end;i+=stride)buffer[i+10]=index+1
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
    const triangles=k/stride
    for(const [x,z,h,d] of stems){
      const tone=Math.abs(Math.sin(x*3+z))*.16
      const ground=altitude(x,z)
      vertex(x,ground+h*.68,z,[.165+tone*.62,.25+tone*.55,.145],d*1.15,0,3,ground,-1)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,buffer.subarray(0,k),gl.STATIC_DRAW)
    for(const [i,name] of ['position','colour','detail','assembly'].entries()){
      const a=gl.getAttribLocation(program,name)
      gl.enableVertexAttribArray(a)
      gl.vertexAttribPointer(a,i===3?2:3,gl.FLOAT,false,stride*4,12*i)
    }
    gl.enable(gl.DEPTH_TEST)
    const eye=location('eye'),right=location('rightAxis'),up=location('upAxis'),forward=location('forward'),screen=location('screen')
    const lens=location('lens'),seconds=location('seconds'),built=location('built')
    const lightTint=location('lightTint'),fogTint=location('fogTint'),fogDensity=location('fogDensity')
    const day=location('day'),wet=location('wet')
    gl.uniform1f(seconds,0)
    gl.uniform3fv(lightTint,lighting.tint)
    gl.uniform3fv(fogTint,lighting.fog)
    gl.uniform1f(day,lighting.day)
    gl.uniform1f(wet,lighting.wet)
    gl.clearColor(...lighting.fog,1)
    gl.uniform2f(loaded,1,1)
    gl.uniform1f(fogDensity,lighting.density*80/Math.hypot(80,h))
    gl.uniform1f(lens,focal)
    gl.uniform2f(screen,width,height)
    gl.uniform3f(eye,cx-setback*s,cy+h,cz+setback*c)
    gl.uniform3f(right,c,0,s)
    gl.uniform3f(up,s*b,a,-c*b)
    gl.uniform3f(forward,s*a,-b,-c*a)
    return {sheets,render(stage){
      gl.uniform1f(built,stage)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,triangles)
      gl.drawArrays(gl.POINTS,triangles,stems.length)
      return canvas.toDataURL().split(',')[1]
    }}
}
