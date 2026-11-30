'use strict';

window.MedAlertCamera = (() => {
  const dialog = document.querySelector('#camera');
  const title = dialog.querySelector('h2');
  const guide = dialog.querySelector('#camera-guide');
  const preview = dialog.querySelector('.camera-preview');
  const frame = dialog.querySelector('.camera-guide-frame');
  const status = dialog.querySelector('[role="status"]');
  const video = dialog.querySelector('video');
  const shutter = dialog.querySelector('[data-shutter]');
  const torch = dialog.querySelector('[data-torch]');
  const torchNote = dialog.querySelector('[data-torch-note]');
  const instructions = {
    front: 'Coloca el frente dentro del marco. Deja visibles el nombre, la concentración y los bordes.',
    back: 'Gira el empaque y coloca el reverso dentro del marco. Deja visibles el lote, el vencimiento y los bordes.'
  };
  let session;

  function stop(stream) {
    stream?.getTracks().forEach(track => track.stop());
  }

  function release() {
    if (session?.tracking) clearInterval(session.tracking);
    stop(session?.stream);
    session = null;
    video.srcObject = null;
    preview.hidden = true;
    shutter.disabled = true;
    torch.hidden = true;
    torch.disabled = false;
    torch.setAttribute('aria-pressed', 'false');
    torchNote.textContent = '';
    frame.removeAttribute('style');
    frame.removeAttribute('data-quality');
  }

  dialog.addEventListener('close', () => {
    if (!dialog.open) release();
  });
  window.addEventListener('pagehide', () => {
    release();
    if (dialog.open) dialog.close();
  });

  function showPreview() {
    if (!dialog.open || !session?.stream || video.srcObject !== session.stream || !video.videoWidth || !video.videoHeight) return;
    if (!preview.hidden) return;
    preview.hidden = false;
    shutter.disabled = false;
    status.textContent = 'Cámara lista. Evita reflejos y mantén el empaque quieto al tomar la foto.';
    const current = session;
    const track = current.stream.getVideoTracks?.()[0];
    current.track = track;
    torch.hidden = track?.getCapabilities?.()?.torch !== true || typeof track?.applyConstraints !== 'function';
    if (torch.hidden) torchNote.textContent = 'Si necesitas más luz, ilumina el empaque desde un costado.';
    if (!window.MedAlertCameraFrame) return;
    const sample = document.createElement('canvas');
    const scale = 144 / Math.max(video.videoWidth, video.videoHeight);
    sample.width = Math.max(1, Math.round(video.videoWidth * scale));
    sample.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = sample.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    current.tracking = setInterval(() => {
      if (session !== current || !dialog.open || shutter.disabled || video.readyState < 2) return;
      context.drawImage(video, 0, 0, sample.width, sample.height);
      const { bounds, dark, glare, lowDetail } = window.MedAlertCameraFrame.inspect(context.getImageData(0, 0, sample.width, sample.height));
      if (bounds) {
        current.missed = 0;
        current.bounds = bounds.map((value, i) => current.bounds ? .45 * current.bounds[i] + .55 * value : value);
        const [left, top, right, bottom] = current.bounds;
        frame.style.inset = `${Math.max(0, top * 100 - 1)}% ${Math.max(0, (1 - right) * 100 - 1)}% ${Math.max(0, (1 - bottom) * 100 - 1)}% ${Math.max(0, left * 100 - 1)}%`;
      } else if (++current.missed >= 3) {
        current.bounds = null;
        frame.style.removeProperty('inset');
      }

      const clipped = bounds?.some((value, i) => i < 2 ? value < .05 : value > .95);
      let message = 'Marco orientativo listo. Revisa que se lean los datos y toma la foto.';
      if (dark) message = 'Poca luz. Ilumina el empaque o usa la linterna si está disponible.';
      else if (glare) message = 'Posible reflejo. Inclina un poco el empaque o cambia la posición de la luz.';
      else if (clipped) message = 'El contorno está cerca del borde. Aleja un poco la cámara.';
      else if (lowDetail) message = 'Se ven pocos detalles. Sostén la cámara quieta y comprueba el enfoque.';
      else if (!bounds) message = 'Buscando el contorno. Coloca la caja de frente sobre un fondo liso y deja un margen.';
      if (current.lastReading === message && status.textContent !== message) {
        status.textContent = message;
        frame.dataset.quality = message.startsWith('Marco orientativo') ? 'ready' : 'adjust';
      }
      current.lastReading = message;
    }, 220);
  }

  video.addEventListener('loadeddata', showPreview);
  video.addEventListener('playing', showPreview);

  torch.addEventListener('click', async () => {
    const current = session;
    if (!current?.track || torch.hidden) return;
    const enabled = torch.getAttribute('aria-pressed') !== 'true';
    torch.disabled = true;
    try {
      await current.track.applyConstraints({ advanced: [{ torch: enabled }] });
      if (session !== current || !dialog.open) return;
      const actual = current.track.getSettings?.()?.torch ?? enabled;
      torch.setAttribute('aria-pressed', String(actual));
      torchNote.textContent = actual === enabled ? (enabled ? 'Linterna encendida.' : 'Linterna apagada.')
        : 'El dispositivo no aplicó el cambio de linterna.';
    } catch {
      if (session === current) torchNote.textContent = 'No se pudo cambiar la linterna. Prueba con otra fuente de luz.';
    } finally {
      if (session === current) torch.disabled = false;
    }
  });

  shutter.addEventListener('click', () => {
    const current = session;
    if (!dialog.open || !current?.stream || !video.videoWidth || !video.videoHeight) return;
    shutter.disabled = true;
    status.textContent = 'Guardando foto…';
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 2560 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (session !== current || !dialog.open) return;
      if (!blob || blob.size > 10 * 1024 * 1024) {
        shutter.disabled = false;
        status.textContent = 'No se pudo guardar la foto. Intenta tomarla de nuevo.';
        return;
      }
      const photo = new File([blob], current.filename, { type: blob.type });
      release();
      dialog.close();
      current.onPhoto(photo);
    }, 'image/jpeg', 0.92);
  });

  async function open(label, filename, onPhoto, { side, textScale = 1, contrast = false } = {}) {
    if (dialog.open) return;
    release();
    const current = { filename, onPhoto, missed: 0 };
    session = current;
    title.textContent = label;
    guide.textContent = instructions[side] || 'Coloca el empaque completo dentro del marco y deja sus bordes visibles.';
    dialog.classList.toggle('high-contrast', contrast);
    dialog.style.setProperty('--camera-scale', textScale);
    dialog.showModal();

    if (!window.isSecureContext) {
      status.textContent = 'Abre MedAlert por HTTPS o en localhost para usar la cámara. También puedes subir una imagen.';
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent = 'Este navegador no ofrece acceso a la cámara. Puedes subir una imagen.';
      return;
    }
    status.textContent = 'Esperando acceso a la cámara…';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      if (session !== current || !dialog.open) {
        stop(stream);
        return;
      }
      current.stream = stream;
      video.srcObject = stream;
      await video.play();
    } catch (error) {
      if (session !== current || !dialog.open) return;
      release();
      if (error.name === 'NotAllowedError') {
        status.textContent = 'Permite el acceso a la cámara en el navegador e inténtalo de nuevo, o sube una imagen.';
      } else if (error.name === 'NotFoundError') {
        status.textContent = 'No se encontró una cámara. Puedes subir una imagen.';
      } else {
        status.textContent = 'No se pudo iniciar la cámara. Si otra aplicación la está usando, ciérrala e inténtalo de nuevo, o sube una imagen.';
      }
    }
  }

  return { open };
})();
