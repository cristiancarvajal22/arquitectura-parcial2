const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../..');

class Element{
  constructor(tag,dataset={}){this.tag=tag;this.dataset=dataset;this.children=[];this.attributes={};this.handlers={};this.textContent='';this.href='';}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  setAttribute(key,value){this.attributes[key]=value;}
  addEventListener(name,handler){this.handlers[name]=handler;}
  click(){this.handlers.click();}
  find(tag){const result=[];for(const child of this.children){if(child.tag===tag)result.push(child);result.push(...child.find(tag));}return result;}
}

function portal(){
  const grid=new Element('div'),count=new Element('span'),spanish=new Element('button',{lang:'es'}),english=new Element('button',{lang:'en'}),
    all=new Element('button',{filter:'all'}),theory=new Element('button',{filter:'theory'}),practice=new Element('button',{filter:'practice'}),
    isa=new Element('a',{linkEs:'https://github.com/example/docs/es/ISA.md',linkEn:'https://github.com/example/docs/en/ISA.md'}),
    alt=new Element('img',{altEs:'Logo español',altEn:'English logo'}),title=new Element('h1',{i18n:'heroTitle'});
  const groups={'[data-lang]':[spanish,english],'[data-filter]':[all,theory,practice],'[data-i18n]':[title],'[data-alt-es]':[alt],'[data-link-es]':[isa]};
  const document={documentElement:{lang:'es'},title:'',createElement:tag=>new Element(tag),getElementById:id=>id==='videoGrid'?grid:count,querySelectorAll:selector=>groups[selector]||[]};
  const context=vm.createContext({window:{},document,URL,localStorage:{getItem:()=>null,setItem:()=>{}}});
  for(const name of ['videos.js','site.js'])vm.runInContext(fs.readFileSync(path.join(root,'assets',name),'utf8'),context,{filename:name});
  return {grid,count,spanish,english,all,theory,practice,isa,alt,title,document,videos:context.window.ANUNAKIS_VIDEOS};
}

test('portal exposes all eight theory/practice pairs with real owner distribution',()=>{
  const p=portal();
  assert.equal(p.videos.length,16);
  assert.equal(new Set(p.videos.map(v=>`${v.pair}/${v.kind}`)).size,16);
  assert.deepEqual(Object.fromEntries(['Joseph','Cristian','Marcelo'].map(name=>[name,p.videos.filter(v=>v.owner===name).length])),{Joseph:5,Cristian:5,Marcelo:6});
  assert.equal(p.grid.children.length,16);
  assert.match(p.count.textContent,/11 de 16 publicados/);
  assert.equal(p.grid.find('iframe').length,11);
  assert.equal(p.videos.filter(v=>v.owner==='Joseph'&&v.url&&v.ccEs===false&&v.ccEn===false).length,5);
  assert.equal(p.videos.filter(v=>v.owner==='Marcelo'&&v.url&&v.ccEs===true&&v.ccEn===true).length,6);
});

test('switching language and filtering updates the gallery and documentation links',()=>{
  const p=portal();p.english.click();
  assert.equal(p.document.documentElement.lang,'en');
  assert.match(p.document.title,/Final Exam/);
  assert.match(p.isa.href,/\/docs\/en\/ISA.md$/);
  assert.equal(p.alt.alt,'English logo');
  p.theory.click();assert.equal(p.grid.children.length,8);
  p.practice.click();assert.equal(p.grid.children.length,8);
  p.spanish.click();assert.equal(p.document.documentElement.lang,'es');
  assert.match(p.isa.href,/\/docs\/es\/ISA.md$/);
});

test('HTTPS videos remain playable while pending captions are labelled honestly',()=>{
  const p=portal(),i=p.videos.findIndex(v=>!v.url);
  p.videos[i].url='https://www.youtube.com/watch?v=abcdefghijk';p.videos[i].ccEs=true;
  p.all.click();assert.equal(p.grid.find('iframe').length,12);
  assert.match(p.grid.children[i].find('span').at(-1).textContent,/Subtítulos ES\/EN pendientes/);
  p.videos[i].ccEn=true;p.all.click();
  assert.equal(p.grid.find('iframe').length,12);
  assert.ok(p.grid.find('iframe').some(f=>/youtube-nocookie\.com\/embed\/abcdefghijk/.test(f.src)));
  assert.match(p.count.textContent,/12 de 16 publicados/);
  assert.equal(p.grid.children[i].find('span').some(el=>el.textContent==='Subtítulos ES/EN pendientes'),false);
  p.videos[i].url='javascript:alert(1)';p.all.click();
  assert.equal(p.grid.find('iframe').length,11);
});

test('page uses the supplied logo and accessible navigation landmarks',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<main id="main">/);
  assert.match(html,/class="skip" href="#main"/);
  assert.match(html,/assets\/logo-los-anunakis\.webp/);
  assert.equal(fs.existsSync(path.join(root,'assets','logo-los-anunakis.webp')),true);
});
