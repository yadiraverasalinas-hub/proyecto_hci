'use strict';

const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');

const SESSION_MS = 8 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 60_000;
const MAX_FAILURES = 10;
const MAX_SESSIONS = 256;
const digest = value => createHash('sha256').update(value).digest();

function createPharmacySessions({ password, HttpError, readJsonBody, sendJson }) {
  const expected = typeof password === 'string' && password.trim().length >= 12 ? digest(password) : null;
  const sessions = new Map();
  const failures = [];

  return async function handleSession(request, response) {
    if (!expected) throw new HttpError(503, 'El equipo aún no ha habilitado el acceso para farmacias.');
    const now = Date.now();
    for (const [token, expiresAt] of sessions) {
      if (expiresAt <= now) sessions.delete(token);
    }

    const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization || '')?.[1];
    switch (request.method) {
      case 'GET': {
        const expiresAt = sessions.get(token);
        if (!expiresAt) throw new HttpError(401, 'Inicia sesión para continuar.');
        return sendJson(response, 200, { expiresAt });
      }
      case 'POST': {
        const body = await readJsonBody(request);
        const attemptTime = Date.now();
        while (failures.length && attemptTime - failures[0] >= ATTEMPT_WINDOW_MS) failures.shift();
        if (failures.length >= MAX_FAILURES) throw new HttpError(429, 'Espera un minuto antes de volver a intentarlo.');
        if (typeof body?.password !== 'string' || !timingSafeEqual(digest(body.password), expected)) {
          failures.push(attemptTime);
          throw new HttpError(401, 'La clave de farmacia es incorrecta.');
        }
        if (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
        const newToken = randomBytes(32).toString('hex');
        const expiresAt = attemptTime + SESSION_MS;
        sessions.set(newToken, expiresAt);
        return sendJson(response, 200, { token: newToken, expiresAt });
      }
      case 'DELETE':
        sessions.delete(token);
        response.writeHead(204);
        return response.end();
      default:
        response.setHeader('Allow', 'GET, POST, DELETE');
        throw new HttpError(405, 'Método no permitido.');
    }
  };
}

module.exports = { createPharmacySessions };
