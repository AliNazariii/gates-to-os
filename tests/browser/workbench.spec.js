import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const navigate=async(page,id)=>page.locator(`[data-nav="${id}"]`).click();
async function capture(page,file){
  if(process.env.CAPTURE){await mkdir('docs/screenshots',{recursive:true});await page.screenshot({path:'docs/screenshots/'+file+'.png',fullPage:true});}
}
test.beforeEach(async({page})=>{
  const errors=[];page.on('pageerror',err=>errors.push(err.message));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(new URL(page.url()).origin))errors.push(r.status()+' '+r.url());});
  page.testErrors=errors;
  await page.goto('./');await expect(page.getByRole('heading',{name:'Trace explorer',exact:true})).toBeVisible();
});
test.afterEach(async({page})=>expect(page.testErrors).toEqual([]));
test('Follow a compiled addition through its active wires and gates',async({page})=>{
  await expect(page.locator('.source-strip')).toContainText('let next = a + b;');
  await expect(page.locator('.source-strip')).toContainText('ADD R1, R0');
  await expect(page.locator('[data-wire="alu-a"]')).toHaveAttribute('data-active','true');
  await capture(page,'trace');
  await page.getByRole('button',{name:'Inspect ALU',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('0x000D');
  await page.getByRole('button',{name:'Inspect ADD16'}).click();
  await expect(page.locator('#circuitName')).toHaveValue('ADD16');
  await page.locator('.child[data-child="lane0"]').click();
  await expect(page.locator('#circuitName')).toHaveValue('FULL');
  await page.locator('.child[data-child="ab"]').click();
  await expect(page.locator('#circuitName')).toHaveValue('HALF');
  await page.locator('.child[data-child="sum"]').click();
  await expect(page.locator('#circuitName')).toHaveValue('XOR');
  await page.locator('.child[data-child="both"]').click();
  await expect(page.locator('#circuitName')).toHaveValue('NAND');
});
test('NAND truth table, full adder, wiring validation, rising clock',async({page})=>{
  await navigate(page,'circuit');
  await expect(page.locator('tbody tr')).toHaveCount(4);await expect(page.locator('tbody tr').last()).toHaveText('110');
  await page.getByRole('button',{name:'Toggle b'}).click();await expect(page.locator('.pin strong')).toHaveText('0');
  await page.locator('#circuitName').selectOption('FULL');
  for(const pin of ['a','b','cin'])await page.getByRole('button',{name:'Toggle '+pin,exact:true}).click();
  await expect(page.locator('.pin strong')).toHaveText(['1','1']);await expect(page.locator('.child')).toHaveCount(3);
  await capture(page,'full-adder');
  await page.locator('#circuitName').selectOption('PATCH');await page.locator('[data-patch=a]').selectOption('right.out');
  await expect(page.getByRole('alert')).toContainText('cycle');
  await page.locator('#circuitName').selectOption('RAM');await page.locator('#seqData').fill('9');await page.locator('#seqData').press('Tab');
  await page.getByRole('button',{name:'Clock high'}).click();await expect(page.locator('.seq-grid .reg').first()).toContainText('1001');
});
test('Assemble, break on store, watch memory, resume and reset',async({page})=>{
  await navigate(page,'assembly');
  await page.locator('#editor').fill('LDI R0, 65\nLDI R1, 0x0200\nST R0, [R1]\nLDI R1, 0xff00\nST R0, [R1]\nHALT');
  await page.getByRole('button',{name:'Assemble & load'}).click();
  await page.getByRole('button',{name:'Breakpoint 0x0004'}).click();
  await page.getByRole('button',{name:'Run',exact:true}).click();await expect(page.getByRole('status')).toContainText('Breakpoint at 0x0004');
  await page.getByRole('button',{name:'Memory',exact:true}).click();
  await page.locator('#watch').fill('0x0200');await page.locator('#watch').press('Tab');
  await page.getByRole('button',{name:'Run',exact:true}).click();await expect(page.getByRole('status')).toContainText('Watchpoint at 0x0200');
  await page.locator('#memAddr').fill('0x0200');await page.getByRole('button',{name:'Go',exact:true}).click();
  await expect(page.locator('.state tbody tr').first()).toContainText('0x0041');await expect(page.locator('.state tbody tr').first()).toHaveClass('current');
  await page.getByRole('button',{name:'Run',exact:true}).click();await expect(page.locator('.status')).toHaveText('Halted');
  await page.locator('[data-state=Terminal]').click();await expect(page.locator('#terminalOutput')).toHaveText('A');
  await page.getByRole('button',{name:'Reset',exact:true}).click();await page.getByRole('button',{name:'Clock',exact:true}).click();await page.getByRole('button',{name:'Step',exact:true}).click();
  await navigate(page,'cpu');await expect(page.locator('.inspect-status')).toContainText('Write-back');
});
test('Compile new source, filter a statement, inspect artifacts and output',async({page})=>{
  await navigate(page,'compiler');
  await page.locator('#editor').fill('fn main() {\n  let value = 6 * 7;\n  print(value);\n  return value;\n}');
  await page.getByRole('button',{name:'Compile & load'}).click();
  await page.locator('#mapLine').fill('2');await page.locator('#mapLine').press('Tab');
  await expect(page.locator('.listing')).toContainText('CALL');
  await page.locator('[data-pipeline=Machine]').click();await expect(page.locator('.listing tbody')).toContainText(/[01]{16}/);
  await page.locator('[data-pipeline=AST]').click();await expect(page.locator('.code-object')).toContainText('"kind": "binary"');
  await page.locator('[data-pipeline=Tokens]').click();await expect(page.locator('.code-object')).toContainText('"text": "fn"');
  await page.locator('[data-pipeline=Symbols]').click();await expect(page.locator('.code-object')).toContainText('value');
  await page.locator('[data-pipeline=Assembly]').click();await capture(page,'compiler');
  await page.getByRole('button',{name:'Run',exact:true}).click();await expect(page.locator('.status')).toHaveText('Halted');
  await page.locator('[data-state=Terminal]').click();await expect(page.locator('#terminalOutput')).toHaveText('42');
  await page.locator('#editor').fill('fn main() { print(missing); }');await page.getByRole('button',{name:'Compile & load'}).click();await expect(page.getByRole('status')).toContainText('unknown variable');
});
test('Boot the guest, type commands, run linked applications and render pixels',async({page})=>{
  await navigate(page,'computer');await page.getByRole('button',{name:'Boot computer'}).click();
  await expect(page.locator('#terminalOutput')).toContainText('Relay monitor 1.0');
  const enter=async msg=>{await page.locator('#shellInput').fill(msg);await page.locator('#shellInput').press('Enter');};
  await enter('help');await expect(page.locator('#terminalOutput')).toContainText('help echo clear');
  await enter('run fib');await expect(page.locator('#terminalOutput')).toContainText('0 1 1 2 3 5 8 13');
  await enter('run screen');await expect(page.locator('.screen .lit')).toHaveCount(32);
  await enter('run calc');await expect(page.locator('#terminalOutput')).toContainText('Enter digit');await enter('7*8');await expect(page.locator('#terminalOutput')).toContainText('56');
  await capture(page,'monitor');
});
test('Complete a validated lesson and retain progress after reload',async({page})=>{
  await navigate(page,'learn');await page.locator('[data-chapter="2"]').click();
  await page.locator('[data-lesson-pin=a]').fill('1');await page.locator('[data-lesson-pin=b]').fill('1');
  await page.getByRole('button',{name:'Check challenge'}).click();await expect(page.locator('.lesson-result')).toContainText('Passed');
  await page.reload();await expect(page.locator('[data-chapter="2"]')).toContainText('✓');
  await page.locator('[data-chapter="2"]').click();await page.getByRole('button',{name:'Open in workspace'}).click();await expect(page.locator('#circuitName')).toHaveValue('NAND');
});
test('Mobile navigation and keyboard inspection',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Menu'}).click();
  await navigate(page,'cpu');const alu=page.getByRole('button',{name:'Inspect ALU',exact:true});await alu.focus();await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
