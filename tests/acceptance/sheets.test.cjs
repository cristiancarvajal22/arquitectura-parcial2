const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {root}=require('../helpers/machine.cjs');
function environment(){
 const properties=new Map(),sheets=new Map();let held=false;
 function sheet(name){if(sheets.has(name))return sheets.get(name);const cells=new Map();
  let maxRows=1000,maxColumns=26;
  const s={name,getRange(row,col,rows=1,cols=1){if(typeof row==='string'){
   const m=/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(row);if(!m)throw new Error('Bad A1 '+row);
   const column=x=>[...x].reduce((v,c)=>v*26+c.charCodeAt(0)-64,0);row=Number(m[2]);col=column(m[1]);rows=m[4]?Number(m[4])-row+1:1;cols=m[3]?column(m[3])-col+1:1;}
   assert.ok(row+rows-1<=maxRows&&col+cols-1<=maxColumns,'Range exceeds sheet grid');
   const range={setValues(values){assert.equal(values.length,rows);for(let r=0;r<rows;r++){assert.equal(values[r].length,cols);for(let c=0;c<cols;c++)cells.set((row+r)+','+(col+c),values[r][c]);}return range;},
    setValue(v){cells.set(row+','+col,v);return range;},getValue(){const v=cells.get(row+','+col);return v===undefined?'':v;},
    getValues(){return Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>{const v=cells.get((row+r)+','+(col+c));return v===undefined?'':typeof v==='string'&&v.startsWith("'")?v.slice(1):v;}));},
    getDisplayValues(){return range.getValues().map(r=>r.map(String));},clearContent(){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)cells.delete((row+r)+','+(col+c));return range;}};
   for(const method of ['setNumberFormat','setFontWeight','setFontSize','setHorizontalAlignment','setBackground','setBackgrounds','setFontColor'])range[method]=()=>range;
   return range;},getLastRow(){return Math.max(1,...[...cells.keys()].map(k=>Number(k.split(',')[0])));},
   getMaxRows:()=>maxRows,getMaxColumns:()=>maxColumns,
   insertRowsAfter(row,count){assert.equal(row,maxRows);maxRows+=count;},
   insertColumnsAfter(col,count){assert.equal(col,maxColumns);maxColumns+=count;},
   setFrozenRows(){},setColumnWidths(){},setColumnWidth(){},cells};sheets.set(name,s);return s;}
 const spreadsheet={getSheetByName:n=>sheets.get(n)||null,insertSheet:sheet,setActiveSheet(){}};
 const props={getProperty:k=>properties.has(k)?properties.get(k):null,setProperty(k,v){properties.set(k,v);},setProperties(values){for(const [k,v]of Object.entries(values))properties.set(k,v);}};
 const ui={createMenu(){return {addItem(){return this;},addToUi(){}};},showSidebar(){}};
 const c=vm.createContext({console,SpreadsheetApp:{getActiveSpreadsheet:()=>spreadsheet,getUi:()=>ui,flush(){}},
  PropertiesService:{getScriptProperties:()=>props},LockService:{getScriptLock:()=>({tryLock(){if(held)return false;held=true;return true;},releaseLock(){held=false;}})},HtmlService:{createHtmlOutput:html=>({setTitle(){return this;}})}});
 vm.runInContext(fs.readFileSync(path.join(root,'dist/SimuladorP2.gs'),'utf8'),c,{filename:'SimuladorP2.gs'});
 return {c,sheets,properties};
}
test('Sheets setup, persistent load, actual OUT, render and coherent reset',()=>{
 const {c,sheets}=environment();c.P2_Setup();let record=c.P2_Read();assert.equal(record.state.profile.status,'proposal');
 record=c.P2_Change('activate',{});assert.equal(record.state.profile.status,'ready');
 record=c.P2_Change('load',{source:'MOV DX, 65\nOUT [LCD], DX\nHALT',expectedRevision:record.state.revision});
 for(let i=0;i<100&&record.state.execution.mode!=='halted';i++)record=c.P2_Dispatch({action:'run',epoch:record.epoch,sequence:record.sequence+1,expectedRevision:record.state.revision,limit:8});
 assert.equal(record.state.execution.mode,'halted');assert.equal(record.state.ram.bytes[232],65);
 assert.equal(sheets.get('LCD_P2_023').getRange('A5').getValues()[0][0],'A');
 assert.ok(sheets.get('Traza').getLastRow()>100);assert.equal(sheets.get('MMU_P2_011').getRange('A21').getValue(),15);
 const previous=record;record=c.P2_Dispatch({action:'reset',epoch:record.epoch,sequence:record.sequence+1,expectedRevision:record.state.revision});
 assert.equal(record.epoch,previous.epoch+1);assert.equal(record.state.profile.status,'ready');assert.equal(record.state.metrics.l1i.hits,0);assert.equal(record.state.cpu.pc,0);assert.equal(record.state.io.lcd.cursor,0);
 assert.equal(sheets.get('LCD_P2_023').getRange('A5').getValues()[0][0],' ');
});
test('sidebar client script compiles and does not use blocking prompt',()=>{
 const {c}=environment();const html=c.P2_Sidebar();new vm.Script(html.match(/<script>([\s\S]*)<\/script>/)[1]);assert.ok(!html.includes('ui.prompt'));
});
test('instruction stepping projects RAM, MMU, cache, keyboard and LCD before HALT',()=>{
 const {c,sheets}=environment();
 c.P2_Setup();
 let record=c.P2_Change('activate',{});
 const source='IN AX, [KBD]\nSTORE [300], AX\nOUT [LCD], AX\nHALT';
 record=c.P2_LoadEditor(record.state.revision,source);
 assert.equal(c.P2_ReadEditor(),source);
 record=c.P2_Change('type',{text:'U',expectedRevision:record.state.revision});
 const get=(sheet,range)=>sheets.get(sheet).getRange(range).getValues()[0][0];
 assert.equal(get('Teclado','B2'),1);
 assert.equal(get('RAM','B36'),85);
 for(let instruction=0;instruction<3;instruction++){
  for(let batch=0;batch<10;batch++){
   record=c.P2_Dispatch({action:'instruction',epoch:record.epoch,sequence:record.sequence+1,
    expectedRevision:record.state.revision});
   if(record.instructionComplete)break;
  }
  assert.equal(record.instructionComplete,true);
  assert.equal(get('Teclado','B2'),0);
  assert.notEqual(record.state.execution.mode,'halted');
  if(instruction===1){
   const write=record.state.execution.lastRamWrite;
   const page=record.state.mmu.pages[9];
   assert.equal(write.va,300);
   assert.equal(write.pa,page.pfn*32+12);
   assert.equal(get('MMU_P2_011','D15'),1);
   assert.equal(get('RAM','F18'),85);
   assert.equal(get('RAM',get('RAM','D18')),'55');
   assert.equal(get('Caches','C3'),record.state.metrics.l1d.misses);
  }
 }
 assert.equal(get('LCD_P2_023','A5'),'U');
 assert.equal(get('RAM','J36'),85);
 record=c.P2_Change('restart',{expectedRevision:record.state.revision});
 assert.equal(record.state.clock.cycle,0);
 assert.equal(get('RAM','A18'),'Sin STORE en esta ejecución');
 assert.equal(get('LCD_P2_023','A5'),' ');
});
test('editor load rejects invalid source without changing persistent state',()=>{
 const {c}=environment();c.P2_Setup();let record=c.P2_Change('activate',{});const before=JSON.stringify(c.P2_Read());
 assert.throws(()=>c.P2_Change('load',{source:'MOV AX, 999',expectedRevision:record.state.revision}));assert.equal(JSON.stringify(c.P2_Read()),before);
});
test('Swap grows to 33 columns and trace expands beyond the default grid',()=>{
 const {c,sheets}=environment();c.P2_Setup();
 assert.equal(sheets.get('Swap').getMaxColumns(),33);
 const trace=sheets.get('Traza');
 trace.getRange('A1000').setValue('Existing row');
 const record=c.P2_Change('activate',{});
 c.P2_Change('load',{source:'HALT',expectedRevision:record.state.revision});
 assert.equal(trace.getMaxRows(),1001);
 assert.equal(trace.getRange('A1000').getValue(),'Existing row');
 assert.equal(trace.getRange('E1001').getValue(),'program-load');
});
test('catalog saves a verified editor copy and reloads it without replacing built-in programs',()=>{
 const {c}=environment();
 c.P2_Setup();
 assert.equal(c.P2_CatalogList().length,3);
 const record=c.P2_Change('activate',{});
 c.P2_WriteEditor('MOV AX, 999\nHALT');
 const before=JSON.stringify(c.P2_Read());
 assert.match(c.P2_VerifyEditor().message,/Línea 1/);
 assert.throws(()=>c.P2_SaveEditor('Variante'));
 assert.equal(JSON.stringify(c.P2_Read()),before);
 c.P2_WriteEditor('MOV AX, 27\nHALT');
 const id=c.P2_SaveEditor('Variante');
 assert.equal(c.P2_CatalogList().length,4);
 assert.equal(JSON.stringify(c.P2_Read()),before);
 c.P2_WriteEditor('HALT');
 c.P2_SelectProgram(id);
 assert.equal(c.P2_ReadEditor(),'MOV AX, 27\nHALT');
 assert.equal(c.P2_LoadDemo(id,record.state.revision).state.program.source,'MOV AX, 27\nHALT');
});
test('cache lookup in STEP matches the visible panel and the ordered trace',()=>{
 const {c,sheets}=environment();
 c.P2_Setup();
 let record=c.P2_Change('activate',{});
 record=c.P2_Change('load',{source:'HALT',expectedRevision:record.state.revision});
 let lookup;
 for(let i=0;i<100&&!lookup;i++){
  record=c.P2_Dispatch({action:'step',epoch:record.epoch,sequence:record.sequence+1,expectedRevision:record.state.revision});
  lookup=record.state.lastEvent.lookup;
 }
 assert.equal(lookup.level,'l1i');
 assert.equal(lookup.outcome,'miss');
 assert.equal(sheets.get('Caches').getRange('B16').getValue(),'L1I MISS');
 const trace=sheets.get('Traza');
 assert.deepEqual(trace.getRange(trace.getLastRow(),14,1,2).getValues()[0],['L1I','miss']);
});

