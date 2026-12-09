// Client recovery never resets or reloads the simulated machine.
let record=null,running=false,continuous=false,pendingAction=null,catalog=[],editingId=null,deleteId=null;
let instructionFrames=[], instructionBefore=null, keyboardPending=null, resumeAfterKeyboard=false;
let listedProgram=null, listedEpoch=null, listingRows=new Map(), lastAddress=null;
let p2Flight=null,p2Ticket=0,p2RunTimer=null,p2LastReply=Date.now(),p2Problem='',p2Waiting=false,p2CatalogReady=false;
function p2StopTimer(){clearTimeout(p2RunTimer);p2RunTimer=null;}
function p2Label(){
  const s=record&&record.state, age=Math.floor((Date.now()-p2LastReply)/1000);
  let title='CONECTANDO',kind='waiting';
  if(p2Problem){title='REQUIERE ATENCIÓN';kind='error';}
  else if(s&&s.execution.mode==='halted'){title='FINALIZADO';kind='done';}
  else if(s&&s.execution.mode==='error'){title='ERROR';kind='error';}
  else if(pendingAction==='pause'){title='PAUSANDO';kind='working';}
  else if(p2Waiting){title='ESPERANDO TECLADO';}
  else if(p2Flight){title=Date.now()-p2Flight.started>15000?'ESPERANDO RESPUESTA':'TRABAJANDO';kind='working';}
  else if(running){title='TRABAJANDO';kind='working';}
  else if(s){title=s.execution.mode==='running'?'LISTO PARA CONTINUAR':'EN PAUSA';kind='paused';}
  const status=document.getElementById('status');status.textContent=title;status.dataset.kind=kind;
  document.getElementById('health').textContent=p2Waiting?'La instrucción IN necesita caracteres. Escríbelos en Teclado.':
    s?'Ciclo '+s.clock.cycle+(p2Flight?' · '+age+' s desde la última respuesta':''):
    'Consultando el estado guardado…';
  document.getElementById('error').textContent=p2Problem;
  document.getElementById('recover').disabled=!!p2Flight;
  document.getElementById('nextInstruction').disabled=!s||!!p2Flight||running||p2Waiting||
    s.execution.mode==='halted'||!s.program.starts.length;
  const toggle=document.getElementById('runToggle');
  toggle.textContent=continuous||resumeAfterKeyboard?'Pausar':'Continuo';
  toggle.disabled=!(continuous||resumeAfterKeyboard)&&(!s||!!p2Flight||p2Waiting||s.execution.mode==='halted'||!s.program.starts.length);
  document.getElementById('sendKeyboard').disabled=!s||!!keyboardPending||s.io.keyboard.count===8;
  document.getElementById('loadProgram').disabled=!!p2Flight||!catalog.length;
  document.getElementById('loadArithmetic').disabled=!s||!!p2Flight;
  document.getElementById('restartProgram').disabled=!s||!s.program.starts.length||pendingAction==='restart';
}
function p2Call(method,args,onSuccess,replay){
  if(p2Flight)return false;
  p2Problem='';const ticket=++p2Ticket;
  const flight=p2Flight={ticket,started:Date.now(),attempt:0,timer:null};
  function fail(message){
    if(!p2Flight||p2Flight.ticket!==ticket)return;
    clearTimeout(flight.timer);p2Flight=null;running=false;continuous=false;resumeAfterKeyboard=false;
    if(keyboardPending){keyboardPending=null;keyboardNote('Entrada aún en el campo. Vuelve a pulsar Enviar.');}
    pendingAction=null;p2StopTimer();
    p2Problem=message+' El estado se conserva. Pulsa «Recuperar estado».';
    p2Label();
  }
  function attempt(){
    if(!p2Flight||p2Flight.ticket!==ticket)return;
    const attemptId=++flight.attempt;
    clearTimeout(flight.timer);
    flight.timer=setTimeout(()=>{
      if(!p2Flight||p2Flight.ticket!==ticket||flight.attempt!==attemptId)return;
      // Dispatch carries epoch/sequence/revision: replay the IDENTICAL request only.
      if(replay&&flight.attempt<2){attempt();return;}
      fail('La hoja no respondió a tiempo.');
    },45000);
    const runner=google.script.run.withSuccessHandler(result=>{
      if(!p2Flight||p2Flight.ticket!==ticket)return;
      clearTimeout(flight.timer);p2Flight=null;p2LastReply=Date.now();
      onSuccess(result);
      if(keyboardPending&&!p2Flight)sendKeyboard();
      p2Label();
    }).withFailureHandler(e=>{
      if(!p2Flight||p2Flight.ticket!==ticket||flight.attempt!==attemptId)return;
      const message=e&&e.message?e.message:String(e);
      if(replay&&flight.attempt<2&&/BUSY|timeout|timed out|temporar|internal error/i.test(message)){
        clearTimeout(flight.timer);flight.timer=setTimeout(attempt,1500);return;
      }
      fail(message);
    });
    runner[method](...args);
  }
  attempt();p2Label();return true;
}
function error(e){
  p2Problem=e&&e.message?e.message:String(e);running=false;p2StopTimer();p2Label();
}
function instructionAddress(cpu){
  const machine=cpu.control.machine;
  return machine.phase==='fetch'&&machine.stage==='address'&&!cpu.ir.loadedBytes?cpu.pc:machine.instructionStart;
}
function showProgram(state,epoch){
  const program=state.program, list=document.getElementById('programListing');
  if(listedProgram!==program.source||listedEpoch!==epoch){
    listedProgram=program.source;
    listedEpoch=epoch;
    listingRows=new Map();
    list.replaceChildren();
    const source=program.source.split(/\r?\n/);
    for(const entry of program.sourceMap){
      const row=document.createElement('li'), line=document.createElement('span'),
        address=document.createElement('span'), code=document.createElement('code');
      line.textContent=entry.line;
      address.textContent=flowHex(entry.address,9);
      code.textContent=source[entry.line-1]||'';
      row.append(line,address,code);
      list.append(row);
      listingRows.set(entry.address,row);
    }
  }
  const next=state.execution.mode==='halted'?null:instructionAddress(state.cpu);
  for(const [address,row] of listingRows){
    row.classList.toggle('current',address===next);
    row.classList.toggle('last',address===lastAddress);
    if(address===next)row.setAttribute('aria-current','step');
    else row.removeAttribute('aria-current');
  }
  const row=listingRows.get(next??lastAddress);
  if(row){
    const bounds=list.getBoundingClientRect(), target=row.getBoundingClientRect();
    if(target.top<bounds.top||target.bottom>bounds.bottom)list.scrollTop+=target.top-bounds.top-list.clientHeight/3;
  }
}
function showRamWrite(state){
  const summary=document.getElementById('ramWrite'), write=state.execution.lastRamWrite;
  if(!write){summary.textContent='RAM · sin escrituras en esta ejecución';return;}
  const page=state.mmu.pages[Math.floor(write.va/32)];
  const pa=page.present?page.pfn*32+write.va%32:null;
  const location=pa===null?'página en Swap':
    'PA '+flowHex(pa,8)+' · celda RAM!'+String.fromCharCode(66+pa%16)+(2+Math.floor(pa/16));
  summary.textContent='RAM · STORE de '+write.value+' ('+flowHex(write.value,8)+') · VA '+write.va+' · '+location;
}
function show(r, action){
  if(!r||!r.state){error('No se recibió un estado válido.');return;}
  if(!record||record.epoch!==r.epoch){
    instructionFrames=[];
    instructionBefore=null;
    lastAddress=null;
    document.getElementById('instructionStatus').textContent=r.state.program.starts.length?'Programa cargado':'Carga un programa para comenzar';
    document.getElementById('instructionResult').textContent='';
  }
  record=r;p2LastReply=Date.now();feedback('');
  const s=r.state;
  showRamWrite(s);
  p2Waiting=!!(s.execution.pendingRequest&&s.execution.pendingRequest.stage==='io'&&
    s.execution.pendingRequest.consume&&s.io.keyboard.count===0);
  const stopped=['halted','error'].includes(s.execution.mode)||p2Waiting;
  if(action==='instruction'){
    instructionFrames.push(...(r.flow||[]));
    if(r.instructionComplete||stopped||pendingAction){
      const decoded=instructionFrames.find(frame=>frame.instruction)?.instruction||s.cpu.ir.decoded;
      const count=s.cpu.control.machine.sequence+(s.execution.mode==='halted'?1:0);
      const start=instructionBefore?.address;
      if(r.instructionComplete)lastAddress=start;
      const sourceLine=s.program.sourceMap.find(row=>row.address===start)?.line;
      const source=sourceLine?s.program.source.split(/\r?\n/)[sourceLine-1].trim():'';
      const previous=instructionBefore?.registers||{};
      const changes=Object.keys(s.cpu.registers).filter(name=>previous[name]!==undefined&&previous[name]!==s.cpu.registers[name])
        .map(name=>name+': '+previous[name]+' → '+s.cpu.registers[name]);
      document.getElementById('instructionStatus').textContent=(r.instructionComplete?count+'. ':'')+(source||decoded?.mnemonic||'Instrucción en curso');
      document.getElementById('instructionResult').textContent=p2Waiting?'IN en espera. Envía caracteres para continuar.':
        [changes.join(' · '),s.execution.mode==='halted'?'Programa finalizado':'Siguiente PC: '+flowHex(s.cpu.pc,9)].filter(Boolean).join(' · ');
      paintWires(s,instructionFrames,action);
      if(r.instructionComplete||s.execution.mode==='error'){
        instructionFrames=[];
        instructionBefore=null;
      }
    }
  }else if(action!=='pause'&&action!=='type'){
    paintWires(s,r.flow,action);
  }
  showProgram(s,r.epoch);
  document.getElementById('lcd').textContent=s.ram.bytes.slice(s.io.lcd.basePa,s.io.lcd.basePa+8)
    .map(b=>b>=32&&b<=126?String.fromCharCode(b):' ').join('');
  document.getElementById('details').textContent=JSON.stringify(s.cpu.registers)+'\n'+s.clock.phase+
    '\nFIFO: '+s.mmu.fifo.join(',')+(s.mmu.fault?'\nPAGE FAULT: '+JSON.stringify(s.mmu.fault):'');
  const keyboard=s.io.keyboard;
  const queued=Array.from({length:keyboard.count},(_,i)=>
    String.fromCharCode(s.ram.bytes[keyboard.basePa+(keyboard.head+i)%keyboard.capacity])).join('');
  document.getElementById('keyboardQueue').textContent='Cola '+keyboard.count+'/8'+
    (queued?' · '+JSON.stringify(queued):' · vacía');
  document.getElementById('kbd').maxLength=Math.max(0,keyboard.capacity-keyboard.count);
  if(stopped){resumeAfterKeyboard=p2Waiting&&continuous;running=false;continuous=false;}
  p2StopTimer();
  if(pendingAction){
    const action=pendingAction;pendingAction=null;
    if(action==='restart')reset();
    else if(action==='reset'||action==='pause'&&s.execution.mode==='running')dispatch(action);
    else if(action!=='pause')dispatch(action);
  }else if(running){
    if(r.instructionComplete&&!continuous)running=false;
    else {
      const delay=r.instructionComplete?Number(document.getElementById('pace').value):0;
      p2RunTimer=setTimeout(()=>{if(running&&!p2Flight)dispatch('instruction');},delay);
    }
  }
  p2Label();p2EnsureCatalog();
}
function dispatch(action){
  if(p2Flight||!record)return;
  if(['step','instruction','pause'].includes(action)&&['halted','error'].includes(record.state.execution.mode))return;
  if(['step','instruction'].includes(action)&&p2Waiting){feedback('Envía texto al teclado para continuar.');return;}
  if((action==='step'||action==='instruction')&&record.state.execution.mode==='running'){
    pendingAction=action;running=false;dispatch('pause');return;
  }
  if(action==='step'){running=false;continuous=false;p2StopTimer();}
  if(action==='instruction'){
    running=true;
    const cpu=record.state.cpu;
    if(!instructionBefore)instructionBefore={address:instructionAddress(cpu),registers:cpu.registers};
  }
  if(['step','run','fast','instruction'].includes(action)&&!record.state.program.starts.length){
    running=false;feedback('Carga un programa antes de ejecutar.');p2Label();return;
  }
  const request={action,epoch:record.epoch,sequence:record.sequence+1,expectedRevision:record.state.revision};
  p2Call('P2_Dispatch',[request],r=>show(r,action),true);
}
function startInstruction(){
  if(running||p2Flight)return;
  continuous=false;
  dispatch('instruction');
}
function toggleRun(){
  if(continuous||resumeAfterKeyboard){pause();return;}
  if(p2Flight||!record||running)return;
  continuous=true;dispatch('instruction');
}
function pause(){
  running=false;continuous=false;resumeAfterKeyboard=false;p2StopTimer();
  if(p2Flight){pendingAction='pause';p2Label();return;}
  if(record?.state.execution.mode==='running')dispatch('pause');
  p2Label();
}
function reset(){
  if(!record?.state.program.starts.length)return;
  running=false;continuous=false;resumeAfterKeyboard=false;keyboardPending=null;p2StopTimer();
  if(p2Flight){pendingAction='restart';p2Label();return;}
  change('restart',{},()=>{
    document.getElementById('kbd').value='';
    keyboardNote('');
    feedback('Programa reiniciado. Ciclo 0.');
  });
}
function recoverState(){
  if(p2Flight)return;
  running=false;continuous=false;resumeAfterKeyboard=false;p2Waiting=false;p2CatalogReady=false;pendingAction=null;p2StopTimer();
  p2Call('P2_Read',[],r=>{
    if(r.state.execution.mode==='running')pendingAction='pause';show(r);
  },true);
}
function change(action,payload,onSuccess){
  if(p2Flight||!record)return;
  running=false;continuous=false;p2StopTimer();
  payload.expectedRevision=record.state.revision;
  p2Call('P2_Change',[action,payload],r=>{show(r);if(onSuccess)onSuccess();},false);
}
function loadDemo(){
  if(p2Flight||!record)return;
  if(!document.getElementById('demo').value){feedback('Selecciona un programa.');return;}
  running=false;continuous=false;resumeAfterKeyboard=false;p2StopTimer();pendingAction=null;
  p2Call('P2_LoadDemo',[document.getElementById('demo').value,record.state.revision],r=>{
    const item=catalog.find(entry=>entry.id===document.getElementById('demo').value);
    editingId=item?.editable?item.id:null;
    document.getElementById('programName').value=item?.editable?item.name:'';
    document.getElementById('source').value=r.state.program.source;
    catalogSelection();
    show(r);
  },false);
}
function loadEditor(message,onLoaded){
  if(p2Flight||!record)return;
  running=false;continuous=false;resumeAfterKeyboard=false;p2StopTimer();pendingAction=null;
  p2Call('P2_LoadEditor',[record.state.revision,editorSource()],r=>{
    show(r);
    if(message)feedback(message);
    if(onLoaded)onLoaded();
  },false);
}
function editorSource(){return document.getElementById('source').value;}
function selectProgram(){
  if(p2Flight||running)return;
  const item=catalog.find(entry=>entry.id===document.getElementById('demo').value);
  if(!item)return;
  p2Call('P2_GetProgram',[item.id],source=>{
    editingId=item.editable?item.id:null;
    document.getElementById('programName').value=item.editable?item.name:'';
    catalogSelection();
    document.getElementById('source').value=source;
    feedback('Programa abierto en el editor.');
  },false);
}
function newProgram(){
  if(p2Flight||!record)return;
  editingId=null;
  const name=document.getElementById('programName');
  name.value='';name.focus();
  catalogSelection();
  document.getElementById('source').value='';
  feedback('Escribe el código y pulsa Guardar nuevo.');
}
function prepareArithmetic(){
  if(p2Flight||!record)return;
  const a=document.getElementById('operandA').valueAsNumber;
  const b=document.getElementById('operandB').valueAsNumber;
  const info=document.getElementById('arithmeticInfo');
  if(![a,b].every(value=>Number.isInteger(value)&&value>=0&&value<=255)){
    info.textContent='Escribe dos enteros entre 0 y 255.';return;
  }
  const op=document.getElementById('arithmeticOperation').value;
  const symbol={add:'+',sub:'−',mul:'×'}[op];
  const name={add:'Suma',sub:'Resta',mul:'Multiplicación'}[op];
  const raw=op==='add'?a+b:op==='sub'?a-b:a*b;
  const expected=((raw%256)+256)%256;
  const source=op==='mul'
    ? ['MOV AX, 0','MOV BX, '+a,'MOV CX, '+b,'CMP CX, 0','JZ done',
       'loop: ADD AX, BX','DEC CX','JNZ loop','done: STORE [300], AX','HALT']
    : ['MOV AX, '+a,'MOV BX, '+b,(op==='add'?'ADD':'SUB')+' AX, BX','STORE [300], AX','HALT'];
  editingId=null;
  catalogSelection();
  const expression=a+' '+symbol+' '+b;
  document.getElementById('programName').value=name+' '+expression;
  document.getElementById('source').value=source.join('\n');
  info.textContent='Cargando '+expression+'…';
  const result=expression+' = '+raw+' · AX esperado: '+expected+(raw!==expected?' (8 bits)':'');
  loadEditor('',()=>{info.textContent=result+(op==='mul'?' · Se ejecuta con sumas repetidas.':'')+' Pulsa Siguiente instrucción.';});
}
function saveEditor(update){
  if(p2Flight||running||update&&!editingId)return;
  p2Call('P2_SaveEditor',[document.getElementById('programName').value,update?editingId:null,editorSource()],id=>{
    editingId=id;
    feedback('Guardado en el catálogo.');
    refreshCatalog(id);
  },false);
}
function catalogSelection(){
  const selected=document.getElementById('demo').value;
  document.getElementById('updateProgram').disabled=!editingId||editingId!==selected;
  document.getElementById('deleteProgram').disabled=!catalog.some(entry=>entry.id===selected&&entry.editable);
  deleteId=null;
  document.getElementById('deleteConfirm').hidden=true;
}
function deleteProgram(){
  if(p2Flight||running||document.getElementById('deleteProgram').disabled)return;
  deleteId=document.getElementById('demo').value;
  document.getElementById('deleteConfirm').hidden=false;
}
function confirmDelete(){
  if(p2Flight||running||!deleteId)return;
  const id=deleteId;
  p2Call('P2_DeleteProgram',[id],()=>{
    if(editingId===id)editingId=null;
    catalogSelection();
    feedback('Programa eliminado del catálogo.');
    refreshCatalog();
  },false);
}
function feedback(message){document.getElementById('feedback').textContent=message;}
function keyboardNote(message){document.getElementById('keyboardNote').textContent=message;}
function typeText(){
  const input=document.getElementById('kbd'), text=input.value;
  if(!text){keyboardNote('Escribe los caracteres que quieres enviar.');return;}
  if(!record||keyboardPending)return;
  if(/[^\x20-\x7e]/.test(text)){keyboardNote('Usa letras sin tilde, números o símbolos ASCII.');return;}
  keyboardPending=text;
  if(p2Flight){keyboardNote('Se enviará después de la instrucción actual.');p2Label();return;}
  sendKeyboard();
}
function sendKeyboard(){
  const text=keyboardPending, input=document.getElementById('kbd');
  if(!text||p2Flight||!record)return;
  const keyboard=record.state.io.keyboard;
  if(text.length>keyboard.capacity-keyboard.count){
    keyboardPending=null;
    keyboardNote('Solo caben '+(keyboard.capacity-keyboard.count)+' caracteres en la cola.');
    return;
  }
  const wasWaiting=p2Waiting;
  p2StopTimer();
  p2Call('P2_Change',['type',{text,expectedRevision:record.state.revision}],r=>{
    keyboardPending=null;
    if(input.value===text)input.value='';
    show(r,'type');
    if(resumeAfterKeyboard){resumeAfterKeyboard=false;continuous=true;dispatch('instruction');}
    else if(continuous){dispatch('instruction');}
    keyboardNote(wasWaiting&&!continuous?'Entrada recibida. Avanza IN y luego OUT para verla en el LCD.':'Entrada recibida.');
  },false);
}
function editRam(){
  const pa=document.getElementById('pa').valueAsNumber,value=document.getElementById('byte').valueAsNumber;
  if(!Number.isInteger(pa)||!Number.isInteger(value)){feedback('Escribe una dirección y un byte enteros.');return;}
  change('editRam',{pa,value});
}
function editReference(){
  const vpn=document.getElementById('vpn').valueAsNumber;
  if(!record||!Number.isInteger(vpn)||vpn<0||vpn>15)return;
  change('editPage',{vpn,referenced:!record.state.mmu.pages[vpn].referenced});
}
setInterval(p2Label,1000);
function p2EnsureCatalog(){if(!p2Flight&&!running&&!p2CatalogReady){p2CatalogReady=true;refreshCatalog();}}
function refreshCatalog(selected){
  if(p2Flight)return;
  p2Call('P2_CatalogList',[],items=>{
    catalog=items;
    const list=document.getElementById('demo'),previous=selected||list.value;
    list.replaceChildren();
    for(const item of items){
      const option=document.createElement('option');option.value=item.id;option.textContent=item.name;list.append(option);
    }
    if(items.some(item=>item.id===previous))list.value=previous;
    catalogSelection();
  },true);
}
recoverState();
