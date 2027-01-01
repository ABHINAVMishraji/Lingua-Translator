const { test } = require('node:test');
const assert = require('node:assert/strict');
const { translateText } = require('./translate.js');

test('the reported English question uses Hindi machine translation and formal agreement', async t => {
  const input = 'what are you doing';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const request = new URL(url);
    assert.equal(request.hostname, 'translate.googleapis.com');
    assert.equal(request.searchParams.get('sl'), 'en');
    assert.equal(request.searchParams.get('tl'), 'hi');
    assert.equal(options.method, 'POST');
    assert.equal(options.body.get('q'), input);
    return Response.json({ sentences: [{ trans: 'आप क्या कर रहे हो' }] });
  });
  assert.equal(await translateText(input, 'en', 'hi'), 'आप क्या कर रहे हैं');
});

test('Hindi agreement respects informal subjects, punctuation and other pronouns', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ sentences: [
    { trans: 'आप कहाँ जा रही हो? ' }, { trans: 'तुम क्या कर रहे हो? ' },
    { trans: 'आप जानते हैं कि तुम क्या कर रहे हो?' }
  ] }));
  const result = await translateText('Where are you going? What are you doing? Do you know what you are doing?', 'en', 'hi');
  assert.equal(result, 'आप कहाँ जा रही हैं? तुम क्या कर रहे हो? आप जानते हैं कि तुम क्या कर रहे हो?');
});

test('whole paragraphs stay together and the request passes through its abort signal', async t => {
  const input = 'One & two + #3 🌍\n\n' + 'Thank you. '.repeat(60).trim();
  const { signal } = new AbortController();
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.signal, signal);
    assert.equal(options.body.get('q'), input);
    assert.equal(new URL(url).searchParams.has('q'), false);
    return Response.json({ sentences: [
      { trans: 'Uno y dos + #3 🌍\n\n' }, { trans: 'Gracias. '.repeat(60) }
    ] });
  });
  const result = await translateText(' ' + input + '\n', 'en', 'es', signal);
  assert.equal(result, ' Uno y dos + #3 🌍\n\n' + 'Gracias. '.repeat(60).trim() + '\n');
  assert.equal(mock.mock.callCount(), 1);
});

test('preserves regional Chinese codes and returns the provider response', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('sl'), 'zh-CN');
    assert.equal(params.get('tl'), 'zh-TW');
    return Response.json({ sentences: [{ trans: '謝謝' }] });
  });
  assert.equal(await translateText('谢谢', 'zh-CN', 'zh-TW'), '謝謝');
});

test('retries transient connection failures once', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ sentences: [{trans:'Hola'}] }));
  mock.mock.mockImplementationOnce(async () => { throw new TypeError('Failed to fetch'); });
  assert.equal(await translateText('Hello', 'en', 'es'), 'Hola');
  assert.equal(mock.mock.callCount(), 2);
});

test('rejects rate limits, invalid responses and missing translations', async t => {
  const replies = [new Response('', { status: 429 }), new Response('unavailable', { status: 400 }),
    new Response('<html>'), Response.json({ sentences: [{ trans: 'partial' }, {}] }),
    Response.json({ sentences: [] })];
  t.mock.method(globalThis, 'fetch', async () => replies.shift());
  await assert.rejects(translateText('Hello', 'en', 'es'), /Too many/);
  while (replies.length) await assert.rejects(translateText('Hello', 'en', 'es'), /unavailable/);
});
