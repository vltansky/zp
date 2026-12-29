// One view shared by the loading pictures, their zoom and the first live camera.
// Height above the lane in metres, tilts from vertical in radians. `shift` puts
// the car below the middle, as a share of half the picture. The live camera looks
// down more steeply, so that the first city frame has no unloaded horizon.
export const arrivalFraming={height:160,tilt:1.05,shift:.5,cityTilt:.86,streetTilt:.5,lens:2,zoom:1.467}
