import { AppError } from '../utils/AppError.js';

/**
 * Permisos por rol. Formato: recurso:acción[:alcance]
 *   own = solo lo suyo · any = de cualquier usuario
 */
const BASE = ['reminder:create', 'reminder:read:own', 'reminder:update:own', 'reminder:delete:own'];

export const ROLE_PERMISSIONS = {
    user: BASE,
    supervisor: [...BASE, 'reminder:read:any'],
    admin: [...BASE, 'reminder:read:any', 'reminder:update:any', 'reminder:delete:any'],
};

export const hasPermission = (user, permission) =>
    ROLE_PERMISSIONS[user.role]?.includes(permission) ?? false;

/** Puerta de entrada por acción: basta con tener uno de los permisos indicados. */
export const requirePermission = (...permissions) => (req, res, next) => {
    if (permissions.some((p) => hasPermission(req.user, p))) return next();
    next(new AppError(403, 'FORBIDDEN', 'No tienes permiso para realizar esta acción.'));
};