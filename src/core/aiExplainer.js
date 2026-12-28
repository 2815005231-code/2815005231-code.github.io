/**
 * 第三层：双模式 AI 异常归因模块。
 *
 * 设计原则：
 * - 大模型只接收规则层筛选出的少数异常（60 笔账单通常仅 5 笔进入 AI，节省约 91.7% Token）；
 * - 默认零成本“离线规则归因模式”，面试官点开即用、绝不报错；
 * - 可选填写自有 API Key 调用 Gemini Interactions API 或 OpenAI 兼容接口；
 *   Key 仅存当前内存状态，绝不写入浏览器本地存储；
 * - 任何超时、CORS、鉴权失败均自动逐条优雅回退离线归因，不影响试算平衡。
 */

import { formatCents } from './money.js';
import {
  EXC_AMOUNT_MISMATCH,
  EXC_CANCELLED_PAID,
  EXC_DUPLICATE,
  EXC_UNKNOWN_FLOW,
  EXC_UNPAID
} from './reconciler.js';

export function inferOfflineConfidence(exc) {
  if (exc.exceptionType === EXC_CANCELLED_PAID) return '高';
  if (exc.exceptionType === EXC_DUPLICATE) {
    return exc.orderId && exc.relatedFlowId ? '高' : '中';
  }
  if (exc.exceptionType === EXC_AMOUNT_MISMATCH) return '高';
  if (exc.exceptionType === EXC_UNPAID) return '中';
  if (exc.exceptionType === EXC_UNKNOWN_FLOW) return '中';
  return '低';
}

export function buildOfflineExplanation(exc) {
  const summaryTip = exc.rawSummary?.trim() ? `（银行摘要：${exc.rawSummary.trim()}）` : '';

  if (exc.exceptionType === EXC_CANCELLED_PAID) {
    return (
      `【疑似原因】订单 ${exc.orderId} 在业务系统中已标记为“已取消”，但银行仍收到客户「${exc.customerName}」转入的 ` +
      `${formatCents(exc.receivedCents, { withComma: false })} 元${summaryTip}，` +
      '可能是客户取消订单前已发起转账、或业务与财务状态未同步。' +
      '【核查建议】高风险！立即向业务确认该单是否确实已取消且未发货；' +
      '若已取消请走原路退款流程并保留回单，切勿直接做收入确认。'
    );
  }

  if (exc.exceptionType === EXC_DUPLICATE) {
    const ref = exc.relatedFlowId ? `（原已核销流水：${exc.relatedFlowId}）` : '';
    return (
      `【疑似原因】流水 ${exc.flowId} 与订单 ${exc.orderId || '同日同金额记录'} 重复入账${ref}，` +
      `金额 ${formatCents(exc.receivedCents, { withComma: false })} 元${summaryTip}，` +
      '常见于客户误操作重复打款、或银行导入文件包含重复流水。' +
      '【核查建议】先核对网银真实到账明细确认是否确实收到两笔钱；' +
      '若重复收款联系客户确认退回或抵扣下笔货款，若是导表重复请剔除后重跑。'
    );
  }

  if (exc.exceptionType === EXC_AMOUNT_MISMATCH) {
    return (
      `【疑似原因】订单 ${exc.orderId} 应收 ${formatCents(exc.receivableCents, { withComma: false })} 元，` +
      `实收 ${formatCents(exc.receivedCents, { withComma: false })} 元，` +
      `差额 ${formatCents(exc.diffCents, { withComma: false })} 元${summaryTip}，` +
      '已超出常规手续费容差范围，疑似发生部分退款、售后折让或客户少付/多付。' +
      '【核查建议】向业务/客服核实是否有部分退货、红冲发票或折扣协议，' +
      '确认无误后再走部分核销或补款/退款单据。'
    );
  }

  if (exc.exceptionType === EXC_UNPAID) {
    return (
      `【疑似原因】订单 ${exc.orderId}（客户：${exc.customerName}，应收 ` +
      `${formatCents(exc.receivableCents, { withComma: false })} 元，下单日 ${exc.orderDate}）` +
      '在当前账期内未匹配到任何收款流水，可能是客户账期未到、打款延期、或汇款时未写单号且金额有差异。' +
      '【核查建议】先查“无对应订单的未知流水”里是否有疑似款项，再按合同账期向客户催收或核对挂账。'
    );
  }

  if (exc.exceptionType === EXC_UNKNOWN_FLOW) {
    return (
      `【疑似原因】收到一笔 ${formatCents(exc.receivedCents, { withComma: false })} 元的银行流水（${exc.flowId}，` +
      `付款方：${exc.customerName}）${summaryTip}，但无法对应任何订单号、户名或金额。` +
      '可能是个人/第三方代付、预付款、或非货款类收入（如押金、利息）。' +
      '【核查建议】联系出纳核实银行电子回单附言，向业务确认归属客户及用途后再补录挂账。'
    );
  }

  return '【疑似原因】待进一步人工排查。【核查建议】请结合银行回单与业务单据复核。';
}

