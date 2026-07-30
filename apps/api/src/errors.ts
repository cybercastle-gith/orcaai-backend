/**
 * Erro de domínio com status HTTP. O errorHandler lê `statusCode` e `name`,
 * então basta lançar isto para a resposta sair formatada corretamente.
 */
export class HttpError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, name: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = name;
  }

  static conflict(message: string): HttpError {
    return new HttpError(409, 'Conflict', message);
  }

  static notFound(message: string): HttpError {
    return new HttpError(404, 'NotFound', message);
  }

  static unauthorized(message: string): HttpError {
    return new HttpError(401, 'Unauthorized', message);
  }
}
