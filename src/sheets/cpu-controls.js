// Client recovery never resets or reloads the simulated machine.
let record=null,running=false,pendingAction=null,runMode='fast',catalog=[],editingId=null,deleteId=null;
let p2Flight=null,p2Ticket=0,p2RunTimer=null,p2LastReply=Date.now(),p2Problem='',p2Waiting=false,p2CatalogReady=false;
function p2StopTimer(){clearTimeout(p2RunTimer);p2RunTimer=null;}
function p2Label(){
  const s=record&&record.state, age=Math.floor((Date.now()-p2LastReply)/1000);
  let title='CONECTANDO',kind='waiting';
  if(p2Problem){title='REQUIERE ATENCIÓN';kind='error';}
  else if(s&&s.execution.mode==='halted'){title='FINALIZADO';kind='done';}
  else if(s&&s.execution.mode==='error'){title='ERROR';kind='error';}
  else if(p2Waiting){title='ESPERANDO TECLADO';}
  else if(p2Flight){title=Date.now()-p2Flight.started>15000?'ESPERANDO RESPUESTA':'TRABAJANDO';kind='working';}
  else if(running){title='TRABAJANDO';kind='working';}
  else if(s){title=s.execution.mode==='running'?'LISTO PARA CONTINUAR':'EN PAUSA';kind='paused';}
  const status=document.getElementById('status');status.textContent=title;status.dataset.kind=kind;
  document.getElementById('health').textContent=s?
    'Último ciclo confirmado: '+s.clock.cycle+' · Respuesta hace '+age+' s'+
    (s.execution.mode==='running'&&!running&&!p2Flight?' · Pulsa Ejecutar rápido para continuar.':''):
    'Consultando el estado guardado en la hoja…';
  document.getElementById('error').textContent=p2Problem;
  document.getElementById('recover').disabled=!!p2Flight;
}
function p2Call(method,args,onSuccess,replay){
  if(p2Flight)return false;
  p2Problem='';const ticket=++p2Ticket;
  const flight=p2Flight={ticket,started:Date.now(),attempt:0,timer:null};
  function fail(message){
    if(!p2Flight||p2Flight.ticket!==ticket)return;
    clearTimeout(flight.timer);p2Flight=null;running=false;p2Waiting=false;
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
      onSuccess(result);p2Label();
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
function show(r, action){
  if(!r||!r.state){error('No se recibió un estado válido.');return;}
  record=r;p2LastReply=Date.now();feedback('');
  const s=r.state;
  p2Waiting=!!(s.execution.pendingRequest&&s.execution.pendingRequest.stage==='io'&&
    s.execution.pendingRequest.consume&&s.io.keyboard.count===0);
  const animationTime=paintWires(s,r.flow,action);
  document.getElementById('lcd').textContent=s.ram.bytes.slice(s.io.lcd.basePa,s.io.lcd.basePa+8)
    .map(b=>b>=32&&b<=126?String.fromCharCode(b):' ').join('');
  document.getElementById('details').textContent=JSON.stringify(s.cpu.registers)+'\n'+s.clock.phase+
    '\nFIFO: '+s.mmu.fifo.join(',')+(s.mmu.fault?'\nPAGE FAULT: '+JSON.stringify(s.mmu.fault):'');
  if(['halted','error'].includes(s.execution.mode)||p2Waiting)running=false;
  p2StopTimer();
  if(pendingAction){
    const action=pendingAction;pendingAction=null;
    if(!['halted','error'].includes(s.execution.mode)||action==='reset')dispatch(action);
  }else if(running){
    if(runMode==='instruction'&&r.instructionComplete)running=false;
    else p2RunTimer=setTimeout(()=>{if(running&&!p2Flight)dispatch(runMode);},runMode==='fast'?0:animationTime);
  }
  p2Label();p2EnsureCatalog();
}
function dispatch(action){
  if(p2Flight||!record)return;
  if((action==='step'||action==='instruction')&&record.state.execution.mode==='running'){
    pendingAction=action;running=false;dispatch('pause');return;
  }
  if(action==='step'){running=false;p2StopTimer();}
  if(action==='instruction'){running=true;runMode=action;}
  if(['step','run','fast','instruction'].includes(action)&&!record.state.program.starts.length){
    running=false;feedback('Carga un programa antes de ejecutar.');p2Label();return;
  }
  const request={action,epoch:record.epoch,sequence:record.sequence+1,expectedRevision:record.state.revision,limit:action==='fast'?64:8};
  p2Call('P2_Dispatch',[request],r=>show(r,action),true);
}
function startInstruction(){if(!running)dispatch('instruction');}
function startRun(mode){
  if(p2Flight||!record)return;
  if(record.state.execution.mode==='halted'){p2Label();return;}
  running=true;runMode=mode||'fast';p2Waiting=false;p2StopTimer();dispatch(runMode);
}
function pause(){running=false;p2StopTimer();if(p2Flight){pendingAction='pause';return;}dispatch('pause');}
function reset(){running=false;p2StopTimer();if(p2Flight){pendingAction='reset';return;}dispatch('reset');}
function recoverState(){
  if(p2Flight)return;
  running=false;p2Waiting=false;p2CatalogReady=false;pendingAction=null;p2StopTimer();
  p2Call('P2_Read',[],r=>{
    if(r.state.execution.mode==='running')pendingAction='pause';show(r);
  },true);
}
function change(action,payload){
  if(p2Flight||!record)return;
  running=false;p2StopTimer();
  payload.expectedRevision=record.state.revision;
  p2Call('P2_Change',[action,payload],show,false);
}
function loadDemo(){
  if(p2Flight||!record)return;
  if(!document.getElementById('demo').value){feedback('Selecciona un programa.');return;}
  running=false;p2StopTimer();pendingAction=null;
  p2Call('P2_LoadDemo',[document.getElementById('demo').value,record.state.revision],r=>{
    const item=catalog.find(entry=>entry.id===document.getElementById('demo').value);
    editingId=item?.editable?item.id:null;
    document.getElementById('programName').value=item?.editable?item.name:'';
    catalogSelection();
    show(r);
  },false);
}
function loadEditor(){
  if(p2Flight||!record)return;
  running=false;p2StopTimer();pendingAction=null;
  p2Call('P2_LoadEditor',[record.state.revision],show,false);
}
function selectProgram(){
  if(p2Flight||running)return;
  const item=catalog.find(entry=>entry.id===document.getElementById('demo').value);
  if(!item)return;
  p2Call('P2_SelectProgram',[item.id],()=>{
    editingId=item.editable?item.id:null;
    document.getElementById('programName').value=item.editable?item.name:'';
    catalogSelection();
    feedback('Fuente copiada a la pestaña Editor. Edita desde A2.');
  },false);
}
function verifyEditor(){
  if(p2Flight||running)return;
  p2Call('P2_VerifyEditor',[],r=>feedback(r.message),false);
}
function newProgram(){
  if(p2Flight||running)return;
  editingId=null;
  const name=document.getElementById('programName');
  name.value='';name.focus();
  catalogSelection();
  feedback('Escribe código en la pestaña Editor desde A2. Luego usa Guardar nuevo.');
}
function saveEditor(update){
  if(p2Flight||running||update&&!editingId)return;
  p2Call('P2_SaveEditor',[document.getElementById('programName').value,update?editingId:null],id=>{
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
function typeText(){change('type',{text:document.getElementById('kbd').value});}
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
