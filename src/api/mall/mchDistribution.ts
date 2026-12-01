import { request } from '@/utils/request'
import type { PageResponse } from '@/types/api'

export interface DistributionConfig {
  id?: string
  mchId?: string
  shopId: string
  isEnabled: boolean
  levelCount: number
  level1Rate: number
  level2Rate: number
  productScope: number
  freezeDays: number
  minPayoutAmount: number
  applyAudit: boolean
  remark?: string
}

export interface DistributionPromoter {
  id: string
  memberId: string
  inviteCode: string
  status: string
  applyRemark?: string
  auditRemark?: string
  auditTime?: string
  createTime?: string
  memberNickname?: string
  memberAvatar?: string
  memberAccount?: string
  inviteeCount?: number
  orderAmount?: number
}

export interface DistributionRelation {
  id: string
  promoterMemberId: string
  inviteeMemberId: string
  bindSource: string
  bindTime?: string
  promoterNickname?: string
  inviteeNickname?: string
  inviteeAvatar?: string
  orderCount?: number
  orderAmount?: number
}

export interface DistributionProductRate {
  spuId: string
  spuName: string
  spuMainImage?: string
  level1Rate?: number | null
  level2Rate?: number | null
  isEnabled: boolean
  hasOverride: boolean
  defaultLevel1Rate: number
  defaultLevel2Rate: number
}

export interface DistributionCommission {
  id: string
  orderId: string
  orderItemId: string
  orderNo: string
  spuId: string
  skuId: string
  spuName?: string
  skuName?: string
  spuMainImage?: string
  promoterMemberId: string
  inviteeMemberId: string
  level: number
  commissionType: number
  baseAmount: number
  rate: number
  amount: number
  status: string
  availableTime?: string
  payoutId?: string
  settledTime?: string
  remark?: string
  createTime?: string
  promoterNickname?: string
  inviteeNickname?: string
}

export interface DistributionPayout {
  id: string
  promoterMemberId: string
  payoutNo: string
  amount: number
  commissionCount: number
  status: string
  payMethod: string
  transactionNo?: string
  proof?: string
  paidTime?: string
  remark?: string
  createTime?: string
  promoterNickname?: string
  promoterAvatar?: string
}

export interface DistributionPayoutGroup {
  promoterMemberId: string
  promoterNickname?: string
  promoterAvatar?: string
  amount: number
  commissionCount: number
}

export interface DistributionStats {
  promoterCount: number
  pendingPromoterCount: number
  inviteeCount: number
  orderCount: number
  orderAmount: number
  pendingCommission: number
  availableCommission: number
  settledCommission: number
  canceledCommission: number
}

export function getDistributionConfig(shopId: string) {
  return request<DistributionConfig>({
    url: '/mch/distribution/config',
    method: 'get',
    params: { shopId },
  })
}

export function saveDistributionConfig(data: DistributionConfig) {
  return request<DistributionConfig>({
    url: '/mch/distribution/config',
    method: 'post',
    data,
  })
}

export function queryDistributionPromoters(params: Record<string, unknown>) {
  return request<PageResponse<DistributionPromoter>>({
    url: '/mch/distribution/promoters',
    method: 'get',
    params,
  })
}

export function auditDistributionPromoter(data: {
  shopId: string
  id: string
  approved: boolean
  remark?: string
}) {
  return request<DistributionPromoter>({
    url: '/mch/distribution/promoters/audit',
    method: 'post',
    data,
  })
}

export function setDistributionPromoterStatus(data: {
  shopId: string
  id: string
  enabled: boolean
}) {
  return request<DistributionPromoter>({
    url: '/mch/distribution/promoters/status',
    method: 'post',
    data,
  })
}

export function queryDistributionRelations(params: Record<string, unknown>) {
  return request<PageResponse<DistributionRelation>>({
    url: '/mch/distribution/relations',
    method: 'get',
    params,
  })
}

export function queryDistributionProductRates(params: Record<string, unknown>) {
  return request<PageResponse<DistributionProductRate>>({
    url: '/mch/distribution/productRates',
    method: 'get',
    params,
  })
}

export function saveDistributionProductRate(data: {
  shopId: string
  spuId: string
  level1Rate: number | null
  level2Rate: number | null
  isEnabled: boolean
}) {
  return request<DistributionProductRate>({
    url: '/mch/distribution/productRates',
    method: 'post',
    data,
  })
}

export function deleteDistributionProductRate(shopId: string, spuId: string) {
  return request<void>({
    url: '/mch/distribution/productRates/delete',
    method: 'post',
    params: { shopId, spuId },
  })
}

export function queryDistributionCommissions(params: Record<string, unknown>) {
  return request<PageResponse<DistributionCommission>>({
    url: '/mch/distribution/commissions',
    method: 'get',
    params,
  })
}

export function getDistributionStats(shopId: string) {
  return request<DistributionStats>({
    url: '/mch/distribution/stats',
    method: 'get',
    params: { shopId },
  })
}

export function queryAvailableDistributionPayouts(shopId: string) {
  return request<DistributionPayoutGroup[]>({
    url: '/mch/distribution/payouts/available',
    method: 'get',
    params: { shopId },
  })
}

export function createDistributionPayout(data: {
  shopId: string
  promoterMemberId: string
  commissionIds?: string[]
  remark?: string
}) {
  return request<DistributionPayout>({
    url: '/mch/distribution/payouts',
    method: 'post',
    data,
  })
}

export function confirmDistributionPayout(data: {
  shopId: string
  id: string
  transactionNo?: string
  proof?: string
  remark?: string
}) {
  return request<void>({
    url: '/mch/distribution/payouts/confirm',
    method: 'post',
    data,
  })
}

export function cancelDistributionPayout(shopId: string, id: string) {
  return request<void>({
    url: '/mch/distribution/payouts/cancel',
    method: 'post',
    params: { shopId, id },
  })
}

export function queryDistributionPayouts(params: Record<string, unknown>) {
  return request<PageResponse<DistributionPayout>>({
    url: '/mch/distribution/payouts',
    method: 'get',
    params,
  })
}
