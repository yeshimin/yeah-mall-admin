import request from '@/utils/request'

export interface MemberLevel {
  id?: string | number
  name: string
  minGrowth: number
  isEnabled: boolean
  sort: number
  remark?: string
}

export interface GrowthAdjustParams {
  memberId: string | number
  changeGrowth: number
  remark?: string
}

export const queryMembers = (params: Record<string, unknown>) =>
  request({ url: '/admin/member/query', method: 'get', params })

export const getMemberLevelList = () =>
  request<MemberLevel[]>({ url: '/admin/member/level/list', method: 'get' })

export const saveMemberLevel = (data: MemberLevel) =>
  request({ url: '/admin/member/level/save', method: 'post', data })

export const updateMemberLevel = (data: MemberLevel) =>
  request({ url: '/admin/member/level/update', method: 'post', data })

export const deleteMemberLevel = (id: string | number) =>
  request({ url: '/admin/member/level/delete', method: 'post', params: { id } })

export const adjustMemberGrowth = (params: GrowthAdjustParams) =>
  request({ url: '/admin/member/growth/adjust', method: 'post', params })
