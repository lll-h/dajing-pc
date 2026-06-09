import { createClientPageResult, normalizePageResult, toRecord } from '@/api/helper'
import type { PageResult } from '@/types/api'
import type {
  AttachmentItem,
  AuditActionPayload,
  EnterpriseBusinessLicenseOcrResult,
  EnterpriseAuditDetail,
  EnterpriseAuditItem,
  EnterpriseCapabilityProfile,
  EnterpriseCertificate,
  EnterpriseProfile,
  EnterpriseAuditQuery,
} from '@/types/business'
import { AuditAction, AuditStatus, OperationStatus, ServiceType } from '@/enum/status'
import { ACCOUNT_TYPE } from '@/enum/role'
import { formatDateTime } from '@/utils/date'
import { http } from '@/utils/request'

const adminCertificationPrefix = '/api/admin/admin/certifications'
const userApiPrefix = '/api/user'

function certificationUrl(type: 'enterprise' | 'institution', id?: string, action?: string) {
  return [adminCertificationPrefix, type, id, action].filter(Boolean).join('/')
}

function compactPayload<T extends Record<string, unknown>>(payload: T) {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>
}

function isOperatorSession() {
  if (typeof window === 'undefined') return false

  try {
    const raw = localStorage.getItem('user')
    if (!raw) return false
    const parsed = JSON.parse(raw) as { userInfo?: { accountType?: string | number } }
    const accountType = parsed.userInfo?.accountType
    return accountType === ACCOUNT_TYPE.operator || accountType === 4 || accountType === '4'
  } catch {
    return false
  }
}

function normalizeEnterpriseProfile(raw: unknown, enterpriseId?: string): EnterpriseProfile {
  const source = toRecord(raw)
  const firstLicense = Array.isArray(source.businessLicense)
    ? (source.businessLicense[0] as { id?: string; name?: string; url?: string; fileType?: string } | undefined)
    : (source.businessLicense as { id?: string; name?: string; url?: string; fileType?: string } | undefined)

  return {
    enterpriseId: String(source.enterpriseId || source.id || enterpriseId || ''),
    enterpriseName: String(source.enterpriseName || source.institutionName || source.name || ''),
    enterpriseType: String(source.enterpriseType || source.enterprise_type || ''),
    capabilities: Array.isArray(source.capabilities) ? (source.capabilities as EnterpriseProfile['capabilities']) : undefined,
    socialCreditCode: String(source.socialCreditCode || source.unifiedCreditCode || source.unifiedSocialCode || ''),
    legalPerson: String(source.legalPerson || ''),
    contactName: String(source.contactName || ''),
    contactPhone: String(source.contactPhone || source.mobile || ''),
    email: String(source.email || ''),
    address: String(source.address || source.registeredAddress || ''),
    intro: String(source.intro || source.enterpriseIntro || ''),
    serviceTypes: normalizeServiceTypes(source.serviceTypes || source.serviceType),
    businessLicense: firstLicense
      ? {
          id: String(firstLicense.id || 'business-license'),
          name: String(firstLicense.name || '营业执照'),
          url: String(firstLicense.url || ''),
          fileType: String(firstLicense.fileType || 'pdf'),
        }
      : source.businessLicense
        ? {
            id: 'business-license',
            name: '营业执照',
            url: String(source.businessLicense),
            fileType: String(source.businessLicense).split('.').pop() || 'pdf',
          }
        : undefined,
    qualificationFiles: Array.isArray(source.qualificationFiles)
      ? (source.qualificationFiles as EnterpriseProfile['qualificationFiles'])
      : [],
  }
}

function normalizeEnterpriseType(value: unknown) {
  if (value === 1 || value === '1') return '检测机构'
  if (value === 2 || value === '2') return '基础服务机构'
  return String(value || '')
}

function normalizeServiceTypeValue(value: unknown): ServiceType | null {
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
  return null
}

