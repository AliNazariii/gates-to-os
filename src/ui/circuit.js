import {circuits,evaluate,truthTable,defineCircuit} from '../machine/logic.js';
import {sequentialParts,SequentialLab} from '../machine/sequential.js';
import {esc,bin,button,option,panelHead} from './shared.js';
const w=(id,inputs)=>({id,type:'NAND',inputs});
const patchPins={a:'a',b:'b',c:'left.out',d:'left.out',out:'right.out'};
function buildPatch(p){
  return defineCircuit('PATCH',{a:1,b:1},{out:1},[w('left',{a:p.a,b:p.b}),w('right',{a:p.c,b:p.d})],{out:p.out},'Connect two NAND instances. Choose each input wire and the output tap.');
}
buildPatch(patchPins);
export const lab={name:'NAND',inputs:{a:1,b:0},stack:[],seq:null,address:0,data:1,enable:true,load:false,events:[],patch:{...patchPins},error:'',cache:new Map()};
export function selectCircuit(name,inputs,nested=false){
  if(nested)lab.stack.push({name:lab.name,inputs:{...lab.inputs}});else lab.stack=[];
  lab.name=name;lab.error='';lab.events=[];lab.address=0;lab.data=1;
  lab.seq=sequentialParts[name]?new SequentialLab(name):null;
  lab.inputs=inputs??Object.fromEntries(Object.keys(circuits[name]?.inputs??{}).map(k=>[k,0]));
}
export function parentCircuit(){const previous=lab.stack.pop();if(!previous)return;const stack=lab.stack;selectCircuit(previous.name,previous.inputs);lab.stack=stack;}
export function patchWire(pin,value){
  const next={...lab.patch,[pin]:value},previous=circuits.PATCH;
  delete circuits.PATCH;
  try{buildPatch(next);lab.patch=next;lab.error='';lab.cache.delete('PATCH');}
  catch(e){circuits.PATCH=previous;lab.error=e.message;}
}
function refs(r){return typeof r==='string'?[r]:Array.isArray(r)?r.flatMap(refs):r&&typeof r==='object'?refs(r.bus):[];}
function graph(c,result){
  const levels=new Map(),edges=[],slots=new Map(),positions=new Map(),values=new Map();
  function node(id,title,detail,level,type,child){
    const row=slots.get(level)??0;slots.set(level,row+1);levels.set(id,level);
    positions.set(id,{x:20+level*180,y:22+row*75,title,detail,type,child});
  }
  for(const [key,val] of Object.entries(lab.inputs)){node(key,key.toUpperCase(),String(val),0,'input');values.set(key,val);}
  function connect(ref,to,port){
    for(const source of new Set(refs(ref))){
      edges.push({from:source.split('.')[0],to,port,active:values.get(source)>0});
    }
  }
  for(const n of result.nodes){
    const depth=1+Math.max(0,...Object.values(n.inputs).flatMap(refs).map(r=>levels.get(r.split('.')[0])??0));
    node(n.id,n.type,n.id+' · '+Object.values(n.outputs).join(' / '),depth,'gate',n.id);
    for(const [pin,v] of Object.entries(n.outputs))values.set(n.id+'.'+pin,v);
    for(const [pin,ref] of Object.entries(n.inputs))connect(ref,n.id,pin);
  }
  if(c.name==='NAND'){
    node('primitive','NAND','¬(a ∧ b)',1,'gate');connect('a','primitive','a');connect('b','primitive','b');values.set('primitive',result.outputs.out);
  }
  const last=Math.max(...levels.values())+1;
  for(const [pin,v] of Object.entries(result.outputs)){const id='output:'+pin;node(id,pin.toUpperCase(),String(v),last,'output');connect(c.name==='NAND'?'primitive':c.connections[pin],id,pin);}
  const width=last*180+178,height=Math.max(150,Math.max(...slots.values())*75+20);
  const paths=edges.map((e,i)=>{
    const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b)return '';
    const x=a.x+125,y=a.y+24,ey=b.y+18+(i%3)*6,mid=x+(b.x-x)/2;
    return '<path d="M'+x+' '+y+' H'+mid+' V'+ey+' H'+b.x+'" stroke="'+(e.active?'#168263':'#acb8ae')+'" stroke-width="'+(e.active?2.5:1.5)+'" fill="none"><title>'+esc(e.from+' → '+e.to+'.'+e.port)+'</title></path>';
  }).join('');
  const boxes=[...positions.entries()].map(([key,n])=>'<g transform="translate('+n.x+' '+n.y+')" '+(n.child?'role="button" tabindex="0" aria-label="Inspect '+esc(n.child)+'" data-child="'+esc(n.child)+'"':'')+'><rect width="125" height="48" rx="6" fill="'+(n.type==='gate'?'#e4f2e8':'#fbfcf8')+'" stroke="#748d7e"/><text x="12" y="21" class="gate-title">'+esc(n.title)+'</text><text x="12" y="37" class="gate-detail">'+esc(n.detail)+'</text></g>').join('');
  return '<div class="circuit-scroll grid-paper"><svg role="group" aria-label="Circuit wiring" viewBox="0 0 '+width+' '+height+'" style="min-width:'+Math.min(5000,width*.77)+'px;max-height:640px">'+paths+boxes+'</svg></div>';
}
export function drill(id){const n=evaluate(lab.name,lab.inputs,true).nodes.find(n=>n.id===id);if(n)selectCircuit(n.type,n.values,true);}
function sequential(){
  const bank=lab.seq.bank;
  return '<div class="panel">'+panelHead(lab.name+' · clock bench','edge')+'<div class="pad fields"><label>Address <input id="seqAddress" type="number" min="0" max="'+(bank.cells.length-1)+'" value="'+lab.address+'"></label><label>Data bus <input id="seqData" type="number" min="0" max="'+bank.mask+'" value="'+lab.data+'"></label><label><input id="seqEnable" type="checkbox" '+(lab.enable?'checked':'')+'> Write enable</label>'+(['COUNTER','PC'].includes(lab.name)?'<label><input id="seqLoad" type="checkbox" '+(lab.load?'checked':'')+'> Load data</label>':'')+button('clock','Clock '+(bank.clock?'low':'high'),'edge','primary')+'</div><div class="seq-grid">'+Array.from(bank.cells,(v,i)=>'<div class="reg '+(i===lab.address?'selected':'')+'"><small>Q['+i+']</small><strong>'+v+'</strong><code>'+bin(v,bank.width)+'</code></div>').join('')+'</div><p class="pad muted">CLK '+bank.clock+' · '+(lab.name==='ROM'?'ROM contains four fixed words.':'A rising edge samples D. Falling and held levels preserve Q.')+'</p></div><div class="panel">'+panelHead('Edge history','clock')+'<div class="pad">'+(lab.events.map(e=>'<p class="mono">'+esc(e)+'</p>').join('')||'Pulse the clock to capture a transition.')+'</div></div>';
}
export function clock(){const b=lab.seq.bank;const e=lab.seq.edge(1-b.clock,lab.address,lab.data,lab.enable,lab.load);lab.events.unshift((e.rising?'Rising':'Falling')+' · Q['+e.address+'] '+e.before+' → '+e.after+' · D '+e.data+' · EN '+e.enable);lab.events.length=Math.min(lab.events.length,10);}
export function labPanel(){
  const names=[...Object.keys(circuits),...Object.keys(sequentialParts)];
  const picker='<div class="toolbar"><label>Component <select id="circuitName">'+names.map(n=>option(n,n,lab.name)).join('')+'</select></label>'+(lab.stack.length?button('parent','Up to '+lab.stack.at(-1).name,'layers'):'')+'</div>';
  if(lab.seq)return picker+sequential();
  const c=circuits[lab.name], result=evaluate(c.name,lab.inputs,true);
  if(!lab.cache.has(c.name))lab.cache.set(c.name,truthTable(c.name,8));
  const table=Object.entries(c.inputs).reduce((n,[,w])=>n+w,0)<=3?'Truth table':'Representative vectors';
  const columns=[...Object.keys(c.inputs),...Object.keys(c.outputs)];
  const inputs=Object.entries(c.inputs).map(([pin,width])=>'<label class="pin">'+esc(pin.toUpperCase())+(width===1?'<button data-pin="'+pin+'" aria-label="Toggle '+pin+'" aria-pressed="'+Boolean(lab.inputs[pin])+'" class="bit bit-'+lab.inputs[pin]+'">'+lab.inputs[pin]+'</button>':'<input data-bus="'+pin+'" type="number" min="0" max="'+(2**width-1)+'" value="'+lab.inputs[pin]+'">')+'</label>').join('');
  const patch=c.name==='PATCH'?'<div class="pad fields">'+Object.entries(lab.patch).map(([pin,ref],i)=>'<label>'+['Left A','Left B','Right A','Right B','Output'][i]+' <select data-patch="'+pin+'">'+['a','b','left.out','right.out'].map(s=>option(s,s,ref)).join('')+'</select></label>').join('')+'</div>':'';
  return picker+'<div class="panel">'+panelHead(c.name+' circuit','circuit','<span class="tag">'+result.nodes.length+' instances</span>')+'<p class="pad intro">'+esc(c.description)+'</p>'+patch+(lab.error?'<p role="alert">'+esc(lab.error)+'</p>':'')+graph(c,result)+'<div class="pinbar">'+inputs+'<span class="divider"></span>'+Object.entries(result.outputs).map(([pin,v])=>'<span class="pin">'+pin.toUpperCase()+' <strong>'+v+'</strong></span>').join('')+'</div></div><div class="two-col"><div class="panel">'+panelHead(table,'layers')+'<div class="scroll"><table><thead><tr>'+columns.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+lab.cache.get(c.name).map(({inputs,outputs})=>'<tr class="'+(Object.keys(inputs).every(k=>inputs[k]===lab.inputs[k])?'current':'')+'">'+columns.map(k=>'<td>'+esc(inputs[k]??outputs[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></div><div class="panel">'+panelHead('Signal trace','trace')+'<div class="pad">'+(result.nodes.map(n=>'<button class="child" data-child="'+n.id+'"><b>'+n.id+'</b><span>'+n.type+' · '+Object.values(n.outputs).join(' / ')+'</span></button>').join('')||'<p>'+ (c.name==='NAND'?'The NAND primitive is the lowest layer.':'Output lanes connect directly to input wires.')+'</p>')+'</div></div></div>';
}

