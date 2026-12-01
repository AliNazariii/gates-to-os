export const programs = [
  ['trace','First addition'],['fib','Fibonacci'],['hello','Hello, world!'],['factorial','Factorial'],
  ['primes','Prime numbers'],['gcd','Greatest common divisor'],['sort','Bubble sort'],
  ['ascii','ASCII staircase'],['screen','Framebuffer cross'],['calc','Calculator'],['guess','Guess a digit']
];
export async function fetchSource(file){
  const res=await fetch(new URL(file,import.meta.url));
  if(!res.ok)throw Error('Could not load '+file+' ('+res.status+')');
  return res.text();
}
export async function monitorSource(load=fetchSource){
  const names=programs.map(([id])=>id).filter(id=>id!=='trace');
  const units=await Promise.all(names.map(async id=>{
    const code=await load(id+'.seed');
    return '// Application: '+id+'\n'+code.replace(/fn main\(\)/,'fn app_'+id+'()');
  }));
  return [await load('monitor.seed'),...units].join('\n\n');
}
