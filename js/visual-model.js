'use strict';

// The text prototypes and image encoder belong to the same MobileCLIP checkpoint.
window.MedAlertVisualModel = (() => {
  const base = new URL('assets/vision/', document.baseURI);
  let loading;
  const cache = new WeakMap();
  function runtime() {
    if (window.ort) return Promise.resolve(window.ort);
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = new URL('ort.wasm.min.js',base);
      script.onload = () => resolve(window.ort);
      script.onerror = () => {script.remove();reject(Error('No se pudo cargar el motor de visión.'));};
      document.head.append(script);
    });
  }
  async function load() {
    const ort = await runtime();
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = base.href;
    const response = await fetch(new URL('descriptions.json',base));
    if (!response.ok) throw Error('No se pudieron cargar las referencias visuales.');
    const vectors = await response.json();
    const session = await ort.InferenceSession.create(new URL('mobileclip-s0-fp16.onnx',base).href,{executionProviders:['wasm']});
    return {ort,vectors,session};
  }
  async function scoreView(ctx,model) {
    const {ort,vectors,session}=model;
    const size=256*256;
    const pixels=ctx.getImageData(0,0,256,256).data;
    const rgb=new Float32Array(size*3);
    for(let i=0;i<size;i++) for(let channel=0;channel<3;channel++) rgb[channel*size+i]=pixels[i*4+channel]/255;
    const input=new ort.Tensor('float32',rgb,[1,3,256,256]);
    let output;
    try {
      output=(await session.run({pixel_values:input})).image_embeds;
      const embedding=output.data, norm=Math.hypot(...embedding);
      return Object.fromEntries(Object.entries(vectors).map(([key,v])=>
        [key,v.reduce((sum,x,i)=>sum+x*embedding[i],0)/norm]));
    } finally {input.dispose();output?.dispose();}
  }
  function interpret(scores) {
    // Similarity margins abstain when different descriptions are equally plausible.
    if (scores.package < .18 || scores.package-scores.other < .025) return {usable:false,note:'No se distingue con claridad un empaque de medicamento. Centra la caja y repite la foto.'};
    const ranked = ['ordinary','damaged','moisture','label','seal'].sort((a,b)=>scores[b]-scores[a]);
    const candidate = ranked[0];
    if (candidate==='ordinary' || scores[candidate]-scores[ranked[1]]<.02 || scores[candidate]-scores.ordinary<.035)
      return {usable:true,note:'La IA no distingue una irregularidad específica en esta vista. Examina el empaque por ambos lados.'};
    return {usable:true,key:candidate,note:'La apariencia de esta cara sugiere revisar el empaque de cerca.'};
  }
  async function run(file) {
    const model=await (loading ||= load().catch(error=>{loading=null;throw error;}));
    const bitmap=await createImageBitmap(file);
    try {
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const scale=256/Math.max(bitmap.width,bitmap.height);
      const w=bitmap.width*scale,h=bitmap.height*scale;
      ctx.fillStyle='#ececec';ctx.fillRect(0,0,256,256);
      ctx.drawImage(bitmap,(256-w)/2,(256-h)/2,w,h);
      const overview=interpret(await scoreView(ctx,model));
      if(bitmap.width===bitmap.height) return overview;
      const side=Math.min(bitmap.width,bitmap.height);
      ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,256,256);
      const center=interpret(await scoreView(ctx,model));
      if(overview.key && center.key && overview.key!==center.key)
        return {usable:true,note:'Las vistas del empaque son ambiguas. Revisa los bordes y el cierre directamente.'};
      if(overview.key || !center.usable)return overview;
      return center;
    } finally {bitmap.close();}
  }
  function analyze(file) {
    if (!cache.has(file)) cache.set(file,run(file).catch(e=>{cache.delete(file);throw e;}));
    return cache.get(file);
  }
  return {analyze};
})();
