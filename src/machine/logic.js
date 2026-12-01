// Ports are {name: width}. Wires name an input or "instance.port".
// Arrays pack least-significant bit first. {bus, bit} selects a bit.
export const circuits = Object.create(null);
const mask = width => 2 ** width - 1;
const wire = (id, type, inputs) => ({id, type, inputs});
const bit = (bus, index) => ({bus, bit: index});
const bits = n => Array.from({length: n}, (_, i) => i);

export function defineCircuit(name, inputs, outputs, instances, connections, description = '') {
  if (circuits[name]) throw Error('Duplicate component ' + name);
  const c = {name, inputs, outputs, instances, connections, description};
  const widths = {...inputs};
  const nodes = new Map();
  for (const width of [...Object.values(inputs), ...Object.values(outputs)]) {
    if (!Number.isInteger(width) || width < 1 || width > 16) throw Error('Invalid bus width');
  }
  for (const n of instances) {
    if (nodes.has(n.id) || Object.hasOwn(inputs, n.id)) throw Error('Duplicate instance ' + n.id);
    const child = circuits[n.type];
    if (!child) throw Error('Unknown component ' + n.type);
    nodes.set(n.id, n);
    for (const [port, width] of Object.entries(child.outputs)) widths[n.id + '.' + port] = width;
  }
  const visiting = new Set(), done = new Set(), order = [];
  function sourceWidth(ref) {
    if (typeof ref === 'number') {
      if (ref !== 0 && ref !== 1) throw Error('Only bit constants are supported');
      return 1;
    }
    if (Array.isArray(ref)) {
      if (ref.some(r => sourceWidth(r) !== 1)) throw Error('Expected single-bit bus lanes');
      return ref.length;
    }
    if (typeof ref === 'object' && ref) {
      const width = sourceWidth(ref.bus);
      if (!Number.isInteger(ref.bit) || ref.bit < 0 || ref.bit >= width) throw Error('Bit outside bus');
      return 1;
    }
    if (!Object.hasOwn(widths, ref)) throw Error('Unknown wire ' + ref);
    if (ref.includes('.')) visit(nodes.get(ref.split('.')[0]));
    return widths[ref];
  }
  function visit(n) {
    if (done.has(n.id)) return;
    if (visiting.has(n.id)) throw Error('Combinational cycle at ' + n.id);
    visiting.add(n.id);
    const pins = circuits[n.type].inputs;
    if (Object.keys(n.inputs).length !== Object.keys(pins).length) throw Error('Incorrect port count');
    for (const [pin, width] of Object.entries(pins)) {
      if (!Object.hasOwn(n.inputs,pin) || sourceWidth(n.inputs[pin]) !== width) throw Error('Invalid input ' + n.id + '.' + pin);
    }
    visiting.delete(n.id); done.add(n.id); order.push(n);
  }
  for (const n of instances) visit(n);
  for (const [pin,width] of Object.entries(outputs)) {
    if (!Object.hasOwn(connections,pin) || sourceWidth(connections[pin]) !== width) throw Error('Invalid output ' + pin);
  }
  c.order = order;
  circuits[name] = c;
  return c;
}
function read(ref, values) {
  if (typeof ref === 'number') return ref;
  if (typeof ref === 'string') return values[ref];
  if (Array.isArray(ref)) return ref.reduce((word, lane, i) => word | (read(lane, values) << i), 0);
  return (read(ref.bus, values) >>> ref.bit) & 1;
}
const entries = obj => Object.entries(obj);
export function evaluate(name, inputs, inspect = false) {
  const c = circuits[name];
  if (!c) throw Error('Unknown circuit ' + name);
  const values = {...inputs}, nodes = [];
  for (const [pin,width] of entries(c.inputs)) {
    if (!Number.isInteger(inputs[pin]) || inputs[pin] < 0 || inputs[pin] > mask(width)) throw Error('Invalid value for ' + pin);
  }
  if (name === 'NAND') return {outputs:{out:1 ^ (inputs.a & inputs.b)},nodes};
  for (const n of c.order) {
    const pins = Object.fromEntries(entries(n.inputs).map(([k,ref]) => [k,read(ref,values)]));
    const {outputs} = evaluate(n.type, pins);
    for (const [k,v] of entries(outputs)) values[n.id + '.' + k] = v;
    if (inspect) nodes.push({...n, values:pins, outputs});
  }
  return {outputs:Object.fromEntries(entries(c.connections).map(([k,ref]) => [k,read(ref,values)])),nodes};
}
export function truthTable(name, limit = 16) {
  const pins = entries(circuits[name].inputs);
  const width = pins.reduce((n,[,w])=>n+w,0), size = 2 ** width;
  const count = Math.min(size, limit);
  return bits(count).map(i => {
    let v = count === size ? i : Math.floor(i * (size - 1) / Math.max(1,count-1));
    const inputs = {};
    for (const [pin,w] of pins.toReversed()) { inputs[pin] = v % 2 ** w; v = Math.floor(v / 2 ** w); }
    return {inputs, outputs:evaluate(name,inputs).outputs};
  });
}
const pair = {a:1,b:1}, out = {out:1};
circuits.NAND = {name:'NAND',inputs:pair,outputs:out,instances:[],description:'The primitive inverts the conjunction of its two inputs.'};
const def = defineCircuit;
def('NOT',{a:1},out,[wire('invert','NAND',{a:'a',b:'a'})],{out:'invert.out'},'Tying both NAND inputs together inverts one signal.');
def('AND',pair,out,[wire('n','NAND',{a:'a',b:'b'}),wire('inv','NOT',{a:'n.out'})],{out:'inv.out'},'Both inputs must be high.');
def('OR',pair,out,[wire('na','NOT',{a:'a'}),wire('nb','NOT',{a:'b'}),wire('combine','NAND',{a:'na.out',b:'nb.out'})],{out:'combine.out'},'De Morgan’s law builds OR from inverted inputs and NAND.');
def('NOR',pair,out,[wire('o','OR',{a:'a',b:'b'}),wire('inv','NOT',{a:'o.out'})],{out:'inv.out'},'High when both inputs are low.');
def('XOR',pair,out,[wire('both','NAND',{a:'a',b:'b'}),wire('left','NAND',{a:'a',b:'both.out'}),wire('right','NAND',{a:'b',b:'both.out'}),wire('join','NAND',{a:'left.out',b:'right.out'})],{out:'join.out'},'Four NAND gates detect unequal input bits.');
def('MUX',{a:1,b:1,sel:1},out,[wire('inv','NOT',{a:'sel'}),wire('lo','AND',{a:'a',b:'inv.out'}),wire('hi','AND',{a:'b',b:'sel'}),wire('join','OR',{a:'lo.out',b:'hi.out'})],{out:'join.out'},'Select a at zero or b at one.');
def('DMUX',{a:1,sel:1},{lo:1,hi:1},[wire('inv','NOT',{a:'sel'}),wire('lo','AND',{a:'a',b:'inv.out'}),wire('hi','AND',{a:'a',b:'sel'})],{lo:'lo.out',hi:'hi.out'},'Route one input to one of two destinations.');
def('HALF',pair,{sum:1,cout:1},[wire('sum','XOR',{a:'a',b:'b'}),wire('carry','AND',{a:'a',b:'b'})],{sum:'sum.out',cout:'carry.out'},'XOR gives the low bit and AND gives the carry.');
def('FULL',{a:1,b:1,cin:1},{sum:1,cout:1},[wire('ab','HALF',{a:'a',b:'b'}),wire('cs','HALF',{a:'ab.sum',b:'cin'}),wire('carry','OR',{a:'ab.cout',b:'cs.cout'})],{sum:'cs.sum',cout:'carry.out'},'Two half adders and an OR gate sum two bits and an incoming carry.');
for (const w of [4,16]) {
  const lanes = bits(w);
  def('ADD'+w,{a:w,b:w,cin:1},{sum:w,cout:1},lanes.map(i=>wire('lane'+i,'FULL',{a:bit('a',i),b:bit('b',i),cin:i?'lane'+(i-1)+'.cout':'cin'})),{sum:lanes.map(i=>'lane'+i+'.sum'),cout:'lane'+(w-1)+'.cout'},'A full adder at each bit passes its carry to the next more significant position.');
}
for (const type of ['AND','OR','XOR','NOT']) {
  const unary = type === 'NOT';
  def(type+'16',unary?{a:16}:{a:16,b:16},{out:16},bits(16).map(i=>wire('lane'+i,type,unary?{a:bit('a',i)}:{a:bit('a',i),b:bit('b',i)})),{out:bits(16).map(i=>'lane'+i+'.out')},'Each lane evaluates the same Boolean function on one bit.');
}
def('SUB16',{a:16,b:16},{sum:16,cout:1},[wire('invert','NOT16',{a:'b'}),wire('add','ADD16',{a:'a',b:'invert.out',cin:1})],{sum:'add.sum',cout:'add.cout'},'Add the complement of b and a carry-in of one.');
def('INC16',{a:16},{sum:16,cout:1},[wire('add','ADD16',{a:'a',b:bits(16).map(()=>0),cin:1})],{sum:'add.sum',cout:'add.cout'},'The low carry input increments the word.');
for (const left of [true,false]) {
  def(left?'SHL16':'SHR16',{a:16},{out:16,cout:1},[],{out:bits(16).map(i=>left?(i?bit('a',i-1):0):(i===15?0:bit('a',i+1))),cout:bit('a',left?15:0)},'Fixed wiring shifts one position, fills zero and exposes the discarded bit.');
}
def('DECODER',{address:2},{lines:4},[wire('hi','DMUX',{a:1,sel:bit('address',1)}),wire('lo0','DMUX',{a:'hi.lo',sel:bit('address',0)}),wire('lo1','DMUX',{a:'hi.hi',sel:bit('address',0)})],{lines:['lo0.lo','lo0.hi','lo1.lo','lo1.hi']},'Two address bits select one of four output lines.');
def('ENCODER',{lines:4},{address:2},[wire('low','OR',{a:bit('lines',1),b:bit('lines',3)}),wire('high','OR',{a:bit('lines',2),b:bit('lines',3)})],{address:['low.out','high.out']},'A one-hot input selects its binary index. Multiple active inputs combine by OR.');
def('COMPARE',{a:16,b:16},{less:1,equal:1},[wire('sub','SUB16',{a:'a',b:'b'}),wire('lt','NOT',{a:'sub.cout'}),...bits(15).map(i=>wire('any'+i,'OR',{a:i?'any'+(i-1)+'.out':bit('sub.sum',0),b:bit('sub.sum',i+1)})),wire('eq','NOT',{a:'any14.out'})],{less:'lt.out',equal:'eq.out'},'Unsigned less-than follows a subtraction borrow. A reduction across difference bits detects equality.');