export function extractConfidenceAndText(rawText, defaultConf) {
  const text = String(rawText || '').trim();
  const match = text.match(/【置信度】\s*[:：]?\s*(高|中|低)/);
  if (match) {
    const conf = match[1];
    const cleaned = text.replace(/【置信度】\s*[:：]?\s*(?:高|中|低)\s*[；;。,\n]?/, '').trim();
    return { confidence: conf, text: cleaned || text };
  }
  return { confidence: defaultConf, text };
}

function buildPrompt(exc) {
  return (
    '你是一位资深财务对账专员。规则引擎已经用精确代码算完所有金额并认定以下异常，' +
    '严禁你重新计算或改动任何数字。请仅根据已知事实和原始银行摘要，用简洁的中文输出：' +
    '【置信度】高/中/低；【疑似原因】一句话；【核查建议】一句话（不超过 130 字）。\n\n' +
    `- 异常类型：${exc.exceptionType}\n` +
    `- 订单号：${exc.orderId || '无'}\n` +
    `- 流水号：${exc.flowId || '无'}\n` +
    `- 关联已核销流水：${exc.relatedFlowId || '无'}\n` +
    `- 客户/对方户名：${exc.customerName}\n` +
    `- 下单日期：${exc.orderDate || '无'}\n` +
    `- 到账日期：${exc.arrivalDate || '无'}\n` +
    `- 应收金额：${formatCents(exc.receivableCents, { withComma: false })} 元\n` +
    `- 实收金额：${formatCents(exc.receivedCents, { withComma: false })} 元\n` +
    `- 差额（实收-应收）：${formatCents(exc.diffCents, { withComma: false })} 元\n` +
    `- 原始银行摘要：${exc.rawSummary || '无'}`
  );
}

async function fetchWithTimeout(fetchImpl, url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAICompatible(prompt, cfg, fetchImpl) {
  const baseUrl = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const url = `${baseUrl}/chat/completions`;
  const resp = await fetchWithTimeout(
    fetchImpl,
    url,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey.trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: (cfg.model || 'gpt-4o-mini').trim(),
        messages: [
          { role: 'system', content: '你是严谨的企业财务对账助手，严禁自行算账。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.2
      })
    },
    cfg.timeoutMs || 15000
  );
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} ${resp.statusText || '请求失败'}`);
  }
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('接口返回空内容');
  return content;
}

async function callGemini(prompt, cfg, fetchImpl) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const resp = await fetchWithTimeout(
    fetchImpl,
    url,
    {
      method: 'POST',
      headers: {
        'x-goog-api-key': cfg.apiKey.trim(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: (cfg.model || 'gemini-3.6-flash').trim(),
        input: { parts: [{ text: prompt }] }
      })
    },
    cfg.timeoutMs || 15000
  );
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} ${resp.statusText || '请求失败'}`);
  }
  const data = await resp.json();
  const texts = [];
  for (const step of data?.steps || []) {
    if (step?.type === 'model_output') {
      for (const part of step?.content || []) {
        if (part?.type === 'text' && part?.text) texts.push(part.text.trim());
      }
    }
  }
  if (texts.length === 0 && typeof data?.output_text === 'string' && data.output_text.trim()) {
    texts.push(data.output_text.trim());
  }
  const output = texts.join('\n').trim();
  if (!output) throw new Error('Gemini 接口未返回可解析的文本内容');
  return output;
}