test('fast execution and instruction stepping use the same committed bus events',()=>{
 const {c,sheets}=environment();
 c.P2_Setup();
 c.P2_Change('activate',{});
 let record=c.P2_Change('load',{source:'MOV AX, 27\nOUT [LCD], AX\nHALT'});
 function dispatch(action,limit){
  record=c.P2_Dispatch({action,limit,epoch:record.epoch,sequence:record.sequence+1,expectedRevision:record.state.revision});
  return record;
 }
 const cycle=record.state.clock.cycle, frames=[];
 for(let i=0;i<12;i++){
  const batch=dispatch('instruction');
  frames.push(...batch.flow);
  if(batch.instructionComplete)break;
 }
 assert.equal(record.instructionComplete,true);
 assert.equal(record.state.cpu.registers.AX,27);
 assert.equal(record.state.cpu.control.machine.sequence,1);
 assert.ok(record.state.clock.cycle>cycle+8);
 assert.ok(frames.some(frame=>frame.segments.some(bus=>bus.driver==='PC'&&bus.receivers.includes('MAR'))));
 assert.equal(frames.find(frame=>frame.instruction).instruction.mnemonic,'MOV');
 const fetch=frames.find(frame=>frame.segments.some(bus=>bus.driver==='PC'));
 assert.ok(fetch.signals.includes('En_PC')&&fetch.signals.includes('Ld_MAR'));
 assert.equal(typeof fetch.controlWord,'number');
 for(let i=0;i<12&&record.state.execution.mode!=='halted';i++)dispatch('fast',64);
 assert.equal(record.state.execution.mode,'halted');
 assert.equal(record.state.ram.bytes[232],27);
 assert.equal(sheets.get('CPU').getRange('H4').getValue(),'FLUJO · CPU');
});

test('catalog handles collisions, inline sources, rename and deletion',()=>{
 const {c}=environment();
 c.P2_Setup();
 c.P2_WriteEditor('MOV AX, 27\nHALT');
 const original=c.P2_SaveEditor('Original',null);
 assert.throws(()=>c.P2_SaveEditor('Original',null),/Ya existe/);
 c.P2_WriteEditor('MOV AX, 35\nHALT');
 const renamed=c.P2_SaveEditor('Renombrado',original,'MOV AX, 35\nHALT');
 assert.equal(c.P2_GetProgram(renamed),'MOV AX, 35\nHALT');
 assert.equal(renamed,original);
 c.P2_SaveEditor('Aritmética editable','arithmetic','MOV AX, 32\nHALT');
 assert.equal(c.P2_GetProgram('arithmetic'),'MOV AX, 32\nHALT');
 c.P2_DeleteProgram(renamed);
 c.P2_DeleteProgram('arithmetic');
 assert.equal(c.P2_CatalogList().length,2);
});
