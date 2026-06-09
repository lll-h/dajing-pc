import {
  createClientPageResult,
  createEmptyPageResult,
  normalizePageResult,
  toRecord,
} from '@/api/helper'
import type { PageResult } from '@/types/api'
import type {
  EnterpriseAuditQuery,
  OperatorEnterpriseServiceDetail,
  OperatorEnterpriseServiceItem,
  OperatorEnterpriseServiceQuery,
  ServiceForm,
  ServiceItem,
  ServiceQuery,
} from '@/types/business'
import { ServiceShelfStatus, ServiceType } from '@/enum/status'
import { formatDateTime } from '@/utils/date'
import { http } from '@/utils/request'

import { getEnterpriseAuditDetail, getEnterpriseAuditList } from './enterprise'

const DEFAULT_SERVICE_PAGE_SIZE = 10
const SERVICE_FETCH_SIZE = 200
const INSTITUTION_LOOKUP_PAGE_SIZE = 100
const INSTITUTION_LOOKUP_TIMEOUT = Number(import.meta.env.VITE_INSTITUTION_LIST_TIMEOUT || 4500)
const DEFAULT_SERVICE_PRICE = 0.01
const DEFAULT_SERVICE_CYCLE_DAYS = 7
const SERVICE_API_PREFIX = '/api/base/institution/service'

type InstitutionSummary = {
  id: string
  enterpriseId: string
  name: string
}

type ServiceSavePayload = ServiceForm & {
  id?: string
  enterpriseId?: string
  enterpriseName?: string
  institutionId?: string
}

type ServiceOwnerLookup = {
  id: string
  enterpriseId?: string
  institutionName?: string
  name?: string
}

const allServiceRequests = new Map<string, Promise<ServiceItem[]>>()

function toOptionalNumber(value: unknown) {
  if (value === undefined || value === null || value === '') return undefined
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : undefined
}

function buildEmptyServiceQuery(params?: ServiceQuery): ServiceQuery {
  return {
    pageNum: Number(params?.pageNum || 1),
    pageSize: Number(params?.pageSize || DEFAULT_SERVICE_PAGE_SIZE),
    keyword: String(params?.keyword || ''),
    scope: params?.scope || 'self',
    serviceType: params?.serviceType || '',
    status: params?.status || '',
  }
}

function buildOperatorEnterpriseQuery(
  params?: OperatorEnterpriseServiceQuery,
): EnterpriseAuditQuery {
  return {
    pageNum: Number(params?.pageNum || 1),
    pageSize: Number(params?.pageSize || DEFAULT_SERVICE_PAGE_SIZE),
    keyword: String(params?.keyword || ''),
    status: params?.status || '',
    serviceType: params?.serviceType || '',
  }
}

function normalizeServiceStatus(value: unknown): ServiceShelfStatus {
  const text = String(value ?? '').trim().toUpperCase()
  if (['1', 'ENABLED', 'ENABLE', ServiceShelfStatus.Enabled.toUpperCase()].includes(text)) {
    return ServiceShelfStatus.Enabled
  }
  if (['2', 'REVIEWING', 'AUDITING', ServiceShelfStatus.Reviewing.toUpperCase()].includes(text)) {
    return ServiceShelfStatus.Reviewing
  }
  return ServiceShelfStatus.Disabled
}

function serializeServiceStatus(value?: ServiceQuery['status']) {
  if (value === ServiceShelfStatus.Enabled) return 1
  if (value === ServiceShelfStatus.Disabled) return 0
  if (value === ServiceShelfStatus.Reviewing) return 2
  return undefined
}

function normalizeServiceType(value?: unknown): ServiceType {
  const text = String(value ?? '').trim()
  const upper = text.toUpperCase()
  const map: Record<string, ServiceType> = {
    INSPECTION: ServiceType.Inspection,
    CALIBRATION: ServiceType.Metrology,
    METROLOGY: ServiceType.Metrology,
    CERTIFICATION: ServiceType.Certification,
    STANDARDIZATION: ServiceType.Standard,
    STANDARD: ServiceType.Standard,
    QUALITY_DIAGNOSIS: ServiceType.Diagnosis,
    DIAGNOSIS: ServiceType.Diagnosis,
    QUALITY_TRAINING: ServiceType.Training,
    TRAINING: ServiceType.Training,
  }
  if (map[upper]) return map[upper]
  if (Object.values(ServiceType).includes(text as ServiceType)) return text as ServiceType
  return ServiceType.Inspection
}

