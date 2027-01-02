// When each 60 ms packet of one speaker should sound. Packets come in bursts: the
// network, the speaker's page and this page each stall for hundreds of milliseconds.
// A stall in the middle of a word widens the cushion, quiet phrases narrow it again.
const shortest=.12,longest=.45
// Beyond this the talk would lag too far behind the picture.
const deepest=1.2
// Same bound as the microphone gate. It always closes on packets below it, so a
// queue that ran dry after a quiet packet is a pause, not a loss.
export const voiceGate=.006

export const voiceGaps=()=>({gaps:0,gap_ms:0,dropped:0,cushion_ms:0})
export function voiceQueue(stats=voiceGaps()){
  let cushion=shortest,end=0,quiet=true
  return {stats,
    get end(){return end},
    get cushion(){return cushion},
    // Returns the start time and speed, or nothing when the packet is not worth playing.
    place(now:number,duration:number,peak:number){
      const silent=peak<=voiceGate
      if(end<=now){
        // Whoever fell silent mid-word for seconds switched off or walked away.
        if(quiet||now-end>3)cushion=Math.max(shortest,cushion-.02)
        else{
          const gap=now-end
          stats.gaps++
          stats.gap_ms+=Math.round(gap*1000)
          cushion=Math.min(longest,Math.max(cushion+.04,Math.min(gap,1)*.6))
        }
        stats.cushion_ms=Math.max(stats.cushion_ms,Math.round(cushion*1000))
        end=now+cushion
      }
      const late=end-now-cushion
      // Silence is the free way to catch up after a burst. Then slightly faster speech.
      if(silent&&late>.12&&quiet)return
      if(late>deepest-cushion){stats.dropped++;return}
      quiet=silent
      const rate=late>.12?1.08:1,start=end
      end+=duration/rate
      return {start,rate}
    }
  }
}
