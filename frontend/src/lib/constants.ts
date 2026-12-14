import type { ClinicalCategory, DemoScenarioKey, LangCode } from '../types/clinical';

export interface CategoryMeta {
  key: ClinicalCategory;
  label: string;
  shortLabel: string;
  dotClass: string;
  textClass: string;
  idPrefix: string;
}

export const CATEGORIES: Record<ClinicalCategory, CategoryMeta> = {
  maternal: {
    key: 'maternal',
    label: 'Maternal (ANC/PNC)',
    shortLabel: 'Maternal',
    dotClass: 'bg-cat-maternal',
    textClass: 'text-cat-maternal',
    idPrefix: 'RCH',
  },
  child: {
    key: 'child',
    label: 'Child & Immunization',
    shortLabel: 'Child',
    dotClass: 'bg-cat-child',
    textClass: 'text-cat-child',
    idPrefix: 'HBNC',
  },
  ncd: {
    key: 'ncd',
    label: 'NCD & Chronic Care',
    shortLabel: 'NCD',
    dotClass: 'bg-cat-ncd',
    textClass: 'text-cat-ncd',
    idPrefix: 'NCD',
  },
  general: {
    key: 'general',
    label: 'General / Fever',
    shortLabel: 'General',
    dotClass: 'bg-cat-general',
    textClass: 'text-cat-general',
    idPrefix: 'OPD',
  },
};

export interface DemoScenarioItem {
  key: DemoScenarioKey;
  chipLabel: string;
  title: string;
  badgeText: string;
  badgeTone: 'crimson' | 'sage' | 'ochre' | 'child';
  dotClass: string;
  transcript: string;
}

export const DEMO_SCENARIOS: DemoScenarioItem[] = [
  {
    key: 'maternal_high',
    chipLabel: 'Maternal HRP',
    title: '1. Maternal High-Risk (Preeclampsia)',
    badgeText: 'HRP',
    badgeTone: 'crimson',
    dotClass: 'bg-cat-maternal',
    transcript:
      'Sunita Devi, Ward 4, saatwan mahina hai, BP 145 by 95, pairon mein sujan hai, aur laal goli khatam ho gayi',
  },
  {
    key: 'maternal_normal',
    chipLabel: 'Maternal ANC',
    title: '2. Maternal Normal ANC Checkup',
    badgeText: '116/74',
    badgeTone: 'sage',
    dotClass: 'bg-cat-maternal',
    transcript:
      'Kamla Bai, Ward 2, paanchwan mahina ANC, BP 116 by 74, Hb 10.6, sab theek hai, laal goli chahiye',
  },
  {
    key: 'noisy_bp',
    chipLabel: 'Noisy BP 145/195',
    title: '3. Noisy / Implausible Vital Test',
    badgeText: '145/195',
    badgeTone: 'ochre',
    dotClass: 'bg-ochre',
    transcript: 'Kavita Bai, Ward 3, chhatha mahina, BP 145 by 195, thoda sir dard hai',
  },
  {
    key: 'child_imm',
    chipLabel: 'Child Imm + Fever',
    title: '4. Child Immunization & Fever',
    badgeText: 'MR-1 Due',
    badgeTone: 'child',
    dotClass: 'bg-cat-child',
    transcript:
      'Chotu Aarav, 9 mahine ka bacha, Ward 1, wazan 7.2 kilo, bukhar 101.4 hai, dast lag rahe hain, ORS diya aur MR tika baki hai',
  },
  {
    key: 'ncd_chronic',
    chipLabel: 'NCD Sugar+BP',
    title: '5. NCD Chronic (Diabetes + BP)',
    badgeText: '284 mg/dL',
    badgeTone: 'crimson',
    dotClass: 'bg-cat-ncd',
    transcript:
      'Rameshwar Yadav, umar 62, Ward 2, sugar 284 aaya hai, BP 158 by 96, chakkar aa raha hai, aur metformin khatam ho gayi',
  },
];

export interface LangEntry {
  code: LangCode;
  short: string;
  name: string;
  locale: string;
  guide: string;
  speakLabel: string;
  listenLabel: string;
  prompts: {
    verifyBP: (sys: number, sugDia: number) => string;
    verifyGeneric: (fieldLabel: string) => string;
    missingField: (label: string) => string;
    highRisk: (name: string, catLabel: string, summary: string) => string;
    normal: (name: string, catLabel: string, summary: string) => string;
    saved: string;
    patched: (desc: string) => string;
    retryKeypad: string;
  };
}

