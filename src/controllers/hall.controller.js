import * as hallService from '../services/hall.service.js';
import { parseIdParam } from '../utils/validators.js';

export async function getAll(req, res, next) {
  try {
    const halls = await hallService.getAllHalls();
    res.status(200).json({ data: halls, count: halls.length });
  } catch (error) {
    next(error);
  }
}

export async function getById(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const hall = await hallService.getHallById(id);
    res.status(200).json({ data: hall });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    const hall = await hallService.createHall(req.validatedBody);
    res.status(201).json({ data: hall });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    const hall = await hallService.updateHall(id, req.validatedBody);
    res.status(200).json({ data: hall });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    const id = parseIdParam(req.params.id, 'id');
    await hallService.deleteHall(id);
    res.status(200).json({ message: 'Зал успешно удалён' });
  } catch (error) {
    next(error);
  }
}

