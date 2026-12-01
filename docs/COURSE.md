# The Relay-16 workshop

Start with **Reading binary words**. The first challenge takes four wires and one carry signal. By the last challenge, a loop written in the high-level language runs on the CPU and sends Fibonacci digits to a terminal.

Open a chapter in the browser to get its editable starting experiment. Run it once before changing anything. Predict the result of one change, try it and compare your prediction with the signal or output. The chapter's challenge gives you an observable goal. The suggested experiments explain which internal state to inspect along the way.

| Chapter | Experiment | Evidence to look for |
| --- | --- | --- |
| 1. Reading binary words | Choose a four-bit value with the outer bits set. | The sum reads 1001 and the carry stays low. |
| 2. Boolean decisions | Try every combination of two XOR inputs. | Exactly two rows produce one. |
| 3. Inside a NAND gate | Find the input pair that clears the output. | The pair agrees with one row in the gate's truth table. |
| 4. Building arithmetic | Feed an additional one into a full adder. | Sum and carry encode the count of asserted inputs. |
| 5. Multiplexers and routing | Hold the two data inputs steady and switch the selector. | One data path supplies the output at a time. |
| 6. Memory and clocks | Store a word, clear the source register, then reload it. | The RAM cell retains its value across the register change. |
| 7. Registers and buses | Change which register a terminal store reads. | The address stays fixed while the data changes. |
| 8. The arithmetic logic unit | Add a small operand to 0xffff in the ALU. | The low word becomes a printable character while the carry flag stays set. |
| 9. Following the datapath | Follow an instruction from its fetch to a terminal write. | Two store instructions produce two device writes. |
| 10. Machine instructions | Change only the literal in a two-word instruction. | The new immediate appears beside its instruction word in the listing. |
| 11. Labels and jumps | Retarget a jump using a forward label. | The next instruction address matches the resolved symbol. |
| 12. Functions and the stack | Trace an argument and return value through a function call. | The caller resumes with the value calculated by the callee. |
| 13. From source to machine code | Extend a loop and inspect its generated comparison. | The loop exits after the comparison changes result. |
| 14. Memory-mapped output | Send two different characters to the terminal. | Both writes target address `0xff00`. |
| 15. Booting a shell | Request command help from the running monitor. | The guest responds to input and returns to a prompt. |
| 16. Tracing a complete application | Extend a Fibonacci loop to six terms. | Source, assembly, ALU operands and terminal writes describe the same program. |

## Following a result back to its source

In chapter 6, put an ordinary RAM address such as `0x0200` in the address register. A store changes the addressed cell. Clearing the data register afterward shows that RAM has a copy. Using `0xff00` instead changes the experiment into terminal output. Choose a RAM cell outside the loaded program so your experiment preserves its instructions.

In chapter 11, first predict the word address of the destination. A load-immediate uses an extra word. Counting editor lines therefore gives a different answer from counting encoded words. The assembler's symbol table lets you check the prediction.

In chapter 16, inspect an iteration in which the current terms are 2 and 3. One addition gives the next term, 5. A different addition turns the current term into its ASCII digit. Follow the operands to tell those instructions apart. The terminal receives character code 50 when it displays the digit 2.

## Implementation links

The [chapter definitions](../src/ui/lessons.js) contain the starting inputs and expected observations. The [logic circuits](../src/machine/logic.js), [sequential components](../src/machine/sequential.js), [CPU](../src/machine/cpu.js), [ISA](../src/machine/isa.js), [assembler](../src/machine/assembler.js), [compiler](../src/language/compiler.js), [devices](../src/machine/devices.js) and [monitor source](../examples/monitor.seed) implement the layers explored in the chapters.