function normalizeServiceTypes(value: unknown): ServiceType[] {
  const values = Array.isArray(value)
    ? value
    : String(value || '')
        .split(/[、,\s]+/)
        .filter(Boolean)

  return values
    .map((item) => normalizeServiceTypeValue(item))
    .filter((item): item is ServiceType => Boolean(item))
}

function normalizeEnterpriseAuditStatus(value: unknown): AuditStatus {
  const text = String(value ?? '').trim().toUpperCase()
  if (['APPROVED', 'PASS', 'PASSED', 'ENABLE', 'ENABLED', '1', '2'].includes(text)) {
    return AuditStatus.Approved
  }
  if (['REJECTED', 'REJECT', 'FAILED', 'FAIL', '3'].includes(text)) {
    return AuditStatus.Rejected
  }
  if (['SUPPLEMENT', 'SUPPLEMENT_REQUIRED', '4'].includes(text)) {
    return AuditStatus.Supplement
  }
  return AuditStatus.Pending
}

function splitRegion(region: unknown) {
  const text = String(region || '')
  if (!text) return { province: '', city: '', district: '' }
  const provinceMatch = text.match(/^(.+?省|.+?自治区|.+?特别行政区|.+?市)/)
  const province = provinceMatch?.[0] || ''
  const rest = province ? text.slice(province.length) : text
  const cityMatch = rest.match(/^(.+?市|.+?州|.+?盟|.+?地区)/)
  const city = cityMatch?.[0] || ''
  const district = city ? rest.slice(city.length) : rest
  return { province, city, district }
}

function normalizeEnterpriseAuditItem(raw: unknown): EnterpriseAuditItem {
  const source = toRecord(raw)
  const socialCreditCode = String(
    source.unifiedCreditCode || source.unified_credit_code || source.socialCreditCode || '',
  )
  const contactPhone = String(source.contactPhone || '')
  const maskedPhone =
    contactPhone && contactPhone.includes('*')
      ? contactPhone
      : contactPhone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
  return {
    id: String(source.id || source.enterpriseId || source.certificationId || ''),
    enterpriseName: String(source.enterpriseName || source.institutionName || source.name || ''),
    socialCreditCode,
    contactName: String(source.contactName || source.legalPerson || ''),
    contactPhone: maskedPhone || contactPhone,
    enterpriseType: normalizeEnterpriseType(source.enterpriseType || source.companyType),
    serviceTypes: normalizeServiceTypes(source.serviceTypes || source.serviceType),
    status: normalizeEnterpriseAuditStatus(
      source.certificationStatus || source.certification_status || source.certStatus || source.status,
    ),
    submitTime: formatDateTime(source.createTime || source.submitTime, { fallback: '' }),
    reviewerName: source.reviewerName ? String(source.reviewerName) : undefined,
  }
}

function normalizeQualificationStatus(expireDate?: string, expireStatus?: unknown) {
  const status = Number(expireStatus)
  if (status === 2) return 'expired' as const
  if (status === 1) return 'expiring' as const
  if (expireDate) {
    const date = new Date(expireDate)
    const now = new Date()
    const diff = date.getTime() - now.getTime()
    const days = diff / (1000 * 60 * 60 * 24)
    if (days <= 0) return 'expired' as const
    if (days <= 90) return 'expiring' as const
  }
  return 'valid' as const
}

