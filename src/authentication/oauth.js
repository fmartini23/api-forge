/**
 * @fileoverview Plugin Fastify para Autenticação OAuth 2.0 usando Passport.
 *
 * Este plugin integra o Passport.js ao Fastify para simplificar a configuração
 * de provedores OAuth (Google, GitHub, etc.).
 */

const fp = require("fastify-plugin");
const fastifyPassport = require("@fastify/passport");
const fastifySession = require("@fastify/session");
const fastifyCookie = require("@fastify/cookie");

/**
 * Um plugin Fastify que configura o sistema de autenticação OAuth.
 * @param {import('fastify').FastifyInstance} fastify - A instância do Fastify.
 * @param {object} oauthConfig - A configuração OAuth do usuário (ex: { providers: {...} }).
 */
async function oauthPlugin(fastify, oauthConfig) {
  if (
    !oauthConfig?.providers ||
    Object.keys(oauthConfig.providers).length === 0
  ) {
    fastify.log.info(
      "Nenhum provedor OAuth configurado. Pulando a inicialização do OAuth.",
    );
    return;
  }

  // 1. Registra os plugins de pré-requisito para o Passport
  // O Passport requer sessões para o fluxo de redirecionamento do OAuth.
  await fastify.register(fastifyCookie);
  await fastify.register(fastifySession, {
    secret:
      oauthConfig.sessionSecret ||
      "a-default-session-secret-that-should-be-changed", // O usuário DEVE sobrescrever isso
    cookie: { secure: process.env.NODE_ENV === "production" },
  });

  // 2. Registra o plugin de integração do Passport
  await fastify.register(fastifyPassport.initialize());
  await fastify.register(fastifyPassport.secureSession());

  // Configura a serialização/desserialização do usuário para a sessão do Passport
  fastifyPassport.registerUserSerializer(async (user) => user);
  fastifyPassport.registerUserDeserializer(async (user) => user);

  // 3. Itera sobre os provedores configurados e registra as estratégias e rotas
  for (const providerName in oauthConfig.providers) {
    const providerOptions = oauthConfig.providers[providerName];

    if (
      !providerOptions.strategy ||
      !providerOptions.scope ||
      !providerOptions.onSuccess
    ) {
      throw new Error(
        `Configuração para o provedor OAuth '${providerName}' está incompleta.`,
      );
    }

    const { strategy, scope, onSuccess, onFailure } = providerOptions;

    // Registra a estratégia no Passport
    fastifyPassport.use(providerName, strategy);

    // Cria as rotas de autenticação e callback
    createOAuthRoutes(fastify, providerName, scope, onSuccess, onFailure);
  }
}

/**
 * Função auxiliar para criar as rotas de autenticação para um provedor.
 */
function createOAuthRoutes(fastify, providerName, scope, onSuccess, onFailure) {
  const authPath = `/auth/${providerName}`;
  const callbackPath = `/auth/${providerName}/callback`;

  // Rota de início da autenticação (redireciona para o provedor)
  fastify.get(authPath, fastifyPassport.authenticate(providerName, { scope }));

  // Rota de callback (o provedor redireciona para cá)
  fastify.get(
    callbackPath,
    {
      // O middleware de autenticação do Passport é colocado no hook `preValidation`
      preValidation: fastifyPassport.authenticate(providerName, {
        failureRedirect: onFailure ? "/login/failed" : undefined, // Rota para onde redirecionar em caso de falha
      }),
    },
    async (request, reply) => {
      // Se a autenticação for bem-sucedida, `request.user` conterá o perfil.
      // A função `onSuccess` do usuário é chamada para finalizar o processo.
      return onSuccess(request, reply, request.user);
    },
  );

  // Rota opcional para falha, se `onFailure` for definido
  if (onFailure) {
    fastify.get("/login/failed", onFailure);
  }
}

module.exports = fp(oauthPlugin);