function formatServicePrice(value?: number) {
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) return ''
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')
}

function isCycleNegotiable(source: Record<string, unknown>) {
  const cycleDays = Number(source.cycleDays)
  const text = String(source.priceText || source.cycleText || source.serviceCycle || '')
  return (
    source.cycleNegotiable === true ||
    Number(source.cycleNegotiable) === 1 ||
    (Number.isFinite(cycleDays) && cycleDays <= 0) ||
    /面议|商议/.test(text)
  )
}

function buildServicePriceText(source: Record<string, unknown>) {
  const price = Number(source.price)
  const cycleDays = Number(source.cycleDays)
  const urgentSupported = Number(source.supportUrgent) === 1 || source.supportUrgent === true
  const urgentExtraFee = Number(source.urgentExtraFee)
  const cycleNegotiable = isCycleNegotiable(source)

  const segments = [
    Number.isFinite(price) ? formatServicePrice(price) : '',
    cycleNegotiable
      ? '周期面议'
      : Number.isFinite(cycleDays) && cycleDays > 0
        ? `${cycleDays}天`
        : '',
    urgentSupported
      ? Number.isFinite(urgentExtraFee) && urgentExtraFee > 0
        ? `加急 +${formatServicePrice(urgentExtraFee)}`
        : '支持加急'
      : '',
  ].filter(Boolean)

  return segments.join(' / ')
}

function normalizeInstitutionSummary(raw: unknown): InstitutionSummary {
  const source = toRecord(raw)

  return {
    id: String(source.id || source.institutionId || ''),
    enterpriseId: String(source.enterpriseId || ''),
    name: String(source.name || source.institutionName || source.enterpriseName || ''),
  }
}

function normalizeMediaList(raw: unknown) {
  return Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).list)
      ? ((raw as Record<string, unknown>).list as unknown[])
      : []
}

function normalizeServiceItem(raw: unknown): ServiceItem {
  const source = toRecord(raw)
  const price = Number(source.price)
  const cycleDays = Number(source.cycleDays)
  const cycleNegotiable = isCycleNegotiable(source)
  const urgentExtraFee = Number(source.urgentExtraFee)
  const sort = Number(source.sort)
  const viewCount = Number(source.viewCount)
  const orderCount = Number(source.orderCount)
  const inspectionItemId = String(source.inspectionItemId || source.serviceCode || '')
  const mediaList = normalizeMediaList(source.mediaList) as Record<string, unknown>[]
  const mediaByType = (type: string) =>
    mediaList
      .filter((item) => String(item.mediaType || item.type || '').toUpperCase() === type)
      .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
  const coverMedia = mediaByType('COVER')[0]
  const videoMedia = mediaByType('VIDEO')[0]
  const galleryUrls = mediaByType('GALLERY')
    .map((item) => String(item.mediaUrl || item.url || ''))
    .filter(Boolean)

  return {
    id: String(source.id || ''),
    institutionId: String(source.institutionId || ''),
    enterpriseId: String(source.enterpriseId || ''),
    enterpriseName: String(source.enterpriseName || source.institutionName || ''),
    inspectionItemId: inspectionItemId || undefined,
    serviceCode: inspectionItemId || undefined,
    serviceName: String(source.serviceName || source.name || ''),
    serviceType: normalizeServiceType(source.serviceType),
    categoryCode: String(source.categoryCode || source.category || ''),
    categoryName: String(source.categoryName || source.category || ''),
    specification: String(source.specification || source.defaultStd || source.sampleType || ''),
    sampleType: String(source.sampleType || ''),
    defaultStd: String(source.defaultStd || ''),
    targetCustomer: String(source.targetCustomer || source.sampleType || ''),
    priceText: source.priceText ? String(source.priceText) : buildServicePriceText(source),
    status: normalizeServiceStatus(source.status),
    updatedAt: formatDateTime(source.updateTime || source.updatedAt || source.createTime, {
      fallback: '',
    }),
    description: String(source.description || source.detailContent || ''),
    price: Number.isFinite(price) ? price : undefined,
    cycleDays: !cycleNegotiable && Number.isFinite(cycleDays) && cycleDays > 0 ? cycleDays : undefined,
    cycleNegotiable,
    supportCma: Number(source.supportCma) === 1 || source.supportCma === true,
    supportCnas: Number(source.supportCnas) === 1 || source.supportCnas === true,
    supportUrgent: Number(source.supportUrgent) === 1 || source.supportUrgent === true,
    urgentExtraFee:
      Number.isFinite(urgentExtraFee) && urgentExtraFee >= 0 ? urgentExtraFee : undefined,
    coverUrl: String(source.coverUrl || coverMedia?.mediaUrl || coverMedia?.url || ''),
    sampleMailingAddress: String(source.sampleMailingAddress || source.sampleAddress || ''),
    serviceRequirement: String(source.serviceRequirement || source.requirement || ''),
    videoUrl: String(source.videoUrl || videoMedia?.mediaUrl || videoMedia?.url || ''),
    imageUrls: galleryUrls.length
      ? galleryUrls
      : Array.isArray(source.imageUrls)
        ? source.imageUrls.map(String).filter(Boolean)
        : String(source.imageUrls || source.images || '')
            .split(/[,\n]+/)
            .map((item) => item.trim())
            .filter(Boolean),
    sort: Number.isFinite(sort) ? sort : undefined,
    viewCount: Number.isFinite(viewCount) ? viewCount : undefined,
    orderCount: Number.isFinite(orderCount) ? orderCount : undefined,
  }
}