export async function explainExceptions(
  result,
  aiConfig = {},
  { fetchImpl = globalThis.fetch } = {}
) {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const cfg = {
    enabled: false,
    simulateFailure: false,
    provider: 'gemini',
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gemini-3.6-flash',
    timeoutMs: 15000,
    ...aiConfig
  };

  if (!result.exceptions || result.exceptions.length === 0) {
    result.aiModeLabel = '离线规则归因';
    result.aiNotice = '本次无异常记录，无需归因。';
    result.aiFallbackCount = 0;
    result.aiDurationMs = 0;
    return result;
  }

  // 演示模式：主动注入在线 API 故障，现场验证 0 崩溃自动回退兜底
  if (cfg.simulateFailure) {
    for (const exc of result.exceptions) {
      exc.confidence = inferOfflineConfidence(exc);
      exc.explanation = `${buildOfflineExplanation(exc)}（演示回退：模拟在线 API 401/超时，已无缝降级至离线规则）`;
    }
    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    result.aiModeLabel = `模拟故障回退（${result.exceptions.length}/${result.exceptions.length} 降级）`;
    result.aiNotice =
      '已模拟在线大模型接口返回 HTTP 401 / 超时异常：系统零崩溃，已自动无缝回退至离线规则归因，试算平衡误差仍保持 0.00 元。';
    result.aiFallbackCount = result.exceptions.length;
    result.aiDurationMs = Math.max(0, Math.round((end - start) * 10) / 10);
    return result;
  }

  const useOnline = cfg.enabled && Boolean(cfg.apiKey && cfg.apiKey.trim());
  if (!useOnline) {
    for (const exc of result.exceptions) {
      exc.confidence = inferOfflineConfidence(exc);
      exc.explanation = buildOfflineExplanation(exc);
    }
    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    result.aiModeLabel = '离线规则归因';
    result.aiNotice = cfg.enabled
      ? '未填写 API Key，已自动使用零成本离线规则归因模式。'
      : '';
    result.aiFallbackCount = 0;
    result.aiDurationMs = Math.max(0, Math.round((end - start) * 10) / 10);
    return result;
  }

  let onlineOk = 0;
  let fallbackCount = 0;
  let lastError = '';

  for (const exc of result.exceptions) {
    const defaultConf = inferOfflineConfidence(exc);
    const prompt = buildPrompt(exc);
    try {
      const rawReply =
        cfg.provider === 'gemini'
          ? await callGemini(prompt, cfg, fetchImpl)
          : await callOpenAICompatible(prompt, cfg, fetchImpl);
      const parsed = extractConfidenceAndText(rawReply, defaultConf);
      exc.confidence = parsed.confidence;
      exc.explanation = parsed.text;
      onlineOk += 1;
    } catch (err) {
      fallbackCount += 1;
      lastError = err?.name === 'AbortError' ? '请求超时（15 秒）' : err?.message || String(err);
      exc.confidence = defaultConf;
      exc.explanation = `${buildOfflineExplanation(exc)}（在线 AI 失败，已自动回退离线归因）`;
    }
  }

  const providerName = cfg.provider === 'gemini' ? 'Gemini API' : 'OpenAI 兼容 API';
  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  result.aiDurationMs = Math.max(0, Math.round((end - start) * 10) / 10);
  result.aiFallbackCount = fallbackCount;

  if (fallbackCount === 0) {
    result.aiModeLabel = `在线 AI 归因（${providerName}）`;
    result.aiNotice = `已使用 ${providerName} 完成 ${onlineOk} 条异常的自然语言归因。`;
  } else {
    result.aiModeLabel = `混合归因（成功 ${onlineOk} / 回退 ${fallbackCount}）`;
    result.aiNotice = `部分在线请求失败（可能是跨域 CORS、Key 无效或网络超时），已自动回退离线规则归因，不影响对账结果。诊断：${lastError}`;
  }
  return result;
}
