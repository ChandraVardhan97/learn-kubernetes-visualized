import {useState} from 'react';
import {authorize,bindVolume,endpoints,operatorPlan,schedule} from '../lib/simulations';
import type {Frame} from '../lib/scene-types';
import ClusterPicture from './ClusterPicture';
import CodeBlock from './CodeBlock';
export type ExperimentKind='scheduling'|'endpoints'|'storage'|'authorization'|'operator';
export default function MechanismExperiment({kind}:{kind:ExperimentKind}){
 const [value,setValue]=useState(1),[flag,setFlag]=useState(false),[second,setSecond]=useState(false);
 let frame:Frame;let code='';let controls;
 if(kind==='scheduling'){
  const result=schedule({request:value,limit:4,requiresGPU:flag},[{id:'worker-a',available:2,gpu:false},{id:'worker-b',available:1,gpu:true}]);
  frame={title:result.node?`The Pod goes to ${result.node}`:'The Pod stays Pending',narration:`${result.node?'This node has enough free CPU':'No node has everything that the Pod asks for'}${result.node&&flag?' and the right label':''}. Free means: not promised to another Pod. How busy the node really is does not matter here. If several nodes fit, Kubernetes also gives them points. This example takes the first one.`,nodes:[{id:'pod',label:'Your Pod',detail:`${value} CPU${flag?' and a GPU node':''}`,type:'pod',state:'active'},{id:'a',label:'worker-a',detail:'2 CPU free, no GPU',type:'node',state:result.node==='worker-a'?'ready':'idle'},{id:'b',label:'worker-b',detail:'1 CPU free, GPU label',type:'node',state:result.node==='worker-b'?'ready':'idle'}],edges:result.node?[{from:'pod',to:result.node==='worker-b'?'b':'a',label:'fits',state:'active'}]:[{from:'pod',to:'a',label:flag?'no GPU label':'not enough CPU',state:'blocked'},{from:'pod',to:'b',label:'not enough CPU',state:'blocked'}]};
  controls=<><label>The Pod asks for this much CPU: {value}<input aria-label="CPU request" type="range" min="1" max="4" value={value} onChange={e=>setValue(+e.target.value)}/></label><label className="check-control"><input type="checkbox" checked={flag} onChange={e=>setFlag(e.target.checked)}/>It must run on a node with the GPU label</label></>;
  code=`# Part of a Pod. The nodes in this example have a label for their GPU.
spec:
${flag?'  nodeSelector:\n    accelerator: gpu\n':''}  containers:
    - name: web
      image: nginx:1.28.0-alpine
      resources:
        requests:
          cpu: "${value}"
        limits:
          cpu: "4"
# The label only chooses the node. To get a GPU, a Pod has to ask for one.`;
 }else if(kind==='endpoints'){
  const chosen=flag?'api':'web';const ready=endpoints(chosen,[{id:'web-a',app:'web',ready:!second},{id:'web-b',app:'web',ready:true},{id:'api-a',app:'api',ready:true}]);
  frame={title:`${ready.length} Pod${ready.length===1?'':'s'} behind the Service`,narration:`A Pod gets requests if it has the label app=${chosen} and is ready. Now that is ${ready.join(' and ')}. A Pod that is not ready keeps running, it only gets no requests.`,nodes:[{id:'service',label:'Service',detail:`looks for app=${chosen}`,type:'service',state:'active'},...['web-a','web-b','api-a'].map(id=>({id,label:id,detail:id==='web-a'&&second?'Running, not ready':`app=${id.startsWith('web')?'web':'api'}`,type:'pod' as const,state:ready.includes(id)?'ready' as const:'idle' as const}))],edges:ready.map(id=>({from:'service',to:id,label:'requests',state:'active' as const}))};
  controls=<><label className="check-control"><input type="checkbox" checked={flag} onChange={e=>setFlag(e.target.checked)}/>The Service looks for app=api instead of app=web</label><label className="check-control"><input type="checkbox" checked={second} onChange={e=>setSecond(e.target.checked)}/>web-a is not ready</label></>;
  code=`spec:\n  selector:\n    app: ${chosen}\n# These Pods get requests: ${ready.join(', ')}`;
 }else if(kind==='storage'){
  const storageClass=flag?'archive':'fast';const result=bindVolume({size:value,storageClass},[{id:'volume-a',size:3,storageClass:'fast',bound:second}]);
  frame={title:result?'The claim gets the volume':'The claim stays Pending',narration:result?'The volume is big enough, has the right class, and nobody else has it. In a real cluster, the access mode and the node have to fit too.':'The only volume does not fit. In most clusters, a provisioner would now make a new one. In this example there is none.',nodes:[{id:'claim',label:'Claim',detail:`${value} Gi, ${storageClass}`,type:'object',state:'active'},{id:'volume',label:'volume-a',detail:`3 Gi, fast, ${second?'taken':'free'}`,type:'storage',state:result?'ready':'warning'}],edges:[{from:'claim',to:'volume',label:result?'belongs to':'does not fit',state:result?'active':'blocked'}]};
  controls=<><label>The claim asks for: {value} Gi<input aria-label="Requested storage Gi" type="range" min="1" max="5" value={value} onChange={e=>setValue(+e.target.value)}/></label><label className="check-control"><input type="checkbox" checked={flag} onChange={e=>setFlag(e.target.checked)}/>It asks for the class archive</label><label className="check-control"><input type="checkbox" checked={second} onChange={e=>setSecond(e.target.checked)}/>The volume belongs to another claim</label></>;
  code=`spec:\n  storageClassName: ${storageClass}\n  resources:\n    requests:\n      storage: ${value}Gi`;
 }else if(kind==='authorization'){
  const result=authorize({authenticated:!flag,allowed:value===1,admitted:!second});
  frame={title:{Accepted:'Let in',Unauthenticated:'Stopped at the first check',Forbidden:'Stopped at the second check','Rejected by admission':'Stopped at the third check'}[result],narration:result==='Accepted'?'All three checks said yes, so the API server saves the change.':'One no is enough. The checks after it are not even asked.',nodes:[{id:'identity',label:'Who are you?',detail:flag?'Nobody we know':'Asha',type:'actor',state:flag?'failed':'ready'},{id:'rbac',label:'May you do this?',detail:flag?'Not asked':value===1?'Yes, says RBAC':'No, says RBAC',type:'control',state:flag?'idle':value===1?'ready':'failed'},{id:'admission',label:'Is it allowed here?',detail:flag||value!==1?'Not asked':second?'No, against the rules':'Yes',type:'control',state:flag||value!==1?'idle':second?'failed':'ready'}],edges:[{from:'identity',to:'rbac',state:flag?'blocked':'active'},...(flag?[]:[{from:'rbac',to:'admission',state:value!==1?'blocked' as const:'active' as const}])]};
  controls=<><label className="check-control"><input type="checkbox" checked={flag} onChange={e=>setFlag(e.target.checked)}/>The certificate is not valid</label><label className="check-control"><input type="checkbox" checked={value!==1} onChange={e=>setValue(e.target.checked?2:1)}/>No role allows this</label><label className="check-control"><input type="checkbox" checked={second} onChange={e=>setSecond(e.target.checked)}/>The object is against a rule of the cluster</label></>;
  code=`# Result: ${result}\n# 1. Authentication: who are you?\n# 2. Authorization: may you do this?\n# 3. Admission: is this object allowed here?\n#    Only for changes, not for reading.`;
 }else{
  const observed=flag?2:value;const result=operatorPlan(value,observed);
  frame={title:result.action==='observe'?'Nothing to do':`${result.action==='create'?'Add':'Remove'} ${result.delta} ${result.delta===1?'copy':'copies'}`,narration:result.action==='observe'?'The WebApp and the Deployment say the same number. The operator can look as often as it wants, and nothing changes.':'The operator corrects the number in the Deployment. It does not make any Pods itself. That is the work of the Deployment and its ReplicaSet.',nodes:[{id:'cr',label:'WebApp',detail:`Wants ${value}`,type:'object',state:'active'},{id:'controller',label:'Operator',detail:result.action==='observe'?'All is well':'Corrects the number',type:'control',state:result.action==='observe'?'ready':'active'},{id:'children',label:'Deployment',detail:`Says ${observed}`,type:'object',state:observed===value?'ready':'warning'}],edges:[{from:'cr',to:'controller',label:'is read by',state:'active'},{from:'controller',to:'children',label:result.action==='observe'?'checks':'corrects',state:'active'}]};
  controls=<><label>The WebApp wants this many copies: {value}<input aria-label="Operator desired replicas" type="range" min="1" max="5" value={value} onChange={e=>setValue(+e.target.value)}/></label><label className="check-control"><input type="checkbox" checked={flag} onChange={e=>setFlag(e.target.checked)}/>Somebody has set the Deployment to 2</label></>;
  code=`apiVersion: labs.kv.example/v1alpha1\nkind: WebApp\nmetadata:\n  name: example\n  namespace: kv-lab\nspec:\n  replicas: ${value}\n  message: Hello from the control loop\n# The operator writes ${value} into the Deployment.`;
 }
 return <details className="mechanism-experiment"><summary>Try it yourself</summary><div className="experiment-controls">{controls}</div><div className="experiment-picture"><ClusterPicture frames={[frame]} step={0}/></div><div className="scene-narration" aria-live="polite"><strong>{frame.title}</strong><p>{frame.narration}</p></div><CodeBlock code={code}/></details>;
}
