/** Shared bound-sheet application. State is stored once, under the clock lock. */
function P2_Clock() {
  return clockAppsScript(P2Machine.step,function(){
    var previous=clockPropertyStore(PropertiesService.getScriptProperties()).load();
    return P2Machine.create(previous?previous.state.profile:P2Machine.profile(false));
  });
}
function P2_InstallMenu(){SpreadsheetApp.getUi().createMenu('Simulador P2')
  .addItem('Abrir CPU visual','P2_OpenCpu').addItem('Abrir controles','P2_OpenControls')
  .addItem('Actualizar hojas de detalle','P2_RefreshSheets')
  .addItem('Preparar y abrir controles','P2_Setup').addToUi();}
function P2_Setup(){var record=P2_Clock().initialize();P2_Render(record.state);P2_EnsureSheet('Traza');
  P2_CatalogList();
  var editor=P2_EnsureSheet('Editor');if(!editor.getRange('A2').getValue())P2_WriteEditor(P2Catalog.get('arithmetic').source);
  P2_InstallMenu();P2_OpenControls();}
function P2_EnsureSheet(name){var ss=SpreadsheetApp.getActiveSpreadsheet();return ss.getSheetByName(name)||ss.insertSheet(name);}
function P2_EnsureGrid(sheet,rows,columns){
  var currentRows=sheet.getMaxRows(),currentColumns=sheet.getMaxColumns();
  if(currentRows<rows)sheet.insertRowsAfter(currentRows,rows-currentRows);
  if(currentColumns<columns)sheet.insertColumnsAfter(currentColumns,columns-currentColumns);
}
function P2_Read(){return P2_Clock().read();}
// Keep projection writes in the same order as committed simulator commands.
function P2_Projection(action){
  var lock=LockService.getDocumentLock&&LockService.getDocumentLock();
  if(!lock)return action();
  if(!lock.tryLock(0))throw new Error('BUSY');
  try{
    var result=action();
    SpreadsheetApp.flush();
    return result;
  }finally{lock.releaseLock();}
}
function P2_RefreshSheets(){return P2_Projection(function(){var record=P2_Read();P2_Render(record.state);});}
function P2_Change(action,payload){
  return P2_Projection(function(){return P2_CommitChange(action,payload);});
}
function P2_CommitChange(action,payload){
  var lock=LockService.getScriptLock();if(!lock.tryLock(0))throw new Error('BUSY');
  var store=clockPropertyStore(PropertiesService.getScriptProperties()),record,result;
  try{record=store.load();if(!record)throw new Error('Primero ejecuta P2_Setup.');
    if(payload&&payload.expectedRevision!==undefined&&payload.expectedRevision!==record.state.revision)throw new Error('STALE_REVISION');
    if(action==='activate'){
      if(record.state.execution.pendingRequest)throw new Error('BUSY');
      record.state=P2Machine.create(P2Machine.profile(true));record.epoch++;record.sequence=0;record.receipt=null;result={state:record.state,events:[]};
    }else if(action==='load'||action==='restart'){
      var loaded=record.state.program;
      if(action==='restart'&&!loaded.starts.length)throw new Error('Carga un programa antes de reiniciar.');
      var source=action==='restart'?loaded.source:payload.source;
      var origin=action==='restart'?loaded.origin:payload.origin||0;
      result=P2Machine.load(record.state,source,origin,true);
      if(result.status==='rejected')throw new Error(JSON.stringify(result.error));
      record.state=result.state;record.epoch++;record.sequence=0;record.receipt=null;
    }else if(action==='type'){
      result=P2Machine.type(record.state,payload.text);if(result.status==='rejected')throw new Error(JSON.stringify(result.error));
      record.state=result.state;record.sequence++;record.receipt=null;
    }else if(action==='editPage'){
      result=P2Machine.editPage(record.state,payload.vpn,{referenced:payload.referenced});if(result.status==='rejected')throw new Error(JSON.stringify(result.error));
      record.state=result.state;record.sequence++;record.receipt=null;
    }else if(action==='editRam'){
      result=P2Machine.editRam(record.state,payload.pa,payload.value);if(result.status==='rejected')throw new Error(JSON.stringify(result.error));
      record.state=result.state;record.sequence++;record.receipt=null;
    }else throw new Error('INVALID_ACTION');
    store.save(record);
  }finally{lock.releaseLock();}
  P2_AppendEvents(result.events,record.epoch);
  P2_Render(record.state,action==='load'||action==='restart'||action==='activate'?undefined:result.events);
  record.flow=P2_FlowFrames(result.events);
  return record;
}
function P2_Dispatch(request){
  return P2_Projection(function(){
    var output=P2_Clock().dispatch(request);
    P2_AppendEvents(output.events,output.epoch);
    P2_Render(output.state,request.action==='reset'?undefined:output.events);
    return {epoch:output.epoch,sequence:output.sequence,state:output.state,
      instructionComplete:output.instructionComplete===true,flow:P2_FlowFrames(output.events)};
  });
}
function P2_WithCatalog(action) {
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))throw new Error('BUSY');
  try {
    var sheet=P2_EnsureSheet('Catalogo P2');
    if(!sheet.getRange('A1').getValue()){
      var seeds=P2Catalog.list().map(function(entry){return [entry.id,entry.name,"'"+entry.source];});
      var rows=[['ID','Programa','Fuente ASM']].concat(seeds);
      sheet.getRange(1,1,rows.length,3).setValues(rows);
      sheet.setFrozenRows(1);
    }
    var entries=sheet.getRange(2,1,Math.max(1,sheet.getLastRow()-1),3).getValues();
    return action(sheet,entries);
  }finally{lock.releaseLock();}
}
function P2_CatalogList(){
  return P2_WithCatalog(function(sheet,entries){
    return entries.filter(function(row){return row[0]&&row[1];}).map(function(row){
      return {id:String(row[0]),name:String(row[1]),editable:true};
    });
  });
}
function P2_GetProgram(id) {
  return P2_WithCatalog(function(sheet,entries){
    var row=entries.find(function(entry){return entry[0]===id;});
    if(!row)throw new Error('Programa no encontrado.');
    return String(row[2]);
  });
}
function P2_ReadEditor(){
  var sheet=P2_EnsureSheet('Editor');
  return sheet.getRange(2,1,Math.max(1,sheet.getLastRow()-1),1).getDisplayValues().map(function(row){return row[0];}).join('\n');
}
function P2_CheckSource(source){
  var result=AsmParser.assemble(source,0);
  if(!result.ok)return {ok:false,message:result.errors.map(function(error){return 'Línea '+error.line+': '+error.message;}).join('\n')};
  if(!result.instructions.length)return {ok:false,message:'El programa está vacío.'};
  return {ok:true,message:'Fuente válida: '+result.bytes.length+' bytes.'};
}
function P2_VerifyEditor(source){return P2_CheckSource(source===undefined?P2_ReadEditor():source);}
function P2_SaveEditor(name,editingId,source){
  name=typeof name==='string'?name.trim():'';
  if(!name||name.length>70||/[\r\n]/.test(name))throw new Error('Escribe un nombre de hasta 70 caracteres.');
  return P2_WithCatalog(function(sheet,entries){
    source=source===undefined?P2_ReadEditor():source;
    var result=P2_CheckSource(source);
    if(!result.ok)throw new Error(result.message);
    var id=editingId||'user:'+name.toLowerCase();
    var index=entries.findIndex(function(row){return row[0]===(editingId||id);});
    if(editingId&&index<0)throw new Error('Selecciona un programa existente para editar.');
    if(editingId!==undefined&&entries.some(function(row,i){
      return (!editingId||i!==index)&&(row[0]===id||String(row[1]).toLowerCase()===name.toLowerCase());
    }))
      throw new Error('Ya existe un programa con ese nombre.');
    var row=index<0?sheet.getLastRow()+1:index+2;
    P2_EnsureGrid(sheet,row,3);
    sheet.getRange(row,1,1,3).setValues([[id,"'"+name,"'"+source]]);
    return id;
  });
}
function P2_DeleteProgram(id){
  if(typeof id!=='string'||!id)throw new Error('Selecciona un programa para eliminar.');
  return P2_WithCatalog(function(sheet,entries){
    var index=entries.findIndex(function(row){return row[0]===id;});
    if(index<0)throw new Error('Programa no encontrado.');
    sheet.getRange(index+2,1,1,3).clearContent();
    return true;
  });
}
function P2_SelectProgram(id){P2_WriteEditor(P2_GetProgram(id));}
function P2_LoadDemo(id,expectedRevision){
  return P2_LoadEditor(expectedRevision,P2_GetProgram(id));
}
function P2_LoadEditor(expectedRevision,source){
  return P2_Projection(function(){
    var record=P2_CommitChange('load',{source:source===undefined?P2_ReadEditor():source,origin:0,expectedRevision:expectedRevision});
    if(source!==undefined)P2_WriteEditor(record.state.program.source);
    return record;
  });
}
function P2_WriteEditor(source){var sheet=P2_EnsureSheet('Editor');sheet.getRange('A1').setValue('Ensamblador: una línea por celda; carga desde el panel');
  var rows=source.split('\n').map(function(line){return ["'"+line];});
  P2_EnsureGrid(sheet,rows.length+1,1);
  sheet.getRange(2,1,Math.max(1,sheet.getLastRow()-1),1).clearContent();
  sheet.getRange(2,1,rows.length,1).setNumberFormat('@').setValues(rows);sheet.setColumnWidth(1,650);}
