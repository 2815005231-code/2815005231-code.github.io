/**
 * Excel 审计报告导出模块（生成 3 Sheet `.xlsx` 苹果极简商务风报表）。
 * 1. 对账汇总     ：参数、核心 KPI、试算平衡绿牌校验、分类统计
 * 2. 异常明细     ：15 列，高风险整行浅红高亮，预留空白“人工复核确认”列（宽 ≥ 18）
 * 3. 核销成功明细 ：14 列，跨月到账浅蓝底高亮，冻结表头 + 自动筛选
 */

import { getExcelJS } from './excelRuntime.js';
import { centsToExcelNumber, formatCents } from './money.js';
import { EXC_CANCELLED_PAID } from './reconciler.js';

const FONT_NAME = 'Microsoft YaHei';
const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FFE5E5EA' } },
  left: { style: 'thin', color: { argb: 'FFE5E5EA' } },
  bottom: { style: 'thin', color: { argb: 'FFE5E5EA' } },
  right: { style: 'thin', color: { argb: 'FFE5E5EA' } }
};

const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D1D1F' } };
const SECTION_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F7' } };
const ZEBRA_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F9FA' } };
const DANGER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2F0' } };
const OK_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF6FFED' } };
const CROSS_MONTH_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F4FF' } };

const MONEY_FORMAT = '#,##0.00';

function visualWidth(text) {
  if (text === null || text === undefined) return 0;
  let w = 0;
  for (const ch of String(text)) {
    w += ch.charCodeAt(0) > 127 ? 2 : 1;
  }
  return w;
}

function autoFitColumns(ws, minWidth = 12, maxWidth = 48) {
  for (let c = 1; c <= ws.columnCount; c += 1) {
    let best = minWidth;
    for (let r = 1; r <= ws.rowCount; r += 1) {
      const val = ws.getRow(r).getCell(c).value;
      if (val === null || val === undefined) continue;
      const lines = String(val).split(/\r?\n/);
      const maxLine = lines.reduce((acc, line) => Math.max(acc, visualWidth(line)), 0);
      if (maxLine + 3 > best) best = maxLine + 3;
    }
    ws.getColumn(c).width = Math.min(best, maxWidth);
  }
}

