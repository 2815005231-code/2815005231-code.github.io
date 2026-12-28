/**
 * 第二层：确定性六级分级对账规则引擎（与 Python V1 逐行 1:1 对齐）。
 *
 * 三条铁律：
 * 1. 所有金额计算与匹配 100% 由确定性代码完成（整数分），AI 绝不碰数字；
 * 2. 任一订单或流水一旦匹配成功或风控拦截，立刻写入“已锁定集合”，严禁二次核销；
 * 3. 开始前统一按 (日期, 编号) 排序，确保即使表格行顺序打乱，重复入账归属也 100% 稳定。
 */

import { inDateWindow, isCrossMonth } from './dateUtil.js';
import { calcPercentOneDecimal, checkFeeToleranceCents, formatCents } from './money.js';

export const MATCH_EXACT = '精确核销（1对1）';
export const MATCH_COMBINED = '合并付款核销';
export const MATCH_FEE = '手续费差额核销';
export const MATCH_NO_ORDER_ID = '无单号兜底匹配';

export const EXC_CANCELLED_PAID = '已取消订单仍收款';
export const EXC_DUPLICATE = '重复入账';
export const EXC_AMOUNT_MISMATCH = '金额不符/疑似部分退款';
export const EXC_UNPAID = '已发货未收款';
export const EXC_UNKNOWN_FLOW = '无对应订单的未知流水';

export const DEFAULT_RECONCILE_CONFIG = Object.freeze({
  dateWindowDays: 3,
  feeRateMinBps: 10, // 0.1%
  feeRateMaxBps: 100, // 1.0%
  feeToleranceCents: 2 // ±0.02 元
});

