import { pool } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';

/**
 * Verifica el JWT en cada request y confirma en BD que el usuario sigue
 * activo (si lo desactivas, pierde acceso al instante, sin esperar a que expire el token).
 */
export async function authenticate(req, res, next) {
    const [scheme, token] = (req.get('authorization') ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Autenticación requerida.');
    }

    let payload;
    try {
        payload = verifyAccessToken(token);
    } catch {
        throw new AppError(401, 'INVALID_TOKEN', 'Token inválido o expirado.');
    }

    const [rows] = await pool.execute(
        'SELECT id, email, name, role, is_active FROM users WHERE id = ?',
        [payload.sub],
    );
    const user = rows[0];
    if (!user || !user.is_active) {
        throw new AppError(401, 'INVALID_TOKEN', 'Token inválido o expirado.');
    }

    req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
    next();
}