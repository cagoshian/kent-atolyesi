// Assemble the existing classic-script modules in their tested dependency order.
// All application source stays editable; dist is disposable and self-contained.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, basename, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
function inject(template, marker, value) {
  if (template.split(marker).length !== 2) throw new Error('Expected exactly one marker: ' + marker);
  return template.replace(marker, () => value);
}
export function build({ write = true } = {}) {
  const manifest = JSON.parse(read('scripts/manifest.json'));
  const fonts = ['400Regular', '700Bold'].map((name) => {
    const data = readFileSync(resolve(root, 'assets/fonts', name + '.woff')).toString('base64');
    return '@font-face{font-family:Inter;src:url(data:font/woff;base64,'+data+') format("woff");font-weight:'+name.slice(0,3)+';font-display:swap}\n';
  }).join('');
  const styles = fonts + ['style.css', 'sim.css', 'theme.css'].map(name => read('src/styles/'+name)).join('');
  const city = read('assets/city.json').trim();
  JSON.parse(city);
  let code = 'const BASE='+city+';\n'+read('src/data/city-context.js');
  for (const [name, path] of Object.entries(manifest.examples)) {
    const data = read(path);
    JSON.parse(data);
    code += '\nconst '+name+'='+data+';\n';
  }
  const simulation = manifest.simulation.map(read).join('\n');
  for (const path of manifest.scripts) {
    let source = read(path);
    if (source.includes('/*fleet*/')) source = inject(source, '/*fleet*/', simulation);
    code += '\n\n// '+basename(path, '.js')+'\n'+source;
  }
  let html = read('src/index.html');
  html = inject(html, '/*styles*/', styles);
  html = inject(html, '<!--license-->', '<!--'+read('assets/fonts/OFL.txt')+'-->');
  html = inject(html, '/*code*/', code);
  if (write) {
    const dir = resolve(root, 'dist');
    mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, 'index.html'), html);
    writeFileSync(resolve(dir, 'app.js'), code);
    const version = JSON.parse(read('package.json')).version;
    const release = 'KentAtolyesi-v'+version.replace(/^(\d+\.\d+)\.0(?=$|-(?:beta|rc)\.)/, '$1').replace('-beta.', '-Beta-').replace('-rc.', '-RC')+'.html';
    writeFileSync(resolve(dir, release), html);
    console.log('Built dist/index.html and dist/'+release);
  }
  return html;
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) build();