function buildAuditRecords(raw: Record<string, unknown>, detailId: string) {
  const submitTime = formatDateTime(raw.createTime || raw.submitTime, { fallback: '' })
  const certStatus = normalizeEnterpriseAuditStatus(
    raw.certificationStatus || raw.certification_status || raw.certStatus || raw.status,
  )
  const baseRecords: NonNullable<EnterpriseAuditDetail['auditRecords']> = [
    {
      id: `${detailId}-submit`,
      title: '提交入驻申请',
      time: submitTime || new Date().toISOString().slice(0, 19).replace('T', ' '),
      description: '提交企业基础资料、营业执照和资质文件。',
      operator: '企业用户',
      status: OperationStatus.Done,
    },
  ]

  if (certStatus === AuditStatus.Pending) {
    baseRecords.push({
      id: `${detailId}-pending`,
      title: '等待平台审核',
      time: submitTime || new Date().toISOString().slice(0, 19).replace('T', ' '),
      description: '当前等待平台审核员完成资质核验。',
      operator: '平台系统',
      status: OperationStatus.Processing,
    })
  } else if (certStatus === AuditStatus.Supplement) {
    baseRecords.push({
      id: `${detailId}-supplement`,
      title: '要求补充材料',
      time: submitTime || new Date().toISOString().slice(0, 19).replace('T', ' '),
      description: '当前需要企业补充营业执照、资质证书或说明材料。',
      operator: '平台审核组',
      status: OperationStatus.Warning,
    })
  } else if (certStatus === AuditStatus.Approved) {
    baseRecords.push({
      id: `${detailId}-approved`,
      title: '审核通过',
      time: submitTime || new Date().toISOString().slice(0, 19).replace('T', ' '),
      description: '企业资料已通过审核，可进入对应后台继续办理业务。',
      operator: '平台审核组',
      status: OperationStatus.Done,
    })
  } else {
    baseRecords.push({
      id: `${detailId}-rejected`,
      title: '审核驳回',
      time: submitTime || new Date().toISOString().slice(0, 19).replace('T', ' '),
      description: '企业资料未通过审核，需按照意见重新提交。',
      operator: '平台审核组',
      status: OperationStatus.Warning,
    })
  }

  return baseRecords
}

async function loadEnterpriseCertFiles(enterpriseId: string) {
  try {
    return await getEnterpriseCertificateList(enterpriseId)
  } catch {
    return []
  }
}

function certificateToAttachment(item: EnterpriseCertificate): AttachmentItem {
  return {
    id: String(item.id || item.certNo || item.certName),
    name: String(item.certName || item.certNo || '资质证书'),
    url: String(item.certFile || ''),
    fileType: String(item.certFile?.toString().split('.').pop() || 'pdf'),
  }
}

export function getEnterpriseAuditList(
  params?: EnterpriseAuditQuery,
  options?: { silentError?: boolean; timeout?: number },
): Promise<PageResult<EnterpriseAuditItem>> {
  const needClientFilter = Boolean(params?.enterpriseType)
  const status =
    params?.status === AuditStatus.Pending
      ? 'PENDING'
      : params?.status === AuditStatus.Approved
        ? 'APPROVED'
        : params?.status === AuditStatus.Rejected
          ? 'REJECTED'
          : undefined

  return http<unknown>({
    url: certificationUrl('enterprise'),
    method: 'get',
    params: {
      pageNum: needClientFilter ? 1 : params?.pageNum || 1,
      page: needClientFilter ? 1 : params?.pageNum || 1,
      pageSize: needClientFilter ? Math.max(Number(params?.pageSize || 10) * 10, 200) : params?.pageSize || 10,
      size: needClientFilter ? Math.max(Number(params?.pageSize || 10) * 10, 200) : params?.pageSize || 10,
      keyword: params?.keyword || undefined,
      status,
      certificationStatus: status,
    },
    silentError: options?.silentError,
    timeout: options?.timeout,
  }).then((res) => {
    const page = normalizePageResult(res, normalizeEnterpriseAuditItem, params)
    const filtered = params?.enterpriseType
      ? page.list.filter((item) => String(item.enterpriseType || '').includes(params.enterpriseType === '1' ? '检测' : '基础'))
      : page.list

    return needClientFilter ? createClientPageResult(filtered, params) : page
  })
}

