/**
 * @fileoverview Gerenciador de Estratégias de Autenticação (Authentication Strategy Manager).
 *
 * Este módulo atua como um ponto de entrada central para todas as estratégias de
 * autenticação suportadas pelo api-forge. Ele é responsável por inicializar
 * e fornecer os middlewares de autenticação corretos com base na configuração
 * fornecida pelo usuário.
 */

// 1. Importação das implementações de cada estratégia a partir da mesma pasta
const {
  createJwtMiddleware,
  generateToken: generateJwtToken,
} = require("./jwt");
const { createApiKeyMiddleware } = require("./apiKey");
const { setupOAuth, createOAuthRoutes } = require("./oauth");

// 2. Mapa de construtores de middleware.
// Este mapa é a chave para o sistema dinâmico. Ele associa a string de
// configuração (ex: `auth: 'jwt'`) à função que cria o middleware correspondente.
const strategyBuilderMap = {
  jwt: createJwtMiddleware,
  apiKey: createApiKeyMiddleware,
};

/**
 * Obtém o middleware de autenticação para uma estratégia específica.
 * É chamado pelo `router.js` para cada rota que possui a propriedade `auth`.
 *
 * @param {string} strategyName - O nome da estratégia (ex: 'jwt', 'apiKey').
 * @param {object} authConfig - O objeto de configuração de autenticação completo do usuário.
 * @returns {import('express').RequestHandler} O middleware Express configurado.
 * @throws {Error} Se a estratégia solicitada não for suportada ou não estiver configurada.
 */
const getAuthMiddleware = (strategyName, authConfig) => {
  const builder = strategyBuilderMap[strategyName];

  if (!builder) {
    throw new Error(
      `Estratégia de autenticação '${strategyName}' não é suportada.`,
    );
  }

  const strategyOptions = authConfig[strategyName];
  if (!strategyOptions) {
    throw new Error(
      `Configuração para a estratégia '${strategyName}' não encontrada no objeto de autenticação.`,
    );
  }

  return builder(strategyOptions);
};

/**
 * Configura estratégias de autenticação que requerem uma configuração mais complexa
 * no nível do servidor Express (atualmente, apenas OAuth).
 *
 * @param {import('express').Application} app - A instância do aplicativo Express.
 * @param {import('express').Router} router - A instância do roteador Express.
 * @param {object} authConfig - O objeto de configuração de autenticação completo.
 */
const configureAuth = (app, router, authConfig) => {
  if (!authConfig) {
    return;
  }

  if (authConfig.oauth && authConfig.oauth.providers) {
    setupOAuth(app);
    for (const providerName in authConfig.oauth.providers) {
      const providerOptions = authConfig.oauth.providers[providerName];
      createOAuthRoutes(router, providerName, providerOptions);
    }
  }
};

/**
 * Função de conveniência para gerar um token JWT.
 *
 * @param {object} payload - O payload a ser incluído no token.
 * @param {object} authConfig - O objeto de configuração de autenticação.
 * @returns {string} O token JWT gerado.
 */
const generateToken = (payload, authConfig) => {
  if (!authConfig || !authConfig.jwt || !authConfig.jwt.secretKey) {
    throw new Error(
      'Não é possível gerar token: a configuração da estratégia "jwt" (com secretKey) é necessária.',
    );
  }
  const { secretKey, ...options } = authConfig.jwt;
  return generateJwtToken(payload, secretKey, options);
};

// 3. Exporta a API pública do módulo de autenticação.
module.exports = {
  getAuthMiddleware,
  configureAuth,
  generateToken,
};
