import type {Face} from './masonry.ts'

// Original shop-window illustration based on the subjects visible in the
// branch gallery. The upper half shares a row with narrow posters. The lower half
// sits to the right of the last chain to keep the sign texture compact.
export const wrapSlices=[{l:6,t:-124},{l:518,t:-252}] as const
export function fishingPrint(ctx:CanvasRenderingContext2D,plates:number){
  const sheet=document.createElement('canvas')
  sheet.width=1000;sheet.height=480
  const g=sheet.getContext('2d')!
  let state=413
  function rnd(){
    state=Math.imul(1664525,state)+1013904223|0
    return (state>>>0)/4294967296
  }
  function line(x:number,y:number,u:number,v:number,w:number,col:string){
    g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  function wash(y:number,h:number,colors:string[]){
    const bg=g.createLinearGradient(0,y,0,y+h)
    colors.forEach((c,i)=>bg.addColorStop(i/(colors.length-1),c))
    g.fillStyle=bg;g.fillRect(-150,y,1150,h)
  }
  wash(0,220,['#688bc7','#a0bde2','#ede5b6'])
  wash(176,304,['#374d5c','#b1ccd6','#7898a0','#173859'])
  for(let i=0;i<1900;i++){
    const x=rnd()*1000,y=180+rnd()*300
    line(x,y,x+rnd()*40,y+rnd()*2,1+rnd()*3,rnd()>.5?'#feefbb4d':'#10295645')
  }
  // Foliage and water share the same irregular shoreline.
  for(let i=0;i<8700;i++){
    const x=rnd()*1000,y=176-rnd()*(43+30*Math.sin(.023*x)+21*Math.cos(.061*x)+.088*x)
    const size=rnd()*8+1
    g.fillStyle=['#425525','#8b9d30','#273824','#a7ae36','#626f24'][i%5]
    g.fillRect(x,y,size,size)
    g.globalAlpha=.26;g.fillRect(x,357-y,size*1.2,size*.48);g.globalAlpha=1
  }
  for(let i=0;i<5;i++){
    const x=530+i*73,y=87-i*27
    line(-30,268-i*11,x,y,5.3,'#141b2c')
    line(-30,266-i*11,x,y,1.2,'#d2ccc2')
    for(let j=2;j<9;j++){
      const a=j/10,u=-30+a*(x+30),v=(268-i*11)*(1-a)+a*y
      line(u,v,u+1,v-7,3,'#2a2a2a')
    }
  }
  for(let i=0;i<14500;i++){
    const x=rnd()*1000,y=495-rnd()*(95+47*Math.sin(.04*x)+.41*x)
    line(x,y,x+rnd()*15-5,y-rnd()*32,.75+rnd()*4,['#4f541a','#a6a33f','#6c7b28','#183512','#d2bc5b'][i%5])
  }
  // Printed reel, bail and spool in the reeds.
  g.save();g.translate(343,375);g.rotate(-.29)
  for(let i=0;i<5;i++){
    g.fillStyle=['#192934','#487387','#dae0d7','#213951','#6e9293'][i]
    g.beginPath();g.ellipse(0,0,107-i*17,88-i*14,.23,0,Math.PI*2);g.fill()
  }
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18
    line(Math.cos(a)*47,Math.sin(a)*38,Math.cos(a)*58,Math.sin(a)*48,4,'#aeb5b0')
  }
  g.strokeStyle='#e4e3ce';g.lineWidth=6;g.beginPath();g.arc(0,-8,106,Math.PI,Math.PI*2);g.stroke()
  line(-4,2,108,45,13,'#132333');line(107,43,132,62,29,'#3b4a52');g.restore()
  g.save();g.translate(596,78);g.rotate(-.49)
  g.shadowColor='#162610';g.shadowOffsetY=8;g.shadowBlur=6
  const body=new Path2D('M-138 6 Q-110 -46 38 -35 L143 -12 Q110 11 8 37 Q-97 57 -138 6Z')
  g.fillStyle='#deded0';g.fill(body);g.shadowBlur=0;g.shadowOffsetY=0
  g.save();g.clip(body)
  wash(-43,95,['#141a1d','#699028','#b8cb30','#f3e89e','#b8c3c4','#2b4041'])
  for(let i=0;i<1300;i++){
    g.fillStyle=i%2?'#ffffff3a':'#23342a3d';g.fillRect(rnd()*274-137,rnd()*75-32,2,2)
  }
  for(let i=0;i<16;i++){
    line(-90+i*15,-29,-96+i*15,-4+rnd()*10,6,'#303d2999')
    line(-90+i*15,7,-75+i*15,14,1.8,'#fffff798')
  }
  g.restore()
  for(const [r,c] of [[13,'#281b1b'],[10,'#ff8c1e'],[6,'#111519']] as const){
    g.fillStyle=c;g.beginPath();g.arc(-97,0,r,0,Math.PI*2);g.fill()
  }
  g.fillStyle='white';g.fillRect(-102,-5,4,4)
  for(const x of [-32,106]){
    line(x,23,x,69,4,'#222723')
    g.strokeStyle='#131c23';g.lineWidth=3;g.beginPath();g.arc(x+12,66,12,0,Math.PI);g.stroke()
  }
  g.restore()
  const pixels=g.getImageData(0,0,1000,480)
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=(rnd()-.5)*26
    for(let k=0;k<3;k++)pixels.data[i+k]+=grain
  }
  g.putImageData(pixels,0,0)
  for(let i=0;i<2;i++)ctx.drawImage(sheet,0,i*240,1000,240,wrapSlices[i].l,plates+wrapSlices[i].t,500,120)
}

export function anglerMural(f:Face,left:number,base:number,width:number,height:number,door:number,doorWidth:number,doorHead:number){
  const a=(door-doorWidth/2-left)/width,b=(door+doorWidth/2-left)/width,head=(doorHead-base)/height
  // Split along the atlas boundary and crop away the two clear door leaves.
  for(const [l,r,bottom] of [[0,a,0],[a,b,head],[b,1,0]]){
    for(let i=0;i<2;i++){
      const high=1-i*.5,low=Math.max(bottom,high-.5)
      if(high<=low)continue
      f.imprint(left+width*(l+r)/2,base+height*low,width*(r-l),height*(high-low),.317,
        wrapSlices[i].l+1+498*l,wrapSlices[i].t+1,498*(r-l),236*(high-low))
    }
  }
  for(const t of [.155,.318,.463,a,b,.89]){
    const h=t===a||t===b?head:0
    f.panel(left+t*width,base+h*height,.024,height*(1-h),.326,0x3a4037)
  }
  f.panel(left+width/2,base+height*head,width,.021,.327,0x3a4037)
}
