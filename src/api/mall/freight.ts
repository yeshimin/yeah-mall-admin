import { request } from '@/utils/request'

export interface FreightRegion {
  provinceCode: string
  provinceName: string
  fee: number
  freeThreshold?: number | null
}

export interface FreightTemplate {
  id: string
  shopId: string
  name: string
  defaultFee: number
  freeThreshold: number
  isDefault: boolean
  isEnabled: boolean
  regions: FreightRegion[]
}

export interface FreightTemplateSaveRequest {
  id?: string
  shopId: string
  name: string
  defaultFee: number
  freeThreshold: number
  isDefault?: boolean
  isEnabled?: boolean
  regions: FreightRegion[]
}

export function queryFreightTemplates(shopId: string) {
  return request<FreightTemplate[]>({ url: '/mch/freightTemplate/list', method: 'get', params: { shopId } })
}

export function saveFreightTemplate(data: FreightTemplateSaveRequest) {
  return request<FreightTemplate>({ url: '/mch/freightTemplate/save', method: 'post', data })
}

export function setDefaultFreightTemplate(shopId: string, id: string) {
  return request<void>({ url: '/mch/freightTemplate/setDefault', method: 'post', params: { shopId, id } })
}

export function deleteFreightTemplate(shopId: string, id: string) {
  return request<void>({ url: '/mch/freightTemplate/delete', method: 'post', params: { shopId, id } })
}