import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function normalizeAndFilterProfanity(input: string): string {
  if (!input) return input;

  let filtered = input;

  // Preserve safe words that might be caught by the filter
  const safeWords = ['시발점'];
  const safeReplacements = safeWords.map((_, i) => `__SAFE_WORD_${i}__`);
  
  safeWords.forEach((word, i) => {
    filtered = filtered.split(word).join(safeReplacements[i]);
  });

  // List of regexes catching word evasions (with spaces, dots, asterisks, symbols, linebreaks between letters)
  const evasionRegexes = [
    // fuck, f u c k, f.u.c.k, f*ck, f_u_c_k, f-u-c-k, phuck, fck, fuk, fu ck
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /p\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*h\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,

    // shit, s h i t, s.h.i.t, sh1t, s_h_i_t
    /s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*h\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t/gi,

    // bitch, b i t c h, b.i.t.c.h, b!tch, b1tch
    /b\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*h/gi,

    // cunt, c u n t, c.u.n.t
    /c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*n\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t/gi,

    // dick, d i c k, d.i.c.k, d!ck, d1ck
    /d\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,

    // pussy, p u s s y, p.u.s.s.y
    /p\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*y/gi,

    // asshole, a s s h o l e
    /a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*h\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*o\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*l\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*e/gi,

    // bastard, b a s t a r d
    /b\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*r\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*d/gi,

    // slurs
    /n\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a/gi,
    /n\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*e\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*r/gi,
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*o\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t/gi,

    // Korean profanity evasions
    /[씨시쌰씝쓉]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[발빨팔바]/gi,
    /ㅅ\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*ㅂ/gi,
    /ㅂ\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*ㅅ/gi,
    /ㅆ\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*ㅂ/gi,
    /개\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*새\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*끼/gi,
    /지\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*랄/gi,
    /병\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*신/gi,
    /븅\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*신/gi,
    /닥\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*쳐/gi,
    /엠\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*창/gi,
    /느\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*금/gi,
    /좆/gi,
    /씹/gi,
  ];

  for (const regex of evasionRegexes) {
    filtered = filtered.replace(regex, (match) => '#'.repeat(match.length));
  }

  // Check stripped version for any missed evasions
  const stripped = input.toLowerCase().replace(/[\s\.\*\_\-\~\!\@\#\$\%\^\&\+\=\,\;\:\'\"\\\/\n\r\t]/g, '');
  const badSubstrings = [
    'fuck', 'phuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'nigger', 'nigga', 'faggot',
    '시발', '씨발', '쌰발', '개새끼', '지랄', '병신', '븅신', '닥쳐', '엠창', '느금마', 'ㅅㅂ', 'ㅂㅅ', 'ㅆㅂ'
  ];

  for (const bad of badSubstrings) {
    if (stripped.includes(bad)) {
      const badRegex = new RegExp(bad.split('').join('[\\s\\.\\*\\_\\-\\~\\!\\@\\#\\$\\%\\^\\&\\+\\=\\d\\n\\r]*'), 'gi');
      filtered = filtered.replace(badRegex, (match) => '#'.repeat(match.length));
    }
  }

  safeWords.forEach((word, i) => {
    filtered = filtered.split(safeReplacements[i]).join(word);
  });

  return filtered;
}

