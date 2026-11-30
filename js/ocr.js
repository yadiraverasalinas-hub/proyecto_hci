'use strict';

const MedAlertOCR = (() => {
  const fieldNames = Object.freeze({
    name: 'Nombre y concentración', presentation: 'Presentación', manufacturer: 'Fabricante',
    lot: 'Lote', expiry: 'Vencimiento', registration: 'Registro sanitario'
  });
  const libraryUrl = 'assets/ocr/tesseract.min.js';
  const workerOptions = {
    workerPath: 'assets/ocr/worker.min.js',
    corePath: 'assets/ocr/tesseract-core-lstm.js',
    langPath: 'assets/ocr',
    workerBlobURL: false
  };
  let libraryPromise;

  function loadLibrary() {
    if (window.Tesseract?.createWorker) return Promise.resolve();
    if (libraryPromise) return libraryPromise;
    libraryPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = libraryUrl;
      script.async = true;
      script.onload = () => {
        if (window.Tesseract?.createWorker) resolve();
        else reject(new Error('Tesseract.js se cargó sin inicializarse correctamente.'));
      };
      script.onerror = () => reject(new Error('No se pudo cargar Tesseract.js. Revisa tu conexión e inténtalo de nuevo.'));
      document.head.append(script);
    }).catch(error => {
      libraryPromise = null;
      throw error;
    });
    return libraryPromise;
  }

  async function recognizeImages(images, onProgress = () => {}) {
    if (!images.length || images.some(image => !image.file)) {
      throw new Error('Selecciona al menos una foto del empaque.');
    }

    let worker;
    let activeLabel = 'Preparación';
    try {
      await loadLibrary();
      worker = await window.Tesseract.createWorker('spa+eng', 1, {
        ...workerOptions,
        logger: message => onProgress({
          label: activeLabel,
          status: message.status,
          progress: Number.isFinite(message.progress) ? message.progress : 0
        })
      });
      const results = [];
      for (const image of images) {
        activeLabel = image.label;
        onProgress({ label: activeLabel, status: 'recognizing text', progress: 0 });
        const bytes = new Uint8Array(await image.file.arrayBuffer());
        let { data } = await worker.recognize(bytes);
        if ((!data.text.trim() || data.confidence < 55) && worker.setParameters) {
          await worker.setParameters({tessedit_pageseg_mode:'11'});
          const retry = (await worker.recognize(bytes)).data;
          if (retry.text.trim() && (!data.text.trim() || retry.confidence > data.confidence)) data = retry;
          await worker.setParameters({tessedit_pageseg_mode:'6'});
        }
        results.push({
          side: image.side,
          label: image.label,
          text: data.text.trim(),
          confidence: Number.isFinite(data.confidence) ? Math.round(data.confidence) : null
        });
      }
      return results;
    } finally {
      if (worker) await worker.terminate();
    }
  }

  function linesOf(text) {
    return text.split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim())
      .filter(line => /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]/.test(line));
  }

  const labels = [
    ['manufacturer', /fabricado\s+por|elaborado\s+por|manufactured\s+by|manufacturer|fabricante|laboratorios?|lab\./i],
    ['lot', /n[úu]mero de lote|lote|lot|batch/i],
    ['expiry', /fecha\s+de\s+(?:vencimiento|caducidad)|vencimiento|venc|vence|venc\.|vcto|vto|caducidad|cad|f\s*\.\s*v|exp(?:iry|iration)?/i],
    ['registration', /registro\s+sanitario|reg\.?\s*san(?:itario)?\.?|r\s*\.\s*s\.?|rs(?=\s*(?:[:#]|[a-z]{1,3}[- ]?\d))/i],
    ['ignored', /fecha\s+de\s+(?:fabricaci[oó]n|elaboraci[oó]n|producci[oó]n)|fabricaci[oó]n|elaboraci[oó]n|mfg|titular(?:\s+del\s+registro\s+sanitario)?/i]
  ];
  const labelPattern = new RegExp(
    '(?:^|[\\s;|])(?:' + labels.map(([key, pattern]) => '(?<' + key + '>' + pattern.source + ')').join('|') + ')' +
    '(?=$|[\\s.:#–—-])\\.?',
    'gi'
  );
  const codePattern = /^[A-Z0-9][A-Z0-9./-]*$/i;

  function normalizeExpiry(value) {
    const months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    const aliases = {jan:'ene',apr:'abr',aug:'ago',dec:'dic',set:'sep'};
    const named = /^([a-záéíóú]{3,10})[.\s/-]+(\d{2}|\d{4})$/i.exec(value.trim());
    if (named) {
      const prefix = named[1].slice(0,3).toLowerCase();
      const month = months.indexOf(aliases[prefix] || prefix) + 1;
      if (month) value = month + '/' + named[2];
    }
    const numeric = value.replace(/\s*([./-])\s*/g, '$1');
    const iso = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/.exec(numeric);
    const local = /^(?:(\d{1,2})[./ -])?(\d{1,2})[./ -](\d{2}|\d{4})$/.exec(numeric);
    if (!iso && !local) return '';
    const [, yearText, monthText, dayText] = iso || [null, local[3], local[2], local[1]];
    const year = Number(yearText) + (yearText.length === 2 ? 2000 : 0);
    const month = Number(monthText);
    if (year < 2000 || year > 2200 || month < 1 || month > 12) return '';
    if (dayText && (+dayText < 1 || +dayText > new Date(Date.UTC(year, month, 0)).getUTCDate())) return '';
    return String(year) + '-' + String(month).padStart(2, '0');
  }

  function readField(key, rawValue) {
    const value = rawValue.trim().replace(/[.,;:|]+$/, '').trim();
    if (key === 'expiry') return normalizeExpiry(value);
    if (key === 'manufacturer') return /\p{L}/u.test(value) ? value.slice(0, 120) : '';
    if (key === 'lot' && value.length >= 2 && value.length <= 80 && codePattern.test(value)) return value;
    if (key === 'registration' && value.length >= 4 && value.length <= 100 && codePattern.test(value)
      && /\d/.test(value)) return value;
    return '';
  }

  function collectFields(results) {
    const found = { manufacturer: new Map(), lot: new Map(), expiry: new Map(), registration: new Map() };
    for (const result of results) {
      const lines = linesOf(result.text || '');
      lines.forEach((line, index) => {
        const matches = [...line.matchAll(labelPattern)];
        matches.forEach((match, matchIndex) => {
          const key = Object.keys(match.groups).find(name => match.groups[name]);
          if (key === 'ignored') return;
          const nextMatch = matches[matchIndex + 1];
          const inline = line.slice(match.index + match[0].length, nextMatch?.index)
            .replace(/^\s*(?:(?:nro|num|n[.º°o])\.?\s*(?=[:#\s\d]))?[:#–—-]?\s*/i, '');
          const nextLine = lines[index + 1] || '';
          const useNextLine = !inline && !nextMatch && ![...nextLine.matchAll(labelPattern)].length;
          const value = readField(key, useNextLine ? nextLine : inline);
          if (value && !(key === 'lot' && useNextLine && !/\d/.test(value))) {
            found[key].set(value.toLocaleLowerCase('es'), {
              value, label: result.label, source: useNextLine ? line + ' / ' + nextLine : line
            });
          }
        });
      });
    }
    return found;
  }

  function extractCandidates(results, review = {}) {
    // Keep the source face for each field, even when the layout is reversed.
    const usable = results.filter(r => !Number.isFinite(r.confidence) || r.confidence >= 45);
    const lines = usable.flatMap(result => linesOf(result.text || '').map(value => ({value,label:result.label})));
    const dose = /\b\d+(?:[.,]\d+)?\s*(?:mcg|[μµu]g|mg|g|UI|%)\b/i;
    const form = /\b(?:tabletas?|comprimidos?|c[aá]psulas?|jarabe|soluci[oó]n|suspensi[oó]n|inyectable|ampollas?|gotas|crema|gel|ung[uü]ento|polvo|granulado|spray|parches?|sobres?|inhalador|bl[ií]ster)\b/i;
    const packaging = /\b(?:caja|frasco|tubo|envase|bl[ií]ster)\s*(?:x|de|con)?\s*\d+/i;
    const skip = /^(?:v[ií]a\b|dosis\b|cada\b|contenido\b|mantener\b|advertencia\b|uso\b|industria\b|venta\b|composici[oó]n\b|excipientes?\b|conservar\b|ingredientes?\b)/i;
    const safe = l => l && !skip.test(l.value) && ![...l.value.matchAll(labelPattern)].length;
    const ranked=[];
    for (let i=0;i<lines.length;i++){
      const row=lines[i];
      if(!safe(row)) continue;
      const label=/^(?:producto|nombre comercial|medicamento)\s*[:–-]\s*(.+)/i.exec(row.value);
      if(label) ranked.push({...row,value:label[1],score:4});
      const match=row.value.match(dose);
      if(!match || form.test(row.value.slice(0,match.index)) || packaging.test(row.value))continue;
      if (/\b(?:excipientes?|ingredientes?|contiene|por\s+tableta|cada)\b/i.test(row.value)) continue;
      let value=row.value;
      const tidyName = text => text.replace(/^[^\p{L}]+|[^\p{L}\d)]+$/gu,'').replace(/^[a-z]\s+(?=[A-ZÁÉÍÓÚÑ]{3})/,'').trim();
      if(!/\p{L}{3}/u.test(value.slice(0,match.index))){
        const nearby=[lines[i-1],lines[i+1]].find(l=>safe(l)&&l.label===row.label&&!form.test(l.value)&&!dose.test(l.value)&&!packaging.test(l.value)&&/\p{L}{3}/u.test(l.value));
        if(!nearby)continue;
        value=tidyName(nearby.value.replace(/^(?:producto|nombre comercial|medicamento)\s*:\s*/i,''))+' '+match[0];
      }
      ranked.push({...row,value:value.replace(/^(?:producto|nombre comercial|medicamento)\s*:\s*/i,''),score:5});
    }
    const picks=ranked.sort((a,b)=>b.score-a.score);
    const names=picks.filter(r=>r.score===picks[0]?.score);
    const first=names[0];
    let name=first&&names.every(r=>r.value.toLowerCase()===first.value.toLowerCase())?first:null;
    if (!name && !names.length) {
      const heading=lines.slice(0,6).filter(r=>safe(r) && !form.test(r.value) && !packaging.test(r.value)
        && /^(?:[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ\d-]*\s*){1,3}$/.test(r.value) && /[A-ZÁÉÍÓÚÑ]{4}/.test(r.value));
      if (heading.length===1) name=heading[0];
    }
    const presentations=lines.filter(r=>safe(r)&&(form.test(r.value)||packaging.test(r.value)));
    const packaged=presentations.filter(r=>packaging.test(r.value));
    const quantities=presentations.flatMap(row=>{
      const match=/\b([1-9]\d{0,3})\s+(comprimidos?|tabletas?|c[aá]psulas?|ampollas?|sobres?|parches?|dosis)\b/i.exec(row.value);
      return match?[{...row,value:match[0],source:row.value}]:[];
    });
    const choices=packaged.length?packaged:(quantities.length?quantities:presentations);
    const presentation=choices.length && choices.every(r=>r.value.toLowerCase()===choices[0].value.toLowerCase()) ? choices[0] : null;
    const candidates={name:name?.value.slice(0,120)||'',presentation:presentation?.value.slice(0,120)||''};
    for(const [key,rows] of [['name',names],['presentation',choices]]) review[key]=rows.map(r=>({label:r.label,source:r.source||r.value}));
    for (const [key, matches] of Object.entries(collectFields(usable))) {
      review[key] = [...matches.values()];
      candidates[key] = matches.size === 1 ? review[key][0].value : '';
    }
    return candidates;
  }

  function renderFieldEvidence(review) {
    const entries = Object.entries(review).filter(([, matches]) => matches.length);
    if (!entries.length) return null;
    const section = document.createElement('details');
    section.className = 'ocr-transcript';
    const summary = document.createElement('summary');
    summary.textContent = 'Evidencia OCR de los campos';
    section.append(summary);
    const list = document.createElement('ul');
    for (const [key, matches] of entries) {
      const item = document.createElement('li');
      const sources = matches.map(match => [match.label, match.source].filter(Boolean).join(' · '));
      const message = matches.length > 1 ? ' · valores en conflicto, revisa el empaque' : '';
      item.textContent = fieldNames[key] + message + ' — ' + sources.join(' | ');
      list.append(item);
    }
    section.append(list);
    return section;
  }

  return { recognizeImages, extractCandidates, renderFieldEvidence, normalizeExpiry, fieldNames };
})();

if (typeof module === 'object' && module.exports) module.exports = MedAlertOCR;
else window.MedAlertOCR = MedAlertOCR;
