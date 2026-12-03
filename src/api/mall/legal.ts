import { request } from '@/utils/request'

export interface LegalDocument {
  id: string
  docType: 'SERVICE_AGREEMENT' | 'PRIVACY_POLICY' | 'ABOUT'
  scope: string
  shopId: string
  title: string
  content: string
  versionNo: string
  status: 'DRAFT' | 'PUBLISHED' | 'OFFLINE'
  effectiveTime?: string
  publishedTime?: string
  updateTime?: string
}

export interface LegalDocumentSaveRequest {
  id?: string
  docType: string
  title: string
  content: string
  versionNo: string
  effectiveTime?: string
}

export function listLegalDocuments(docType?: string) {
  return request<LegalDocument[]>({ url: '/admin/legalDocument/list', method: 'get', params: { docType } })
}

export function getLegalDocument(id: string) {
  return request<LegalDocument>({ url: '/admin/legalDocument/detail', method: 'get', params: { id } })
}

export function saveLegalDocument(data: LegalDocumentSaveRequest) {
  return request<LegalDocument>({ url: '/admin/legalDocument/save', method: 'post', data })
}

export function publishLegalDocument(id: string) {
  return request<void>({ url: '/admin/legalDocument/publish', method: 'post', params: { id } })
}

export function offlineLegalDocument(id: string) {
  return request<void>({ url: '/admin/legalDocument/offline', method: 'post', params: { id } })
}

export function deleteLegalDocument(id: string) {
  return request<void>({ url: '/admin/legalDocument/delete', method: 'post', params: { id } })
}