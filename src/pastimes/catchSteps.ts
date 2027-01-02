type Step='shown'|'start'|'again'|'finish'|'new'|'lost'
/** How far a player got with the rod, each step once per load. Says nothing of where or what fish. */
export function catchSteps(used:(step:Step)=>void){
  const sent=new Set<Step>(),tell=(step:Step)=>{if(!sent.has(step)){sent.add(step);used(step)}}
  return {
    /** The action key offers a cast. Asked several times a second. */
    shown(){tell('shown')},
    cast(){tell(sent.has('start')?'again':'start')},
    /** A fish is out. The boot is not one. */
    landed(firstOfKind:boolean){tell('finish');if(firstOfKind)tell('new')},
    /** The line broke or the fish shook the hook out. */
    lost(){tell('lost')}
  }
}