function compareStrings(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function reconcile(orders, flows, customConfig = {}) {
  const config = { ...DEFAULT_RECONCILE_CONFIG, ...customConfig };

  // 确定性排序：先日期后编号，防行顺序打乱造成判重反转
  const sortedOrders = [...orders].sort(
    (a, b) => a.orderDate.epochDay - b.orderDate.epochDay || compareStrings(a.orderId, b.orderId)
  );
  const sortedFlows = [...flows].sort(
    (a, b) => a.arrivalDate.epochDay - b.arrivalDate.epochDay || compareStrings(a.flowId, b.flowId)
  );

  const orderMap = new Map();
  for (const o of sortedOrders) {
    orderMap.set(o.orderId, o);
  }

  const lockedOrderIds = new Set();
  const lockedFlowIds = new Set();
  const matchedOrderToFlow = new Map();
  const matchedFlowSignatures = new Map();

  const matches = [];
  const exceptions = [];

  function lockMatch(orderList, flow, record) {
    lockedFlowIds.add(flow.flowId);
    for (const o of orderList) {
      lockedOrderIds.add(o.orderId);
      matchedOrderToFlow.set(o.orderId, flow.flowId);
    }
    const sig = `${flow.arrivalDate.iso}|${flow.counterparty}|${flow.receivedCents}`;
    if (!matchedFlowSignatures.has(sig)) {
      matchedFlowSignatures.set(sig, { orderIdDisplay: record.orderIdDisplay, flowId: flow.flowId });
    }
    matches.push(record);
  }

  // 第 0 步：前置风控拦截 —— 已取消订单仍收款
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId) || flow.receivedCents <= 0) continue;
    const cancelledHits = [];
    for (const oid of flow.extractedOrderIds) {
      const order = orderMap.get(oid);
      if (order && !lockedOrderIds.has(oid) && order.status === '已取消') {
        cancelledHits.push(order);
      }
    }
    if (cancelledHits.length > 0) {
      const order = cancelledHits[0];
      lockedOrderIds.add(order.orderId);
      lockedFlowIds.add(flow.flowId);
      matchedOrderToFlow.set(order.orderId, flow.flowId);
      exceptions.push({
        exceptionType: EXC_CANCELLED_PAID,
        orderId: order.orderId,
        flowId: flow.flowId,
        customerName: order.customerName || flow.counterparty,
        orderDate: order.orderDate.iso,
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: order.receivableCents,
        receivedCents: flow.receivedCents,
        diffCents: flow.receivedCents - order.receivableCents,
        riskAmountCents: flow.receivedCents,
        rawSummary: flow.rawSummary,
        relatedFlowId: '',
        explanation: '',
        orderSourceRow: String(order.sourceRow),
        flowSourceRow: String(flow.sourceRow),
        confidence: ''
      });
    }
  }

  // 第 1 梯队：精确核销（1对1）
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId) || flow.extractedOrderIds.length !== 1) continue;
    const oid = flow.extractedOrderIds[0];
    const order = orderMap.get(oid);
    if (!order || lockedOrderIds.has(oid) || order.status === '已取消') continue;
    if (
      order.customerName === flow.counterparty &&
      order.receivableCents === flow.receivedCents &&
      inDateWindow(order.orderDate, flow.arrivalDate, config.dateWindowDays)
    ) {
      const crossMonth = isCrossMonth(order.orderDate, flow.arrivalDate);
      lockMatch([order], flow, {
        matchType: MATCH_EXACT,
        orderIds: [order.orderId],
        orderIdDisplay: order.orderId,
        flowId: flow.flowId,
        customerName: order.customerName,
        orderDate: order.orderDate.iso,
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: order.receivableCents,
        receivedCents: flow.receivedCents,
        diffCents: 0,
        rawSummary: flow.rawSummary,
        note: crossMonth ? '跨月到账' : '要素完全一致',
        feeRatePct: null,
        orderSourceRows: String(order.sourceRow),
        flowSourceRow: String(flow.sourceRow),
        isCrossMonth: crossMonth
      });
    }
  }

  // 第 2 梯队：合并付款核销（多对1）
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId) || flow.extractedOrderIds.length < 2) continue;
    const candidateOrders = [];
    let valid = true;
    for (const oid of flow.extractedOrderIds) {
      const order = orderMap.get(oid);
      if (
        !order ||
        lockedOrderIds.has(oid) ||
        order.status === '已取消' ||
        order.customerName !== flow.counterparty ||
        !inDateWindow(order.orderDate, flow.arrivalDate, config.dateWindowDays)
      ) {
        valid = false;
        break;
      }
      candidateOrders.push(order);
    }
    if (!valid) continue;

    const totalReceivableCents = candidateOrders.reduce((acc, o) => acc + o.receivableCents, 0);
    if (totalReceivableCents === flow.receivedCents) {
      const orderIds = candidateOrders.map((o) => o.orderId);
      const uniqueDates = [...new Set(candidateOrders.map((o) => o.orderDate.iso))];
      const crossMonth = candidateOrders.some((o) => isCrossMonth(o.orderDate, flow.arrivalDate));
      let note = `合并 ${candidateOrders.length} 笔订单付款（合计 ${formatCents(totalReceivableCents, { withComma: false })} 元）`;
      if (crossMonth) note += '，含跨月到账';
      lockMatch(candidateOrders, flow, {
        matchType: MATCH_COMBINED,
        orderIds,
        orderIdDisplay: orderIds.join(', '),
        flowId: flow.flowId,
        customerName: flow.counterparty,
        orderDate: uniqueDates.join(' / '),
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: totalReceivableCents,
        receivedCents: flow.receivedCents,
        diffCents: 0,
        rawSummary: flow.rawSummary,
        note,
        feeRatePct: null,
        orderSourceRows: candidateOrders.map((o) => String(o.sourceRow)).join(', '),
        flowSourceRow: String(flow.sourceRow),
        isCrossMonth: crossMonth
      });
    }
  }

  // 第 3a 步：带唯一单号的手续费差额核销
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId) || flow.extractedOrderIds.length !== 1) continue;
    const oid = flow.extractedOrderIds[0];
    const order = orderMap.get(oid);
    if (
      !order ||
      lockedOrderIds.has(oid) ||
      order.status === '已取消' ||
      order.customerName !== flow.counterparty ||
      !inDateWindow(order.orderDate, flow.arrivalDate, config.dateWindowDays)
    ) {
      continue;
    }
    const fee = checkFeeToleranceCents(order.receivableCents, flow.receivedCents, config);
    if (fee.matched && fee.feeRatePct !== null) {
      const diffCents = flow.receivedCents - order.receivableCents;
      const crossMonth = isCrossMonth(order.orderDate, flow.arrivalDate);
      let note = `手续费扣减 ${formatCents(diffCents, { withComma: false })} 元（费率 ${fee.feeRatePct}%）`;
      if (crossMonth) note += '；跨月到账';
      lockMatch([order], flow, {
        matchType: MATCH_FEE,
        orderIds: [order.orderId],
        orderIdDisplay: order.orderId,
        flowId: flow.flowId,
        customerName: order.customerName,
        orderDate: order.orderDate.iso,
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: order.receivableCents,
        receivedCents: flow.receivedCents,
        diffCents,
        rawSummary: flow.rawSummary,
        note,
        feeRatePct: fee.feeRatePct,
        orderSourceRows: String(order.sourceRow),
        flowSourceRow: String(flow.sourceRow),
        isCrossMonth: crossMonth
      });
    }
  }

  // 第 3b 步：无单号流水，仅当同客户+窗口内+手续费区间唯一命中时核销
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId) || flow.extractedOrderIds.length > 0) continue;
    const candidates = [];
    for (const order of sortedOrders) {
      if (
        lockedOrderIds.has(order.orderId) ||
        order.status === '已取消' ||
        order.customerName !== flow.counterparty ||
        !inDateWindow(order.orderDate, flow.arrivalDate, config.dateWindowDays)
      ) {
        continue;
      }
      const fee = checkFeeToleranceCents(order.receivableCents, flow.receivedCents, config);
      if (fee.matched && fee.feeRatePct !== null) {
        candidates.push({ order, feeRatePct: fee.feeRatePct });
      }
    }
    if (candidates.length === 1) {
      const { order, feeRatePct } = candidates[0];
      const diffCents = flow.receivedCents - order.receivableCents;
      const crossMonth = isCrossMonth(order.orderDate, flow.arrivalDate);
      let note = `无单号但唯一匹配手续费区间：差额 ${formatCents(diffCents, { withComma: false })} 元（费率 ${feeRatePct}%），建议复核`;
      if (crossMonth) note += '；跨月到账';
      lockMatch([order], flow, {
        matchType: MATCH_FEE,
        orderIds: [order.orderId],
        orderIdDisplay: order.orderId,
        flowId: flow.flowId,
        customerName: order.customerName,
        orderDate: order.orderDate.iso,
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: order.receivableCents,
        receivedCents: flow.receivedCents,
        diffCents,
        rawSummary: flow.rawSummary,
        note,
        feeRatePct,
        orderSourceRows: String(order.sourceRow),
        flowSourceRow: String(flow.sourceRow),
        isCrossMonth: crossMonth
      });
    }
  }

  // 第 4 梯队：无单号兜底匹配（仅限唯一候选）
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId) || flow.extractedOrderIds.length > 0) continue;
    const exactCandidates = sortedOrders.filter(
      (order) =>
        !lockedOrderIds.has(order.orderId) &&
        order.status !== '已取消' &&
        order.customerName === flow.counterparty &&
        order.receivableCents === flow.receivedCents &&
        inDateWindow(order.orderDate, flow.arrivalDate, config.dateWindowDays)
    );
    if (exactCandidates.length === 1) {
      const order = exactCandidates[0];
      const crossMonth = isCrossMonth(order.orderDate, flow.arrivalDate);
      let note = '摘要未注明订单号，按户名+金额+日期窗口唯一匹配，建议人工复核';
      if (crossMonth) note += '；跨月到账';
      lockMatch([order], flow, {
        matchType: MATCH_NO_ORDER_ID,
        orderIds: [order.orderId],
        orderIdDisplay: order.orderId,
        flowId: flow.flowId,
        customerName: order.customerName,
        orderDate: order.orderDate.iso,
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: order.receivableCents,
        receivedCents: flow.receivedCents,
        diffCents: 0,
        rawSummary: flow.rawSummary,
        note,
        feeRatePct: null,
        orderSourceRows: String(order.sourceRow),
        flowSourceRow: String(flow.sourceRow),
        isCrossMonth: crossMonth
      });
    }
  }

  // 第 5a 步：重复入账（应收记 0，防止重复虚增应收）
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId)) continue;
    let dupOrderId = '';
    let relatedFlowId = '';
    for (const oid of flow.extractedOrderIds) {
      if (matchedOrderToFlow.has(oid)) {
        dupOrderId = oid;
        relatedFlowId = matchedOrderToFlow.get(oid);
        break;
      }
    }
    if (!dupOrderId) {
      const sig = `${flow.arrivalDate.iso}|${flow.counterparty}|${flow.receivedCents}`;
      if (matchedFlowSignatures.has(sig)) {
        const hit = matchedFlowSignatures.get(sig);
        dupOrderId = hit.orderIdDisplay;
        relatedFlowId = hit.flowId;
      }
    }
    if (dupOrderId || relatedFlowId) {
      lockedFlowIds.add(flow.flowId);
      const refOrder = orderMap.get(dupOrderId);
      exceptions.push({
        exceptionType: EXC_DUPLICATE,
        orderId: dupOrderId,
        flowId: flow.flowId,
        customerName: flow.counterparty,
        orderDate: refOrder ? refOrder.orderDate.iso : '',
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: 0,
        receivedCents: flow.receivedCents,
        diffCents: flow.receivedCents,
        riskAmountCents: flow.receivedCents,
        rawSummary: flow.rawSummary,
        relatedFlowId,
        explanation: '',
        orderSourceRow: refOrder ? String(refOrder.sourceRow) : '',
        flowSourceRow: String(flow.sourceRow),
        confidence: ''
      });
    }
  }

  // 第 5b 步：金额不符/疑似部分退款
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId) || flow.extractedOrderIds.length === 0) continue;
    const unmatchedHits = [];
    for (const oid of flow.extractedOrderIds) {
      const order = orderMap.get(oid);
      if (order && !lockedOrderIds.has(oid) && order.status !== '已取消') {
        unmatchedHits.push(order);
      }
    }
    if (unmatchedHits.length === 1) {
      const order = unmatchedHits[0];
      lockedOrderIds.add(order.orderId);
      lockedFlowIds.add(flow.flowId);
      const diffCents = flow.receivedCents - order.receivableCents;
      exceptions.push({
        exceptionType: EXC_AMOUNT_MISMATCH,
        orderId: order.orderId,
        flowId: flow.flowId,
        customerName: order.customerName || flow.counterparty,
        orderDate: order.orderDate.iso,
        arrivalDate: flow.arrivalDate.iso,
        receivableCents: order.receivableCents,
        receivedCents: flow.receivedCents,
        diffCents,
        riskAmountCents: Math.abs(diffCents),
        rawSummary: flow.rawSummary,
        relatedFlowId: '',
        explanation: '',
        orderSourceRow: String(order.sourceRow),
        flowSourceRow: String(flow.sourceRow),
        confidence: ''
      });
    }
  }

  // 第 5c 步：已发货未收款
  for (const order of sortedOrders) {
    if (lockedOrderIds.has(order.orderId) || order.status === '已取消') continue;
    lockedOrderIds.add(order.orderId);
    exceptions.push({
      exceptionType: EXC_UNPAID,
      orderId: order.orderId,
      flowId: '',
      customerName: order.customerName,
      orderDate: order.orderDate.iso,
      arrivalDate: '',
      receivableCents: order.receivableCents,
      receivedCents: 0,
      diffCents: -order.receivableCents,
      riskAmountCents: order.receivableCents,
      rawSummary: '',
      relatedFlowId: '',
      explanation: '',
      orderSourceRow: String(order.sourceRow),
      flowSourceRow: '',
      confidence: ''
    });
  }

  // 第 5d 步：无对应订单的未知流水
  for (const flow of sortedFlows) {
    if (lockedFlowIds.has(flow.flowId)) continue;
    lockedFlowIds.add(flow.flowId);
    exceptions.push({
      exceptionType: EXC_UNKNOWN_FLOW,
      orderId: '',
      flowId: flow.flowId,
      customerName: flow.counterparty,
      orderDate: '',
      arrivalDate: flow.arrivalDate.iso,
      receivableCents: 0,
      receivedCents: flow.receivedCents,
      diffCents: flow.receivedCents,
      riskAmountCents: flow.receivedCents,
      rawSummary: flow.rawSummary,
      relatedFlowId: '',
      explanation: '',
      orderSourceRow: '',
      flowSourceRow: String(flow.sourceRow),
      confidence: ''
    });
  }

  // 汇总统计与试算平衡恒等式校验
  const totalOrders = sortedOrders.length;
  const totalFlows = sortedFlows.length;
  const matchedOrderCount = matches.reduce((sum, m) => sum + m.orderIds.length, 0);
  const matchedFlowCount = matches.length;
  const autoMatchRatePct = calcPercentOneDecimal(matchedOrderCount, totalOrders);

  const totalReceivableCents = sortedOrders.reduce((sum, o) => sum + o.receivableCents, 0);
  const totalReceivedCents = sortedFlows.reduce((sum, f) => sum + f.receivedCents, 0);
  const netDiffCents = totalReceivedCents - totalReceivableCents;

  const matchDiffSumCents = matches.reduce((sum, m) => sum + m.diffCents, 0);
  const excDiffSumCents = exceptions.reduce((sum, e) => sum + e.diffCents, 0);
  const reconciledDiffSumCents = matchDiffSumCents + excDiffSumCents;
  const balanceCheckErrorCents = netDiffCents - reconciledDiffSumCents;

  const matchTypeCounts = {};
  for (const m of matches) {
    matchTypeCounts[m.matchType] = (matchTypeCounts[m.matchType] || 0) + 1;
  }

  const exceptionTypeCounts = {};
  for (const e of exceptions) {
    exceptionTypeCounts[e.exceptionType] = (exceptionTypeCounts[e.exceptionType] || 0) + 1;
  }

  const exceptionRiskAmountCents = exceptions.reduce((sum, e) => sum + e.riskAmountCents, 0);
  const crossMonthCount = matches.filter((m) => m.isCrossMonth).length;

  return {
    config,
    matches,
    exceptions,
    summary: {
      totalOrders,
      totalFlows,
      matchedOrderCount,
      matchedFlowCount,
      autoMatchRatePct,
      exceptionCount: exceptions.length,
      exceptionRiskAmountCents,
      totalReceivableCents,
      totalReceivedCents,
      netDiffCents,
      reconciledDiffSumCents,
      balanceCheckErrorCents,
      crossMonthCount,
      matchTypeCounts,
      exceptionTypeCounts
    },
    aiModeLabel: '离线规则归因',
    aiNotice: '',
    aiDurationMs: 0,
    aiFallbackCount: 0
  };
}
