import express from 'express';
import { applySecurity } from './middleware/security.js';
import { ipLimiter, userLimiter } from './middleware/rateLimit.js';
import { authenticate } from './middleware/authenticate.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { privateAuthRouter, publicAuthRouter } from './modules/auth/auth.routes.js';
import { remindersRouter } from './modules/reminders/reminders.routes.js';

export const app = express();

applySecurity(app);
app.use(ipLimiter);                                   // 1. límite por IP: todo el tráfico

/* ---- Públicos (lista cerrada) ---- */
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', publicAuthRouter);               // login · refresh · logout

/* ---- A PARTIR DE AQUÍ TODO REQUIERE JWT VÁLIDO ---- */
app.use('/api', authenticate);                        // 2. quién eres
app.use('/api', userLimiter);                         // 3. límite por usuario

app.use('/api/auth', privateAuthRouter);              // /me
app.use('/api/recordatorios', remindersRouter);       // 4. qué puedes hacer (dentro de cada ruta)
// Próximos módulos: /api/productos, /api/solpeds, /api/maquinas ... se montan aquí

app.use(notFound);
app.use(errorHandler);