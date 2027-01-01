// Both the local launcher and Vercel serve this same-origin API.
async function translateText(text, from, to, signal) {
  const response = await fetch('/api/translate', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, from, to })
  });
  const data = await response.json().catch(() => null);
  if (!data) throw new Error('Translation service unavailable. Please try again.');
  if (!response.ok) throw new Error(data.error);
  return data.result;
}
