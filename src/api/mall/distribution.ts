import { request } from '@/utils/request'
import type { PageResponse } from '@/types/api'
import type { DistributionCommission, DistributionPayout } from './mchDistribution'

export interface DistributionMerchantRank {
  shopId: string
  shopName: string
  commissionAmount: number
  orderAmount: number
  promoterCount: number
  orderCount: number
}

export interface DistributionOverview {
  totalCommission: number
  pendingCommission: number
  availableCommission: number
  settledCommission: number
  merchantCount: number
  promoterCount: number
  inviteeCount: number
  orderCount: number
  orderAmount: number
  merchantRanks: DistributionMerchantRank[]
}

export function queryDistributionOverview(params: Record<string, unknown> = {}) {
  return request<DistributionOverview>({
    url: '/admin/distribution/overview',
    method: 'get',
    params,
  })
}

export function queryPlatformCommissions(params: Record<string, unknown>) {
  return request<PageResponse<DistributionCommission>>({
    url: '/admin/distribution/commissions',
    method: 'get',
    params,
  })
}

export function queryPlatformPayouts(params: Record<string, unknown>) {
  return request<PageResponse<DistributionPayout>>({
    url: '/admin/distribution/payouts',
    method: 'get',
    params,
  })
}
