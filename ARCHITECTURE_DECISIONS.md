# Architecture decisions

1. A two-operand, eight-register machine keeps arithmetic visible and permits a normal recursive calling convention. A single accumulator would require more temporary stores. A fixed second word for immediates, displacements and addresses avoids relocation arithmetic for beginners.
2. Five non-overlapping edges give fetch, decode, execute, memory and write-back distinct observations. Fast operation changes only the ALU evaluation and scheduling budget. A shared control unit avoids divergent device and breakpoint behavior.
3. Structural combinational circuits use validated hierarchical netlists. Sequential elements use simultaneous next-state updates. Large memories use typed arrays to make routine application execution practical.
4. Direct compilation preserves a mapping from language statements to machine addresses. A bytecode VM would add a second instruction set to explain before the first program prints.
5. Native browser ES modules keep the simulator inspectable with ordinary developer tools. Only browser testing needs an external package. Pages serves static assets under any project prefix.
