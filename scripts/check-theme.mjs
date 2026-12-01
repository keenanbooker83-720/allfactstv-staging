import { readFileSync } from 'node:fs';
const sources = ['src/App.css', 'src/index.css', 'index.html', 'public/favicon.svg'];
const colorTokens = [];
for (const file of sources) {
  const content = readFileSync(file, 'utf8');
  for (const match of content.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const value = match[0].toLowerCase(), text = value.slice(1);
    const fields = text.length <= 4
      ? [...text.slice(0,3)].map(c => c + c)
      : [text.slice(0,2),text.slice(2,4),text.slice(4,6)];
    const [r,g,b] = fields.map(c => Number.parseInt(c,16));
    if (g > r + 7 && g > b + 7 && g > r * 1.08 && g > b * 1.08) colorTokens.push(file + ':' + value);
  }
}
const css=readFileSync('src/App.css','utf8');
const component=readFileSync('src/App.tsx','utf8');
const errors=[];
if (colorTokens.length) errors.push('Residual green-dominant theme colors: ' + colorTokens.join(', '));
if (/green-dot/.test(css+component)) errors.push('Legacy green-dot status class is still present.');
if (!css.includes('.status-dot') || !component.includes('status-dot')) errors.push('Neutral status-dot class missing.');
if (!css.includes('.sidebar nav button.active')) errors.push('Unified active navigation style missing.');
if (!css.includes('prefers-reduced-motion')) errors.push('Reduced motion settings missing.');
if (errors.length) {console.error(errors.join('\n'));process.exit(1)}
console.log('Theme integrity passed: no green framework colors, coherent navigation, accessible motion.');
