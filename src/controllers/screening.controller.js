import * as screeningService from '../services/screening.service.js';
import { parseIdParam } from '../utils/validators.js';

export async function getAll(req, res, next) {
  try {
    const movieId = req.query.movieId !== undefined ? parseIdParam(req.query.movieId, 'movieId') : undefined;
    const hallId = req.query.hallId !== undefined ? parseIdParam(req.query.hallId, 'hallId') : undefined;

    const screenings = await screeningService.getAllScreenings({ movieId, hallId });
    res.status(200).json({ data: screenings, count: screenings.length });
  } catch (error) {
    next(error);
  }
}

export async function getById(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const screening = await screeningService.getScreeningById(id);
    res.status(200).json({ data: screening });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    const screening = await screeningService.createScreening(req.validatedBody);
    res.status(201).json({ data: screening });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const screening = await screeningService.updateScreening(id, req.validatedBody);
    res.status(200).json({ data: screening });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    await screeningService.deleteScreening(id);
    res.status(200).json({ message: 'Сеанс успешно удалён' });
  } catch (error) {
    next(error);
  }
}

