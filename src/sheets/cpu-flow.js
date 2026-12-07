const flowGroups = {
  core: ['PC','MAR','IR','AX','BX','CX','DX','ALU','UC'],
  bridge: ['MDR','MMU','L1I','L1D','L2'],
  peripherals: ['RAM','SWAP','KBD','LCD']
};
const flowRails = {
  internalAddress: ['Dirección virtual · 9 bits','#c7a9ff','internalRails'],
  internalData: ['Datos CPU · 8 bits','#64e7fa','internalRails'],
  internalControl: ['Control CPU · 40 bits','#ffcd74','internalRails'],
  externalAddress: ['Dirección física · 8 bits','#c7a9ff','externalRails'],
  externalData: ['Datos externos · 8 bits','#7deec8','externalRails'],
  externalControl: ['Control externo · 40 bits','#ffcd74','externalRails']
};
const flowNodes = {};
const flowLines = {};
let flowEvents=[], visiblePhases=[], flowIndex=-1;
const wordBits=document.getElementById('wordBits');
const bitCells=flowSignalOrder.map((signal,index)=>{
  const cell=document.createElement('span'), digit=document.createElement('b'), label=document.createElement('small');
  cell.className='bit';
  cell.title='Bit '+index+' · '+signal;
  label.textContent=signal;
  digit.textContent='0';
  cell.append(digit,label);
  return cell;
});
wordBits.append(...bitCells.slice().reverse());

for(const [group, names] of Object.entries(flowGroups)){
  for(const name of names){
    const node=document.createElement('div');
    node.className='node';
    node.textContent=name;
    node.append(document.createElement('small'));
    document.getElementById(group).append(node);
    flowNodes[name]=node;
  }
}
for(const [key,[label,color,container]] of Object.entries(flowRails)){
  const rail=document.createElement('div');
  rail.className='rail';
  rail.style.setProperty('--rail',color);
  document.getElementById(container).append(rail);
  flowLines[key]=rail;
  rail.textContent=label+' · High-Z';
}

