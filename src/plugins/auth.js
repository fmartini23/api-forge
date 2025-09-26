/**
 * @fileoverview Plugin Fastify para Gerenciamento de Autenticação.
 *
 * Este plugin é responsável por:
 * 1. Inicializar as estratégias de autenticação stateless (JWT, API Key).
 * 2. Registrar o plugin de autenticação stateful (OAuth).
 * 3. Adicionar "decoradores" à instância do Fastify para que as rotas possam
 *    aplicar a autenticação de forma declarativa e desacoplada.
 */

const fp = require("fastify-plugin");
const { createJwtHook, generateToken } = require("../authentication/jwt");
const { createApiKeyHook } = require("../authentication/apiKey");
const oauthPlugin = require("../authentication/oauth"); // Importa o plugin OAuth refatorado

/**
 * Um plugin Fastify que configura todo o sistema de autenticação.
 * @param {import('fastify').FastifyInstance} fastify - A instância do Fastify.
 * @param {object} authConfig - O objeto de configuração de autenticação do usuário.
 */
async function authPlugin(fastify, authConfig) {
  // Um mapa para armazenar as instâncias dos hooks das estratégias stateless.
  const strategies = {};

  // 1. Inicializa as estratégias stateless que foram configuradas pelo usuário.
  if (authConfig?.jwt) {
    fastify.log.info("Initializing JWT authentication strategy...");
    strategies.jwt = createJwtHook(authConfig.jwt);

    // Adiciona um decorador para que `fastify.generateToken()` esteja disponível.
    fastify.decorate("generateToken", (payload) => {
      return generateToken(payload, authConfig.jwt);
    });
  }

  if (authConfig?.apiKey) {
    fastify.log.info("Initializing API Key authentication strategy...");
    strategies.apiKey = createApiKeyHook(authConfig.apiKey);
  }

  // 2. Registra o plugin OAuth, passando sua configuração específica.
  // O plugin OAuth cuidará de sua própria inicialização e registro de rotas.
  if (authConfig?.oauth) {
    fastify.log.info("Initializing OAuth authentication plugin...");
    await fastify.register(oauthPlugin, authConfig.oauth);
  }

  // 3. Adiciona o decorador principal `authenticate`.
  // Este decorador fornece o hook de autenticação para as estratégias stateless.
  fastify.decorate("authenticate", (strategyName) => {
    const hook = strategies[strategyName];

    // Se a rota pede uma estratégia que não foi configurada, lança um erro claro.
    if (!hook) {
      // A estratégia pode ser OAuth, que é tratada de forma diferente (não retorna um hook simples).
      // Por enquanto, este decorador serve apenas para JWT e API Key.
      throw new Error(
        `Estratégia de autenticação stateless '${strategyName}' não está configurada ou não é suportada.`,
      );
    }

    // Retorna o hook de autenticação, que será adicionado ao array `preHandler` da rota.
    return hook;
  });
}

// Exporta como um plugin Fastify, garantindo que os decoradores sejam globais.
module.exports = fp(authPlugin);
