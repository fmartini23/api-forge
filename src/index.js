/**
 * @fileoverview Ponto de entrada principal para o pacote api-forge.
 *
 * Este arquivo exporta a classe principal do servidor, `ApiForgeServer`,
 * que é a interface primária para os usuários do pacote.
 */

const ApiForgeServer = require("./core/Server");

/**
 * O `api-forge` exporta uma única classe, `ApiForgeServer`, que permite
 * criar e configurar um servidor de API de forma declarativa.
 *
 * @example
 * const ApiForgeServer = require('api-forge');
 *
 * const config = {
 *   port: 3000,
 *   routes: [
 *     {
 *       method: 'GET',
 *       path: '/hello',
 *       handler: (req, res) => {
 *         res.send('Hello, World!');
 *       }
 *     }
 *   ]
 * };
 *
 * const server = new ApiForgeServer(config);
 * server.start();
 */
module.exports = ApiForgeServer;
