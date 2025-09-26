/**
 * @fileoverview Configurador de Limitação de Taxa (Rate Limiting) para Fastify.
 *
 * Este módulo abstrai a configuração do plugin `@fastify/rate-limit`,
 * fornecendo padrões sensatos e permitindo que o usuário personalize
 * o comportamento de forma declarativa na definição da rota.
 */

/**
 * Cria um objeto de configuração para o plugin `@fastify/rate-limit`.
 *
 * @param {object} userOptions - Opções de configuração fornecidas pelo usuário na rota.
 *   Estas são as mesmas opções usadas pelo plugin `@fastify/rate-limit`.
 *
 * @returns {object} Um objeto de configuração mesclado, pronto para ser usado pelo Fastify.
 */
const configureRateLimit = (userOptions = {}) => {
  // 1. Define uma configuração padrão razoável.
  const defaultOptions = {
    // Janela de tempo em milissegundos.
    timeWindow: 15 * 60 * 1000, // 15 minutos

    // Número máximo de requisições permitidas por IP durante a `timeWindow`.
    max: 100,

    // Mensagem de erro a ser enviada quando o limite é excedido.
    // O Fastify cuidará de enviá-la com o status 429.
    errorResponseBuilder: (req, context) => ({
      error: "TooManyRequests",
      message: `Limite de taxa de requisições excedido. Tente novamente após ${context.after}.`,
    }),
  };

  // 2. Mescla as opções fornecidas pelo usuário com as opções padrão.
  // As opções do usuário têm prioridade.
  const finalOptions = { ...defaultOptions, ...userOptions };

  return finalOptions;
};

module.exports = {
  configureRateLimit,
};
