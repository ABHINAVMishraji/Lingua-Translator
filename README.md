# Lingua

On Windows, double-click **Start Lingua.cmd** with Node.js 20 or later installed. Keep its window open while translating. To start manually on any platform, run `node server.js` and open the local address printed in the terminal. The server listens only on your computer. No packages, account or API key are needed.

You can also open **index.html** directly without Node.js. Some browsers block repeated requests in this mode. The local launcher avoids that browser restriction.

1. Select the source and target languages.
2. Type up to 1,000 characters or choose a sample phrase.
3. Select **Translate**, or press **Ctrl + Enter** on Windows or **⌘ + Enter** on macOS.

Use the arrows to reverse the language pair. After a translation, this also swaps the two texts. The speaker buttons use the voices available in your browser. Clipboard access may require permission. History holds the last 20 translations in memory until cleared or the page is reloaded or closed.

## Translation service

Translation requires internet access. The app sends submitted text to Google Translate through the Vercel function, the local server, or directly from the browser when opening the HTML file. It uses an unofficial, keyless web endpoint that can change or rate-limit requests. Avoid submitting confidential text. Translation quality and formality can vary.

The client sends the entire passage in one request for context. For Hindi, the app corrects a common mismatch between the formal subject आप and the progressive verb ending. Editing the input or changing the language cancels the active request. Requests time out after 30 seconds.

## Vercel

Import the repository root as an Other project. The included Vercel configuration runs `node build.js` to copy the frontend into `dist` and serves the translation handler at `/api/translate`. No environment variables are required.

## Testing

With Node.js 20 or later, run `node --test translate.test.js` to check Hindi agreement, request encoding, paragraph handling, cancellation, and API errors without making live requests.

## Assets

The interface uses Plus Jakarta Sans under the [SIL Open Font License](assets/FONT-LICENSE.txt) and flag-icons under the [MIT License](assets/flags/LICENSE.txt).
