/**
 * 金额精确计算工具（全程使用整数“分”与 BigInt）。
 *
 * 给编程新手的导读：
 * - JavaScript 里直接算 `0.1 + 0.2` 会得到 `0.30000000000000004`，
 *   财务对账哪怕差一分钱都会误报异常。
 * - 解决方法很简单：把所有金额乘以 100 存成整数“分”（比如 5300.00 元 = 530000 分），
 *   全程只做整数加减和 BigInt 比例比较，只在展示或写入 Excel 的最后一刻除以 100。
 */

const AMOUNT_PATTERN = /^([+-]?)(\d+)(?:\.(\d+))?$/;

/**
 * 整数 BigInt 除法（ROUND_HALF_UP 四舍五入）。
 */
function divRoundHalfUp(numerator, denominator) {
  const negative = (numerator < 0n) !== (denominator < 0n);
  const absNum = numerator < 0n ? -numerator : numerator;
  const absDen = denominator < 0n ? -denominator : denominator;
  const q = absNum / absDen;
  const r = absNum % absDen;
  const rounded = r * 2n >= absDen ? q + 1n : q;
  return negative ? -rounded : rounded;
}

/**
 * 把原始金额（字符串、数字或已清洗的整数分）严格解析为整数“分”。
 * 例如：'"5,300.00"' -> 530000，'¥12,345.6' -> 1234560
 */
export function parseAmountToCents(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    throw new Error('发现空金额，请检查表格中的金额列。');
  }

  let text = String(rawValue).trim();
  if (!text) {
    throw new Error('发现空金额，请检查表格中的金额列。');
  }

  // 剔除货币符号、千分位逗号、引号与空白
  text = text
    .replaceAll(',', '')
    .replaceAll('，', '')
    .replaceAll('¥', '')
    .replaceAll('￥', '')
    .replace(/\s+/g, '')
    .replace(/^["']+|["']+$/g, '');

  const match = text.match(AMOUNT_PATTERN);
  if (!match) {
    throw new Error(`无法识别的金额格式：${String(rawValue)}`);
  }

  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = BigInt(match[2]);
  const fracPart = match[3] || '';

  // 先补齐至少 3 位小数，用来按第 3 位做标准四舍五入（ROUND_HALF_UP）
  const padded = fracPart.padEnd(3, '0');
  const centsDigitPart = BigInt(padded.slice(0, 2));
  const thirdDigit = Number(padded[2]);
  const remainingNonZero = /[1-9]/.test(padded.slice(3));

  let absCents = intPart * 100n + centsDigitPart;
  if (thirdDigit > 5 || (thirdDigit === 5 && (remainingNonZero || true))) {
    // 严格按 Python Decimal ROUND_HALF_UP：第 3 位 >= 5 进 1
    if (thirdDigit >= 5) {
      absCents += 1n;
    }
  }

  const result = sign * absCents;
  const num = Number(result);
  if (!Number.isSafeInteger(num)) {
    throw new Error(`金额超出安全计算范围：${String(rawValue)}`);
  }
  return num;
}

/**
 * 把整数“分”格式化为带千分位的人民币数字字符串，如 72040121 -> "720,401.21"。
 */
export function formatCents(cents, { withComma = true, showSign = false } = {}) {
  const n = Math.trunc(cents);
  const abs = Math.abs(n);
  const yuan = Math.floor(abs / 100);
  const fen = String(abs % 100).padStart(2, '0');
  const yuanStr = withComma
    ? String(yuan).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    : String(yuan);

  let prefix = '';
  if (n < 0) prefix = '-';
  else if (showSign && n > 0) prefix = '+';
  return `${prefix}${yuanStr}.${fen}`;
}

/**
 * 仅在写入 Excel 单元格的最后一刻转为 JS Number。
 */
export function centsToExcelNumber(cents) {
  return Math.trunc(cents) / 100;
}

/**
 * 使用 BigInt 精确判定“少收金额”是否落在合理手续费率区间（含 ±容差分）。
 * 默认：0.1%–1.0%（即 10–100 bps），容差 ±2 分（±0.02 元）。
 *
 * 返回：{ matched: boolean, feeRatePct: string | null }（如 "0.40"）
 */
export function checkFeeToleranceCents(receivableCents, receivedCents, config) {
  if (receivableCents <= 0 || receivedCents < 0 || receivedCents >= receivableCents) {
    return { matched: false, feeRatePct: null };
  }

  const rec = BigInt(receivableCents);
  const feeDiff = BigInt(receivableCents - receivedCents);
  const minBps = BigInt(config.feeRateMinBps ?? 10);
  const maxBps = BigInt(config.feeRateMaxBps ?? 100);
  const tolCents = BigInt(config.feeToleranceCents ?? 2);

  // 全部放大 10000 倍到同一整数刻度比较，完全杜绝小数误差
  const rawMin = rec * minBps - tolCents * 10000n;
  const minScaled = rawMin > 0n ? rawMin : 0n;
  const maxScaled = rec * maxBps + tolCents * 10000n;
  const diffScaled = feeDiff * 10000n;

  if (diffScaled >= minScaled && diffScaled <= maxScaled) {
    // 费率百分比保留 2 位小数：((feeDiff / rec) * 100) * 100 = feeDiff * 10000 / rec
    const rateScaled = divRoundHalfUp(feeDiff * 10000n, rec);
    const rateInt = rateScaled / 100n;
    const rateFrac = String(rateScaled % 100n).padStart(2, '0');
    return { matched: true, feeRatePct: `${rateInt}.${rateFrac}` };
  }

  return { matched: false, feeRatePct: null };
}

/**
 * 精确计算保留 1 位小数的百分比字符串（如 57 / 60 -> "95.0"）。
 */
export function calcPercentOneDecimal(numerator, denominator) {
  if (!denominator || denominator <= 0) return '0.0';
  const scaled = divRoundHalfUp(BigInt(numerator) * 1000n, BigInt(denominator));
  const intPart = scaled / 10n;
  const fracPart = scaled < 0n ? -(scaled % 10n) : scaled % 10n;
  return `${intPart}.${fracPart}`;
}
