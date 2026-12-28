/**
 * 第一层：数据读取与清洗模块（纯 ESM，浏览器与 Node.js 双端共用）。
 *
 * 做好两道“安检门”：
 * 1. CSV 自动先试 UTF-8（严格模式），遇到中文 Excel 常见 GB18030 编码自动切换解码；
 * 2. 所有金额按字符串交给 money.js 转为整数分，日期交给 dateUtil.js 转为 UTC 整数天，
 *    同时记录真实 Excel/CSV 行号（表头为第 1 行，首条数据为第 2 行），方便审计溯源。
 */

import { parseDateStrict } from './dateUtil.js';
import { getExcelJS } from './excelRuntime.js';
import { parseAmountToCents } from './money.js';

export const REQUIRED_ORDER_COLUMNS = ['订单号', '下单日期', '客户名', '应收金额', '状态'];
export const REQUIRED_FLOW_COLUMNS = ['流水号', '到账日期', '对方户名', '实收金额', '银行摘要'];

const ORDER_ID_PATTERN = /SO\d+/g;

export function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export function cleanCustomerName(value) {
  return cleanText(value)
    .replaceAll('【', '')
    .replaceAll('】', '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanSummaryText(value) {
  return cleanText(value)
    .replaceAll('【', ' ')
    .replaceAll('】', ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 用正则提取银行摘要里全部 SO 开头的订单号，保序去重。
 */
export function extractOrderIds(summary) {
  if (!summary) return [];
  const matches = String(summary).toUpperCase().match(ORDER_ID_PATTERN);
  if (!matches) return [];
  return [...new Set(matches)];
}

/**
 * 自动解码 CSV 字节流：先严格 UTF-8，失败自动切 GB18030，并剥离 BOM。
 */
export function decodeCsvBytes(bytes) {
  const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(uint8);
  } catch {
    try {
      text = new TextDecoder('gb18030').decode(uint8);
    } catch {
      throw new Error(
        'CSV 文件编码无法识别（已尝试 UTF-8 和 GB18030），请在 Excel 中另存为“CSV UTF-8”或“.xlsx”后重试。'
      );
    }
  }
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

/**
 * RFC 4180 CSV 解析器：正确处理引号包裹的千分位逗号（如 "5,300.00"）、转义双引号 "" 与 CRLF/LF。
 */
export function parseCsvText(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  // 收尾最后一行
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // 去掉末尾完全空白的行
  while (rows.length > 0 && rows[rows.length - 1].every((cell) => String(cell).trim() === '')) {
    rows.pop();
  }

  if (rows.length === 0) {
    throw new Error('CSV 文件内容为空。');
  }

  const headers = rows[0].map((h) => cleanText(h));
  const dataRows = [];
  for (let r = 1; r < rows.length; r += 1) {
    const rawRow = rows[r];
    if (rawRow.every((cell) => String(cell).trim() === '')) continue;
    const obj = {};
    headers.forEach((header, idx) => {
      if (!header) return;
      obj[header] = rawRow[idx] ?? '';
    });
    dataRows.push({ sourceRow: r + 1, data: obj });
  }
  return { headers, rows: dataRows };
}

function normalizeExcelCellValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value;
  if (typeof value === 'object') {
    if ('result' in value && value.result !== undefined) return value.result;
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text || '').join('');
    }
    if ('text' in value && value.text !== undefined) return value.text;
  }
  return value;
}

async function parseXlsxBytes(bytes) {
  const ExcelJS = await getExcelJS();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new Error('Excel 文件中没有可读取的工作表。');
  }

  const headerRow = sheet.getRow(1);
  const headers = [];
  for (let c = 1; c <= headerRow.cellCount; c += 1) {
    headers.push(cleanText(normalizeExcelCellValue(headerRow.getCell(c).value)));
  }

  const dataRows = [];
  for (let r = 2; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    const obj = {};
    let hasValue = false;
    headers.forEach((header, idx) => {
      if (!header) return;
      const val = normalizeExcelCellValue(row.getCell(idx + 1).value);
      if (val !== '' && val !== null && val !== undefined) hasValue = true;
      obj[header] = val;
    });
    if (hasValue) {
      dataRows.push({ sourceRow: r, data: obj });
    }
  }
  return { headers: headers.filter(Boolean), rows: dataRows };
}

