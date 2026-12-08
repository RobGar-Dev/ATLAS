import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { env, isProd } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const requestId = (req, res, next) => {
    req.id = randomUUID();
    res.set('X-Request-Id', req.id);
    next();
};

// Las respuestas de la API (tokens, datos personales) nunca se cachean
const noStore = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
};

// Solo JSON: además de ordenar el contrato, bloquea los formularios cross-site (CSRF)
function requireJson(req, res, next) {
    const hasBody = Number(req.get('content-length') ?? 0) > 0 || req.get('transfer-encoding');
    if (hasBody && !req.is('application/json')) {
        return next(new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'El Content-Type debe ser application/json.'));
    }
    next();
}

/** Para endpoints que usan cookie (refresh/logout): el Origin debe estar en la lista blanca. */
export function requireTrustedOrigin(req, res, next) {
    const origin = req.get('origin');
    if (!origin || !env.CORS_ORIGINS.includes(origin)) {
        return next(new AppError(403, 'FORBIDDEN_ORIGIN', 'Origen no permitido.'));
    }
    next();
}

export function applySecurity(app) {
    app.disable('x-powered-by');
    app.set('trust proxy', env.TRUST_PROXY);      // 1 si hay Nginx/proxy delante: IP real para el rate limit
    app.set('query parser', 'simple');            // evita objetos anidados en el query string (?a[b]=1)

    app.use(requestId);
    app.use(helmet({
        contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
        crossOriginResourcePolicy: { policy: 'same-site' },
        hsts: isProd,
    }));

    app.use(cors({
        origin(origin, callback) {
            if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
            callback(new AppError(403, 'CORS_BLOCKED', 'Origen no permitido.'));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        maxAge: 600,
    }));

    app.use('/api', noStore);
    app.use(express.json({ limit: '100kb' }));    // body pequeño: frena DoS por payload
    app.use(cookieParser());
    app.use(requireJson);
}