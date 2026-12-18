// Unused ends of the three short house-number rows. Keep the 64px space
// cell intact for printed blanks and leave a gutter before the pilasters.
export const mallArt={
  word:[460,551,296,78],
  allo:[454,742,71,84],
  alloBase:[531,742,71,84],
  child:[608,742,106,84],
  sprig:[720,742,42,84],
  childBase:[454,934,106,84],
  tour:[566,934,50,84],
  leaf:[622,934,44,84],
  wreath:[672,934,42,84],
  spray:[720,934,42,84],
} as const
type Art=keyof typeof mallArt

// Draw original artwork at the measured aspect of each sign. Supersample
// the narrow type and reliefs before they enter the same mip chain as the plates.
export function mallPrints(ctx:CanvasRenderingContext2D,top:number){
  const sheet=document.createElement('canvas')
  const g=sheet.getContext('2d')!
  function print(id:Art,w:number,h:number,draw:()=>void){
    const [l,t,width,height]=mallArt[id]
    sheet.width=w*2;sheet.height=h*2
    g.scale(2,2)
    g.textAlign='center';g.textBaseline='middle'
    draw()
    ctx.save()
    ctx.imageSmoothingQuality='high'
    // Split tall posters across the unused half-rows. Overdraw the gutter
    // with the adjoining scan lines so filtering cannot cut a horizontal seam.
    if(id==='allo'||id==='child'){
      const [bx,by]=mallArt[id==='allo'?'alloBase':'childBase']
      ctx.drawImage(sheet,0,0,w*2,h*1.04,l,top+t,width,height*1.04)
      ctx.drawImage(sheet,0,h*.96,w*2,h*1.04,bx,top+by-height*.04,width,height*1.04)
    }else ctx.drawImage(sheet,l,top+t,width,height)
    ctx.restore()
  }
  function shape(path:string,color:string){
    g.fillStyle=color;g.fill(new Path2D(path))
  }
  function type(text:string,x:number,y:number,w:number,font:string,tone:string){
    g.save()
    g.fillStyle=tone;g.font=font+' Arial'
    g.translate(x,y);g.scale(w/g.measureText(text).width,1)
    g.fillText(text,0,0)
    g.restore()
  }
  function paper(top:string,bottom:string){
    const bg=g.createLinearGradient(0,0,24,380)
    bg.addColorStop(0,top);bg.addColorStop(1,bottom)
    g.fillStyle=bg;g.fillRect(0,0,168,380)
    for(let x=0;x<168;x+=17){
      g.fillStyle='#ffffff08';g.fillRect(x,0,2,380)
      g.fillStyle='#00000009';g.fillRect(x+2,0,1,380)
    }
  }
  print('word',452,76,()=>{
    const ink='#495a61'
    type('YABLOKİ',214,43,415,'normal 72px',ink)
    type('®',439,15,22,'normal 24px',ink)
  })
  print('leaf',96,128,()=>{
    shape('M48 32Q47 9 78 3Q73 29 48 32Z','#465739')
    shape('M50 31Q54 15 76 6Z','#bbc537')
    shape('M12 39H48V74Z M4 49L41 85V124H24Q4 124 4 104Z','#c7b228')
    shape('M48 39H85L48 74Z M54 85L92 49V104Q92 124 72 124H54Z','#364657')
  })
  print('allo',168,380,()=>{
    paper('#b95025','#8b3923')
    type('а',84,116,35,'bold 68px','#fff7ee')
    for(const y of [166,212]){
      g.beginPath();g.moveTo(69,y+15);g.lineTo(81,y-13);g.lineTo(87,y-13);g.lineTo(99,y+15)
      g.lineWidth=10;g.lineCap=g.lineJoin='round';g.strokeStyle='#fff7ee';g.stroke()
    }
    type('о',84,259,38,'bold 72px','#fff7ee')
    type('ТЦ «Україна»',84,355,103,'italic bold 15px','#eed7c3')
  })
  print('child',168,380,()=>{
    paper('#913965','#642644')
    for(const x of [32,136]){
      g.fillStyle='#d99667'
      g.beginPath();g.moveTo(x,132);g.lineTo(x+6,146);g.lineTo(x+16,150)
      g.lineTo(x+6,153);g.lineTo(x,166);g.lineTo(x-6,153);g.lineTo(x-14,150);g.lineTo(x-6,146);g.fill()
    }
    type('dm',84,36,58,'bold 34px','#dda76e')
    type('ДЕТСКИЙ МИР',84,75,151,'bold 19px','#ffdf76')
    type('ТОВАРЫ ДЛЯ ДЕТЕЙ',84,101,125,'bold 11px','#f2d1cd')
    for(const x of [26,144]){
      for(const y of [249,268,295]){
        g.fillStyle='#ddadba';g.fillRect(x-17,y,34,3);g.fillRect(x-10,y+6,22,2)
      }
    }
    // Winter display with a white jacket, tartan skirt and boots.
    shape('M58 234H104L115 270L53 263Z M68 259H79V320H60L68 311Z M91 260H102L112 314L122 321H100Z','#242432')
    for(let x=61;x<=105;x+=9){g.fillStyle='#ded4bc88';g.fillRect(x,244,3,19)}
    g.fillStyle='#ededdd88';g.fillRect(58,249,52,3);g.fillRect(57,258,55,2)
    shape('M49 180Q83 103 119 181L105 224H60Z','#382432')
    shape('M69 156Q88 131 99 159L85 181Z','#d4a089')
    shape('M10 184L59 172L83 186L106 172L157 207L145 219L112 206L105 235L57 233L53 201L8 198Z','#ebe7d9')
    shape('M65 175L86 189L101 174L94 229H73Z','#8f9095')
    g.fillStyle='#e3b83b';g.fillRect(0,340,168,40)
    type('ТЦ «УКРАЇНА»',84,358,125,'bold 16px','#604030')
  })
  print('tour',168,380,()=>{
    paper('#abd6ea','#4e9fac')
    g.fillStyle='#ddd0a9';g.fillRect(0,205,168,175)
    shape('M0 83Q57 58 86 172L57 114L28 105L4 128L15 101Z','#4d7370')
    type('anex',83,29,126,'bold 45px','#994227')
    type('tour',111,64,60,'bold 24px','#8b4832')
    g.fillStyle='#b64a2b';g.fillRect(4,226,160,44)
    type('ВІДПОЧИНОК',84,249,148,'bold 18px','#fff9e1')
  })
  for(const id of ['wreath','spray','sprig'] as const)print(id,120,120,()=>{
    g.translate(60,55)
    if(id==='sprig')g.rotate(-.74)
    g.lineJoin=g.lineCap='round'
    const motif=new Path2D('M-37 17Q-8 -4 41 10M-3 5Q-49 -4 -48 -26Q-27 -31 -3 5M-1 5Q-21 -38 -7 -44Q14 -33 -1 5M4 6Q44 -48 48 -20Q50 -2 4 6M-4 6Q29 20 25 37Q8 39 -4 6')
    if(id==='wreath')motif.addPath(new Path2D('M-32 15Q-36 42 0 61Q38 45 33 14M-15 18L-4 48L5 22L12 42L20 19'))
    if(id==='spray')motif.addPath(new Path2D('M-5 8Q-22 49 -45 39Q-49 22 -5 8M4 9L50 34M-8 9L-22 50'))
    for(const [delta,stroke,width] of [[5,'#746e60',9],[0,'#64665b',8],[-2,'#aaa284',3]] as const){
      g.save();g.translate(delta*.5,delta);g.strokeStyle=stroke;g.lineWidth=width;g.stroke(motif);g.restore()
    }
  })
}
