'use strict';

const fs = require('node:fs');

fs.mkdirSync('dist', { recursive: true });
for (const file of ['styles.css', 'app.js', 'local.js', 'languages.js', 'assets']) {
  fs.cpSync(file, 'dist/' + file, { recursive: true });
}
const page = fs.readFileSync('index.html', 'utf8');
fs.writeFileSync('dist/index.html', page.replace('src="translate.js"', 'src="local.js"'));
