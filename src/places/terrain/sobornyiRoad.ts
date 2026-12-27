import type {Point,Road} from '../../types.ts'

// September 2015 walk, frames 68, 94 and 172. The photo shows the order
// of the markings, not survey distances. See docs/roads.md.
export function sobornyiSection(r:Road){
  if(r.name!=='Соборний проспект'&&r.name!=='проспект Соборний')return
  if(r.type==='residential')return
  if(r.id===163288101&&r.oneway&&r.lanes===3)return 'approach'
  if(r.id===213514945||r.id===160348224)return 'towers'
  if(r.id===839905245||r.id===23566460)return 'oldTown'
  return 'avenue'
}

// Limit the visibly worn paint to the medians identified in frames 68
// and 172. Both carriageways share a world-space ramp across tile seams.
export function avenuePaint(g:CanvasRenderingContext2D,section:ReturnType<typeof sobornyiSection>){
  if(section!=='oldTown'&&section!=='towers')return '#e2ffe2'
  const old=section==='oldTown'
  const ramp=old?g.createLinearGradient(4330,2883,4530,3127):g.createLinearGradient(112,-450,348,-258)
  const worn=old?'#84f784':'#b4fbb4'
  ramp.addColorStop(0,'#e2ffe2')
  ramp.addColorStop(.28,worn)
  ramp.addColorStop(.72,worn)
  ramp.addColorStop(1,'#e2ffe2')
  return ramp
}

// Local metres along the first straight, positive across to the driver's
// right. Two elongated A marks precede the climb. The short entry dashes
// turn solid between them. Clip the marking to its own road segment.
export function paintBusEntry(g:CanvasRenderingContext2D,r:Road,join:Point){
  const [a,b]=r.p
  if(!b)return
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  if(length<35)return
  g.save()
  g.translate(...a)
  g.rotate(Math.atan2(dz,dx))
  g.lineCap='butt'
  g.lineJoin='bevel'
  g.strokeStyle='#eeffee'
  g.lineWidth=.23
  const divider=r.w/6
  g.beginPath()
  g.moveTo(4,divider);g.lineTo(24,divider)
  g.setLineDash([1,1])
  g.stroke()
  g.setLineDash([])
  g.beginPath()
  // Meet the bisector of the bend used by the ordinary lane painter.
  const x=join[0]-a[0],z=join[1]-a[1]
  g.moveTo(24,divider);g.lineTo((x*dx+z*dz)/length,(z*dx-x*dz)/length)
  g.stroke()
  g.translate(0,r.w/3)
  g.lineWidth=.22
  for(const x of [17,31]){
    g.beginPath()
    g.moveTo(x-1.65,-.80);g.lineTo(x+1.65,0);g.lineTo(x-1.65,.80)
    g.moveTo(x-.78,-.59);g.lineTo(x-.78,.59)
    g.stroke()
  }
  g.restore()
}
