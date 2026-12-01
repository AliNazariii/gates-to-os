export const ports = {
  TX: 0xff00,
  RX: 0xff01,
  READY: 0xff02,
  TIMER: 0xff03,
  CLEAR: 0xff04,
  SCREEN: 0xf000,
};
export const isDevice = (a) =>
  (a >= 0xf000 && a < 0xf100) || (a >= 0xff00 && a <= 0xff04);
export class Bus {
  constructor(image = []) {
    this.ram = new Uint16Array(65536);
    this.ram.set(image);
    this.output = "";
    this.keyboard = [];
    this.retired = 0;
    this.history = [];
    this.lastWrite = null;
  }
  enqueue(text) {
    for (let i = 0; i < text.length; i++)
      this.keyboard.push(text.charCodeAt(i));
  }
  peek(a) {
    switch (a) {
      case ports.RX:
        return this.keyboard[0] ?? 0;
      case ports.READY:
        return Math.min(this.keyboard.length, 65535);
      case ports.TIMER:
        return this.retired & 65535;
      case ports.TX:
      case ports.CLEAR:
        return 0;
      default:
        return this.ram[a];
    }
  }
  read(a, consume = true) {
    if (a === ports.RX && consume) return this.keyboard.shift() ?? 0;
    return this.peek(a);
  }
  write(a, v) {
    if (a === ports.TX)
      this.output = (this.output + String.fromCharCode(v & 65535)).slice(
        -16384,
      );
    else if (a === ports.CLEAR) this.output = "";
    else if (![ports.RX, ports.READY, ports.TIMER].includes(a)) this.ram[a] = v;
    this.lastWrite = a;
  }
  record(event) {
    if (this.history.length === 128) this.history.shift();
    this.history.push(event);
  }
}
