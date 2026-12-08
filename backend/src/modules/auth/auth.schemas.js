import { z } from 'zod';

export const loginBody = z.object({
    email: z.string().trim().toLowerCase().email('Correo inválido').max(254),
    // Tope de 128: evita enviar contraseñas gigantes para saturar el CPU con argon2
    password: z.string().min(1, 'Requerida').max(128),
}).strict();