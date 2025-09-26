/**
 * @fileoverview Exemplo de um servidor de API básico usando a versão 2.0 do api-forge (com Fastify).
 *
 * Este servidor demonstra:
 * 1. Como instanciar o ApiForgeServer.
 * 2. Como definir rotas públicas e protegidas com JWT.
 * 3. Como usar schemas Zod para validação e documentação automática.
 * 4. Como configurar a documentação OpenAPI (Swagger).
 * 5. Como aplicar rate limiting a uma rota específica.
 */

const { z } = require('zod');
const ApiForgeServer = require('api-forge'); // Importa o framework

// --- Definição dos Schemas de Validação (com Zod) ---
// Usar schemas Zod é uma boa prática para garantir a consistência dos dados
// e agora também gera a documentação da API automaticamente.

const loginSchema = {
  body: z.object({
    username: z.string().min(3, { message: 'O nome de usuário deve ter pelo menos 3 caracteres.' }),
    password: z.string().min(6, { message: 'A senha deve ter pelo menos 6 caracteres.' }),
  }),
};

// --- Definição das Rotas ---
// As rotas são definidas em um array de objetos, de forma declarativa.

const routes = [
  {
    method: 'POST',
    path: '/login',
    schema: loginSchema, // Anexa o schema de validação à rota
    rateLimit: { // Aplica um rate limit mais restrito para a rota de login
      max: 5,
      timeWindow: '1 minute',
    },
    /**
     * Handler para a rota de login.
     * @param {import('fastify').FastifyRequest} request
     * @param {import('fastify').FastifyReply} reply
     */
    handler: async (request, reply) => {
      // Em uma aplicação real, você validaria o usuário e a senha contra um banco de dados.
      // Aqui, estamos apenas simulando um login bem-sucedido.
      const { username } = request.body;

      if (username === 'fmartini' && request.body.password === '123456') {
        // Gera um token JWT com o payload do usuário.
        // A função `generateToken` é adicionada à instância do servidor.
        const token = request.server.generateToken({
          id: 'user-123',
          username: username,
          roles: ['user'],
        });

        return { token };
      }

      // Se as credenciais estiverem incorretas, o Fastify envia um erro 401.
      reply.code(401).send({ error: 'Unauthorized', message: 'Credenciais inválidas.' });
    },
  },
  {
    method: 'GET',
    path: '/profile',
    auth: 'jwt', // Protege esta rota usando a estratégia de autenticação JWT.
    /**
     * Handler para a rota de perfil.
     * @param {import('fastify').FastifyRequest} request
     * @param {import('fastify').FastifyReply} reply
     */
    handler: async (request, reply) => {
      // O hook de autenticação JWT já validou o token e anexou o payload
      // do usuário ao objeto `request.user`.
      const user = request.user;

      return {
        message: `Bem-vindo ao seu perfil, ${user.username}!`,
        userData: user,
      };
    },
  },
];

// --- Configuração Principal do Servidor ---

const serverConfig = {
  port: 3000,
  host: '0.0.0.0',

  // Configuração da autenticação
  auth: {
    jwt: {
      secretKey: 'SUA_CHAVE_SECRETA_SUPER_SECRETA_AQUI', // Mude isso em produção!
      sign: {
        expiresIn: '1h', // Opções de assinatura do token
      },
    },
  },

  // Configuração da documentação OpenAPI (Swagger)
  docs: {
    title: 'API de Exemplo - ApiForge v2',
    description: 'Demonstração das funcionalidades do ApiForge.',
    version: '1.0.0',
    routePrefix: '/docs', // Acessível em http://localhost:3000/docs
  },

  // Array de rotas
  routes: routes,
};

// --- Inicialização do Servidor ---

async function main( ) {
  console.log('Iniciando o servidor de exemplo do api-forge...');
  const server = new ApiForgeServer(serverConfig);
  await server.start();
}

main().catch((err) => {
  console.error('Erro ao iniciar o servidor:', err);
  process.exit(1);
});
