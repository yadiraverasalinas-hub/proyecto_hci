'use strict';

window.MedAlertPharmacy = (() => {
  const base = location.hostname === 'yadiraverasalinas-hub.github.io'
    ? 'https://medalert-api-0vmi.onrender.com'
    : '';
  const sessionUrl = base + '/api/pharmacy/session';
  const storageKey = 'medalert-pharmacy-session';
  let token;
  let expiration;
  let lock;

  function store(value) {
    token = value;
    try {
      if (value) sessionStorage.setItem(storageKey, value);
      else sessionStorage.removeItem(storageKey);
    } catch {}
  }

  async function request(method, credentials) {
    const headers = {};
    if (method === 'POST') headers['Content-Type'] = 'application/json';
    else if (token) headers.Authorization = 'Bearer ' + token;
    let response;
    try {
      response = await fetch(sessionUrl, {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(credentials) : undefined
      });
    } catch {
      throw new Error('No se pudo conectar con el servidor. Intenta de nuevo en unos segundos.');
    }
    if (response.status === 204) return;
    const payload = await response.json().catch(() => null);
    if (!payload) throw new Error('El servidor de farmacias no está disponible.');
    if (!response.ok) throw new Error(payload.error);
    return payload;
  }

  function close(message = 'Sesión cerrada.') {
    clearTimeout(expiration);
    if (token) request('DELETE').catch(() => {});
    store(null);
    lock(message);
  }

  async function open(onLogin, onLock) {
    const panel = document.querySelector('.pharmacy-login');
    const form = panel.querySelector('form');
    const { code, role, password } = form.elements;
    const submit = form.querySelector('button');
    const status = panel.querySelector('[role="status"]');
    document.body.classList.add('native-web');

    lock = message => {
      onLock();
      panel.hidden = false;
      status.textContent = message;
      code.focus();
    };

    function enter({ expiresAt, role, pharmacy }) {
      panel.hidden = true;
      clearTimeout(expiration);
      expiration = setTimeout(() => close('Tu sesión expiró. Inicia sesión de nuevo.'), Math.max(0, expiresAt - Date.now()));
      onLogin({ role, pharmacy });
    }

    try { token = sessionStorage.getItem(storageKey); } catch {}
    form.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      status.textContent = 'Comprobando el acceso…';
      try {
        const session = await request('POST', { code: code.value, role: role.value, password: password.value });
        store(session.token);
        form.reset();
        enter(session);
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
    if (token) {
      try {
        const session = await request('GET');
        enter(session);
        return;
      } catch {
        store(null);
      }
    }
    lock('');
  }

  return { open, close };
})();
