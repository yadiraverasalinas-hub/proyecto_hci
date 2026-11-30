'use strict';

window.MedAlertCamera = (() => {
  const dialog = document.querySelector('#camera');
  const title = dialog.querySelector('h2');
  const guide = dialog.querySelector('#camera-guide');
  const preview = dialog.querySelector('.camera-preview');
  const status = dialog.querySelector('[role="status"]');
  const video = dialog.querySelector('video');
  const shutter = dialog.querySelector('[data-shutter]');
  const instructions = {
    front: 'Coloca el frente dentro del marco. Deja visibles el nombre, la concentración y los bordes.',
    back: 'Gira el empaque y coloca el reverso dentro del marco. Deja visibles el lote, el vencimiento y los bordes.'
  };
  let session;

  function stop(stream) {
    stream?.getTracks().forEach(track => track.stop());
  }

  function release() {
    stop(session?.stream);
    session = null;
    video.srcObject = null;
    preview.hidden = true;
    shutter.disabled = true;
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
  }

  video.addEventListener('loadeddata', showPreview);
  video.addEventListener('playing', showPreview);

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
    const current = { filename, onPhoto };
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
