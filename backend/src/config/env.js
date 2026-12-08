/**
 * env.js
 * Valida las variables de entorno al arrancar. Si falta algo o es débil,
 * el servidor NO inicia. Nunca se imprimen los valores.
 */

import { z } from 'zod';

const schema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    CORS_ORIGINS: z.string().min(1)
        .transform((s) => s.split(',').map((o) => o.trim()).filter(Boolean)),

    DB_HOST: z.string().min(1),
    DB_PORT: z.coerce.number().int().default(3306),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string().min(1),
    DB_NAME: z.string().min(1),

    JWT_ACCESS_SECRET: z.string().min(32, 'Debe tener al menos 32 caracteres'),
    JWT_ISSUER: z.string().min(1).default('atlas-api'),
    JWT_AUDIENCE: z.string().min(1).default('atlas-web'),
    ACCESS_TTL_MIN: z.coerce.number().int().min(1).max(60).default(15),
    REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
});

const result = schema.safeParse(process.env);

if (!result.success) {
    console.error('Variables de entorno inválidas:', result.error.flatten().fieldErrors);
    process.exit(1);
}

export const env = Object.freeze(result.data);
export const isProd = env.NODE_ENV === 'production';