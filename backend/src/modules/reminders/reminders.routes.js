import { Router } from 'express';
import { requirePermission } from '../../middleware/authorize.js';
import { writeLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import { idParams, listQuery, reminderBody } from './reminders.schemas.js';
import * as service from './reminders.service.js';

export const remindersRouter = Router();

const log = (req, action, id) =>
    audit({ userId: req.user.id, action, resource: 'reminder', resourceId: id, ip: req.ip });

remindersRouter.get('/',
    requirePermission('reminder:read:own', 'reminder:read:any'),
    validate({ query: listQuery }),
    async (req, res) => {
        const data = await service.list(req.user, req.valid.query);
        res.json({ data, meta: { limit: req.valid.query.limit, offset: req.valid.query.offset } });
    });

remindersRouter.get('/:id',
    validate({ params: idParams }),
    async (req, res) => {
        res.json({ data: await service.get(req.user, req.valid.params.id) });
    });

remindersRouter.post('/',
    writeLimiter,
    requirePermission('reminder:create'),
    validate({ body: reminderBody }),
    async (req, res) => {
        const created = await service.create(req.user, req.valid.body);
        log(req, 'create', created.id);
        res.status(201).json({ data: created });
    });

remindersRouter.put('/:id',
    writeLimiter,
    validate({ params: idParams, body: reminderBody }),
    async (req, res) => {
        const updated = await service.update(req.user, req.valid.params.id, req.valid.body);
        log(req, 'update', updated.id);
        res.json({ data: updated });
    });

remindersRouter.delete('/:id',
    writeLimiter,
    validate({ params: idParams }),
    async (req, res) => {
        await service.remove(req.user, req.valid.params.id);
        log(req, 'delete', req.valid.params.id);
        res.status(204).end();
    });