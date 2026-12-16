// A raking-light study of the framing and urn motifs. Three stacked
// castings on each pilaster reuse the same reserved strip of the sign atlas.
export function ornament(c:CanvasRenderingContext2D){
  c.save()
  c.beginPath();c.rect(0,0,256,1024);c.clip()
  c.fillStyle='#70574a';c.fillRect(0,0,256,1024)
  let seed=186
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function carving(path:Path2D,w:number,fill=false){
    c.lineJoin=c.lineCap='round'
    for(const [offset,tone,scale] of [[4,'#362720',1.3],[0,'#4d392e',1.13],[-1,'#937457',1],[-3,'#c49b70',.42]] as const){
      c.save();c.translate(offset*.53,offset)
      c.strokeStyle=c.fillStyle=tone;c.lineWidth=w*scale
      if(fill&&offset!==-3)c.fill(path)
      c.stroke(path)
      c.restore()
    }
  }
  function bead(x:number,y:number,r:number){
    const g=c.createRadialGradient(x-r*.3,y-r*.42,0,x,y,r)
    g.addColorStop(0,'#d9b48a');g.addColorStop(.63,'#806049');g.addColorStop(1,'#3e2a24')
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  for(const edge of [6,32,38]){
    const p=new Path2D()
    p.rect(edge,edge,256-2*edge,1024-2*edge)
    carving(p,edge===38?3:6)
  }
  for(let x=18;x<256;x+=220)for(let y=18;y<1018;y+=22){
    c.save();c.translate(x,y)
    carving(new Path2D('M -5 8 C 15 0 0 -16 -6 -6 Q -11 1 -1 1'),4)
    c.restore()
  }
  for(const side of [-1,1]){
    c.save();c.translate(128,0);c.scale(side,1)
    for(let row=0;row<4;row++){
      c.save();c.translate(0,row*229+55)
      carving(new Path2D('M 0 218 C 0 156 123 162 59 88 C 25 47 37 9 69 15 C 98 20 73 68 60 39'),6)
      for(let j=0;j<4;j++){
        c.save();c.translate(60+13*Math.sin(j),86+j*23);c.rotate(2.55+j*.4)
        carving(new Path2D('M 0 0 Q -18 -14 -7 -31 Q 4 -22 0 0 Z'),3,true)
        c.restore()
      }
      c.restore()
    }
    c.restore()
  }
  for(let i=0;i<3;i++){
    c.save();c.translate(128,147+i*311)
    if(i===1){
      for(let j=0;j<15;j++){
        c.rotate(Math.PI*2/15)
        carving(new Path2D('M 0 0 Q -20 -49 0 -71 Q 20 -51 0 0 Z'),4,true)
      }
      bead(0,0,21)
      for(let j=0;j<32;j++)bead(Math.sin(j*Math.PI/16)*76,Math.cos(j*Math.PI/16)*76,4.5)
    }else{
      carving(new Path2D('M -53 -33 Q -50 10 -18 18 Q -6 31 -22 43 L -35 54 H 35 L 22 43 Q 6 31 18 18 Q 50 10 53 -33 Z'),6,true)
      for(let u=-4;u<=4;u++)carving(new Path2D('M '+u*11+' -28 Q '+u*10+' -4 '+u*4+' 12'),3)
      carving(new Path2D('M -56 -37 H 56 M -24 18 H 24 M -40 57 H 40'),8)
      for(let j=0;j<3;j++)for(let k=j-3;k<=3-j;k++)bead(k*15,-49-j*13+rand()*6,9)
    }
    c.restore()
  }
  for(let i=0;i<18600;i++){
    c.fillStyle=i%2?'#f4ce9133':'#211b1660'
    c.fillRect(rand()*256,rand()*1024,1+rand()*2,1+rand()*3)
  }
  c.restore()
}
