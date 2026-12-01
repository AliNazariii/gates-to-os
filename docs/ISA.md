# Relay-16 instruction set

All addresses and offsets count **words**. The first word has opcode in bits 15–10, register A in 9–7, register B in 6–4, and zero in 3–0. Unused fields must be zero. Some instructions have one extension word. Register identifiers encode R0–R7 as 0–7. Words wrap modulo 65,536. Signed operations interpret bit 15 as the two's-complement sign. An address or constant extension carries all 16 bits.

| Opcode (decimal) | Assembly | Effect |
|---|---|---|
|0, 1|NOP, HALT|Retire, optionally halt|
|2|LDI A, imm|Load extension|
|3|MOV A, B|Copy B|
|4, 5|LD A, [B + k] / ST A, [B + k]|Read/write word at B plus signed extension modulo 65536. Omitted offset encodes zero.|
|6, 7|ADD A, B / SUB A, B|A becomes A ± B|
|8, 9, 10|AND / OR / XOR A, B|Bitwise result to A|
|11|NOT A|Complement A|
|12, 13|SHL / SHR A|Logical single-bit shift|
|14|CMP A, B|Set subtraction flags; preserve registers|
|15–20|JMP / JZ / JNZ / JLT / JGE / JC addr|Absolute extension target, unconditional or test Z, !Z, N xor V, !(N xor V), C|
|21, 22|PUSH A / POP A|Predecrement SP on push; pop old [SP], increment SP, then write A|
|23, 24|CALL addr / RET|Push next PC and jump / pop PC|
|25, 26|JN / JV addr|Jump if N / V|

ADD, SUB, CMP, AND, OR, XOR, NOT, SHL and SHR update flags. Z means zero and N is the result's high bit. C holds carry on addition, no borrow on subtraction, or the shifted-out bit. V detects signed overflow on addition and subtraction. Other ALU operations clear V, and bitwise operations clear C. All remaining instructions preserve flags. PC and SP arithmetic wraps. Every instruction uses the five edges described in [Architecture](ARCHITECTURE.md).

Labels are case-sensitive and may prefix an instruction or data. Mnemonics and registers ignore case. Comments begin with a semicolon. Decimal, 0x hexadecimal and 0b binary words, signed decimal constants, and labels are accepted. Use .word for one or more comma-separated words. The assembler rejects invalid operands, overflow, ambiguous labels and images overlapping the framebuffer.
