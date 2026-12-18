// Shared, browser-safe readability processing core.
// It deliberately has no Node.js imports so the online and local editions use
// the same extraction, language, tokenisation and scoring rules.

export const MAX_HTML_CHARS = 6_000_000;
// A label such as "Read more", "Share" or "Compartir" contains too little
// linguistic evidence to determine the language of an otherwise valid page.
// It must never become a fragment, but it should not make a whole page
// unscorable. Four lexical words are the minimum for unconfirmed text to be a
// material language signal. Known unsupported languages remain material at any
// length because the detector has identified their language.
export const MIN_LANGUAGE_EVIDENCE_WORDS = 4;
const PROCESSING_FINGERPRINT_SEPARATOR = '\n--web-readability-radar-syllable-dictionary--\n';

// A validation snapshot is tied to both the code and the language dictionary
// it actually used. Normalising line endings makes the result independent of
// Git's Windows checkout setting.
export function processingFingerprintMaterial(coreSource, syllableDictionary) {
  return `${String(coreSource ?? '').replace(/\r\n?/g, '\n')}${PROCESSING_FINGERPRINT_SEPARATOR}${JSON.stringify(syllableDictionary ?? {})}`;
}

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'svg', 'template']);
const EXCLUDED_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'svg', 'template', 'nav', 'footer', 'aside', 'form', 'dialog', 'menu']);
const P_IMPLIED_CLOSE_TAGS = new Set(['address', 'article', 'aside', 'blockquote', 'center', 'details', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main', 'menu', 'nav', 'ol', 'p', 'pre', 'search', 'section', 'table', 'ul']);
const EXCLUDED_INTERFACE_ROLES = new Set(['navigation', 'menu', 'menubar', 'dialog', 'alertdialog']);
const INTERFACE_CONTAINER_TAGS = new Set(['div', 'section', 'aside', 'dialog', 'header', 'menu']);
const CONSENT_MARKER = /(?:cookie(?:[-_\s]?(?:banner|notice|consent|modal|preferences|settings))?|cookieconsent|cookiebot|onetrust|didomi|quantcast|trustarc|gdpr(?:[-_\s]?(?:banner|consent|modal))?|consent(?:[-_\s]?(?:banner|modal|manager|dialog))?|cmp(?:[-_\s]?(?:banner|modal|container))?)/iu;
const MENU_MARKER = /(?:^|[-_:\s])(?:menu|menubar|nav|navigation|main[-_]?menu|top[-_]?nav)(?:$|[-_:\s])/iu;

export function createReadabilityCore({
  englishSyllableDictionary = {},
  spanishSyllableDictionary = {},
  crypto = globalThis.crypto,
  maxHtmlChars = MAX_HTML_CHARS,
} = {}) {
  const englishSyllableCache = new Map();
  const spanishSyllableCache = new Map();

  function assertSupportedHtmlSize(html) {
    const value = String(html ?? '');
    if (value.length > maxHtmlChars) throw new Error('PAGE_HTML_TOO_LARGE');
    return value;
  }

  function canonicalUrl(value) {
    const url = new URL(value);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_[a-z]+|fbclid|gclid|mc_[a-z]+)$/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url;
  }

  function normalizeUrlKey(value) {
    try {
      const normalized = canonicalUrl(value);
      normalized.pathname = normalized.pathname.replace(/\/+$/, '') || '/';
      return normalized.href;
    } catch {
      return String(value).replace(/\/$/, '');
    }
  }

  function sectionForUrl(url, startHost = null) {
    if (startHost && url.hostname !== startHost) return `subdomain:${url.hostname}`;
    const first = url.pathname.split('/').filter(Boolean)[0];
    return first ? `/${first}/` : '/';
  }

  function parseAttributes(token, tag) {
    const attributes = {};
    const source = token.slice(tag.length).replace(/\/\s*$/u, '');
    const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gu;
    let match;
    while ((match = pattern.exec(source))) {
      const name = match[1].toLowerCase();
      if (!name || name.startsWith('/')) continue;
      attributes[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
    }
    return attributes;
  }

  function closeOpenParagraph(stack) {
    for (let cursor = stack.length - 1; cursor > 0; cursor -= 1) {
      if (stack[cursor].tag === 'p') {
        stack.length = cursor;
        return;
      }
    }
  }

  function isExcludedInterfaceNode(node) {
    if (EXCLUDED_TEXT_TAGS.has(node.tag)) return true;
    const attributes = node.attributes ?? {};
    const role = String(attributes.role ?? '').trim().toLowerCase();
    if (EXCLUDED_INTERFACE_ROLES.has(role)) return true;
    if (attributes.hidden !== undefined || /^true$/iu.test(String(attributes['aria-hidden'] ?? ''))) return true;
    if (/(?:display\s*:\s*none|visibility\s*:\s*hidden)/iu.test(String(attributes.style ?? ''))) return true;
    if (!INTERFACE_CONTAINER_TAGS.has(node.tag)) return false;
    const markers = [attributes.id, attributes.class, attributes['data-testid'], attributes['data-test'], attributes['aria-label'], attributes['aria-labelledby']]
      .filter(Boolean)
      .join(' ');
    return CONSENT_MARKER.test(markers) || MENU_MARKER.test(markers);
  }

  function parseHtmlDocument(html) {
    const source = String(html ?? '');
    const root = { tag: '#document', children: [] };
    const stack = [root];
    let index = 0;
    const appendText = value => { if (value) stack.at(-1).children.push({ text: value }); };
    while (index < source.length) {
      if (source.startsWith('<!--', index)) {
        index = source.indexOf('-->', index + 4);
        index = index < 0 ? source.length : index + 3;
        continue;
      }
      if (source[index] !== '<') {
        const end = source.indexOf('<', index);
        appendText(source.slice(index, end < 0 ? source.length : end));
        index = end < 0 ? source.length : end;
        continue;
      }
      let end = index + 1;
      let quote = '';
      while (end < source.length) {
        const character = source[end];
        if (quote) {
          if (character === quote) quote = '';
        } else if (character === '"' || character === "'") {
          quote = character;
        } else if (character === '>') {
          break;
        }
        end += 1;
      }
      if (end >= source.length) {
        appendText(source.slice(index));
        break;
      }
      const token = source.slice(index + 1, end).trim();
      index = end + 1;
      if (!token || token.startsWith('!') || token.startsWith('?')) continue;
      if (token.startsWith('/')) {
        const closing = token.slice(1).trim().toLowerCase();
        for (let cursor = stack.length - 1; cursor > 0; cursor -= 1) {
          if (stack[cursor].tag === closing) {
            stack.length = cursor;
            break;
          }
        }
        continue;
      }
      const tag = token.split(/[\s/>]/, 1)[0].toLowerCase();
      if (!tag) continue;
      // HTML permits an omitted </p> before another paragraph or a block-level
      // element. Close it here so one malformed-looking paragraph cannot absorb
      // and duplicate the next one in the fragment list.
      if (P_IMPLIED_CLOSE_TAGS.has(tag)) closeOpenParagraph(stack);
      const node = { tag, attributes: parseAttributes(token, tag), children: [] };
      stack.at(-1).children.push(node);
      if (RAW_TEXT_TAGS.has(tag)) {
        const closing = `</${tag}`;
        const closeAt = source.toLowerCase().indexOf(closing, index);
        index = closeAt < 0 ? source.length : (source.indexOf('>', closeAt) + 1 || source.length);
        continue;
      }
      if (!VOID_TAGS.has(tag) && !token.endsWith('/')) stack.push(node);
    }
    return root;
  }

  function findHtmlNodes(root, tag) {
    const nodes = [];
    const visit = (node, excludedAncestor = false) => {
      if (!node.tag) return;
      const excluded = excludedAncestor || isExcludedInterfaceNode(node);
      if (node.tag === tag && !excluded) nodes.push(node);
      for (const child of node.children ?? []) visit(child, excluded);
    };
    visit(root);
    return nodes;
  }

  function nodeText(node, excludedAncestor = false) {
    if (node.text !== undefined) return excludedAncestor ? '' : decodeEntities(node.text);
    const excluded = excludedAncestor || isExcludedInterfaceNode(node);
    return (node.children ?? []).map(child => nodeText(child, excluded)).join(' ');
  }

  function extractTitle(html) {
    const title = findHtmlNodes(parseHtmlDocument(html), 'title')[0];
    return title ? cleanText(nodeText(title)).slice(0, 160) : '';
  }

  function extractVisibleText(html) {
    return cleanText(nodeText(parseHtmlDocument(html)));
  }

  function extractTextBlocks(html) {
    // A fragment is a complete semantic paragraph, never a sentence-sized slice or a visual card.
    return findHtmlNodes(parseHtmlDocument(html), 'p').map(node => cleanText(nodeText(node))).filter(Boolean);
  }

  function extractDeclaredLanguage(html) {
    return String(html ?? '').match(/<html\b[^>]*\blang\s*=\s*["']([a-z]{2})(?:-[a-z]+)?["']/i)?.[1]?.toLowerCase() ?? null;
  }

  function cleanText(text) {
    const normalized = decodeEntities(text)
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1');
    // A trailing image credit is page metadata, not prose for a readability score.
    return normalized
      .replace(/\s*[\[(]\s*(?:imagen|foto|fotograf[ií]a|image|photo|cr[eé]dito|fuente)\s*:\s*[^\])]+[\])]\s*$/iu, '')
      .trim();
  }

  function decodeEntities(text) {
    // Pages retrieved as source HTML may still contain named character
    // references. Decode the punctuation, spacing, Latin characters and common
    // symbols that can occur in Spanish and English editorial text before any
    // language, word, sentence or syllable rule runs. Keeping this table in the
    // shared core makes the browser and Windows editions behave identically.
    // Unknown references are deliberately preserved rather than silently
    // removed, so malformed or unsupported markup cannot change the prose.
    const entities = {
      amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
      ensp: ' ', emsp: ' ', thinsp: ' ', hairsp: ' ', numsp: ' ', puncsp: ' ',
      shy: '', zwnj: '', zwj: '', lrm: '', rlm: '',
      lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„',
      laquo: '«', raquo: '»', lsaquo: '‹', rsaquo: '›',
      ndash: '–', mdash: '—', horbar: '―', hellip: '…', bull: '•', middot: '·',
      prime: '′', Prime: '″', dagger: '†', Dagger: '‡', permil: '‰',
      copy: '©', reg: '®', trade: '™', euro: '€', pound: '£', yen: '¥', cent: '¢',
      sect: '§', para: '¶', deg: '°', plusmn: '±', times: '×', divide: '÷', minus: '−', micro: 'µ',
      frac14: '¼', frac12: '½', frac34: '¾', sup1: '¹', sup2: '²', sup3: '³',
      Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Atilde: 'Ã', Auml: 'Ä', Aring: 'Å', AElig: 'Æ',
      Ccedil: 'Ç', Egrave: 'È', Eacute: 'É', Ecirc: 'Ê', Euml: 'Ë', Igrave: 'Ì', Iacute: 'Í', Icirc: 'Î', Iuml: 'Ï',
      ETH: 'Ð', Ntilde: 'Ñ', Ograve: 'Ò', Oacute: 'Ó', Ocirc: 'Ô', Otilde: 'Õ', Ouml: 'Ö', Oslash: 'Ø',
      Ugrave: 'Ù', Uacute: 'Ú', Ucirc: 'Û', Uuml: 'Ü', Yacute: 'Ý', THORN: 'Þ',
      agrave: 'à', aacute: 'á', acirc: 'â', atilde: 'ã', auml: 'ä', aring: 'å', aelig: 'æ',
      ccedil: 'ç', egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë', igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï',
      eth: 'ð', ntilde: 'ñ', ograve: 'ò', oacute: 'ó', ocirc: 'ô', otilde: 'õ', ouml: 'ö', oslash: 'ø',
      ugrave: 'ù', uacute: 'ú', ucirc: 'û', uuml: 'ü', yacute: 'ý', thorn: 'þ', yuml: 'ÿ', szlig: 'ß',
      OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š', Yuml: 'Ÿ', fnof: 'ƒ',
    };
    const decodeCodePoint = (full, value, radix) => {
      const codePoint = Number.parseInt(value, radix);
      if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return full;
      return String.fromCodePoint(codePoint);
    };
    return String(text ?? '')
      .replace(/&#(\d+);/g, (full, code) => decodeCodePoint(full, code, 10))
      .replace(/&#x([0-9a-f]+);/gi, (full, code) => decodeCodePoint(full, code, 16))
      .replace(/&([a-zA-Z][a-zA-Z0-9]+);/g, (full, name) => entities[name] ?? full);
  }

  function spanishTokens(text) {
    // Pure figures and standalone symbols are deliberately not words. Their
    // spoken form depends on context (dates, laws, fractions, money, units),
    // so assigning each one a one-syllable fallback would systematically make
    // numerical text appear easier. Letter-based text remains available for
    // scoring, including the letter sequences in mixed expressions.
    const tokens = String(text).normalize('NFC').toLowerCase().match(/\b(?:v\.g|p\.ej)(?=\.|\s|$)|\p{L}+(?:[-'\u2010\u2011]\p{L}+)*/gu) ?? [];
    const abbreviations = new Set(['sr', 'sra', 'srta', 'dr', 'dra', 'av', 'avda', 'etc', 'fig', 'vg', 'v', 'g', 'pta', 'ptas', 'p', 'pag', 'pág', 'pags', 'págs', 'ud', 'uds', 'd', 'dña', 'prof', 'profa', 'núm', 'num']);
    return tokens.map(token => ({
      text: token,
      syllables: abbreviations.has(token) || ['v.g', 'p.ej'].includes(token)
        ? 1
        : countSpanishSyllables(token.replace(/[\u2010\u2011]/g, '-')),
    }));
  }

  function spanishSentenceSegments(text) {
    // Protect punctuation that occurs inside tokens before looking for actual
    // sentence boundaries. Opening Spanish punctuation never closes a sentence.
    const protectedText = String(text)
      .replace(/\b(?:https?:\/\/|www\.)[^\s<>()]+/giu, ' enlace ')
      .replace(/\b[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+\b/gu, ' dominio ')
      .replace(/\b\p{N}+(?:[.,]\p{N}+)+\b/gu, ' número ')
      .replace(/\b\p{N}{1,2}:\p{N}{2}(?::\p{N}{2})?\b/gu, ' hora ')
      .replace(/\b(?:sr|sra|srta|dr|dra|prof|profa|av|avda)\.(?=\s+\p{L})/giu, ' abreviatura ')
      .replace(/\b(?:etc|fig|p|pag|pág|pags|págs|num|núm|ud|uds|pta|ptas)\.(?=\s+(?:\p{Ll}|\p{N}))/gu, ' abreviatura ')
      .replace(/\b(?:v\.g|p\.ej)\.(?=\s|$)/giu, ' abreviatura ');
    return protectedText
      .split(/[.;:?!\u2014]+/u)
      .filter(segment => spanishTokens(segment).length > 0);
  }

  function englishTokens(text) {
    // As in Spanish, exclude pure figures and standalone symbols. A numeric
    // value is not verbalised because dates, ranges, codes and amounts have no
    // single defensible spoken form for a reproducible readability score.
    return String(text).match(/(?:[A-Za-z](?:\.[A-Za-z])+(?:\.)?|[A-Za-z]+(?:['’\-][A-Za-z]+)*)/g) ?? [];
  }

  function englishAbbreviationContext(text, index) {
    let cursor = index + 1;
    // A closing quotation mark or parenthesis belongs to the preceding
    // abbreviation. Ignore it before deciding from the following word whether
    // the period can close a sentence.
    while (/["'’”»\]\)}]/u.test(text[cursor] ?? '')) cursor += 1;
    const commaFollows = text[cursor] === ',';
    if (commaFollows) cursor += 1;
    while (/\s/u.test(text[cursor] ?? '')) cursor += 1;
    const wordMatch = String(text).slice(cursor).match(/^[A-Za-z]+/u);
    const numberMatch = String(text).slice(cursor).match(/^\d/u);
    return {
      commaFollows,
      nextWord: wordMatch?.[0] ?? '',
      nextStartsLowercase: Boolean(wordMatch && /^[a-z]/u.test(wordMatch[0])),
      nextStartsNumber: Boolean(numberMatch),
    };
  }

  function isProtectedEnglishAbbreviationPeriod(text, index) {
    const token = String(text).slice(0, index).match(/[A-Za-z.]+$/u)?.[0]?.toLowerCase() ?? '';
    const context = englishAbbreviationContext(text, index);
    if (!context.nextWord && !context.nextStartsNumber && !context.commaFollows) return false;
    if (['mr', 'mrs', 'ms', 'dr', 'prof', 'st'].includes(token)) return Boolean(context.nextWord);
    if (['no', 'fig'].includes(token)) return context.nextStartsNumber;
    if (!['e.g', 'i.e', 'etc', 'vs', 'inc', 'ltd', 'jr', 'u.s', 'u.k'].includes(token)) return false;
    if (context.commaFollows || context.nextStartsLowercase || context.nextStartsNumber) return true;
    const sentenceStarters = new Set(['the', 'this', 'that', 'these', 'it', 'i', 'we', 'they', 'he', 'she', 'there', 'in', 'on', 'at', 'a', 'an']);
    return !sentenceStarters.has(context.nextWord.toLowerCase());
  }

  function isEnglishColonOrSemicolonBoundary(text, index) {
    const following = text[index + 1] ?? '';
    // Colons and semicolons are shared Flesch/INFLESZ separators only where
    // they visibly delimit a unit. This keeps times, ratios and URL syntax
    // inside one English sentence.
    return !following || /\s/u.test(following) || /["'’”»\]\)}]/u.test(following);
  }

  function englishSentenceSegments(text) {
    const source = String(text ?? '');
    const segments = [];
    let start = 0;
    for (let index = 0; index < source.length; index += 1) {
      const character = source[index];
      const terminalMark = '.?!'.includes(character);
      const colonOrSemicolon = ';:'.includes(character);
      const emDash = character === '—';
      if (!terminalMark && !colonOrSemicolon && !emDash) continue;
      if (colonOrSemicolon && !isEnglishColonOrSemicolonBoundary(source, index)) continue;
      if (character === '.' && isProtectedEnglishAbbreviationPeriod(source, index)) continue;
      let end = index + 1;
      while (source[end] && '.?!;:\u2014'.includes(source[end])) end += 1;
      while (/["'’”»\]\)}]/u.test(source[end] ?? '')) end += 1;
      // Periods, questions and exclamations retain their existing whitespace
      // requirement after closing punctuation. Colons, semicolons and em
      // dashes have already passed their own rule above: a dash always splits,
      // while a colon or semicolon may be followed directly by a closer.
      if (terminalMark && end < source.length && !/\s/u.test(source[end])) {
        index = end - 1;
        continue;
      }
      const segment = source.slice(start, end);
      if (englishTokens(segment).length > 0) segments.push(segment);
      start = end;
      index = end - 1;
    }
    const trailing = source.slice(start);
    if (englishTokens(trailing).length > 0) segments.push(trailing);
    return segments;
  }

  function textStats(text, language) {
    if (language !== 'en') {
      const tokens = spanishTokens(text);
      const sentences = spanishSentenceSegments(text).length;
      return { words: tokens.length, sentences, syllables: tokens.reduce((sum, token) => sum + token.syllables, 0) };
    }
    const words = englishTokens(text);
    const sentences = words.length ? Math.max(1, englishSentenceSegments(text).length) : 1;
    const syllables = words.reduce((sum, word) => sum + countEnglishSyllables(word), 0);
    return { words: words.length, sentences, syllables: Math.max(syllables, words.length) };
  }

  function detectTextLanguage(text) {
    const words = (String(text).toLowerCase().match(/[a-záéíóúüñàèìòùâêîôûäëïöüç]+(?:['-][a-záéíóúüñàèìòùâêîôûäëïöüç]+)?/gi) ?? [])
      .map(word => word.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
      .filter(word => word.length > 1);
    if (!words.length) return 'unknown';
    const samples = new Set(words.slice(0, 180));
    // This is a deliberately small, transparent language screen rather than a
    // general-purpose language-identification model. Its job is to prevent a
    // Spanish or English readability formula from being applied to the nearby
    // Romance languages most likely to be mistaken for Spanish. Markers are
    // chosen for contrast, not for linguistic coverage, and a tie is unknown.
    const profiles = {
      es: {
        markers: ['el', 'los', 'las', 'del', 'con', 'una', 'para', 'por', 'que', 'universidad', 'universidades', 'estudiantes', 'investigacion', 'formacion', 'intercambios', 'estancias', 'academicas', 'facultad'],
        strong: ['ñ', '¿', '¡'],
      },
      en: {
        markers: ['the', 'and', 'of', 'to', 'in', 'for', 'with', 'that', 'this', 'are', 'is', 'students', 'research', 'university', 'education', 'through'],
        strong: [],
      },
      fr: {
        markers: ['le', 'les', 'des', 'du', 'et', 'pour', 'avec', 'une', 'dans', 'est', 'universite', 'recherche', 'enseignement', 'etudiants', 'resultats'],
        strong: ['à', 'â', 'æ', 'ç', 'è', 'ê', 'ë', 'î', 'ï', 'ô', 'œ', 'ù', 'û', 'ÿ'],
      },
      pt: {
        markers: ['uma', 'um', 'os', 'das', 'dos', 'nao', 'com', 'aos', 'universidade', 'estudantes', 'informacao', 'investigacao', 'formacao', 'apoio', 'equipa', 'atividades'],
        strong: ['ã', 'õ', 'ç'],
      },
      ca: {
        markers: ['els', 'les', 'dels', 'amb', 'per', 'aquest', 'aquesta', 'universitat', 'estudiants', 'recerca', 'informacio', 'formacio', 'suport', 'families', 'activitats'],
        strong: ['l·l'],
      },
      gl: {
        markers: ['unha', 'persoas', 'tamén', 'conecemento', 'paxina', 'lingua', 'universidade', 'estudantes', 'investigacion', 'formacion', 'apoio', 'equipo', 'actividades'],
        strong: ['ñ'],
      },
    };
    const normalizedText = String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const scores = Object.fromEntries(Object.entries(profiles).map(([lang, profile]) => {
      const markerScore = profile.markers.filter(marker => samples.has(marker)).length;
      const strongScore = profile.strong.reduce((total, marker) => total + (String(text).toLowerCase().includes(marker) ? 2 : 0), 0);
      return [lang, markerScore + strongScore];
    }));
    // Character clues that survive normalisation are intentionally limited to
    // unmistakable cases. Accented vowels alone are shared by several languages.
    if (/\b(the|and|of|to|with|through|research|students|university)\b/i.test(text)) scores.en += 2;
    if (/\b(el|los|las|que|para|universidad|estudiantes|investigacion)\b/i.test(normalizedText)) scores.es += 2;
    if (/\b(le|les|des|dans|universite|recherche|enseignement|etudiants)\b/i.test(normalizedText)) scores.fr += 2;
    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    if (ranked[0][1] === 0 || ranked[0][1] === ranked[1][1]) return 'unknown';
    return ranked[0][0];
  }

  function countSyllables(word, language) {
    return language === 'en' ? countEnglishSyllables(word) : countSpanishSyllables(word);
  }

  function normalizeEnglishToken(word) {
    const normalized = String(word).normalize('NFC').replace(/[’]/g, "'").toLowerCase();
    if (/^[a-z](?:\.[a-z])+\.$/.test(normalized)) return normalized;
    return normalized.replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
  }

  function englishDictionaryCounts(word) {
    const counts = englishSyllableDictionary?.[word];
    return Array.isArray(counts) && counts.length ? counts : null;
  }

  function acronymLetterSyllables(letter) {
    return { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1, j: 1, k: 1, l: 1, m: 1, n: 1, o: 1, p: 1, q: 1, r: 1, s: 1, t: 1, u: 1, v: 1, w: 3, x: 1, y: 1, z: 1 }[letter] ?? 1;
  }

  function heuristicEnglishSyllables(word) {
    const token = word.replace(/'s$|s'$/g, '').replace(/[^a-z]/g, '');
    if (!token || token.length <= 3) return 1;
    let count = (token.match(/[aeiouy]+/g) ?? []).length;
    if (/e$/.test(token) && !/(?:[^aeiou]le|[^aeiou]ye)$/.test(token)) count -= 1;
    if (/(?:[^aeiou]ed)$/.test(token) && !/(?:ted|ded)$/.test(token)) count -= 1;
    if (/(?:[^sxz]|ch|sh)es$/.test(token) && !/(?:ches|shes|ses|xes|zes|ges|ces)$/.test(token)) count -= 1;
    if (/(?:ia|io|eo|ua|ui|iu)/.test(token)) count += 1;
    if (/^mc/.test(token)) count += 1;
    return Math.max(1, count);
  }

  function resolveEnglishSyllables(word, uppercaseAcronym = false) {
    if (/^\d+(?:[.,]\d+)*$/.test(word)) return 1;
    const counts = englishDictionaryCounts(word)
      ?? englishDictionaryCounts(word.replace(/'s$/, ''))
      ?? englishDictionaryCounts(word.replace(/s'$/, 's'));
    if (counts) return counts[0];
    if (word.includes('-')) return word.split('-').filter(Boolean).reduce((sum, part) => sum + resolveEnglishSyllables(part), 0);
    if (/^[a-z](?:\.[a-z])+(?:\.)?$/.test(word)) return [...word.replace(/\./g, '')].reduce((sum, letter) => sum + acronymLetterSyllables(letter), 0);
    if (uppercaseAcronym && /^[a-z]{2,8}$/.test(word)) return [...word].reduce((sum, letter) => sum + acronymLetterSyllables(letter), 0);
    return heuristicEnglishSyllables(word);
  }

  function countEnglishSyllables(word) {
    const normalized = normalizeEnglishToken(word);
    if (!normalized) return 0;
    if (englishSyllableCache.has(normalized)) return englishSyllableCache.get(normalized);
    const result = resolveEnglishSyllables(normalized, /^[A-Z]{2,8}$/.test(String(word)));
    englishSyllableCache.set(normalized, result);
    return result;
  }

  function englishSyllableSource(word) {
    const normalized = normalizeEnglishToken(word);
    if (!normalized) return 'none';
    if (/^\d+(?:[.,]\d+)*$/.test(normalized)) return 'numeric';
    if (englishDictionaryCounts(normalized) ?? englishDictionaryCounts(normalized.replace(/'s$/, '')) ?? englishDictionaryCounts(normalized.replace(/s'$/, 's'))) return 'cmudict';
    if (normalized.includes('-')) return normalized.split('-').filter(Boolean).map(englishSyllableSource).every(source => source === 'cmudict') ? 'cmudict_compound' : 'heuristic';
    if (/^[a-z](?:\.[a-z])+(?:\.)?$/.test(normalized) || /^[A-Z]{2,8}$/.test(String(word))) return 'acronym';
    return 'heuristic';
  }

  function normalizeSpanishSyllableToken(word) {
    return String(word).normalize('NFC').toLowerCase().replace(/[^a-záéíóúüñ'-]/g, '');
  }

  function spanishDictionarySyllables(word) {
    const count = spanishSyllableDictionary?.[word];
    return Number.isInteger(count) && count > 0 ? count : null;
  }

  function heuristicSpanishSyllables(word) {
    // Preserve stress marks: stripping them merges hiatuses such as pa-is and di-a.
    return String(word).normalize('NFC').toLowerCase().split(/[-']/).reduce((total, part) => {
      const normalized = part.replace(/[^a-záéíóúüñ]/g, '').replace(/([qg])u(?=[eéií])/g, '$1').replace(/y$/g, 'i');
      if (!normalized) return total;
      const runs = normalized.match(/[aeiouáéíóúü](?:h?[aeiouáéíóúü])*/g) ?? [];
      const base = vowel => vowel.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const open = vowel => /[aeoáéó]/.test(vowel);
      const weak = vowel => /[iuü]/.test(vowel);
      const diphthong = (a, b) => base(a) !== base(b)
        && !(open(a) && open(b))
        && !((open(a) && /[íú]/.test(b)) || (/[íú]/.test(a) && open(b)));
      let count = 0;
      for (const run of runs) {
        const vowels = run.replace(/h/g, '');
        for (let index = 0; index < vowels.length;) {
          if (index + 2 < vowels.length && weak(vowels[index]) && open(vowels[index + 1]) && weak(vowels[index + 2])) index += 3;
          else if (index + 1 < vowels.length && diphthong(vowels[index], vowels[index + 1])) index += 2;
          else index += 1;
          count += 1;
        }
      }
      return total + Math.max(1, count);
    }, 0);
  }

  function countSpanishSyllables(word) {
    const normalized = normalizeSpanishSyllableToken(word);
    if (!normalized) return 0;
    if (spanishSyllableCache.has(normalized)) return spanishSyllableCache.get(normalized);
    const result = spanishDictionarySyllables(normalized) ?? heuristicSpanishSyllables(normalized);
    spanishSyllableCache.set(normalized, result);
    return result;
  }

  function spanishSyllableSource(word) {
    const normalized = normalizeSpanishSyllableToken(word);
    if (!normalized) return 'none';
    return spanishDictionarySyllables(normalized) === null ? 'heuristic' : 'pylabeador';
  }

  function readabilityScore(stats, language) {
    if (!stats.words || !stats.sentences) return 0;
    const wordsPerSentence = stats.words / stats.sentences;
    const syllablesPerWord = stats.syllables / stats.words;
    return Math.min(100, language === 'en'
      ? 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord
      : 206.835 - 62.3 * syllablesPerWord - wordsPerSentence);
  }

  function classificationRules(language) {
    const rows = language === 'en'
      ? [[90, 'Very easy', 'green'], [80, 'Easy', 'green'], [70, 'Fairly easy', 'lime'], [60, 'Plain English', 'amber'], [50, 'Fairly difficult', 'orange'], [30, 'Difficult', 'red'], [null, 'Very difficult', 'red']]
      : [[80, 'Muy fácil', 'green'], [65, 'Bastante fácil', 'lime'], [55, 'Normal', 'amber'], [40, 'Algo difícil', 'orange'], [null, 'Muy difícil', 'red']];
    return rows.map(([minimum, label, color]) => ({ minimum, label, color }));
  }

  function levelForScore(score, language) {
    return classificationRules(language).find(row => row.minimum === null || score >= row.minimum).label;
  }

  function deduplicateFragments(fragments) {
    const seen = new Set();
    return fragments.filter(fragment => {
      const key = String(fragment.text).normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('es');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  async function sha256Hex(value) {
    if (!crypto?.subtle) throw new Error('SHA-256 is not available in this environment.');
    const bytes = new TextEncoder().encode(String(value));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function textFingerprint(text) {
    return sha256Hex(String(text).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase());
  }

  async function buildPageId(url) {
    return `P-${(await sha256Hex(normalizeUrlKey(url))).slice(0, 16).toUpperCase()}`;
  }

  async function buildFragmentId(url, index, text) {
    const pageId = await buildPageId(url);
    return `${pageId}-F${String(index + 1).padStart(4, '0')}-${(await sha256Hex(text)).slice(0, 16).toUpperCase()}`;
  }

  async function analyzeHtmlContent({ html, url, language, minFragmentWords, rendering = 'static' }) {
    const normalizedLanguage = language === 'en' ? 'en' : 'es';
    const title = extractTitle(html) || url;
    const pageText = extractVisibleText(html);
    const declaredLanguage = extractDeclaredLanguage(html);
    const detectedPageLanguage = detectTextLanguage(pageText);
    // A declared language other than Spanish or English is a safety boundary:
    // do not replace it with an imperfect lexical guess and accidentally apply
    // Spanish/English scoring. For declared Spanish/English, a confident text
    // detector can still identify content in another language.
    const pageLanguage = declaredLanguage && !['es', 'en'].includes(declaredLanguage)
      ? declaredLanguage
      : (detectedPageLanguage === 'unknown' && declaredLanguage ? declaredLanguage : detectedPageLanguage);
    const preliminaryBlocks = extractTextBlocks(html).map((text, index) => {
      const detected = detectTextLanguage(text);
      return { text: text.trim(), sourceIndex: index + 1, detectedLanguage: detected, stats: textStats(text, normalizedLanguage) };
    });
    // A valid document language can help with short paragraphs for which the
    // small, transparent detector has too little evidence. We use it only
    // when *all* paragraphs are otherwise unclassified, so an unclassified
    // paragraph cannot silently be folded into a page with another language.
    const allBlocksUnknown = preliminaryBlocks.length > 0 && preliminaryBlocks.every(block => block.detectedLanguage === 'unknown');
    const blocks = preliminaryBlocks.map(block => ({
      ...block,
      detectedLanguage: block.detectedLanguage === 'unknown' && allBlocksUnknown && ['es', 'en'].includes(declaredLanguage)
        ? declaredLanguage
        : block.detectedLanguage,
    }));
    const selectedLanguageBlocks = blocks.filter(block => block.detectedLanguage === normalizedLanguage);
    const incidentalUnconfirmedBlocks = blocks.filter(block =>
      block.detectedLanguage === 'unknown' && block.stats.words < MIN_LANGUAGE_EVIDENCE_WORDS,
    );
    const materialOtherLanguageBlocks = blocks.filter(block =>
      block.detectedLanguage !== normalizedLanguage && !incidentalUnconfirmedBlocks.includes(block),
    );
    const unsupportedLanguageCodes = [...new Set([
      ...materialOtherLanguageBlocks
        .filter(block => !['es', 'en', 'unknown'].includes(block.detectedLanguage))
        .map(block => block.detectedLanguage),
      ...(!['es', 'en'].includes(pageLanguage) ? [pageLanguage] : []),
    ].filter(Boolean))];
    const unsupportedLanguagePresent = unsupportedLanguageCodes.length > 0;
    const selectedLanguageText = selectedLanguageBlocks.map(block => block.text).join(' ');
    const selectedLanguageWords = selectedLanguageText ? textStats(selectedLanguageText, normalizedLanguage).words : 0;
    const otherKnownLanguageWords = materialOtherLanguageBlocks
      .filter(block => block.detectedLanguage !== 'unknown')
      .reduce((sum, block) => sum + block.stats.words, 0);
    const unconfirmedLanguageWords = materialOtherLanguageBlocks
      .filter(block => block.detectedLanguage === 'unknown')
      .reduce((sum, block) => sum + block.stats.words, 0);
    const incidentalUnconfirmedWords = incidentalUnconfirmedBlocks
      .reduce((sum, block) => sum + block.stats.words, 0);
    const paragraphWordsForEligibility = selectedLanguageWords + otherKnownLanguageWords + unconfirmedLanguageWords;
    const selectedLanguageShare = paragraphWordsForEligibility ? selectedLanguageWords / paragraphWordsForEligibility : null;
    const mixedLanguage = selectedLanguageBlocks.length > 0 && materialOtherLanguageBlocks.length > 0;
    let scoreText = pageText;
    let scoreBasis = 'full_page_text';
    // A page is never scored when it contains a known unsupported language.
    // Unknown text is not evidence of another language: it is excluded from
    // the score and fragments, but cannot invalidate an otherwise clearly
    // Spanish or English page. This avoids rejecting ordinary Spanish pages
    // just because short headings or institutional labels lack enough markers.
    // Spanish-English mixing is handled separately below.
    let pageScoreEligible = pageLanguage === normalizedLanguage && !unsupportedLanguagePresent;
    if (mixedLanguage && !unsupportedLanguagePresent) {
      // A language-specific formula must never be applied to text detected in a
      // different language. A mixed page is eligible only when the requested
      // language accounts for a clear majority of recognised paragraph text.
      scoreText = selectedLanguageText;
      scoreBasis = 'selected_language_paragraphs';
      pageScoreEligible = selectedLanguageWords > 0 && selectedLanguageShare >= 0.8;
    } else if (blocks.length && !selectedLanguageBlocks.length) {
      pageScoreEligible = false;
    }
    const stats = textStats(scoreText, normalizedLanguage);
    const languageStatus = !pageScoreEligible
      ? (unsupportedLanguagePresent ? 'unsupported' : (mixedLanguage ? 'mixed' : 'mismatch'))
      : (mixedLanguage ? 'mixed_selected' : 'matched');
    const fragmentCandidates = blocks
      .filter(block => block.detectedLanguage === normalizedLanguage)
      .filter(block => block.stats.words >= minFragmentWords)
      .map(block => {
        const rawScore = readabilityScore(block.stats, normalizedLanguage);
        return {
          text: block.text,
          sourceIndex: block.sourceIndex,
          language: block.detectedLanguage,
          words: block.stats.words,
          sentences: block.stats.sentences,
          syllables: block.stats.syllables,
          rawScore,
          score: round1(rawScore),
          level: levelForScore(rawScore, normalizedLanguage),
        };
      });
    const fragments = deduplicateFragments(fragmentCandidates);
    return {
      pageId: await buildPageId(url),
      title,
      pageText,
      stats,
      fullTextScore: pageScoreEligible && stats.words ? readabilityScore(stats, normalizedLanguage) : null,
      scoreBasis,
      pageScoreEligible,
      declaredLanguage,
      detectedPageLanguage: pageLanguage,
      fragments,
      extraction: {
        blocksDetected: blocks.length,
        languageExcluded: materialOtherLanguageBlocks.length,
        incidentalUnconfirmedBlocks: incidentalUnconfirmedBlocks.length,
        incidentalUnconfirmedWords,
        lengthExcluded: blocks.filter(block => block.detectedLanguage === normalizedLanguage && block.stats.words < minFragmentWords).length,
        eligible: fragments.length,
        duplicateParagraphsExcluded: fragmentCandidates.length - fragments.length,
        declaredLanguage,
        detectedPageLanguage: pageLanguage,
        languageStatus,
        mixedLanguage,
        selectedLanguageWords,
        otherKnownLanguageWords,
        unconfirmedLanguageWords,
        unsupportedLanguagePresent,
        unsupportedLanguageCodes,
        selectedLanguageShare,
        scoreBasis,
        pageScoreEligible,
        rendering,
      },
      contentFingerprint: await textFingerprint(pageText),
    };
  }

  function round1(value) {
    return Math.round(value * 10) / 10;
  }

  return Object.freeze({
    assertSupportedHtmlSize,
    canonicalUrl,
    normalizeUrlKey,
    sectionForUrl,
    parseHtmlDocument,
    extractTitle,
    extractVisibleText,
    extractTextBlocks,
    extractDeclaredLanguage,
    cleanText,
    decodeEntities,
    textStats,
    detectTextLanguage,
    countSyllables,
    countEnglishSyllables,
    countSpanishSyllables,
    englishSyllableSource,
    spanishSyllableSource,
    readabilityScore,
    classificationRules,
    levelForScore,
    deduplicateFragments,
    sha256Hex,
    textFingerprint,
    buildPageId,
    buildFragmentId,
    analyzeHtmlContent,
    round1,
  });
}
