// CPU counterpart of groundHash/groundNoise in surface.ts. The hash depends
// on shader precision, particularly on the negative side of the map.
const f=Math.fround
const fract=(n:number)=>n-Math.floor(n)
function hash(x:number,z:number){
  const a=fract(f(x*f(.1031))),b=fract(f(z*f(.1031)))
  const ax=f(a+f(33.33)),bz=f(b+f(33.33))
  const c=f(f(f(a*bz)+f(b*ax))+f(a*ax))
  return fract(f(f(f(a+c)+f(b+c))*f(a+c)))
}
const smooth=(v:number)=>v<=0?0:v>=1?1:v*v*(3-2*v)
function noise(x:number,z:number){
  const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v
}

// Match standingWater near the car. The CPU has no road wear texture:
// use the plain asphalt rim, with a soft margin for the deeper wheel ruts.
export function waterAt(x:number,z:number,pools:number){
  const basin=.44*noise(x*.23+11,z*.23+11)+.36*noise(x*.71+5,z*.71+5)+.2*noise(x*2.3,z*2.3)
  return smooth((basin-(.86-.3*pools)+.025)/.07)*smooth(pools*10)
}

export class RainDrive{
  // Front left, front right, rear left, rear right. A tyre keeps carrying
  // water after leaving a basin. Only the contact itself throws a splash.
  readonly water=new Float32Array(4)
  readonly film=new Float32Array(4)
  readonly credit=new Float32Array(4)
  private version=-1
  private model=-1
  private x=0
  private z=0
  detail=false
  sweep=0
  left=0
  right=0

  reset(){
    if(this.version===-1)return
    this.version=-1
    this.film.fill(0);this.water.fill(0);this.credit.fill(0)
    this.left=this.right=0
    this.detail=false
  }
  sample(x:number,z:number,yaw:number,grade:number,model:number,version:number,axles:readonly number[],
    pools:number,dt:number,detail:boolean){
    const distance=Math.hypot(x-this.x,z-this.z)
    if(this.version!==version||model!==this.model||distance>4.5)this.reset()
    this.version=version;this.model=model;this.x=x;this.z=z;this.detail=detail
    const u=Math.sin(yaw),v=-Math.cos(yaw)
    const level=smooth((.12-Math.abs(grade))/.09)
    const dry=Math.exp(-distance/4-dt*.65)
    for(let i=0;i<4;i++){
      const axle=i<2?axles[0]:-axles[1],side=i%2?axles[2]:-axles[2]
      const depth=level*waterAt(x+u*axle-v*side,z+v*axle+u*side,pools)
      if(depth>.3&&this.water[i]<=.3)this.credit[i]=1
      this.water[i]=depth
      this.film[i]=Math.max(depth,this.film[i]*dry)
    }
    this.left=Math.max(this.water[0],this.water[2])
    this.right=Math.max(this.water[1],this.water[3])
  }
}
