import { Router } from 'express';
import authRoutes from './auth.routes.js';
import movieRoutes from './movie.routes.js';
import hallRoutes from './hall.routes.js';
import screeningRoutes from './screening.routes.js';
import bookingRoutes from './booking.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'cinema-booking-api',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/movies', movieRoutes);
router.use('/halls', hallRoutes);
router.use('/screenings', screeningRoutes);
router.use('/bookings', bookingRoutes);

export default router;

