import type {DistrictCode,EventName} from './telemetryWire.ts'

// Numbers that used to go out every thirty seconds. A visit keeps them in memory and
// sends one summary when the page hides, and every five minutes of a long game: a
// phone may kill the tab without a word, so a longer wait would lose whole visits.
const summaryPeriod=300
export const clockPeriod=50

export type Send=(event:EventName,data?:Record<string,string|number>)=>void
type Mode='walk'|'drive'|'ride'

// Aggregate on the client. Host identity is only used locally to avoid
// counting the time between two unrelated traffic streams as a stall.
export function lagMeter(send:Send){
  let host:string|undefined,last=0,start:number|undefined
  let pongs=0,rtt=0,maxRtt=0,gaps=0,total=0,maxGap=0,late=0,expired=0
  let previous:number|undefined,stallEnd=-Infinity,stalls=0,maxDelay=0
  // Players nearby who were far from where they were shown, and those of them
  // who were placed there at once instead of being driven there.
  let leaps=0,placed=0
  let stalled=0,maxStalled=0,network=0,maxNetwork=0
  // A socket event may run before an overdue timer. Observe both, and count
  // one blocked interval even when several replies were waiting behind it.
  function check(now:number){
    if(previous!==undefined){
      const delay=now-previous-clockPeriod
      if(delay>=clockPeriod){
        stallEnd=now
        stalls++
        maxDelay=Math.max(maxDelay,delay)
      }
    }
    previous=now
  }
  function flush(){
    const clean=pongs-stalled
    if(pongs||gaps||stalls||leaps)send('zp_lag',{pongs,gaps,late,expired,
      browser_stalls:stalls,stalled_pongs:stalled,network_pongs:clean,
      ...(stalls?{browser_stall_max_ms:Math.round(maxDelay)}:{}),
      ...(stalled?{stalled_rtt_max_ms:Math.round(maxStalled)}:{}),
      ...(clean?{network_rtt_avg_ms:Math.round(network/clean),network_rtt_max_ms:Math.round(maxNetwork)}:{}),
      ...(pongs?{rtt_avg_ms:Math.round(rtt/pongs),rtt_max_ms:Math.round(maxRtt)}:{}),
      ...(gaps?{gap_avg_ms:Math.round(total/gaps),gap_max_ms:Math.round(maxGap)}:{}),
      ...(leaps?{peer_leaps:leaps,peer_placed:placed}:{})})
    // A pending ping can span report windows, so its overlap history outlives them.
    stalls=maxDelay=stalled=maxStalled=network=maxNetwork=0
    leaps=placed=0
    pongs=rtt=maxRtt=gaps=total=maxGap=late=expired=0
    start=undefined
  }
  function tick(now:number){
    start??=now
    if(now-start>=summaryPeriod*1000)flush()
  }
  function gap(now:number){
    const ms=now-last
    gaps++;total+=ms;maxGap=Math.max(maxGap,ms)
    if(ms>=400)late++
  }
  return {
    check,
    pong(ms:number,now:number){
      check(now)
      // A freeze may overlap genuine latency. Never subtract the whole freeze
      // from RTT or put a mixed sample into the network estimate.
      if(stallEnd>now-ms){stalled++;maxStalled=Math.max(maxStalled,ms)}
      else{network+=ms;maxNetwork=Math.max(maxNetwork,ms)}
      pongs++;rtt+=ms;maxRtt=Math.max(maxRtt,ms)
      tick(now)
    },
    sample(name:string,now:number){
      if(name===host)gap(now)
      host=name;last=now
      tick(now)
    },
    expire(now:number){
      if(host!==undefined){gap(now);expired++;host=undefined;tick(now)}
    },
    leap(now:boolean){leaps++;if(now)placed++},
    leave(){host=undefined},
    // The page hides or the connection changes: no gap or stall may span that.
    reset(){host=previous=undefined;stallEnd=-Infinity},
    flush
  }
}

// Whether the processor or the graphics card holds the frames up: script time
// and draw-call time of a frame in seconds, draw/triangle counts, and how far
// the frame budget has already stepped down.
type Effort={script:number;steps:readonly [number,number];render?:number;draws?:number;tris?:number;preset?:'low'|'medium'|'high'}

