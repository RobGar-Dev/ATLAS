import { app } from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';

await pool.query('SELECT 1'); // si la BD no responde, no se levanta el servidor

const server = app.listen(env.PORT, () => console.log(`API ATLAS escuchando en el puerto ${env.PORT}`));

// Contra conexiones lentas (slowloris)
server.headersTimeout = 20_000;
server.requestTimeout = 30_000;

function shutdown() {
    server.close(async () => {
        await pool.end();
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('unhandledRejection', (reason) =>
    console.error(JSON.stringify({ msg: 'unhandled_rejection', reason: String(reason) })));