import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const source = await fs.readFile(new URL('../../public/app.js', import.meta.url), 'utf8');

assert.match(source, /function difficultyThreshold\(language\)[\s\S]*?return language === 'en' \? 60 : 55;/u);
assert.match(source, /function lowThreshold\(result\)[\s\S]*?difficultyThreshold\(result\.language\)/u);
assert.match(source, /function pageRows\(result\)[\s\S]*?difficultyThreshold\(result\.language\)/u);
assert.match(source, /function fragmentRows\(result\)[\s\S]*?difficultyThreshold\(result\.language\)/u);
assert.match(source, /Flesch below 60/u);
assert.match(source, /Flesch < 60/u);
assert.doesNotMatch(source, /Flesch below 50|Flesch < 50|Flesch<50/u);
assert.match(source, /result\.criteria\.categories\.map\(row=>`<li class="score-\$\{row\.color\}">\$\{escapeHtml\(row\.label\)\}/u);
assert.doesNotMatch(source, /function difficultyAction\(/u);
assert.doesNotMatch(source, /stratified_random/u);

console.log('PASS: traffic-light, summary and CSV exports share the English Flesch threshold of 60; Methodology uses each exact published category label; exports contain no retired random-sampling label.');
