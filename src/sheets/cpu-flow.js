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
const flowBoard = document.getElementById('board');
const flowCanvas = document.getElementById('wires');
const flowContext = flowCanvas.getContext('2d');
let flowAnimation, flowTimer, flowFrame;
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
  if(/write|output|commit-flags|transfer-to-register/.test(kind))return 'store';
  if(kind.startsWith('cpu-'))return 'execute';
  return null;
}
function flowDraw(frame, duration){
  if(!frame){
    frame={cycle:0,kind:'Sin transferencias confirmadas',segments:[],signals:[]};
  }
  cancelAnimationFrame(flowAnimation);
  flowFrame=frame;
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
  for(const [name,rail] of Object.entries(flowLines)){
    const bus=active[name];
    rail.classList.toggle('active',!!bus);
    rail.textContent=flowRails[name][0]+' · '+(bus?flowHex(bus.value,bus.widthBits):'High-Z');
    if(!bus)continue;
    flowNodes[bus.driver]?.classList.add('tx');
    for(const target of bus.receivers)flowNodes[target]?.classList.add('rx');
  }
  const phase=flowPhase(frame.kind)||frame.cpuPhase;
  for(const item of document.querySelectorAll('[data-phase]'))item.classList.toggle('active',item.dataset.phase===phase);
  document.getElementById('frame').textContent='Ciclo '+frame.cycle+' · '+(frame.instruction?frame.instruction.mnemonic:frame.kind)+
    (frame.lookup?' · '+frame.lookup.level.toUpperCase()+' '+frame.lookup.outcome.toUpperCase():'');
  const transfers=frame.segments.filter(bus=>bus.driver!=='UC').map(bus=>
    bus.driver+(bus.receivers.length?' → '+bus.receivers.join(', '):' · conduce')+' · '+flowHex(bus.value,bus.widthBits));
  document.getElementById('paths').textContent=[
    transfers.join('     '),
    [frame.va!=null?'VA '+flowHex(frame.va,9):'',frame.pa!=null?'PA '+flowHex(frame.pa,8):''].filter(Boolean).join(' · '),
    frame.signals.length?frame.signals.join(' · '):''
  ].filter(Boolean).join('\n');
  if(!flowContext)return;
  const start=performance.now();
  const board=flowBoard.getBoundingClientRect();
  const scale=window.devicePixelRatio||1;
  flowCanvas.width=Math.ceil(board.width*scale);
  flowCanvas.height=Math.ceil(board.height*scale);
  flowContext.scale(scale,scale);
  function center(node){
    const rect=node.getBoundingClientRect();
    return [rect.left-board.left+rect.width/2,rect.top-board.top+rect.height/2];
  }
  const routes=[];
  for(const bus of frame.segments){
    if(!flowNodes[bus.driver]||!flowLines[bus.name])continue;
    const [x,y]=center(flowNodes[bus.driver]);
    const [,railY]=center(flowLines[bus.name]);
    const targets=bus.receivers.map(name=>flowNodes[name]).filter(Boolean);
    const positions=targets.length?targets.map(center):[[Math.min(x+38,board.width-8),railY]];
    for(const [tx,ty] of positions){
      const bend=tx===x?Math.min(x+14,board.width-8):tx;
      routes.push({points:[[x,y],[x,railY],[bend,railY],[bend,ty],[tx,ty]],color:flowRails[bus.name][1]});
    }
  }
  const animate=duration>0&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(now){
    const progress=animate?Math.min(1,(now-start)/duration):1;
    flowContext.clearRect(0,0,board.width,board.height);
    for(const {points,color} of routes){
      flowContext.strokeStyle=color;
      flowContext.globalAlpha=.78;
      flowContext.lineWidth=2.5;
      flowContext.beginPath();
      points.forEach(([x,y],index)=>index?flowContext.lineTo(x,y):flowContext.moveTo(x,y));
      flowContext.stroke();
      const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
      let distance=progress*lengths.reduce((a,b)=>a+b,0);
      for(let i=0;i<lengths.length;i++){
        const length=lengths[i];
        if(distance>length&&i<lengths.length-1){distance-=length;continue;}
        const [x,y]=points[i], [tx,ty]=points[i+1], fraction=length?Math.min(1,distance/length):1;
        flowContext.globalAlpha=1;
        flowContext.fillStyle=color;
        flowContext.shadowColor=color;
        flowContext.shadowBlur=10;
        flowContext.beginPath();
        flowContext.arc(x+(tx-x)*fraction,y+(ty-y)*fraction,4.5,0,Math.PI*2);
        flowContext.fill();
        flowContext.shadowBlur=0;
        break;
      }
    }
    if(progress<1)flowAnimation=requestAnimationFrame(draw);
  }
  draw(start);
}
window.addEventListener('resize',()=>flowDraw(flowFrame,0));
function stopFlowReplay(){clearTimeout(flowTimer);}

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
    if(!selected.has(phase)||score>selected.get(phase).score)selected.set(phase,{frame,score});
  }
  const highlights=phases.map(phase=>selected.get(phase)?.frame).filter(Boolean);
  return highlights.length?highlights.sort((a,b)=>a.cycle-b.cycle):queue.slice(-1);
}

function paintWires(state, frames, speed){
  clearTimeout(flowTimer);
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
  if(!queue.length&&state.lastEvent?.kind==='execution-control'&&flowFrame)return 0;
  if(!queue.length&&state.lastEvent){
    const e=state.lastEvent;
    queue=[{...e,signals:Object.keys(e.signals).filter(name=>e.signals[name]),segments:e.segments.filter(bus=>bus.driver)}];
  }
  if(!queue.length){flowDraw(null,0);return 0;}
  const transferFrames=queue.filter(frame=>frame.segments.some(bus=>bus.driver!=='UC')||frame.lookup||frame.kind==='page-fault');
  if(speed==='fast'){
    // The visual mode replays each event. Fast mode shows a recent transfer from the batch.
    const frame=transferFrames.at(-1)||queue.at(-1);
    flowDraw({...frame,cpuPhase:cpu.control.machine.phase},190);
    return 0;
  }
  let phase=flowFrame?.cpuPhase;
  queue=queue.map(frame=>{
    phase=flowPhase(frame.kind)||phase;
    return {...frame,cpuPhase:phase||cpu.control.machine.phase};
  });
  const animated=speed==='instruction'?instructionHighlights(queue):queue;
  const interval=speed==='instruction'?350:240;
  let index=0;
  function play(){
    flowDraw(animated[index++],Math.max(15,interval-10));
    if(index<animated.length)flowTimer=setTimeout(play,interval);
  }
  play();
  return animated.length*interval;
}
