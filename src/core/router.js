/**
 * @fileoverview Construtor de Rotas para Fastify.
 *
 * Este módulo é um plugin Fastify responsável por ler a configuração de rotas
 * do usuário e registrá-las na instância do Fastify. Ele usa o padrão de
 * callback 'done' para garantir um tratamento de erro robusto durante a inicialização.
 */

const fp = require('fastify-plugin');

/**
 * Um plugin Fastify que constrói e registra as rotas da aplicação.
 * @param {import('fastify').FastifyInstance} fastify - A instância do Fastify.
 * @param {object} options - As opções passadas durante o registro do plugin.
 * @param {function} done - A callback para sinalizar o término do plugin.
 */
function buildRouter(fastify, options, done) {
  const { routes = [] } = options;

  if (routes.length === 0) {
    fastify.log.warn('Nenhuma rota definida no array de configuração.');
    return done(); // Sinaliza que o plugin terminou com sucesso.
  }

  fastify.log.info('Building API routes...');

  // Usa um loop for...of para iterar sobre as rotas.
  for (const route of routes) {
    // Validação básica da estrutura da rota
    if (!route.method || !route.path || !route.handler) {
      fastify.log.warn({ route: { method: route.method, path: route.path } }, 'A rota está malformada e será ignorada.');
      continue; // Pula para a próxima iteração do loop
    }

    const preHandler = [];
    if (route.auth) {
      try {
        const authHook = fastify.authenticate(route.auth);
        preHandler.push(authHook);
      } catch (error) {
        const routeError = new Error(`Falha ao configurar a autenticação para a rota '${route.method} ${route.path}': ${error.message}`);
        fastify.log.error(routeError);
        // CORREÇÃO FINAL: Passa o erro para a callback 'done'.
        // Isso sinaliza ao Fastify que o plugin falhou de forma controlada e testável.
        return done(routeError);
      }
    }

    // Registra a rota usando a API nativa do Fastify
    fastify.route({
      method: route.method,
      url: route.path,
      schema: route.schema,
      config: {
        rateLimit: route.rateLimit,
      },
      preValidation: route.preValidation,
      preHandler,
      handler: route.handler,
    });

    fastify.log.debug(`Rota registrada: ${route.method.toUpperCase()} ${route.path}`);
  }

  fastify.log.info('All API routes have been built successfully.');
  done(); // Sinaliza que o plugin terminou com sucesso.
}

// Exporta como um plugin Fastify
module.exports = fp(buildRouter);
