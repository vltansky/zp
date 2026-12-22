// Composer for the game's own radio stations. A track is a short sheet of
// chords, two motifs and a section plan written for this game. The rest is
// rules: motifs repeat over the changing harmony, strong beats land on chord
// tones, and sections add or remove players. Nothing here touches WebAudio,
// so qa/radioScore.spec.ts can check harmony and form as plain data.

export type Style='folk'|'rock'|'chill'|'dance'
// Step in 16ths from the start of a two-bar cell, length in 16ths, and
// distance in scale steps from the chord tone nearest to the tune's centre.
type Cell=readonly [step:number,length:number,offset:number]
export type Track={
  title:string
  bpm:number
  key:string
  scale:keyof typeof scales
  // One chord per bar for the verse, chorus, bridge and ending.
  verse:string;chorus:string;bridge:string;end:string
  tune:readonly Cell[];hook:readonly Cell[]
  // Drum or guitar rhythm over one bar: X accented, x normal, . rest.
  groove:string
  form:string
  swing?:number
}
// Times are seconds from the start of the track.
export type Note={at:number;length:number;voice:string;midi:number;level:number}
export type Chord={root:number;tones:readonly number[]}

const scales={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10]} as const
const letters:Record<string,number>={C:0,D:2,E:4,F:5,G:7,A:9,B:11}
const qualities:Record<string,readonly number[]>={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11]}
const bars:Record<string,number>={I:4,V:8,C:8,B:8,O:4}
const mod=(n:number)=>(n%12+12)%12

