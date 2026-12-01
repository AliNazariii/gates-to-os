import {CPU} from '../machine/cpu.js';
import {assemble} from '../machine/assembler.js';
import {compile} from '../language/compiler.js';
import {circuits,evaluate} from '../machine/logic.js';
import {circuitFor} from '../machine/alu.js';
import {hex} from '../machine/isa.js';
import {programs,fetchSource,monitorSource} from '../../examples/catalog.js';
import {lessons} from './lessons.js';
import {lab,labPanel,selectCircuit,parentCircuit,patchWire,drill,clock} from './circuit.js';
import {esc,bin,icon,button,panelHead,syntax,option} from './shared.js';
import {current,status,tracePage,idePage,computerPage,registers} from './workspace.js';
const views={
  trace:['Trace explorer','trace','Follow one source statement through the processor, down to its logic gates.'],
  circuit:['Circuit laboratory','circuit','Change an input, follow its wires and open a component to see how it works.'],
  cpu:['Architecture explorer','cpu','Inspect the datapath and advance the machine one clock edge at a time.'],
  assembly:['Assembly IDE','asm','Assemble instructions, set breakpoints and inspect the resulting machine state.'],
  compiler:['Compiler IDE','compiler','Edit Seed source and follow its translation into executable Relay-16 instructions.'],
  computer:['Virtual computer','terminal','Boot the monitor, type a command and run software on the simulated CPU.'],
  learn:['Learning path','book','Sixteen hands-on experiments connect a single bit to a running application.']
};
const repo='https://github.com/AliNazariii/gates-to-os';
const app=document.querySelector('#app');
const sourceCache=new Map(),sessions={};let s,vm=null,vmGeneration=0,view='trace',navOpen=false,part='',notice='',timer,chapter=0,lessonResult='',lessonInput='',lessonSession=null,requestId=0;
function stored(key,fallback){try{return localStorage.getItem('relay16:'+key)??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem('relay16:'+key,value);}catch{}}
let completed;
try{completed=new Set(JSON.parse(stored('completed','[]')));}catch{completed=new Set();}
async function source(file){if(!sourceCache.has(file))sourceCache.set(file,await fetchSource(file));return sourceCache.get(file);}
function build(kind,code,program,name){
  const compiled=kind==='language'?compile(code):null,image=compiled?.image??assemble(code),cpu=new CPU(image.words,s?.cpu.mode??'fast');
  return {kind,compiled,image,cpu,program,name,source:code,draft:code,byPc:new Map(image.listing.map(r=>[r.pc,r])),breaks:new Set(),watch:null,mem:0,stateTab:'Registers',pipeline:kind==='language'?'Assembly':'Listing',running:false,selectedLine:null,listPage:null,onlySelected:false};
}
async function example(kind,id){
  const epoch=++requestId;
  const code=await source(id+(kind==='assembly'?'.asm':'.seed'));
  if(epoch!==requestId)return;
  s=build(kind,code,id,kind==='assembly'?'Terminal write':programs.find(([k])=>k===id)?.[1]??id);
  s.draft=stored(kind+id,code);sessions[kind]=s;
}
function pause(){if(s)s.running=false;clearTimeout(timer);}
function warmup(){
  const target=s.image.listing.find(r=>r.sourceLine===4&&r.text==='ADD R1, R0');
  if(!target)return;
  s.cpu.run(500,c=>c.pc===target.pc);s.cpu.edge();s.cpu.edge();s.cpu.edge();
}
function navigate(id,{hash=true}={}){
  if(!views[id])id='trace';pause();requestId++;view=id;navOpen=false;part='';notice='';
  if(id==='compiler'&&sessions.language)s=sessions.language;
  if(id==='assembly'&&sessions.assembly)s=sessions.assembly;
  if(hash&&location.hash!=='#'+id)history.pushState(null,'','#'+id);
  document.title=views[id][0]+' · Gates to OS';render();
}
function notify(text){notice=text;render();}
function navLink(id){
  const [name,ico]=views[id];
  return `<a href="#${id}" data-nav="${id}" class="nav-link ${view===id?'active':''}" ${view===id?'aria-current="page"':''}>${icon(ico)}<span>${name}</span></a>`;
}
function learnPage(){
  const l=lessons[chapter];
  return `<div class="course"><aside class="panel chapter-list"><h2>Chapters</h2>${lessons.map((c,i)=>`<button data-chapter="${i}" aria-current="${i===chapter?'step':'false'}"><span>${completed.has(i)?'✓':String(i+1).padStart(2,'0')}</span>${esc(c.title)}</button>`).join('')}</aside><section class="panel lesson"><small class="eyebrow">CHAPTER ${String(chapter+1).padStart(2,'0')} / 16</small><h2>${esc(l.title)}</h2><p class="lead">${esc(l.objective)}</p><p>${esc(l.explanation)}</p><h3>Experiment</h3><p>${esc(l.experiment)}</p><h3>Challenge</h3><p>${esc(l.challenge)}</p>${l.kind==='circuit'?Object.entries(l.starter.inputs).map(([k])=>`<label class="lesson-pin">${k.toUpperCase()} <input type="number" data-lesson-pin="${k}" value="${lessonInput[k]}" min="0" max="${2**circuits[l.starter.name].inputs[k]-1}"></label>`).join(''):`<textarea id="lessonCode" aria-label="Challenge source" spellcheck="false">${esc(lessonInput)}</textarea>`}<div class="button-set">${button('validate','Check challenge','play','primary')}${button('openLesson','Open in workspace','layers')}</div>${lessonResult?`<p role="status" class="lesson-result">${esc(lessonResult)}</p>`:''}<a class="source-url" href="${repo}/blob/main/${l.path}" target="_blank" rel="noopener">View implementation ${icon('link',14)}</a></section></div>`;
}
function setChapter(i){chapter=i;const l=lessons[i];lessonInput=l.kind==='circuit'?{...l.starter.inputs}:l.starter;lessonResult='';}
setChapter(0);
function partDialog(){
  if(!part)return '';
  const c=s.cpu,t=c.trace,ar=t.alu;
  const details={
    ALU:ar?`${ar.op} sampled ${hex(ar.a)}${['SHL','SHR','NOT'].includes(ar.op)?'':' and '+hex(ar.b)}. The combinational result is ${hex(ar.result)}.`:'No ALU operation on this edge. Advance to an arithmetic Execute edge to inspect its circuit.',
    Registers:'R0–R5 hold values. Seed uses R6 as the frame pointer and R7 as the descending stack pointer.',
    PC:`The next fetch address is ${hex(c.pc)}. The current instruction began at ${hex(t.pc)}.`,
    Control:`Completed edge: ${t.stage}. Asserted signals: ${t.signals.join(', ')||'none'}.`,
    Memory:t.memory?`${t.memory.write?'Write':'Read'} ${hex(t.memory.value)} at ${hex(t.memory.address)}.`:'This edge has no memory transaction.',
    'I/O':`TX 0xFF00 · RX 0xFF01 · ready 0xFF02 · timer 0xFF03 · clear 0xFF04. ${c.bus.keyboard.length} input bytes are queued.`
  };
  return `<div class="backdrop"><section class="dialog panel" role="dialog" aria-modal="true" aria-labelledby="dialogTitle"><div class="panel-head"><h2 id="dialogTitle">${esc(part)}</h2>${button('close','Close','close')}</div><div class="pad"><p>${esc(details[part])}</p>${part==='Registers'?registers(s):''}${part==='ALU'&&ar?button('inspectLogic','Inspect '+circuitFor(ar.op,ar.a,ar.b).name,'circuit','primary'):''}${part==='Memory'?button('openMemory','Open memory inspector','memory'):''}</div></section></div>`;
}
function render(){
  const focus=document.activeElement, fid=focus?.id,sel=typeof focus?.selectionStart==='number'?[focus.selectionStart,focus.selectionEnd]:null;
  const sc=focus?.scrollTop,edit=app.querySelector('#editor'),oldScroll=edit?[edit.scrollLeft,edit.scrollTop]:null;
  const screen=view==='circuit'?labPanel():view==='computer'?computerPage(vm):view==='learn'?learnPage():['assembly','compiler'].includes(view)?idePage(s):tracePage(s);
  app.innerHTML=`<div class="layout"><aside class="sidebar ${navOpen?'open':''}"><div class="brand"><img src="./mark.svg" alt=""><div><b>Gates to OS</b><span>Computer workbench</span></div></div><nav aria-label="Workspace navigation"><h2>WORKBENCH</h2>${['trace','circuit','cpu'].map(navLink).join('')}<h2>SOFTWARE</h2>${['assembly','compiler','computer'].map(navLink).join('')}<h2>GUIDE</h2>${navLink('learn')}</nav><div class="machine-id">${icon('cpu',25)}<div><b>Relay-16</b><small>16-bit teaching computer</small></div></div></aside><div class="workspace"><header class="topbar"><div>${button('menu','Menu','menu','mobile-menu')}<span>Workspace</span>${icon('arrow',13)}<b>${views[view][0]}</b></div><a href="${repo}" target="_blank" rel="noopener">${icon('git',16)} Source</a></header><main id="main"><div class="page-title"><div><h1>${views[view][0]}</h1><p>${views[view][2]}</p></div>${['trace','cpu','assembly','compiler'].includes(view)?`<div class="status ${s.running?'running':''}"><i></i>${status(s)}</div>`:''}</div>${notice||s?.cpu.fault?`<div class="notice" role="status">${esc(notice||s.cpu.fault)}</div>`:''}${screen}</main></div></div>${partDialog()}`;
  if(fid){const el=document.getElementById(fid);if(el){el.focus({preventScroll:true});if(sel&&typeof el.setSelectionRange==='function')el.setSelectionRange(...sel);if(sc)el.scrollTop=sc;}}
  if(oldScroll&&document.querySelector('#editor')){const el=document.querySelector('#editor');el.scrollTo(...oldScroll);syncScroll(el);}
  if(part&&!app.querySelector('.dialog')?.contains(document.activeElement))app.querySelector('[data-act="close"]')?.focus({preventScroll:true});
  if(view==='computer'){const term=app.querySelector('#terminalOutput');if(term)term.scrollTop=term.scrollHeight;}
}
function run(){
  if(s.cpu.halted){notify('Machine halted. Reset to run the loaded image again.');return;}
  if(s.running)return;
  const machine=s;let skipFirst=true,lastPaint=0;s.running=true;notice='';render();
  function batch(){
    if(!machine.running||machine!==s)return;
    const start=performance.now();
    for(let i=0;i<1200&&performance.now()-start<9;i++){
      const cpu=s.cpu;
      if(!skipFirst&&cpu.phase===0&&s.breaks.has(cpu.pc)){pause();notice='Breakpoint at '+hex(cpu.pc);break;}
      skipFirst=false;cpu.edge();
      if(cpu.trace.memory&&['Memory'].includes(cpu.trace.stage)&&cpu.trace.memory.address===s.watch){pause();notice='Watchpoint at '+hex(s.watch);break;}
      if(cpu.halted){pause();break;}
    }
    if(!s.running||performance.now()-lastPaint>120){render();lastPaint=performance.now();}
    if(s.running)timer=setTimeout(batch,8);
  }
  timer=setTimeout(batch,0);
}
function monitorEmpty(cpu){const m=cpu.context?.memory;return !cpu.bus.keyboard.length&&m?.address===0xff02&&m.value===0;}
async function boot(renderNow=true){
  const generation=++vmGeneration;const code=await monitorSource(source);
  if(generation!==vmGeneration)return;
  const compiled=compile(code);vm={cpu:new CPU(compiled.image.words),compiled,scheduled:false};
  spinVM(renderNow);
}
function spinVM(renderNow=true){
  const v=vm;if(!v||v.scheduled)return;
  v.scheduled=true;let total=0;
  function tick(){
    if(v!==vm)return;
    v.cpu.run(3500,monitorEmpty);total+=3500;
    if(v.cpu.halted||monitorEmpty(v.cpu)||total>=1000000){
      v.scheduled=false;
      if(total>=1000000)notice='Guest execution budget reached.';
      if(renderNow&&view==='computer')render();return;
    }
    if(renderNow&&view==='computer')render();setTimeout(tick,0);
  }
  tick();
}
function setMemory(value){
  if(!/^(?:\d+|0x[\da-f]+|0b[01]+)$/i.test(String(value).trim())||+value<0||+value>65535)throw Error('Enter a word from 0 to 65535, in decimal, binary or hex.');
  return Number(value);
}
async function validateLesson(){
  const l=lessons[chapter],index=chapter;let pass=false,actual;
  if(l.kind==='circuit'){
    actual=evaluate(l.starter.name,lessonInput).outputs;pass=Object.entries(l.expected).every(([k,v])=>actual[k]===v);
    if(l.starter.name==='MUX')pass&&=lessonInput.a===0&&lessonInput.b===1&&lessonInput.sel===1;
    actual=Object.entries(actual).map(([k,v])=>k+'='+v).join(', ');
  }else if(l.kind==='shell'){
    const p=compile(await monitorSource(source));const cpu=new CPU(p.image.words);cpu.run(30000,monitorEmpty);cpu.bus.enqueue(lessonInput+'\n');cpu.run(120000,monitorEmpty);
    actual=cpu.bus.output.split('\n').slice(3).join('\n');pass=actual.includes(l.expected);
  }else{
    const compiled=build(l.kind,lessonInput,'lesson','Lesson');compiled.cpu.run(150000);
    if(compiled.cpu.fault)throw Error(compiled.cpu.fault);
    actual=compiled.cpu.bus.output;pass=compiled.cpu.halted&&actual===l.expected;
  }
  if(chapter!==index)return;
  if(pass){completed.add(index);save('completed',JSON.stringify([...completed]));}
  lessonResult=(pass?'Passed. ':'Try again. Observed ')+JSON.stringify(actual);render();
}
function syncScroll(el){const pre=document.getElementById('highlight');if(pre){pre.scrollTop=el.scrollTop;pre.scrollLeft=el.scrollLeft;}}
async function action(key){
  if(key==='menu'){navOpen=!navOpen;render();return;}
  if(key==='run'){run();return;}
  if(key==='pause'){pause();render();return;}
  if(key==='step'||key==='edge'||key==='reset'){pause();notice='';if(key==='reset')s.cpu.reset();else if(key==='edge')s.cpu.edge();else s.cpu.step();s.listPage=null;render();return;}
  if(key==='build'){
    pause();const updated=build(s.kind,s.draft,s.program,s.name);updated.stateTab=s.stateTab;
    sessions[s.kind]=s=updated;notify('Loaded '+s.image.words.length+' words at '+hex(0)+'.');return;
  }
  if(key==='close'){const oldPart=part;part='';render();app.querySelector('[data-part="'+oldPart+'"]')?.focus();return;}
  if(key==='inspectLogic'){const a=s.cpu.trace.alu,c=circuitFor(a.op,a.a,a.b);selectCircuit(c.name,c.inputs);navigate('circuit');return;}
  if(key==='openMemory'){part='';s.stateTab='Memory';s.mem=s.cpu.trace.memory?.address??s.mem;render();return;}
  if(key==='memGo')s.mem=setMemory(document.querySelector('#memAddr').value);
  if(key==='memSearch'){
    s.find=document.querySelector('#memFind').value;const value=setMemory(s.find);let found=false;
    for(let i=1;i<=65536;i++){const addr=(s.mem+i)&65535;if(s.cpu.bus.peek(addr)===value){s.mem=addr;found=true;break;}}
    notice=found?'Found matching word at '+hex(s.mem):'No matching word in memory.';
  }
  if(key==='prevList'||key==='nextList')s.listPage=Math.max(0,s.visibleListPage+(key==='nextList'?1:-1));
  if(key==='parent')parentCircuit();
  if(key==='clock')clock();
  if(key==='boot'){await boot();return;}
  if(key==='validate'){await validateLesson();return;}
  if(key==='openLesson'){
    const l=lessons[chapter];
    if(l.kind==='circuit'){selectCircuit(l.starter.name,{...lessonInput});navigate('circuit');}
    else if(l.kind==='shell'){navigate('computer');await boot();vm.cpu.bus.enqueue(lessonInput+'\n');spinVM();}
    else {s=build(l.kind,lessonInput,'lesson','Chapter '+(chapter+1));sessions[s.kind]=s;navigate(l.kind==='assembly'?'assembly':'compiler');}
    return;
  }
  render();
}
function catchError(error){notice=error.message||String(error);render();}
app.addEventListener('click',async e=>{
  const el=e.target.closest('button,a,[data-child]');if(!el)return;
  try{
    if(el.dataset.nav){e.preventDefault();navigate(el.dataset.nav);}
    else if(el.dataset.act)await action(el.dataset.act);
    else if(el.dataset.part){pause();part=el.dataset.part;render();}
    else if(el.dataset.state){s.stateTab=el.dataset.state;render();}
    else if(el.dataset.pipeline){s.pipeline=el.dataset.pipeline;render();}
    else if(el.dataset.break!==undefined){const a=Number(el.dataset.break);if(s.breaks.has(a))s.breaks.delete(a);else s.breaks.add(a);render();}
    else if(el.dataset.pin){lab.inputs[el.dataset.pin]^=1;render();}
    else if(el.dataset.child){drill(el.dataset.child);render();}
    else if(el.dataset.chapter!==undefined){setChapter(Number(el.dataset.chapter));render();}
    else if(el.dataset.command&&vm){vm.cpu.bus.enqueue(el.dataset.command+'\n');spinVM();}
  }catch(error){catchError(error);}
});
app.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='editor'){s.draft=el.value;save(s.kind+s.program,el.value);document.querySelector('#highlight').innerHTML=syntax(el.value)+'\n';document.querySelector('#draftState').textContent=s.draft===s.source?'Image loaded':'Uncompiled edits';}
  if(el.id==='lessonCode')lessonInput=el.value;
  if(el.dataset.lessonPin)lessonInput[el.dataset.lessonPin]=Number(el.value);
});
app.addEventListener('scroll',e=>{if(e.target.id==='editor')syncScroll(e.target);},true);
app.addEventListener('keyup',e=>{if(e.target.id==='editor')s.selectedLine=e.target.value.slice(0,e.target.selectionStart).split('\n').length;});
app.addEventListener('mouseup',e=>{if(e.target.id==='editor'){const el=e.target;s.selectedLine=el.value.slice(0,el.selectionStart).split('\n').length;s.listPage=null;if(s.draft===s.source){s.onlySelected=true;render();}}});
app.addEventListener('change',async e=>{
  const el=e.target;
  try{
    if(el.id==='program'){pause();await example(s.kind,el.value);}
    if(el.id==='engine')s.cpu.mode=el.value;
    if(el.id==='watch')s.watch=el.value.trim()?setMemory(el.value):null;
    if(el.id==='mapLine'){s.selectedLine=Math.max(1,Number(el.value));s.onlySelected=true;s.listPage=0;}
    if(el.id==='mapFilter'){s.onlySelected=el.checked;s.selectedLine??=1;s.listPage=0;}
    if(el.id==='circuitName')selectCircuit(el.value);
    if(el.dataset.patch)patchWire(el.dataset.patch,el.value);
    if(el.dataset.bus)lab.inputs[el.dataset.bus]=Math.min(2**circuits[lab.name].inputs[el.dataset.bus]-1,Math.max(0,Math.floor(+el.value)));
    if(el.id==='seqAddress')lab.address=Math.min(lab.seq.bank.cells.length-1,Math.max(0,Math.trunc(+el.value)));
    if(el.id==='seqData')lab.data=Math.min(lab.seq.bank.mask,Math.max(0,Math.trunc(+el.value)));
    if(el.id==='seqEnable')lab.enable=el.checked;
    if(el.id==='seqLoad')lab.load=el.checked;
    if(el.matches('textarea,#shellInput,#programInput,#memAddr,#memFind,[data-lesson-pin]'))return;
    render();
  }catch(error){catchError(error);}
});
app.addEventListener('submit',e=>{
  e.preventDefault();if(e.target.dataset.form!=='input')return;
  const el=e.target.querySelector('input'),value=el.value;el.value='';
  if(view==='computer'&&vm){vm.cpu.bus.enqueue(value+'\n');spinVM();}
  else{s.cpu.bus.enqueue(value+'\n');if(!s.running&&!s.cpu.halted)run();}
});
document.addEventListener('keydown',e=>{
  if(part&&e.key==='Escape')action('close');
  else if(part&&e.key==='Tab'){
    const buttons=[...app.querySelectorAll('.dialog button')],i=buttons.indexOf(document.activeElement);
    e.preventDefault();buttons[(i+buttons.length+(e.shiftKey?-1:1))%buttons.length]?.focus();
  }else if(e.target.matches('g[data-child]')&&['Enter',' '].includes(e.key)){e.preventDefault();drill(e.target.dataset.child);render();}
});
window.addEventListener('popstate',()=>navigate(location.hash.slice(1)||'trace',{hash:false}));
async function init(){
  await example('assembly','hello');await example('language','trace');warmup();
  navigate(location.hash.slice(1)||'trace',{hash:false});
}
init().catch(error=>{app.textContent='Startup failed: '+error.message;});
