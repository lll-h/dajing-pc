import { normalizePageResult, toRecord } from '@/api/helper'
import type { PageResult } from '@/types/api'
import { http } from '@/utils/request'

const INSTITUTION_LIST_TIMEOUT = Number(import.meta.env.VITE_INSTITUTION_LIST_TIMEOUT || 4500)
const INSTITUTION_MUTATION_TIMEOUT = Number(import.meta.env.VITE_INSTITUTION_MUTATION_TIMEOUT || 30000)
const institutionListRequests = new Map<string, Promise<PageResult<InstitutionInfoItem>>>()

function getInstitutionMutationTimeout() {
  return Number.isFinite(INSTITUTION_MUTATION_TIMEOUT) && INSTITUTION_MUTATION_TIMEOUT > 0
    ? INSTITUTION_MUTATION_TIMEOUT
    : 30000
}

export interface InstitutionInfoItem {
  id: string
  enterpriseId: string
  institutionName: string
  creditCode: string
  introduction: string
  serviceRange: string
  equipmentList: string
  supportStandard: string
  contactName: string
  contactPhone: string
  region: string
  address: string
  mailingAddress: string
  bookable: boolean
  bookableScope: string
  logo: string
  reportSamples: string[]
  displayImages: Array<{ url: string; description: string }>
  updateTime: string
  raw?: Record<string, unknown>
}

export interface InstitutionInfoPayload {
  enterpriseId?: string
  institutionName: string
  introduction: string
  serviceRange: string
  equipmentList: string
  supportStandard: string
  contactName: string
  contactPhone: string
  region: string
  address: string
  mailingAddress: string
  bookable: boolean
  bookableScope: string
  logo: string
  reportSamples: string[]
  displayImages: Array<{ url: string; description: string }>
}

function parseStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean)
  const text = String(value || '')
  if (!text) return []
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean)
  } catch {
    // Plain comma-separated values are supported below.
  }
  return text.split(/[,\n、]+/).map((item) => item.trim()).filter(Boolean)
}

function parseImageList(value: unknown): Array<{ url: string; description: string }> {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        const record = toRecord(item)
        return {
          url: String(record.url || record.fileUrl || item || ''),
          description: String(record.description || record.name || ''),
        }
      })
      .filter((item) => item.url)
  }
  return parseStringList(value).map((url) => ({ url, description: '' }))
}

function normalizeInstitution(raw: unknown): InstitutionInfoItem {
  const source = toRecord(raw)
  const enterprise = toRecord(source.enterprise)
  const bookableValue = source.bookable ?? source.appointmentEnabled ?? source.supportDoorService
  return {
    id: String(source.id || source.institutionId || ''),
    enterpriseId: String(source.enterpriseId || enterprise.id || ''),
    institutionName: String(source.institutionName || source.name || source.enterpriseName || enterprise.enterpriseName || ''),
    creditCode: String(source.creditCode || source.unifiedCreditCode || source.socialCreditCode || enterprise.unifiedCreditCode || ''),
    introduction: String(source.introduction || source.institutionIntro || ''),
    serviceRange: String(source.serviceRange || source.serviceIntro || ''),
    equipmentList: String(source.equipmentList || source.equipment || ''),
    supportStandard: String(source.supportStandard || source.standardSupport || ''),
    contactName: String(source.contactName || source.contactPerson || ''),
    contactPhone: String(source.contactPhone || source.phone || ''),
    region: String(source.region || ''),
    address: String(source.address || ''),
    mailingAddress: String(source.mailingAddress || source.deliveryAddress || source.address || ''),
    bookable: bookableValue === true || bookableValue === 1 || bookableValue === '1',
    bookableScope: String(source.bookableScope || source.appointmentScope || ''),
    logo: String(source.logo || ''),
    reportSamples: parseStringList(source.reportSamples || source.reportSampleUrls),
    displayImages: parseImageList(source.displayImages || source.enterpriseDisplay || source.images),
    updateTime: String(source.updateTime || source.updatedAt || source.createTime || ''),
    raw: source,
  }
}