function formatNow() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function buildSummarySheet(wb, result) {
  const ws = wb.addWorksheet('对账汇总');
  const s = result.summary;
  const cfg = result.config;

  ws.mergeCells('A1:D1');
  const titleCell = ws.getCell('A1');
  titleCell.value = '财务 / Excel 对账自动化报告（Web 交互版）';
  titleCell.font = { name: FONT_NAME, size: 14, bold: true, color: { argb: 'FF1D1D1F' } };
  titleCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(1).height = 30;

  ws.mergeCells('A2:D2');
  const metaCell = ws.getCell('A2');
  metaCell.value =
    `生成时间：${formatNow()}  |  跨日窗口：±${cfg.dateWindowDays} 天  |  ` +
    `手续费容差：${(cfg.feeRateMinBps / 100).toFixed(1)}%–${(cfg.feeRateMaxBps / 100).toFixed(1)}%（±${formatCents(cfg.feeToleranceCents)} 元）  |  ` +
    `归因模式：${result.aiModeLabel}`;
  metaCell.font = { name: FONT_NAME, size: 9, color: { argb: 'FF6E6E73' } };
  ws.getRow(2).height = 20;

  let rowIdx = 4;

  function addSection(title) {
    ws.mergeCells(rowIdx, 1, rowIdx, 4);
    const cell = ws.getCell(rowIdx, 1);
    cell.value = title;
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FF1D1D1F' } };
    cell.fill = SECTION_FILL;
    cell.alignment = { horizontal: 'left', vertical: 'middle' };
    for (let c = 1; c <= 4; c += 1) ws.getCell(rowIdx, c).border = THIN_BORDER;
    ws.getRow(rowIdx).height = 24;
    rowIdx += 1;
  }

  function addKv(k1, v1, k2, v2, isMoney = false) {
    const entries = [
      [1, k1, true, 'left'],
      [2, v1, false, 'right'],
      [3, k2, true, 'left'],
      [4, v2, false, 'right']
    ];
    for (const [col, val, bold, horiz] of entries) {
      const cell = ws.getCell(rowIdx, col);
      cell.value = val;
      cell.font = { name: FONT_NAME, size: 10, bold, color: { argb: 'FF1D1D1F' } };
      cell.alignment = { horizontal: horiz, vertical: 'middle', wrapText: true };
      cell.border = THIN_BORDER;
      if (isMoney && (col === 2 || col === 4) && typeof val === 'number') {
        cell.numFmt = MONEY_FORMAT;
      }
    }
    ws.getRow(rowIdx).height = 22;
    rowIdx += 1;
  }

  addSection('一、核心对账指标');
  addKv('业务订单总数（笔）', s.totalOrders, '银行流水总数（笔）', s.totalFlows);
  addKv('核销成功订单数（笔）', s.matchedOrderCount, '核销成功流水数（笔）', s.matchedFlowCount);
  addKv('自动核销率（按订单）', `${s.autoMatchRatePct}%`, '待核查异常笔数（笔）', s.exceptionCount);
  addKv(
    '业务应收总额（元）',
    centsToExcelNumber(s.totalReceivableCents),
    '银行实收总额（元）',
    centsToExcelNumber(s.totalReceivedCents),
    true
  );
  addKv(
    '净差额（实收 - 应收，元）',
    centsToExcelNumber(s.netDiffCents),
    '异常涉及金额（元）',
    centsToExcelNumber(s.exceptionRiskAmountCents),
    true
  );
  rowIdx += 1;

  addSection('二、财务试算平衡校验（明细合计 vs 总额差）');
  const balanceOk = s.balanceCheckErrorCents === 0;
  addKv(
    '核销+异常差额合计（元）',
    centsToExcelNumber(s.reconciledDiffSumCents),
    '平衡校验误差（元）',
    centsToExcelNumber(s.balanceCheckErrorCents),
    true
  );
  ws.mergeCells(rowIdx, 1, rowIdx, 4);
  const checkCell = ws.getCell(rowIdx, 1);
  checkCell.value = balanceOk
    ? '校验结论：通过（误差 0.00 元，无漏项无重复）'
    : `校验结论：异常（误差 ${formatCents(s.balanceCheckErrorCents)} 元）`;
  checkCell.font = {
    name: FONT_NAME,
    size: 10,
    bold: true,
    color: { argb: balanceOk ? 'FF389E0D' : 'FFCF1322' }
  };
  checkCell.fill = balanceOk ? OK_FILL : DANGER_FILL;
  checkCell.alignment = { horizontal: 'center', vertical: 'middle' };
  for (let c = 1; c <= 4; c += 1) ws.getCell(rowIdx, c).border = THIN_BORDER;
  ws.getRow(rowIdx).height = 24;
  rowIdx += 2;

  addSection('三、核销成功分类统计');
  ['核销类型', '记录笔数', '占比（占成功记录）', '说明'].forEach((h, idx) => {
    const cell = ws.getCell(rowIdx, idx + 1);
    cell.value = h;
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = HEADER_FILL;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = THIN_BORDER;
  });
  ws.getRow(rowIdx).height = 24;
  rowIdx += 1;

  const matchDesc = {
    '精确核销（1对1）': '单号、户名、金额与日期窗口全部一致',
    合并付款核销: '一笔流水合并支付同一客户多笔订单',
    手续费差额核销: '少收金额落在手续费率容差区间内',
    无单号兜底匹配: '摘要无单号，按户名+金额+窗口唯一匹配'
  };
  const totalMatchRows = result.matches.length;
  for (const [mType, cnt] of Object.entries(s.matchTypeCounts)) {
    const pct = totalMatchRows ? `${((cnt / totalMatchRows) * 100).toFixed(1)}%` : '0.0%';
    [mType, cnt, pct, matchDesc[mType] || ''].forEach((val, idx) => {
      const cell = ws.getCell(rowIdx, idx + 1);
      cell.value = val;
      cell.font = { name: FONT_NAME, size: 10, color: { argb: 'FF1D1D1F' } };
      cell.alignment = { horizontal: idx === 1 || idx === 2 ? 'right' : 'left', vertical: 'middle' };
      cell.border = THIN_BORDER;
    });
    ws.getRow(rowIdx).height = 22;
    rowIdx += 1;
  }
  rowIdx += 1;

  addSection('四、异常待核查分类统计');
  ['异常类型', '异常笔数', '涉及金额（元）', '风险级别'].forEach((h, idx) => {
    const cell = ws.getCell(rowIdx, idx + 1);
    cell.value = h;
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = HEADER_FILL;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = THIN_BORDER;
  });
  ws.getRow(rowIdx).height = 24;
  rowIdx += 1;

  const riskLevels = {
    [EXC_CANCELLED_PAID]: '高风险',
    重复入账: '高风险',
    '金额不符/疑似部分退款': '中风险',
    已发货未收款: '中风险',
    无对应订单的未知流水: '中风险'
  };
  for (const [eType, cnt] of Object.entries(s.exceptionTypeCounts)) {
    const amtCents = result.exceptions
      .filter((e) => e.exceptionType === eType)
      .reduce((acc, e) => acc + e.riskAmountCents, 0);
    const isDanger = eType === EXC_CANCELLED_PAID;
    [eType, cnt, centsToExcelNumber(amtCents), riskLevels[eType] || '待复核'].forEach((val, idx) => {
      const cell = ws.getCell(rowIdx, idx + 1);
      cell.value = val;
      cell.font = {
        name: FONT_NAME,
        size: 10,
        bold: isDanger,
        color: { argb: isDanger ? 'FFCF1322' : 'FF1D1D1F' }
      };
      if (isDanger) cell.fill = DANGER_FILL;
      cell.alignment = {
        horizontal: idx === 0 ? 'left' : idx === 3 ? 'center' : 'right',
        vertical: 'middle'
      };
      cell.border = THIN_BORDER;
      if (idx === 2) cell.numFmt = MONEY_FORMAT;
    });
    ws.getRow(rowIdx).height = 22;
    rowIdx += 1;
  }

  autoFitColumns(ws, 14, 42);
}

