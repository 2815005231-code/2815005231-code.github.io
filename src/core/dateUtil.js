/**
 * 严格日期解析工具（统一转为 UTC 整数天 epochDay，杜绝时区偏移 1 天）。
 *
 * 兼容格式：
 * - YYYY-M-D / YYYY/M/D / YYYY.M.D
 * - M/D/YYYY（内置样本 CSV 使用此格式，如 11/27/2026、12/17/2026）
 * - YYYY年M月D日
 * - Date 实例（优先读取 UTC 年月日）
 * - Excel 序列号日期（以 1899-12-30 为原点）
 */

const MS_PER_DAY = 86_400_000;
const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);

function buildDateInfo(year, month, day, rawLabel) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new Error(`无法识别的日期格式：${rawLabel}`);
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`日期超出合法范围：${rawLabel}`);
  }
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`日期不存在：${rawLabel}`);
  }
  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return {
    year,
    month,
    day,
    iso,
    epochDay: Math.floor(utcMs / MS_PER_DAY)
  };
}

export function parseDateStrict(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    throw new Error('发现空日期，请检查表格中的日期列。');
  }

  if (rawValue instanceof Date) {
    if (Number.isNaN(rawValue.getTime())) {
      throw new Error('发现无效日期对象。');
    }
    return buildDateInfo(
      rawValue.getUTCFullYear(),
      rawValue.getUTCMonth() + 1,
      rawValue.getUTCDate(),
      rawValue.toISOString()
    );
  }

  // Excel 原生序列号（通常在 1 ~ 100000 之间）
  if (typeof rawValue === 'number' && Number.isFinite(rawValue) && rawValue > 0 && rawValue < 200000) {
    const dt = new Date(EXCEL_EPOCH_UTC_MS + Math.round(rawValue) * MS_PER_DAY);
    return buildDateInfo(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), String(rawValue));
  }

  const rawText = String(rawValue).trim();
  if (!rawText) {
    throw new Error('发现空日期，请检查表格中的日期列。');
  }

  // 去掉时间尾巴（如 "2026-12-17 00:00:00" 或 ISO "T..."）
  const datePart = rawText.split(/[T\s]/)[0].trim();

  // YYYY-M-D / YYYY/M/D / YYYY.M.D
  let m = datePart.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    return buildDateInfo(Number(m[1]), Number(m[2]), Number(m[3]), rawText);
  }

  // YYYY年M月D日
  m = datePart.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日?$/);
  if (m) {
    return buildDateInfo(Number(m[1]), Number(m[2]), Number(m[3]), rawText);
  }

  // M/D/YYYY（美式月/日/年，测试集常用）
  m = datePart.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return buildDateInfo(Number(m[3]), Number(m[1]), Number(m[2]), rawText);
  }

  throw new Error(`无法识别的日期格式：${rawText}`);
}

export function inDateWindow(orderDate, arrivalDate, windowDays) {
  return Math.abs(arrivalDate.epochDay - orderDate.epochDay) <= windowDays;
}

export function isCrossMonth(orderDate, arrivalDate) {
  return orderDate.year !== arrivalDate.year || orderDate.month !== arrivalDate.month;
}