export function seeded(seed:number){
  let a=seed>>>0
  return ()=>{
    a=a+0x6d2b79f5>>>0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}

const pitchClass=(name:string)=>mod(letters[name[0]]+(name[1]==='#'?1:name[1]==='b'?-1:0))
export function chord(name:string):Chord{
  const [,root,quality]=/^([A-G][#b]?)(.*)$/.exec(name)!
  const at=pitchClass(root)
  return {root:at,tones:qualities[quality].map(n=>mod(at+n))}
}

// Scale of one bar. A borrowed chord tone, such as the raised seventh of a
// dominant in minor, replaces its neighbour so the tune never rubs on it.
export function barScale(track:Pick<Track,'key'|'scale'>,{tones}:Chord){
  const home=pitchClass(track.key)
  const out=new Set<number>(scales[track.scale].map(n=>mod(home+n)))
  for(const tone of tones){
    if(out.has(tone))continue
    for(const near of [mod(tone-1),mod(tone+1)])if(!tones.includes(near))out.delete(near)
    out.add(tone)
  }
  return [...out]
}

export function nearest(classes:readonly number[],midi:number){
  for(let d=0;d<12;d++)for(const n of [midi-d,midi+d])if(classes.includes(mod(n)))return n
  return midi
}
function walk(classes:readonly number[],midi:number,steps:number){
  const way=Math.sign(steps)
  let n=midi
  for(let left=Math.abs(steps);left;left--)do n+=way;while(!classes.includes(mod(n)))
  return n
}
const strong=(step:number,length:number)=>step%8===0||length>=6

type Tone={step:number;length:number;midi:number}
// Eight bars are motif, motif, lifted motif and a cadence. The same rhythm
// over new chords is what makes a tune easy to remember.
export function melody(track:Track,harmony:readonly Chord[],cells:readonly Cell[],centre:number,random?:()=>number){
  const out:Tone[]=[],home=pitchClass(track.key)
  // A tune that already climbs is lifted less, so the leap stays singable.
  const raise=cells.some(([,,offset])=>offset>3)?1:2
  for(let pair=0;pair*2<harmony.length;pair++){
    const cadence=pair%4===3,lift=pair%4===2?raise:0
    const phrase:readonly Cell[]=cadence?[...cells.filter(([step])=>step<16),[16,12,0]]:cells
    for(const [step,length,offset] of phrase){
      const now=harmony[Math.min(harmony.length-1,pair*2+(step>>4))],classes=barScale(track,now)
      let midi=walk(classes,nearest(now.tones,centre),offset+lift)
      // A held note a semitone above a chord tone sours the whole bar.
      const sour=length>=4&&now.tones.includes(mod(midi-1))&&!now.tones.includes(mod(midi))
      if(sour||strong(step,length))midi=nearest(now.tones,midi)
      if(cadence&&step===16)midi=nearest(now.tones.includes(home)?[home]:[now.root],out.at(-1)?.midi??centre)
      const at=pair*32+step
      // A repeat decorates plain quarter notes with a passing neighbour.
      if(random&&length===4&&step%8===4&&random()<.45){
        out.push({step:at,length:2,midi},{step:at+2,length:2,midi:walk(classes,midi,random()<.5?1:-1)})
      }else out.push({step:at,length,midi})
    }
  }
  return out
}

// The second singer: a chord tone or scale step about a third below.
export function second(track:Track,harmony:readonly Chord[],{step,length,midi}:Tone):Tone{
  const now=harmony[Math.min(harmony.length-1,step>>4)]
  return {step,length,midi:strong(step%16,length)?nearest(now.tones,midi-4):walk(barScale(track,now),midi,-2)}
}

const spread=({tones}:Chord,centre:number)=>tones.map(t=>nearest([t],centre)).sort((a,b)=>a-b)
const low=(pc:number,floor:number)=>floor+mod(pc-floor)

export function compose(track:Track,style:Style,seed=1){
  const random=seeded(seed),beat=60/track.bpm/4,notes:Note[]=[]
  let start=0
  const hit=(voice:string,step:number,length:number,midi:number,level:number)=>{
    const late=step%2>=1?(track.swing??0)*beat:0
    notes.push({at:Math.max(0,(start+step)*beat+late+(random()-.5)*.006),length:length*beat,voice,midi,level:level*(.94+.12*random())})
  }
  const line=(voice:string,tones:readonly Tone[],level:number,octave=0,tremolo=false)=>{
    for(const {step,length,midi} of tones){
      const accent=step%16===0?1.1:step%4===0?1:.86
      if(!tremolo||length<6){hit(voice,step,length*.94,midi+octave,level*accent);continue}
      // Hammered strings cannot hold a note, so the player rolls it.
      for(let k=0;k<length;k++)hit(voice,step+k,1.6,midi+octave,level*accent*(k?.5+.18*(k%2):1))
    }
  }
  const sections:{name:string;start:number;bars:number}[]=[]
  const count:Record<string,number>={}
  for(const name of track.form){
    const size=bars[name],lap=count[name]=(count[name]??0)+1
    const sheet=(name==='C'?track.chorus:name==='B'?track.bridge:name==='O'?track.end:track.verse).split(' ').map(chord)
    const harmony=Array.from({length:size},(_,i)=>sheet[i%sheet.length])
    sections.push({name,start,bars:size})
    players[style]({track,name,lap,size,harmony,hit,line,
      tune:centre=>melody(track,harmony,track.tune,centre,lap>1?random:undefined),
      hook:centre=>melody(track,harmony,track.hook,centre,lap>2?random:undefined)})
    start+=size*16
  }
  notes.sort((a,b)=>a.at-b.at)
  return {notes,sections,beat,seconds:start*beat+1.2}
}

type Part={
  track:Track;name:string;lap:number;size:number;harmony:readonly Chord[]
  hit:(voice:string,step:number,length:number,midi:number,level:number)=>void
  line:(voice:string,tones:readonly Tone[],level:number,octave?:number,tremolo?:boolean)=>void
  tune:(centre:number)=>Tone[];hook:(centre:number)=>Tone[]
}
const each=(pattern:string,play:(step:number,accent:boolean)=>void)=>{
  for(let i=0;i<pattern.length;i++)if(pattern[i]!=='.')play(i,pattern[i]==='X')
}
// The last bar of a section announces the next one.
function fill({size,hit}:Part,voice:string,level:number){
  const at=(size-1)*16
  for(const [step,midi] of [[10,50],[12,48],[13,46],[14,43],[15,41]] as const)hit(voice,at+step,1,midi,level*(.7+.06*(step-10)))
}

const players:Record<Style,(p:Part)=>void>={
  // Bandura carries the verse, sopilka and hammered dulcimer the chorus.
  folk(p){
    const {name,lap,size,harmony,hit,line,track}=p,full=name==='C',rest=name==='I'||name==='O'
    harmony.forEach((now,bar)=>{
      const at=bar*16,closing=name==='O'&&bar===size-1
      const deep=low(now.root,38),notes=spread(now,60)
      if(closing){
        hit('bass',at,14,deep,.9)
        notes.forEach((n,i)=>hit('bandura',at+i*.6,14,n,.7))
        return
      }
      if(!rest||name==='O'||bar>1){
        hit('bass',at,6,deep,.9)
        hit('bass',at+8,5,low(now.tones[2],38),.72)
        if(full&&bar%2)hit('bass',at+14,2,low(now.tones[1],38),.6)
      }
      const rolling=[0,1,2,1,3,1,2,1],ring=[...notes,notes[0]+12]
      if(name!=='B')rolling.forEach((n,i)=>hit('cymbal',at+i*2,2.6,ring[Math.min(n,ring.length-1)],i%4?.3:.42))
      if(name==='B')notes.forEach(n=>hit('strings',at,15.5,n,.5))
      if(full)for(const step of [2,6,10,14])for(const n of notes)hit('reed',at+step,1.3,n,.3)
      if(rest||name==='B'){hit('drum',at,3,45,.7);hit('drum',at+6,2,50,.35);hit('drum',at+8,3,45,.5)}
      else{
        hit('kick',at,2,36,.9);hit('kick',at+8,2,36,.8)
        if(full)hit('kick',at+10,2,36,.5)
        hit('snare',at+4,2,40,.55);hit('snare',at+12,2,40,.6)
        each(track.groove,(step,accent)=>hit('tambourine',at+step,1,60,accent?.55:.3))
      }
    })
    if(!rest&&name!=='B')fill(p,'drum',.7)
    if(full){
      const hook=p.hook(74)
      line('flute',hook,.62)
      line('cymbal',hook.map(t=>second(track,harmony,t)),.42,0,true)
    }else if(name==='V'){
      const tune=p.tune(69)
      line('bandura',tune,.85)
      if(lap>1)line('flute',tune.filter(t=>t.length>=6),.34,12)
    }else if(name==='B')line('bandura',p.tune(74),.8)
    else if(name==='I')line('bandura',p.hook(69).filter(t=>t.step>=32),.7)
  },
  // Palm-muted verse, open chorus, a lead that sings the hook.
  rock(p){
    const {name,lap,size,harmony,hit,line,track}=p,open=name==='C',quiet=name==='B'
    harmony.forEach((now,bar)=>{
      const at=bar*16,closing=name==='O'&&bar===size-1,root=low(now.root,40),deep=low(now.root,28)
      if(bar===0&&name!=='B')hit('crash',at,12,60,.55)
      if(closing){
        hit('powerLeft',at,15,root,.9);hit('powerRight',at,15,root,.9)
        hit('bass',at,15,deep,.9);hit('kick',at,2,36,1);hit('crash',at,14,60,.6)
        return
      }
      if(quiet){
        const notes=[...spread(now,59),spread(now,59)[0]+12]
        ;[0,1,2,3,2,1,2,1].forEach((n,i)=>hit('clean',at+i*2,4,notes[n%notes.length],i%4?.5:.66))
        hit('bass',at,14,deep,.8)
        hit('kick',at,2,36,.8);hit('rim',at+8,2,60,.5)
        for(let s=0;s<16;s+=4)hit('hat',at+s,1,60,.3)
        if(bar>3)for(let s=8;s<16;s+=2)hit('snare',at+s,1,40,.16+.04*(bar-3)+.02*s)
        return
      }
      if(open||name==='O'){
        for(const [step,length] of [[0,5.6],[6,1.8],[8,5.6],[14,1.8]] as const)
          for(const side of ['powerLeft','powerRight'])hit(side,at+step,length,root,step%8?.7:.84)
      }else each(track.groove,(step,accent)=>{
        const voice=accent?'power':'chug'
        hit(voice+'Left',at+step,accent?1.9:1.2,root,.78);hit(voice+'Right',at+step,accent?1.9:1.2,root,.78)
      })
      for(let s=0;s<16;s+=2)hit('bass',at+s,1.8,s===14&&bar%2?low(now.tones[2],28):deep,s%8?.66:.84)
      hit('kick',at,2,36,1);hit('kick',at+(bar%2?10:6),2,36,.7);hit('kick',at+8,2,36,open?.9:.55)
      hit('snare',at+4,2,40,.92);hit('snare',at+12,2,40,.96)
      for(let s=0;s<16;s+=2)hit(open&&s%4===0?'open':'hat',at+s,s%4?1:2,60,s%4?.3:.42)
    })
    if(!quiet&&name!=='O')fill(p,'tom',.85)
    if(open)line('lead',p.hook(69),.7)
    if(open&&lap>1)line('lead',p.hook(69).map(t=>second(track,harmony,t)),.4)
    if(name==='V')line('clean',p.tune(64),lap>1?.8:.7)
    if(quiet)line('lead',p.tune(71).filter(t=>t.step>=64),.55)
  },
  // Slow night synths: wide chords, a soft arpeggio and long gaps.
  chill(p){
    const {name,size,harmony,hit,line,track}=p,full=name==='C',bare=name==='I'||name==='O'||name==='B'
    harmony.forEach((now,bar)=>{
      const at=bar*16,notes=spread(now,57),deep=low(now.root,33)
      for(const n of notes)hit('pad',at,16.4,n,.6)
      if(!(name==='I'&&bar<2))hit('sub',at,name==='V'?9:14,deep,.8)
      if(name==='O'&&bar===size-1){notes.forEach((n,i)=>hit('epiano',at+i,14,n+12,.5));return}
      if(!bare){
        hit('sub',at+10,5,bar%2?low(now.tones[2],33):deep,.6)
        hit('kick',at,2,36,.72);hit('kick',at+10,2,36,.5)
        if(full&&bar%2)hit('kick',at+7,2,36,.35)
        hit('rim',at+4,2,60,.5);hit('rim',at+12,2,60,.56)
        each(track.groove,(step,accent)=>hit('shaker',at+step,1,60,accent?.4:.22))
      }
      for(const n of notes)hit('epiano',at+(bar%2?6:0),7,n+(n<58?12:0),.32)
      const ladder=[...notes.map(n=>n+12),notes[0]+24]
      if(name!=='V')[0,2,1,3,2,1,3,2].forEach((n,i)=>hit('drop',at+i*2+(bar%2?0:1),2,ladder[n%ladder.length],i%3?.3:.44))
    })
    if(full)line('soft',p.hook(72),.66)
    if(name==='V')line('epiano',p.tune(69),.74)
    if(name==='B')line('soft',p.tune(76).filter(t=>t.length>=4),.5)
  },
  // Four on the floor, offbeat bass, organ stabs and a wide synth hook.
  dance(p){
    const {name,lap,size,harmony,hit,line,track}=p,full=name==='C',calm=name==='B'
    harmony.forEach((now,bar)=>{
      const at=bar*16,notes=spread(now,62),deep=low(now.root,36),building=calm&&bar>=size-4
      if(bar===0&&!calm)hit('crash',at,12,60,.5)
      if(name==='O'&&bar===size-1){
        hit('kick',at,2,36,1);hit('bass',at,8,deep,.9)
        for(const n of notes)hit('organ',at,10,n,.6)
        return
      }
      if(!calm)for(let s=0;s<16;s+=4)hit('kick',at+s,2,36,1)
      else if(building)for(let s=0;s<16;s+=bar===size-1?1:bar===size-2?2:4)hit('snare',at+s,1,40,.2+.1*(bar-size+4)+.012*s)
      if(!calm&&!(name==='I'&&bar<2))for(const s of [2,6,10,14])hit('open',at+s,1.4,60,.42)
      if(!calm&&name!=='I')for(const s of [4,12])hit('clap',at+s,2,60,.72)
      if(full)for(let s=0;s<16;s+=1)if(s%4!==2)hit('hat',at+s,1,60,s%2?.16:.26)
      if(!calm)for(let s=2;s<16;s+=4){
        hit('bass',at+s,1.5,deep,.86)
        if(full)hit('bass',at+s+1,.9,deep+12,.55)
      }else hit('bass',at,15,deep,.6)
      if(!calm)each(track.groove,step=>{for(const n of notes)hit('organ',at+step,1.7,n,full?.4:.54)})
      if(calm||full)for(const n of notes)hit('pad',at,16.2,n,calm?.7:.42)
    })
    if(!calm&&name!=='O')fill(p,'tom',.55)
    if(full)line('super',p.hook(74),.66)
    if(full&&lap>1)line('super',p.hook(74).map(t=>second(track,harmony,t)),.34)
    if(name==='V')line('drop',p.tune(71),.8)
    if(calm)line('drop',p.hook(74),.7)
    if(name==='I')line('super',p.hook(74).filter(t=>t.step>=32),.5)
  }
}
