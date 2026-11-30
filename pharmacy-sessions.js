'use strict';

const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');

const SESSION_MS = 8 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 60_000;
const MAX_FAILURES = 10;
const MAX_SESSIONS = 256;
const digest = value => createHash('sha256').update(value).digest();

function createPharmacySessions({ env, HttpError, readJsonBody, sendJson }) {
  const code = env.PHARMACY_CODE?.trim().toLowerCase();
  const pharmacy = env.PHARMACY_NAME?.trim();
  const configured = [
    ['admin', env.PHARMACY_ADMIN_PASSWORD],
    ['pharmacist', env.PHARMACY_PHARMACIST_PASSWORD],
    ['viewer', env.PHARMACY_VIEWER_PASSWORD]
  ].filter(([, password]) => typeof password === 'string' && password.trim().length >= 12 && password.length <= 256);
  const distinct = new Set(configured.map(([, password]) => password)).size === configured.length;
  const credentials = new Map(configured.map(([role, password]) => [role, digest(password)]));
  const sessions = new Map();
  const failures = [];

  return async function handleSession(request, response) {
    if (!code || !pharmacy || !distinct || !credentials.size) {
      throw new HttpError(503, 'El equipo aún no ha habilitado el acceso para farmacias.');
    }
    const now = Date.now();
    for (const [token, session] of sessions) {
      if (session.expiresAt <= now) sessions.delete(token);
    }

    const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization || '')?.[1];
    switch (request.method) {
      case 'GET': {
        const session = sessions.get(token);
        if (!session) throw new HttpError(401, 'Inicia sesión para continuar.');
        return sendJson(response, 200, session);
      }
      case 'POST': {
        const body = await readJsonBody(request);
        const attemptTime = Date.now();
        while (failures.length && attemptTime - failures[0] >= ATTEMPT_WINDOW_MS) failures.shift();
        if (failures.length >= MAX_FAILURES) throw new HttpError(429, 'Espera un minuto antes de volver a intentarlo.');
        const expected = credentials.get(body?.role);
        if (typeof body?.code !== 'string' || body.code.trim().toLowerCase() !== code || !expected ||
            typeof body.password !== 'string' || !timingSafeEqual(digest(body.password), expected)) {
          failures.push(attemptTime);
          throw new HttpError(401, 'Revisa el código de farmacia, el perfil y la clave.');
        }
        if (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value);
        const newToken = randomBytes(32).toString('hex');
        const session = { role: body.role, pharmacy, expiresAt: attemptTime + SESSION_MS };
        sessions.set(newToken, session);
        return sendJson(response, 200, { token: newToken, ...session });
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
