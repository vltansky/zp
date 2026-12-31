// Physics advances at most 100 ms per picture, so a host that freezes or draws
// slower than that runs the whole street in slow motion for its followers.
// It stops offering to lead after losing this much street time, and rests long
// enough that the lead does not bounce between two struggling phones.
const step=100,window=20000,most=1500,rest=60000
// A longer gap is a hidden tab. The relay has replaced that host already.
const away=5000

export function hostPace(){
  let last:number|undefined,lost=0,until=-Infinity
  return {
    frame(now:number){
      const gap=last===undefined?0:now-last
      last=now
      if(gap>away){lost=0;return}
      lost=lost*Math.exp(-gap/window)+Math.max(0,gap-step)
      if(lost>most){lost=0;until=now+rest}
    },
    fit:(now:number)=>now>=until
  }
}
