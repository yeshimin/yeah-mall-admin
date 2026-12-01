import type { ApiResponse, PageResponse } from '@/types/api'

export interface CsConversationRecord {
  id: string | number
  memberId: string | number
  memberNickname?: string
  memberAvatar?: string
  lastMessage?: string
  lastMessageTime?: string
  memberUnreadCount?: number
  mchUnreadCount?: number
  memberLastReadMessageId?: string | number
  mchLastReadMessageId?: string | number
}

export interface CsConversationInfo {
  id: string | number
  memberId: string | number
  memberNickname?: string
  memberAvatar?: string
  mchId: string | number
  mchNickname?: string
  mchAvatar?: string
  shopId: string | number
  shopName?: string
  shopLogo?: string
  memberUnreadCount?: number
  mchUnreadCount?: number
  memberLastReadMessageId?: string | number
  mchLastReadMessageId?: string | number
}

export interface CsMessageRecord {
  id: string | number
  clientMsgId?: string
  conversationId: string | number
  msgContent: string
  msgDirection: number
  msgType: number
  createTime: string
}

export interface CsQuickReplyRecord {
  id: string | number
  shopId?: string | number
  content: string
  sort: number
  status: number
}

export function queryConversationList(params: {
  current: number
  size: number
  keyword?: string
}): Promise<ApiResponse<PageResponse<CsConversationRecord>>>

export function getConversationDetail(id: string | number): Promise<ApiResponse<CsConversationInfo>>

export function deleteConversations(ids: Array<string | number>): Promise<ApiResponse<void>>

export function queryConversationMessages(params: {
  conversationId: string | number
  current: number
  size: number
}): Promise<ApiResponse<PageResponse<CsMessageRecord>>>

export function initConversation(data: {
  id: string | number
}): Promise<ApiResponse<CsConversationInfo>>

export function markConversationRead(data: {
  conversationId: string | number
  lastReadMessageId: string | number
}): Promise<ApiResponse<void>>

export function queryConversationPresence(conversationId: string | number): Promise<ApiResponse<{
  memberOnline?: boolean
  mchOnline?: boolean
}>>

export function queryQuickReplyList(params?: {
  status?: number
}): Promise<ApiResponse<CsQuickReplyRecord[]>>

export function saveQuickReply(data: {
  shopId: string | number
  content: string
  sort: number
  status: number
}): Promise<ApiResponse<CsQuickReplyRecord>>

export function updateQuickReply(data: {
  id: string | number
  shopId: string | number
  content: string
  sort: number
  status: number
}): Promise<ApiResponse<CsQuickReplyRecord>>

export function deleteQuickReplies(ids: Array<string | number>): Promise<ApiResponse<void>>

export function uploadCsMessageFile(file: File): Promise<ApiResponse<{
  fileKey: string
}>>

export function sendMessage(data: unknown): Promise<ApiResponse<void>>
