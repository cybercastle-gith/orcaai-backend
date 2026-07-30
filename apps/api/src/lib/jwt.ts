import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../errors.js';

export interface JwtPayload {
  accountId: string;
  email: string;
}

/**
 * Gera um token JWT para a conta autenticada.
 */
export function generateToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/**
 * Verifica e decodifica um token JWT.
 * Lança erro se o token for inválido ou expirado.
 */
export function verifyToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw HttpError.unauthorized('Token expirado. Faça login novamente.');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw HttpError.unauthorized('Token inválido.');
    }
    throw HttpError.unauthorized('Falha na autenticação.');
  }
}
