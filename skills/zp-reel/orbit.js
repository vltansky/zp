// Use --director with a shot containing anchor and data.radius in metres.
window.zpDirector={
  frame({cam,world},shot,index,t){
    if(!shot.data?.radius)return
    const [x,z]=shot.anchor,y=world.height(x,z)
    const angle=t*Math.PI/2,r=shot.data.radius
    cam.position.set(x+r*Math.sin(angle),y+16,z+r*Math.cos(angle))
    cam.lookAt(x,y+6,z)
  }
}
