// The ground worker flips the bitmap for direct GPU upload. Probes index
// rows by increasing world Z, as in the synchronous paint canvas.
export function installGroundMaskReader(){
  window.groundMaskPixels=image=>{
    const {width,height}=image
    if(!width||!height)throw Error('Ground mask was released before inspection')
    if(!(image instanceof ImageBitmap))return image.getContext('2d').getImageData(0,0,width,height).data
    // The streamed page owns the bitmap. Copy it without consuming or closing it.
    const ctx=new OffscreenCanvas(width,height).getContext('2d')
    ctx.setTransform(1,0,0,-1,0,height)
    ctx.drawImage(image,0,0)
    return ctx.getImageData(0,0,width,height).data
  }
}
