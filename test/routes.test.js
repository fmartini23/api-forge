/**
 * @fileoverview Testes para o plugin construtor de rotas (buildRouter).
 *
 * Esta suíte de testes foca em garantir que o plugin `buildRouter`
 * interpreta corretamente a configuração de rotas e as registra no Fastify,
 * aplicando a autenticação e os schemas de validação corretamente.
 */

const fastify = require('fastify');
const { z } = require('zod');
const { serializerCompiler, validatorCompiler } = require('fastify-type-provider-zod');
const buildRouter = require('../src/core/router');
const authPlugin = require('../src/plugins/auth');

describe('buildRouter Fastify Plugin', () => {
  let app;

  // Cria uma nova instância do Fastify para cada teste para garantir o isolamento.
  beforeEach(() => {
    app = fastify();
    // Configura o validador Zod para os testes que o utilizam.
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
  });

  it('deve registrar uma rota GET e POST simples com sucesso', async () => {
    const routes = [
      { method: 'GET', path: '/ping', handler: async () => ({ message: 'pong' }) },
      { method: 'POST', path: '/echo', handler: async (req) => ({ echoed: req.body }) },
    ];

    await app.register(buildRouter, { routes });
    await app.ready();

    const pingRes = await app.inject({ method: 'GET', url: '/ping' });
    expect(pingRes.statusCode).toBe(200);
    expect(JSON.parse(pingRes.payload)).toEqual({ message: 'pong' });

    const echoRes = await app.inject({ method: 'POST', url: '/echo', payload: { data: 'test' } });
    expect(echoRes.statusCode).toBe(200);
    expect(JSON.parse(echoRes.payload)).toEqual({ echoed: { data: 'test' } });
  });

  it('deve ignorar rotas malformadas sem quebrar', async () => {
    const routes = [
      { method: 'GET', path: '/good', handler: async () => 'ok' },
      { method: 'GET', handler: async () => 'bad' }, // Sem path
      { path: '/bad2', handler: async () => 'bad' }, // Sem method
    ];

    await expect(app.register(buildRouter, { routes })).resolves.not.toThrow();
    await app.ready();

    const goodRes = await app.inject({ method: 'GET', url: '/good' });
    expect(goodRes.statusCode).toBe(200);

    const badRes = await app.inject({ method: 'GET', url: '/bad' });
    expect(badRes.statusCode).toBe(404);
  });

  it('deve aplicar o schema de validação Zod à rota', async () => {
    const routes = [{
      method: 'POST',
      path: '/validate',
      schema: {
        body: z.object({ name: z.string().min(3) }),
      },
      handler: async (req) => ({ name: req.body.name }),
    }];

    await app.register(buildRouter, { routes });
    await app.ready();

    const validRes = await app.inject({
      method: 'POST',
      url: '/validate',
      payload: { name: 'Fernando' },
    });
    expect(validRes.statusCode).toBe(200);

    const invalidRes = await app.inject({
      method: 'POST',
      url: '/validate',
      payload: { name: 'Fe' },
    });
    expect(invalidRes.statusCode).toBe(400);
    const payload = JSON.parse(invalidRes.payload);
    expect(payload.message).toContain('String must contain at least 3 character(s)');
  });

  it('deve aplicar o hook de autenticação para rotas protegidas', async () => {
    const routes = [{
      method: 'GET',
      path: '/protected',
      auth: 'jwt',
      handler: async (req) => ({ user: req.user }),
    }];

    await app.register(authPlugin, { jwt: { secretKey: 'test-secret' } });
    await app.register(buildRouter, { routes });
    await app.ready();

    const token = app.generateToken({ id: 'user1' });
    const res = await app.inject({
      method: 'GET',
      url: '/protected',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.payload).user.id).toBe('user1');
  });

  it('deve lançar um erro fatal se uma estratégia de autenticação não configurada for solicitada', async () => {
    const routes = [{
      method: 'GET',
      path: '/broken',
      auth: 'non-existent-strategy',
      handler: async () => 'never-reached',
    }];

    // CORREÇÃO FINAL E DEFINITIVA: Usa um try/catch abrangente para garantir a captura do erro.
    try {
      await app.register(authPlugin, { jwt: { secretKey: 'test-secret' } });
      await app.register(buildRouter, { routes });
      await app.ready();

      // Se o código chegar aqui, o teste deve falhar, pois o erro esperado não foi lançado.
      fail('O processo de inicialização deveria ter falhado, mas não falhou.');
    } catch (error) {
      // SUCESSO! O erro foi capturado. Agora verificamos a mensagem.
      expect(error.message).toContain(
        "Falha ao configurar a autenticação para a rota 'GET /broken': Estratégia de autenticação stateless 'non-existent-strategy' não está configurada ou não é suportada."
      );
    }
  });
});
