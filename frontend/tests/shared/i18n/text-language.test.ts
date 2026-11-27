import { describe, expect, it } from "vitest"
import { dataPhrase, textLanguage } from "@/shared/i18n"

function letters(...codes: number[]): string {
  return String.fromCodePoint(...codes)
}

const RUSSIAN_LETTER = 0x043e
const KAZAKH_LETTER = 0x049b
const KYRGYZ_LETTER = 0x04e9
const UZBEK_LETTER = 0x045e
const DEVANAGARI_LETTER = 0x0907

describe("textLanguage", () => {
  it("reads russian answers as russian", () => {
    expect(textLanguage(dataPhrase("workspace:quick.checks"))).toBe("ru")
  })

  it.each([
    [letters(RUSSIAN_LETTER, KAZAKH_LETTER), "kk"],
    [letters(RUSSIAN_LETTER, KYRGYZ_LETTER), "ky"],
    [letters(RUSSIAN_LETTER, UZBEK_LETTER), "uz"],
    ["Shatun gaykalarini qanday tortish kerak", "uz"],
    [letters(DEVANAGARI_LETTER), "hi"],
    ["Tightening torque", "en"],
    [
      `Shatun gaykalarini 66,6 ${letters(0x041d)} ${letters(0x043a, 0x0433, 0x0441)} bilan tortish kerak`,
      "uz",
    ],
    [`Torque 50 ${letters(0x041d)} ${letters(0x043a, 0x0433, 0x0441)}`, "en"],
    [`${letters(RUSSIAN_LETTER, RUSSIAN_LETTER, RUSSIAN_LETTER)} F02 RK`, "ru"],
    ["50 60", null],
  ])("detects %s as %s", (text, lang) => {
    expect(textLanguage(text)).toBe(lang)
  })
})
