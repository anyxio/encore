// The four practice modes and the copy their pages share.

export const MODES = {
  listen: {
    title: "听音辨义",
    about: "只听音频、不看原文，回想句子的意思，再揭示英文和中文自评。没有音频的句子改为看中文回忆英文。",
    keys: ["空格 播放 / 重播（无音频时显示答案）", "回车 显示英文和中文", "1–4 自评：忘了 / 难 / 一般 / 简单"],
  },
  dictation: {
    title: "听写",
    about: "听音频写下整句，提交后逐词比对。没有音频的句子给出中文提示，按提示写出英文。",
    keys: ["空格 重播 · 直接打字开始输入 · 回车 提交", "Esc 离开输入框（之后空格可重播）", "结果页 回车 / 空格 下一句"],
  },
  cloze: {
    title: "挖空填空",
    about: "句中挖去一个教学词，按中文译文和词性、释义补全；也可换成四选一。",
    keys: ["输入模式：直接打字开始输入 · 回车 提交", "四选一：按 1–4 选择", "结果页 回车 / 空格 下一句"],
  },
  collocation: {
    title: "搭配纠错",
    about: "句子里被换进了一个错误的搭配形式。点出出错的位置，再选出或输入正确的搭配。",
    keys: ["←/→ 移到出错的词 · 回车 / 空格 选中（也可直接点击）", "点选模式：按 1–4 选正确搭配 · 输入模式：直接打字，回车提交", "结果页 回车 / 空格 下一句"],
  },
} as const;

export type PracticeMode = keyof typeof MODES;
export const PRACTICE_MODES: PracticeMode[] = ["listen", "dictation", "cloze", "collocation"];
