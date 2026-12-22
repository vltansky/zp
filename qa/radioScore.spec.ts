import test from 'node:test'
import assert from 'node:assert/strict'
import {barScale,chord,compose,melody,nearest,second,seeded} from '../src/radioScore.ts'
import {hostLine,stations} from '../src/radioStations.ts'
import {bake,bakedPitch,sampleRate,strips} from '../src/radioVoices.ts'

const all=stations.flatMap(s=>s.tracks.map((track,i)=>({station:s,track,score:compose(track,s.style,s.seed+i)})))
const bars=(sheet:string,size=8)=>{const list=sheet.split(' ');return Array.from({length:size},(_,i)=>chord(list[i%list.length]))}
const pc=(midi:number)=>(midi%12+12)%12

test('every melody stays in the scale of its bar and lands on chord tones on strong beats',()=>{
  for(const {track} of all)for(const [sheet,cells] of [[track.verse,track.tune],[track.chorus,track.hook],[track.bridge,track.tune]] as const){
    const harmony=bars(sheet)
    for(const random of [undefined,seeded(5)]){
      const tune=melody(track,harmony,cells,70,random)
      let previous=tune[0].midi
      for(const tone of tune){
        const now=harmony[tone.step>>4]
        assert.ok(barScale(track,now).includes(pc(tone.midi)),track.title+' step '+tone.step)
        if(tone.step%8===0)assert.ok(now.tones.includes(pc(tone.midi)),track.title+' strong beat '+tone.step)
        if(tone.length>=4)assert.ok(now.tones.includes(pc(tone.midi))||!now.tones.includes(pc(tone.midi-1)),track.title+' sour note at '+tone.step)
        assert.ok(Math.abs(tone.midi-previous)<=9,track.title+' leap at '+tone.step)
        assert.ok(Math.abs(tone.midi-70)<=15,track.title+' range')
        previous=tone.midi
        const low=second(track,harmony,tone),gap=tone.midi-low.midi
        assert.ok(gap>=1&&gap<=9,track.title+' second voice '+gap)
        if(tone.step%8===0)assert.ok(now.tones.includes(pc(low.midi)))
      }
      assert.ok(tune.every((t,i)=>!i||t.step>=tune[i-1].step+tune[i-1].length),track.title+' tune overlaps itself')
      assert.equal(tune.at(-1)!.step,7*16)
    }
  }
})

test('motifs repeat, sections return and tracks differ from each other',()=>{
  const rhythms=new Set<string>()
  for(const {track,score} of all){
    const tune=melody(track,bars(track.verse),track.tune,70)
    const rhythm=(k:number)=>tune.filter(t=>t.step>=k*32&&t.step<(k+1)*32).map(t=>t.step-k*32+':'+t.length).join()
    assert.equal(rhythm(0),rhythm(1))
    assert.equal(rhythm(0),rhythm(2))
    assert.notEqual(rhythm(0),rhythm(3))
    rhythms.add(rhythm(0)+track.verse)
    assert.ok(score.sections.filter(s=>s.name==='C').length>=2)
    assert.ok(score.seconds>85&&score.seconds<175,track.title+' '+score.seconds)
  }
  assert.equal(rhythms.size,all.length)
  assert.equal(new Set(all.map(a=>a.track.title)).size,all.length)
})

test('scores are finite, seeded, on the tempo grid and light enough for a phone',()=>{
  for(const {station,track,score} of all){
    const again=compose(track,station.style,station.seed+station.tracks.indexOf(track))
    assert.deepEqual(again.notes,score.notes)
    for(const note of score.notes){
      assert.ok(strips[note.voice],note.voice)
      assert.ok([note.at,note.length,note.midi,note.level].every(Number.isFinite)&&note.length>0&&note.level>0&&note.level<=1.3)
      const step=note.at/score.beat,off=Math.abs(step-Math.round(step))
      assert.ok(off*score.beat<.004+.17*score.beat||note.voice==='bandura'||note.voice==='epiano',note.voice+' '+off)
    }
    let most=0
    for(let i=0,j=0;i<score.notes.length;i++){while(score.notes[i].at-score.notes[j].at>1)j++;most=Math.max(most,i-j+1)}
    assert.ok(most<=60,track.title+' '+most+' notes in a second')
    const density=score.notes.length/score.seconds
    assert.ok(density>3&&density<34,track.title+' '+density)
  }
})

// Frequency by autocorrelation around the expected period.
function pitch(data:Float32Array,expected:number){
  const from=Math.floor(.12*sampleRate),n=Math.floor(.25*sampleRate),around=sampleRate/expected
  const score=(lag:number)=>{let s=0;for(let i=from;i<from+n;i++)s+=data[i]*data[i+lag];return s}
  // Several periods together resolve a cent even for short ones.
  const many=Math.max(1,Math.floor(600/around)),middle=Math.round(around*many)
  let best=middle,top=-Infinity
  for(let lag=Math.round(middle*.97);lag<=middle*1.03;lag++){const s=score(lag);if(s>top){top=s;best=lag}}
  const a=score(best-1),c=score(best+1),shift=(a-c)/(2*(a-2*top+c))
  return sampleRate/((best+shift)/many)
}
test('baked instruments are bounded, start and end silent and play in tune',()=>{
  for(const voice of Object.keys(strips))for(const midi of [40,52,64,76]){
    const at=bakedPitch(voice,midi),data=bake(voice,at)
    let peak=0,sum=0
    for(const x of data){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));sum+=x}
    assert.ok(peak<=.901&&peak>.8,voice+' '+peak)
    assert.ok(Math.abs(sum/data.length)<.02,voice+' offset')
    assert.ok(Math.abs(data.at(-1)!)<.01,voice+' tail')
  }
  for(const voice of ['bandura','cymbal','clean','flute','reed','lead','epiano','super','bass','powerLeft'])
    for(const midi of voice==='bass'||voice==='powerLeft'?[40,45,50]:[55,65,75,80]){
      const expected=440*2**((midi-69)/12),cents=1200*Math.log2(pitch(bake(voice,midi),expected)/expected)
      assert.ok(Math.abs(cents)<11,voice+' '+midi+' is off by '+cents.toFixed(1)+' cents')
    }
})

test('host lines follow the hour and weather and do not repeat at once',()=>{
  const random=seeded(3)
  for(const station of stations)for(const hour of [2,7,13,19,23])for(const weather of ['Clear','Rain','Mist','Overcast','Storm']){
    const used:string[]=[]
    for(let i=0;i<4;i++){
      const line=hostLine(station,hour,weather,used,random)
      assert.ok(line&&!used.includes(line)&&line.length<90)
      const when=station.lines.find(([text])=>text===line)![1]
      if(when==='rain')assert.ok(weather==='Rain'||weather==='Storm')
      if(when==='night')assert.ok(hour>=22||hour<5)
      used.push(line)
    }
  }
  assert.equal(nearest([0],61),60)
})