function flowHex(value, width){
  return typeof value==='number'?'0x'+value.toString(16).toUpperCase().padStart(Math.ceil(width/4),'0'):'—';
}
function flowPhase(kind){
  if(kind.includes('decode'))return 'decode';
  if(kind.startsWith('cpu-fetch'))return 'fetch';
  if(/write|commit-flags|transfer-to-register/.test(kind))return 'store';
  if(kind==='memory-io')return 'execute';
  if(kind.startsWith('cpu-'))return 'execute';
  return null;
}
function flowDraw(frame){
  if(!frame){
    frame={cycle:0,kind:'Sin transferencias confirmadas',segments:[],signals:[]};
  }
  const active = Object.fromEntries(frame.segments.map(bus=>[bus.name,bus]));
  const word=frame.controlWord;
  document.getElementById('wordValue').textContent=typeof word==='number'?flowHex(word,40):'—';
  const activeSignals=new Set(frame.signals);
  bitCells.forEach((cell,index)=>{
    const enabled=activeSignals.has(flowSignalOrder[index]);
    cell.classList.toggle('on',enabled);
    cell.firstElementChild.textContent=typeof word==='number'?(enabled?'1':'0'):'—';
  });
  for(const node of Object.values(flowNodes))node.classList.remove('tx','rx');
  for(const [name,value] of Object.entries(frame.registers||{})){
    if(flowNodes[name])flowNodes[name].lastElementChild.textContent=flowHex(value,['PC','MAR'].includes(name)?9:8);
  }
  for(const [name,rail] of Object.entries(flowLines)){
    const bus=active[name];
    rail.classList.toggle('active',!!bus);
    rail.textContent=flowRails[name][0]+' · '+(bus?flowHex(bus.value,bus.widthBits):'High-Z');
    if(!bus)continue;
    flowNodes[bus.driver]?.classList.add('tx');
    for(const target of bus.receivers)flowNodes[target]?.classList.add('rx');
  }
  const phase=frame.cpuPhase;
  for(const item of document.querySelectorAll('[data-phase]')){
    item.classList.toggle('active',item.dataset.phase===phase);
    item.setAttribute('aria-pressed',String(item.dataset.phase===phase));
  }
  document.getElementById('frame').textContent='Ciclo '+frame.cycle+' · '+(frame.instruction?frame.instruction.mnemonic:frame.kind)+
    (frame.lookup?' · '+frame.lookup.level.toUpperCase()+' '+frame.lookup.outcome.toUpperCase():'');
  const transfers=frame.segments.filter(bus=>bus.driver!=='UC').map(bus=>
    bus.driver+(bus.receivers.length?' → '+bus.receivers.join(', '):' · conduce')+' · '+flowHex(bus.value,bus.widthBits));
  document.getElementById('paths').textContent=[
    transfers.join('     '),
    [frame.va!=null?'VA '+flowHex(frame.va,9):'',frame.pa!=null?'PA '+flowHex(frame.pa,8):''].filter(Boolean).join(' · '),
    frame.signals.length?frame.signals.join(' · '):''
  ].filter(Boolean).join('\n');
  const panel=document.getElementById('transfer');
  panel.replaceChildren();
  const buses=frame.segments.filter(item=>item.driver!=='UC');
  if(!buses.length){
    const note=document.createElement('p');
    note.className='subtle';
    note.textContent=frame.instruction?'La unidad de control reconoce '+frame.instruction.mnemonic+'.':
      frame.kind==='cpu-evaluate-alu'&&frame.alu?'ALU: '+frame.alu.operation+' · A='+frame.alu.a+' · B='+frame.alu.b+' · resultado='+frame.alu.result:
      'En este evento no se transfiere un dato entre buffers.';
    panel.append(note);
    return;
  }
  function terminal(label,name,role){
    const node=document.createElement('div'), caption=document.createElement('small'), title=document.createElement('b');
    node.className='terminal '+role;
    caption.textContent=label;title.textContent=name;node.append(caption,title);
    return node;
  }
  for(const bus of buses){
    const row=document.createElement('div');
    row.className='transfer';
    const wire=document.createElement('div'), value=document.createElement('b'), label=document.createElement('small');
    wire.className='wire';
    value.textContent=flowHex(bus.value,bus.widthBits)+(bus.widthBits<=9?' · '+bus.value:'');
    label.textContent=flowRails[bus.name][0];
    wire.append(value,document.createElement('i'),label);
    row.append(terminal('Emisor',bus.driver,'sender'),wire,
      terminal('Receptor',bus.receivers.join(', ')||'Sin captura','receiver'));
    panel.append(row);
  }
}
function inspectPhase(phase){
  const frame=visiblePhases.find(item=>item.cpuPhase===phase);
  if(frame)selectFlow(flowEvents.indexOf(frame));
}
function selectFlow(index){
  index=Number(index);
  if(!Number.isInteger(index)||!flowEvents[index])return;
  flowIndex=index;
  document.getElementById('flowEvents').value=String(index);
  document.getElementById('flowPrev').disabled=index===0;
  document.getElementById('flowNext').disabled=index===flowEvents.length-1;
  flowDraw(flowEvents[index]);
}
function browseFlow(direction){selectFlow(flowIndex+direction);}

function instructionHighlights(queue){
  const phases=['fetch','decode','execute','store'];
  const selected=new Map();
  for(const frame of queue){
    const phase=frame.cpuPhase;
    const transfers=frame.segments.filter(bus=>bus.driver!=='UC'&&bus.receivers.length);
    let score=transfers.length?2:0;
    if(phase==='fetch'&&transfers.some(bus=>bus.driver==='PC'&&bus.receivers.includes('MAR')))score=5;
    if(phase==='decode'&&frame.instruction)score=5;
    if(phase==='execute'&&/evaluate-alu|memory-io|emit|page-fault/.test(frame.kind))score=4;
    if(phase==='store'&&transfers.length)score=5;
    if(frame.kind==='memory-write-ram')score=6;
    if(!selected.has(phase)||score>selected.get(phase).score)selected.set(phase,{frame,score});
  }
  const highlights=phases.map(phase=>selected.get(phase)?.frame).filter(Boolean);
  return highlights.length?highlights.sort((a,b)=>a.cycle-b.cycle):queue.slice(-1);
}

