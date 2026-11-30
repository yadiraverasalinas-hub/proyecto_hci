'use strict';

window.MedAlertGemini = (() => {
  const apiBase = window.location.hostname === 'yadiraverasalinas-hub.github.io'
    ? 'https://medalert-api-0vmi.onrender.com'
    : '';

  function createElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function analyzeTranscript(transcript, catalogDifferences, local) {
    if (window.location.protocol === 'file:') {
      throw new Error('Inicia el servidor local con node --env-file=.env server.js y abre http://127.0.0.1:4173.');
    }

    let response;
    try {
      const endpoint = local ? '/api/analyze-medicine/local' : '/api/analyze-medicine';
      response = await fetch(apiBase + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript, catalogDifferences })
      });
    } catch {
      throw new Error('No se pudo conectar con la API. Vuelve a intentarlo en unos segundos.');
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error('La API no respondió en este sitio. GitHub Pages necesita un backend aparte.');
    }
    if (!response.ok) throw new Error(payload.error || `La API respondió con HTTP ${response.status}.`);
    if (!payload.analysis || typeof payload.analysis.summary !== 'string' ||
        (local && payload.source !== 'medalert-rules')) {
      throw new Error('La API devolvió un resultado incompleto.');
    }
    return payload.analysis;
  }

  function renderAnalysis(result, container, local) {
    container.replaceChildren();
    container.append(createElement('h4', '', local ? 'Resultado de las reglas de MedAlert' : 'Resultado orientativo de Gemini'));
    container.append(createElement('p', '', result.summary));

    const catalogObservations = Array.isArray(result.catalogObservations) ? result.catalogObservations : [];
    if (catalogObservations.length) {
      container.append(createElement('h5', '', 'Explicación de los candidatos del catálogo demo'));
      const list = createElement('ul', 'gemini-findings');
      for (const item of catalogObservations) {
        const entry = createElement('li');
        entry.append(
          createElement('strong', '', item.candidate || 'Candidato demo'),
          createElement('span', '', item.explanation || 'Revisa las diferencias en el envase.')
        );
        list.append(entry);
      }
      container.append(list);
    }

    const inconsistencies = Array.isArray(result.inconsistencies) ? result.inconsistencies : [];
    if (inconsistencies.length) {
      container.append(createElement('h5', '', 'Posibles inconsistencias textuales'));
      const list = createElement('ul', 'gemini-findings');
      for (const item of inconsistencies) {
        const entry = createElement('li');
        entry.append(
          createElement('strong', '', item.field || 'Dato'),
          createElement('span', '', item.detail || 'Revisa este dato en el empaque.')
        );
        if (item.evidence) entry.append(createElement('small', '', `Texto relacionado: ${item.evidence}`));
        list.append(entry);
      }
      container.append(list);
    } else {
      container.append(createElement('p', 'gemini-no-findings', 'Esta revisión no encontró contradicciones explícitas en el texto. La autenticidad sigue sin confirmarse.'));
    }

    const uncertainties = Array.isArray(result.uncertainties) ? result.uncertainties : [];
    if (uncertainties.length) {
      container.append(createElement('h5', '', 'Datos ambiguos o incompletos'));
      const list = createElement('ul', 'gemini-findings');
      for (const uncertainty of uncertainties) list.append(createElement('li', '', uncertainty));
      container.append(list);
    }
  }

  function compareField(field, ocrValue, catalogValue, similarity) {
    if (!ocrValue || similarity === null) return null;
    return {
      field,
      ocr: ocrValue,
      catalog: catalogValue,
      similarityPercent: Math.round(similarity * 100)
    };
  }

  function catalogDifferences(results) {
    const fields = window.MedAlertOCR.extractCandidates(results);
    const matches = window.MedAlertCatalog.findMatches({
      name: fields.name,
      presentation: fields.presentation,
      manufacturer: fields.manufacturer,
      registration: fields.registration
    });
    return matches.map(match => {
      const medicine = match.medicine;
      const comparisons = [
        compareField('Nombre/principio activo', fields.name, `${medicine.name} · ${medicine.activeIngredient}`, match.nameScore),
        compareField('Concentración', match.strengthScore === null ? '' : fields.name, medicine.strength, match.strengthScore),
        compareField('Presentación', fields.presentation, `${medicine.dosageForm} · ${medicine.presentation}`, match.presentationScore),
        compareField('Fabricante', fields.manufacturer, medicine.manufacturer, match.manufacturerScore),
        compareField('Registro demo', fields.registration, medicine.demoRegistration, match.registrationScore)
      ].filter(Boolean);
      return {
        candidate: medicine.name,
        activeIngredient: medicine.activeIngredient,
        strength: medicine.strength,
        presentation: medicine.presentation,
        reason: match.reason,
        similarityPercent: Math.round(match.score * 100),
        comparisons
      };
    });
  }

  function createAnalysisPanel(results) {
    const transcript = results
      .filter(result => result && typeof result.text === 'string' && result.text.trim())
      .map(result => `${result.label || 'Cara del empaque'}:\n${result.text.trim()}`)
      .join('\n\n');
    if (!transcript) return null;

    const panel = createElement('section', 'gemini-analysis');
    panel.setAttribute('aria-label', 'Análisis orientativo de la transcripción OCR');
    panel.append(
      createElement('h3', '', 'Análisis del texto leído'),
      createElement('p', 'gemini-disclaimer', 'Al analizar, se envían al servidor de MedAlert el texto leído y la comparación con el catálogo de demostración. El resultado señala lecturas contradictorias y datos faltantes. Las fotos permanecen en este dispositivo.')
    );
    const local = createElement('button', 'button button-primary', 'Analizar texto con MedAlert');
    const analyze = createElement('button', 'button button-secondary', 'Enviar transcripción a Gemini');
    local.type = 'button';
    analyze.type = 'button';
    const external = createElement('details', 'help-details');
    external.hidden = true;
    external.append(
      createElement('summary', '', 'Opción de análisis externo'),
      createElement('p', 'gemini-disclaimer', 'El botón de esta opción envía la transcripción OCR y las comparaciones del catálogo demo a Google Gemini.'),
      analyze
    );
    const spinner = createElement('span', 'gemini-spinner');
    spinner.hidden = true;
    spinner.setAttribute('aria-hidden', 'true');
    const status = createElement('p', 'gemini-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const statusRow = createElement('div', 'gemini-status-row');
    statusRow.append(spinner, status);
    const output = createElement('div', 'gemini-result');
    async function run(useLocal) {
      analyze.disabled = true;
      local.disabled = true;
      spinner.hidden = false;
      output.replaceChildren();
      status.textContent = useLocal ? 'Cargando… MedAlert está revisando el texto leído.'
        : 'Cargando… Gemini está analizando la transcripción y las comparaciones del catálogo demo.';
      try {
        const result = await analyzeTranscript(transcript, catalogDifferences(results), useLocal);
        renderAnalysis(result, output, useLocal);
        status.textContent = 'Análisis terminado. Contrasta cada observación con el empaque.';
      } catch (error) {
        status.textContent = `No se pudo completar el análisis: ${error.message}`;
      } finally {
        spinner.hidden = true;
        local.disabled = false;
        analyze.disabled = false;
      }
    }
    local.addEventListener('click', () => { void run(true); });
    analyze.addEventListener('click', () => { void run(false); });
    panel.hidden = window.location.protocol === 'file:';
    if (window.location.protocol !== 'file:') {
      fetch(`${apiBase}/api/health`).then(response => response.ok ? response.json() : null)
        .then(health => { external.hidden = !health?.configured; }).catch(() => {});
    }
    panel.append(local, statusRow, output, external);
    return panel;
  }

  return { createAnalysisPanel };
})();
