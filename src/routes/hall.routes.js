import { Router } from 'express';
import * as hallController from '../controllers/hall.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { createHallSchema, updateHallSchema } from '../utils/validators.js';

const router = Router();

router.get('/', hallController.getAll);
router.get('/:id', hallController.getById);
router.post('/', requireAuth, requireRole('admin'), validateBody(createHallSchema), hallController.create);
router.patch('/:id', requireAuth, requireRole('admin'), validateBody(updateHallSchema), hallController.update);
router.delete('/:id', requireAuth, requireRole('admin'), hallController.remove);

export default router;

