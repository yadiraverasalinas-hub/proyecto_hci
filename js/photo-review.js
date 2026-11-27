'use strict';
window.MedAlertPhotos = (() => {
  const labels={name:'Nombre y concentración',presentation:'Presentación',manufacturer:'Fabricante',lot:'Lote',expiry:'Vencimiento',registration:'Registro sanitario'};
  const sides={front:'Frente',back:'Reverso'};
  const signals={damaged:'Daño en el empaque',moisture:'Humedad o manchas',label:'Deterioro de etiqueta',seal:'Posible manipulación de sello'};
  const cache=new WeakMap();

  function el(tag,text,css){const n=document.createElement(tag);if(text)n.textContent=text;if(css)n.className=css;return n;}
  function button(text,act){const n=el('button',text,'button button-secondary');n.type='button';n.addEventListener('click',act);return n;}
  function quality(pixels,width,height,originalWidth,originalHeight){
    let sum=0,square=0,edges=0,n=0;
    const gray=i=>.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2];
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
      const i=(y*width+x)*4,v=gray(i);sum+=v;square+=v*v;edges+=Math.abs(4*v-gray(i-4)-gray(i+4)-gray(i-4*width)-gray(i+4*width));n++;
    }
    const mean=sum/Math.max(n,1),contrast=Math.sqrt(Math.max(0,square/Math.max(n,1)-mean*mean));
    if(Math.min(originalWidth,originalHeight)<180)return 'Resolución baja. Acércate y vuelve a fotografiar la etiqueta.';
    if(mean<42)return 'La imagen está muy oscura. Usa luz uniforme y evita tapar la caja.';
    if(contrast<15&&mean>228)return 'La foto está muy clara o tiene reflejos. Cambia el ángulo.';
    if(contrast<16||edges/Math.max(n,1)<1.5)return 'Hay poco detalle visible. Comprueba el enfoque y repite esta cara si no lees las letras.';
    return 'Comprueba que el nombre, el lote y la fecha se vean completos.';
  }
  function prepare(file){
    if(!cache.has(file))cache.set(file,(async()=>{
      if(!file.type.startsWith('image/')||file.size>10*1024*1024)throw Error('Usa una imagen de hasta 10 MB.');
      const url=URL.createObjectURL(file),im=new Image();
      try{
        im.src=url;await im.decode();
        const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
        let ratio=Math.min(1,256/Math.max(im.width,im.height));
        canvas.width=Math.max(1,Math.round(im.width*ratio));canvas.height=Math.max(1,Math.round(im.height*ratio));
        g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(im,0,0,canvas.width,canvas.height);
        const note=quality(g.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,im.width,im.height);
        return {note};
      }finally{URL.revokeObjectURL(url);}
    })().catch(error=>{cache.delete(file);throw error;}));
    return cache.get(file);
  }
  function findings(result){
    const box=el('section',null,'photo-findings');
    box.append(el('h3','Observaciones de la IA sobre las fotos'));
    box.append(el('p',result.photos.some(p=>!p.usable)
      ? 'Análisis visual parcial. Revisa las indicaciones de cada cara.'
      : 'Análisis visual completado en este dispositivo. Confirma las señales directamente en la caja.'));
    for(const p of result.photos) box.append(el('p',sides[p.side]+' · '+(p.usable?'':'Foto no evaluable. ')+p.note));

    for(const f of result.findings)box.append(el('p',signals[f.key]+' · '+sides[f.side]+'. '+f.detail));
    return box;
  }
  function watch(images,onResult) {
    const box=el('section',null,'photo-review');
    box.setAttribute('aria-label','Revisión visual del empaque');
    const status=el('p','Analizando el estado visible de las fotos en este dispositivo…');
    status.setAttribute('role','status');
    box.append(el('h3','Revisión visual con IA'),status);
    const tips = {damaged:'Comprueba si las esquinas o bordes están aplastados o rotos.',moisture:'Comprueba si las marcas son humedad o parte de la impresión.',label:'Revisa si la etiqueta está físicamente rota o despegada.',seal:'Examina de cerca el cierre y el sello de seguridad.'};
    async function assess() {
      const result={photos:[],findings:[]};
      let failed=false;
      for(const {side,file} of images) {
        try {
          const {note}=await prepare(file);
          const assessment=note.startsWith('Comprueba que') ? await window.MedAlertVisualModel.analyze(file) : {usable:false,note};
          result.photos.push({side,usable:assessment.usable,note:assessment.note});
          if(assessment.key)result.findings.push({key:assessment.key,side,detail:tips[assessment.key]});
        } catch {
          failed=true;result.photos.push({side,usable:false,note:'El análisis no pudo finalizar. Reintenta o revisa esta cara manualmente.'});
        }
      }
      if(!box.isConnected)return;
      onResult(result);box.replaceChildren(findings(result));
      if(failed)box.append(button('Reintentar análisis visual',()=>{box.replaceChildren(status);assess();}));
    }
    box.ready=assess();return box;
  }
  return {watch,findings,quality,labels};
})();
