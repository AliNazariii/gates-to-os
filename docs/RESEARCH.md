# Research and design trade-offs

The design question was how to let a learner follow one statement from the editor to a changing wire. A chip diagram can explain a carry, an instruction trace can explain a register write, and a compiler listing can explain a branch. Connecting the three requires one machine specification and a way to identify which instruction actually ran.

## Logic, state and control

| Reference | What a learner can inspect | Decision for this machine |
| --- | --- | --- |
| Nand2Tetris | Boolean functions built from NAND, addressable memory built from clocked storage, and a complete Hack computer tested with machine programs. [Boolean logic](https://www.nand2tetris.org/project01), [memory](https://www.nand2tetris.org/project03), [computer](https://www.nand2tetris.org/project05) | Use small truth tables as executable contracts. A useful integration test then runs software through the same arithmetic and storage interfaces. |
| Logisim | Reusable subcircuits, wire bundles, combinational analysis and value propagation let a student change an input and follow the result. [User guide](https://www.cburch.com/logisim/docs/2.7/en/html/guide/index.html) | Give each component named ports and inspectable children. A fixed library makes tracing practical before adding the complexity of arbitrary schematic editing. |
| Yosys | HDL describes both combinational logic and edge-triggered storage. A register and the logic driving its next value are distinct parts of a synthesized design. [Digital circuit synthesis primer](https://yosyshq.readthedocs.io/projects/yosys/en/latest/appendix/primer.html) | Choose ideal Boolean values and explicit state updates. Wire depth describes logical dependency. Physical timing, glitches, setup time and transistor behavior require a different model. |
| Ben Eater's breadboard computer and Ontko's Mic-1 | Eater connects clock, ALU and registers using control signals. Mic-1 goes further by letting students assemble a microprogram that implements a machine instruction set. [CPU control](https://eater.net/8bit/control), [Mic-1 simulator](https://www.ontko.com/mic1/) | Expose the work done on each clock. A fixed controller keeps guest assembly debugging independent of a second, editable control-store language. |

Two small experiments motivate these choices. Holding one full-adder input high while toggling the other input and carry-in distinguishes the sum signal from carry-out. Clocking a register twice with different input values and write-enable low on the second edge distinguishes the data on a wire from the data in storage.

## Choosing the instruction set

| Candidate | Educational strength | Cost for this project |
| --- | --- | --- |
| Accumulator machine | An arithmetic result always has an obvious home. DEC's PDP-8 performed arithmetic and logic through its 12-bit accumulator. [DEC handbook, major register diagram](https://bitsavers.org/pdf/dec/pdp8/handbooks/1966_PDP8_UsersHandbook.pdf) | Nested expressions require repeated saves or loads to keep old results alive. These transfers can dominate a short source trace. |
| Hack | A small CPU brings the whole hardware-to-software sequence within a single course. Its hardware course joins CPU, data memory and instruction ROM. [Hack computer project](https://www.nand2tetris.org/project05) | Adopting Hack would tie instruction examples and tooling to its existing instruction vocabulary. This project needs explicit register operands and visible function frames. |
| LC-3 with PennSim | A student can inspect a word address, single-step, or watch output produced by a store to a device register. PennSim also exposes exception vectors and protection state. [PennSim manual](https://pages.cs.wisc.edu/~markhill/cs252/Spring2013/includes/pennsim-manual.html) | Word addressing and mapped devices suit the teaching goal. Privileged execution adds extra machine state and code to explain before the first shell command. |
| RISC-V with Ripes | Standard instructions can run on different microarchitectures. Ripes supports experiments with instruction execution, caches and memory-mapped peripherals. [RV32I specification](https://docs.riscv.org/reference/isa/v20260120/unpriv/rv32.html), [Ripes project](https://github.com/mortbopet/Ripes) | Compatibility brings byte addressing, immediate formats and a wider datapath. Pipeline hazards are valuable as a later topic, but complicate attribution of a wire transition to one source statement. |

The selected machine uses 16-bit words, word addresses, a small register file and one instruction in flight. A full-width literal or target can occupy an extension word. This spends program space to keep decoding legible and avoids restricting literal values to fit the opcode word. The assembler must count those words when placing labels. The disassembler and debugger must also advance by the encoded length.

## Compiler and operating environment

The Nand2Tetris VM translator teaches the stack-machine abstraction through an intermediate instruction set. LLVM's language tutorial separates tokenization, parsing and syntax trees from code generation, then adds a general-purpose IR and JIT. For a single target, emitting assembly directly gives every generated branch a corresponding instruction in the listing. It also lets a learner take the generated assembly into the assembly editor and run the same program there. [Stack VM translation](https://www.nand2tetris.org/project07), [LLVM frontend tutorial](https://llvm.org/docs/tutorial/MyFirstLanguageFrontend/index.html)

The Jack OS presents callable services that bridge the language and hardware. MIT's xv6 teaches the structure of a Unix-style kernel on RISC-V. A smaller monitor can still demonstrate a meaningful hardware/software boundary: host code supplies keyboard events, guest loads read the device, guest branches dispatch a command, and guest stores print its response. Polling keeps this chain visible at the cost of spending guest instructions while waiting for input. [Jack OS](https://www.nand2tetris.org/project12), [MIT xv6](https://pdos.csail.mit.edu/6.1810/2024/xv6.html)

## Provenance

The resources above served as design references. This research contributes original comparisons and links. Source code, ROM images, lesson text, course tests, artwork and diagrams from those projects are outside the materials used here. The Nand2Tetris authors publish separate terms for their course material and ask learners to keep course solutions private. [Course license and author request](https://www.nand2tetris.org/license)
