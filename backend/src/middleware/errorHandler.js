import { AppError } from '../utils/AppError.js';

export const notFound = (req, res) =>
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Recurso no encontrado.' } });

export function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);

    if (err instanceof AppError) {
        return res.status(err.status).json({
            error: { code: err.code, message: err.message, ...(err.details && { details: err.details }) },
        });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'El cuerpo es demasiado grande.' } });
    }
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'JSON mal formado.' } });
    }

    // Detalle solo en el log del servidor (en JSON, así un input no puede falsificar líneas de log)
    console.error(JSON.stringify({ msg: 'unhandled_error', requestId: req.id, error: err.message, stack: err.stack }));
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Error interno del servidor.', requestId: req.id } });
}