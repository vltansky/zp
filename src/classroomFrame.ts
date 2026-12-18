import type {Face} from './masonry.ts'

// Painted transoms at Alef follow the same three lights as atlas cells
// 1, 4, 7 and 10. The crossbar is brighter than the weathered reveals.
export function classroomFrame(f:Face,x:number,y:number,w:number,h:number,fine:boolean){
  if(!fine){
    f.box(x,y-.038,w+.12,.07,.17,.18,0xbab8ac)
    f.panel(x,y+h-.022,w+.068,.071,.059,0x706b60)
  }
  f.panel(x,y-.118,w+.12,.075,.052,0x8a8679,f.batches.plain,3,1.35)
  f.panel(x,y+h*.717,w-.08,.046,.068,0xe6e2d6)
  for(const side of [-1,1]){
    f.panel(x+side*w*.134,y+.045,.049,h-.09,.071,0xdddcd1)
  }
}
