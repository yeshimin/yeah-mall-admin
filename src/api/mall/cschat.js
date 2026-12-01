import request from '@/utils/request'
import { getCurrentShop } from '@/utils/shop'

// 查询会话列表
export function queryConversationList(params) {
  const shopId = getCurrentShop()?.id || '';
  return request({
    url: `/mch/csConversation/query`,
    method: 'get',
    params: {
      ...params,
      shopId
    }
  })
}

// 查询会话详情
export function getConversationDetail(id) {
  return request({
    url: `/mch/csConversation/crud/detail`,
    method: 'get',
    params: { id }
  })
}

// 删除会话
export function deleteConversations(ids) {
  return request({
    url: `/mch/csConversation/crud/delete`,
    method: 'post',
    data: ids
  })
}

// 查询会话消息
export function queryConversationMessages(params) {
  return request({
    url: `/mch/csConversation/messages`,
    method: 'get',
    params
  })
}

// 初始化会话并获取会话详情
export function initConversation(data) {
  return request({
    url: `/mch/csConversation/init`,
    method: 'post',
    data
  })
}

// 标记商家已读
export function markConversationRead(data) {
  return request({
    url: '/mch/csConversation/read',
    method: 'post',
    data,
    suppressErrorMessage: true
  })
}

// 查询会话双方在线状态
export function queryConversationPresence(conversationId) {
  return request({
    url: '/mch/csConversation/presence',
    method: 'get',
    params: { conversationId },
    suppressErrorMessage: true
  })
}

// 查询商家快捷回复
export function queryQuickReplyList(params = {}) {
  const shopId = getCurrentShop()?.id || ''
  return request({
    url: '/mch/csQuickReply/list',
    method: 'get',
    params: {
      ...params,
      shopId
    }
  })
}

// 新增商家快捷回复
export function saveQuickReply(data) {
  return request({
    url: '/mch/csQuickReply/save',
    method: 'post',
    data
  })
}

// 编辑商家快捷回复
export function updateQuickReply(data) {
  return request({
    url: '/mch/csQuickReply/update',
    method: 'post',
    data
  })
}

// 删除商家快捷回复
export function deleteQuickReplies(ids) {
  return request({
    url: '/mch/csQuickReply/delete',
    method: 'post',
    data: ids
  })
}

// 上传客服消息附件
export function uploadCsMessageFile(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request({
    url: `/mch/storage/upload`,
    method: 'post',
    data: formData
  })
}

// 发送客服消息
export function sendMessage(data) {
  return request({
    url: '/mch/csConversation/sendMessage',
    method: 'post',
    data,
    suppressErrorMessage: true
  })
}
