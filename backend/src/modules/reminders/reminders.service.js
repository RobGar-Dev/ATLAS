import { AppError } from '../../utils/AppError.js';
import { hasPermission } from '../../middleware/authorize.js';
import * as repo from './reminders.repository.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Recurso no encontrado.');

/** Lo que el cliente ve: sin userId ni datos internos. */
const toDto = (r) => ({
    id: r.id,
    folio: r.folio,
    titulo: r.titulo,
    descripcion: r.descripcion,
    fechaInicio: r.fechaInicio,
    fechaTermino: r.fechaTermino,
    hora: r.hora,
    estado: r.estado,
    alarmaEnviada: Boolean(r.alarmaEnviada),
    creado: new Date(`${r.creado.replace(' ', 'T')}Z`).toISOString(),
});

/**
 * ¿Puede este usuario hacer ESTA acción sobre ESTE recurso?
 *   dueño + permiso ":own"  ó  permiso ":any"
 * Si no puede, responde 404 (no 403): no se revela que el recurso existe.
 */
function assertAccess(user, action, row) {
    const isOwner = row.userId === user.id;
    const allowed = hasPermission(user, `reminder:${action}:any`)
        || (isOwner && hasPermission(user, `reminder:${action}:own`));
    if (!allowed) throw notFound();
}

export async function list(user, { scope, ...filters }) {
    if (scope === 'all' && !hasPermission(user, 'reminder:read:any')) {
        throw new AppError(403, 'FORBIDDEN', 'No tienes permiso para ver recordatorios de otros usuarios.');
    }
    const rows = await repo.list({ ...filters, userId: scope === 'own' ? user.id : null });
    return rows.map(toDto);
}

export async function get(user, id) {
    const row = await repo.findById(id);
    if (!row) throw notFound();
    assertAccess(user, 'read', row);
    return toDto(row);
}

export async function create(user, data) {
    // user_id sale del token, JAMÁS del body
    return toDto(await repo.create(user.id, data));
}

export async function update(user, id, data) {
    const row = await repo.findById(id);
    if (!row) throw notFound();
    assertAccess(user, 'update', row);

    // Si cambia la fecha u hora de término, la alarma vuelve a quedar pendiente
    const resetAlarm = row.fechaTermino !== data.fechaTermino || row.hora !== data.hora;
    await repo.update(id, data, resetAlarm);
    return toDto(await repo.findById(id));
}

export async function remove(user, id) {
    const row = await repo.findById(id);
    if (!row) throw notFound();
    assertAccess(user, 'delete', row);
    await repo.remove(id);
}