export function getEnterpriseAuditDetail(id: string): Promise<EnterpriseAuditDetail> {
  return Promise.all([
    http<unknown>({ url: certificationUrl('enterprise', id), method: 'get', silentError: true }),
    isOperatorSession() ? Promise.resolve([]) : loadEnterpriseCertFiles(id),
  ]).then(([detailRes, certs]) => {
    const source = toRecord(detailRes)
    const { province, city, district } = splitRegion(source.region)
    const rawQualifications = Array.isArray(source.qualifications)
      ? (source.qualifications as Record<string, unknown>[])
      : Array.isArray(source.certificates)
        ? (source.certificates as Record<string, unknown>[])
        : []
    const detailCerts = rawQualifications.map((item) => ({
      id: String(item.id || item.certNo || item.certificateNo || item.qualificationType || ''),
      certNo: String(item.certNo || item.certificateNo || ''),
      certName: String(item.certName || item.qualificationType || item.name || item.certificateNo || ''),
      certFile: String(item.certFile || item.fileUrl || item.url || ''),
      expireDate: item.expireDate ? String(item.expireDate) : item.validDate ? String(item.validDate) : undefined,
      raw: item,
    }))
    const normalizedCerts = detailCerts.length ? detailCerts : certs
    const qualificationFiles = normalizedCerts.map((item) => ({
      id: String(item.id || item.certNo || item.certName),
      name: String(item.certName || item.certNo || '资质证书'),
      url: String(item.certFile || ''),
      fileType: String(item.certFile?.toString().split('.').pop() || 'pdf'),
    }))

    const qualifications = normalizedCerts.map((item) => ({
      id: String(item.id || item.certNo || item.certName),
      name: String(item.certName || item.certNo || '资质证书'),
      number: String(item.certNo || ''),
      validUntil: formatDateTime(item.expireDate, { fallback: '' }),
      status: normalizeQualificationStatus(item.expireDate, (item.raw as Record<string, unknown> | undefined)?.expireStatus),
    }))

    return {
      id: String(source.id || source.enterpriseId || source.certificationId || id),
      enterpriseName: String(source.enterpriseName || source.institutionName || ''),
      socialCreditCode: String(source.unifiedCreditCode || source.unified_credit_code || source.socialCreditCode || ''),
      contactName: String(source.contactName || source.legalPerson || ''),
      contactPhone: String(source.contactPhone || ''),
      enterpriseType: normalizeEnterpriseType(source.enterpriseType || source.companyType),
      status: normalizeEnterpriseAuditStatus(
        source.certificationStatus || source.certification_status || source.certStatus || source.status,
      ),
      submitTime: formatDateTime(source.createTime || source.submitTime, { fallback: '' }),
      reviewerName: source.reviewerName ? String(source.reviewerName) : undefined,
      email: String(source.email || ''),
      province,
      city,
      district,
      address: String(source.address || ''),
      registeredCapital: String(source.registeredCapital || ''),
      companyType: String(source.companyType || ''),
      legalPerson: String(source.legalPerson || ''),
      serviceTypes: normalizeServiceTypes(source.serviceTypes || source.serviceType),
      businessLicense: {
        id: String(source.id || id),
        name: '营业执照',
        url: String(source.businessLicense || source.certFileUrl || source.authorizationLetter || ''),
        fileType: 'pdf',
      },
      qualificationFiles,
      qualifications,
      auditRecords: buildAuditRecords(source, id) as EnterpriseAuditDetail['auditRecords'],
      remark: String(source.rejectReason || source.auditRemark || source.remark || ''),
    }
  })
}

export function submitEnterpriseAuditAction(payload: AuditActionPayload): Promise<boolean> {
  return http<boolean>({
    url: certificationUrl('enterprise', payload.auditId, 'audit'),
    method: 'put',
    data: compactPayload({
      passed: payload.action === AuditAction.Approve,
      rejectReason:
        payload.action === AuditAction.Approve ? undefined : payload.remark || undefined,
    }),
    silentError: true,
  }).then(() => true)
}