export const LANG_CONFIG: Record<LangCode, LangEntry> = {
  hi: {
    code: 'hi',
    short: 'हिं',
    name: 'Hindi',
    locale: 'hi-IN',
    guide: 'Ek saans mein bolein: naam, ward, umar ya mahina, BP/sugar/bukhar aur lakshan.',
    speakLabel: 'Tap to Speak',
    listenLabel: 'Listening',
    prompts: {
      verifyBP: (sys, sugDia) =>
        `Kya BP ${sys} by ${sugDia} hai? Haan boliye ya sahi number bataiye.`,
      verifyGeneric: (fieldLabel) =>
        `${fieldLabel} sahi nahi lag raha. Kripya dobara boliye ya keypad se theek karein.`,
      missingField: (label) => `${label} nahi suna gaya. Kripya ${label} bataiye.`,
      highRisk: (name, catLabel, summary) =>
        `Savdhaan! ${name}, ${catLabel} high risk hai. ${summary}. Turant PHC doctor ko alert bhejoon aur record save karoon?`,
      normal: (name, catLabel, summary) =>
        `${name}, ${catLabel} register mein taiyaar hai. ${summary}. Save kar doon?`,
      saved: 'Record save ho gaya hai, follow-up yaad dilaungi.',
      patched: (desc) => `${desc} update ho gaya hai. Kya ab record save kar doon?`,
      retryKeypad: 'Do baar aawaz spasht nahi aayi. Kripya keypad par sahi sankhya darj karein.',
    },
  },
  mr: {
    code: 'mr',
    short: 'मरा',
    name: 'Marathi',
    locale: 'mr-IN',
    guide: 'Rugnache naav, ward, vay kinva mahina, BP/sugar/taap aani lakshane sahaj bola.',
    speakLabel: 'Tap to Speak',
    listenLabel: 'Listening',
    prompts: {
      verifyBP: (sys, sugDia) =>
        `BP ${sys} by ${sugDia} aahe ka? Ho mhana kinva barobar number sanga.`,
      verifyGeneric: (fieldLabel) =>
        `${fieldLabel} chukiche vatat aahe. Krupaya punha sanga kinva keypad vapra.`,
      missingField: (label) => `${label} aikle nahi. Krupaya ${label} sanga.`,
      highRisk: (name, catLabel, summary) =>
        `Savdhaan! ${name}, ${catLabel} high risk aahe. ${summary}. PHC doctor la alert pathvu aani save karu ka?`,
      normal: (name, catLabel, summary) =>
        `${name}, ${catLabel} nond taiyaar aahe. ${summary}. Save karu ka?`,
      saved: 'Record save jhala aahe, follow-up aathvan dein.',
      patched: (desc) => `${desc} update jhale aahe. Aata save karu ka?`,
      retryKeypad: 'Don vela aawaj spashta nahi aala. Krupaya keypad vapra.',
    },
  },
  or: {
    code: 'or',
    short: 'ଓଡ଼ି',
    name: 'Odia',
    locale: 'or-IN',
    guide: 'Roginka naama, ward, bayasa ba masa, BP/sugar/jwara o lakshana kuhantu.',
    speakLabel: 'Tap to Speak',
    listenLabel: 'Listening',
    prompts: {
      verifyBP: (sys, sugDia) =>
        `BP ${sys} by ${sugDia} ki? Han kuhantu kimbha thik sankhya kuhantu.`,
      verifyGeneric: (fieldLabel) =>
        `${fieldLabel} thik laguni. Puni kuhantu kimbha keypad byabahara karantu.`,
      missingField: (label) => `${label} sunigala nahi. Daya kari ${label} kuhantu.`,
      highRisk: (name, catLabel, summary) =>
        `Sabadhan! ${name}, ${catLabel} high risk achhi. ${summary}. PHC doctor nku alert patheibi o save karibi ki?`,
      normal: (name, catLabel, summary) =>
        `${name}, ${catLabel} record prastuta achhi. ${summary}. Save karibi ki?`,
      saved: 'Record save heigala, follow-up mane pakeibi.',
      patched: (desc) => `${desc} update heigala. Ebe save karibi ki?`,
      retryKeypad: 'Dui thara sabda spashta helani. Daya kari keypad byabahara karantu.',
    },
  },
  ta: {
    code: 'ta',
    short: 'தமி',
    name: 'Tamil',
    locale: 'ta-IN',
    guide:
      'Noyali peyar, ward, vayadhu alladhu maatham, BP/sugar/kaichal matrum arigurigalai sollungal.',
    speakLabel: 'Tap to Speak',
    listenLabel: 'Listening',
    prompts: {
      verifyBP: (sys, sugDia) =>
        `BP ${sys} by ${sugDia} sariya? Aam endru sollungal alladhu sariyana ennai sollungal.`,
      verifyGeneric: (fieldLabel) =>
        `${fieldLabel} thavaraga ulladhu. Meendum sollungal alladhu keypad payanpaduthungal.`,
      missingField: (label) => `${label} ketkavillai. Thayavu seidhu ${label} sollungal.`,
      highRisk: (name, catLabel, summary) =>
        `Echarikkai! ${name}, ${catLabel} high risk. ${summary}. Udane PHC maruthuvarukku alert anuppi save seyyava?`,
      normal: (name, catLabel, summary) =>
        `${name}, ${catLabel} pathivu thayaraga ulladhu. ${summary}. Save seyyava?`,
      saved: 'Pathivu semikkappattathu, follow-up ninaivupaduthuven.',
      patched: (desc) => `${desc} maatrappattathu. Ippodhu save seyyava?`,
      retryKeypad: 'Irandu murai kural thelivaga illai. Keypad payanpaduthungal.',
    },
  },
};