function matchServiceKeyword(item: ServiceItem, keyword: string) {
  if (!keyword.trim()) return true

  const text = keyword.trim().toLowerCase()
  const fields = [
    item.serviceCode,
    item.inspectionItemId,
    item.serviceName,
    item.categoryCode,
    item.categoryName,
    item.specification,
    item.description,
    item.defaultStd,
    item.sampleType,
    item.priceText,
  ]

  return fields.some((value) => String(value || '').toLowerCase().includes(text))
}

function isSameOperatorServiceOwner(
  item: ServiceItem,
  params?: { enterpriseId?: string; enterpriseName?: string; institutionId?: string },
) {
  if (!params?.enterpriseId && !params?.enterpriseName && !params?.institutionId) return true

  return Boolean(
    (params.enterpriseId && item.enterpriseId === params.enterpriseId) ||
      (params.enterpriseName && item.enterpriseName === params.enterpriseName) ||
      (params.institutionId && item.institutionId === params.institutionId),
  )
}

function filterServiceItems(
  items: ServiceItem[],
  params?: ServiceQuery & { enterpriseId?: string; enterpriseName?: string; institutionId?: string },
) {
  if (!params) return items

  return items.filter((item) => {
    if (!isSameOperatorServiceOwner(item, params)) return false
    if (params.status && item.status !== params.status) return false
    if (params.serviceType && item.serviceType !== params.serviceType) return false
    if (!matchServiceKeyword(item, String(params.keyword || ''))) return false
    return true
  })
}

function normalizeOperatorEnterpriseServiceItem(
  source: Awaited<ReturnType<typeof getEnterpriseAuditList>>['list'][number],
): OperatorEnterpriseServiceItem {
  return {
    id: source.id,
    enterpriseId: source.id,
    enterpriseName: source.enterpriseName,
    socialCreditCode: source.socialCreditCode,
    contactName: source.contactName,
    contactPhone: source.contactPhone,
    enterpriseType: source.enterpriseType,
    serviceTypes: source.serviceTypes,
    status: source.status,
    submitTime: source.submitTime,
    serviceTotal: null,
    enabledServiceCount: null,
    disabledServiceCount: null,
    latestServiceUpdate: undefined,
  }
}

function parseServicePrice(value?: string) {
  const matched = String(value || '').match(/\d+(?:\.\d+)?/)
  const price = matched ? Number(matched[0]) : NaN
  if (Number.isFinite(price) && price > 0) return price
  return DEFAULT_SERVICE_PRICE
}

function parseServiceCycleDays(value?: string) {
  const matched = String(value || '').match(/(\d+)\s*天/)
  const days = matched ? Number(matched[1]) : NaN
  if (Number.isFinite(days) && days > 0) return days
  return DEFAULT_SERVICE_CYCLE_DAYS
}

