import { normalizePageResult, toRecord } from '@/api/helper'
import type { PageResult } from '@/types/api'
import { http } from '@/utils/request'

type CertificationType = 'real-name' | 'enterprise' | 'institution'

const adminServicePrefix = '/api/admin'
const certificationApiPrefix = `${adminServicePrefix}/admin/certifications`
const institutionSyncApiPrefix = `${adminServicePrefix}/internal/institution-certifications`
const certificationListRequests = new Map<string, Promise<PageResult<CertificationAgencyItem>>>()

function certificationUrl(type: CertificationType, id?: string, action?: string) {
  return [certificationApiPrefix, type, id, action].filter(Boolean).join('/')
}

function compactPayload<T extends Record<string, unknown>>(payload: T) {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>
}

export interface CertificationAgencyItem {
  id: string
  agencyName: string
  creditCode: string
  legalPerson: string
  registerAddress: string
  area: string
  contactName: string
  contactPhone: string
  submitTime: string
  auditStatus: string
}

export interface RealNameCertificationItem {
  id: string
  userId: string
  mobile: string
  realName: string
  idCardNo: string
  frontUrl: string
  backUrl: string
  submitTime: string
  auditStatus: string
}

function normalizeCertificationStatus(value: unknown) {
  const text = String(value ?? '').trim().toUpperCase()
  if (['APPROVED', 'PASS', 'PASSED', 'ENABLE', 'ENABLED', '1', '2'].includes(text)) return 'approved'
  if (['REJECTED', 'REJECT', 'FAILED', 'FAIL', '3'].includes(text)) return 'rejected'
  if (['PENDING', 'REVIEWING', 'AUDITING', '0'].includes(text)) return 'pending'
  if (['DISABLED', 'DISABLE', '4'].includes(text)) return 'disabled'
  return String(value || '')
}

function normalizeAgency(raw: unknown): CertificationAgencyItem {
  const source = toRecord(raw)
  return {
    id: String(source.id || source.certificationId || source.enterpriseId || ''),
    agencyName: String(
      source.agencyName ||
        source.institutionName ||
        source.institution_name ||
        source.enterpriseName ||
        source.name ||
        '',
    ),
    creditCode: String(
      source.creditCode ||
        source.unifiedCreditCode ||
        source.unified_credit_code ||
        source.socialCreditCode ||
        '',
    ),
    legalPerson: String(source.legalPerson || ''),
    registerAddress: String(
      source.registerAddress || source.registeredAddress || source.registered_address || source.address || '',
    ),
    area: String(source.area || source.region || ''),
    contactName: String(source.contactName || ''),
    contactPhone: String(source.contactPhone || source.phone || ''),
    submitTime: String(source.submitTime || source.createTime || source.createdAt || ''),
    auditStatus: normalizeCertificationStatus(
      source.auditStatus || source.certificationStatus || source.certification_status || source.certStatus || source.status,
    ),
  }
}

function normalizeRealName(raw: unknown): RealNameCertificationItem {
  const source = toRecord(raw)
  const userId = String(source.userId || source.id || source.accountId || '')
  return {
    id: userId,
    userId,
    mobile: String(source.mobile || source.phone || source.contactPhone || ''),
    realName: String(source.realName || source.name || source.nickname || ''),
    idCardNo: String(source.idCardNo || source.idNo || source.identityNo || ''),
    frontUrl: String(source.idCardFront || source.frontUrl || source.idCardFrontUrl || ''),
    backUrl: String(source.idCardBack || source.backUrl || source.idCardBackUrl || ''),
    submitTime: String(source.submitTime || source.createTime || source.createdAt || ''),
    auditStatus: normalizeCertificationStatus(
      source.realNameStatus || source.auditStatus || source.certificationStatus || source.status,
    ),
  }
}

function buildCertificationQuery(params: {
  keyword?: string
  pageNum?: number
  pageSize?: number
}) {
  return {
    keyword: params.keyword || undefined,
    pageNum: params.pageNum || 1,
    page: params.pageNum || 1,
    pageSize: params.pageSize || 10,
    size: params.pageSize || 10,
  }
}

