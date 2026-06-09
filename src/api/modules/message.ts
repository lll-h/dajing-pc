import type { PageResult } from '@/types/api'
import type { MessageItem, MessageQuery, MessageStats } from '@/types/business'
import { createEmptyPageResult, resolveEmptyValue, toRecord } from '@/api/helper'
import { MessageReadStatus, MessageType } from '@/enum/status'
import { formatDateTime } from '@/utils/date'

function normalizeReadStatus(value: unknown): MessageReadStatus {
  const text = String(value ?? '').trim().toUpperCase()
  if (['1', 'READ', MessageReadStatus.Read.toUpperCase()].includes(text)) return MessageReadStatus.Read
  return MessageReadStatus.Unread
}

function normalizeMessageType(value: unknown): MessageType {
  const text = String(value ?? '').trim().toUpperCase()
  if (text.includes('DEMAND') || text.includes('BID')) return MessageType.Demand
  if (text.includes('CONSULT')) return MessageType.Consult
  if (text.includes('ORDER')) return MessageType.Order
  return MessageType.System
}

function normalizeMessageCategory(value: unknown): MessageItem['category'] {
  const text = String(value ?? '').trim().toUpperCase()
  if (text.includes('AUDIT')) return 'audit'
  if (text.includes('ORDER')) return 'order'
  if (text.includes('ALERT') || text.includes('WARN')) return 'alert'
  return 'other'
}

function normalizeMessage(raw: unknown): MessageItem {
  const source = toRecord(raw)
  const typeSource = source.noticeType || source.notice_type || source.type || source.category
  return {
    id: String(source.id || source.notificationId || ''),
    title: String(source.title || ''),
    type: normalizeMessageType(typeSource),
    category: normalizeMessageCategory(typeSource),
    priority: String(source.priority || '').toLowerCase() as MessageItem['priority'],
    readStatus: normalizeReadStatus(source.readStatus || source.read_status),
    content: String(source.content || ''),
    createdAt: formatDateTime(source.createTime || source.createdAt, { fallback: '' }),
  }
}

export function getMessageList(params?: MessageQuery): Promise<PageResult<MessageItem>> {
  return Promise.resolve(createEmptyPageResult<MessageItem>(params, 10))
}

export function getMessageStats(): Promise<MessageStats> {
  return Promise.resolve({
    total: 0,
    unread: 0,
    system: 0,
    demand: 0,
    consult: 0,
    order: 0,
    audit: 0,
    orderNotice: 0,
    alert: 0,
  })
}

export function getMessageDetail(id: string): Promise<MessageItem> {
  return resolveEmptyValue<MessageItem>({
    id,
    title: '',
    type: MessageType.System,
    readStatus: MessageReadStatus.Unread,
    content: '',
    createdAt: '',
  })
}

export function readMessage(id: string): Promise<boolean> {
  return resolveEmptyValue(Boolean(id))
}

export const markMessageRead = readMessage

export function readAllMessages(): Promise<boolean> {
  return resolveEmptyValue(true)
}

export function deleteMessage(id: string): Promise<boolean> {
  return resolveEmptyValue(true)
}
