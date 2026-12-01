import {esc,bin,button,icon,option,panelHead,syntax} from './shared.js';
import {hex,signed,disassemble} from '../machine/isa.js';
import {stages} from '../machine/cpu.js';
import {datapath} from './datapath.js';
import {programs} from '../../examples/catalog.js';
function current(s){const c=s.cpu.context;return s.byPc.get(c?.start??s.cpu.pc);}
function status(s){return s.cpu.fault?'Fault':s.cpu.halted?'Halted':s.running?'Running':'Paused';}
function programOptions(s){
  const list=s.kind==='assembly'?[['hello','Terminal write']]:programs;
  if(!list.some(([id])=>id===s.program))return option(s.program,s.name,s.program)+list.map(([id,n])=>option(id,n,s.program)).join('');
  return list.map(([id,n])=>option(id,n,s.program)).join('');
}
function controls(s,{picker=true,mode=true}={}){
  return `<div class="toolbar execution">${picker?`<label class="program-pick">${icon('code')}<select id="program" aria-label="Example program">${programOptions(s)}</select></label>`:''}<div class="button-set">${button(s.running?'pause':'run',s.running?'Pause':'Run',s.running?'pause':'play','primary')}${button('step','Step','step')}${button('edge','Clock','edge')}${button('reset','Reset','reset')}</div>${mode?`<label class="mode"><span>ALU</span><select id="engine" aria-label="ALU implementation">${option('fast','Native',s.cpu.mode)}${option('gates','NAND gates',s.cpu.mode)}</select></label>`:''}</div>`;
}
function sourceStrip(s){
  const row=current(s),line=row?.sourceLine??(s.kind==='assembly'?row?.line:null);
  const statement=line?s.source.split('\n')[line-1]?.trim():s.cpu.trace.stage==='Reset'?'Ready to fetch the first word':'Startup or runtime routine';
  const w=row?.words??[];
  return `<div class="source-strip"><div><small>${icon('code',15)} ${s.kind==='assembly'?'ASSEMBLY':'SEED SOURCE'}${line?' · L'+line:''}</small><strong>${esc(statement)}</strong></div><span class="strip-link">${icon('link',16)}</span><div><small>INSTRUCTION ${row?'· '+hex(row.pc):''}</small><strong>${esc(row?.text??'—')}</strong></div><div class="encoding"><small>ENCODED WORD</small><strong>${w.length?hex(w[0]):'—'}</strong></div></div>`;
}
function registers(s){
  return `<div class="registers">${Array.from(s.cpu.regs,(v,i)=>`<div class="reg ${s.cpu.trace.writes?.some(w=>w.reg===i)?'selected':''}"><small>R${i}${i===6?' / FP':i===7?' / SP':''}</small><strong>${hex(v)}</strong><code>${signed(v)}</code></div>`).join('')}</div>`;
}
function signalPanel(s){
  const {cpu}=s,t=cpu.trace,c=cpu.context;
  const rows=[['Instruction',c?.op??'—'],['Program counter',hex(cpu.pc)],['Instruction register',hex(cpu.ir)],['Retired words¹',cpu.bus.retired]];
  rows[3]=['Instructions retired',cpu.bus.retired];
  return `<section class="panel inspector">${panelHead('Signal inspector','inspect')}<div class="inspect-body"><div class="inspect-status"><span class="live-dot"></span>${esc(t.stage)} edge</div><dl>${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><h3>Status flags</h3><div class="flags">${Object.entries(cpu.flags).map(([k,v])=>`<span class="${v?'on':''}">${k}<b>${v}</b></span>`).join('')}</div><h3>Asserted signals</h3><div class="signal-tags">${t.signals.map(k=>`<code>${k}</code>`).join('')||'<span class="muted">None on this edge</span>'}</div></div></section>`;
}
function phaseRail(s){
  const t=s.cpu.trace;
  return `<div class="stages">${stages.map((k,i)=>`<span class="${k===t.stage?'active':''}"><i></i>${esc(k)}</span>`).join('')}</div>`;
}
function memory(s){
  const {bus}=s.cpu,addr=s.mem;
  return `<div class="fields memfields"><label>Address <input id="memAddr" value="${hex(addr)}" size="7"></label>${button('memGo','Go')}<label>Find word <input id="memFind" value="${esc(s.find??'')}" placeholder="0x0041" size="7"></label>${button('memSearch','Find next')}<label>Watch address <input id="watch" placeholder="None" value="${s.watch!==null?hex(s.watch):''}" size="7"></label></div><div class="scroll"><table><thead><tr><th>Address</th><th>Hex word</th><th>Binary</th><th>Signed</th></tr></thead><tbody>${Array.from({length:Math.min(8,65536-addr)},(_,i)=>{const a=addr+i,v=bus.peek(a);return `<tr class="${a===bus.lastWrite?'current':''}"><td>${hex(a)}</td><td>${hex(v)}</td><td>${bin(v,16)}</td><td>${signed(v)}</td></tr>`;}).join('')}</tbody></table></div><details class="pad"><summary>Data access history (${bus.history.length})</summary><pre>${esc(bus.history.slice(-24).reverse().map(e=>`${e.cycle}   ${e.write?'WRITE':'READ '}   ${hex(e.address)}   ${hex(e.value)}`).join('\n')||'No data transfers yet.')}</pre></details>`;
}
function statePanel(s){
  const choice=s.stateTab;
  const hist=s.cpu.history.slice(-16).reverse();
  return `<section class="panel state">${panelHead('Machine state','cpu',`<span class="subtle mono">CLK ${s.cpu.cycles}</span>`)}<div class="tabs">${['Registers','Memory','History','Terminal'].map(k=>`<button data-state="${k}" aria-pressed="${choice===k}">${k}</button>`).join('')}</div>${choice==='Registers'?registers(s):choice==='Memory'?memory(s):choice==='History'?`<div class="scroll"><table><thead><tr><th>Address</th><th>Instruction</th><th>Committed effect</th></tr></thead><tbody>${hist.map(h=>`<tr><td>${hex(h.pc)}</td><td>${esc(disassemble(h.ir,h.ext))}</td><td>${esc(h.writes.map(w=>'R'+w.reg+' = '+hex(w.value)).concat(h.memory?[`${h.memory.write?'write':'read'} ${hex(h.memory.address)}`]:h.branch!==undefined?[h.branch?'taken':'fall through']:[]).join(', ')||'—')}</td></tr>`).join('')||'<tr><td colspan="3">Step an instruction to record it.</td></tr>'}</tbody></table></div>`:terminal(s.cpu,'programInput')}</section>`;
}
function tracePage(s){
  return `${controls(s)}${sourceStrip(s)}<div class="trace-grid"><section class="panel diagram">${panelHead('Processor datapath','cpu','<span class="legend"><i></i> Active data path</span>')}<div class="grid-paper datapath-wrap">${datapath(s.cpu)}</div>${phaseRail(s)}</section>${signalPanel(s)}</div>${statePanel(s)}`;
}
function terminal(cpu,id){
  return `<div class="term"><pre id="terminalOutput" aria-label="Terminal output">${esc(cpu.bus.output)||'<span class="dim">Waiting for output…</span>'}</pre><form data-form="input"><span aria-hidden="true">›</span><input id="${id}" autocomplete="off" aria-label="Keyboard input" placeholder="Type input and press Enter"><button>Send</button></form></div>`;
}
function editor(s){
  const line=current(s)?.sourceLine??(s.kind==='assembly'?current(s)?.line:null);
  return `<section class="panel editor-panel">${panelHead(s.kind==='assembly'?'Assembly source':'Seed source','code',`<span class="mono subtle">${esc(s.program)}.${s.kind==='assembly'?'asm':'seed'}</span>`)}<div class="editor-wrap"><pre id="highlight" aria-hidden="true">${syntax(s.draft)}\n</pre><textarea id="editor" aria-label="Source editor" spellcheck="false" autocapitalize="off" wrap="off">${esc(s.draft)}</textarea></div><div class="editor-tools">${button('build',s.kind==='assembly'?'Assemble & load':'Compile & load','layers','primary')}<span class="subtle" id="draftState">${s.draft!==s.source?'Uncompiled edits':line?'Executing source L'+line:'Image loaded'}</span></div></section>`;
}
function pipeline(s){
  const choices=s.kind==='assembly'?['Listing','Symbols']:['Assembly','Machine','Tokens','AST','Symbols'];
  const choice=choices.includes(s.pipeline)?s.pipeline:choices[0];
  const row=current(s), selected=s.selectedLine;
  let content;
  if(['Listing','Assembly','Machine'].includes(choice)){
    const lines=s.image.listing.filter(r=>!s.onlySelected || !selected || (r.sourceLine??r.line)===selected);
    const focusIndex=Math.max(0,lines.findIndex(r=>r.pc===row?.pc));
    const page=s.listPage??Math.floor(focusIndex/48), start=Math.max(0,Math.min(page,Math.max(0,Math.ceil(lines.length/48)-1)))*48;
    content=`<div class="fields map-filter"><label>Source line <input id="mapLine" aria-label="Source line" type="number" min="1" value="${selected??1}"></label><label><input id="mapFilter" type="checkbox" ${s.onlySelected?'checked':''}> Filter listing</label></div><div class="listing"><table><thead><tr><th>Break</th><th>Address</th><th>${choice==='Machine'?'Binary word(s)':'Instruction'}</th><th>Line</th></tr></thead><tbody>${lines.slice(start,start+48).map(r=>`<tr class="${r.pc===row?.pc?'current':selected&&(r.sourceLine??r.line)===selected?'mapped':''}"><td><button class="break ${s.breaks.has(r.pc)?'set':''}" data-break="${r.pc}" aria-pressed="${s.breaks.has(r.pc)}" aria-label="Breakpoint ${hex(r.pc)}">●</button></td><td>${hex(r.pc)}</td><td>${esc(choice==='Machine'?r.words.map(v=>bin(v)).join(' '):r.text)}</td><td>${r.sourceLine??(s.kind==='assembly'?r.line:'—')}</td></tr>`).join('')||'<tr><td colspan="4">No instructions map to this line.</td></tr>'}</tbody></table></div><div class="pager">${button('prevList','Previous')}<span>${lines.length?start+1:0}–${Math.min(start+48,lines.length)} of ${lines.length}</span>${button('nextList','Next')}</div>`;
    s.visibleListPage=start/48;
  }else if(choice==='Symbols'){
    const vals=s.kind==='assembly'?Object.entries(s.image.symbols).map(([name,value])=>({name,address:hex(value)})):s.compiled.symbols;
    content=`<pre class="code-object">${esc(JSON.stringify(vals,null,2))}</pre>`;
  }else content=`<pre class="code-object">${esc(JSON.stringify(choice==='Tokens'?s.compiled.tokens:s.compiled.ast,null,2))}</pre>`;
  return `<section class="panel">${panelHead(s.kind==='assembly'?'Assembly listing':'Compiler output','layers')}<div class="tabs">${choices.map(k=>`<button data-pipeline="${k}" aria-pressed="${choice===k}">${k}</button>`).join('')}</div>${content}</section>`;
}
function idePage(s){return controls(s)+`<div class="ide-grid">${editor(s)}${pipeline(s)}</div>`+statePanel(s);}
function computerPage(v){
  if(!v)return `<section class="panel boot-card">${icon('terminal',38)}<h2>Relay monitor</h2><p>Boot the guest from address zero to open its command shell.</p>${button('boot','Boot computer','play','primary')}</section>`;
  const pixels=Array.from(v.cpu.bus.ram.subarray(0xf000,0xf100),p=>`<i class="${p&1?'lit':''}"></i>`).join('');
  return `<div class="toolbar">${button('boot','Reboot computer','reset')}<span class="subtle mono">${v.cpu.bus.retired.toLocaleString()} instructions retired</span></div><div class="two-col computer"><section class="panel">${panelHead('Monitor terminal','terminal')}${terminal(v.cpu,'shellInput')}</section><section class="panel">${panelHead('Pixel display','monitor','<span class="mono subtle">16 × 16</span>')}<div class="screen">${pixels}</div><p class="pad intro">Run <code>run screen</code> to draw through the framebuffer at 0xF000.</p></section></div><section class="panel">${panelHead('Shell commands','code')}<div class="command-list">${['help','info','list','run fib','echo hello','mem 0','clear'].map(cmd=>`<button data-command="${cmd}">${cmd}</button>`).join('')}</div></section>`;
}
export {current,status,controls,tracePage,idePage,computerPage,registers,phaseRail,terminal};

