import { randomBytes, randomUUID } from 'node:crypto';
import { pool } from '../src/config/db.js';
import { hashPassword } from '../src/utils/passwords.js';

const [email, name] = process.argv.slice(2);
if (!email || !name) {
    console.error('Uso: npm run admin:create -- correo@empresa.com "Nombre Apellido"');
    process.exit(1);
}

const password = randomBytes(18).toString('base64url');

await pool.execute(
    'INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [randomUUID(), email.trim().toLowerCase(), name.trim(), await hashPassword(password), 'admin'],
);

console.log('Administrador creado.');
console.log(`Contraseña temporal (se muestra una sola vez): ${password}`);
await pool.end();