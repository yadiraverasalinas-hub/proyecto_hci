'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../js/camera.js'), 'utf8');
const frameSource = fs.readFileSync(require.resolve('../js/camera-frame.js'), 'utf8');

function setup(getUserMedia) {
  const title = {};
  const status = {};
  const guide = {};
  const preview = { hidden: true };
  const video = Object.assign(new EventTarget(), {
    videoWidth: 1920,
    videoHeight: 1080,
    play: async () => {}
  });
  const shutter = new EventTarget();
  const attributes = new Map();
  const torch = Object.assign(new EventTarget(), {
    setAttribute: (key, value) => attributes.set(key, value),
    getAttribute: key => attributes.get(key)
  });
  const torchNote = {};
  const frame = { removeAttribute() {} };
  const dialog = Object.assign(new EventTarget(), {
    open: false,
    querySelector: selector => ({
      h2: title, '#camera-guide': guide, '.camera-preview': preview,
      '[role="status"]': status, video, '[data-shutter]': shutter,
      '[data-torch]': torch, '[data-torch-note]': torchNote, '.camera-guide-frame': frame
    })[selector],
    classList: { toggle() {} },
    style: { setProperty() {} },
    showModal() { this.open = true; },
    close() {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    }
  });
  const canvas = {
    getContext: () => ({ drawImage() {} }),
    toBlob(callback, type) { callback(new Blob(['frame'], { type })); }
  };
  const window = Object.assign(new EventTarget(), { isSecureContext: true });
  vm.runInNewContext(source, {
    window, File,
    navigator: { mediaDevices: { getUserMedia } },
    document: { querySelector: () => dialog, createElement: () => canvas }
  });
  return { camera: window.MedAlertCamera, dialog, video, shutter, status, guide, preview, torch, torchNote };
}

test('tracks a rectangular contour at different positions and warns about poor light', () => {
  const window = {};
  vm.runInNewContext(frameSource, { window });
  const { inspect } = window.MedAlertCameraFrame;
  function sample(left, background) {
    const width = 120, height = 80;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const value = x >= left && x < left + 45 && y >= 20 && y < 58 ? 220 : background;
        data.set([value, value, value, 255], (y * width + x) * 4);
      }
    }
    return { data, width, height };
  }
  const original = inspect(sample(15, 90));
  const moved = inspect(sample(45, 90));
  assert.ok(original.bounds && moved.bounds);
  assert.ok(moved.bounds[0] - original.bounds[0] > .2);
  assert.equal(inspect(sample(200, 30)).dark, true);
  assert.equal(inspect(sample(200, 100)).bounds, null);
});

test('toggles a supported torch and clears its controls when closing the camera', async () => {
  let enabled = false;
  const track = {
    getCapabilities: () => ({ torch: true }),
    applyConstraints: async ({ advanced }) => { enabled = advanced[0].torch; },
    getSettings: () => ({ torch: enabled }),
    stop() { enabled = false; }
  };
  const { camera, dialog, video, torch, torchNote } = setup(async () => ({
    getTracks: () => [track], getVideoTracks: () => [track]
  }));
  await camera.open('Frente', 'frente.jpg', () => {});
  video.dispatchEvent(new Event('loadeddata'));
  assert.equal(torch.hidden, false);
  torch.dispatchEvent(new Event('click'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(torch.getAttribute('aria-pressed'), 'true');
  assert.equal(torchNote.textContent, 'Linterna encendida.');
  dialog.close();
  assert.equal(enabled, false);
  assert.equal(torch.hidden, true);
});

test('captures a JPEG for the selected side and stops the camera', async () => {
  let stops = 0;
  const stream = { getTracks: () => [{ stop: () => stops++ }] };
  const { camera, dialog, video, shutter, guide, preview } = setup(async options => {
    assert.equal(options.video.facingMode.ideal, 'environment');
    assert.equal(options.audio, false);
    return stream;
  });
  let photo;
  await camera.open('Reverso', 'reverso.jpg', file => { photo = file; }, { side: 'back' });
  assert.match(guide.textContent, /reverso.*lote.*vencimiento/);
  assert.equal(preview.hidden, true);
  assert.equal(shutter.disabled, true);
  video.dispatchEvent(new Event('loadeddata'));
  assert.equal(preview.hidden, false);
  assert.equal(shutter.disabled, false);
  shutter.dispatchEvent(new Event('click'));
  assert.equal(photo.name, 'reverso.jpg');
  assert.equal(photo.type, 'image/jpeg');
  assert.equal(dialog.open, false);
  assert.equal(preview.hidden, true);
  assert.equal(video.srcObject, null);
  assert.equal(stops, 1);
});

test('stops a stream that arrives after the camera dialog was cancelled', async () => {
  let resolve;
  const promise = new Promise(complete => { resolve = complete; });
  const { camera, dialog, video } = setup(() => promise);
  const opening = camera.open('Frente', 'frente.jpg', () => assert.fail('No photo expected'));
  dialog.close();
  let stops = 0;
  resolve({ getTracks: () => [{ stop: () => stops++ }] });
  await opening;
  assert.equal(stops, 1);
  assert.equal(video.srcObject, null);
});

test('explains denied permission and leaves capture disabled', async () => {
  const { camera, status, shutter } = setup(async () => {
    throw new DOMException('Permission denied', 'NotAllowedError');
  });
  await camera.open('Frente', 'frente.jpg', () => assert.fail('No photo expected'));
  assert.match(status.textContent, /Permite el acceso.*sube una imagen/);
  assert.equal(shutter.disabled, true);
});
