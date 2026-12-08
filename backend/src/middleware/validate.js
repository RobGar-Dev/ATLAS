import { AppError } from '../utils/AppError.js';

/**
 * Valida params, query y body con zod. El resultado limpio queda en req.valid;
 * los handlers solo deben leer de ahí, nunca de req.body/req.query crudos.
 */
export const validate = (schemas) => (req, res, next) => {
    req.valid = {};

    for (const part of ['params', 'query', 'body']) {
        if (!schemas[part]) continue;

        const parsed = schemas[part].safeParse(req[part] ?? {});
        if (!parsed.success) {
            const details = parsed.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }));
            return next(new AppError(400, 'VALIDATION_ERROR', 'Datos inválidos.', details));
        }
        req.valid[part] = parsed.data;
    }
    next();
};