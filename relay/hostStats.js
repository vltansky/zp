// How steady the shared street is: one `zp_hosts` point a minute for each city
// with a host in it, never one per change. Columns are in docs/play-metrics.md.
const period=60000
// Before 2 January 2027 a host lost the street after this long without a new pose.
const oldLimit=3000
// A longer wait is a walk from one street to another.
const waited=10000
const empty=()=>({left:0,unable:0,silent:0,met:0,kept:0,hosted:0,followed:0,gaps:0,gap:0,worst:0})

export class HostStats{
  sums=empty()
  since=undefined
  at=undefined
  // After every choice. `hosts` are the ones with followers before it, with the
  // reason if they lost the street.
  choice(peers,lost,now){
    const s=this.sums,step=this.at===undefined?0:Math.min(now-this.at,2000)
    this.at=now
    this.since??=now
    for(const reason of lost)s[reason]++
    for(const p of peers)if(p.host===p){
      s.hosted+=step
      const still=now-p.sample>=oldLimit
      if(still&&!p.standing)s.kept++
      p.standing=still
    }else{
      if(p.host)s.followed+=step
      p.standing=false
    }
  }
  // A snapshot reached a follower: how long its street had waited if the host is
  // new. Names, not peers, or everyone who left would stay in memory.
  shown(p,from,now){
    if(p.shownBy&&p.shownBy!==from&&now-p.shownAt<waited){
      const gap=now-p.shownAt,s=this.sums
      s.gaps++;s.gap+=gap;s.worst=Math.max(s.worst,gap)
    }
    p.shownBy=from;p.shownAt=now
  }
  flush(env,city,now,force=false){
    if(this.since===undefined||!force&&now-this.since<period)return
    const s=this.sums
    if(s.hosted||s.left)try{
      env?.ZP_EVENTS?.writeDataPoint({indexes:['zp_hosts'],blobs:[String(city)],doubles:[
        s.left,s.unable,s.silent,s.met,s.kept,Math.round(s.hosted/1000),Math.round(s.followed/1000),s.gaps,s.gap,s.worst]})
    }catch{/* Statistics only. */}
    this.sums=empty()
    this.since=force?undefined:now
    if(force)this.at=undefined
  }
}
