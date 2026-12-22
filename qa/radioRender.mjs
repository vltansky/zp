// Renders every track of the game's own radio stations in Chrome's offline
// audio context and checks level, balance, clipping and cost. Nobody has to
// listen for a broken mix to be noticed.
//   node qa/radioRender.mjs [folder for 16-bit WAV files]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {mount} from './mount.mjs'
import {withBrowser} from './harness.mjs'

const [folder]=process.argv.slice(2)
if(folder)await mkdir(folder,{recursive:true})
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import {compose} from './src/radioScore.ts'
    import {stations} from './src/radioStations.ts'
    import {radioDeck} from './src/radioMixer.ts'
    window.list=stations.flatMap(s=>s.tracks.map((_,i)=>[s.id,i]))
    const rate=32000
    window.render=async(id,index,room,wav)=>{
      const station=stations.find(s=>s.id===id),score=compose(station.tracks[index],station.style,station.seed+index)
      const ctx=new OfflineAudioContext(2,Math.ceil(score.seconds*rate),rate)
      const deck=radioDeck(ctx,ctx.destination,station.level,room)
      let from=performance.now()
      deck.prepare(score.notes,Infinity)
      const bake=performance.now()-from
      // Notes join second by second, as in the game. A graph holding every
      // future note at once would measure something nobody runs.
      let at=0,schedule=0
      const second=t=>{
        const from=performance.now()
        while(at<score.notes.length&&score.notes[at].at<t+1.1){const note=score.notes[at++];deck.play(note,note.at,station.style==='dance')}
        schedule+=performance.now()-from
      }
      second(0)
      for(let t=1;t<score.seconds-.1;t++)void ctx.suspend(t).then(()=>{second(t);return ctx.resume()})
      from=performance.now()
      const out=await ctx.startRendering(),cost=(performance.now()-from)/1000/score.seconds
      const [l,r]=[out.getChannelData(0),out.getChannelData(1)],n=l.length
      let peak=0,sum=0,bad=0,low=0,high=0,side=0,a=0,b=0,c=0,d=0
      const ka=1-Math.exp(-2*Math.PI*200/rate),kb=1-Math.exp(-2*Math.PI*2500/rate)
      const windows=[];let part=0
      for(let i=0;i<n;i++){
        const x=(l[i]+r[i])/2
        if(!Number.isFinite(x))bad++
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
        sum+=x*x;part+=x*x;side+=(l[i]-r[i])**2/4
        a+=(x-a)*ka;c+=(a-c)*ka;b+=(x-b)*kb;d+=(b-d)*kb
        low+=c*c;high+=(x-d)**2
        if(i%(rate*.4)===rate*.4-1){windows.push(Math.sqrt(part/(rate*.4)));part=0}
      }
      windows.sort((x,y)=>x-y)
      const db=x=>+(10*Math.log10(x)).toFixed(1)
      const result={id,title:station.tracks[index].title,seconds:+score.seconds.toFixed(0),notes:score.notes.length,peak:+peak.toFixed(3),bad,
        rms:db(sum/n),loud:+(20*Math.log10(windows[Math.floor(windows.length*.9)])).toFixed(1),quiet:+(20*Math.log10(windows[Math.floor(windows.length*.1)])).toFixed(1),
        low:db(low/sum),high:db(high/sum),side:db(side/sum),bake:+bake.toFixed(0),schedule:+(schedule*1000/score.notes.length).toFixed(1),cost:+(cost*100).toFixed(2)}
      deck.close()
      if(!wav)return {result}
      const pcm=new Int16Array(n*2)
      for(let i=0;i<n;i++){pcm[i*2]=Math.max(-1,Math.min(1,l[i]))*32767;pcm[i*2+1]=Math.max(-1,Math.min(1,r[i]))*32767}
      const bytes=new Uint8Array(pcm.buffer);let text=''
      for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
      return {result,pcm:btoa(text)}
    }
  `)
  page.setDefaultTimeout(120000)
  const rows=[]
  for(const [id,index] of await page.evaluate(()=>window.list)){
    const {result,pcm}=await page.evaluate(([id,index,wav])=>window.render(id,index,true,wav),[id,index,!!folder])
    rows.push(result)
    if(pcm){
      const data=Buffer.from(pcm,'base64'),head=Buffer.alloc(44)
      head.write('RIFF');head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20)
      head.writeUInt16LE(2,22);head.writeUInt32LE(32000,24);head.writeUInt32LE(128000,28);head.writeUInt16LE(4,32);head.writeUInt16LE(16,34)
      head.write('data',36);head.writeUInt32LE(data.length,40)
      await writeFile(join(folder,id+'-'+index+'.wav'),Buffer.concat([head,data]))
    }
  }
  console.table(rows)
  const phone=(await page.evaluate(()=>window.render('proizd',0,false,false))).result
  console.log('phone mixer',phone)
  for(const row of [...rows,phone]){
    assert.equal(row.bad,0,row.title)
    assert.ok(row.peak<.98,row.title+' clips at '+row.peak)
    assert.ok(row.low<-1.5&&row.low>-14,row.title+' bass share '+row.low)
    assert.ok(row.high>-24&&row.high<-5,row.title+' treble share '+row.high)
  }
  const levels=rows.map(r=>r.loud),spread=Math.max(...levels)-Math.min(...levels)
  assert.ok(spread<=4,'stations differ by '+spread+' dB')
  assert.deepEqual(errors,[])
})