export function getEnterpriseProfile(enterpriseId?: string): Promise<EnterpriseProfile> {
  const request = enterpriseId
    ? http<EnterpriseProfile>({
        url: `${userApiPrefix}/enterprise/${enterpriseId}`,
        method: 'get',
      })
    : http<EnterpriseProfile>({
        url: `${userApiPrefix}/enterprise/my`,
        method: 'get',
      })

  return request.then((res) => {
    const profile = normalizeEnterpriseProfile(res, enterpriseId)
    const certEnterpriseId = profile.enterpriseId || enterpriseId
    if (!certEnterpriseId) return profile

    return loadEnterpriseCertFiles(certEnterpriseId)
      .then((certs) => {
        const qualificationFiles = certs.map((item) => certificateToAttachment(item))
        return {
          ...profile,
          qualificationFiles: profile.qualificationFiles?.length
            ? profile.qualificationFiles
            : qualificationFiles,
          businessLicense: profile.businessLicense || qualificationFiles[0],
        }
      })
      .catch(() => profile)
  })
}

export function getEnterpriseCapabilities(enterpriseId?: string): Promise<EnterpriseCapabilityProfile> {
  return getEnterpriseProfile(enterpriseId).then((profile) => ({
    enterpriseId: profile.enterpriseId,
    enterpriseName: profile.enterpriseName,
    capabilities: profile.capabilities || [],
  }))
}

function serializeAdminServiceType(value: ServiceType) {
  const map: Record<ServiceType, string> = {
    [ServiceType.Inspection]: 'INSPECTION',
    [ServiceType.Metrology]: 'CALIBRATION',
    [ServiceType.Certification]: 'CERTIFICATION',
    [ServiceType.Standard]: 'STANDARDIZATION',
    [ServiceType.Diagnosis]: 'QUALITY_DIAGNOSIS',
    [ServiceType.Training]: 'QUALITY_TRAINING',
  }
  return map[value] || String(value).toUpperCase()
}

function normalizeAdminEnterpriseType(value: unknown) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : 1
}

function buildAdminEnterpriseCertificationPayload(payload: EnterpriseProfile) {
  const qualificationFiles = payload.qualificationFiles?.map((item) =>
    compactPayload({
      fileUrl: item.url,
      fileName: item.name,
      certNo: item.id,
      certName: item.name,
    }),
  )

  return compactPayload({
    enterpriseName: payload.enterpriseName,
    unifiedCreditCode: payload.socialCreditCode,
    businessLicense: payload.businessLicense?.url || undefined,
    legalPerson: payload.legalPerson,
    contactName: payload.contactName,
    contactPhone: payload.contactPhone,
    enterpriseType: normalizeAdminEnterpriseType(payload.enterpriseType),
    email: payload.email || undefined,
    registeredCapital: payload.registeredCapital,
    region: payload.region,
    address: payload.address,
    serviceRange: payload.serviceRange || payload.serviceTypes.map((item) => serializeAdminServiceType(item)).join(','),
    qualification: payload.qualification,
    introduction: payload.intro || undefined,
    certFileUrl: payload.certFileUrl,
    certNo: payload.certNo,
    certExpiry: payload.certExpiry,
    certScope: payload.certScope,
    qualificationFiles: qualificationFiles?.length ? qualificationFiles : undefined,
  })
}

export function updateEnterpriseProfile(payload: EnterpriseProfile, options?: { silentError?: boolean }): Promise<boolean> {
  if (!payload.enterpriseId) return Promise.reject(new Error('enterpriseId is required'))

  if (isOperatorSession()) {
    return http<boolean>({
      url: certificationUrl('enterprise', payload.enterpriseId),
      method: 'put',
      data: buildAdminEnterpriseCertificationPayload(payload),
      silentError: options?.silentError,
    }).then(() => true)
  }

  return http<boolean>({
    url: `${userApiPrefix}/enterprise/${payload.enterpriseId}`,
    method: 'put',
    data: payload,
    silentError: options?.silentError,
  }).then(() => true)
}