function buildExceptionsSheet(wb, result) {
  const ws = wb.addWorksheet('异常明细');
  const headers = [
    '异常类型',
    '订单号',
    '订单原始行号',
    '流水号',
    '流水原始行号',
    '客户名/对方户名',
    '下单日期',
    '到账日期',
    '应收金额',
    '实收金额',
    '差额',
    '原始银行摘要',
    'AI建议归因',
    '置信度',
    '人工复核确认'
  ];
  const moneyCols = new Set(['应收金额', '实收金额', '差额']);
  const centerCols = new Set([
    '订单号',
    '订单原始行号',
    '流水号',
    '流水原始行号',
    '下单日期',
    '到账日期',
    '置信度',
    '人工复核确认'
  ]);

  const headerRow = ws.addRow(headers);
  headerRow.height = 26;
  headers.forEach((_, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = HEADER_FILL;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
  });

  result.exceptions.forEach((exc, i) => {
    const row = ws.addRow([
      exc.exceptionType,
      exc.orderId,
      exc.orderSourceRow,
      exc.flowId,
      exc.flowSourceRow,
      exc.customerName,
      exc.orderDate,
      exc.arrivalDate,
      centsToExcelNumber(exc.receivableCents),
      centsToExcelNumber(exc.receivedCents),
      centsToExcelNumber(exc.diffCents),
      exc.rawSummary,
      exc.explanation,
      exc.confidence,
      '' // 固定预留空白列，供财务人工复核勾选
    ]);
    row.height = 48;
    const isDanger = exc.exceptionType === EXC_CANCELLED_PAID;
    const fill = isDanger ? DANGER_FILL : i % 2 === 1 ? ZEBRA_FILL : null;

    headers.forEach((colName, idx) => {
      const cell = row.getCell(idx + 1);
      cell.font = {
        name: FONT_NAME,
        size: 10,
        bold: isDanger && colName === '异常类型',
        color: { argb: isDanger && colName === '异常类型' ? 'FFCF1322' : 'FF1D1D1F' }
      };
      if (fill) cell.fill = fill;
      cell.border = THIN_BORDER;
      if (moneyCols.has(colName)) {
        cell.numFmt = MONEY_FORMAT;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (centerCols.has(colName)) {
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      }
    });
  });

  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, ws.rowCount), column: headers.length }
  };
  autoFitColumns(ws, 12, 52);
  const confirmIdx = headers.indexOf('人工复核确认') + 1;
  ws.getColumn(confirmIdx).width = Math.max(ws.getColumn(confirmIdx).width || 0, 18);
}

