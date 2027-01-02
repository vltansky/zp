import * as T from 'three'

function label(name:string,home:boolean){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=48
  const g=canvas.getContext('2d')!
  g.font='600 30px sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.lineJoin='round'
  g.strokeStyle='#000b';g.strokeText(name,128,25,248);g.fillStyle=home?'#ffb37a':'#b9d4ff';g.fillText(name,128,25,248)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  sprite.scale.set(2.1,.39,1)
  return sprite
}

/** Names over the heads of the people in a match; bots have none. Places below `side` are the first team. */
export function nameTags(group:T.Group,side:number){
  const tags=new Map<number,{who:string,sprite:T.Sprite}>()
  const drop=({sprite}:{sprite:T.Sprite})=>{group.remove(sprite);sprite.material.map?.dispose();sprite.material.dispose()}
  return {
    show(men:readonly {u:number,v:number}[],people:readonly [number,string][],name:(name:string)=>string){
      for(const [i,tag] of tags)if(!people.some(([j,who])=>i===j&&who===tag.who)){drop(tag);tags.delete(i)}
      for(const [i,who] of people){
        let tag=tags.get(i)
        if(!tag){tags.set(i,tag={who,sprite:label(name(who),i<side)});group.add(tag.sprite)}
        tag.sprite.position.set(men[i].u,2.25,men[i].v)
      }
    },
    dispose(){for(const tag of tags.values())drop(tag);tags.clear()}
  }
}