function normalizeCertificationServiceType(value: unknown) {
  const text = String(value ?? '').trim()
  const upper = text.toUpperCase()
  const codeMap: Record<string, string> = {
    INSPECTION: 'INSPECTION',
    CALIBRATION: 'CALIBRATION',
    METROLOGY: 'CALIBRATION',
    CERTIFICATION: 'CERTIFICATION',
    STANDARDIZATION: 'STANDARDIZATION',
    QUALITY_DIAGNOSIS: 'QUALITY_DIAGNOSIS',
    DIAGNOSIS: 'QUALITY_DIAGNOSIS',
    QUALITY_TRAINING: 'QUALITY_TRAINING',
    TRAINING: 'QUALITY_TRAINING',
  }
  if (codeMap[upper]) return codeMap[upper]
  if (text.includes('检验') || text.includes('检测')) return 'INSPECTION'
  if (text.includes('计量') || text.includes('校准')) return 'CALIBRATION'
  if (text.includes('认证')) return 'CERTIFICATION'
  if (text.includes('标准')) return 'STANDARDIZATION'
  if (text.includes('诊断')) return 'QUALITY_DIAGNOSIS'
  if (text.includes('培训')) return 'QUALITY_TRAINING'
  return text
}

function normalizeListValue(value: unknown) {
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

function getFirstFileUrl(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    return value.map((item) => getFirstFileUrl(item)).find(Boolean)
  }

  if (value && typeof value === 'object') {
    const source = toRecord(value)
    return normalizeCertificationFilePath(String(source.objectName || source.fileKey || source.url || source.fileUrl || ''))
  }

  return normalizeCertificationFilePath(String(value || ''))
}

function normalizeQualification(raw: unknown) {
  const source = toRecord(raw)

  return compactPayload({
    certNo: source.certNo || source.certificateNo || source.number,
    qualificationType: source.qualificationType || source.certificateNature || source.certType || source.certName,
    issuingAuthority: source.issuingAuthority,
    serviceScope: source.serviceScope || source.scope,
    expireDate: normalizeCertificationDate(source.expireDate || source.validDate || source.validUntil),
    certFile: getFirstFileUrl(source.certFile || source.certFiles || source.fileUrl || source.url),
  })
}

function buildInstitutionPayload(payload: Record<string, unknown>) {
  const serviceTypes = Array.isArray(payload.serviceTypes)
    ? payload.serviceTypes
    : String(payload.serviceType || '')
        .split(/[、,\s]+/)
        .map((item) => item.trim())
        .filter(Boolean)
  const serviceTypeCodes = normalizeListValue(payload.serviceTypes || payload.serviceType || serviceTypes)
    .map((item) => normalizeCertificationServiceType(item))
    .filter(Boolean)
  const qualifications = normalizeListValue(payload.qualifications || payload.certificates)
    .map((item) => normalizeQualification(item))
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
    businessLicense: getFirstFileUrl(payload.businessLicense || payload.businessLicenseUrl || payload.businessLicenseUrls),
    serviceTypes: serviceTypeCodes.length ? serviceTypeCodes : undefined,
    qualifications: qualifications.length ? qualifications : undefined,
    userId: payload.userId,
  })
}

function buildRealNamePayload(payload: Record<string, unknown>, id?: string) {
  return compactPayload({
    userId: payload.userId || payload.id || id,
    realName: payload.realName || payload.name,
    idCardNo: payload.idCardNo || payload.idNo || payload.identityNo,
    idCardFront: payload.idCardFront || payload.frontUrl,
    idCardBack: payload.idCardBack || payload.backUrl,
  })
}

function buildAuditPayload(payload: { passed: boolean; remark?: string }) {
  return compactPayload({
    passed: payload.passed,
    rejectReason: payload.remark || undefined,
  })
}

