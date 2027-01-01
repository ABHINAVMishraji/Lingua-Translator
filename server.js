'use strict';

const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const translate = require('./api/translate.js');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers.host !== '127.0.0.1:' + server.address().port) return res.writeHead(403).end();
  try {
    if (req.method === 'POST' && req.url === '/api/translate') return await translate(req, res);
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
