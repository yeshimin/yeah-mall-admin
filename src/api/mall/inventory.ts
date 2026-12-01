import { request } from '@/utils/request'
import type { PageResponse } from '@/types/api'

export interface InventoryRow {
  id: string
  shopId: string
  spuId: string
  spuName?: string
  spuMainImage?: string
  skuId: string
  skuName?: string
  specCode?: string
  physical: number
  available: number
  locked: number
  warningThreshold: number
  status: 'normal' | 'warning' | 'out'
  updateTime?: string
}

export interface InventoryStats {
  skuCount: number
  physical: number
  available: number
  locked: number
  warningCount: number
  outCount: number
}

export interface InventoryLedgerRow {
  id: string
  poolType?: string
  poolSkuId?: string
  shopId: string
  shopName?: string
  spuId: string
  spuName?: string
  skuId: string
  skuName?: string
  specCode?: string
  bizType: string
  bizNo: string
  physicalBefore: number
  physicalAfter: number
  delta: number
  availableBefore: number
  availableAfter: number
  availableDelta: number
  lockedBefore: number
  lockedAfter: number
  lockedDelta: number
  operatorType?: string
  operatorName?: string
  remark?: string
  createTime?: string
}

export interface InventoryShopRow {
  shopId: string
  shopName?: string
  skuCount: number
  physical: number
  locked: number
  available: number
  warningCount: number
  outCount: number
  status: 'normal' | 'warning' | 'danger'
  updateTime?: string
}

export interface InventoryAdjustRequest {
  shopId: string
  skuId: string
  type: string
  quantity: number
  remark: string
  idempotentKey: string
}

export interface InventoryStocktakeRequest {
  shopId: string
  skuId: string
  actualPhysical: number
  remark: string
  idempotentKey: string
}

export function queryMerchantInventory(params: Record<string, unknown>) {
  return request<PageResponse<InventoryRow>>({ url: '/mch/inventory/query', method: 'get', params })
}

export function getMerchantInventoryStats(shopId: string) {
  return request<InventoryStats>({ url: '/mch/inventory/stats', method: 'get', params: { shopId } })
}

export function saveInventoryThreshold(shopId: string, warningThreshold: number) {
  return request<void>({ url: '/mch/inventory/warningThreshold', method: 'post', data: { shopId, warningThreshold } })
}

export function adjustMerchantInventory(data: InventoryAdjustRequest) {
  return request<void>({ url: '/mch/inventory/adjust', method: 'post', data })
}

export function stocktakeMerchantInventory(data: InventoryStocktakeRequest) {
  return request<void>({ url: '/mch/inventory/stocktake', method: 'post', data })
}

export function queryInventoryLedger(params: Record<string, unknown>) {
  return request<PageResponse<InventoryLedgerRow>>({ url: '/mch/inventory/ledger', method: 'get', params })
}

export function getInventoryLedgerDetail(shopId: string, id: string) {
  return request<InventoryLedgerRow>({ url: '/mch/inventory/ledger/detail', method: 'get', params: { shopId, id } })
}

export function queryPlatformInventoryShops(params: Record<string, unknown>) {
  return request<PageResponse<InventoryShopRow>>({ url: '/admin/inventory/shops', method: 'get', params })
}

export function queryPlatformInventoryLedger(params: Record<string, unknown>) {
  return request<PageResponse<InventoryLedgerRow>>({ url: '/admin/inventory/abnormal', method: 'get', params })
}

export function queryPlatformShopSkus(shopId: string, params: Record<string, unknown> = {}) {
  return request<PageResponse<InventoryRow>>({ url: '/admin/inventory/skus', method: 'get', params: { shopId, ...params } })
}

export function notifyShopInventory(shopId: string, remark: string) {
  return request<void>({ url: '/admin/inventory/notify', method: 'post', data: { shopId, remark } })
}
