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

console.log('PASS: traffic-light, summary and CSV exports share the English Flesch threshold of 60.');
