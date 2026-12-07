const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=require('../tests/helpers/machine.cjs').files.concat([
 'assembler/catalog.js','core/clock.js','core/clock-store.js',
 'sheets/lcd-view.js','sheets/marcelo-app.js'
]);
const panelRoot=path.join(root,'src','sheets');
const panel=fs.readFileSync(path.join(panelRoot,'cpu-panel.html'),'utf8')
 .replace('<!-- P2_FLOW_CLIENT -->',()=>fs.readFileSync(path.join(panelRoot,'cpu-flow.js'),'utf8'))
 .replace('<!-- P2_CONTROLS_CLIENT -->',()=>fs.readFileSync(path.join(panelRoot,'cpu-controls.js'),'utf8'))
 .replace(/\r\n/g,'\n');
const VM=require('node:vm');
new VM.Script(panel.match(/<script>([\s\S]*)<\/script>/)[1],{filename:'cpu-panel.html'});
const out='/** Generated from src by scripts/build-marcelo.cjs. No credentials. */\n'+files.map(file=>
 '\n// ===== '+file+' =====\n'+fs.readFileSync(path.join(root,'src',file),'utf8').replace(/\r\n/g,'\n')).join('\n')+
 '\nfunction P2_Sidebar(){return '+JSON.stringify(panel)+'.replace("<!-- P2_SIGNAL_ORDER -->",function(){return "const flowSignalOrder = "+JSON.stringify(P2Machine.signals)+";";});}\nfunction onOpen(){P2_InstallMenu();}\n';
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const target=path.join(root,'dist/SimuladorP2.gs');
const publicFunctions=['P2_Setup','P2_OpenControls','P2_Read','P2_Change','P2_Dispatch',
 'P2_LoadDemo','P2_LoadEditor','P2_CatalogList','P2_SelectProgram','P2_VerifyEditor',
 'P2_SaveEditor','P2_DeleteProgram','P2_OpenCpu','P2_GetProgram','P2_RefreshSheets'];
const facade=publicFunctions.map(name=>
 'function '+name+'() { return P2BoundProject.'+name+'.apply(null, arguments); }').join('\n');
const bound='/** Paquete P2 aislado de las vistas MMU y LCD existentes. */\n'+
 'var P2BoundProject = (function () {\n'+out+'\nreturn { '+
 publicFunctions.map(name=>name+': '+name).concat('open: onOpen').join(', ')+' };\n}());\n'+
 facade+'\nfunction onOpen() { return P2BoundProject.open(); }\n';
for(const [file,source] of [[target,out],[path.join(root,'dist/SimuladorP2-vinculado.gs'),bound]]){
 new VM.Script(source,{filename:path.basename(file)});
 if(process.argv.includes('--check')){
  if(!fs.existsSync(file)||fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n')!==source)
   throw new Error('Regenerate '+path.basename(file));
 }else fs.writeFileSync(file,source);
}
console.log('Apps Script bundle verified:',Buffer.byteLength(out),'bytes');