function buildServiceMediaList(payload: Pick<ServiceSavePayload, 'coverUrl' | 'videoUrl' | 'imageUrls'>) {
  return [
    payload.coverUrl
      ? {
          mediaType: 'COVER',
          mediaUrl: payload.coverUrl,
          sort: 0,
          isPrimary: true,
        }
      : null,
    payload.videoUrl
      ? {
          mediaType: 'VIDEO',
          mediaUrl: payload.videoUrl,
          sort: 1,
          isPrimary: false,
        }
      : null,
    ...(payload.imageUrls || []).filter(Boolean).map((url, index) => ({
      mediaType: 'GALLERY',
      mediaUrl: url,
      sort: index + 2,
      isPrimary: false,
    })),
  ].filter(Boolean)
}

function buildServicePayload(payload: ServiceSavePayload) {
  const rawCode = String(payload.inspectionItemId || payload.serviceCode || '').trim()
  const inspectionItemId = toOptionalNumber(rawCode)
  const price =
    typeof payload.price === 'number' && Number.isFinite(payload.price) && payload.price > 0
      ? payload.price
      : parseServicePrice(payload.priceText)
  const cycleNegotiable = Boolean(payload.cycleNegotiable)
  const cycleDays =
    cycleNegotiable
      ? 0
      : typeof payload.cycleDays === 'number' &&
          Number.isFinite(payload.cycleDays) &&
          payload.cycleDays > 0
        ? payload.cycleDays
        : parseServiceCycleDays(payload.priceText)

  return {
    serviceName: payload.serviceName,
    category: payload.categoryCode || payload.categoryName || undefined,
    categoryCode: payload.categoryCode || undefined,
    categoryName: payload.categoryName || undefined,
    sampleType: payload.sampleType || payload.targetCustomer || undefined,
    defaultStd: payload.defaultStd || payload.specification || undefined,
    price,
    priceText: buildServicePriceText({
      ...payload,
      cycleDays,
      cycleNegotiable,
    }),
    cycleDays,
    cycleNegotiable: cycleNegotiable ? 1 : 0,
    supportCma: payload.supportCma ? 1 : 0,
    supportCnas: payload.supportCnas ? 1 : 0,
    supportUrgent: payload.supportUrgent ? 1 : 0,
    urgentExtraFee:
      payload.supportUrgent && typeof payload.urgentExtraFee === 'number'
        ? payload.urgentExtraFee
        : undefined,
    description: payload.description || undefined,
    detailContent: payload.description || undefined,
    coverUrl: payload.coverUrl || undefined,
    sampleMailingAddress: payload.sampleMailingAddress || undefined,
    serviceRequirement: payload.serviceRequirement || undefined,
    videoUrl: payload.videoUrl || undefined,
    imageUrls: payload.imageUrls?.filter(Boolean),
    mediaList: buildServiceMediaList(payload),
    inspectionItemId,
    enterpriseId: toOptionalNumber(payload.enterpriseId),
    institutionId: toOptionalNumber(payload.institutionId),
    sort: typeof payload.sort === 'number' ? payload.sort : 0,
  }
}

function mergeServiceMedia(item: ServiceItem, mediaRaw: unknown): ServiceItem {
  const mediaList = normalizeMediaList(mediaRaw)
  if (!mediaList.length) return item

  return {
    ...item,
    ...normalizeServiceItem({
      ...item,
      mediaList,
    }),
  }
}

function fetchServiceMedia(id: string) {
  return http<unknown>({
    url: `${SERVICE_API_PREFIX}/${id}/media`,
    method: 'get',
    silentError: true,
  })
}

function saveServiceMedia(id: string, payload: ServiceSavePayload) {
  if (!id) return Promise.resolve(true)
  return http<unknown>({
    url: `${SERVICE_API_PREFIX}/${id}/media`,
    method: 'put',
    data: buildServiceMediaList(payload),
    silentError: true,
  }).then(() => true)
}

