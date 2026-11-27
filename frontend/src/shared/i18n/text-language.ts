const DEVANAGARI = /\p{Script=Devanagari}/u
const CYRILLIC = /\p{Script=Cyrillic}/u
const LATIN = /\p{Script=Latin}/u
const UZBEK_LATIN = /[og][ʻʼ'‘’]|\b(?:va|uchun|qanday|nima|bilan|qilish|kerak)\b/iu

function letterClass(codes: readonly number[]): RegExp {
  return new RegExp(`[${String.fromCodePoint(...codes)}]`, "u")
}

const UZBEK_CYRILLIC = letterClass([0x045e, 0x040e, 0x04b3, 0x04b2])
const KAZAKH = letterClass([
  0x04d9, 0x04d8, 0x0493, 0x0492, 0x049b, 0x049a, 0x04b1, 0x04b0, 0x04bb, 0x04ba, 0x0456, 0x0406,
])
const KYRGYZ = letterClass([0x04a3, 0x04a2, 0x04e9, 0x04e8, 0x04af, 0x04ae])

export function textLanguage(text: string): string | null {
  if (DEVANAGARI.test(text)) return "hi"
  if (CYRILLIC.test(text)) {
    if (UZBEK_CYRILLIC.test(text)) return "uz"
    if (KAZAKH.test(text)) return "kk"
    if (KYRGYZ.test(text)) return "ky"
    return "ru"
  }
  if (LATIN.test(text)) return UZBEK_LATIN.test(text) ? "uz" : "en"
  return null
}