function buildMatchesSheet(wb, result) {
  const ws = wb.addWorksheet('核销成功明细');
  const headers = [
    '核销类型',
    '跨月标记',
    '订单号',
    '订单原始行号',
    '流水号',
    '流水原始行号',
    '客户名/对方户名',
    '下单日期',
    '到账日期',
    '应收金额',
    '实收金额',
    '差额',
    '原始银行摘要',
    '备注说明'
  ];
  const moneyCols = new Set(['应收金额', '实收金额', '差额']);
  const centerCols = new Set([
    '跨月标记',
    '订单号',
    '订单原始行号',
    '流水号',
    '流水原始行号',
    '下单日期',
    '到账日期'
  ]);

  const headerRow = ws.addRow(headers);
  headerRow.height = 26;
  headers.forEach((_, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = HEADER_FILL;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
  });

  result.matches.forEach((m, i) => {
    const crossLabel = m.isCrossMonth ? '跨月到账' : '';
    const row = ws.addRow([
      m.matchType,
      crossLabel,
      m.orderIdDisplay,
      m.orderSourceRows,
      m.flowId,
      m.flowSourceRow,
      m.customerName,
      m.orderDate,
      m.arrivalDate,
      centsToExcelNumber(m.receivableCents),
      centsToExcelNumber(m.receivedCents),
      centsToExcelNumber(m.diffCents),
      m.rawSummary,
      m.note
    ]);
    row.height = 24;
    const fill = i % 2 === 1 ? ZEBRA_FILL : null;

    headers.forEach((colName, idx) => {
      const cell = row.getCell(idx + 1);
      cell.font = { name: FONT_NAME, size: 10, color: { argb: 'FF1D1D1F' } };
      if (fill) cell.fill = fill;
      if (colName === '跨月标记' && crossLabel) {
        cell.fill = CROSS_MONTH_FILL;
        cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: 'FF0071E3' } };
      }
      cell.border = THIN_BORDER;
      if (moneyCols.has(colName)) {
        cell.numFmt = MONEY_FORMAT;
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if (centerCols.has(colName)) {
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      }
    });
  });

  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, ws.rowCount), column: headers.length }
  };
  autoFitColumns(ws, 12, 46);
}

export async function buildWorkbookBuffer(result) {
  const ExcelJS = await getExcelJS();
  const wb = new ExcelJS.Workbook();
  buildSummarySheet(wb, result);
  buildExceptionsSheet(wb, result);
  buildMatchesSheet(wb, result);
  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}

export async function downloadExcelReport(
  result,
  filename = `财务对账审计报告_${new Date().toISOString().slice(0, 10)}.xlsx`
) {
  const bytes = await buildWorkbookBuffer(result);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
