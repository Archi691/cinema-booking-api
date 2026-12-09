import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { createBookingSchema, updateBookingSchema } from '../utils/validators.js';

const router = Router();

router.use(requireAuth);

router.get('/', bookingController.getAll);
router.get('/:id', bookingController.getById);
router.post('/', validateBody(createBookingSchema), bookingController.create);
router.patch('/:id', validateBody(updateBookingSchema), bookingController.update);
router.delete('/:id', bookingController.remove);

export default router;

