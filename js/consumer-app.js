'use strict';

window.MedAlertConsumer = (() => {
  const state = {
    step: 'capture',
    front: null,
    back: null,
    data: {},
    dataSources: {},
    visual: null,
    ocrStatus: 'idle',
    aiMessage: '',
    ocrMessage: '',
    ocrResults: [],
    ocrEvidence: {},
    catalogSelection: '',
    ocrRunId: 0,
    signals: [],
    signalNote: '',
    confirmedIdentity: false,
    confirmedPresentation: false,
    feedback: '',
    photoMode: false,
    contrast: false,
    textScale: 1
  };
  let root;
  let returnHome;
  let previousStep;
  const objectUrls = new Map();

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, className, callback) => {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', callback);
    return node;
  };
  const bullets = [
    ['capture', 'Ingreso'],
    ['data', 'Datos'],
    ['package', 'Empaque'],
    ['result', 'Resultado']
  ];

  function disposeUrls(all = false) {
    for(const [file,url] of objectUrls){
      if(!all && (file===state.front || file===state.back)) continue;
      objectUrls.delete(file);URL.revokeObjectURL(url);
    }
  }

  function preview(file, label) {
    if (!file) return element('p', 'consumer-empty', `Aún no capturaste el ${label.toLowerCase()}.`);
    if(!objectUrls.has(file)) objectUrls.set(file,URL.createObjectURL(file));
    const url = objectUrls.get(file);
    const figure = element('figure', 'consumer-preview');
    const image = element('img');
    image.src = url;
    image.alt = `Vista previa: ${label}`;
    figure.append(image, element('figcaption', '', `${label} · ${file.name}`));
    return figure;
  }

  function localNotice(text = 'La lectura se realiza en este dispositivo. Las imágenes se conservan durante esta revisión.') {
    const note = element('p', 'consumer-notice', text);
    note.setAttribute('role', 'note');
    note.prepend(window.MedAlertWeb.icon('info'));
    return note;
  }

  function addField(form, label, name, value = '', options = {}) {
    const wrapper = element('label', `consumer-field${options.highlight ? ' consumer-highlight' : ''}`);
    wrapper.append(element('span', '', label));
    const input = element(options.multiline ? 'textarea' : 'input');
    input.name = name;
    input.value = value || '';
    input.required = Boolean(options.required);
    if (options.type) input.type = options.type;
    if (options.placeholder) input.placeholder = options.placeholder;
    if (options.rows) input.rows = options.rows;
    wrapper.append(input);
    form.append(wrapper);
    return input;
  }

  function savePhoto(side, file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      state.feedback = 'Elige un archivo de imagen.';
      render();
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      state.feedback = 'La imagen debe pesar 10 MB o menos.';
      render();
      return;
    }
    const replacing = Boolean(state[side]);
    state[side] = file;
    state.visual = null;
    state.ocrRunId++;
    state.ocrStatus = 'idle';
    state.ocrMessage = '';
    state.ocrResults = [];
    state.ocrEvidence = {};
    for (const key of Object.keys(state.dataSources)) {
      if (['ocr','ia'].includes(state.dataSources[key])) {
        delete state.dataSources[key];
        delete state.data[key];
      }
    }
    state.captureConfirmed = false;
    state.confirmedIdentity = false;
    state.confirmedPresentation = false;
    const direction = side === 'front' ? 'frente' : 'reverso';
    state.feedback = '';
    render();
    const heading = root.querySelector(`#photo-${side}-title`);
    if (heading) {
      heading.focus();
      root.querySelector('.capture-status').textContent = replacing
        ? `Foto del ${direction} reemplazada. Confirma de nuevo la legibilidad antes de leer los datos.`
        : `Foto del ${direction} guardada.`;
    }
  }

  function captureCard(side, label, instructions) {
    const card = element('section', 'consumer-capture-card');
    const heading = element('h3', '', label);
    heading.id = `photo-${side}-title`;
    heading.tabIndex = -1;
    card.append(heading, element('p', '', instructions));
    const file = element('input', 'visually-hidden');
    file.type = 'file';
    file.accept = 'image/*';
    file.tabIndex = -1;
    file.setAttribute('aria-label', `Subir foto de ${label.toLowerCase()}`);
    file.addEventListener('change', () => savePhoto(side, file.files[0]));
    const camera = button(state[side] ? 'Volver a tomar foto' : 'Abrir cámara', 'button button-primary', () => {
      const filename = side === 'front' ? 'frente.jpg' : 'reverso.jpg';
      window.MedAlertCamera.open(label, filename, photo => savePhoto(side, photo), {
        side, textScale: state.textScale, contrast: state.contrast
      });
    });
    const upload = button(state[side] ? 'Reemplazar foto' : 'Subir foto', 'button button-secondary', () => file.click());
    card.append(file, camera, upload);
    if (state[side]) {
      card.append(preview(state[side], label));
    } else {
      const guide = element('div', 'capture-frame', side === 'front' ? 'Encuadra el frente completo' : 'Encuadra el lote y el vencimiento');
      card.append(guide);
    }
    return card;
  }

  function stepper() {
    const list = element('ol', 'consumer-stepper');
    const current = state.step === 'support' ? 'result' : state.step;
    const index = bullets.findIndex(([id]) => id === current);
    for (const [stepId, label] of bullets) {
      const item = element('li', stepId === current ? 'active' : bullets.findIndex(([id]) => id === stepId) < index ? 'complete' : '');
      item.append(element('span', 'consumer-step-number', String(bullets.findIndex(([id]) => id === stepId) + 1)), element('span', '', label));
      if (stepId === current) item.setAttribute('aria-current','step');
      list.append(item);
    }
    return list;
  }

  function shell(title, description) {
    root.replaceChildren();
    disposeUrls();
    root.classList.add('consumer-mode');
    const app = element('section', 'consumer-shell');
    const header = element('header', 'consumer-header');
    const titleBlock = element('div');
    const logo = element('img', 'medalert-logo consumer-logo');
    logo.src = 'assets/images/medalert-logo.png';
    logo.alt = 'MedAlert';
    logo.width = 1280;
    logo.height = 373;
    titleBlock.append(logo, element('div', 'consumer-eyebrow', 'Modo consumidor'), element('h1', '', title), element('p', '', description));
    const controls = element('div', 'consumer-controls');
    const decrease = button('A−', 'button button-secondary', () => changeTextScale(-0.1));
    const increase = button('A+', 'button button-secondary', () => changeTextScale(0.1));
    decrease.setAttribute('aria-label', 'Disminuir tamaño del texto');
    increase.setAttribute('aria-label', 'Aumentar tamaño del texto');
    const scaleStatus = element('span', 'consumer-scale-status');
    scaleStatus.setAttribute('role', 'status');
    updateScale();
    const contrast = button('Alto contraste', 'button button-secondary', () => {
      state.contrast = !state.contrast;
      app.classList.toggle('high-contrast', state.contrast);
      contrast.setAttribute('aria-pressed', String(state.contrast));
    });
    app.classList.toggle('high-contrast', state.contrast);
    contrast.setAttribute('aria-pressed', String(state.contrast));
    const access = element('details', 'help-details');
    access.append(element('summary', '', 'Opciones de lectura'));
    controls.append(element('span', '', 'Tamaño de texto'), decrease, increase, scaleStatus, contrast);
    if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
      const voiceStatus = element('span',''); voiceStatus.setAttribute('role','status');
      controls.append(button('Escuchar', 'button button-secondary', () => {
        speechSynthesis.cancel();
        const words = [...app.querySelectorAll('h1,h2,.consumer-header p,.consumer-guide li,.consumer-result p,.consumer-result li,.ocr-status,.consumer-data-row')]
          .filter(node => node.getClientRects().length).map(node => node.innerText).join('. ');
        const speech = new SpeechSynthesisUtterance(words);
        speech.lang = 'es-PE';
        speech.onerror = event => { if (!['interrupted','canceled'].includes(event.error)) voiceStatus.textContent = 'Lectura por voz no disponible. Las instrucciones siguen visibles.'; };
        speechSynthesis.speak(speech);
      }), button('Detener voz', 'button button-secondary', () => speechSynthesis.cancel()),voiceStatus);
    } else controls.append(element('span', '', 'Lectura por voz no disponible en este navegador.'));
    access.append(controls);
    const navigation = element('div', 'consumer-navigation');
    navigation.append(access, button('Inicio', 'button button-secondary', () => {
      if ((state.front || state.back || Object.values(state.data).some(Boolean)) &&
          !window.confirm('Al salir se perderá esta revisión. ¿Volver al inicio?')) return;
      state.ocrRunId++;
      disposeUrls(true);
      returnHome();
    }));
    header.append(titleBlock,navigation);
    app.append(header, stepper());
    root.append(app);
    if (previousStep !== state.step) {
      window.speechSynthesis?.cancel();
      const heading = app.querySelector('h1'); heading.tabIndex = -1;
      heading.focus({preventScroll:true}); document.querySelector('.stage').scrollTo(0,0);
      previousStep = state.step;
    }
    return app;

    function changeTextScale(amount) {
      const previous = state.textScale;
      state.textScale = Math.min(1.5, Math.max(0.9, Math.round((state.textScale + amount) * 10) / 10));
      if (state.textScale === previous) return;
      updateScale();
      scaleStatus.textContent = `Tamaño del texto: ${Math.round(state.textScale * 100)} %`;
    }

    function updateScale() {
      app.style.setProperty('--consumer-scale', String(state.textScale));
      decrease.setAttribute('aria-disabled', String(state.textScale === 0.9));
      increase.setAttribute('aria-disabled', String(state.textScale === 1.5));
    }
  }

  function updateOcrProgress(runId, progress) {
    if (runId !== state.ocrRunId) return;
    state.ocrMessage = progress.status === 'recognizing text'
      ? `Leyendo ${progress.label}… ${Math.round(progress.progress * 100)}%`
      : `Preparando OCR local para ${progress.label.toLocaleLowerCase('es')}…`;
    const status = root.querySelector('.ocr-status');
    if (status) status.textContent = state.ocrMessage;
  }

  async function runOcr() {
    if (!state.front || !state.back || !state.captureConfirmed || state.ocrStatus === 'working') return;
    const runId = ++state.ocrRunId;
    state.ocrStatus = 'working';
    state.ocrMessage = 'Preparando OCR local…';
    state.ocrResults = [];
    state.ocrEvidence = {};
    state.feedback = '';
    render();
    const images = [
      { side: 'front', label: 'Frente', file: state.front },
      { side: 'back', label: 'Reverso', file: state.back }
    ];
    try {
      const results = await window.MedAlertOCR.recognizeImages(images, progress => updateOcrProgress(runId, progress));
      if (runId !== state.ocrRunId) return;
      state.ocrResults = results;
      const candidates = window.MedAlertOCR.extractCandidates(results, state.ocrEvidence);
      const aiFields=new Set();
      state.aiMessage = 'Interpretación local completada.';
      state.ocrMessage='OCR listo. Interpretando el texto con IA…';
      const status=root.querySelector('.ocr-status');
      if(status)status.textContent=state.ocrMessage;
      try {
        const interpreted=await window.MedAlertOCRAI.interpret(results,state.ocrEvidence);
        if(runId!==state.ocrRunId)return;
        for(const [key,value] of Object.entries(interpreted.fields)){
          if(!candidates[key]){candidates[key]=value;aiFields.add(key);}
        }
        state.aiMessage=interpreted.status;
      }catch(error){
        state.aiMessage='La IA conectada no pudo interpretar esta lectura. Conservamos la extracción local. '+(error.message||'');
      }
      if(runId!==state.ocrRunId)return;
      state.data = { ...state.data };
      for (const [key, value] of Object.entries(candidates)) {
        if (state.dataSources[key] === 'manual') continue;
        state.data[key] = value;
        if (value) state.dataSources[key] = aiFields.has(key)?'ia':'ocr';
        else delete state.dataSources[key];
      }
      const recognized = results.filter(result => result.text);
      state.ocrStatus = recognized.length ? 'complete' : 'empty';
      state.ocrMessage = recognized.length
        ? 'Lectura terminada. Revisa y corrige cada sugerencia antes de continuar.'
        : 'No se encontró texto legible. Puedes continuar e ingresar los datos manualmente.';
      state.ocrMessage += ' '+state.aiMessage;
      render();
    } catch (error) {
      if (runId !== state.ocrRunId) return;
      state.ocrStatus = 'error';
      state.ocrMessage = `No se pudo completar el OCR (${error.message || String(error)}). Puedes continuar con el ingreso manual.`;
      render();
    }
  }

  function photoAssistance() {
    const photos = ['front','back'].filter(side=>state[side]).map(side=>({side,file:state[side]}));
    return window.MedAlertPhotos.watch(photos, result=>{state.visual=result;});
  }

  function renderCapture() {
    const app = shell('Verifica un medicamento', 'Sigue cada paso y revisa el empaque antes de consultar a un profesional.');
    if (!state.photoMode) {
      const choices = element('section', 'consumer-guide');
      choices.append(element('h2', '', '¿Cómo quieres ingresar los datos?'));
      const actions = element('div', 'consumer-actions');
      actions.append(button('Tomar o subir fotos', 'button button-primary', () => {
        state.photoMode = true; render(); root.querySelector('.consumer-capture-card button')?.focus();
      }), button('Escribir los datos', 'button button-secondary', () => { state.step = 'data'; render(); }));
      choices.append(actions); app.append(choices); return;
    }
    const instructions = element('section', 'consumer-guide');
    instructions.append(element('h2', '', 'Guía para tomar las fotos'));
    const list = element('ul');
    for (const text of [
      'Busca buena iluminación y apoya el empaque sobre una superficie estable.',
      'Asegúrate de que el nombre y la concentración se lean completos.',
      'Fotografía primero el frente y luego el reverso, sin recortar los bordes.'
    ]) list.append(element('li', '', text));
    instructions.append(list);
    const captures = element('div', 'consumer-capture-grid');
    captures.append(captureCard('front', 'Frente del empaque', 'Incluye nombre, concentración y presentación.'), captureCard('back', 'Reverso del empaque', 'Incluye fabricante, lote, vencimiento y registro si aparecen.'));
    app.append(instructions, captures);
    const captureStatus = element('p', 'capture-status');
    captureStatus.setAttribute('role', 'status');
    app.append(captureStatus);
    const confirmation = element('label', 'consumer-confirm');
    const checkbox = element('input');
    checkbox.type = 'checkbox';
    checkbox.disabled = !(state.front && state.back);
    checkbox.checked = Boolean(state.front && state.back && state.captureConfirmed);
    checkbox.addEventListener('change', () => {
      state.captureConfirmed = checkbox.checked;
      read.disabled = !checkbox.checked || state.ocrStatus === 'working';
      if (!state.ocrMessage) ocrStatus.textContent = checkbox.checked
        ? 'Las dos fotos están listas para leer.'
        : 'Confirma la legibilidad de las dos fotos para leer los datos.';
    });
    confirmation.append(checkbox, element('span', '', 'Confirmo visualmente que ambas caras se ven completas y legibles.'));
    app.append(confirmation);
    if (state.front || state.back) app.append(photoAssistance());
    const ocrStatus = element('p', 'ocr-status');
    ocrStatus.setAttribute('role', 'status');
    ocrStatus.setAttribute('aria-live', 'polite');
    ocrStatus.textContent = state.ocrMessage || (!state.front
      ? state.back ? 'Falta el frente. Conservamos la foto del reverso.' : 'Añade las fotos del frente y del reverso.'
      : !state.back ? 'Falta el reverso. Conservamos la foto del frente.'
      : state.captureConfirmed ? 'Las dos fotos están listas para leer.' : 'Confirma la legibilidad de las dos fotos para leer los datos.');
    app.append(ocrStatus);
    if (state.feedback) {
      const error = element('p', 'consumer-error');
      error.setAttribute('role', 'alert');
      error.append(window.MedAlertWeb.icon('warning'), element('span', '', state.feedback));
      app.append(error);
    }
    const read = button('Leer datos de las fotos', 'button button-primary', () => { void runOcr(); });
    read.prepend(window.MedAlertWeb.icon('info'));
    read.disabled = !(state.front && state.back && state.captureConfirmed) || state.ocrStatus === 'working';
    app.append(read);
    const next = button('Escribir los datos', 'button button-secondary', () => {
      if (state.ocrStatus === 'working') { state.ocrRunId++; state.ocrStatus = 'idle'; state.ocrMessage = ''; }
      state.step = 'data';
      state.feedback = '';
      render();
    });

    if (state.ocrStatus === 'complete') next.textContent = 'Revisar datos reconocidos';
    app.append(next, localNotice('El OCR, la interpretación con IA y las fotos se procesan en este dispositivo. La primera vez se descarga el modelo de texto; puedes continuar si no está disponible.'));
  }

  function renderData() {
    const app = shell('Revisa los datos del empaque', 'Copia los datos tal como aparecen en la caja y corrige cualquier lectura automática.');
    if (state.front || state.back) {
      const photos = element('div', 'consumer-capture-grid');
      for (const [file, label] of [[state.front,'Frente del empaque'],[state.back,'Reverso del empaque']])
        if (file) photos.append(preview(file,label));
      app.append(photos,photoAssistance());
    }
    if (state.ocrResults.length) {
      const recognizedText = element('details', 'consumer-ocr-results');
      recognizedText.append(element('summary', '', 'Texto de las fotos y calidad de lectura OCR'));
      recognizedText.append(element('p', '', 'El porcentaje estima la calidad del reconocimiento de texto. La autenticidad y la seguridad requieren una verificación independiente.'));
      for (const result of state.ocrResults) {
        const section = element('section');
        const confidence = Number.isFinite(result.confidence) ? ` · calidad estimada del texto ${result.confidence}%` : '';
        section.append(element('h3', '', `${result.label}${confidence}`), element('pre', '', result.text || 'No se detectó texto legible.'));
        recognizedText.append(section);
      }
      app.append(recognizedText);
      const evidence = window.MedAlertOCR.renderFieldEvidence(state.ocrEvidence);
      if (evidence) app.append(evidence);
      const analysis = window.MedAlertGemini.createAnalysisPanel(state.ocrResults);
      if (analysis) app.append(analysis);
    }
    const form = element('form', 'consumer-form');
    for (const [label, key, options] of [
      ['Nombre y concentración', 'name', { required: true, highlight: true }],
      ['Presentación', 'presentation', { required: true, highlight: true }],
      ['Fabricante', 'manufacturer', { highlight: true }],
      ['Lote', 'lot', { highlight: true }],
      ['Vencimiento (mes/año)', 'expiry', { type: 'month', required: true, highlight: true }],
      ['Registro sanitario impreso', 'registration', { highlight: true }],
      ['Nombre de referencia para comparar', 'indication', { wide: true }]
    ]) {
      const caption = options.required ? label + ' (obligatorio)' : label + ' (opcional)';
      const input = addField(form, caption, key, state.data[key], options);
      const gloss = { lot:'Busca «Lote» o «LOT» junto al código impreso en la caja.', expiry:'Busca el mes y año junto a «Vence», «Vto.» o «EXP». Por ejemplo, 08/2028 es agosto de 2028.', registration:'Busca «R.S.» o «Registro sanitario» junto al código impreso. Cópialo completo para consultarlo en DIGEMID.' };
      if (gloss[key]) {
        const tip = element('details', 'help-details');
        tip.append(element('summary', '', 'Ayuda con ' + label.toLowerCase()), element('p','',gloss[key]));
        const group = element('div', 'field-group');
        input.parentElement.before(group); group.append(input.parentElement, tip);
      }
      if (options.required) {
        const error = element('small','consumer-field-help');
        error.id = 'validation-' + key;
        input.parentElement.append(error);
        input.addEventListener('invalid', () => {
          error.textContent = key === 'expiry' ? 'Vencimiento no comprobado. Ingresa un mes y un año válidos.' : 'Completa el campo «' + label + '» para continuar.';
          input.setAttribute('aria-invalid','true');
          input.setAttribute('aria-errormessage',error.id);
        });
        input.addEventListener('input', () => {
          error.textContent = ''; input.removeAttribute('aria-invalid'); input.removeAttribute('aria-errormessage');
        });
      }
      if (options.required) input.addEventListener('input', () => {
        input.setCustomValidity(input.value && !input.value.trim() ? 'Escribe el dato que aparece en el empaque.' : '');
      });
      if (state.ocrResults.length && key !== 'indication' && !state.data[key]) {
        const conflicting = state.ocrEvidence[key]?.length > 1;
        const help = element('small', 'consumer-field-help', conflicting
          ? 'Se leyeron valores distintos. Revisa el empaque y escribe el correcto.'
          : 'Campo sin lectura clara. Escríbelo o repite la foto.');
        help.id = 'ocr-help-' + key;
        input.setAttribute('aria-describedby', help.id);
        input.parentElement.append(help);
      }
      input.addEventListener('input', () => {
        state.data[key] = input.value;
        state.dataSources[key] = 'manual';
        state.catalogSelection = '';
        updateCatalog();
      });
    }
    const catalogOutput = element('div', 'catalog-output');
    function updateCatalog() {
      catalogOutput.replaceChildren();
      const comparison = window.MedAlertCatalog.renderComparison({
        selectedId: state.catalogSelection,
        onSelect: id => { state.catalogSelection = id; updateCatalog(); },
        name: form.elements.name.value,
        presentation: form.elements.presentation.value,
        manufacturer: form.elements.manufacturer.value,
        registration: form.elements.registration.value
      });
      if (comparison) catalogOutput.append(comparison);
    }
    updateCatalog();
    form.append(catalogOutput);
    const glossary = element('details', 'help-details consumer-field-wide');
    glossary.append(element('summary', '', '¿Qué significa OCR?'), element('p', '', 'Es la lectura automática del texto de una imagen. Revisa los datos leídos antes de continuar.'));
    form.append(glossary);
    const actions = element('div', 'consumer-actions');
    const back = button(state.photoMode ? 'Volver a las fotos' : 'Cambiar método de ingreso', 'button button-secondary', () => { state.step = 'capture'; render(); });
    const next = element('button', 'button button-primary', 'Guardar datos e inspeccionar empaque');
    next.type = 'submit';
    actions.append(back, next);
    form.append(actions);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      state.data = Object.fromEntries(new FormData(form).entries());
      state.confirmedIdentity = false;
      state.confirmedPresentation = false;
      state.step = 'package';
      render();
    });
    app.append(form, localNotice('Los campos sugeridos por OCR se pueden corregir. La lectura no valida el medicamento; compara cada valor con el empaque.'));
  }

  const signalLabels = [
      ['damaged', 'Empaque golpeado, roto o abierto'],
      ['moisture', 'Humedad, manchas o filtraciones'],
      ['label', 'Etiqueta ilegible o aparentemente alterada'],
      ['seal', 'Sello ausente o manipulado']
  ];

  function renderPackage() {
    const app = shell('Inspecciona las señales visibles', 'Compara las observaciones de las fotos con la caja y marca cada señal que puedas confirmar.');
    const form = element('form', 'consumer-form');
    if(state.front || state.back) {
      app.append(photoAssistance(),button('Repetir o añadir una foto','button button-secondary',()=>{
        state.step='capture';state.photoMode=true;render();
      }));
    }
    const fieldset = element('fieldset', 'consumer-signal-list');
    fieldset.append(element('legend', '', 'Señales del empaque'));
    for (const [key, text] of signalLabels) {
      const label = element('label', 'consumer-signal');
      const input = element('input');
      input.type = 'checkbox';
      input.name = 'signals';
      input.value = key;
      input.checked = state.signals.includes(key);
      label.append(input, element('span', '', text));
      fieldset.append(label);
    }
    const guide = element('details','help-details consumer-field-wide');
    guide.append(element('summary','','Guía de señales visibles'), element('p','','Revisa si el sello está despegado, si hay humedad o manchas, si la caja tiene daños o si la etiqueta está borrada. Una caja intacta también puede requerir comprobación externa.'));
    form.append(guide, fieldset);
    form.addEventListener('input', () => {
      state.signals = [...form.querySelectorAll('input[name="signals"]:checked')].map(input => input.value);
      state.signalNote = form.elements.signalNote.value;
    });
    addField(form, 'Notas (opcional)', 'signalNote', state.signalNote, { multiline: true, rows: 3, wide: true });
    const actions = element('div', 'consumer-actions');
    actions.append(
      button('Volver a los datos', 'button button-secondary', () => { state.step = 'data'; render(); }),
      Object.assign(element('button', 'button button-primary', 'Ver resumen de revisión'), { type: 'submit' })
    );
    form.append(actions);
    form.addEventListener('submit', event => {
      event.preventDefault();
      state.signals = [...form.querySelectorAll('input[name="signals"]:checked')].map(input => input.value);
      state.signalNote = form.elements.signalNote.value.trim();
      state.confirmedIdentity = false;
      state.confirmedPresentation = false;
      state.step = 'result';
      render();
    });
    app.append(form, localNotice());
  }

  function isExpired(value) {
    if (!/^\d{4}-\d{2}$/.test(value || '')) return false;
    const [year, month] = value.split('-').map(Number);
    const now = new Date();
    return new Date(year, month, 0) < new Date(now.getFullYear(), now.getMonth(), 1);
  }

  function resultSummary() {
    const expired = isExpired(state.data.expiry);
    const reasons = [];
    if (expired) {
      const [year, month] = state.data.expiry.split('-');
      reasons.push(`La fecha de vencimiento ingresada (${month}/${year}) ya pasó.`);
    }
    for (const signal of signalNames()) reasons.push(`Señal que marcaste: ${signal}.`);
    return {
      reasons,
      nextStep: reasons.length
        ? 'Lleva el empaque a tu farmacia y muestra los motivos de revisión antes de usar el producto.'
        : 'Si tienes dudas, lleva el empaque y los datos de la revisión a tu farmacia.'
    };
  }

  function appendResultSummary(card, summary) {
    card.append(element('h2', '', summary.reasons.length ? 'Hay datos que debes revisar' : 'Autenticidad no confirmada'));
    if (summary.reasons.length) {
      const reasons = element('ul', 'consumer-result-reasons');
      for (const reason of summary.reasons) reasons.append(element('li', '', reason));
      card.append(reasons);
      if (state.signalNote) card.append(element('p', '', `Nota sobre el empaque: ${state.signalNote}`));
    } else {
      card.append(element('p', '', 'En esta revisión no marcaste señales en el empaque y la fecha ingresada no aparece vencida.'));
    }
    const scope = element('p', 'consumer-result-scope');
    scope.textContent = summary.reasons.length
      ? 'Este resumen usa los datos que ingresaste. La lectura del empaque no confirma su autenticidad.'
      : 'La lectura del empaque solo resume los datos disponibles.';
    card.append(scope, element('p', 'consumer-result-next', summary.nextStep));
  }

  function normalizeText(value) {
    return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
  }

  function renderResult() {
    const app = shell('Resumen de la revisión', 'Comprueba los datos ingresados y confirma explícitamente lo que has revisado.');
    const summary = resultSummary();
    const card = element('section', 'consumer-result needs-review');
    card.append(window.MedAlertWeb.icon('warning'));
    appendResultSummary(card, summary);
    card.append(button('Ver próximos pasos y opciones de consulta', 'button button-primary', () => { state.step = 'support'; render(); }));
    app.append(card);
    if(state.front || state.back) app.append(photoAssistance());
    const verification = element('section', 'consumer-verification');
    verification.append(element('h2', '', 'Datos que ingresaste'));
    for (const [label, key] of [
      ['Nombre y concentración', 'name'], ['Presentación', 'presentation'], ['Fabricante', 'manufacturer'],
      ['Lote', 'lot'], ['Vencimiento', 'expiry'], ['Registro sanitario', 'registration'], ['Nombre de referencia', 'indication']
    ]) {
      const row = element('div', 'consumer-data-row');
      const source = state.dataSources[key] === 'ia' ? 'Sugerencia IA basada en OCR · revisa el envase' : state.dataSources[key] === 'ocr' ? 'Sugerencia OCR · requiere revisión manual' : state.dataSources[key] === 'manual' ? 'Ingreso/corrección manual · no validado' : 'Sin lectura automática · no validado';
      row.append(element('strong', '', label), element('span', '', state.data[key] || 'Sin dato'), element('small', '', source));
      verification.append(row);
    }
    const expiryRow = element('div', 'consumer-data-row');
    const expired = isExpired(state.data.expiry);
    expiryRow.append(element('strong', '', 'Revisión de vencimiento'), element('span', '', expired ? 'La fecha ingresada parece vencida' : 'No parece vencido según la fecha ingresada'), element('small', '', 'Comprobación de fecha local, no valida el producto.'));
    verification.append(expiryRow);
    if (state.data.indication) {
      const identity = normalizeText(state.data.name);
      const indication = normalizeText(state.data.indication);
      const textualMatch = [identity, normalizeText(state.data.presentation)].includes(indication);
      const row = element('div', 'consumer-data-row');
      row.append(
        element('strong', '', 'Comparación con el texto de referencia'),
        element('span', '', textualMatch ? 'Hay texto coincidente' : 'No hay coincidencia textual directa'),
        element('small', '', 'No evalúa si el medicamento corresponde clínicamente a una indicación.')
      );
      verification.append(row);
    }
    const imageEvidence = element('div', 'consumer-capture-grid');
    imageEvidence.append(preview(state.front, 'Frente del empaque'), preview(state.back, 'Reverso del empaque'));
    if (state.front || state.back) verification.append(imageEvidence);
    app.append(verification);
    const checks = element('section', 'consumer-confirmations');
    for (const [key, text] of [
      ['confirmedIdentity', 'Revisé el nombre y la concentración del producto.'],
      ['confirmedPresentation', 'Revisé la presentación del empaque.']
    ]) {
      const label = element('label', 'consumer-confirm');
      const input = element('input');
      input.type = 'checkbox';
      input.checked = state[key];
      input.addEventListener('change', () => { state[key] = input.checked;
        const finishButton = app.querySelector('[data-confirm-review]');
        finishButton.disabled = !(state.confirmedIdentity && state.confirmedPresentation);
        state.feedback = '';
        app.querySelector('.consumer-success')?.remove(); });
      label.append(input, element('span', '', text));
      checks.append(label);
    }
    app.append(checks);
    const support = element('p', 'consumer-notice', 'La comparación usa referencias ilustrativas. Puedes consultar fuentes oficiales desde los próximos pasos.');
    app.append(support);
    const actions = element('div', 'consumer-actions');
    actions.append(
      button('Editar datos', 'button button-secondary', () => { state.step = 'data'; render(); })
    );
    const finish = button('Confirmé la revisión', 'button button-primary', () => {
      state.feedback = '';
      state.step = 'support';
      render();
    });
    finish.dataset.confirmReview = 'true';
    finish.disabled = !(state.confirmedIdentity && state.confirmedPresentation);
    actions.append(finish, button('Nueva revisión', 'button button-secondary', startOver));
    app.append(actions);
    if (state.confirmedIdentity && state.confirmedPresentation && state.feedback) {
      const success = element('p', 'consumer-success');
      success.append(window.MedAlertWeb.icon('check'), element('span', '', state.feedback));
      app.append(success);
    }
  }

  function signalNames() {
    return signalLabels.filter(([key]) => state.signals.includes(key)).map(([,label]) => label);
  }

  function renderSupport() {
    const app = shell('Próximos pasos y opciones de consulta', 'Conserva el empaque y lleva los datos del lote a tu farmacia.');
    const note = element('section', 'consumer-result needs-review');
    note.append(window.MedAlertWeb.icon('info'));
    appendResultSummary(note, resultSummary());
    app.append(note);
    const summary = [
      'Revisión parcial de MedAlert · Autenticidad no confirmada',
      'Medicamento: ' + state.data.name, 'Presentación: ' + state.data.presentation,
      'Lote: ' + (state.data.lot || 'sin dato'), 'Vencimiento: ' + state.data.expiry,
      'Registro impreso: ' + (state.data.registration || 'sin dato'),
      'Señales registradas: ' + (signalNames().join(', ') || 'ninguna registrada'),
      ...(state.visual?.findings || []).map(f=>'Sugerencia visual pendiente de contrastar ('+(f.side==='front'?'frente':'reverso')+'): '+f.detail),
      state.signalNote && 'Nota: ' + state.signalNote
    ].filter(Boolean).join('\n');
    const panel = element('section','consumer-verification');
    const field = element('textarea','summary-copy');
    field.value = summary; field.readOnly = true; field.setAttribute('aria-label','Resumen para la consulta');
    const message = element('p',''); message.setAttribute('role','status');
    const actions = element('div','consumer-actions');
    const copy = button('Copiar resumen','button button-primary',async () => {
      try { await navigator.clipboard.writeText(summary); message.textContent = 'Resumen copiado.'; }
      catch { field.focus(); field.select(); message.textContent = 'Seleccionamos el texto para que puedas copiarlo manualmente.'; }
    });
    const email = element('a','button button-secondary','Preparar correo (sin enviarlo)');
    email.href = 'mailto:?subject=' + encodeURIComponent('Consulta sobre ' + state.data.name) + '&body=' + encodeURIComponent(summary);
    email.addEventListener('click', () => {message.textContent = 'Si no se abrió tu correo, copia el resumen y elige el destinatario en tu aplicación.';});
    actions.append(copy,email); panel.append(element('h2','','Resumen para consultar'),field,actions,message);
    const external = element('section','consumer-verification');
    external.append(element('h2','','Consulta manual en DIGEMID'),element('p','', 'Usa el nombre, el lote y el registro del resumen. Estos sitios se abren en otra pestaña. MedAlert no recibe su respuesta ni descarta alertas oficiales.'));
    const links = element('div','consumer-actions');
    for(const [label,url] of [['Consultar registro sanitario','https://www.digemid.minsa.gob.pe/rsProductosFarmaceuticos/'],['Consultar alertas oficiales','https://www.digemid.minsa.gob.pe/webDigemid/alertas/']]) {
      const link = element('a','button button-secondary',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';links.append(link);
    }
    external.append(links);
    const nav=element('div','consumer-actions');
    nav.append(button('Volver al resumen','button button-secondary',()=>{state.step='result';render();}),button('Nueva revisión','button button-secondary',startOver));
    app.append(panel,external,nav);
  }

  function startOver() {
    if (!window.confirm('Se borrarán las fotos y los datos de esta revisión. ¿Comenzar una nueva?')) return;
    open(root,returnHome);
  }

  function render() {
    if (state.step === 'capture') return renderCapture();
    if (state.step === 'data') return renderData();
    if (state.step === 'package') return renderPackage();
    if (state.step === 'result') return renderResult();
    return renderSupport();
  }

  function open(container, onBack) {
    root = container;
    returnHome = onBack;
    state.photoMode = false;
    state.step = 'capture';
    state.front = null;
    state.back = null;
    state.visual = null;
    state.ocrRunId++;
    state.ocrStatus = 'idle';
    state.aiMessage = '';
    state.ocrMessage = '';
    state.ocrResults = [];
    state.ocrEvidence = {};
    state.catalogSelection = '';
    state.captureConfirmed = false;
    state.data = {};
    state.dataSources = {};
    state.signals = [];
    state.signalNote = '';
    state.confirmedIdentity = false;
    state.confirmedPresentation = false;
    state.feedback = '';
    render();
  }

  return { open };
})();
