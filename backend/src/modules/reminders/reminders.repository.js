import { randomUUID } from 'node:crypto';
import { pool, withTransaction } from '../../config/db.js';

const COLUMNS = `id, folio, user_id AS userId, titulo, descripcion,
    DATE_FORMAT(fecha_inicio, '%Y-%m-%d') AS fechaInicio,
    DATE_FORMAT(fecha_termino, '%Y-%m-%d') AS fechaTermino,
    TIME_FORMAT(hora, '%H:%i') AS hora,
    estado, alarma_enviada AS alarmaEnviada, created_at AS creado`;

export async function findById(id) {
    const [rows] = await pool.execute(`SELECT ${COLUMNS} FROM reminders WHERE id = ?`, [id]);
    return rows[0] ?? null;
}

export async function list({ userId, q, estado, desde, hasta, limit, offset }) {
    // El WHERE se arma solo con fragmentos fijos; todos los valores van como parámetros
    const where = [];
    const params = [];

    if (userId) { where.push('user_id = ?'); params.push(userId); }
    if (estado) { where.push('estado = ?'); params.push(estado); }
    if (desde) { where.push('fecha_termino >= ?'); params.push(desde); }
    if (hasta) { where.push('fecha_inicio <= ?'); params.push(hasta); }
    if (q) {
        // Se escapan los comodines del usuario (! % _) para que no alteren el LIKE
        const like = `%${q.replace(/[!%_]/g, '!$&')}%`;
        where.push("(titulo LIKE ? ESCAPE '!' OR descripcion LIKE ? ESCAPE '!' OR folio LIKE ? ESCAPE '!')");
        params.push(like, like, like);
    }

    // limit y offset ya son enteros validados por zod; Number() es un cinturón extra
    const sql = `SELECT ${COLUMNS} FROM reminders
                 ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
                 ORDER BY fecha_termino, hora
                 LIMIT ${Number(limit)} OFFSET ${Number(offset)}`;

    const [rows] = await pool.execute(sql, params);
    return rows;
}

/** Folio único por año, sin duplicados aunque haya peticiones simultáneas. */
export async function create(userId, d) {
    const id = randomUUID();

    await withTransaction(async (conn) => {
        const year = new Date().getUTCFullYear();

        await conn.execute(
            `INSERT INTO folio_counters (year, last_value) VALUES (?, LAST_INSERT_ID(1))
             ON DUPLICATE KEY UPDATE last_value = LAST_INSERT_ID(last_value + 1)`,
            [year],
        );
        const [[{ n }]] = await conn.query('SELECT LAST_INSERT_ID() AS n');
        const folio = `REC-${year}-${String(n).padStart(4, '0')}`;

        await conn.execute(
            `INSERT INTO reminders
                (id, folio, user_id, titulo, descripcion, fecha_inicio, fecha_termino, hora, estado)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, folio, userId, d.titulo, d.descripcion, d.fechaInicio, d.fechaTermino, d.hora, d.estado],
        );
    });

    return findById(id);
}

export async function update(id, d, resetAlarm) {
    await pool.execute(
        `UPDATE reminders
            SET titulo = ?, descripcion = ?, fecha_inicio = ?, fecha_termino = ?, hora = ?,
                estado = ?, alarma_enviada = IF(?, 0, alarma_enviada)
          WHERE id = ?`,
        [d.titulo, d.descripcion, d.fechaInicio, d.fechaTermino, d.hora, d.estado, resetAlarm ? 1 : 0, id],
    );
}

export async function remove(id) {
    await pool.execute('DELETE FROM reminders WHERE id = ?', [id]);
}