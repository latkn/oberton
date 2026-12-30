const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const source = read('index.html');
const html = source
  .replace(/<link rel="stylesheet" href="([a-z]+\.css)">/g, (_, file) => '<style>\n' + read(file) + '\n</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '\n</script>');
fs.writeFileSync(path.join(__dirname,'Обертон.html'), html);

// Only the app's own referenced assets go into the desktop webview.
if (process.argv.includes('--desktop')) {
  const dist = path.join(__dirname, 'dist');
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), source);
  for (const [, file] of source.matchAll(/(?:src|href)="([a-z]+\.(?:js|css))"/g)) {
    fs.copyFileSync(path.join(__dirname, file), path.join(dist, file));
  }
}
