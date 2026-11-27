'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
function load(name,extra={}){
  const box={window:{},crypto:webcrypto,...extra};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8'),box);
  return box.window;
}
const ocr=load('ocr').MedAlertOCR;
const read=(text,confidence=90)=>ocr.extractCandidates([{text,label:'Reverso',side:'back',confidence}]);
test('fills a split name on the reverse and extracts quantity from noisy OCR',()=>{
  const value=read('PARACETAMOL”\na PARACETAMOL >\n: | 500 mg\n0 20 COMPRIMIDOS EFG AX\nSe 20 COMPRIMIDOS | »\nVcto. AGO 2028\nRS EN-12345');
  assert.equal(value.name,'PARACETAMOL 500 mg');
  assert.equal(value.presentation,'20 COMPRIMIDOS');
  assert.equal(value.expiry,'2028-08');
  assert.equal(value.registration,'EN-12345');
});
test('low quality, conflicting pack counts and manufacture dates stay unresolved',()=>{
  assert.equal(read('Lote: AB-12',30).lot,'');
  assert.equal(read('20 tabletas\n50 tabletas').presentation,'');
  assert.equal(read('Fecha de fabricación: 03/2028').expiry,'');
});
test('saves, reopens and edits seeded and custom demo references',()=>{
  const stored=new Map(), localStorage={getItem:key=>stored.get(key),setItem:(key,v)=>stored.set(key,v)};
  const open=()=>load('catalog',{localStorage}).MedAlertCatalog;
  const c=open(),entry={name:'Producto de la exposición',strength:'2,5 mg',presentation:'Caja x 8'};
  const id=c.saveReference('',entry);
  assert.equal(open().size,31);
  assert.equal(open().findMatches({name:entry.name+' 2.5 mg'})[0].medicine.id,id);
  assert.equal(open().findMatches({name:entry.name+' 25 mg'})[0].strengthScore,0);
  c.saveReference('MED-001',{...entry,name:'Referencia corregida'});
  assert.equal(open().records().find(r=>r.id==='MED-001').name,'Referencia corregida');
  assert.throws(()=>c.saveReference('',{}),/Completa/);
});
test('dark, overexposed and undersized captures have recovery guidance',()=>{
  const api=load('photo-review').MedAlertPhotos;
  for(const [tone,width,expected] of [[0,500,/oscura/],[255,500,/clara/],[128,80,/Resolución/]]){
    assert.match(api.quality(new Uint8Array(64*64*4).fill(tone),64,64,width,width),expected);
  }
});
