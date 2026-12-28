/**
 * 自动化一致性验收测试（对齐 D:\ai-prep\finance-reconcile-tool Python V1）。
 * 运行方式：npm.cmd test
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ExcelJS from 'exceljs';

import { explainExceptions } from '../src/core/aiExplainer.js';
import { runEvalSuite } from '../src/core/evalSuite.js';
import { buildWorkbookBuffer } from '../src/core/exporter.js';
import { loadBankFlows, loadOrders } from '../src/core/loader.js';
import {
  EXC_AMOUNT_MISMATCH,
  EXC_CANCELLED_PAID,
  EXC_DUPLICATE,
  EXC_UNKNOWN_FLOW,
  EXC_UNPAID,
  MATCH_COMBINED,
  MATCH_EXACT,
  MATCH_FEE,
  MATCH_NO_ORDER_ID,
  reconcile
} from '../src/core/reconciler.js';

import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_SAMPLE_DIR = path.resolve(__dirname, '../public/sample-data');
const LOCAL_SOURCE_DIR = 'D:\\ai-prep\\finance-reconcile-tool\\data';

const ORDERS_CSV_PATH = path.join(REPO_SAMPLE_DIR, 'orders.csv');
const FLOWS_CSV_PATH = path.join(REPO_SAMPLE_DIR, 'bank_flow.csv');
const LOCAL_ORDERS_PATH = path.join(LOCAL_SOURCE_DIR, 'orders.csv');
const LOCAL_FLOWS_PATH = path.join(LOCAL_SOURCE_DIR, 'bank_flow.csv');
const HAS_LOCAL_SOURCE = fs.existsSync(LOCAL_ORDERS_PATH) && fs.existsSync(LOCAL_FLOWS_PATH);

function fileFingerprint(filePath) {
  const bytes = fs.readFileSync(filePath);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const mtimeMs = fs.statSync(filePath).mtimeMs;
  return { hash, mtimeMs, bytes: new Uint8Array(bytes) };
}

test('1:1 parity with Python V1, 10/10 eval suite, Excel round-trip, and fault fallback', async () => {
  const ordersFpBefore = fileFingerprint(ORDERS_CSV_PATH);
  const flowsFpBefore = fileFingerprint(FLOWS_CSV_PATH);
  const localOrdersBefore = HAS_LOCAL_SOURCE ? fileFingerprint(LOCAL_ORDERS_PATH) : null;
  const localFlowsBefore = HAS_LOCAL_SOURCE ? fileFingerprint(LOCAL_FLOWS_PATH) : null;
  if (HAS_LOCAL_SOURCE) {
    assert.equal(ordersFpBefore.hash, localOrdersBefore.hash);
    assert.equal(flowsFpBefore.hash, localFlowsBefore.hash);
  }

  // 1. GB18030 读取与清洗校验
  const orders = await loadOrders(ordersFpBefore.bytes, 'orders.csv');
  const flows = await loadBankFlows(flowsFpBefore.bytes, 'bank_flow.csv');
  assert.equal(orders.length, 60);
  assert.equal(flows.length, 60);

  const f155 = flows.find((f) => f.flowId === 'BNK900155');
  assert.ok(f155);
  assert.equal(f155.receivedCents, 530000);
  assert.deepEqual(f155.extractedOrderIds, ['SO20260057']);

  // 2. 执行 6 级对账 + 离线归因
  const baseResult = reconcile(orders, flows);
  const result = await explainExceptions(baseResult, { enabled: false });

  const matchByFlow = new Map(result.matches.map((m) => [m.flowId, m]));
  const excByType = new Map(result.exceptions.map((e) => [e.exceptionType, e]));

  // 3. 53 笔精确核销 + 3 笔跨月到账（0020/0026/0049）
  const exactMatches = result.matches.filter((m) => m.matchType === MATCH_EXACT);
  assert.equal(exactMatches.length, 53);

  const expectedExactIds = new Set();
  for (let i = 1; i <= 49; i += 1) {
    expectedExactIds.add(`SO2026${String(i).padStart(4, '0')}`);
  }
  expectedExactIds.add('SO20260055');
  expectedExactIds.add('SO20260057');
  expectedExactIds.add('SO20260059');
  expectedExactIds.add('SO20260060');
  const actualExactIds = new Set(exactMatches.map((m) => m.orderIds[0]));
  assert.deepEqual(actualExactIds, expectedExactIds);

  assert.equal(matchByFlow.get('BNK900155').orderIdDisplay, 'SO20260057');
  assert.equal(matchByFlow.get('BNK900152').orderIdDisplay, 'SO20260055');
  assert.equal(matchByFlow.get('BNK900157').orderIdDisplay, 'SO20260059');
  assert.equal(matchByFlow.get('BNK900158').orderIdDisplay, 'SO20260060');

  const crossMonthIds = new Set(
    result.matches.filter((m) => m.isCrossMonth).map((m) => m.orderIdDisplay)
  );
  assert.deepEqual(crossMonthIds, new Set(['SO20260020', 'SO20260026', 'SO20260049']));

  // 4. 合并付款核销
  const mComb = matchByFlow.get('BNK900151');
  assert.equal(mComb.matchType, MATCH_COMBINED);
  assert.deepEqual(new Set(mComb.orderIds), new Set(['SO20260053', 'SO20260054']));
  assert.equal(mComb.receivableCents, 1720000);
  assert.equal(mComb.receivedCents, 1720000);
  assert.equal(mComb.orderSourceRows, '54, 55');
  assert.equal(mComb.flowSourceRow, '18');

  // 5. 手续费差额核销
  const mFee = matchByFlow.get('BNK900149');
  assert.equal(mFee.matchType, MATCH_FEE);
  assert.equal(mFee.orderIdDisplay, 'SO20260050');
  assert.equal(mFee.diffCents, -3920);
  assert.equal(mFee.feeRatePct, '0.40');

  // 6. 无单号兜底匹配
  const mFallback = matchByFlow.get('BNK900156');
  assert.equal(mFallback.matchType, MATCH_NO_ORDER_ID);
  assert.equal(mFallback.orderIdDisplay, 'SO20260058');
  assert.equal(mFallback.receivedCents, 1180000);

  // 7. 5 类共 5 条异常 + 置信度 + 原始行号溯源
  assert.equal(result.exceptions.length, 5);
  assert.equal(excByType.size, 5);

  const eMismatch = excByType.get(EXC_AMOUNT_MISMATCH);
  assert.equal(eMismatch.orderId, 'SO20260051');
  assert.equal(eMismatch.flowId, 'BNK900150');
  assert.equal(eMismatch.diffCents, -156000);
  assert.equal(eMismatch.orderSourceRow, '52');
  assert.equal(eMismatch.flowSourceRow, '45');
  assert.equal(eMismatch.confidence, '高');

  const eUnpaid = excByType.get(EXC_UNPAID);
  assert.equal(eUnpaid.orderId, 'SO20260052');
  assert.equal(eUnpaid.receivableCents, 720000);
  assert.equal(eUnpaid.orderSourceRow, '53');
  assert.equal(eUnpaid.flowSourceRow, '');
  assert.equal(eUnpaid.confidence, '中');

  const eDup = excByType.get(EXC_DUPLICATE);
  assert.equal(eDup.flowId, 'BNK900153');
  assert.equal(eDup.orderId, 'SO20260055');
  assert.equal(eDup.relatedFlowId, 'BNK900152');
  assert.equal(eDup.receivedCents, 640000);
  assert.equal(eDup.orderSourceRow, '56');
  assert.equal(eDup.flowSourceRow, '61');
  assert.equal(eDup.confidence, '高');

  const eCancel = excByType.get(EXC_CANCELLED_PAID);
  assert.equal(eCancel.orderId, 'SO20260056');
  assert.equal(eCancel.flowId, 'BNK900154');
  assert.equal(eCancel.receivedCents, 2130000);
  assert.equal(eCancel.orderSourceRow, '57');
  assert.equal(eCancel.flowSourceRow, '4');
  assert.equal(eCancel.confidence, '高');

  const eUnknown = excByType.get(EXC_UNKNOWN_FLOW);
  assert.equal(eUnknown.flowId, 'BNK900999');
  assert.equal(eUnknown.receivedCents, 333300);
  assert.equal(eUnknown.orderSourceRow, '');
  assert.equal(eUnknown.flowSourceRow, '34');
  assert.equal(eUnknown.confidence, '中');

  for (const e of result.exceptions) {
    assert.ok(e.explanation.includes('【疑似原因】') && e.explanation.includes('【核查建议】'));
  }

  // 8. 全局唯一闭合 & 试算平衡误差 0 分
  const seenOrders = [];
  const seenFlows = [];
  for (const m of result.matches) {
    seenOrders.push(...m.orderIds);
    seenFlows.push(m.flowId);
  }
  for (const e of result.exceptions) {
    if (e.orderId && e.exceptionType !== EXC_DUPLICATE) seenOrders.push(e.orderId);
    if (e.flowId) seenFlows.push(e.flowId);
  }
  assert.equal(seenOrders.length, 60);
  assert.equal(new Set(seenOrders).size, 60);
  assert.equal(seenFlows.length, 60);
  assert.equal(new Set(seenFlows).size, 60);

  const s = result.summary;
  assert.equal(s.matchedOrderCount, 57);
  assert.equal(s.matchedFlowCount, 56);
  assert.equal(s.autoMatchRatePct, '95.0');
  assert.equal(s.exceptionRiskAmountCents, 3979300);
  assert.equal(s.totalReceivableCents, 72040121);
  assert.equal(s.totalReceivedCents, 72133501);
  assert.equal(s.netDiffCents, 93380);
  assert.equal(s.balanceCheckErrorCents, 0);

  // 9. 运行 10 组边界压力评测
  const evalReport = await runEvalSuite({
    ordersCsvBytes: ordersFpBefore.bytes,
    flowsCsvBytes: flowsFpBefore.bytes
  });
  assert.equal(evalReport.total, 10);
  assert.equal(evalReport.passedCount, 10);
  assert.equal(evalReport.allPassed, true);

  // 10. 导出 .xlsx 并用 ExcelJS 回读验证 3 个 Sheet 与关键列
  const xlsxBytes = await buildWorkbookBuffer(result);
  assert.ok(xlsxBytes.byteLength > 5000);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsxBytes);
  assert.deepEqual(
    wb.worksheets.map((ws) => ws.name),
    ['对账汇总', '异常明细', '核销成功明细']
  );

  const wsExc = wb.getWorksheet('异常明细');
  assert.equal(wsExc.rowCount, 6);
  const excHeaders = wsExc.getRow(1).values.slice(1);
  for (const col of ['订单原始行号', '流水原始行号', 'AI建议归因', '置信度', '人工复核确认']) {
    assert.ok(excHeaders.includes(col), `异常明细缺少列: ${col}`);
  }
  const confirmIdx = excHeaders.indexOf('人工复核确认') + 1;
  for (let r = 2; r <= wsExc.rowCount; r += 1) {
    assert.equal(wsExc.getRow(r).getCell(confirmIdx).value || '', '');
  }

  const wsOk = wb.getWorksheet('核销成功明细');
  assert.equal(wsOk.rowCount, 57);
  const okHeaders = wsOk.getRow(1).values.slice(1);
  const cmIdx = okHeaders.indexOf('跨月标记') + 1;
  let cmCount = 0;
  for (let r = 2; r <= wsOk.rowCount; r += 1) {
    if (wsOk.getRow(r).getCell(cmIdx).value === '跨月到账') cmCount += 1;
  }
  assert.equal(cmCount, 3);

  // 11. 反向测试 loader.js 读取 .xlsx
  const roundTripWb = new ExcelJS.Workbook();
  const rtSheet = roundTripWb.addWorksheet('Orders');
  rtSheet.addRow(['订单号', '下单日期', '客户名', '应收金额', '状态']);
  rtSheet.addRow(['SO20260001', '2026-12-01', '测试客户', 1234.56, '已发货']);
  const rtBuf = new Uint8Array(await roundTripWb.xlsx.writeBuffer());
  const rtOrders = await loadOrders(rtBuf, 'rt.xlsx');
  assert.equal(rtOrders.length, 1);
  assert.equal(rtOrders[0].receivableCents, 123456);

  // 12. 模拟在线 API 故障自动回退
  const failResult = await explainExceptions(
    reconcile(orders, flows),
    { enabled: true, provider: 'gemini', apiKey: 'fake-key' },
    { fetchImpl: async () => { throw new Error('Network offline'); } }
  );
  assert.equal(failResult.aiFallbackCount, 5);
  assert.equal(failResult.summary.balanceCheckErrorCents, 0);

  // 13. 验证测试 CSV 与本地原始 CSV 未被任何改动
  const ordersFpAfter = fileFingerprint(ORDERS_CSV_PATH);
  const flowsFpAfter = fileFingerprint(FLOWS_CSV_PATH);
  assert.equal(ordersFpAfter.hash, ordersFpBefore.hash);
  assert.equal(ordersFpAfter.mtimeMs, ordersFpBefore.mtimeMs);
  assert.equal(flowsFpAfter.hash, flowsFpBefore.hash);
  assert.equal(flowsFpAfter.mtimeMs, flowsFpBefore.mtimeMs);
  if (HAS_LOCAL_SOURCE) {
    const localOrdersAfter = fileFingerprint(LOCAL_ORDERS_PATH);
    const localFlowsAfter = fileFingerprint(LOCAL_FLOWS_PATH);
    assert.equal(localOrdersAfter.hash, localOrdersBefore.hash);
    assert.equal(localOrdersAfter.mtimeMs, localOrdersBefore.mtimeMs);
    assert.equal(localFlowsAfter.hash, localFlowsBefore.hash);
    assert.equal(localFlowsAfter.mtimeMs, localFlowsBefore.mtimeMs);
  }
});
