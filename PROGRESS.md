# Engineering checkpoints

- [x] Architecture, timing, instruction encoding and calling convention specified.
- [x] Verify NAND-to-terminal vertical slice.
- [x] Verify compiler, monitor and applications.
- [x] Integrate circuit, architecture, toolchain and curriculum workspaces.
- [ ] Run browser workflows, collect screenshots and profile representative execution.
- [ ] Review six perspectives, fix findings, release and verify Pages.

## Prioritized backlog

First verify gate arithmetic and the architectural contract, then compile a recursive program and boot the monitor. Source-to-signal mapping, an inspectable circuit library and browser-based verification follow. Optional storage and scheduling come after the complete educational path.

The vertical slice passes in native and structural ALU modes. The next checkpoint passed 26 engine tests, including recursion, all application outputs, keyboard input and framebuffer pixels. The remaining release blockers are workspace integration, independent ISA coverage, browser QA and deployment.

The working UI checkpoint passed 90 engine tests and seven Playwright workflows on the built project-prefix site. Screenshots exposed a stray runtime row in a source filter and overlapping wire routes. Next: correct those, distinguish committed and pending flags, make guest boot debuggable, and measure performance.
