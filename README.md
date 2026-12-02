# Gates to OS

[Open the Persian workbench](https://alinazariii.github.io/gates-to-os/) · [Persian guide](README.fa.md)

Relay-16 is an educational computer that runs in the browser. The opening trace is paused on a real addition from a compiled Seed program. Select the ALU, open ADD16, choose a carry lane and follow a full adder through its half adders to NAND. Clocking the CPU shows when the combinational result reaches a register.

![The Persian workbench, paused on an addition](docs/screenshots/trace.png)

## Start locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open [the local server](http://127.0.0.1:4173/). Change the port with `PORT=4289 npm run dev`. The browser application and bundled font run locally without a backend, network API or account.

## Try the compiler

Open **کارگاه کامپایلر**, paste this program, select **کامپایل و بارگذاری**, then **اجرا**. Open **پایانه** to see `42`.

```text
fn main() {
  let answer = 6 * 7;
  print(answer);
  return answer;
}
```

Seed also accepts Persian keywords, identifiers and decimal digits. Its lexer, parser, scoped semantic analyzer and code generator compile word arithmetic, short-circuit conditions, loops, recursive functions and fixed-size local arrays. Code generation emits Relay-16 assembly with line mappings. Runtime multiplication, division, decimal formatting and string output execute as machine instructions. See the [language reference](docs/LANGUAGE.md).

## Workspaces

| Workspace | Activities |
| --- | --- |
| Trace | Follow source, assembly, encoded word, control signals and the structural ALU. |
| Circuits | Inspect combinational components, wire two NAND gates, sweep inputs and clock small memory banks. |
| Architecture | Step a clock or instruction. Inspect all transfers on the current instruction's edges, register writes, bus values, branch decisions and flags. |
| Assembly | Assemble labels, immediates, indexed memory operands and data. Disassemble words, set breakpoints and watchpoints, search memory and export the listing. |
| Compiler | Edit source, inspect tokens, AST and symbols, filter emitted instructions by source line, export word images or run generated assembly in the assembly IDE. |
| Virtual computer | Debug from reset or boot a guest shell with a terminal, keyboard, instruction counter and 16×16 framebuffer. |
| Curriculum | Solve 16 editable, validated experiments. The browser stores completed chapters locally. |

## Guest shell and applications

Boot **رایانهٔ مجازی**. Enter `راهنما` for help, `فهرست` for applications and `اجرا فیبوناچی` to print the first eight Fibonacci terms. `پژواک سلام` echoes Persian text. `حافظه ۰` reads memory at a decimal word address. English command aliases such as `help`, `run fib` and `echo hello` also work.

The monitor is written in Seed and linked with eleven programs at boot: hello, Fibonacci, recursive factorial, primes, GCD, bubble sort, ASCII stairs, framebuffer drawing, calculator, number guessing and Conway’s Game of Life. In Life, Enter advances a generation and `q` or `خ` followed by Enter returns to the shell. The browser supplies device hardware and scheduling. The guest reads and dispatches every command. There is also a handwritten assembly example. [Guest sources](examples/)

## Architecture and verification

Eight registers, 65,536 word addresses, four status flags and 27 opcodes fit the five-edge controller. Fetch, decode, execute, memory and write-back are sequential. The structural ALU evaluates a network of 1,679 NAND instances, including result selection and flags. Fast arithmetic shares the controller and devices. General-purpose RAM, register latches and PC state use behavioral storage. The monitor provides linked application execution in one shared address space. [Architecture](docs/ARCHITECTURE.md) · [Instruction set](docs/ISA.md) · [Scope](KNOWN_LIMITATIONS.md)

```sh
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run bench
npm run build
```

The test suite includes 96 engine and software tests and 14 browser workflows each for Chromium, Firefox and WebKit. The suite exercises every opcode, gate/netlist equivalence, source-to-output behavior, Unicode I/O and all 256 display cells. Browser tests include tracing a guest from reset, stopping on a store and exporting assembly. A five-sample Node benchmark on an Apple M4 Pro measured 2.93 million retired instructions/s in native mode and 594 thousand in NAND mode on the same instruction stream. [Coverage matrix](docs/COVERAGE.md) · [Benchmark methodology](docs/PERFORMANCE.md)

To check an installed desktop browser, start the local server with `npm run dev` and run one of these commands in another terminal. Safari on macOS requires **Allow Remote Automation** in its developer settings. Firefox uses geckodriver. Set `WEBDRIVER_URL` to connect to a running driver, or `LIVE_URL` to check a deployed build.

```sh
BROWSER=safari npm run test:native
BROWSER=firefox npm run test:native
```

The native checks enter mixed Persian and Latin text, replace a selection containing Persian letters, compile and run the edited program, and verify the terminal output and saved draft. They also follow the live ALU into its circuit, check wire values and operate individual gates by pointer and keyboard.

The build produces a self-contained static site in `dist/`. Pushes to `main` run tests and upload the verified artifact for GitHub Pages. [Deployment workflow](.github/workflows/pages.yml) · [Research](docs/RESEARCH.md) · [Design decisions](ARCHITECTURE_DECISIONS.md) · [Progress](PROGRESS.md)

The bundled Vazirmatn font is distributed under the [SIL Open Font License](assets/OFL.txt).
