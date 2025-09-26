/**
 * @fileoverview Testes de integração para a classe ApiForgeServer (versão Fastify).
 *
 * Esta suíte de testes valida o funcionamento de ponta a ponta do framework,
 * incluindo ciclo de vida, roteamento, autenticação, validação, rate limiting e upload.
 */

const request = require('supertest');
const path = require('path');
const fs = require('fs');
const { z } = require('zod');
const ApiForgeServer = require('../src/index');
const { createUploadHook } = require('../src/middlewares/uploadHandler');

// --- Configuração do Ambiente de Teste ---
const TEST_PORT = 9998;
const SECRET_KEY = 'fastify-test-secret';
const UPLOAD_DIR = path.join(__dirname, 'uploads_test');
const TEST_FILE_PATH = path.join(__dirname, 'test-file.txt');

describe('ApiForgeServer - Integração com Fastify', () => {
  let serverInstance;
  let app; // Instância do servidor Fastify para o supertest

  // Hooks para limpar o ambiente antes e depois dos testes
  beforeEach(() => {
    if (fs.existsSync(UPLOAD_DIR)) {
      fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
    }
    fs.writeFileSync(TEST_FILE_PATH, 'this is a test file for fastify uploads.');
  });

  afterEach(async () => {
    if (serverInstance) {
      await serverInstance.stop();
      serverInstance = null;
      app = null;
    }
    if (fs.existsSync(TEST_FILE_PATH)) {
      fs.unlinkSync(TEST_FILE_PATH);
    }
  });

  // --- Testes de Ciclo de Vida e Funcionalidades Básicas ---
  describe('Funcionalidades Básicas e Documentação', () => {
    it('deve iniciar e parar o servidor corretamente', async () => {
      serverInstance = new ApiForgeServer({ port: TEST_PORT });
      await serverInstance.start();
      app = serverInstance.app;
      expect(app.server.listening).toBe(true);
    });

    it('deve servir a documentação OpenAPI na rota /docs', async () => {
      serverInstance = new ApiForgeServer({
        port: TEST_PORT,
        docs: { routePrefix: '/docs' },
      });
      await serverInstance.start();
      app = serverInstance.app;

      const res = await request(app.server).get('/docs/static/index.html');
      expect(res.statusCode).toBe(200);
      expect(res.text).toContain('<title>Swagger UI</title>');
    });
  });

  // --- Testes de Autenticação e Validação ---
  describe('Autenticação (JWT) e Validação (Zod)', () => {
    beforeEach(async () => {
      serverInstance = new ApiForgeServer({
        port: TEST_PORT,
        auth: { jwt: { secretKey: SECRET_KEY } },
        routes: [
          {
            method: 'POST',
            path: '/login',
            schema: { body: z.object({ user: z.string() }) },
            handler: async (req) => ({ token: serverInstance.generateToken({ id: req.body.user }) }),
          },
          {
            method: 'GET',
            path: '/profile',
            auth: 'jwt',
            handler: async (req) => ({ user: req.user }),
          },
        ],
      });
      await serverInstance.start();
      app = serverInstance.app;
    });

    it('deve retornar um token no login e autenticar uma rota protegida', async () => {
      const loginRes = await request(app.server)
        .post('/login')
        .send({ user: 'test-user' });
      expect(loginRes.statusCode).toBe(200);
      const token = loginRes.body.token;

      const profileRes = await request(app.server)
        .get('/profile')
        .set('Authorization', `Bearer ${token}`);
      expect(profileRes.statusCode).toBe(200);
      expect(profileRes.body.user.id).toBe('test-user');
    });

    it('deve retornar erro 400 se a validação do schema falhar', async () => {
      const res = await request(app.server)
        .post('/login')
        .send({ user: 123 }); // Envia tipo errado
      expect(res.statusCode).toBe(400);
      // CORRIGIDO: Verifica a mensagem de erro real do Zod
      expect(res.body.message).toContain('Expected string, received number');
    });
  });

  // --- Testes de Rate Limiting ---
  describe('Rate Limiting', () => {
    it('deve bloquear requisições após o limite da rota ser atingido', async () => {
      serverInstance = new ApiForgeServer({
        port: TEST_PORT,
        routes: [{
          method: 'GET',
          path: '/limited',
          rateLimit: { max: 2, timeWindow: '10 seconds' },
          handler: async () => 'ok',
        }],
      });
      await serverInstance.start();
      app = serverInstance.app;

      await request(app.server).get('/limited').expect(200);
      await request(app.server).get('/limited').expect(200);
      await request(app.server).get('/limited').expect(429);
    });
  });

  // --- Testes de Upload de Arquivos ---
  describe('Upload de Arquivos', () => {
    it('deve fazer o upload de um arquivo e processar campos de texto', async () => {
      serverInstance = new ApiForgeServer({
        port: TEST_PORT,
        routes: [{
          method: 'POST',
          path: '/upload',
          preValidation: [createUploadHook({ dest: UPLOAD_DIR, fields: ['myFile'] })],
          handler: async (req) => ({
            body: req.body,
            files: req.files,
          }),
        }],
      });
      await serverInstance.start();
      app = serverInstance.app;

      const res = await request(app.server)
        .post('/upload')
        .field('description', 'A test file')
        .attach('myFile', TEST_FILE_PATH);

      expect(res.statusCode).toBe(200);
      // CORRIGIDO: O `uploadHandler` popula `req.body`, que é retornado diretamente.
      expect(res.body.body.description).toBe('A test file');
      expect(res.body.files.myFile[0].fieldname).toBe('myFile');
      
      const uploadedFilename = res.body.files.myFile[0].filename;
      const uploadedFilePath = path.join(UPLOAD_DIR, uploadedFilename);
      expect(fs.existsSync(uploadedFilePath)).toBe(true);
    });
  });
});
