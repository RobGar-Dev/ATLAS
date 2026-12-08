import argon2 from 'argon2';

// Parámetros mínimos recomendados por OWASP para argon2id
const OPTIONS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashPassword = (plain) => argon2.hash(plain, OPTIONS);
export const verifyPassword = (hash, plain) => argon2.verify(hash, plain).catch(() => false);

// Hash ficticio: se verifica cuando el correo no existe, para que el tiempo de
// respuesta no delate qué correos están registrados.
export const DUMMY_HASH = await argon2.hash('contraseña-ficticia-para-igualar-tiempos', OPTIONS);