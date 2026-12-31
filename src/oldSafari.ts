// The last iOS 15 lacks these two, and the start and the street use both.
// Import this first in every page entry, before a module can call them.
if(typeof AbortSignal!=='undefined'&&!AbortSignal.timeout)AbortSignal.timeout=ms=>{
  const controller=new AbortController()
  setTimeout(()=>controller.abort(new DOMException('Timed out','TimeoutError')),ms)
  return controller.signal
}

// The game only draws corners of one radius.
function roundRect(this:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,radius:number){
  // An oversized radius shrinks to half the side, as in the native call.
  const r=Math.min(radius,w/2,h/2)
  this.moveTo(x+r,y)
  this.arcTo(x+w,y,x+w,y+h,r)
  this.arcTo(x+w,y+h,x,y+h,r)
  this.arcTo(x,y+h,x,y,r)
  this.arcTo(x,y,x+w,y,r)
  this.closePath()
}
if(typeof CanvasRenderingContext2D!=='undefined'&&!CanvasRenderingContext2D.prototype.roundRect)
  CanvasRenderingContext2D.prototype.roundRect=roundRect as CanvasRenderingContext2D['roundRect']
