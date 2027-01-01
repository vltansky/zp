// Clearance in CSS px between the speed readout and the inner edge of the
// gauge arc. One evaluate writes each sample speed and measures before the
// next frame restores it. Glyph boxes come from canvas metrics, so corners of
// the digits count even where the ink is round. Negative means overlap.
const speedSamples=['0','48','112','188']
export function dialClearance(page){
  return page.evaluate(samples=>{
    const box=document.querySelector('#speed'),kmh=document.querySelector('#kmh'),label=box.querySelector('small')
    const svg=box.querySelector('svg').getBoundingClientRect(),m=Math.min(svg.width/160,svg.height/128)
    // viewBox 0 0 160 128, arc centre (80,80), nitro radius 58, stroke 4.
    const cx=svg.left+svg.width/2,cy=svg.top+(svg.height-128*m)/2+80*m,inner=56*m
    const ctx=document.createElement('canvas').getContext('2d')
    const glyph=e=>{
      const st=getComputedStyle(e),r=e.getBoundingClientRect()
      ctx.font=`${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;ctx.letterSpacing=st.letterSpacing
      const t=ctx.measureText(e.textContent),half=(r.height-t.fontBoundingBoxAscent-t.fontBoundingBoxDescent)/2
      const base=r.top+half+t.fontBoundingBoxAscent,left=r.left+(r.width-t.width)/2-t.actualBoundingBoxLeft
      return {l:left,r:left+t.actualBoundingBoxLeft+t.actualBoundingBoxRight,t:base-t.actualBoundingBoxAscent,b:base+t.actualBoundingBoxDescent}
    }
    // Only the upper corners can reach the arc; below the centre line the
    // arc is open.
    const clear=g=>Math.min(...[g.l,g.r].map(x=>inner-Math.hypot(x-cx,Math.min(g.t,cy)-cy)))
    const was=kmh.textContent,out={}
    for(const s of samples){
      kmh.textContent=s
      const k=glyph(kmh),l=glyph(label)
      out[s]={digits:+clear(k).toFixed(1),label:+clear(l).toFixed(1),gap:+(l.t-k.b).toFixed(1)}
    }
    kmh.textContent=was
    return out
  },speedSamples)
}
