/**
 * @fileoverview Logger estruturado e configurável usando Pino.
 *
 * Este módulo exporta uma instância do logger Pino que é configurada
 * para ser legível em desenvolvimento (com pino-pretty) e eficiente
 * em produção (formato JSON).
 */

const pino = require("pino");

// 1. Define as opções do logger com base no ambiente.
const loggerOptions = {
  // Define o nível mínimo de log a ser exibido (ex: 'info', 'debug', 'warn').
  level: process.env.LOG_LEVEL || "info",

  // 2. Configuração específica para o ambiente de desenvolvimento.
  ...(process.env.NODE_ENV !== "production" && {
    transport: {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: 'SYS:yyyy-mm-dd"T"HH:MM:ss.l"Z"',
        ignore: "pid,hostname", // Oculta campos desnecessários no desenvolvimento
      },
    },
  }),
};

// 3. Cria e exporta a instância completa do logger Pino.
// Esta instância terá todos os métodos necessários: .info, .error, .debug, .warn, .fatal, .trace, e .child().
const logger = pino(loggerOptions);

module.exports = logger;
