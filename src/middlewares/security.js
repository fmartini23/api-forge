/**
 * @fileoverview Módulo para configuração de middlewares de segurança.
 *
 * Este arquivo centraliza a configuração de middlewares essenciais de segurança,
 * como Helmet (para proteção de cabeçalhos HTTP) e CORS (para controle de
 * acesso de diferentes origens), aplicando-os ao servidor Express.
 */

const helmet = require("helmet");
const cors = require("cors");
const logger = require("../utils/logger");

/**
 * Configura e aplica os middlewares de segurança no aplicativo Express.
 *
 * @param {import('express').Application} app - A instância do aplicativo Express.
 * @param {object} [config] - Um objeto de configuração opcional.
 * @param {object} [config.corsOptions] - Opções personalizadas a serem passadas para o middleware CORS.
 *   Se não for fornecido, o CORS será habilitado com as configurações padrão.
 * @param {object} [config.helmetOptions] - Opções personalizadas a serem passadas para o middleware Helmet.
 */
const setupSecurityMiddlewares = (app, config = {}) => {
  // 1. Helmet: Adiciona uma camada de segurança configurando vários cabeçalhos HTTP.
  // Ajuda a proteger contra ataques comuns como Cross-Site Scripting (XSS), clickjacking, etc.
  // Usamos as opções fornecidas pelo usuário ou as configurações padrão do Helmet.
  app.use(helmet(config.helmetOptions));
  logger.debug("Security middleware: Helmet activated.");

  // 2. CORS: Habilita o Cross-Origin Resource Sharing.
  // Essencial para APIs que serão consumidas por aplicações web de um domínio diferente.
  // Se o usuário fornecer `corsOptions`, elas serão usadas. Caso contrário, `cors()`
  // habilita o acesso de qualquer origem, o que é útil para desenvolvimento e APIs públicas.
  if (config.corsOptions) {
    app.use(cors(config.corsOptions));
    logger.debug("Security middleware: CORS activated with custom options.");
  } else {
    app.use(cors());
    logger.debug(
      "Security middleware: CORS activated with default settings (allowing all origins).",
    );
  }
};

module.exports = {
  setupSecurityMiddlewares,
};
