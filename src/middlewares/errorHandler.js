/**
 * @fileoverview Middleware global de tratamento de erros.
 *
 * Este middleware é o último na cadeia de middlewares e é responsável por
 * capturar quaisquer erros que ocorram durante o processamento da requisição,
 * formatando-os em uma resposta JSON padronizada e segura.
 */

const logger = require("../utils/logger");

/**
 * Middleware de tratamento de erros para o Express.
 *
 * @param {Error} err - O objeto de erro capturado. Pode ser um erro padrão do JS,
 *   um erro de uma biblioteca (como Zod), ou um erro customizado.
 * @param {import('express').Request} req - O objeto de requisição.
 * @param {import('express').Response} res - O objeto de resposta.
 * @param {import('express').NextFunction} next - A função para passar para o próximo middleware
 *   (necessária na assinatura, mas não usada aqui).
 */
const errorHandler = (err, req, res, next) => {
  // 1. Loga o erro no servidor usando o logger estruturado (Pino).
  // Em produção, isso gerará um log JSON com todos os detalhes do erro.
  // O objeto { err } é a forma idiomática do Pino para registrar um objeto de erro completo.
  logger.error({ err }, "Erro capturado pelo errorHandler global.");

  // 2. Determina o status code da resposta.
  // Usa o statusCode do erro se ele existir, senão, o padrão é 500 (Internal Server Error).
  const statusCode = err.statusCode || 500;

  // 3. Determina a mensagem de erro a ser enviada ao cliente.
  // Se o erro for intencional e tiver um status < 500, usamos a mensagem do erro.
  // Se for um erro de servidor (>= 500), usamos uma mensagem genérica para não vazar detalhes.
  const message =
    statusCode < 500 ? err.message : "Ocorreu um erro inesperado no servidor.";

  // 4. Monta a resposta de erro para o cliente.
  const errorResponse = {
    error: err.name || "InternalServerError",
    message: message,
  };

  // Em ambiente de desenvolvimento, podemos adicionar mais detalhes para facilitar o debug.
  if (process.env.NODE_ENV !== "production") {
    errorResponse.stack = err.stack;
    // Se o erro tiver uma propriedade 'details' (como nosso validador Zod), a incluímos.
    if (err.details) {
      errorResponse.details = err.details;
    }
  }

  // 5. Envia a resposta JSON padronizada.
  res.status(statusCode).json(errorResponse);
};

module.exports = errorHandler;
