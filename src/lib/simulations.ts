export interface Pod {id:string;ready:boolean}
export function reconcile(desired:number,pods:Pod[],serial:number) {
 const kept=pods.slice(0,Math.max(0,desired));
 const created=Array.from({length:Math.max(0,desired-kept.length)},(_,i)=>`pod-${serial+i}`);
 return {owner:'ReplicaSet' as const,created,pods:[...kept,...created.map(id=>({id,ready:false}))]};
}
export function schedule(pod:{request:number;limit:number;requiresGPU:boolean},nodes:{id:string;available:number;gpu:boolean}[]) {
 const candidates=nodes.filter(n=>n.available>=pod.request&&(!pod.requiresGPU||n.gpu));
 return {node:candidates[0]?.id??null,reason:candidates.length?'Fits requested resources and constraints':'Pending: no node satisfies the request and constraints'};
}
export const endpoints=(selector:string,pods:{id:string;app:string;ready:boolean}[])=>pods.filter(p=>p.app===selector&&p.ready).map(p=>p.id);
export function authorize(request:{authenticated:boolean;allowed:boolean;admitted:boolean}) {
 return !request.authenticated?'Unauthenticated':!request.allowed?'Forbidden':!request.admitted?'Rejected by admission':'Accepted';
}
export const bindVolume=(claim:{size:number;storageClass:string},volumes:{id:string;size:number;storageClass:string;bound:boolean}[])=>volumes.find(v=>!v.bound&&v.storageClass===claim.storageClass&&v.size>=claim.size)?.id??null;
export function operatorPlan(desired:number,observed:number) {
 return {action:desired===observed?'observe':desired>observed?'create':'delete',delta:Math.abs(desired-observed)};
}

export interface BatchGuest {start:number;end:number}
/** Each guest needs one step for each token. With static batching, new guests wait until everybody in the batch has finished. */
export function batching(tokens:number[],places:number,continuous:boolean) {
 const free:number[]=Array(places).fill(0);
 const guests:BatchGuest[]=[];
 if(continuous) {
  for(const count of tokens){const place=free.indexOf(Math.min(...free));const start=free[place];free[place]=start+count;guests.push({start,end:start+count});}
 } else {
  let start=0;
  for(let first=0;first<tokens.length;first+=places){const batch=tokens.slice(first,first+places);guests.push(...batch.map(count=>({start,end:start+count})));start+=Math.max(...batch);}
 }
 const steps=Math.max(...guests.map(guest=>guest.end));
 return {guests,steps,wait:guests.reduce((sum,guest)=>sum+guest.start,0)/guests.length,used:tokens.reduce((sum,count)=>sum+count,0)/(steps*places)};
}

export interface ServedModel {weights:number;cachePerToken:number}
/** Sizes in GB, the cache in bytes per token. The engine takes a share of the GPU for the model, and needs some of it to calculate. */
export function fit(model:ServedModel,bits:number,gpu:number,tokens:number,share=.92,work=1) {
 const weights=model.weights*bits/16;
 const cache=Math.max(0,gpu*share-work-weights);
 return {weights,cache,fits:gpu*share-work>=weights,guests:Math.floor(cache*1e9/(model.cachePerToken*tokens))};
}
