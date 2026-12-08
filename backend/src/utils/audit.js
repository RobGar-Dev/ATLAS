import { pool } from '../config/db.js';

/** Registro de auditoría. No bloquea la petición y no guarda datos sensibles. */
export function audit({ userId = null, action, resource, resourceId = null, ip = null }) {
    pool.execute(
        'INSERT INTO audit_log (user_id, action, resource, resource_id, ip) VALUES (?, ?, ?, ?, ?)',
        [userId, action, resource, resourceId, ip],
    ).catch((error) => console.error(JSON.stringify({ msg: 'audit_failed', error: error.message })));
}