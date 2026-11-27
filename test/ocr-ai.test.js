'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/ocr-ai.js'),'utf8');
function service(){
  const window={
    MedAlertOCR:{normalizeExpiry(value){
      const match=/^(\d{2})\/(\d{4})$/.exec(value);
      return match?match[2]+'-'+match[1]:/^\d{4}-\d{2}$/.test(value)?value:'';
    }}
  };
  vm.runInNewContext(source,{window});
  return window.MedAlertOCRAI;
}
test('AI fills only fields supported by a literal readable OCR fragment',()=>{
  const ai=service();
  const answer={name:{value:'ASPIRIN 500 mg',evidence:'ASPIRIN 500 mg',side:'front'},
    expiry:{value:'08/2028',evidence:'EXP 08/2028',side:'back'},
    manufacturer:{value:'Laboratorio Inventado',evidence:'Laboratorio Inventado',side:'back'}};
  const fields=ai.validate(answer,[{side:'front',confidence:91,text:'ASPIRIN 500 mg\nCaja x 20'},
    {side:'back',confidence:85,text:'MFG 03/2025\nEXP 08/2028'}]);
  assert.equal(fields.name,'ASPIRIN 500 mg');
  assert.equal(fields.expiry,'2028-08');
  assert.equal(fields.manufacturer,undefined);
});
test('AI abstains on blurry, unrelated and contradictory text',()=>{
  const ai=service(),raw={name:{value:'ASPIRIN',evidence:'ASPIRIN',side:'front'},lot:{value:'AA1',evidence:'LOT AA1',side:'back'}};
  const results=[{side:'front',confidence:20,text:'ASPIRIN'}, {side:'back',confidence:80,text:'LOT AA1\nLOT BB2\nWelcome to our website'}];
  const suggestion=ai.validate(raw,results,{lot:[{source:'LOT AA1'},{source:'LOT BB2'}]});
  assert.equal(Object.keys(suggestion).length,0);
});
