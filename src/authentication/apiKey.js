/**
 * @fileoverview Estratégia de Autenticação via Chave de API (API Key) para Fastify.
 *
 * Este módulo fornece um hook `preHandler` para proteger rotas usando uma chave de API.
 */

const logger = require('../utils/logger');

/**
 * Cria um hook `preHandler` do Fastify para autenticação por API Key.
 *
 * @param {object} options - As opções para a estratégia.
 * @param {function(string): Promise<boolean>|boolean} options.validate - Uma função que recebe a chave
 *   e retorna `true` se for válida, ou `false` caso contrário.
 * @param {string} [options.header='X-API-Key'] - O nome do cabeçalho HTTP de onde a chave será extraída.
 *
 * @returns {function} Um hook `preHandler` assíncrono do Fastify.
 * @throws {Error} Se a função `validate` não for fornecida.
 */
function createApiKeyHook(options) {
  // Valida se a configuração mínima (a função de validação) foi fornecida.
  if (!options || typeof options.validate !== 'function') {
    throw new Error('A estratégia de autenticação "apiKey" requer uma função "validate" nas opções.');
  }

  const { validate, header = 'X-API-Key' } = options;
  const headerLowerCase = header.toLowerCase(); // Cabeçalhos HTTP são case-insensitive

  /**
   * O hook `preHandler` do Fastify.
   * @param {import('fastify').FastifyRequest} request
   * @param {import('fastify').FastifyReply} reply
   */
  return async function (request, reply) {
    const apiKey = request.headers[headerLowerCase];

    // 1. Verifica se a chave de API foi fornecida no cabeçalho
    if (!apiKey) {
      const err = new Error(`Cabeçalho de autenticação '${header}' não encontrado.`);
      err.statusCode = 401; // Unauthorized
      throw err;
    }

    // 2. A validação é envolvida em um único try/catch para lidar com erros inesperados.
    try {
      const isValid = await validate(apiKey);

      // 3. Se a chave não for válida, lança um erro 401 que será enviado ao cliente.
      if (!isValid) {
        logger.warn({ ip: request.ip, path: request.url }, 'Tentativa de acesso com API Key inválida.');
        const err = new Error('Chave de API inválida.');
        err.statusCode = 401; // Unauthorized
        throw err; // Lança o erro 401 diretamente.
      }

      // 4. Se a chave for válida, a execução do hook termina e o Fastify continua.
    } catch (error) {
      // 5. Captura erros. Se o erro já for um dos nossos erros 401, apenas o relança.
      // Se for um erro inesperado (sem statusCode), o transforma em um erro 500.
      if (error.statusCode) {
        throw error;
      }

      logger.error({ err: error }, 'Erro inesperado durante a validação da API Key.');
      const serverError = new Error('Ocorreu um erro no servidor ao validar a chave de API.');
      serverError.statusCode = 500; // Internal Server Error
      throw serverError;
    }
  };
}

module.exports = {
  createApiKeyHook,
};
