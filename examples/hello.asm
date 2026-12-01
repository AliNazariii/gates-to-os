; Write the sum to RAM, then send its low byte to the terminal.
LDI R0, 60
LDI R1, 5
ADD R0, R1
LDI R2, 0x0200
ST R0, [R2]
LDI R2, 0xFF00
ST R0, [R2]
HALT
