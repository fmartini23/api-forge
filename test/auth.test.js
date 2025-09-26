/**
 * @fileoverview Testes para o sistema de autenticação (plugins e hooks).
 *
 * Esta suíte de testes valida o `authPlugin` e os hooks individuais de cada
 * estratégia de autenticação (JWT, API Key) de forma isolada.
 */

const fastify = require('fastify');
const authPlugin = require('../src/plugins/auth');

describe('Sistema de Autenticação (Plugins e Hooks)', () => {
  let app;

  // Cria uma nova instância do Fastify para cada teste para garantir o isolamento.
  beforeEach(() => {
    app = fastify();
  });

  describe('authPlugin', () => {
    it('deve adicionar os decoradores "authenticate" e "generateToken" ao Fastify', async () => {
      await app.register(authPlugin, { jwt: { secretKey: 'secret' } });
      await app.ready();

      expect(typeof app.authenticate).toBe('function');
      expect(typeof app.generateToken).toBe('function');
    });

    it('não deve adicionar "generateToken" se a estratégia JWT não for configurada', async () => {
      await app.register(authPlugin, { apiKey: { validate: () => true } });
      await app.ready();

      expect(typeof app.authenticate).toBe('function');
      expect(app.generateToken).toBeUndefined();
    });

    it('o decorador "authenticate" deve lançar um erro para estratégias não configuradas', async () => {
      await app.register(authPlugin, { jwt: { secretKey: 'secret' } });
      await app.ready();

      // Tenta obter um hook para uma estratégia que não foi configurada
      expect(() => app.authenticate('apiKey')).toThrow(
        "Estratégia de autenticação stateless 'apiKey' não está configurada ou não é suportada."
      );
    });
  });

  describe('JWT Authentication Hook', () => {
    const secretKey = 'jwt-test-secret';
    let token;

    beforeEach(async () => {
      await app.register(authPlugin, { jwt: { secretKey } });
      app.route({
        method: 'GET',
        url: '/protected-jwt',
        preHandler: [app.authenticate('jwt')], // Aplica o hook JWT
        handler: async (req) => ({ user: req.user }),
      });
      await app.ready();
      token = app.generateToken({ id: 'user123', scope: 'test' });
    });

    it('deve autenticar com sucesso com um token válido', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/protected-jwt',
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(res.statusCode).toBe(200);
      const payload = JSON.parse(res.payload);
      expect(payload.user.id).toBe('user123');
    });

    it('deve retornar 401 se nenhum token for fornecido', async () => {
      const res = await app.inject({ method: 'GET', url: '/protected-jwt' });
      expect(res.statusCode).toBe(401);
      expect(JSON.parse(res.payload).message).toBe('Token de autenticação não fornecido ou malformado.');
    });

    it('deve retornar 401 para um token com assinatura inválida', async () => {
      const tamperedToken = token.slice(0, -1) + 'X';
      const res = await app.inject({
        method: 'GET',
        url: '/protected-jwt',
        headers: { Authorization: `Bearer ${tamperedToken}` },
      });
      expect(res.statusCode).toBe(401);
      expect(JSON.parse(res.payload).message).toBe('Token inválido ou expirado.');
    });
  });

  describe('API Key Authentication Hook', () => {
    const validApiKey = 'my-secret-api-key';

    beforeEach(async () => {
      await app.register(authPlugin, {
        apiKey: {
          validate: async (key) => key === validApiKey,
        },
      });
      app.route({
        method: 'GET',
        url: '/protected-apikey',
        preHandler: [app.authenticate('apiKey')], // Aplica o hook API Key
        handler: async () => ({ status: 'ok' }),
      });
      await app.ready();
    });

    it('deve autenticar com sucesso com uma API Key válida', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/protected-apikey',
        headers: { 'X-API-Key': validApiKey },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.payload)).toEqual({ status: 'ok' });
    });

    it('deve retornar 401 se a API Key estiver faltando', async () => {
      const res = await app.inject({ method: 'GET', url: '/protected-apikey' });
      expect(res.statusCode).toBe(401);
      expect(JSON.parse(res.payload).message).toContain("Cabeçalho de autenticação 'X-API-Key' não encontrado.");
    });

    it('deve retornar 401 se a API Key for inválida', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/protected-apikey',
        headers: { 'X-API-Key': 'invalid-key' },
      });
      expect(res.statusCode).toBe(401);
      expect(JSON.parse(res.payload).message).toBe('Chave de API inválida.');
    });
  });
});