function paintWires(state, frames, speed){
  const cpu=state.cpu;
  const values={...cpu.registers,PC:cpu.pc,MAR:cpu.mar,MDR:cpu.mdr,
    IR:cpu.ir.decoded?.mnemonic||cpu.ir.bytes.map(byte=>byte.toString(16).padStart(2,'0')).join(' '),
    ALU:cpu.alu.result,MMU:state.mmu.fault?'Fallo de página':state.mmu.fifo.length+' marcos',
    L1I:state.metrics.l1i.hits+' hits',L1D:state.metrics.l1d.hits+' hits',L2:state.metrics.l2.hits+' hits',
    RAM:'256 B',SWAP:'512 B',KBD:state.io.keyboard.count+' bytes',LCD:'8 bytes'};
  for(const [name,node] of Object.entries(flowNodes)){
    node.lastElementChild.textContent=typeof values[name]==='number'?flowHex(values[name],['PC','MAR'].includes(name)?9:8):values[name]||'';
  }
  let queue=frames||[];
  if(!queue.length&&state.lastEvent?.kind==='execution-control'&&flowEvents.length)return;
  if(!queue.length&&state.lastEvent){
    const e=state.lastEvent;
    queue=[{...e,signals:Object.keys(e.signals).filter(name=>e.signals[name]),segments:e.segments.filter(bus=>bus.driver)}];
  }
  let phase=queue.some(frame=>frame.kind.startsWith('cpu-fetch'))?'fetch':cpu.control.machine.phase;
  queue=queue.map(frame=>{
    phase=flowPhase(frame.kind)||phase;
    return {...frame,cpuPhase:phase};
  });
  const cursor={'cpu.pc':cpu.pc,'cpu.mar':cpu.mar,'cpu.mdr':cpu.mdr,'cpu.alu.a':cpu.alu.a,
    'cpu.alu.b':cpu.alu.b,'cpu.alu.result':cpu.alu.result,'cpu.alu.operation':cpu.alu.operation};
  for(const [name,value] of Object.entries(cpu.registers))cursor['cpu.registers.'+name]=value;
  for(const frame of queue.slice().reverse()){
    frame.registers={PC:cursor['cpu.pc'],MAR:cursor['cpu.mar'],MDR:cursor['cpu.mdr'],ALU:cursor['cpu.alu.result']};
    for(const name of Object.keys(cpu.registers))frame.registers[name]=cursor['cpu.registers.'+name];
    frame.alu={a:cursor['cpu.alu.a'],b:cursor['cpu.alu.b'],result:cursor['cpu.alu.result'],operation:cursor['cpu.alu.operation']};
    for(const change of frame.values||[])cursor[change.path]=change.before;
  }
  flowEvents=queue.filter(frame=>frame.kind!=='program-load');
  const picker=document.getElementById('flowEvents');
  picker.replaceChildren();
  for(const [index,frame] of flowEvents.entries()){
    const event=document.createElement('option');
    const buses=frame.segments.filter(bus=>bus.driver!=='UC'&&bus.receivers.length);
    event.value=String(index);
    event.textContent=(index+1)+'/'+flowEvents.length+' · '+(buses.length?
      buses.map(bus=>bus.driver+' → '+bus.receivers.join(', ')).join(' · '):frame.instruction?.mnemonic||frame.kind);
    picker.append(event);
  }
  picker.disabled=!flowEvents.length;
  visiblePhases=speed==='instruction'?instructionHighlights(flowEvents):flowEvents;
  for(const button of document.querySelectorAll('[data-phase]')){
    button.disabled=!visiblePhases.some(frame=>frame.cpuPhase===button.dataset.phase);
  }
  // Keep the result on screen. The phase buttons review events without advancing the CPU.
  const primary=visiblePhases.slice().reverse().find(frame=>
    frame.segments.some(bus=>bus.driver!=='UC'&&bus.receivers.length));
  if(flowEvents.length)selectFlow(flowEvents.indexOf(primary||visiblePhases.at(-1)));
  else{
    flowIndex=-1;
    document.getElementById('flowPrev').disabled=true;
    document.getElementById('flowNext').disabled=true;
    const placeholder=document.createElement('option');
    placeholder.textContent='Ejecuta una instrucción para ver su recorrido';
    picker.append(placeholder);
    flowDraw(null);
  }
}
