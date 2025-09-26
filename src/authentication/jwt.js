/**
 * @fileoverview Estratégia de Autenticação com JWT (JSON Web Token) para Fastify.
 *
 * Este módulo fornece um hook para validar tokens JWT e uma função
 * utilitária para gerá-los.
 */

const jwt = require("jsonwebtoken");

/**
 * Cria um hook `preHandler` do Fastify para autenticação JWT.
 * @param {object} options - As opções para a estratégia JWT.
 * @param {string} options.secretKey - A chave secreta.
 * @returns {function} Um hook `preHandler` assíncrono do Fastify.
 */
function createJwtHook(options) {
  if (!options?.secretKey) {
    throw new Error('JWT Hook requer uma "secretKey" na configuração.');
  }

  // Retorna o hook do Fastify
  return async function (request, reply) {
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      // No Fastify, lançar um erro dentro de um hook é a forma padrão de
      // interromper a requisição e enviar uma resposta de erro.
      const err = new Error(
        "Token de autenticação não fornecido ou malformado.",
      );
      err.statusCode = 401;
      throw err;
    }

    const token = authHeader.substring(7);

    try {
      const decoded = jwt.verify(token, options.secretKey);
      request.user = decoded; // Adiciona o usuário ao objeto de requisição
    } catch (err) {
      const error = new Error("Token inválido ou expirado.");
      error.statusCode = 401;
      // Adiciona o erro original para fins de log, se necessário
      error.originalError = err;
      throw error;
    }
  };
}

/**
 * Gera um novo JSON Web Token.
 * @param {object} payload - O objeto de dados a ser incluído no token.
 * @param {object} options - As opções da configuração JWT, incluindo a secretKey.
 * @returns {string} O token JWT gerado.
 */
function generateToken(payload, options) {
  const { secretKey, sign: signOptions = { expiresIn: "1h" } } = options;
  if (!payload || !secretKey) {
    throw new Error(
      'A geração de token requer um "payload" e uma "secretKey".',
    );
  }
  return jwt.sign(payload, secretKey, signOptions);
}

module.exports = {
  createJwtHook, // CORRIGIDO: O nome agora corresponde ao nome da função.
  generateToken,
};
