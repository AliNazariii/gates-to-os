/** A chapter starts with a working experiment. Its expected result belongs to the challenge. */
export const lessons = [
  {
    title: 'Reading binary words',
    objective: 'Recognize the value of each bit in a four-bit word.',
    explanation: 'From right to left, the four positions have weights 1, 2, 4 and 8. The same four wires can represent any integer from 0 to 15. A fifth wire carries overflow out of the adder.',
    experiment: 'Keep B and carry-in at zero. Try A = 1, 2, 4 and 8. Compare the output in binary after each change.',
    challenge: 'Light the highest and lowest sum bits together. The four-bit result should read 1001 with no carry-out.',
    kind: 'circuit',
    starter: { name: 'ADD4', inputs: { a: 8, b: 0, cin: 0 } },
    expected: { sum: 9, cout: 0 },
    path: 'src/machine/logic.js',
  },
  {
    title: 'Boolean decisions',
    objective: 'Identify when two binary signals disagree.',
    explanation: 'XOR produces one when exactly one input is one. An expression such as A XOR B describes a physical pattern of gates as well as a row in a truth table.',
    experiment: 'Start with both inputs low. Toggle A, then toggle B. Find the row in the truth table that matches each pair.',
    challenge: 'Choose inputs for which the XOR output is one. Find a second way to produce the same output.',
    kind: 'circuit',
    starter: { name: 'XOR', inputs: { a: 0, b: 0 } },
    expected: { out: 1 },
    path: 'src/machine/logic.js',
  },
  {
    title: 'Inside a NAND gate',
    objective: 'Predict the single input combination that clears NAND.',
    explanation: 'NAND inverts the result of AND. If both input wires are tied to the same signal, the gate inverts that signal. Larger components can reuse NAND to build other Boolean operations.',
    experiment: 'Set both inputs low and record the output. Change only one input. Inspect the truth table before changing the other.',
    challenge: 'Set the inputs so the output wire goes low.',
    kind: 'circuit',
    starter: { name: 'NAND', inputs: { a: 0, b: 0 } },
    expected: { out: 0 },
    path: 'src/machine/logic.js',
  },
  {
    title: 'Building arithmetic',
    objective: 'Follow carry-in through a full adder.',
    explanation: 'A full adder counts three one-bit inputs. The sum wire reports the low bit of the count. The carry wire reports its high bit. Connecting carry-out to the next position lets the same circuit add wider words.',
    experiment: 'Add one and one with carry-in low. Predict which output changes when carry-in rises.',
    challenge: 'Make the count three. Both sum and carry-out must be high.',
    kind: 'circuit',
    starter: { name: 'FULL', inputs: { a: 1, b: 1, cin: 0 } },
    expected: { sum: 1, cout: 1 },
    path: 'src/machine/logic.js',
  },
  {
    title: 'Multiplexers and routing',
    objective: 'Use a separate control signal to select a data input.',
    explanation: 'A two-input multiplexer connects one of two data values to one output. A control wire says which input to forward. CPUs use the same idea when several components can supply an operand.',
    experiment: 'Give A and B different values. Hold the data inputs steady while you change the select signal.',
    challenge: 'Leave A low and B high. Route B to the output.',
    kind: 'circuit',
    starter: { name: 'MUX', inputs: { a: 0, b: 1, sel: 0 } },
    expected: { out: 1 },
    path: 'src/machine/logic.js',
  },
  {
    title: 'Memory and clocks',
    objective: 'Distinguish a stored word from the register that supplied it.',
    explanation: 'A store samples its source and writes a word at the selected address during the memory stage. Later changes to the source register leave that word intact. A load can bring the stored bits back into a register.',
    experiment: 'Follow address 0x0200 through the store. R0 is then cleared. Step through the load and compare the RAM cell with R0.',
    challenge: 'Change the original data word so that the reloaded character spells M. Keep the clear and the load in the program.',
    kind: 'assembly',
    starter: `LDI R2, 0x0200
LDI R0, 76
ST R0, [R2]
LDI R0, 0
LD R0, [R2]
LDI R1, 0xff00
ST R0, [R1]
HALT`,
    expected: 'M',
    path: 'src/machine/cpu.js',
  },
  {
    title: 'Registers and buses',
    objective: 'Track the register selected as the source of a store.',
    explanation: 'Register numbers select entries in the register file. A store has an address operand and a data operand. The CPU places their values on different buses during a single memory transaction.',
    experiment: 'Step up to the store. Compare the words in R0, R1 and R2 with the address and data that reach the terminal.',
    challenge: 'Keep all three constants. Select the register holding B as the data source for the terminal store.',
    kind: 'assembly',
    starter: `LDI R0, 65
LDI R1, 66
LDI R2, 0xff00
ST R0, [R2]
HALT`,
    expected: 'B',
    path: 'src/machine/cpu.js',
  },
  {
    title: 'The arithmetic logic unit',
    objective: 'Predict a 16-bit sum and its carry flag, then follow that value to output.',
    explanation: 'R0 starts with sixteen one bits. Adding 66 produces a carry beyond bit 15 and leaves 65 in the low word. The ADD instruction writes those low bits into R0 and records the carry separately.',
    experiment: 'Step through ADD. Compare the ALU inputs and result with R0 before and after write-back. Check the carry flag and then run the store.',
    challenge: 'Keep R0 at 0xffff. Change the other operand so that ADD produces the character B and a carry.',
    kind: 'assembly',
    starter: `LDI R0, 0xffff
LDI R1, 66
ADD R0, R1
LDI R2, 0xff00
ST R0, [R2]
HALT`,
    expected: 'B',
    path: 'src/machine/cpu.js',
  },
  {
    title: 'Following the datapath',
    objective: 'Trace a value from the instruction stream to an output device.',
    explanation: 'The program counter supplies an instruction address. Decode identifies the operation. Execution prepares operands. A store finally transfers the value to its destination. The terminal changes only when the device receives a write.',
    experiment: 'Advance one microstep at a time through the first store. Compare the active components at fetch, decode and memory access.',
    challenge: 'The terminal receives AA. Change just the second character to B while preserving the two separate device writes.',
    kind: 'assembly',
    starter: `LDI R1, 0xff00
LDI R0, 65
ST R0, [R1]
LDI R0, 65
ST R0, [R1]
HALT`,
    expected: 'AB',
    path: 'src/machine/cpu.js',
  },
  {
    title: 'Machine instructions',
    objective: 'Locate an immediate operand in the instruction listing.',
    explanation: 'An assembler turns the mnemonic and register fields into an instruction word. A load-immediate also carries a literal word. Two different literals can share the same operation and destination register.',
    experiment: 'Assemble the program. Find the literal 0x0030 in the listing. Change the literal, assemble again and identify the word that changed.',
    challenge: 'Encode the character 9 as the immediate operand in R0. Execute the program and inspect the new literal word.',
    kind: 'assembly',
    starter: `LDI R0, 0x0030
LDI R1, 0xff00
ST R0, [R1]
HALT`,
    expected: '9',
    path: 'src/machine/isa.js',
  },
  {
    title: 'Labels and jumps',
    objective: 'Use a symbolic label to change the next instruction address.',
    explanation: 'Labels give addresses readable names. The assembler resolves a forward reference once it knows where the label falls. A jump changes the program counter to that resolved address.',
    experiment: 'Find first and second in the symbol table. Predict which address the current jump selects, then step across JMP.',
    challenge: 'Retarget the jump so the program prints S without executing the first output path.',
    kind: 'assembly',
    starter: `LDI R1, 0xff00
JMP first
first:
LDI R0, 70
ST R0, [R1]
HALT
second:
LDI R0, 83
ST R0, [R1]
HALT`,
    expected: 'S',
    path: 'src/machine/assembler.js',
  },
  {
    title: 'Functions and the stack',
    objective: 'Follow an argument into a frame and a result back to its caller.',
    explanation: 'A call saves a return address. Each invocation gets space for its parameters and local values. After a return, execution continues at the caller with the computed result.',
    experiment: 'Compile and locate the call to advance. Trace it into the function and follow its return. Inspect the stack pointer on either side.',
    challenge: 'Keep the argument 65. Modify advance so that the caller prints C.',
    kind: 'language',
    starter: `fn advance(x) {
  return x + 1;
}
fn main() {
  putc(advance(65));
  return 0;
}`,
    expected: 'C',
    path: 'src/language/compiler.js',
  },
  {
    title: 'From source to machine code',
    objective: 'Connect a source-level loop to a comparison and a backward jump.',
    explanation: 'The parser groups the loop condition and body in the syntax tree. Generated instructions evaluate the condition, leave the loop if it fails and otherwise transfer control back after the body.',
    experiment: 'Inspect the tokens, syntax tree and assembly for the while statement. Follow the generated branch on an iteration that enters and an iteration that leaves.',
    challenge: 'Change the upper bound so the loop emits ABC exactly once.',
    kind: 'language',
    starter: `fn main() {
  let ch = 65;
  while (ch < 67) {
    putc(ch);
    ch = ch + 1;
  }
  return 0;
}`,
    expected: 'ABC',
    path: 'src/language/compiler.js',
  },
  {
    title: 'Memory-mapped output',
    objective: 'Send two characters through the same device address.',
    explanation: 'A device can assign meaning to a store. At 0xff00 the terminal consumes the character value and appends it to its display. Successive writes to that address produce successive characters.',
    experiment: 'Run the program and find both terminal writes in the memory history. Compare their addresses and data.',
    challenge: 'Complete the greeting so the two device writes spell Hi. Uppercase and lowercase letters have different character codes.',
    kind: 'assembly',
    starter: `LDI R1, 0xff00
LDI R0, 72
ST R0, [R1]
LDI R0, 73
ST R0, [R1]
HALT`,
    expected: 'Hi',
    path: 'src/machine/devices.js',
  },
  {
    title: 'Booting a shell',
    objective: 'Send a command to software running on the virtual CPU.',
    explanation: 'The boot program initializes the machine and enters a command loop. The shell reads characters from the keyboard device, recognizes a command and writes its response to the terminal.',
    experiment: 'Boot the machine and send info. Watch it accept the command and return to its prompt.',
    challenge: 'Enter the command that lists available commands. Find echo in its response.',
    kind: 'shell',
    starter: 'info',
    expected: 'echo',
    path: 'examples/monitor.seed',
  },
  {
    title: 'Tracing a complete application',
    objective: 'Explain how a loop, its state and its output share one execution trace.',
    explanation: 'Each Fibonacci step keeps two adjacent terms. Save their sum before replacing either term. Adding 48 turns a one-digit term into its ASCII character code.',
    experiment: 'Run the program, then follow one iteration from the addition in the source to the ALU and on to a terminal write. Compare a and b across the assignments.',
    challenge: 'Extend the loop to output the first six terms, starting with 1 and 1. Keep one digit per term and no spaces.',
    kind: 'language',
    starter: `fn main() {
  let a = 1;
  let b = 1;
  let i = 0;
  let next = 0;
  while (i < 4) {
    putc(a + 48);
    next = a + b;
    a = b;
    b = next;
    i = i + 1;
  }
  return 0;
}`,
    expected: '112358',
    path: 'src/language/compiler.js',
  },
];
