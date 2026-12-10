'use strict';
// Serialize admission before the first await, including one-shot provider operations.
class SessionGate {
 constructor(blocked=()=>false){this.blocked=blocked;this.owner=null;this.generation=0;}
 async run(kind,fn){if(this.owner||this.blocked())throw Error('Finish the active voice session first.');const token={kind,generation:this.generation};this.owner=token;try{return await fn();}finally{if(this.owner===token)this.owner=null;}}
 cancelPending(){this.generation++;}
 check(){if(this.owner&&this.owner.generation!==this.generation)throw Error('Recording cancelled.');}
 get busy(){return !!this.owner;}
}
module.exports={SessionGate};
