import { readFile } from 'node:fs/promises';

const english = JSON.parse(await readFile(new URL('../assets/report.template.json', import.meta.url),'utf8'));
const slots = text => (text.match(/\{[^{}]+\}/g) || []).sort().join();

export function newReport(locale,year) {
  if (typeof locale !== 'string' || !locale || !Intl.DateTimeFormat.supportedLocalesOf([locale]).length) {
    throw new Error('Choose a supported BCP 47 locale based on the user’s usual language.');
  }
  if (!Number.isInteger(year) || year < 2000 || year > 9999) throw new Error('Use a four-digit year.');
  return { ...structuredClone(english), locale: Intl.getCanonicalLocales(locale)[0], year };
}

export async function readLanguage(file='report.json') {
  const language = JSON.parse(await readFile(file,'utf8'));
  if (language.version !== english.version) throw new Error('Start from the current report.template.json.');
  newReport(language.locale, language.year);
  // Original v1 reports predate the four poster labels. Reuse their own
  // translations when rendering so existing reports do not need a new scan.
  const labels = language.strings;
  const posterKeys = ['modelPrivacy','quarterLabel','portion','tiedModels'];
  if (labels && posterKeys.every(key=>!Object.hasOwn(labels,key))) {
    if (new Intl.Locale(language.locale).language === 'en') {
      for (const key of posterKeys) labels[key] = english.strings[key];
    } else {
      labels.modelPrivacy = labels.preview + ' · ' + labels.modelUsage + ' · ' + labels.tokens;
      labels.quarterLabel = labels.q1 + '–' + labels.q4;
      labels.portion = '%';
      labels.tiedModels = '= #1';
    }
  }
  for (const [key, original] of Object.entries(english.strings)) {
    const value = language.strings?.[key];
    if (typeof value !== 'string' || !value.trim() || slots(value) !== slots(original)) {
      throw new Error('Check the translation and placeholders for strings.' + key);
    }
  }
  for (const key of Object.keys(english.keywords)) {
    const words=language.keywords?.[key];
    if (!Array.isArray(words) || !words.length || words.some(s=>typeof s!=='string'||!s.trim()||s.length>80)) {
      throw new Error('Provide short literal terms for keywords.' + key);
    }
  }
  if (new Intl.Locale(language.locale).language !== 'en') {
    for (const key of ['intro','letterTitle','range','peakMonth','modelShare','page']) {
      if (language.strings[key] === english.strings[key]) {
        throw new Error('Localize strings.' + key + ' for ' + language.locale + ' before continuing.');
      }
    }
  }
  if (!language.insights || typeof language.insights !== 'object' || Array.isArray(language.insights)) {
    throw new Error('Use the insights object in report.json.');
  }
  for (const key of Object.keys(language.insights)) {
    if (!Object.hasOwn(english.insights,key)) throw new Error('Unknown insights key: ' + key);
  }
  return language;
}

// Keep common English programming terms alongside the user's vocabulary.
export function classifier(language=english) {
  const topics=Object.entries(english.keywords).map(([key,words])=>{
    const base=new RegExp('\\b(?:'+words.join('|')+')\\b','i');
    const local=language.keywords[key].map(s=>s.toLocaleLowerCase(language.locale)).filter(word=>!words.includes(word));
    return {label:language.strings[key],base,local};
  });
  return text=>{
    const lower=text.toLocaleLowerCase(language.locale);
    return topics.filter(t=>t.base.test(text)||t.local.some(term=>lower.includes(term))).map(t=>t.label);
  };
}