export function submitEnterpriseProfile(): Promise<boolean> {
  return Promise.resolve(true)
}

function normalizeEnterpriseCertificate(raw: unknown): EnterpriseCertificate {
  const source = toRecord(raw)
  return {
    id: String(source.id || source.certId || ''),
    certType: String(source.certType || source.certificateType || 'OTHER'),
    certNo: String(source.certNo || source.certificateNo || ''),
    certName: String(source.certName || source.certificateName || ''),
    certFile: String(source.certFile || source.certificateFile || ''),
    expireDate: source.expireDate ? String(source.expireDate) : undefined,
    raw: source,
  }
}

function normalizeOcrBusinessLicense(raw: unknown, imageUrl: string): EnterpriseBusinessLicenseOcrResult {
  const source = toRecord(raw)
  return {
    enterpriseName: source.enterpriseName ? String(source.enterpriseName) : undefined,
    socialCreditCode: String(source.socialCreditCode || source.unifiedCreditCode || ''),
    legalPerson: source.legalPerson ? String(source.legalPerson) : undefined,
    registeredAddress: source.registeredAddress ? String(source.registeredAddress) : undefined,
    address: source.address ? String(source.address) : undefined,
    businessScope: source.businessScope ? String(source.businessScope) : undefined,
    imageUrl,
    raw: source,
  }
}

export function ocrBusinessLicense(imageUrl: string): Promise<EnterpriseBusinessLicenseOcrResult> {
  return http<EnterpriseBusinessLicenseOcrResult>({
    url: `${userApiPrefix}/enterprise/ocr/business-license`,
    method: 'post',
    data: { imageUrl },
  }).then((res) => normalizeOcrBusinessLicense(res, imageUrl))
}

export function createEnterpriseCertificate(
  enterpriseId: string,
  payload: EnterpriseCertificate,
): Promise<EnterpriseCertificate> {
  if (isOperatorSession()) {
    return Promise.resolve(payload)
  }

  return http<EnterpriseCertificate>({
    url: `${userApiPrefix}/enterprise/${enterpriseId}/cert`,
    method: 'post',
    data: payload,
  }).then((res) => {
    if (typeof res === 'number' || typeof res === 'string') {
      return {
        ...payload,
        id: String(res),
      }
    }
    return normalizeEnterpriseCertificate(res)
  })
}

export function getEnterpriseCertificateList(enterpriseId: string): Promise<EnterpriseCertificate[]> {
  if (isOperatorSession()) {
    return Promise.resolve([])
  }

  return http<unknown>({
    url: `${userApiPrefix}/enterprise/${enterpriseId}/cert`,
    method: 'get',
  }).then((res) => {
    const payload = Array.isArray(res)
      ? res
      : res && typeof res === 'object' && Array.isArray((res as Record<string, unknown>).list)
        ? ((res as Record<string, unknown>).list as unknown[])
        : []

    return payload.map((item) => normalizeEnterpriseCertificate(item))
  })
}

export function deleteEnterpriseCertificate(enterpriseId: string, certId: string): Promise<boolean> {
  if (isOperatorSession()) {
    return Promise.resolve(true)
  }

  return http<boolean>({
    url: `${userApiPrefix}/enterprise/${enterpriseId}/cert/${certId}`,
    method: 'delete',
  })
}

export function upgradeEnterpriseToProvider(
  enterpriseId: string,
  payload: {
    certFileUrl: string
    certNo: string
    certExpiry: string
    certScope?: string
  },
): Promise<boolean> {
  return http<void>({
    url: `${userApiPrefix}/enterprise/${enterpriseId}/upgrade-provider`,
    method: 'put',
    params: payload,
  }).then(() => true)
}
