import jwt from 'jsonwebtoken';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'HS256'; // fijo: evita ataques "alg: none" y confusión de algoritmos

export function signAccessToken(user) {
    return jwt.sign({}, env.JWT_ACCESS_SECRET, {
        algorithm: ALGORITHM,
        subject: user.id,
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: env.ACCESS_TTL_MIN * 60,
        jwtid: randomUUID(),
    });
}

export function verifyAccessToken(token) {
    return jwt.verify(token, env.JWT_ACCESS_SECRET, {
        algorithms: [ALGORITHM],
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
    });
}

/** Token opaco de 384 bits para el refresh. */
export const newRefreshToken = () => randomBytes(48).toString('base64url');
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');