import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.js';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { audit } from '../../utils/audit.js';
import { DUMMY_HASH, verifyPassword } from '../../utils/passwords.js';
import { hashToken, newRefreshToken, signAccessToken } from '../../utils/tokens.js';

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

const invalidCredentials = () =>
    new AppError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
const invalidSession = () =>
    new AppError(401, 'INVALID_SESSION', 'Sesión inválida o expirada.');

const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role });

async function issueSession(user, { familyId = randomUUID(), ip, userAgent }) {
    const refreshToken = newRefreshToken();

    await pool.execute(
        `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, expires_at, user_agent, ip)
         VALUES (?, ?, ?, ?, NOW() + INTERVAL ? DAY, ?, ?)`,
        [randomUUID(), user.id, familyId, hashToken(refreshToken), env.REFRESH_TTL_DAYS,
        (userAgent ?? '').slice(0, 255), ip],
    );

    return { accessToken: signAccessToken(user), refreshToken };
}

export async function login({ email, password, ip, userAgent }) {
    const [rows] = await pool.execute(
        `SELECT id, email, name, role, password_hash, is_active,
                (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked
           FROM users WHERE email = ?`,
        [email],
    );
    const user = rows[0];

    // Siempre se verifica un hash (real o ficticio): el tiempo no delata si el correo existe
    const valid = await verifyPassword(user?.password_hash ?? DUMMY_HASH, password);

    if (!user || !valid || !user.is_active || user.is_locked) {
        if (user && !valid) {
            // MySQL evalúa las asignaciones de izquierda a derecha: en el IF,
            // failed_logins ya trae el valor incrementado.
            await pool.execute(
                `UPDATE users
                    SET failed_logins = failed_logins + 1,
                        locked_until = IF(failed_logins >= ?, NOW() + INTERVAL ? MINUTE, locked_until)
                  WHERE id = ?`,
                [MAX_FAILED, LOCK_MINUTES, user.id],
            );
        }
        // Mismo mensaje en todos los casos: no se revela si existe, está bloqueada o inactiva
        audit({ userId: user?.id ?? null, action: 'login_failed', resource: 'auth', ip });
        throw invalidCredentials();
    }

    await pool.execute('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?', [user.id]);
    audit({ userId: user.id, action: 'login_ok', resource: 'auth', ip });

    return { ...(await issueSession(user, { ip, userAgent })), user: publicUser(user) };
}

/** Rotación: cada refresh token sirve una sola vez. */
export async function refresh(token, { ip, userAgent }) {
    const [rows] = await pool.execute(
        `SELECT rt.id AS token_id, rt.family_id, rt.used_at, rt.revoked_at,
                (rt.expires_at <= NOW()) AS expired,
                u.id, u.email, u.name, u.role, u.is_active
           FROM refresh_tokens rt
           JOIN users u ON u.id = rt.user_id
          WHERE rt.token_hash = ?`,
        [hashToken(token)],
    );
    const row = rows[0];
    if (!row) throw invalidSession();

    // Token ya usado o revocado = posible robo: se revoca TODA la familia de sesión
    if (row.used_at || row.revoked_at) {
        await pool.execute(
            'UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = ? AND revoked_at IS NULL',
            [row.family_id],
        );
        audit({ userId: row.id, action: 'refresh_reuse', resource: 'auth', ip });
        throw invalidSession();
    }
    if (row.expired || !row.is_active) throw invalidSession();

    // Marcado atómico: si dos peticiones llegan a la vez, solo una gana
    const [result] = await pool.execute(
        'UPDATE refresh_tokens SET used_at = NOW() WHERE id = ? AND used_at IS NULL',
        [row.token_id],
    );
    if (result.affectedRows !== 1) throw invalidSession();

    const session = await issueSession(row, { familyId: row.family_id, ip, userAgent });
    return { ...session, user: publicUser(row) };
}

export async function logout(token) {
    if (!token) return;
    await pool.execute(
        `UPDATE refresh_tokens a
           JOIN refresh_tokens b ON b.family_id = a.family_id
            SET a.revoked_at = NOW()
          WHERE b.token_hash = ? AND a.revoked_at IS NULL`,
        [hashToken(token)],
    );
}