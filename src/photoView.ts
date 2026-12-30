import type {Look} from './photoLook.ts'

export type PhotoView={
  x:number;y:number;z:number;yaw:number;pitch:number;roll:number;fov:number
  hour:number;weather:string;look:Look
}

export function viewPath(v:PhotoView,winter:boolean){
  const {light,contrast,colour,warmth}=v.look
  const values=[v.x,v.y,v.z,v.yaw,v.pitch,v.roll,v.fov,v.hour,light,contrast,colour,warmth]
  return '?season='+(winter?'winter':'summer')+'#photo/'+v.weather+'/'+values.map(n=>+n.toFixed(6)).join('/')
}

export function parseView(hash:string,bounds:readonly number[]):PhotoView|undefined{
  const [prefix,weather,...parts]=hash.split('/')
  if(prefix!=='photo'||!['Clear','Overcast','Rain','Storm','Mist'].includes(weather)||
    parts.length!==12||parts.some(s=>!/^-?\d{1,8}(?:\.\d{1,6})?$/.test(s)))return
  const [x,y,z,yaw,pitch,roll,fov,hour,light,contrast,colour,warmth]=parts.map(Number)
  const [left,top,right,bottom]=bounds
  if(x<left||x>right||z<top||z>bottom||Math.abs(y)>1000||
    Math.abs(pitch)>1.54||Math.abs(roll)>.786||fov<8||fov>95||hour<0||hour>24||
    [light,contrast,colour,warmth].some(n=>Math.abs(n)>100))return
  return {x,y,z,yaw,pitch,roll,fov,hour,weather,look:{light,contrast,colour,warmth}}
}
