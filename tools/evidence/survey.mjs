// Pure geometry also runs inside the offline report. World axes are east and south.
const rad=Math.PI/180
export function bearing({heading,hfov,pitch=0,aspect=1},[u,v]){
  const k=Math.tan(hfov*rad/2),p=pitch*rad
  const forward=Math.cos(p)-(1-2*v)*k*Math.sin(p)/aspect
  return (heading+Math.atan2((2*u-1)*k,forward)/rad+360)%360
}

function intersect(rays){
  let xx=0,xz=0,zz=0,bx=0,bz=0
  for(const {x,z,heading} of rays){
    const c=Math.cos(heading*rad),s=Math.sin(heading*rad),b=c*x+s*z
    xx+=c*c;xz+=c*s;zz+=s*s;bx+=b*c;bz+=b*s
  }
  const det=xx*zz-xz*xz
  if(det<.0025*rays.length**2)return
  const x=(zz*bx-xz*bz)/det,z=(xx*bz-xz*bx)/det
  if(rays.every(r=>(x-r.x)*Math.sin(r.heading*rad)>(z-r.z)*Math.cos(r.heading*rad)))return [x,z]
}

export function solve(rays){
  // A second crop of one panorama must never supply a baseline or extra weight.
  const unique=[]
  for(const ray of rays)if(!unique.some(r=>Math.hypot(r.x-ray.x,r.z-ray.z)<.5))unique.push(ray)
  const count=unique.length
  if(count<2)return {count}
  const point=intersect(unique)
  if(!point)return {count}
  // Sensitivity to a one-degree pointing error, one observer at a time.
  let spread=0
  for(const ray of unique)for(const offset of [-1,1]){
    const shifted=intersect(unique.map(r=>r===ray?{...r,heading:r.heading+offset}:r))
    if(!shifted)return {count}
    spread=Math.max(spread,Math.hypot(point[0]-shifted[0],point[1]-shifted[1]))
  }
  return {count,point,spread}
}

function requireValue(ok,label){
  if(!ok)throw Error('Проверьте '+label)
}
const finite=Number.isFinite
const pair=p=>Array.isArray(p)&&p.length===2&&p.every(finite)
export function validate({title,views,objects}){
  requireValue(title&&views?.length&&objects?.length,'title, views, objects')
  const known=new Map()
  function unique(id,collection){
    requireValue(typeof id==='string'&&/^[a-z0-9][a-z0-9_-]*$/i.test(id)&&!collection.has(id),id)
  }
  for(const {pose:p,file,camera:c,source,date,rights,time} of views){
    unique(p.id,known)
    requireValue([p.x,p.z,p.yaw,p.pitch,p.fov,p.hour].every(finite)&&p.fov>0&&p.fov<180&&
      p.hour>=0&&p.hour<24&&[p.viewportWidth??1120,p.viewportHeight??680].every(n=>Number.isInteger(n)&&n>0&&n<=8192),p.id)
    requireValue(typeof file==='string'&&!file.startsWith('/')&&!file.includes('..')&&!file.includes('\\')&&
      /\.(jpe?g|png|webp)$/i.test(file)&&/^https?:\/\//.test(source)&&date&&rights&&
      (time===undefined||finite(time)&&time>=0),p.id+' source')
    if(c)requireValue([c.x,c.z,c.heading,c.hfov,c.pitch??0].every(finite)&&c.hfov>0&&c.hfov<180&&
      (!c.pitch||finite(c.aspect)&&c.aspect>0),p.id+' camera')
    known.set(p.id,c)
  }
  const ids=new Set()
  for(const {id,name,game,marks,confidence,note} of objects){
    unique(id,ids);ids.add(id)
    requireValue(name&&pair(game)&&marks?.length&&confidence&&note,id)
    const seen=new Set()
    for(const {view,uv} of marks){
      requireValue(known.has(view)&&!seen.has(view)&&(uv===null||
        known.get(view)&&pair(uv)&&uv.every(n=>n>=0&&n<=1)),id+' / '+view)
      seen.add(view)
    }
  }
}

export function checkShot(p,saved,actual){
  const close=(a,b)=>Math.abs(a-b)<.001
  requireValue(saved&&actual&&actual.free===true&&actual.lost===false&&
    ['id','x','z','yaw','pitch','fov','hour','viewportWidth','viewportHeight','weather','quality'].every(k=>saved[k]===p[k])&&
    ['x','z','yaw','pitch','fov'].every(k=>close(actual[k],p[k]))&&close(actual.eye,1.64),p.id+' pose')
}
