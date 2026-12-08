import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

const base = {
    standardHeaders: 'draft-7',   // RateLimit-* y Retry-After
    legacyHeaders: false,
    handler: (req, res, next) =>
        next(new AppError(429, 'RATE_LIMITED', 'Demasiadas solicitudes. Inténtalo más tarde.')),
};

const ip = (req) => ipKeyGenerator(req.ip);

/* ---- Por IP: abuso anónimo y DDoS básico ---- */
export const ipLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 300, keyGenerator: ip });

/* ---- Por usuario: consumo por cuenta autenticada (va después de authenticate) ---- */
export const userLimiter = rateLimit({
    ...base, windowMs: 60_000, limit: 120,
    keyGenerator: (req) => `u:${req.user.id}`,
});

/* ---- Por endpoint ---- */
// Login: tope por IP y, aparte, por IP + correo (frena el brute force a una cuenta).
export const loginIpLimiter = rateLimit({
    ...base, windowMs: 15 * 60_000, limit: 30, keyGenerator: ip,
});
export const loginLimiter = rateLimit({
    ...base, windowMs: 15 * 60_000, limit: 5, skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ip(req)}|${req.valid.body.email}`,
});

export const refreshLimiter = rateLimit({
    ...base, windowMs: 15 * 60_000, limit: 60, keyGenerator: ip,
});

// Escrituras: más estrictas que las lecturas
export const writeLimiter = rateLimit({
    ...base, windowMs: 60_000, limit: 30,
    keyGenerator: (req) => `w:${req.user.id}`,
});

// Para reset de contraseña, cambio de correo, etc. (se usará más adelante)
export const sensitiveLimiter = rateLimit({
    ...base, windowMs: 60 * 60_000, limit: 5, keyGenerator: ip,
});