export async function readTableRows(input, filename = '') {
  let name = filename;
  if (!name && typeof File !== 'undefined' && input instanceof File) {
    name = input.name;
  }
  const lowerName = String(name || '').toLowerCase();

  if (typeof input === 'string') {
    return parseCsvText(input);
  }

  let bytes;
  if (typeof File !== 'undefined' && input instanceof File) {
    bytes = new Uint8Array(await input.arrayBuffer());
  } else if (input instanceof ArrayBuffer) {
    bytes = new Uint8Array(input);
  } else if (input instanceof Uint8Array) {
    bytes = input;
  } else if (ArrayBuffer.isView(input)) {
    bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  } else {
    throw new Error('不支持的文件输入类型。');
  }

  if (lowerName.endsWith('.xlsx')) {
    return parseXlsxBytes(bytes);
  }
  if (lowerName.endsWith('.xls')) {
    throw new Error('暂不支持旧版二进制 .xls，请在 Excel 中另存为 .xlsx 或 .csv 后上传。');
  }
  if (lowerName && !lowerName.endsWith('.csv')) {
    throw new Error(`暂不支持的文件格式：${name}（仅支持 .csv 或 .xlsx）`);
  }

  return parseCsvText(decodeCsvBytes(bytes));
}

function validateColumns(headers, required, label) {
  const missing = required.filter((col) => !headers.includes(col));
  if (missing.length > 0) {
    throw new Error(
      `${label}缺少必需列：${missing.join('、')}。当前读取到的列为：${headers.join('、') || '（空）'}`
    );
  }
}

export function loadOrdersFromParsed(parsed) {
  validateColumns(parsed.headers, REQUIRED_ORDER_COLUMNS, '业务订单表（表 A）');
  const records = [];
  for (const item of parsed.rows) {
    const row = item.data;
    const orderId = cleanText(row['订单号']).toUpperCase();
    if (!orderId) continue;
    try {
      records.push({
        orderId,
        orderDate: parseDateStrict(row['下单日期']),
        customerName: cleanCustomerName(row['客户名']),
        receivableCents: parseAmountToCents(row['应收金额']),
        status: cleanText(row['状态']),
        sourceRow: item.sourceRow
      });
    } catch (err) {
      throw new Error(`业务订单表第 ${item.sourceRow} 行（订单号 ${orderId}）数据有误：${err.message}`);
    }
  }
  return records;
}

export function loadBankFlowsFromParsed(parsed) {
  validateColumns(parsed.headers, REQUIRED_FLOW_COLUMNS, '银行收款流水表（表 B）');
  const records = [];
  for (const item of parsed.rows) {
    const row = item.data;
    const flowId = cleanText(row['流水号']).toUpperCase();
    if (!flowId) continue;
    const rawSummary = row['银行摘要'] === null || row['银行摘要'] === undefined ? '' : String(row['银行摘要']);
    const cleanSummary = cleanSummaryText(rawSummary);
    try {
      records.push({
        flowId,
        arrivalDate: parseDateStrict(row['到账日期']),
        counterparty: cleanCustomerName(row['对方户名']),
        receivedCents: parseAmountToCents(row['实收金额']),
        rawSummary,
        cleanSummary,
        extractedOrderIds: extractOrderIds(cleanSummary),
        sourceRow: item.sourceRow
      });
    } catch (err) {
      throw new Error(`银行流水表第 ${item.sourceRow} 行（流水号 ${flowId}）数据有误：${err.message}`);
    }
  }
  return records;
}

export async function loadOrders(input, filename = '') {
  const parsed = await readTableRows(input, filename);
  return loadOrdersFromParsed(parsed);
}

export async function loadBankFlows(input, filename = '') {
  const parsed = await readTableRows(input, filename);
  return loadBankFlowsFromParsed(parsed);
}
