import { z } from 'zod';

const ESTADOS = ['incompleto', 'proceso', 'completado', 'externo'];

// Rechaza caracteres de control (permite salto de línea y tabulador)
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

const text = (max) => z.string().trim()
    .min(1, 'Requerido')
    .max(max, `Máximo ${max} caracteres`)
    .refine((s) => !CONTROL_CHARS.test(s), 'Contiene caracteres no permitidos');

const isRealDate = (s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato AAAA-MM-DD').refine(isRealDate, 'Fecha inexistente');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato HH:MM');

// .strict(): cualquier campo que no esté aquí se rechaza (frena mass assignment:
// un cliente no puede enviar user_id, folio, alarma_enviada, etc.)
export const reminderBody = z.object({
    titulo: text(120),
    descripcion: text(2000),
    fechaInicio: day,
    fechaTermino: day,
    hora: time,
    estado: z.enum(ESTADOS).default('incompleto'),
}).strict().refine((d) => d.fechaTermino >= d.fechaInicio, {
    path: ['fechaTermino'],
    message: 'No puede ser anterior a la fecha de inicio',
});

export const idParams = z.object({ id: z.string().uuid('ID inválido') }).strict();

export const listQuery = z.object({
    q: z.string().trim().max(100).optional(),
    estado: z.enum(ESTADOS).optional(),
    desde: day.optional(),
    hasta: day.optional(),
    scope: z.enum(['own', 'all']).default('own'),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).max(100_000).default(0),
}).strict();