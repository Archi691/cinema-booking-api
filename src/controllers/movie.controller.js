import { AppError } from '../utils/appError.js';
import * as movieService from '../services/movie.service.js';
import { parseIdParam } from '../utils/validators.js';

export async function getAll(req, res, next) {
  try {
    const { genre, search } = req.query;
    if ([genre, search].some((value) => value !== undefined && typeof value !== 'string')) {
      throw new AppError(400, 'Параметры genre и search должны быть строками');
    }
    const movies = await movieService.getAllMovies({ genre, search });
    res.status(200).json({ data: movies, count: movies.length });
  } catch (error) {
    next(error);
  }
}

export async function getById(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const movie = await movieService.getMovieById(id);
    res.status(200).json({ data: movie });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    const movie = await movieService.createMovie(req.validatedBody);
    res.status(201).json({ data: movie });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const movie = await movieService.updateMovie(id, req.validatedBody);
    res.status(200).json({ data: movie });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    await movieService.deleteMovie(id);
    res.status(200).json({ message: 'Фильм успешно удалён' });
  } catch (error) {
    next(error);
  }
}

