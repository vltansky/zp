import {slabPoint} from './courtPlan.ts'
import type {Point} from './types.ts'

// Street and school-lane axes are measured from the two outer corners of 6.
// Planting, trunk sizes and wire runs are estimates from the summer streetscape.
export const street=(u:number,d:number):Point=>[.7825*u+.6226*d,-174.12+.6226*u-.7825*d]
export const lane=(u:number,d:number):Point=>[-2.89+.624*u+.781*d,-114.88-.781*u+.624*d]
export const patriot=(u:number,d:number):Point=>[-48.43+.63786*u+.77015*d,-57.9-.77015*u+.63786*d]
export const clusters:[number,number,number,number,number][]=[]
for(const u of [-82,-69,-58,-38,-25,-13,-1.5,9.3,35.4,42,56,67,79,87,103,115,124]){
  clusters.push([...street(u,u< -10?6.66:5.6),14.8+Math.sin(u)*2.6,.6226,-.7825])
}
for(const u of [-86,-61,-38,-28,-17,-4,7,28,37,57,72,86]){
  clusters.push([...street(u,26.9+Math.cos(u)*.55),9.2+Math.sin(u)*2.54,-.6226,.7825])
}
for(const u of [-89,-78,-65,-51,-33,-21,-11,1,10,24,39,48,63,75,89,102,117,125]){
  clusters.push([...street(u,18.2+Math.sin(u)*.61),15.9+Math.cos(u)*2.9,-.6226,.7825])
}
for(const u of [-59,-48,-39,-25,-16,34,43]){
  clusters.push([...lane(u,6.94),12.1+Math.sin(u)*2.3,.781,.624])
}
// Several separate crowns occlude the central grilles and the pink repair
// in the July panorama. Keep trunks on the verge, clear of the pavement.
for(const [u,d,h,a] of [[13.4,4.61,10.1,-.54],[18.1,4.85,12.9,.63],[22.46,4.54,9.1,.33],[28.76,5.3,14.7,-.44]]){
  clusters.push([...street(u,d),h,a,-.85])
}
clusters.push([...lane(-.87,4.58),12.3,.781,.624])
clusters.push(
  [-6.18,-176.2,13.36,-.91,.11],[-10.24,-170.11,10.93,-.37,.33],[-14.71,-178.28,11.12,.06,-.12],[-9.54,-164.27,11.21,-.67,-.12],[-11.74,-167.55,11.62,-.81,-.22],
  [-16.87,-169.67,12.1,-.31,.65],[-22.94,-171.36,12.74,.94,.51],[-15.8,-148.6,14.7,.45,.78],[-10.7,-132.6,9.8,-.78,-.624],
  [-18.5,-155.7,10.7,-.56,.84],[-19,-112.4,14.3,.81,.2],[-37,-112,15.1,.2,-.9],
  [-35.6,-120.9,16.5,-.55,.2],[-20.6,-129.9,14,-.2,.8],[-14.7,-101.3,10.7,-.4,-.72],
  [-26.5,-167,16.6,.65,.7],[-9,-118.2,11.3,-.77,.18],[-40,-95,16,1,.2],
  [1.4,-96,13.6,-.8,.5],[21.1,-94.5,14.6,-.62,-.8],[11,-85.9,15.7,-.5,.8],
  [22,-77,12.8,-.5,-.8],[42,-101,13.2,-.7,.7],[62,-139,14.4,.1,-.9]
)
// Canopy estimates use WRI/Meta CHM v1 and v2, imagery dated 2018-10-06.
// Foliage is fitted to groups of high cells. The stem positions are inferred.
clusters.push(
  // Projected from the three trunk centres in the low courtyard shot.
  // Keep the second door spur clear on the inside of the trellis.
  [-1.78,-141,12.71,-.36,.41],[1.29,-146.08,11.65,-.46,.6],[2.9,-147.96,13.82,-.08,-.53],
  [-26, -146.24, 14.6, -0.58, -0.72],
  [-32.23, -139.05, 9.5, 0.79, -0.54],
  [-37.26, -132.32, 14.3, -0.45, 0.7]
)
// The listing places a mature tree to the left of the landing. The
// other two positions are estimates, kept clear of all three paths.
for(const [at,h] of [[2.04,10.35],[16.94,13.71],[32.77,9.8],[44,12]])clusters.push([...slabPoint(at,5.01),h,-.8,-.52])
clusters.push(
  [...patriot(15.27,2.81),8.45,-.2,.6],[...patriot(27.97,3.1),10.4,.67,.51],
  [...patriot(20.26,9.58),12.4,-.27,-.43],[...patriot(36.67,9.41),11.8,-.7,.28],
  [-69.56,-69.34,9.87,.25,.55],[-62.34,-61.91,8.62,-.51,.11],
  [-55.76,-89.57,8.83,-.52,.68],[-66.8,-92.62,10.5,-.52,-.24],
  [-37.67,-107.69,8.31,-.69,.52],[-46.17,-100.88,11.52,.65,-.17]
)
