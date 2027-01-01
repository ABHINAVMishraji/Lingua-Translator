'use strict';

// Match a formal Hindi subject with its formal progressive auxiliary.
// Leave informal subjects and clauses with an intervening pronoun alone.
function hindiAgreement(sentence) {
  if (!/^\s*आप\s/u.test(sentence) || /\s(?:तुम|तू|मैं|हम|वह|वे|जो|कि)\s/u.test(sentence)) {
    return sentence;
  }
  return sentence.replace(/^(\s*आप\s+[\p{Script=Devanagari} ]*?(?:रहे|रही)) हो(?=[?।.!]?\s*$)/u, '$1 हैं');
}

async function requestTranslation(url, options) {
  try {
    const response = await fetch(url, options);
    if (response.status < 500) return response;
  } catch (error) {
    if (options.signal?.aborted || !(error instanceof TypeError)) throw error;
  }
  // Retry a transient connection or server failure once, never a rate limit.
  await new Promise(resolve => setTimeout(resolve, 800));
  options.signal?.throwIfAborted();
  return fetch(url, options);
}

async function translateText(text, from, to, signal) {
  if (from === to || !text.trim()) return text;

  // Send the whole passage in the request body so the translator has context.
  const params = new URLSearchParams({ client: 'gtx', sl: from, tl: to, dt: 't', dj: '1' });
  const response = await requestTranslation('https://translate.googleapis.com/translate_a/single?' + params, {
    method: 'POST',
    body: new URLSearchParams({ q: text.trim() }),
    signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'
  });
  if (response.status === 429) {
    throw new Error('Too many translation requests. Please try again later.');
  }
  const data = response.ok ? await response.json().catch(() => null) : null;
  const sentences = data?.sentences;
  if (!Array.isArray(sentences) || sentences.some(s => typeof s?.trans !== 'string') ||
      !sentences.some(s => s.trans.trim())) {
    throw new Error('Translation unavailable. Try another language pair or try again later.');
  }
  const result = sentences.map(s => to === 'hi' ? hindiAgreement(s.trans) : s.trans).join('');
  return text.replace(text.trim(), () => result.trim());
}

if (typeof module !== 'undefined') module.exports = { translateText };