function auditCertificationRecord(
  type: CertificationType,
  id: string,
  payload: { passed: boolean; remark?: string },
): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl(type, id, 'audit'),
    method: 'put',
    data: buildAuditPayload(payload),
    silentError: true,
  }).then(() => true)
}

export function getCertificationAgencyList(params: {
  keyword?: string
  pageNum?: number
  pageSize?: number
  silentError?: boolean
}): Promise<PageResult<CertificationAgencyItem>> {
  const query = buildCertificationQuery(params)
  const cacheKey = JSON.stringify({
    type: 'institution',
    keyword: query.keyword || '',
    pageNum: query.pageNum,
    pageSize: query.pageSize,
  })
  const pending = certificationListRequests.get(cacheKey)
  if (pending) return pending

  const request = http<unknown>({
    url: certificationUrl('institution'),
    method: 'get',
    silentError: params.silentError,
    params: query,
  })
    .then((res) => normalizePageResult(res, normalizeAgency, params))
    .finally(() => {
      certificationListRequests.delete(cacheKey)
    })

  certificationListRequests.set(cacheKey, request)
  return request
}

export function getCertificationAgencyDetail(
  id: string,
  options?: { silentError?: boolean },
): Promise<CertificationAgencyItem> {
  return http<unknown>({
    url: certificationUrl('institution', id),
    method: 'get',
    silentError: options?.silentError,
  }).then((res) => normalizeAgency(res))
}

export function createCertificationAgency(
  payload: Record<string, unknown>,
  options?: { silentError?: boolean },
): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('institution'),
    method: 'post',
    data: buildInstitutionPayload(payload),
    silentError: options?.silentError,
  }).then(() => true)
}

export function updateCertificationAgency(
  id: string,
  payload: Record<string, unknown>,
  options?: { silentError?: boolean },
): Promise<boolean> {
  if ('passed' in payload || 'auditStatus' in payload) {
    const passed =
      typeof payload.passed === 'boolean'
        ? payload.passed
        : normalizeCertificationStatus(payload.auditStatus) === 'approved'
    return auditCertificationRecord('institution', id, {
      passed,
      remark: String(payload.rejectReason || payload.remark || ''),
    })
  }

  return http<unknown>({
    url: certificationUrl('institution', id),
    method: 'put',
    data: buildInstitutionPayload(payload),
    silentError: options?.silentError,
  }).then(() => true)
}

export function deleteCertificationAgency(id: string): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('institution', id),
    method: 'delete',
    silentError: true,
  }).then(() => true)
}

export function getPendingRealNameList(params: {
  keyword?: string
  pageNum?: number
  pageSize?: number
  silentError?: boolean
}): Promise<PageResult<RealNameCertificationItem>> {
  return http<unknown>({
    url: certificationUrl('real-name'),
    method: 'get',
    silentError: params.silentError,
    params: buildCertificationQuery(params),
  }).then((res) => normalizePageResult(res, normalizeRealName, params))
}

export function createRealNameCertification(
  payload: Record<string, unknown>,
  options?: { silentError?: boolean },
): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('real-name'),
    method: 'post',
    silentError: options?.silentError,
    data: buildRealNamePayload(payload),
  }).then(() => true)
}

export function updateRealNameCertification(
  id: string,
  payload: Record<string, unknown>,
  options?: { silentError?: boolean },
): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('real-name', id),
    method: 'put',
    silentError: options?.silentError,
    data: buildRealNamePayload(payload, id),
  }).then(() => true)
}

export function auditRealNameCertification(
  id: string,
  payload: {
    passed: boolean
    remark?: string
  },
): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('real-name', id, 'audit'),
    method: 'put',
    data: buildAuditPayload(payload),
    silentError: true,
  }).then(() => true)
}

export function deleteRealNameCertification(id: string): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('real-name', id),
    method: 'delete',
    silentError: true,
  }).then(() => true)
}

