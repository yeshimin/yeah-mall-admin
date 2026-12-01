import { request } from '@/utils/request'
import { downloadByUrl, resolveApiUrl, saveDownload } from '@/utils/download'
import type { PageResponse } from '@/types/api'

export interface PlatformOrder {
  id: string
  mchId: string
  shopId: string
  shopName?: string
  orderNo: string
  status: string
  refundStatus: string
  finalAmount: number
  payAmount: number
  discountAmount: number
  receiverName?: string
  createTime?: string
  paySuccessTime?: string
  [key: string]: unknown
}

export function queryPlatformOrders(params: Record<string, unknown>) {
  return request<PageResponse<PlatformOrder>>({ url: '/admin/order/query', method: 'get', params })
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

export function normalizeOrderDateParams(params: Record<string, unknown>) {
  const normalized: Record<string, unknown> = { ...params }
  for (const field of ['createTime', 'paySuccessTime']) {
    const start = params[`${field}Start`] || params[`${field}[0]`]
    const end = params[`${field}End`] || params[`${field}[1]`]
    delete normalized[`${field}[0]`]
    delete normalized[`${field}[1]`]
    if (start) normalized[`${field}Start`] = DATE_ONLY.test(String(start)) ? `${start} 00:00:00` : start
    if (end) normalized[`${field}End`] = DATE_ONLY.test(String(end)) ? `${end} 23:59:59` : end
  }
  return normalized
}

function normalizedParams(params: Record<string, unknown>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(normalizeOrderDateParams(params))) {
    if (value === undefined || value === null || value === '' || key === 'current' || key === 'size' || key === 'conditions_') continue
    query.set(key, String(value))
  }
  return query
}

async function download(path: string, params: Record<string, unknown>, fallbackName: string) {
  const query = normalizedParams(params)
  const result = await downloadByUrl(`${resolveApiUrl(path)}?${query.toString()}`, fallbackName)
  saveDownload(result, fallbackName)
  return result
}

export function exportOrders(params: Record<string, unknown>) {
  return download('/mch/order/export', params, '商家订单对账.csv')
}

export function exportPlatformOrders(params: Record<string, unknown>) {
  return download('/admin/order/export', params, '平台订单对账.csv')
}

export function exportSettlements(params: Record<string, unknown>, platform = false) {
  return download(platform ? '/admin/settlement/export' : '/mch/settlement/export', params, '结算对账.csv')
}

export function exportDistributionCommissions(params: Record<string, unknown>, platform = false) {
  return download(platform ? '/admin/distribution/commissions/export' : '/mch/distribution/commissions/export', params, '分销佣金.csv')
}

export function exportDistributionPayouts(params: Record<string, unknown>, platform = false) {
  return download(platform ? '/admin/distribution/payouts/export' : '/mch/distribution/payouts/export', params, '分销打款.csv')
}
