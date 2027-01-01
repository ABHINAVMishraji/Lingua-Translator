'use strict';

const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { translateText } = require('./translate.js');
const languages = require('./languages.js');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

async function translate(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  function fail(status, error) {
    res.writeHead(status);
    res.end(JSON.stringify({ error }));
  }
  if (req.headers.origin !== 'http://' + req.headers.host ||
      req.headers['content-type'] !== 'application/json') return fail(403, 'Invalid request.');
  let body = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10000) return fail(413, 'Request too large.');
  }
  let data;
  try { data = JSON.parse(body); } catch { return fail(400, 'Invalid request.'); }
  const { text, from, to } = data || {};
  if (typeof text !== 'string' || !text.trim() || Array.from(text).length > 1000 ||
      typeof from !== 'string' || typeof to !== 'string' ||
      !Object.hasOwn(languages, from) || !Object.hasOwn(languages, to)) {
    return fail(400, 'Check the text and language pair.');
  }
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  const timer = setTimeout(() => controller.abort(), 29000);
  try {
    const result = await translateText(text, from, to, controller.signal);
    res.end(JSON.stringify({ result }));
  } catch (err) {
    if (controller.signal.aborted) return fail(504, 'Translation timed out. Please try again.');
    fail(502, err instanceof TypeError ? 'Could not reach Google Translate. Please try again.' : err.message);
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers.host !== '127.0.0.1:' + server.address().port) return res.writeHead(403).end();
  try {
    if (req.method === 'POST' && req.url === '/translate') return await translate(req, res);
    const file = req.url === '/' ? 'index.html' : req.url.slice(1);
    if (req.method !== 'GET' || !/^(index\.html|styles\.css|(?:app|languages|local)\.js|assets\/(?:jakarta\.woff2|(?:flight|logo|flags\/[a-z]{2})\.svg))$/.test(file)) {
      return res.writeHead(404).end();
    }
    let contents = await readFile(path.join(__dirname, file));
    if (file === 'index.html') contents = contents.toString().replace('src="translate.js"', 'src="local.js"');
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] });
    res.end(contents);
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});

if (require.main === module) {
  server.listen(0, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + server.address().port;
    console.log('Open ' + url + ' in your browser. Press Ctrl+C here to stop Lingua.');
    if (process.argv.includes('--open') && process.platform === 'win32') {
      require('node:child_process').execFile('explorer.exe', [url], { windowsHide: true }, () => {});
    }
  });
}
module.exports = server;
