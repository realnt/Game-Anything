import { readFileSync, writeFileSync } from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../content/fallacies.json',import.meta.url),'utf8'));
writeFileSync(new URL('../game/fallacies.data.js',import.meta.url),
  '// Generated from content/fallacies.json.\nwindow.DEBATE_FALLACIES = '+JSON.stringify(data)+';\n');
