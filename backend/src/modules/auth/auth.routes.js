import { Router } from 'express';
import { env, isProd } from '../../config/env.js';
import { requireTrustedOrigin } from '../../middleware/security.js';
import { loginIpLimiter, loginLimiter, refreshLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { loginBody } from './auth.schemas.js';
import * as auth from './auth.service.js';

const COOKIE = 'atlas_rt';
const cookieOptions = {
    httpOnly: true,                       // JavaScript no puede leerla (XSS no la roba)
    secure: isProd,                       // solo HTTPS en producción
    sameSite: 'strict',                   // no viaja en peticiones cross-site (CSRF)
    path: '/api/auth',                    // solo se envía a estos endpoints
    maxAge: env.REFRESH_TTL_DAYS * 86_400_000,
};

const ctx = (req) => ({ ip: req.ip, userAgent: req.get('user-agent') });
const body = (session) => ({
    data: { accessToken: session.accessToken, expiresIn: env.ACCESS_TTL_MIN * 60, user: session.user },
});
const readToken = (req) => {
    const t = req.cookies?.[COOKIE];
    return typeof t === 'string' && t.length > 0 && t.length <= 200 ? t : null;
};

/** Públicos: se montan ANTES de authenticate. */
export const publicAuthRouter = Router();

publicAuthRouter.post('/login',
    loginIpLimiter, validate({ body: loginBody }), loginLimiter,
    async (req, res) => {
        const session = await auth.login({ ...req.valid.body, ...ctx(req) });
        res.cookie(COOKIE, session.refreshToken, cookieOptions);
        res.json(body(session));
    });

publicAuthRouter.post('/refresh', requireTrustedOrigin, refreshLimiter, async (req, res) => {
    const token = readToken(req);
    if (!token) return res.status(401).json({ error: { code: 'INVALID_SESSION', message: 'Sesión inválida o expirada.' } });

    try {
        const session = await auth.refresh(token, ctx(req));
        res.cookie(COOKIE, session.refreshToken, cookieOptions);
        res.json(body(session));
    } catch (error) {
        res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined });
        throw error;
    }
});

publicAuthRouter.post('/logout', requireTrustedOrigin, async (req, res) => {
    await auth.logout(readToken(req));
    res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined });
    res.status(204).end();
});

/** Privados: se montan DESPUÉS de authenticate. */
export const privateAuthRouter = Router();
privateAuthRouter.get('/me', (req, res) => res.json({ data: req.user }));