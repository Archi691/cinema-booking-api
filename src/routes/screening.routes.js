import { Router } from 'express';
import * as screeningController from '../controllers/screening.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { createScreeningSchema, updateScreeningSchema } from '../utils/validators.js';

const router = Router();

router.get('/', screeningController.getAll);
router.get('/:id', screeningController.getById);
router.post('/', requireAuth, requireRole('admin'), validateBody(createScreeningSchema), screeningController.create);
router.patch('/:id', requireAuth, requireRole('admin'), validateBody(updateScreeningSchema), screeningController.update);
router.delete('/:id', requireAuth, requireRole('admin'), screeningController.remove);

export default router;

