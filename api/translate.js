'use strict';

const { translateText } = require('../translate.js');
const languages = require('../languages.js');

module.exports = async function translate(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  function fail(status, error) {
    res.writeHead(status);
    res.end(JSON.stringify({ error }));
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(405, 'POST required.');
  }
  const protocol = req.headers.host?.startsWith('127.0.0.1:') ? 'http:' : 'https:';
  if (req.headers.origin !== protocol + '//' + req.headers.host ||
      req.headers['content-type'] !== 'application/json') return fail(403, 'Invalid request.');
  let data;
  try {
    // Vercel supplies parsed JSON. The desktop launcher supplies a Node stream.
    data = req.body;
    if (data === undefined) {
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 10000) return fail(413, 'Request too large.');
      }
      data = JSON.parse(body);
    }
  } catch { return fail(400, 'Invalid request.'); }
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
};
