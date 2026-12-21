import assert from 'node:assert/strict'

// Review pairs must share a camera and lighting. Allow repeat captures of the same build to measure noise.
export function matchView(current,previous){
  assert.deepEqual(previous.settings,current.settings,'Incompatible camera, weather or quality')
  assert.ok(current.live.length===6&&previous.live.length===6&&
    current.live.every((n,i)=>Math.abs(n-previous.live[i])<1e-4),'Camera drift between captures')
}

// Fixed distance per sample keeps playback independent of capture and encoding time.
export function route(points,speed,seconds,fps){
  const frames=[]
  let i=0,start=0
  for(let frame=0;frame<seconds*fps;frame++){
    const distance=frame*speed/fps
    for(;;){
      assert.ok(i+1<points.length,'Route too short')
      const [x,z]=points[i],[a,b]=points[i+1],length=Math.hypot(a-x,b-z)
      if(distance<start+length){
        const t=(distance-start)/length
        frames.push({x:x+t*(a-x),z:z+t*(b-z),yaw:Math.atan2(a-x,z-b)})
        break
      }
      start+=length
      i++
    }
  }
  return frames
}

// Use the browser's PNG decoder. Count changed pixels separately from the
// amplified heatmap so highlighting faint differences cannot inflate the metric.
export function difference(a,b,out){
  if(!a.length||a.length%4||a.length!==b.length||a.length!==out.length)throw Error('Image size mismatch')
  let changed=0,sum=0
  for(let i=0;i<a.length;i+=4){
    let delta=0
    for(let c=i;c<i+3;c++){
      const d=Math.abs(a[c]-b[c])
      sum+=d
      delta=Math.max(delta,d)
    }
    if(delta>8)changed++
    out[i]=Math.min(255,delta*4)
    out[i+1]=Math.min(255,delta)
    out[i+2]=0
    out[i+3]=255
  }
  return {percent:400*changed/a.length,mean:sum*4/(3*a.length)}
}

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
export function report({sha256,baseline,records,movies}){
  const tile=(name,label)=>`<figure><a href="${name}.png"><img loading="lazy" src="${name}.png"></a><figcaption>${label}</figcaption></figure>`
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>ZP · Scene review</title>
<style>body{margin:4vw;background:#151819;color:#eee;font:16px/1.5 system-ui}main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}@media(min-width:851px){main:has(figure:nth-child(4):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:850px){main{grid-template-columns:1fr}}figure{margin:0}img,video{width:100%;display:block}a{color:#9cdada}figcaption,small{color:#becacc}h2{border-top:1px solid #555;padding-top:1em}video{max-width:720px}section{display:flex;flex-wrap:wrap;gap:16px}section figure{flex:1 1 320px}</style>
<h1>Zaporizhzhia · Scene review</h1><small>Build ${sha256.slice(0,12)} · ${baseline===sha256?'Same build · repeat capture':baseline?'Baseline '+baseline.slice(0,12):'Initial capture'} · <a href="manifest.json">Capture details</a></small>
${movies.length?`<h2>Sobornyi · Camera paths</h2><section>${movies.map(name=>`<figure><video controls muted loop src="${name}.mp4"></video><figcaption>${name} · 15 fps · frozen traffic</figcaption></figure>`).join('')}</section>`:''}
${records.map(({settings:s,check,source,credit,key,metrics,passes})=>`
<h2>${s.id} · ${new Date(s.hour*3600000).toISOString().slice(11,16)} · ${s.weather} · Q${s.quality}</h2>
<p><a href="${escape(source)}">${escape(credit)}</a> · ${escape(check)}</p>
<main>${metrics?tile(key+'-previous','Previous'):''}${tile(key,'Current')}
${metrics?tile(key+'-diff',`4× difference · ${metrics.percent.toFixed(2)}% over 8/255 · mean error ${metrics.mean.toFixed(2)}`):''}
${passes.map(pass=>tile(key+'-'+pass,pass)).join('')}</main>`).join('')}`
}
