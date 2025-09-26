/**
 * @fileoverview Manipulador de Upload de Arquivos para Fastify.
 *
 * Este módulo abstrai a complexidade do plugin `@fastify/multipart`,
 * permitindo que o upload de arquivos seja configurado de forma declarativa
 * diretamente na definição da rota. Ele cria um hook `preValidation`
 * que processa os arquivos recebidos.
 */

const fs = require("fs");
const util = require("util");
const { pipeline } = require("stream");
const path = require("path");

// Converte a função de pipeline baseada em callback para uma baseada em Promise.
const pump = util.promisify(pipeline);

/**
 * Cria um hook `preValidation` do Fastify para lidar com uploads de arquivos.
 *
 * @param {object} options - Opções de configuração para o upload.
 * @param {string} options.dest - O diretório de destino para os arquivos.
 * @param {string|string[]} options.fields - Define o(s) campo(s) de arquivo esperado(s).
 *   Ex: 'avatar' (single), ['gallery', 'documents'] (multiple fields).
 * @param {object} [options.limits] - Limites para o upload (ex: { fileSize: 5 * 1024 * 1024 }).
 *
 * @returns {function} Um hook `preValidation` assíncrono do Fastify.
 * @throws {Error} Se a configuração de upload for inválida.
 */
const createUploadHook = (options) => {
  if (!options || !options.dest || !options.fields) {
    throw new Error(
      "A configuração de upload requer as propriedades 'dest' (destino) e 'fields' (campos).",
    );
  }

  // Garante que o diretório de destino exista.
  try {
    fs.mkdirSync(options.dest, { recursive: true });
  } catch (error) {
    throw new Error(
      `Não foi possível criar o diretório de upload em: ${options.dest}`,
    );
  }

  /**
   * O hook `preValidation` do Fastify.
   * @param {import('fastify').FastifyRequest} request
   * @param {import('fastify').FastifyReply} reply
   */
  return async function (request, reply) {
    // Verifica se a requisição é do tipo multipart.
    if (!request.isMultipart()) {
      // Se a rota espera um upload mas não o recebe, podemos optar por lançar um erro.
      // reply.code(400).send({ error: 'Bad Request', message: 'Requisição deve ser do tipo multipart/form-data.' });
      return; // Ou simplesmente continuar, dependendo da lógica desejada.
    }

    const parts = request.parts();
    request.body = {}; // Inicializa o body para armazenar os campos de texto.
    request.files = {}; // Objeto para armazenar informações dos arquivos processados.

    for await (const part of parts) {
      if (part.file) {
        // É um arquivo
        const fieldName = part.fieldname;

        // Verifica se este campo de arquivo é esperado
        if (
          Array.isArray(options.fields) &&
          !options.fields.includes(fieldName)
        ) {
          continue; // Ignora campos de arquivo não esperados
        }

        // Gera um nome de arquivo único e seguro
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        const extension = path.extname(part.filename);
        const newFilename = `${fieldName}-${uniqueSuffix}${extension}`;
        const savePath = path.join(options.dest, newFilename);

        // Faz o streaming do arquivo para o disco
        await pump(part.file, fs.createWriteStream(savePath));

        // Armazena as informações do arquivo no objeto request.files
        if (!request.files[fieldName]) {
          request.files[fieldName] = [];
        }
        request.files[fieldName].push({
          fieldname: fieldName,
          originalname: part.filename,
          filename: newFilename,
          path: savePath,
          size: part.file.bytesRead, // Tamanho do arquivo
        });
      } else {
        // É um campo de texto
        request.body[part.fieldname] = part.value;
      }
    }
  };
};

module.exports = {
  createUploadHook,
};
