// Alertas del motor (#77): instrucción desconocida y acceso a memoria inválido.
// Cada alerta debe detener la ejecución con un mensaje que diga qué pasó y dónde.
const test=require('node:test');const assert=require('node:assert/strict');
const {machine}=require('../helpers/machine.cjs');

function loaded(api,source){const r=api.load(api.create(api.profile(true)),source);assert.equal(r.status,'completed',JSON.stringify(r.error));return r.state;}
function stepUntilRejected(api,state,max=2000){
  for(let i=0;i<max;i++){
    assert.notEqual(state.execution.mode,'halted','el programa terminó sin alerta');
    const r=api.step(state,{requestId:'alert-'+state.revision,expectedRevision:state.revision});
    if(r.status==='rejected')return {rejected:r,state};
    state=r.state;
  }
  throw new Error('No se produjo ninguna alerta');
}

test('una instrucción desconocida detiene la CPU indicando el PC y el opcode en hexadecimal',()=>{
  const api=machine();
  let state=loaded(api,'MOV AX, 1\nHALT');
  // Avanzar hasta el inicio de la segunda instrucción (PC = 004h) para poder editar la RAM.
  for(let i=0;i<400&&!(state.cpu.pc===4&&state.cpu.control.machine.stage==='address'&&state.cpu.ir.loadedBytes===0);i++){
    const r=api.step(state,{requestId:'run-'+state.revision,expectedRevision:state.revision});
    assert.equal(r.status,'completed',JSON.stringify(r.error));state=r.state;
  }
  assert.equal(state.cpu.pc,4);
  // Reemplazar el opcode de HALT (00h) por FFh, que no existe en la ISA.
  const pa=state.mmu.pages[0].pfn*32+4;
  const edited=api.editRam(state,pa,0xFF);
  assert.equal(edited.status,'completed',JSON.stringify(edited.error));
  const {rejected,state:frozen}=stepUntilRejected(api,edited.state);
  assert.match(rejected.error.message,/Instrucción inválida en PC 004h/);
  assert.match(rejected.error.message,/Opcode desconocido: FFh/);
  assert.notEqual(frozen.execution.mode,'halted');
});

test('leer una dirección reservada (editada en vivo) se rechaza con la dirección, el tipo de acceso y el PC',()=>{
  const api=machine();
  let state=loaded(api,'NOP\nLOAD AX, [100]\nHALT');
  // Avanzar hasta el inicio de LOAD (PC = 004h); ahí la página 0 ya está en RAM.
  for(let i=0;i<400&&!(state.cpu.pc===4&&state.cpu.control.machine.stage==='address'&&state.cpu.ir.loadedBytes===0);i++){
    const r=api.step(state,{requestId:'run-'+state.revision,expectedRevision:state.revision});
    assert.equal(r.status,'completed',JSON.stringify(r.error));state=r.state;
  }
  // La dirección va en los bytes 3 y 4 de la instrucción (bajo, alto): 500 = 1F4h -> F4h, 01h.
  const base=state.mmu.pages[0].pfn*32+4;
  let r=api.editRam(state,base+2,0xF4);assert.equal(r.status,'completed',JSON.stringify(r.error));
  r=api.editRam(r.state,base+3,0x01);assert.equal(r.status,'completed',JSON.stringify(r.error));
  const {rejected}=stepUntilRejected(api,r.state);
  assert.equal(rejected.error.code,'IO_PROTECTED');
  assert.match(rejected.error.message,/Acceso a memoria rechazado/);
  assert.match(rejected.error.message,/dirección virtual 1F4h/);
  assert.match(rejected.error.message,/lectura/);
  assert.match(rejected.error.message,/instrucción en PC 004h/);
});

test('el ensamblador rechaza direcciones reservadas antes de ejecutar',()=>{
  const api=machine();
  const r=api.load(api.create(api.profile(true)),'LOAD AX, [500]\nHALT');
  assert.equal(r.status,'rejected');
  assert.equal(r.error.code,'ASSEMBLY_ERROR');
  assert.match(JSON.stringify(r.error.details),/Dirección reservada/);
});
