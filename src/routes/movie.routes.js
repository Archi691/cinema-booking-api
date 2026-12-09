import { Router } from 'express';
import * as movieController from '../controllers/movie.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { createMovieSchema, updateMovieSchema } from '../utils/validators.js';

const router = Router();

router.get('/', movieController.getAll);
router.get('/:id', movieController.getById);
router.post('/', requireAuth, requireRole('admin'), validateBody(createMovieSchema), movieController.create);
router.patch('/:id', requireAuth, requireRole('admin'), validateBody(updateMovieSchema), movieController.update);
router.delete('/:id', requireAuth, requireRole('admin'), movieController.remove);

export default router;