function serializePayload(payload: InstitutionInfoPayload) {
  const displayImageUrls = payload.displayImages.map((item) => item.url).filter(Boolean)
  return {
    enterpriseId: payload.enterpriseId || undefined,
    name: payload.institutionName,
    institutionName: payload.institutionName,
    introduction: payload.introduction,
    serviceRange: payload.serviceRange,
    equipmentList: payload.equipmentList,
    supportStandard: payload.supportStandard,
    contactName: payload.contactName,
    contactPhone: payload.contactPhone,
    region: payload.region,
    address: payload.address,
    mailingAddress: payload.mailingAddress,
    bookable: payload.bookable ? 1 : 0,
    bookableScope: payload.bookableScope,
    logo: payload.logo,
    reportSamples: payload.reportSamples,
    displayImages: displayImageUrls,
    enterpriseDisplay: displayImageUrls,
    images: displayImageUrls,
  }
}

function compactPayload<T extends Record<string, unknown>>(payload: T) {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>
}

function normalizeCertificationList(value: unknown) {
  if (Array.isArray(value)) return value
  const text = String(value || '').trim()
  if (!text) return []
  return text
    .split(/[,，、\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function normalizeCertificationDate(value: unknown) {
  const text = String(value || '').trim()
  if (!text) return undefined

  const normalized = text
    .replace(/[年月./]/g, '-')
    .replace(/日/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  const match = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (!match) return text

  const year = match[1]
  const month = match[2]
  const day = match[3]
  if (!year || !month || !day) return text

  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

function normalizeCertificationFilePath(value: string) {
  const text = value.trim()
  if (!text) return undefined

  try {
    const url = new URL(text)
    const filesIndex = url.pathname.indexOf('/files/')
    if (filesIndex >= 0) return decodeURIComponent(url.pathname.slice(filesIndex + '/files/'.length))
    return decodeURIComponent(url.pathname.replace(/^\/+/, ''))
  } catch {
    return text.replace(/^https?:\/\/[^/]+\/files\//, '').replace(/^\/+/, '')
  }
}

function firstCertificationFileUrl(value: unknown): string | undefined {
  if (Array.isArray(value)) return value.map((item) => firstCertificationFileUrl(item)).find(Boolean)
  if (value && typeof value === 'object') {
    const source = toRecord(value)
    return normalizeCertificationFilePath(String(source.objectName || source.fileKey || source.url || source.fileUrl || ''))
  }
  return normalizeCertificationFilePath(String(value || ''))
}

function serializeCertificationQualification(raw: unknown) {
  const source = toRecord(raw)
  return compactPayload({
    certNo: source.certNo || source.certificateNo,
    qualificationType: source.qualificationType || source.certificateNature || source.certType,
    issuingAuthority: source.issuingAuthority,
    serviceScope: source.serviceScope || source.scope,
    expireDate: normalizeCertificationDate(source.expireDate || source.validDate || source.validUntil),
    certFile: firstCertificationFileUrl(source.certFile || source.certFiles || source.fileUrl || source.url),
  })
}

function serializeInstitutionCertificationPayload(payload: Record<string, unknown>) {
  const serviceTypes = normalizeCertificationList(payload.serviceTypes || payload.serviceType)
  const qualifications = normalizeCertificationList(payload.qualifications || payload.certificates)
    .map((item) => serializeCertificationQualification(item))
    .filter((item) => Object.keys(item).length)

  return compactPayload({
    institutionName: payload.institutionName || payload.agencyName || payload.enterpriseName || payload.name,
    unifiedCreditCode: payload.unifiedCreditCode || payload.creditCode || payload.socialCreditCode,
    legalPerson: payload.legalPerson,
    establishDate: normalizeCertificationDate(payload.establishDate || payload.establishedDate),
    registeredAddress: payload.registeredAddress || payload.registerAddress,
    contactName: payload.contactName,
    contactPhone: payload.contactPhone || payload.phone,
    email: payload.email,
    region: payload.region || payload.area,
    address: payload.address || payload.registerAddress,
    registeredCapital: payload.registeredCapital,
    businessLicense: firstCertificationFileUrl(
      payload.businessLicense || payload.businessLicenseUrl || payload.businessLicenseUrls,
    ),
    serviceTypes: serviceTypes.length ? serviceTypes : undefined,
    qualifications: qualifications.length ? qualifications : undefined,
  })
}

export function submitInstitutionCertification(payload: Record<string, unknown>): Promise<boolean> {
  return http<unknown>({
    url: '/api/base/institution/certification',
    method: 'post',
    data: serializeInstitutionCertificationPayload(payload),
    silentError: true,
    timeout: getInstitutionMutationTimeout(),
  }).then(() => true)
}

export function getMyInstitutionCertification() {
  return http<unknown>({
    url: '/api/base/institution/certification/mine',
    method: 'get',
    silentError: true,
  })
}

export function getInstitutionInfoList(params: {
  keyword?: string
  pageNum?: number
  pageSize?: number
}): Promise<PageResult<InstitutionInfoItem>> {
  const normalizedParams = {
    keyword: params.keyword || undefined,
    pageNum: params.pageNum || 1,
    pageSize: params.pageSize || 10,
  }
  const cacheKey = JSON.stringify(normalizedParams)
  const pending = institutionListRequests.get(cacheKey)
  if (pending) return pending

  const request = http<unknown>({
    url: '/api/base/institution/list',
    method: 'get',
    params: {
      keyword: normalizedParams.keyword,
      page: normalizedParams.pageNum,
      size: normalizedParams.pageSize,
    },
    timeout:
      Number.isFinite(INSTITUTION_LIST_TIMEOUT) && INSTITUTION_LIST_TIMEOUT > 0
        ? INSTITUTION_LIST_TIMEOUT
        : 4500,
    silentError: true,
  })
    .then((res) => normalizePageResult(res, normalizeInstitution, normalizedParams))
    .finally(() => {
      institutionListRequests.delete(cacheKey)
    })

  institutionListRequests.set(cacheKey, request)
  return request
}

export function getInstitutionInfoDetail(id: string): Promise<InstitutionInfoItem> {
  return http<unknown>({
    url: `/api/base/institution/${id}`,
    method: 'get',
    silentError: true,
    timeout:
      Number.isFinite(INSTITUTION_LIST_TIMEOUT) && INSTITUTION_LIST_TIMEOUT > 0
        ? INSTITUTION_LIST_TIMEOUT
        : 4500,
  }).then((res) => normalizeInstitution(res))
}

export function createInstitutionInfo(payload: InstitutionInfoPayload): Promise<boolean> {
  return http<unknown>({
    url: '/api/base/institution/enroll',
    method: 'post',
    data: serializePayload(payload),
    silentError: true,
    timeout: getInstitutionMutationTimeout(),
  }).then(() => true)
}

export function updateInstitutionInfo(id: string, payload: InstitutionInfoPayload): Promise<boolean> {
  const data = serializePayload(payload)
  return http<unknown>({
    url: `/api/base/institution/${id}/admin`,
    method: 'put',
    params: {
      serviceRange: data.serviceRange,
      introduction: data.introduction,
      contactPhone: data.contactPhone,
      status: 1,
    },
    silentError: true,
    timeout: getInstitutionMutationTimeout(),
  }).then(() => true)
}

export function deleteInstitutionInfo(id: string): Promise<boolean> {
  return http<unknown>({
    url: `/api/base/institution/${id}/admin`,
    method: 'put',
    params: {
      status: 0,
    },
    silentError: true,
    timeout: getInstitutionMutationTimeout(),
  }).then(() => true)
}
