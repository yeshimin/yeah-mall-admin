import { request } from '@/utils/request'
import type { PageResponse } from '@/types/api'

export interface CompensationLogRecord {
  id: string
  logType: string
  jobCode: string
  jobName: string
  runId?: string
  bizType?: string
  bizId?: string
  status: string
  message?: string
  errorType?: string
  errorDetail?: string
  costMs?: number
  alertStatus?: string
  alertTime?: string
  createTime?: string
}

export interface CompensationStats {
  todayTotal: number
  todaySuccess: number
  todayFailed: number
  todayAlertSent: number
  pendingAlerts: number
  last24hFailed: number
}

export interface CompensationJobOption {
  code: string
  name: string
}

export function queryCompensationLogs(params: Record<string, unknown>) {
  return request<PageResponse<CompensationLogRecord>>({
    url: '/admin/compensation/query',
    method: 'get',
    params,
  })
}

export function getCompensationStats() {
  return request<CompensationStats>({
    url: '/admin/compensation/stats',
    method: 'get',
  })
}

export function getCompensationJobOptions() {
  return request<CompensationJobOption[]>({
    url: '/admin/compensation/jobOptions',
    method: 'get',
  })
}

export function getCompensationLogDetail(id: string) {
  return request<CompensationLogRecord>({
    url: '/admin/compensation/detail',
    method: 'get',
    params: { id },
  })
}

export function sendCompensationTestAlert() {
  return request<void>({
    url: '/admin/compensation/testAlert',
    method: 'post',
  })
}