export function meter(send:Send){
  let total=0,started=false,idle=Infinity,kept=0
  // Other players drawn nearby, those of them drawn in full, and online, as of the
  // last frame. Unknown outside the shared city.
  let near:number|undefined,whole=0,others=0,city:'solo'|'shared'='solo'
  // One record is either solo or shared and has one picture quality, so losses divide
  // by the right play time and quality levels compare. Trips between them add up.
  const fresh=(city:string,view?:string,preset?:string)=>({city,view,preset,seconds:0,frames:0,slow:0,stutters:0,worst:0,script:0,
    render:0,draws:0,tris:0,drawn:0,near:0,whole:0,others:0,
    walk:0,drive:0,ride:0,effort:undefined as Effort|undefined,vehicles:new Map<string,number>()})
  const parts=new Map<string,ReturnType<typeof fresh>>()
  // Time by district leaves with the usage summary: zp_play has no free column.
  // Crossing a border is slow next to a frame, so the district is looked up once a second.
  let district:(()=>DistrictCode)|undefined,here:DistrictCode|undefined,looked=Infinity
  const spent=new Map<DistrictCode,Record<Mode,number>>()
  const four=(seconds:number)=>String(Math.min(9999,Math.round(seconds))).padStart(4,'0')
  function flush(){
    for(const p of parts.values()){
      const vehicle=[...p.vehicles].sort((a,b)=>b[1]-a[1])[0]?.[0]
      send('zp_play',{seconds:+p.seconds.toFixed(3),walk_m:+p.walk.toFixed(2),drive_m:+p.drive.toFixed(2),ride_m:+p.ride.toFixed(2),
        fps:Math.round(p.frames/p.seconds),slow_s:+p.slow.toFixed(3),worst_ms:Math.round(p.worst*1000),city:p.city,
        // The vehicle that took the most time; the rest of the trip shares its record.
        ...vehicle&&{vehicle},...p.view&&{view:p.view},...p.preset&&{preset:p.preset},
        ...p.stutters&&{stutter_n:p.stutters},
        ...p.effort&&{script_ms:+(1000*p.script/p.frames).toFixed(1),pixel_step:p.effort.steps[0],relief:p.effort.steps[1]},
        ...p.drawn&&{render_ms:+(1000*p.render/p.drawn).toFixed(1),draws:Math.round(p.draws/p.drawn),tris_k:+(p.tris/p.drawn/1000).toFixed(1)},
        ...p.city==='shared'&&{near:+(p.near/p.seconds).toFixed(1),near_full:+(p.whole/p.seconds).toFixed(1),online:Math.round(p.others/p.seconds)}})
    }
    parts.clear()
    kept=0
  }
  return {
    flush,
    input(){idle=0},
    district(at:typeof district){district=at},
    districts(){
      const list=[...spent].filter(([,t])=>t.walk+t.drive+t.ride>=.5)
        .map(([code,t])=>code+':'+four(t.walk)+':'+four(t.drive)+':'+four(t.ride)).join(' ')
      spent.clear()
      return list&&' '+list+' '
    },
    crowd(now?:number,online=0,full=0){
      city=now===undefined?'solo':'shared'
      near=now
      others=online
      whole=full
    },
    company:():Record<string,string|number>=>near===undefined?{city}:{city,near,near_full:whole,online:others},
    frame(dt:number,active:boolean,meters:number,mode:Mode,by?:string,quality?:string,now?:Effort){
      if(!active||dt<=0)return
      idle+=dt
      // Ignore suspended frames and discontinuities from spawning or changing places.
      if(dt>2)return
      const step=meters>0.0001&&meters<=8?meters:0
      if(step)idle=0
      if(idle>30)return
      if(!started){started=true;send('zp_started')}
      if(total<60&&(total+=dt)>=60)send('zp_active60')
      const preset=now?.preset
      const key=city+' '+(quality??'')+' '+(preset??'')
      let p=parts.get(key)
      if(!p)parts.set(key,p=fresh(city,quality,preset))
      p[mode]+=step
      p.seconds+=dt
      p.frames++
      p.near+=(near??0)*dt
      p.whole+=whole*dt
      p.others+=others*dt
      p.effort=now
      if(now){
        p.script+=now.script
        if(now.render!==undefined){
          p.render+=now.render
          p.draws+=now.draws??0
          p.tris+=now.tris??0
          p.drawn++
        }
      }
      if(district){
        if((looked+=dt)>=1){here=district();looked=0}
        let t=spent.get(here!)
        if(!t)spent.set(here!,t={walk:0,drive:0,ride:0})
        t[mode]+=dt
      }
      if(by)p.vehicles.set(by,(p.vehicles.get(by)??0)+dt)
      // An average hides stutter. Below 20 fps the car stops feeling connected to the wheel.
      if(dt>.05)p.slow+=dt
      if(dt>=.25)p.stutters++
      if(dt>p.worst)p.worst=dt
      if((kept+=dt)>=summaryPeriod)flush()
    }
  }
}

// What a visit tried and which controls it saw, each once: a share of visits, not a
// count of taps. Both lists are space-padded, so SQL finds a whole entry with
// LIKE '% weather:rain %'. Callers pass fixed names only. The pattern is a second guard:
// sentences, addresses and Cyrillic text do not fit it. The cap bounds one page load.
export function usageMeter(send:Send,where:()=>string=()=>''){
  const seen=new Set<string>()
  let tried:string[]=[],shown:string[]=[]
  const list=(names:string[])=>names.length?' '+names.join(' ')+' ':''
  return {
    used(feature:string,choice=''){
      const key=feature+':'+choice
      if(seen.size>=80||seen.has(key)||!/^[\w-]{1,24}:[\w-]{0,24}$/.test(key))return
      seen.add(key)
      tried.push(key)
    },
    shown(feature:string){shown.push(feature)},
    flush(){
      const districts=where()
      if(!tried.length&&!shown.length&&!districts)return
      send('zp_use',{used:list(tried),shown:list(shown),...districts&&{districts}})
      tried=[];shown=[]
    }
  }
}
