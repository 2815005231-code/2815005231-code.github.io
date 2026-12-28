/**
 * ExcelJS 运行时按需加载器（兼容 Node.js 测试环境与 Vite 浏览器构建）。
 *
 * 为什么要单独封装一层？
 * - Node.js 直接 `import('exceljs')` 即可；
 * - 浏览器端按需懒加载预打包的 `exceljs/dist/exceljs.min.js`，
 *   避免把庞大的 Excel 引擎塞进首屏，也避免 Vite 缺少 Node stream polyfill 报错。
 */

let cachedExcelJS = null;

export async function getExcelJS() {
  if (cachedExcelJS) return cachedExcelJS;

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (isBrowser) {
    const mod = await import('exceljs/dist/exceljs.min.js');
    const resolved = mod?.default?.Workbook
      ? mod.default
      : mod?.Workbook
        ? mod
        : globalThis.ExcelJS;
    if (!resolved?.Workbook) {
      throw new Error('浏览器端 Excel 引擎加载失败，请刷新页面后重试。');
    }
    cachedExcelJS = resolved;
    return cachedExcelJS;
  }

  const mod = await import('exceljs');
  const resolved = mod?.default?.Workbook ? mod.default : mod;
  cachedExcelJS = resolved;
  return cachedExcelJS;
}
