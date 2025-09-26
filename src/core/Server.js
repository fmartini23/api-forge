/**
 * @fileoverview A classe principal do servidor ApiForge, movida a Fastify.
 *
 * Esta classe encapsula a criação, configuração e inicialização de um servidor Fastify.
 * Ela atua como um orquestrador de alto nível, delegando a lógica de configuração
 * para um sistema de plugins robusto, começando pelo plugin raiz `apiPlugin`.
 */

const fastify = require('fastify');
const logger = require('../utils/logger');
const apiPlugin = require('../plugins/api'); // O plugin principal que organiza tudo.

class ApiForgeServer {
  /**
   * Cria uma instância do ApiForgeServer.
   * @param {object} config - O objeto de configuração principal do servidor.
   */
  constructor(config = {}) {
    // 1. Instancia o Fastify, passando nosso logger Pino diretamente.
    this.app = fastify({ logger });

    // 2. Armazena a configuração que será passada para os plugins.
    this.config = {
      port: config.port || 3000,
      host: config.host || '0.0.0.0',
      ...config,
    };

    // 3. Inicia o processo de configuração do servidor.
    this._setupServer();
  }

  /**
   * Orquestra o registro do plugin principal da aplicação.
   * @private
   */
  async _setupServer() {
    await this.app.register(apiPlugin, this.config);
  }

  /**
   * Inicia o servidor Fastify e o faz escutar na porta configurada.
   * O método é assíncrono e agora é sensível ao ambiente de teste.
   * @returns {Promise<void>}
   */
  async start() {
    try {
      // Garante que todos os plugins (incluindo rotas) foram carregados.
      await this.app.ready();
      await this.app.listen({ port: this.config.port, host: this.config.host });
    } catch (err) {
      // Loga o erro em qualquer ambiente.
      this.app.log.error(err);

      // CORRIGIDO: Comportamento sensível ao ambiente para facilitar os testes.
      if (process.env.NODE_ENV !== 'test') {
        // Em produção/desenvolvimento, um erro na inicialização é fatal.
        process.exit(1);
      } else {
        // Em ambiente de teste, lança o erro para que o Jest possa capturá-lo
        // e reportá-lo corretamente, em vez de apenas quebrar o processo.
        throw err;
      }
    }
  }

  /**
   * Para o servidor Fastify de forma segura.
   * @returns {Promise<void>}
   */
  async stop() {
    await this.app.close();
  }

  /**
   * Função de conveniência para gerar um token JWT.
   * @param {object} payload - O payload a ser assinado no token.
   * @returns {string} O token JWT gerado.
   */
  generateToken(payload) {
    if (typeof this.app.generateToken !== 'function') {
      throw new Error('O gerador de token não está disponível. Verifique se a estratégia de autenticação JWT está configurada.');
    }
    return this.app.generateToken(payload);
  }
}

module.exports = ApiForgeServer;
