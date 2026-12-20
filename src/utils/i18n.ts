import type { FrequencyType } from '../types';

export const SUPPORTED_LANGUAGE_CODES = [
  'en',
  'hi',
  'gu',
  'es',
  'fr',
  'de',
  'pt',
  'it',
  'ru',
  'ar',
  'ur',
  'zh',
  'ja',
  'ko',
  'bn',
  'mr',
  'ta',
  'te',
] as const;

export type TaskLanguage = (typeof SUPPORTED_LANGUAGE_CODES)[number];

export interface LanguageOption {
  code: TaskLanguage;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  reminderWord: string;
  scheduleWord: string;
  untilDoneText: string;
  subjectPrefix: string;
  everyMinutes: (n: number) => string;
  everyHours: (n: number) => string;
  everyDays: (n: number, time?: string) => string;
  everyWeeks: (n: number, days: string, time?: string) => string;
  weekdays: readonly [string, string, string, string, string, string, string];
  placeholderTitle: string;
}

export const LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    dir: 'ltr',
    reminderWord: 'Reminder',
    scheduleWord: 'Schedule',
    untilDoneText: 'repeats until marked Done in PingUntil.',
    subjectPrefix: 'Reminder',
    everyMinutes: (n) => (n === 1 ? 'Every minute' : `Every ${n} min`),
    everyHours: (n) => (n === 1 ? 'Every hour' : `Every ${n} hours`),
    everyDays: (n, t) => `${n === 1 ? 'Daily' : `Every ${n} days`}${t ? ` at ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `Every ${n}w (${d})`}${t ? ` at ${t}` : ''}`,
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    placeholderTitle: 'Pay electricity bill, send quarterly report, take vitamins...',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    dir: 'ltr',
    reminderWord: 'रिमाइंडर',
    scheduleWord: 'शेड्यूल',
    untilDoneText: 'PingUntil में पूरा (Done) होने तक दोहराया जाएगा।',
    subjectPrefix: 'रिमाइंडर',
    everyMinutes: (n) => `हर ${n} मिनट`,
    everyHours: (n) => `हर ${n} घंटे`,
    everyDays: (n, t) => `${n === 1 ? 'रोज़ाना' : `हर ${n} दिन`}${t ? ` ${t} बजे` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `हर ${n} हफ्ते (${d})`}${t ? ` ${t} बजे` : ''}`,
    weekdays: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
    placeholderTitle: 'बिजली का बिल भरना है, रिपोर्ट भेजना है...',
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    dir: 'ltr',
    reminderWord: 'રિમાઇન્ડર',
    scheduleWord: 'શેડ્યૂલ',
    untilDoneText: 'PingUntil માં પૂર્ણ (Done) ન થાય ત્યાં સુધી ફરી મોકલાશે.',
    subjectPrefix: 'રિમાઇન્ડર',
    everyMinutes: (n) => `દર ${n} મિનિટે`,
    everyHours: (n) => `દર ${n} કલાકે`,
    everyDays: (n, t) => `${n === 1 ? 'દરરોજ' : `દર ${n} દિવસે`}${t ? ` ${t} વાગ્યે` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `દર ${n} અઠવાડિયે (${d})`}${t ? ` ${t} વાગ્યે` : ''}`,
    weekdays: ['રવિ', 'સોમ', 'મંગળ', 'બુધ', 'ગુરુ', 'શુક્ર', 'શનિ'],
    placeholderTitle: 'વીજળી બિલ ભરવું, દવા લેવી, રિપોર્ટ મોકલવો...',
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    dir: 'ltr',
    reminderWord: 'Recordatorio',
    scheduleWord: 'Frecuencia',
    untilDoneText: 'se repite hasta marcarse como Hecho en PingUntil.',
    subjectPrefix: 'Recordatorio',
    everyMinutes: (n) => (n === 1 ? 'Cada minuto' : `Cada ${n} min`),
    everyHours: (n) => (n === 1 ? 'Cada hora' : `Cada ${n} horas`),
    everyDays: (n, t) => `${n === 1 ? 'Diario' : `Cada ${n} días`}${t ? ` a las ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `Cada ${n} sem. (${d})`}${t ? ` a las ${t}` : ''}`,
    weekdays: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    placeholderTitle: 'Pagar factura, enviar informe, tomar vitaminas...',
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    dir: 'ltr',
    reminderWord: 'Rappel',
    scheduleWord: 'Fréquence',
    untilDoneText: 'se répète jusqu’à ce que la tâche soit terminée dans PingUntil.',
    subjectPrefix: 'Rappel',
    everyMinutes: (n) => (n === 1 ? 'Chaque minute' : `Toutes les ${n} min`),
    everyHours: (n) => (n === 1 ? 'Toutes les heures' : `Toutes les ${n} h`),
    everyDays: (n, t) => `${n === 1 ? 'Chaque jour' : `Tous les ${n} jours`}${t ? ` à ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `Toutes les ${n} sem. (${d})`}${t ? ` à ${t}` : ''}`,
    weekdays: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
    placeholderTitle: 'Payer la facture, envoyer le rapport...',
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    dir: 'ltr',
    reminderWord: 'Erinnerung',
    scheduleWord: 'Zeitplan',
    untilDoneText: 'wird wiederholt, bis in PingUntil als Erledigt markiert.',
    subjectPrefix: 'Erinnerung',
    everyMinutes: (n) => (n === 1 ? 'Jede Minute' : `Alle ${n} Min.`),
    everyHours: (n) => (n === 1 ? 'Jede Stunde' : `Alle ${n} Std.`),
    everyDays: (n, t) => `${n === 1 ? 'Täglich' : `Alle ${n} Tage`}${t ? ` um ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `Alle ${n} Wo. (${d})`}${t ? ` um ${t}` : ''}`,
    weekdays: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    placeholderTitle: 'Stromrechnung bezahlen, Bericht senden...',
  },
  {
    code: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    dir: 'ltr',
    reminderWord: 'Lembrete',
    scheduleWord: 'Frequência',
    untilDoneText: 'repete até ser marcado como Concluído no PingUntil.',
    subjectPrefix: 'Lembrete',
    everyMinutes: (n) => (n === 1 ? 'A cada minuto' : `A cada ${n} min`),
    everyHours: (n) => (n === 1 ? 'A cada hora' : `A cada ${n} horas`),
    everyDays: (n, t) => `${n === 1 ? 'Diariamente' : `A cada ${n} dias`}${t ? ` às ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `A cada ${n} sem. (${d})`}${t ? ` às ${t}` : ''}`,
    weekdays: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    placeholderTitle: 'Pagar conta, enviar relatório mensal...',
  },
  {
    code: 'it',
    name: 'Italian',
    nativeName: 'Italiano',
    dir: 'ltr',
    reminderWord: 'Promemoria',
    scheduleWord: 'Frequenza',
    untilDoneText: 'si ripete finché non è contrassegnato come Fatto in PingUntil.',
    subjectPrefix: 'Promemoria',
    everyMinutes: (n) => (n === 1 ? 'Ogni minuto' : `Ogni ${n} min`),
    everyHours: (n) => (n === 1 ? 'Ogni ora' : `Ogni ${n} ore`),
    everyDays: (n, t) => `${n === 1 ? 'Ogni giorno' : `Ogni ${n} giorni`}${t ? ` alle ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `Ogni ${n} sett. (${d})`}${t ? ` alle ${t}` : ''}`,
    weekdays: ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'],
    placeholderTitle: 'Pagare bolletta, inviare documento...',
  },
  {
    code: 'ru',
    name: 'Russian',
    nativeName: 'Русский',
    dir: 'ltr',
    reminderWord: 'Напоминание',
    scheduleWord: 'Расписание',
    untilDoneText: 'повторяется, пока задача не отмечена выполненной в PingUntil.',
    subjectPrefix: 'Напоминание',
    everyMinutes: (n) => `Каждые ${n} мин`,
    everyHours: (n) => `Каждые ${n} ч`,
    everyDays: (n, t) => `${n === 1 ? 'Ежедневно' : `Каждые ${n} дн.`}${t ? ` в ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `Каждые ${n} нед. (${d})`}${t ? ` в ${t}` : ''}`,
    weekdays: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
    placeholderTitle: 'Оплатить счет, отправить отчет...',
  },
  {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    dir: 'rtl',
    reminderWord: 'تذكير',
    scheduleWord: 'الجدول',
    untilDoneText: 'يتكرر حتى يتم وضع علامة مكتمل في PingUntil.',
    subjectPrefix: 'تذكير',
    everyMinutes: (n) => `كل ${n} دقيقة`,
    everyHours: (n) => `كل ${n} ساعة`,
    everyDays: (n, t) => `${n === 1 ? 'يومياً' : `كل ${n} أيام`}${t ? ` الساعة ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `كل ${n} أسابيع (${d})`}${t ? ` الساعة ${t}` : ''}`,
    weekdays: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    placeholderTitle: 'دفع الفاتورة، إرسال التقرير...',
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    dir: 'rtl',
    reminderWord: 'یاددہانی',
    scheduleWord: 'شیڈول',
    untilDoneText: 'PingUntil میں مکمل ہونے تک دہرایا جائے گا۔',
    subjectPrefix: 'یاددہانی',
    everyMinutes: (n) => `ہر ${n} منٹ`,
    everyHours: (n) => `ہر ${n} گھنٹے`,
    everyDays: (n, t) => `${n === 1 ? 'روزانہ' : `ہر ${n} دن`}${t ? ` ${t} بجے` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `ہر ${n} ہفتے (${d})`}${t ? ` ${t} بجے` : ''}`,
    weekdays: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
    placeholderTitle: 'بل ادا کرنا ہے، رپورٹ بھیجنی ہے...',
  },
  {
    code: 'zh',
    name: 'Chinese',
    nativeName: '中文',
    dir: 'ltr',
    reminderWord: '提醒',
    scheduleWord: '频率',
    untilDoneText: '会持续提醒，直到在 PingUntil 中标记为完成。',
    subjectPrefix: '提醒',
    everyMinutes: (n) => `每 ${n} 分钟`,
    everyHours: (n) => `每 ${n} 小时`,
    everyDays: (n, t) => `${n === 1 ? '每天' : `每 ${n} 天`}${t ? ` ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `每 ${n} 周 (${d})`}${t ? ` ${t}` : ''}`,
    weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    placeholderTitle: '缴纳账单、发送报告、吃维生素...',
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    dir: 'ltr',
    reminderWord: 'リマインダー',
    scheduleWord: 'スケジュール',
    untilDoneText: 'PingUntil で完了にするまで繰り返されます。',
    subjectPrefix: 'リマインダー',
    everyMinutes: (n) => `${n}分ごと`,
    everyHours: (n) => `${n}時間ごと`,
    everyDays: (n, t) => `${n === 1 ? '毎日' : `${n}日ごと`}${t ? ` ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `${n}週ごと (${d})`}${t ? ` ${t}` : ''}`,
    weekdays: ['日', '月', '火', '水', '木', '金', '土'],
    placeholderTitle: '請求書の支払い、レポート送信...',
  },
  {
    code: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    dir: 'ltr',
    reminderWord: '알림',
    scheduleWord: '일정',
    untilDoneText: 'PingUntil에서 완료로 표시할 때까지 반복됩니다.',
    subjectPrefix: '알림',
    everyMinutes: (n) => `${n}분마다`,
    everyHours: (n) => `${n}시간마다`,
    everyDays: (n, t) => `${n === 1 ? '매일' : `${n}일마다`}${t ? ` ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `${n}주마다 (${d})`}${t ? ` ${t}` : ''}`,
    weekdays: ['일', '월', '화', '수', '목', '금', '토'],
    placeholderTitle: '청구서 납부, 보고서 제출...',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    dir: 'ltr',
    reminderWord: 'রিমাইন্ডার',
    scheduleWord: 'সময়সূচি',
    untilDoneText: 'PingUntil-এ সম্পন্ন না করা পর্যন্ত পুনরায় পাঠানো হবে।',
    subjectPrefix: 'রিমাইন্ডার',
    everyMinutes: (n) => `প্রতি ${n} মিনিটে`,
    everyHours: (n) => `প্রতি ${n} ঘণ্টায়`,
    everyDays: (n, t) => `${n === 1 ? 'প্রতিদিন' : `প্রতি ${n} দিনে`}${t ? ` ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `প্রতি ${n} সপ্তাহে (${d})`}${t ? ` ${t}` : ''}`,
    weekdays: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'],
    placeholderTitle: 'বিল পরিশোধ করুন, রিপোর্ট পাঠান...',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    dir: 'ltr',
    reminderWord: 'स्मरणपत्र',
    scheduleWord: 'वेळापत्रक',
    untilDoneText: 'PingUntil मध्ये पूर्ण होईपर्यंत पुन्हा पाठवले जाईल.',
    subjectPrefix: 'स्मरणपत्र',
    everyMinutes: (n) => `दर ${n} मिनिटांनी`,
    everyHours: (n) => `दर ${n} तासांनी`,
    everyDays: (n, t) => `${n === 1 ? 'दररोज' : `दर ${n} दिवसांनी`}${t ? ` ${t} वाजता` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `दर ${n} आठवड्यांनी (${d})`}${t ? ` ${t} वाजता` : ''}`,
    weekdays: ['रवि', 'सोम', 'मंगळ', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
    placeholderTitle: 'वीज बिल भरणे, अहवाल पाठवणे...',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    dir: 'ltr',
    reminderWord: 'நினைவூட்டல்',
    scheduleWord: 'அட்டவணை',
    untilDoneText: 'PingUntil-இல் முடிந்தது எனக் குறிக்கும் வரை தொடரும்.',
    subjectPrefix: 'நினைவூட்டல்',
    everyMinutes: (n) => `${n} நிமிடங்களுக்கு ஒருமுறை`,
    everyHours: (n) => `${n} மணி நேரத்திற்கு ஒருமுறை`,
    everyDays: (n, t) => `${n === 1 ? 'தினமும்' : `${n} நாட்களுக்கு ஒருமுறை`}${t ? ` ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `${n} வாரங்களுக்கு (${d})`}${t ? ` ${t}` : ''}`,
    weekdays: ['ஞாயி', 'திங்', 'செவ்', 'புத', 'வியா', 'வெள்', 'சனி'],
    placeholderTitle: 'மின் கட்டணம் செலுத்தவும், அறிக்கை அனுப்பவும்...',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    dir: 'ltr',
    reminderWord: 'రిమైండర్',
    scheduleWord: 'షెడ్యూల్',
    untilDoneText: 'PingUntil లో పూర్తయినట్లు గుర్తించే వరకు పునరావృతమవుతుంది.',
    subjectPrefix: 'రిమైండర్',
    everyMinutes: (n) => `ప్రతి ${n} నిమిషాలకు`,
    everyHours: (n) => `ప్రతి ${n} గంటలకు`,
    everyDays: (n, t) => `${n === 1 ? 'ప్రతిరోజూ' : `ప్రతి ${n} రోజులకు`}${t ? ` ${t}` : ''}`,
    everyWeeks: (n, d, t) => `${n === 1 ? d : `ప్రతి ${n} వారాలకు (${d})`}${t ? ` ${t}` : ''}`,
    weekdays: ['ఆది', 'సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని'],
    placeholderTitle: 'విద్యుత్ బిల్లు చెల్లించాలి, నివేదిక పంపాలి...',
  },
];

const LANGUAGE_MAP: Record<string, LanguageOption> = Object.fromEntries(
  LANGUAGES.map((lang) => [lang.code, lang])
);

export function getLanguageOption(code?: string | null): LanguageOption {
  if (code && code in LANGUAGE_MAP) return LANGUAGE_MAP[code];
  return LANGUAGE_MAP.en;
}

export function isValidLanguageCode(code: unknown): code is TaskLanguage {
  return typeof code === 'string' && code in LANGUAGE_MAP;
}

export function getLocalizedFrequencyLabel(
  frequencyType: FrequencyType,
  frequencyValue: number,
  preferredTime?: string,
  daysOfWeek?: number[],
  langCode?: string | null
): string {
  const lang = getLanguageOption(langCode);
  const n = Math.max(1, Math.round(frequencyValue || 1));
  if (frequencyType === 'minutes') return lang.everyMinutes(n);
  if (frequencyType === 'hourly') return lang.everyHours(n);
  if (frequencyType === 'daily') return lang.everyDays(n, preferredTime);
  const dayNames =
    daysOfWeek && daysOfWeek.length > 0
      ? daysOfWeek.map((d) => lang.weekdays[d] ?? '').filter(Boolean).join(', ')
      : lang.weekdays.join(', ');
  return lang.everyWeeks(n, dayNames, preferredTime);
}

const GREETING_TEMPLATES: Record<TaskLanguage, (name: string) => string> = {
  en: (name) => `Hi ${name},`,
  hi: (name) => `नमस्ते ${name},`,
  gu: (name) => `નમસ્તે ${name},`,
  es: (name) => `Hola ${name},`,
  fr: (name) => `Bonjour ${name},`,
  de: (name) => `Hallo ${name},`,
  pt: (name) => `Olá ${name},`,
  it: (name) => `Ciao ${name},`,
  ru: (name) => `Здравствуйте, ${name}!`,
  ar: (name) => `مرحباً ${name}،`,
  ur: (name) => `السلام علیکم ${name}،`,
  zh: (name) => `${name}，您好：`,
  ja: (name) => `${name}さん、`,
  ko: (name) => `${name}님,`,
  bn: (name) => `নমস্কার ${name},`,
  mr: (name) => `नमस्कार ${name},`,
  ta: (name) => `வணக்கம் ${name},`,
  te: (name) => `నమస్కారం ${name},`,
};

export function getLocalizedGreeting(recipientName?: string | null, langCode?: string | null): string {
  const clean = recipientName?.trim();
  if (!clean) return '';
  const lang = getLanguageOption(langCode);
  return GREETING_TEMPLATES[lang.code](clean);
}
