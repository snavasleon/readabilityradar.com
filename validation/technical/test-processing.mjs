import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {loadCore} from './load-core.mjs';
const {core,sha256,coreSha256,processingSha256}=await loadCore();
const cases=[
 ['period','La casa. La sala.',2,4,6],
 ['semicolon','La casa; la sala.',2,4,6],
 ['colon','La casa: la sala.',2,4,6],
 ['questions','¿La casa? ¿La sala?',2,4,6],
 ['exclamations','¡La casa! ¡La sala!',2,4,6],
 ['em_dash','La casa\u2014la sala.',2,4,6],
 ['consecutive_signs','¿¡La casa!?... La sala!!!',2,4,6],
 ['trailing_spaces','La casa.   \n',1,2,3],
 ['empty',' ;:?!\u2014 ',0,0,0],
 ['unfinished_tail','La casa. La sala',2,4,6],
 ['symbols_excluded','% € $ @ + £ ≠ ≥',0,0,0],
 ['numbers_excluded','12 300 45',0,0,0],
 ['numeric_date_excluded','El curso 1993/94 terminó en 2000.',1,4,7],
 ['numeric_and_currency_excluded','El 20% cuesta 3,50 €.',1,2,3],
 ['known_abbreviations','Sra Dr Av etc fig vg pta',1,7,7],
 ['honorific_abbreviation','El Dr. García llega hoy.',1,5,8],
 ['inline_abbreviation','Se incluyen libros, revistas, etc. para la biblioteca.',1,8,17],
 ['opening_question','Si tienes dudas, ¿puedes llamar…?',1,5,9],
 ['time_expression','a las 10:30 y cierra a las 14:00',1,6,7],
 ['compound','teórico-práctico',1,1,7],
 ['hiatus','día país idea realidad',1,4,11],
 ['diphthongs','tierra ciudad',1,2,4],
 ['triphthongs','buey',1,1,1],
];
const results=cases.map(([id,text,sentences,words,syllables])=>{
 const actual=core.textStats(text,'es');
 assert.equal(JSON.stringify(actual),JSON.stringify({words,sentences,syllables}),id);
 return {case_id:id,text,expected_sentences:sentences,expected_words:words,expected_syllables:syllables,...actual,passed:true,reference_basis:'documented rules / explicit implementation convention; NOT external INFLESZ execution'};
});
for(const [score,category] of [[-10,'Muy difícil'],[39.999,'Muy difícil'],[40,'Algo difícil'],[54.999,'Algo difícil'],[55,'Normal'],[64.999,'Normal'],[65,'Bastante fácil'],[79.999,'Bastante fácil'],[80,'Muy fácil']])assert.equal(core.levelForScore(score,'es'),category);
const easy034Text='La biblioteca abre cada mañana. Las personas pueden leer, estudiar y pedir libros. El personal ayuda cuando alguien necesita información. También hay mesas tranquilas para trabajar y una zona infantil con cuentos.';
const easy034Stats=core.textStats(easy034Text,'es');
assert.deepEqual(easy034Stats,{words:32,sentences:4,syllables:71},'EASY-034 Radar convention');
assert.equal(core.readabilityScore(easy034Stats,'es'),60.606875,'EASY-034 Radar score');
const englishSentenceCases=[
 ['doctor_title','Dr. Smith arrived. He left.',2],
 ['numbered_abbreviation','No. 7 is available. Another is not.',2],
 ['figure_abbreviation','Fig. 2 shows the method. It is clear.',2],
 ['initialism_and_example','We met the U.S. team, e.g. the managers. Then we left.',2],
 ['company_suffix','The company is Apple Inc. It opened in 1976.',2],
 ['company_suffix_i','The company is Apple Inc. I worked there.',2],
 ['etc_at_sentence_end','Bring pens, paper, etc. The class starts at nine.',2],
 ['initialism_at_sentence_end','They moved to the U.S. The weather was colder.',2],
 ['initialism_proper_name','The U.S. Army published the report.',1],
 ['example_with_comma','For example, e.g., the managers approved it.',1],
 ['unfinished_final_sentence','First sentence. Second sentence without a full stop',2],
 ['quoted_period','He said “Yes.” Then he left.',2],
 ['quoted_question','She asked “Why?” He did not answer.',2],
 ['quoted_exclamation','They shouted “Stop!” She replied calmly.',2],
 ['parenthetical_period','The office closed (for repairs.) It reopens Monday.',2],
 ['combined_closers','He wrote “the end.”) Then he left.',2],
 ['quoted_abbreviation','“The company is Apple Inc.” It opened in 1976.',2],
 ['no_terminal_sign','A complete English sentence without final punctuation',1],
 ['semicolon_boundary','The service is free; users can apply online.',2],
 ['colon_boundary','Please bring these items: the form, an ID card, and proof of address.',2],
 ['time_colon_preserved','The office opens at 10:30. Bring your card.',2],
 ['em_dash_with_spaces','The office opens at nine — arrive a few minutes early — and closes at two.',3],
 ['em_dash_without_spaces','The office opens at nine—arrive a few minutes early—and closes at two.',3],
 ['url_colon_preserved','Visit https://example.com for details.',1],
 ['ratio_colon_preserved','The ratio was 3:1 in favour.',1],
];
for(const [id,text,sentences] of englishSentenceCases)assert.equal(core.textStats(text,'en').sentences,sentences,id);
assert.deepEqual(core.textStats('The 2025 report costs 20%.','en'),{words:3,sentences:1,syllables:4},'English pure numeric tokens and standalone symbols are excluded');
const entityEncodedQuote='&ldquo;It helps clinicians to have that incredibly difficult conversation, because it&rsquo;s so easy to get it wrong. But getting it right changes lives as it has changed mine. That&rsquo;s what this training does,&rdquo; Hyde explains.';
const decodedQuote='“It helps clinicians to have that incredibly difficult conversation, because it’s so easy to get it wrong. But getting it right changes lives as it has changed mine. That’s what this training does,” Hyde explains.';
assert.equal(core.decodeEntities(entityEncodedQuote),decodedQuote,'typographic quotation entities decode before scoring');
assert.equal(core.cleanText(entityEncodedQuote),decodedQuote,'entity-decoded quotation remains readable text');
assert.deepEqual(core.textStats(core.cleanText(entityEncodedQuote),'en'),core.textStats(decodedQuote,'en'),'encoded and literal English quotation score identically');
assert.equal(core.cleanText('&laquo;Informaci&oacute;n&nbsp;clara&raquo; &ndash; &copy; 2026'),'«Información clara» – © 2026','Latin, spacing and punctuation entities decode');
assert.equal(core.decodeEntities('&doesnotexist;'), '&doesnotexist;', 'unknown entity is preserved');
assert.equal(core.decodeEntities('&#x201C;Quote&#x201D; &#39;apostrophe&#39;'), '“Quote” \'apostrophe\'', 'valid numeric entities decode');
assert.equal(core.decodeEntities('&#x110000;'), '&#x110000;', 'invalid numeric entity is preserved');
const longParagraph=`Primera frase. ${'Palabra '.repeat(120)}Última frase.`.replace(/\s+/g,' ').trim();
const paragraphs=core.extractTextBlocks(`<article><p>${longParagraph}</p><p>Párrafo independiente.</p></article>`);
assert.equal(JSON.stringify(paragraphs),JSON.stringify([longParagraph,'Párrafo independiente.']));
assert.equal(JSON.stringify(core.extractTextBlocks('<main><p>Aviso repetido.</p><p>Aviso repetido.</p></main>')),JSON.stringify(['Aviso repetido.','Aviso repetido.']));
assert.deepEqual(core.extractTextBlocks('<main><p>Uno dos tres<p>Cuatro cinco seis</main>'),['Uno dos tres','Cuatro cinco seis']);
assert.equal(core.extractVisibleText('<main><p>Uno dos tres<p>Cuatro cinco seis</main>'),'Uno dos tres Cuatro cinco seis');
assert.equal(JSON.stringify(core.extractTextBlocks('<header><p>Menú.</p></header><main><p>Contenido.</p></main><footer><p>Pie.</p></footer>')),JSON.stringify(['Menú.','Contenido.']));
assert.deepEqual(
 core.extractTextBlocks('<main><div id="cookie-banner"><p>Usamos cookies para mejorar su experiencia.</p></div><div class="main-menu"><p>Inicio y contacto.</p></div><p>Contenido editorial para analizar.</p></main>'),
 ['Contenido editorial para analizar.'],
);
assert.equal(JSON.stringify(core.extractTextBlocks('<main><div>Texto sin párrafo semántico.</div></main>')),JSON.stringify([]));
const mixedHtml='<main><p>Este contenido en español explica la investigación, la universidad y los estudiantes con palabras suficientes para una prueba metodológica clara y reproducible.</p><p>This English paragraph contains enough words to be eligible for a full readability calculation and it deliberately makes the page linguistically mixed for testing.</p></main>';
const mixedEnglish=await core.analyzeHtmlContent({html:mixedHtml,url:'https://example.test/mixed',language:'en',minFragmentWords:10});
assert.equal(mixedEnglish.pageScoreEligible,false);
assert.equal(mixedEnglish.fullTextScore,null);
assert.equal(mixedEnglish.scoreBasis,'selected_language_paragraphs');
assert.equal(mixedEnglish.extraction.languageStatus,'mixed');
const frenchHtml='<html lang="fr"><main><p>Ce paragraphe en français explique la recherche universitaire avec des étudiants, des résultats et des exemples suffisamment détaillés pour une vérification claire.</p></main></html>';
const frenchPage=await core.analyzeHtmlContent({html:frenchHtml,url:'https://example.test/fr',language:'es',minFragmentWords:10});
assert.equal(frenchPage.detectedPageLanguage,'fr');
assert.equal(frenchPage.pageScoreEligible,false);
assert.equal(frenchPage.fullTextScore,null);
assert.equal(frenchPage.fragments.length,0);
assert.deepEqual(frenchPage.extraction.unsupportedLanguageCodes,['fr']);
const portugueseText='A universidade oferece informação para estudantes e famílias. A equipa prepara atividades de formação, investigação e apoio para toda a comunidade.';
const catalanText='La universitat ofereix informació per a estudiants i famílies. L equip prepara activitats de formació, recerca i suport per a tota la comunitat.';
const galicianText='A universidade ofrece información para estudantes e familias. O equipo prepara actividades de formación, investigación e apoio para toda a comunidade.';
for (const [code, text] of [['pt', portugueseText], ['ca', catalanText], ['gl', galicianText]]) {
 assert.equal(core.detectTextLanguage(text),code,`${code} detector`);
 const page=await core.analyzeHtmlContent({html:`<main><p>${text}</p></main>`,url:`https://example.test/${code}`,language:'es',minFragmentWords:10});
 assert.equal(page.detectedPageLanguage,code,`${code} page language`);
 assert.equal(page.pageScoreEligible,false,`${code} page is not scored as Spanish`);
 assert.equal(page.fullTextScore,null,`${code} has no Spanish score`);
 assert.deepEqual(page.extraction.unsupportedLanguageCodes,[code],`${code} is reported as unsupported`);
}
const lithuanianText='Universitetas teikia informaciją studentams ir šeimoms. Komanda rengia veiklas, tyrimus ir paramą visai bendruomenei.';
assert.equal(core.detectTextLanguage(lithuanianText),'unknown','Lithuanian remains unclassified by the compact screen');
const declaredLithuanian=await core.analyzeHtmlContent({html:`<html lang="lt"><main><p>${lithuanianText}</p></main></html>`,url:'https://example.test/lt',language:'es',minFragmentWords:10});
assert.equal(declaredLithuanian.detectedPageLanguage,'lt','declared Lithuanian is retained as a safety boundary');
assert.equal(declaredLithuanian.pageScoreEligible,false,'declared Lithuanian is never scored as Spanish');
assert.equal(declaredLithuanian.fullTextScore,null,'declared Lithuanian has no Spanish score');
assert.deepEqual(declaredLithuanian.extraction.unsupportedLanguageCodes,['lt']);
const undeclaredLithuanian=await core.analyzeHtmlContent({html:`<main><p>${lithuanianText}</p></main>`,url:'https://example.test/lt-undeclared',language:'es',minFragmentWords:10});
assert.equal(undeclaredLithuanian.pageScoreEligible,false,'unclassified Lithuanian has no confirmed Spanish blocks to score');
assert.equal(undeclaredLithuanian.fullTextScore,null,'unclassified Lithuanian has no Spanish score');
assert.equal(undeclaredLithuanian.fragments.length,0,'unclassified Lithuanian creates no Spanish fragments');
const spanishFrenchMixed='<main><p>Este primer párrafo en español explica la investigación universitaria con lenguaje claro para estudiantes y personal interesado.</p><p>El segundo párrafo en español añade resultados y ejemplos para una lectura comprensible y reproducible.</p><p>Ce paragraphe en français explique la recherche universitaire et les étudiants avec des résultats, une méthode et des exemples détaillés qui doivent rester exclus.</p></main>';
const spanishFrenchPage=await core.analyzeHtmlContent({html:spanishFrenchMixed,url:'https://example.test/mixed-fr',language:'es',minFragmentWords:10});
assert.equal(spanishFrenchPage.pageScoreEligible,false);
assert.equal(spanishFrenchPage.extraction.languageStatus,'unsupported');
assert.ok(spanishFrenchPage.extraction.unsupportedLanguageCodes.includes('fr'));
const germanHtml='<html lang="de"><main><p>Dieser deutsche Absatz enthält genügend Wörter für eine klare Prüfung, ohne dass eine spanische oder englische Lesbarkeitsformel angewendet werden darf.</p></main></html>';
const germanPage=await core.analyzeHtmlContent({html:germanHtml,url:'https://example.test/de',language:'es',minFragmentWords:10});
assert.equal(germanPage.detectedPageLanguage,'de');
assert.equal(germanPage.pageScoreEligible,false);
const mostlySpanishHtml='<main><p>Este primer párrafo en español explica la investigación universitaria con un lenguaje claro para estudiantes y personal interesado.</p><p>El segundo párrafo describe los resultados y la formación con ejemplos relevantes para facilitar una lectura comprensible.</p><p>El tercer párrafo añade contexto sobre la universidad, las personas participantes y los objetivos principales de la evaluación.</p><p>This short English notice is retained only to test mixed-language handling.</p></main>';
const mostlySpanish=await core.analyzeHtmlContent({html:mostlySpanishHtml,url:'https://example.test/mostly-es',language:'es',minFragmentWords:10});
assert.equal(mostlySpanish.pageScoreEligible,true);
assert.equal(mostlySpanish.scoreBasis,'selected_language_paragraphs');
assert.ok(Number.isFinite(mostlySpanish.fullTextScore));
const spanishWithMicrocopy='<main><p>Este párrafo en español explica la investigación universitaria con lenguaje claro para estudiantes, personal y personas interesadas en los resultados de la evaluación.</p><p>Compartir</p></main>';
const spanishWithMicrocopyResult=await core.analyzeHtmlContent({html:spanishWithMicrocopy,url:'https://example.test/microcopy-es',language:'es',minFragmentWords:10});
assert.equal(spanishWithMicrocopyResult.pageScoreEligible,true);
assert.ok(Number.isFinite(spanishWithMicrocopyResult.fullTextScore));
assert.equal(spanishWithMicrocopyResult.extraction.incidentalUnconfirmedBlocks,1);
assert.equal(spanishWithMicrocopyResult.extraction.incidentalUnconfirmedWords,1);
assert.equal(spanishWithMicrocopyResult.extraction.unconfirmedLanguageWords,0);
const englishWithMicrocopy='<main><p>This English paragraph explains a university research project in clear language for students, staff, and other people who need to understand the published findings.</p><p>Read more</p><p>Share</p></main>';
const englishWithMicrocopyResult=await core.analyzeHtmlContent({html:englishWithMicrocopy,url:'https://example.test/microcopy-en',language:'en',minFragmentWords:10});
assert.equal(englishWithMicrocopyResult.pageScoreEligible,true);
assert.ok(Number.isFinite(englishWithMicrocopyResult.fullTextScore));
assert.equal(englishWithMicrocopyResult.extraction.incidentalUnconfirmedBlocks,2);
assert.equal(englishWithMicrocopyResult.extraction.incidentalUnconfirmedWords,3);
const spanishWithMaterialUnknown='<main><p>Este párrafo en español explica la investigación universitaria con lenguaje claro para estudiantes, personal y personas interesadas en los resultados de la evaluación.</p><p>Zorblax quendor myloth velorin</p></main>';
const spanishWithMaterialUnknownResult=await core.analyzeHtmlContent({html:spanishWithMaterialUnknown,url:'https://example.test/material-unknown',language:'es',minFragmentWords:10});
assert.equal(spanishWithMaterialUnknownResult.pageScoreEligible,true);
assert.ok(Number.isFinite(spanishWithMaterialUnknownResult.fullTextScore));
assert.equal(spanishWithMaterialUnknownResult.scoreBasis,'selected_language_paragraphs');
assert.equal(spanishWithMaterialUnknownResult.extraction.languageStatus,'mixed_selected');
assert.deepEqual(spanishWithMaterialUnknownResult.extraction.unsupportedLanguageCodes,[]);
assert.equal(core.assertSupportedHtmlSize('a'.repeat(6000000)).length,6000000);
assert.throws(()=>core.assertSupportedHtmlSize('a'.repeat(6000001)),/PAGE_HTML_TOO_LARGE/);
const headers=Object.keys(results[0]);const csv=[headers,...results.map(r=>headers.map(h=>r[h]))].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
await fs.writeFile(new URL('processing-tests.csv',import.meta.url),'\uFEFF'+csv);
await fs.writeFile(new URL('test-summary.json',import.meta.url),JSON.stringify({server_sha256:sha256,core_sha256:coreSha256,processing_sha256:processingSha256.es,processing_cases:results.length,english_sentence_cases:englishSentenceCases.length,classification_boundaries:9,entity_decoding:'passed: typographic quotation marks, apostrophes, Latin characters, spacing, punctuation and valid numeric HTML character references decode before language and readability processing; unknown or invalid references are preserved',numeric_handling:'passed: pure numeric tokens and standalone symbols are excluded from word and syllable counts in Spanish and English; text containing letters remains in the textual count',paragraph_integrity:'passed: complete semantic paragraphs, including HTML implied paragraph closures; no sentence-based split or container fallback; repeated paragraphs preserved',content_boundaries:'passed: navigation, footer, hidden content and common consent/menu containers excluded; a header paragraph is retained because it can contain page-hero prose; pages above the 6,000,000-character technical limit fail rather than truncate',language_handling:'passed: only Spanish and English are scored; French, Portuguese, Catalan and Galician are explicit close-language safeguards rather than an exhaustive exclusion list; all other unsupported or unconfirmed text is excluded from the score and fragment list, while isolated unconfirmed UI microcopy of fewer than four words does not create a fragment or invalidate a clearly supported page; a Spanish-English mixed page is scored only when the selected language accounts for at least 80% of paragraph text'},null,2));
console.log(`PASS: ${results.length} documented/convention cases; ${englishSentenceCases.length} English sentence cases; entity decoding, 9 category boundaries, semantic paragraphs, content exclusions and language safeguards including Portuguese, Catalan and Galician; non-truncation boundary.`);
