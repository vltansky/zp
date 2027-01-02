// The last iOS 15 lacks the first two, and the start and the street use both.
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

// Safari before 17.4. The cards over the game and their keys ask it on every check.
function checkVisibility(this:Element,options:CheckVisibilityOptions={}){
  if(!this.getClientRects().length)return false
  if((options.visibilityProperty||options.checkVisibilityCSS)&&getComputedStyle(this).visibility!=='visible')return false
  if(options.opacityProperty||options.checkOpacity)
    for(let e:Element|null=this;e;e=e.parentElement)if(getComputedStyle(e).opacity==='0')return false
  return true
}
if(typeof Element!=='undefined'&&!Element.prototype.checkVisibility)Element.prototype.checkVisibility=checkVisibility