function normalizeEnterpriseQualificationFile(raw: unknown) {
  const source = toRecord(raw)

  return compactPayload({
    fileUrl: getFirstFileUrl(source.fileUrl || source.url || source.certFile),
    fileName: source.fileName || source.name || source.certName || source.certNo,
    certNo: source.certNo || source.id,
    certName: source.certName || source.name || source.qualificationType,
    expireDate: source.expireDate || source.validDate || source.validUntil,
    remark: source.remark,
  })
}

function buildEnterpriseCertificationPayload(payload: Record<string, unknown>) {
  const qualificationFiles = normalizeListValue(
    payload.qualificationFiles || payload.qualifications || payload.certificates,
  )
    .map((item) => normalizeEnterpriseQualificationFile(item))
    .filter((item) => Object.keys(item).length)

  return compactPayload({
    enterpriseName: payload.enterpriseName || payload.institutionName || payload.name,
    unifiedCreditCode: payload.unifiedCreditCode || payload.creditCode || payload.socialCreditCode,
    businessLicense: getFirstFileUrl(payload.businessLicense || payload.businessLicenseUrl || payload.businessLicenseUrls),
    legalPerson: payload.legalPerson,
    establishDate: normalizeCertificationDate(payload.establishDate || payload.establishedDate),
    contactName: payload.contactName,
    contactPhone: payload.contactPhone || payload.phone,
    enterpriseType: payload.enterpriseType || 1,
    serviceRange: payload.serviceRange || normalizeListValue(payload.serviceTypes || payload.serviceType).join(','),
    qualification: payload.qualification,
    region: payload.region || payload.area,
    address: payload.address || payload.registerAddress || payload.registeredAddress,
    introduction: payload.introduction || payload.intro,
    authorizationLetter: getFirstFileUrl(payload.authorizationLetter),
    certFileUrl: getFirstFileUrl(payload.certFileUrl || payload.certFile),
    certNo: payload.certNo,
    certExpiry: payload.certExpiry || payload.expireDate || payload.validDate,
    certScope: payload.certScope || payload.serviceScope,
    email: payload.email,
    registeredCapital: payload.registeredCapital,
    qualificationFiles: qualificationFiles.length ? qualificationFiles : undefined,
    userId: payload.userId,
  })
}

export function createEnterpriseCertification(
  payload: Record<string, unknown>,
  options?: { silentError?: boolean },
): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('enterprise'),
    method: 'post',
    data: buildEnterpriseCertificationPayload(payload),
    silentError: options?.silentError,
  }).then(() => true)
}

export function updateEnterpriseCertification(
  id: string,
  payload: Record<string, unknown>,
  options?: { silentError?: boolean },
): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('enterprise', id),
    method: 'put',
    data: buildEnterpriseCertificationPayload(payload),
    silentError: options?.silentError,
  }).then(() => true)
}

export function deleteEnterpriseCertification(id: string): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('enterprise', id),
    method: 'delete',
    silentError: true,
  }).then(() => true)
}

export function enableEnterpriseCertification(id: string): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('enterprise', id, 'enable'),
    method: 'put',
    silentError: true,
  }).then(() => true)
}

export function disableEnterpriseCertification(id: string): Promise<boolean> {
  return http<unknown>({
    url: certificationUrl('enterprise', id, 'disable'),
    method: 'put',
    silentError: true,
  }).then(() => true)
}

export function getInstitutionCertificationSyncSnapshot(certificationId: string) {
  return http<unknown>({
    url: `${institutionSyncApiPrefix}/${certificationId}/sync-snapshot`,
    method: 'get',
    silentError: true,
  })
}

export function syncInstitutionCertificationResult(
  certificationId: string,
  payload: Record<string, unknown>,
  options?: { internalSecret?: string; silentError?: boolean },
): Promise<boolean> {
  return http<unknown>({
    url: `${institutionSyncApiPrefix}/${certificationId}/sync-result`,
    method: 'put',
    data: buildInstitutionPayload(payload),
    headers: options?.internalSecret ? { 'X-Internal-Secret': options.internalSecret } : undefined,
    silentError: options?.silentError,
  }).then(() => true)
}
