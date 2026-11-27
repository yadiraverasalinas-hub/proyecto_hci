'use strict';
(() => {
  const root=document.querySelector('#admin-root');
  const credential='medalert.admin.local.v1';
  const make=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node;};
  async function digest(value){
    const bytes=new TextEncoder().encode(value);
    const result=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(result),byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  function showEditor(){
    root.replaceChildren(window.MedAlertCatalog.editor(()=>{}));
    const close=make('button','Cerrar administración');close.type='button';close.className='button button-secondary';
    close.addEventListener('click',showGate);root.append(close);
  }
  function showGate(){
    root.replaceChildren();
    const setup=!localStorage.getItem(credential);
    const form=make('form','');form.className='catalog-editor';
    form.append(make('h2',setup?'Configurar acceso en este navegador':'Ingresar'));
    const label=make('label',setup?'Crea un código de al menos 8 caracteres':'Código de administración');
    const input=document.createElement('input');input.type='password';input.minLength=8;input.required=true;input.autocomplete=setup?'new-password':'current-password';
    label.append(input);form.append(label);
    const enter=make('button',setup?'Crear acceso':'Entrar');enter.className='button button-primary';form.append(enter);
    const status=make('p','');status.setAttribute('role','status');form.append(status);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(!form.reportValidity())return;
      const hash=await digest(input.value);
      if(setup){
        try {localStorage.setItem(credential,hash);} catch {status.textContent='No se pudo guardar el acceso en este navegador.';return;}
      } else if(hash!==localStorage.getItem(credential)) {status.textContent='Código incorrecto.';return;}
      input.value='';showEditor();
    });
    root.append(form);
  }
  showGate();
})();