function P2_Render(state,events){
  var cpu=P2_EnsureSheet('CPU'),c=state.cpu;
  var registers=[['Registro','Decimal','Hexadecimal']];['AX','BX','CX','DX'].forEach(function(k){registers.push([k,c.registers[k],c.registers[k].toString(16).toUpperCase().padStart(2,'0')]);});
  [['PC',c.pc],['MAR',c.mar],['MDR',c.mdr]].forEach(function(x){registers.push([x[0],x[1],x[1].toString(16).toUpperCase().padStart(x[0]==='MDR'?2:3,'0')]);});
  var waiting=state.execution.pendingRequest&&state.execution.pendingRequest.stage==='io'&&state.execution.pendingRequest.consume&&state.io.keyboard.count===0;
cpu.getRange('E2:F3').setValues([['Estado confirmado',c&&state.execution.mode==='halted'?'FINALIZADO':state.execution.mode==='error'?'ERROR':waiting?'ESPERANDO TECLADO':state.execution.mode==='running'?'EN EJECUCIÓN (último lote)':'EN PAUSA'],['Actualizado (UTC)',new Date().toISOString()]]);
cpu.getRange('A1').setValue('Los Anunakis · Computadora de 8 bits');cpu.getRange('A2:D2').setValues([['Estado',state.execution.mode,'Perfil',state.profile.status]]);
  cpu.getRange('C5:C11').setNumberFormat('@');
  cpu.getRange(4,1,registers.length,3).setValues(registers);cpu.getRange('E4:F9').setValues([['Indicador','Valor'],['ZF',c.flags.ZF?1:0],['CF',c.flags.CF?1:0],['SF',c.flags.SF?1:0],['Ciclo',state.clock.cycle],['Micro paso',state.clock.microStep]]);
  cpu.getRange('A14:B16').setValues([['Fase',state.clock.phase],['IR (bytes)',c.ir.bytes.map(function(b){return b.toString(16).padStart(2,'0');}).join(' ')],['Instrucción',c.ir.decoded?c.ir.decoded.mnemonic:'']]);
  var busRows=[['Segmento','Nivel','Valor','Emisor','Receptores']];Object.keys(state.buses).forEach(function(k){var b=state.buses[k];busRows.push([k,b.level,b.value===null?'High-Z':b.value,b.drivers.join(', '),b.receivers.join(', ')]);});
  cpu.getRange(19,1,busRows.length,5).setValues(busRows);cpu.setColumnWidth(1,230);cpu.setColumnWidths(2,5,130);
  cpu.getRange(20,1,busRows.length-1,5).setBackgrounds(busRows.slice(1).map(function(row){
    return Array(5).fill(row[1]==='Z'?'#F2F2F2':'#D9EAD3');
  }));
  P2_RenderCpuFlow(cpu,state,events);
  // Unchanged memory and peripheral views already describe the confirmed state.
  var changed={}, locationChanged=false;
  (events||[]).forEach(function(event){event.changes.forEach(function(change){
    changed[change.path.split('.')[0]]=true;
    if(/^execution\.lastRamWrite(\.|$)|^mmu\.pages\.\d+\.(pfn|present)$/.test(change.path))locationChanged=true;
  });});
  var full=!events;
  if(full||changed.mmu||changed.execution){
  var mmu=P2_EnsureSheet('MMU_P2_011'),rows=mmuPageTableRows(state.mmu.pages).rows;
  mmu.getRange('A1').setValue('Tabla de páginas · estado activo');mmu.getRange('A2:D2').setValues([['Marcos reemplazables',7,'FIFO',state.mmu.fifo.join(' → ')]]);
  var fault=state.mmu.fault;mmu.getRange('A3:F3').setValues([fault?['PAGE FAULT',fault.vpn,'PFN',fault.victimPfn,fault.stage,fault.transferredBytes+'/32']:['Sin Page Fault','','','','','']]);
  mmu.getRange('A3:F3').setBackground(fault?'#F4CCCC':'#E2F0D9');mmu.getRange(5,1,17,6).setValues(rows.map(function(r){return r.map(function(v){return v===null?'':v;});}));mmu.setFrozenRows(5);
  var pending=state.execution.pendingRequest;
  mmu.getRange('E2:F2').setValues([['Offset',pending?pending.va%32:'']]);
  mmu.getRange('A4:F4').setValues([['Víctima VPN',fault&&pending&&pending.victim!==null?pending.victim:'','Dirty víctima',fault&&pending?pending.victimDirty:false,'VA',pending?pending.va:'']]);
  mmu.getRange('G2:H3').setValues([
    ['Cabeza FIFO (PFN)',state.mmu.fifo.length?state.mmu.fifo[0]:'Vacía'],
    ['Selección',fault&&pending?(pending.victim===null?'Marco libre':'Víctima FIFO'):'—']
  ]);
  mmu.getRange('A6:F21').setBackgrounds(state.mmu.pages.map(function(p){var color=p.pinned?'#FFF2CC':fault&&fault.vpn===p.vpn?'#F4CCCC':p.present?'#E2F0D9':'#F2F2F2';return Array(6).fill(color);}));
  mmu.getRange('A5:F5').setFontWeight('bold').setBackground('#243746').setFontColor('#FFFFFF');
  }
  if(full||changed.ram||locationChanged)P2_RenderRam(state,full||changed.ram,full||locationChanged);
  if(full||changed.swap){
  var swap=P2_EnsureSheet('Swap'),swapRows=[['VPN'].concat(Array.from({length:32},function(_,i){return i;}))];
  P2_EnsureGrid(swap,17,33);
  state.swap.pages.forEach(function(page,vpn){swapRows.push([vpn].concat(page));});swap.getRange(1,1,17,33).setValues(swapRows);swap.setColumnWidths(1,33,38);
  }
  if(full||changed.caches||changed.metrics){
  var cache=P2_EnsureSheet('Caches'),rates=cacheMetricsRates(state.metrics),stats=[['Nivel','Hits','Misses','Hit rate']];
  ['l1i','l1d','l2'].forEach(function(k){stats.push([k.toUpperCase(),rates[k].hits,rates[k].misses,rates[k].hitRate]);});cache.getRange('A1:D4').setValues(stats);cache.getRange('D2:D4').setNumberFormat('0.00%');
  var lines=[['Línea','Válida','Tag','Dirty','B0','B1','B2','B3','B4','B5','B6','B7']];
  [['L1I',state.caches.l1i],['L1D',state.caches.l1d]].concat(state.caches.l2.lines.map(function(l,i){return ['L2-'+i,l];})).forEach(function(x){lines.push([x[0],x[1].valid?1:0,x[1].tag===null?'':x[1].tag,x[1].dirty?1:0].concat(x[1].bytes));});
  cache.getRange(6,1,7,12).setValues(lines);cache.getRange('A14:D14').setValues([['FIFO L2',state.caches.l2.fifo.join(' → '),'Page Faults',state.metrics.pageFaults]]);
  var event=(events||[]).slice().reverse().find(function(item){return item.lookup;})||state.lastEvent,lookup=event&&event.lookup;
  var lookupLevel=lookup?lookup.level.toUpperCase():'';
  var tag=lookup&&Number.isInteger(event.pa)?Math.floor(event.pa/8):null;
  var cacheLabel=lookup?lookupLevel+' '+lookup.outcome.toUpperCase():'—';
  cache.getRange('A16:F16').setValues([['Búsqueda del paso',cacheLabel,'Tag',tag===null?'—':tag,'Fase',event?event.kind:'—']]);
  cache.getRange('B16').setBackground(lookup?lookup.outcome==='hit'?'#D9EAD3':'#FCE8B2':'#F2F2F2');
  cache.getRange(7,1,lines.length-1,12).setBackgrounds(lines.slice(1).map(function(row){
    var levelMatches=row[0]===lookupLevel||(lookupLevel==='L2'&&row[0].indexOf('L2-')===0);
    return Array(12).fill(lookup&&lookup.outcome==='hit'&&tag!==null&&levelMatches&&row[1]&&row[2]===tag?'#D9EAD3':'#FFFFFF');
  }));
  cache.getRange('A1:D1').setFontWeight('bold').setBackground('#243746').setFontColor('#FFFFFF');
  }
  if(full||changed.io){
    lcdRenderSnapshot(state);P2_EnsureSheet('LCD_P2_023').getRange('A2').setValue('Video RAM · estado activo del simulador');
    var k=KeyboardQueue.view(state),kbd=P2_EnsureSheet('Teclado');kbd.getRange('A1:B5').setValues([['Cola de teclado',"'"+k.text],['Cantidad',k.count],['Head',k.head],['Tail',k.tail],['Capacidad',8]]);
  }
  var control=P2_EnsureSheet('Señales'),sigrows=[['Bit','Señal','Activa','Estado']];P2Machine.signals.forEach(function(k,i){sigrows.push([i,k,state.cpu.control.signals[k]?1:0,k.indexOf('En_')===0?(state.cpu.control.signals[k]?'Conduce':'High-Z'):'']);});
  control.getRange(1,1,sigrows.length,4).setValues(sigrows);
  var word=state.cpu.control.word;
  control.getRange('F1:G2').setValues([['Palabra (decimal)',word===null?'—':word],
    ['Palabra (40 bits)',word===null?'—':"'"+word.toString(2).padStart(40,'0')]]);
  control.getRange(2,3,P2Machine.signals.length,1).setBackgrounds(sigrows.slice(1).map(function(row){
    return [row[2]?'#D9EAD3':'#F2F2F2'];
  }));
  cpu.getRange('A4:C4').setFontWeight('bold').setBackground('#243746').setFontColor('#FFFFFF');
  control.getRange('A1:D1').setFontWeight('bold').setBackground('#243746').setFontColor('#FFFFFF');
}
function P2_RenderRam(state,writeBytes,markLocation){
  var ram=P2_EnsureSheet('RAM');
  var write=state.execution.lastRamWrite;
  var page=write&&state.mmu.pages[Math.floor(write.va/32)];
  var pa=page&&page.present?page.pfn*32+write.va%32:null;
  var cell=pa===null?'':String.fromCharCode(66+pa%16)+(2+Math.floor(pa/16));
  if(writeBytes){
    var grid=[['PA'].concat(Array.from({length:16},function(_,i){return i.toString(16).toUpperCase();}))];
    var decimal=[['PA decimal'].concat(Array.from({length:16},function(_,i){return '+'+i;}))];
    for(var row=0;row<16;row++){
      var start=row*16, bytes=state.ram.bytes.slice(start,start+16);
      grid.push([start.toString(16).toUpperCase().padStart(2,'0')].concat(bytes.map(function(b){return b.toString(16).toUpperCase().padStart(2,'0');})));
      decimal.push([start].concat(bytes));
    }
    ram.getRange(1,1,17,17).setNumberFormat('@').setValues(grid);
    ram.getRange(21,1,17,17).setValues(decimal);
    ram.setColumnWidths(1,17,44);
    ram.getRange('A19').setValue('E0–E7 teclado · E8–EF LCD · F0–FF reservado');
  }
  ram.getRange('A18:G18').setValues([write?['Último STORE','VA '+write.va,
    pa===null?'En Swap':'PA 0x'+pa.toString(16).toUpperCase().padStart(2,'0'),
    cell,'Valor escrito',write.value,'0x'+write.value.toString(16).toUpperCase().padStart(2,'0')]:
    ['Sin STORE en esta ejecución','','','','','','']]);
  if(markLocation)ram.getRange(2,2,16,16).setBackgrounds(Array.from({length:16},function(_,row){
    return Array.from({length:16},function(_,column){return row*16+column===pa?'#BBF7D0':'#FFFFFF';});
  }));
}
function P2_AppendEvents(events,epoch){if(!events.length)return;var sheet=P2_EnsureSheet('Traza');
  P2_EnsureGrid(sheet,1,15);
  if(!sheet.getRange('A1').getValue())sheet.getRange('A1:M1').setValues([['Época','Evento','Revisión','Ciclo','Fase','VA','PA','Bytes','Emisores','Receptores','Señales','Micro-palabra','Cambios JSON']]);
  sheet.getRange('N1:O1').setValues([['Caché','Resultado']]);
  var last=sheet.getLastRow()>1?sheet.getRange(sheet.getLastRow(),1,1,2).getValues()[0]:[0,0];
  var fresh=events.filter(function(e){return last[0]!==epoch||e.id>last[1];});if(!fresh.length)return;
  var rows=fresh.map(function(e){return [epoch,e.id,e.revisionAfter,e.cycle,e.kind,e.va===null?'':e.va,e.pa===null?'':e.pa,e.bytes.join(' '),
    e.segments.filter(function(b){return b.driver;}).map(function(b){return b.name+':'+b.driver;}).join(' | '),
    e.segments.filter(function(b){return b.receivers.length;}).map(function(b){return b.name+':'+b.receivers.join(',');}).join(' | '),
    Object.keys(e.signals).filter(function(k){return e.signals[k];}).join(' '),e.controlWord===null?'':e.controlWord,JSON.stringify(e.changes),
    e.lookup?e.lookup.level.toUpperCase():'',e.lookup?e.lookup.outcome:''];});
  var start=sheet.getLastRow()+1;
  P2_EnsureGrid(sheet,start+rows.length-1,15);
  sheet.getRange(start,1,rows.length,15).setValues(rows);sheet.setFrozenRows(1);
}
function P2_OpenControls(){SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutput(P2_Sidebar()).setTitle('Simulador · controles'));}
function P2_OpenCpu(){
  var ss=SpreadsheetApp.getActiveSpreadsheet();
  ss.setActiveSheet(P2_EnsureSheet('CPU'));
  var html=HtmlService.createHtmlOutput(P2_Sidebar(true)).setWidth(1160).setHeight(780);
  SpreadsheetApp.getUi().showModelessDialog(html,'Los Anunakis · CPU visual');
}
function P2_FlowFrames(events){
  return (events||[]).filter(function(event){return event.kind!=='execution-control';}).map(function(event){
    return {cycle:event.cycle,kind:event.kind,va:event.va,pa:event.pa,lookup:event.lookup||null,
      controlWord:event.controlWord,bytes:event.bytes,
      values:event.changes.filter(function(change){
        return /^cpu\.(registers\.[A-Z]+|pc|mar|mdr|alu\.(a|b|result|operation))$/.test(change.path);
      }),
      instruction:event.kind==='cpu-fetch-decode'?(event.changes.find(function(change){
        return change.path==='cpu.ir.decoded';
      })||{}).after||null:null,
      signals:Object.keys(event.signals).filter(function(name){return event.signals[name];}),
      segments:event.segments.filter(function(bus){return bus.driver;})};
  });
}
function P2_RenderCpuFlow(cpu,state,events){
  var frames=P2_FlowFrames(events&&events.length?events:state.lastEvent?[state.lastEvent]:[]);
  var activity={};
  frames.forEach(function(frame){
    frame.segments.forEach(function(bus){
      activity[bus.driver]=(activity[bus.driver]||0)|1;
      bus.receivers.forEach(function(name){activity[name]=(activity[name]||0)|2;});
    });
  });
  var latest=frames.slice().reverse().find(function(frame){
    return frame.segments.some(function(bus){return bus.driver!=='UC';});
  })||frames[frames.length-1];
  var names=[['PC','MAR','MDR','IR','ALU','UC'],['AX','BX','CX','DX','L1I','L1D'],
    ['MMU','L2','RAM','SWAP','KBD','LCD']];
  var rows=[['FLUJO · CPU','DORADO: EMITE','CIAN: RECIBE','VERDE: AMBOS','CICLO',state.clock.cycle]];
  var colors=[['#172836','#72501a','#145a74','#126451','#172836','#172836']];
  names.forEach(function(group){
    rows.push(group);
    colors.push(group.map(function(name){return ['#263c4b','#72501a','#145a74','#126451'][activity[name]||0];}));
  });
  rows.push(['SEGMENTO','EMISOR','VALOR (HEX)','RECEPTOR','ESTADO','CICLO']);
  colors.push(Array(6).fill('#172836'));
  var active=latest?latest.segments:[];
  var segments=[['internalAddress','Dir. virtual'],['internalData','Datos CPU'],['externalAddress','Dir. física'],
    ['externalData','Datos externos'],['internalControl','Control CPU'],['externalControl','Control externo']];
  segments.forEach(function(pair){
    var bus=active.find(function(item){return item.name===pair[0];});
    rows.push([pair[1],bus?bus.driver:'—',bus?'0x'+bus.value.toString(16).toUpperCase():'—',
      bus?bus.receivers.join(', ')||'—':'—',bus?'ACTIVO':'HIGH-Z',latest?latest.cycle:'—']);
    colors.push(Array(6).fill(bus?'#235063':'#263c4b'));
  });
  rows.push(['Señales',latest?latest.signals.filter(function(name){return /^En_|^Ld_/.test(name);}).join(' '):'—',
    'Micropasos del lote',frames.length,'LCD',"'"+state.ram.bytes.slice(state.io.lcd.basePa,state.io.lcd.basePa+8)
      .map(function(byte){return byte>=32&&byte<=126?String.fromCharCode(byte):'·';}).join('')]);
  colors.push(Array(6).fill('#172836'));
  P2_EnsureGrid(cpu,15,13);
  cpu.getRange(4,8,rows.length,6).setValues(rows).setBackgrounds(colors)
    .setFontColor('#FFFFFF').setFontWeight('bold');
}
