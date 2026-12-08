import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    charset: 'utf8mb4',
    dateStrings: true,          // DATE/DATETIME llegan como texto, sin conversiones de zona
    multipleStatements: false,  // una consulta por llamada: frena inyecciones encadenadas
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 50,             // si se llena la cola, falla rápido en lugar de acumular
    connectTimeout: 10_000,
});

// Toda la sesión en UTC: NOW() y los DATETIME guardados son consistentes
pool.pool.on('connection', (conn) => conn.query("SET time_zone = '+00:00'"));

export async function withTransaction(fn) {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const result = await fn(conn);
        await conn.commit();
        return result;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
}