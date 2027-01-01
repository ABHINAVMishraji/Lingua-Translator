// Loaded instead of translate.js when the local Node server is running.
async function translateText(text, from, to, signal) {
  const response = await fetch('/translate', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, from, to })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data.result;
}
