/**
 * @fileoverview Middleware para Validação de Schema de Requisição usando Zod.
 *
 * Este módulo fornece um middleware que valida automaticamente o corpo (body),
 * os parâmetros de rota (params) e os parâmetros de query (query) de uma
 * requisição contra um schema Zod definido na rota.
 */

const { ZodError } = require("zod");
const logger = require("../utils/logger");

/**
 * Cria um middleware que valida partes da requisição contra um schema Zod.
 *
 * @param {object} schema - Um objeto que pode conter as chaves 'body', 'query', ou 'params',
 *   cada uma com um schema Zod correspondente.
 *   Ex: { body: z.object({ ... }), query: z.object({ ... }) }
 *
 * @returns {import('express').RequestHandler} Um middleware Express de validação.
 */
const validateRequest = (schema) => (req, res, next) => {
  try {
    // 1. Valida os parâmetros da rota (ex: /users/:id)
    if (schema.params) {
      // O Zod faz o parse e a coerção de tipos (ex: string '123' para número 123)
      req.params = schema.params.parse(req.params);
    }

    // 2. Valida os parâmetros de query (ex: /users?page=1)
    if (schema.query) {
      req.query = schema.query.parse(req.query);
    }

    // 3. Valida o corpo da requisição (para POST, PUT, PATCH)
    if (schema.body) {
      req.body = schema.body.parse(req.body);
    }

    // Se todas as validações passaram, continua para o próximo middleware
    return next();
  } catch (error) {
    // 4. Se o erro for uma instância de ZodError, formata e envia uma resposta 400.
    if (error instanceof ZodError) {
      logger.warn(
        {
          ip: req.ip,
          path: req.path,
          errors: error.errors,
        },
        "Falha na validação da requisição.",
      );

      // Formata os erros do Zod para uma resposta mais clara e útil para o cliente.
      const formattedErrors = error.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      }));

      // Cria um objeto de erro customizado para ser pego pelo errorHandler global,
      // mas também funciona de forma independente.
      const validationError = new Error("A requisição falhou na validação.");
      validationError.name = "ValidationFailed";
      validationError.statusCode = 400;
      validationError.details = formattedErrors;

      return next(validationError); // Passa o erro formatado para o errorHandler.
    }

    // 5. Se for outro tipo de erro, passa para o errorHandler global.
    return next(error);
  }
};

module.exports = {
  validateRequest,
};