async function findInstitutionByEnterprise(
  enterpriseId: string,
  enterpriseName: string,
): Promise<InstitutionSummary | null> {
  const page = await http<unknown>({
    url: '/api/base/institution/list',
    method: 'get',
    params: {
      keyword: enterpriseName || undefined,
      page: 1,
      size: INSTITUTION_LOOKUP_PAGE_SIZE,
    },
    timeout:
      Number.isFinite(INSTITUTION_LOOKUP_TIMEOUT) && INSTITUTION_LOOKUP_TIMEOUT > 0
        ? INSTITUTION_LOOKUP_TIMEOUT
        : 4500,
    silentError: true,
  })
    .then((res) =>
      normalizePageResult(res, normalizeInstitutionSummary, {
        pageNum: 1,
        pageSize: INSTITUTION_LOOKUP_PAGE_SIZE,
      }),
    )
    .catch(() =>
      createEmptyPageResult<InstitutionSummary>(
        { pageNum: 1, pageSize: INSTITUTION_LOOKUP_PAGE_SIZE },
        INSTITUTION_LOOKUP_PAGE_SIZE,
      ),
    )

  const exactByEnterpriseId = page.list.find((item) => item.enterpriseId === enterpriseId)
  if (exactByEnterpriseId) return exactByEnterpriseId

  const exactByName = page.list.find((item) => item.name === enterpriseName)
  if (exactByName) return exactByName

  return page.list.find((item) => item.name.includes(enterpriseName)) || null
}

function fetchMyServicesPage(params?: ServiceQuery) {
  return http<unknown>({
    url: `${SERVICE_API_PREFIX}/my`,
    method: 'get',
    silentError: true,
    params: {
      status: serializeServiceStatus(params?.status),
      pageNum: params?.pageNum || 1,
      page: params?.pageNum || 1,
      pageSize: params?.pageSize || DEFAULT_SERVICE_PAGE_SIZE,
      size: params?.pageSize || DEFAULT_SERVICE_PAGE_SIZE,
    },
  }).then((res) =>
    normalizePageResult(res, normalizeServiceItem, params, DEFAULT_SERVICE_PAGE_SIZE),
  )
}

async function fetchMyServicesAll(status?: ServiceQuery['status']) {
  const cacheKey = String(status || '')
  const pending = allServiceRequests.get(cacheKey)
  if (pending) return pending

  const request = fetchMyServicesAllUncached(status).finally(() => {
    allServiceRequests.delete(cacheKey)
  })

  allServiceRequests.set(cacheKey, request)
  return request
}

async function fetchMyServicesAllUncached(status?: ServiceQuery['status']) {
  const firstPage = await fetchMyServicesPage({
    pageNum: 1,
    pageSize: SERVICE_FETCH_SIZE,
    status,
  })

  const pages = Number(firstPage.pages || 1)
  if (pages <= 1) return firstPage.list

  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, index) =>
      fetchMyServicesPage({
        pageNum: index + 2,
        pageSize: SERVICE_FETCH_SIZE,
        status,
      }),
    ),
  )

  return [firstPage, ...rest].flatMap((page) => page.list)
}

export async function getOperatorServiceCountsByOwners(
  owners: ServiceOwnerLookup[],
  status?: ServiceQuery['status'],
) {
  if (!owners.length) return new Map<string, number>()

  const allServices = await fetchMyServicesAll(status)
  return owners.reduce((countMap, owner) => {
    const ownerId = String(owner.id || '')
    const enterpriseId = String(owner.enterpriseId || owner.id || '')
    const enterpriseName = String(owner.institutionName || owner.name || '')
    const matched = filterServiceItems(allServices, {
      pageNum: 1,
      pageSize: SERVICE_FETCH_SIZE,
      status,
      enterpriseId,
      enterpriseName,
      institutionId: ownerId,
    })

    countMap.set(ownerId, matched.length)
    return countMap
  }, new Map<string, number>())
}

function updateServiceShelfStatus(id: string, currentStatus: ServiceShelfStatus) {
  return http<unknown>({
    url:
      currentStatus === ServiceShelfStatus.Enabled
        ? `${SERVICE_API_PREFIX}/${id}/unshelve`
        : `${SERVICE_API_PREFIX}/${id}/shelve`,
    method: 'put',
    silentError: true,
  }).then(() => true)
}

export function hasOperatorServiceAdminApi() {
  return true
}

export function hasOperatorServiceCreateApi() {
  return true
}

export function hasOperatorServiceShelfApi() {
  return true
}

