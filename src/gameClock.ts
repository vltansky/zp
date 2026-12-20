// One game minute passes every 20 real seconds: three times real time, so a
// full day takes eight hours of play and a session drifts about an hour.
export const realSecondsPerGameMinute=20

// Accumulates running real time and returns the next whole-minute hour once
// a game minute has passed, or undefined. Hours stay on the minute grid the
// settings slider uses, and wrap at midnight.
export function gameClock(rate=realSecondsPerGameMinute){
  let carry=0
  return {
    tick(dt:number,hour:number){
      carry+=dt
      const minutes=Math.floor(carry/rate)
      if(minutes<1)return
      carry-=minutes*rate
      return (Math.round(hour*60)+minutes)%1440/60
    },
    // A manual time choice starts a fresh minute.
    reset(){carry=0},
  }
}