export async function getOperatorEnterpriseServiceList(
  params?: OperatorEnterpriseServiceQuery,
): Promise<PageResult<OperatorEnterpriseServiceItem>> {
  const enterpriseQuery = buildOperatorEnterpriseQuery(params)
  const enterprisePage = await getEnterpriseAuditList(enterpriseQuery)
  const mappedList = enterprisePage.list.map((item) =>
    normalizeOperatorEnterpriseServiceItem(item),
  )
  const filteredList = params?.serviceType
    ? mappedList.filter((item) => item.serviceTypes.includes(params.serviceType as ServiceType))
    : mappedList

  return {
    ...enterprisePage,
    total: filteredList.length,
    list: filteredList,
    records: filteredList,
    pages:
      Number(params?.pageSize || enterprisePage.pageSize || DEFAULT_SERVICE_PAGE_SIZE) > 0
        ? Math.ceil(
            filteredList.length /
              Number(params?.pageSize || enterprisePage.pageSize || DEFAULT_SERVICE_PAGE_SIZE),
          )
        : 0,
  }
}

export async function getOperatorEnterpriseServiceDetail(
  enterpriseId: string,
): Promise<OperatorEnterpriseServiceDetail> {
  const detail = await getEnterpriseAuditDetail(enterpriseId)

  return {
    enterpriseId: detail.id,
    enterpriseName: detail.enterpriseName,
    socialCreditCode: detail.socialCreditCode,
    contactName: detail.contactName,
    contactPhone: detail.contactPhone,
    enterpriseType: detail.enterpriseType,
    serviceTypes: detail.serviceTypes,
    address: detail.address,
    email: detail.email,
    intro: detail.remark || '',
    serviceRange: detail.serviceTypes.join(' / '),
    qualificationCount: detail.qualifications?.length || detail.qualificationFiles?.length || 0,
  }
}

export async function getOperatorServiceListByEnterprise(
  enterpriseId: string,
  enterpriseName: string,
  params?: ServiceQuery & { institutionId?: string },
): Promise<PageResult<ServiceItem>> {
  const query = buildEmptyServiceQuery(params)
  const institutionId = params?.institutionId
  const institution = institutionId ? null : await findInstitutionByEnterprise(enterpriseId, enterpriseName)
  const allServices = await fetchMyServicesAll(query.status)
  const filtered = filterServiceItems(allServices, {
    ...query,
    enterpriseId,
    enterpriseName,
    institutionId: institutionId || institution?.id,
  })

  return createClientPageResult(filtered, query, DEFAULT_SERVICE_PAGE_SIZE)
}

export function getServiceList(params?: ServiceQuery): Promise<PageResult<ServiceItem>> {
  const query = buildEmptyServiceQuery(params)

  if (!query.keyword && !query.serviceType) {
    return fetchMyServicesPage(query)
  }

  return fetchMyServicesAll(query.status).then((list) =>
    createClientPageResult(filterServiceItems(list, query), query, DEFAULT_SERVICE_PAGE_SIZE),
  )
}

export function getServiceDetail(id: string): Promise<ServiceItem> {
  return http<unknown>({
    url: `${SERVICE_API_PREFIX}/${id}`,
    method: 'get',
    silentError: true,
  }).then((res) =>
    fetchServiceMedia(id)
      .then((media) => mergeServiceMedia(normalizeServiceItem(res), media))
      .catch(() => normalizeServiceItem(res)),
  )
}

export function saveService(payload: ServiceSavePayload): Promise<string> {
  return http<number | string>({
    url: payload.id ? `${SERVICE_API_PREFIX}/${payload.id}` : SERVICE_API_PREFIX,
    method: payload.id ? 'put' : 'post',
    data: buildServicePayload(payload),
    silentError: true,
  }).then((res) => {
    const id = String(res || payload.id || '')
    return saveServiceMedia(id, payload).catch(() => true).then(() => id)
  })
}

export async function toggleServiceStatus(id: string): Promise<boolean> {
  const detail = await getServiceDetail(id)
  return updateServiceShelfStatus(id, detail.status)
}

export function deleteService(id: string): Promise<boolean> {
  return http<unknown>({
    url: `${SERVICE_API_PREFIX}/${id}`,
    method: 'delete',
    silentError: true,
  }).then(() => true)
}

export function toggleOperatorServiceStatus(
  id: string,
  currentStatus = ServiceShelfStatus.Enabled,
): Promise<boolean> {
  return updateServiceShelfStatus(id, currentStatus)
}

export function getOperatorServiceDetail(id: string) {
  return getServiceDetail(id)
}
