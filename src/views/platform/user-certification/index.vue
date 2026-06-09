<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

import {
  auditRealNameCertification,
  createCertificationAgency,
  createEnterpriseCertification,
  createRealNameCertification,
  deleteCertificationAgency,
  deleteEnterpriseCertification,
  deleteRealNameCertification,
  getCertificationAgencyDetail,
  getCertificationAgencyList,
  getPendingRealNameList,
  updateCertificationAgency,
  updateRealNameCertification,
} from '@/api/modules/certification'
import {
  createEnterpriseCertificate,
  deleteEnterpriseCertificate,
  getEnterpriseAuditDetail,
  getEnterpriseAuditList,
  submitEnterpriseAuditAction,
  updateEnterpriseProfile,
} from '@/api/modules/enterprise'
import { uploadCertFile, uploadIdCardFile, uploadLicenseFile } from '@/api/modules/file'
import { getUserList } from '@/api/modules/user'
import { MOBILE_PATTERN, UNIFIED_SOCIAL_CODE_PATTERN } from '@/enum/auth'
import { AuditAction, AuditStatus, UserType } from '@/enum/status'
import { useTableDragScroll } from '@/hooks/useTableDragScroll'
import type { EnterpriseAuditDetail, EnterpriseProfile, UserItem } from '@/types/business'
import { API_BASE_URL } from '@/utils/request'

type CertTab = 'institution' | 'enterprise' | 'personal'
type PageMode = 'list' | 'create' | 'detail' | 'audit' | 'edit'
type AuditResult = 'approved' | 'rejected'

interface CertListRow {
  id: string
  name: string
  creditCode: string
  legalPerson: string
  registerAddress: string
  area: string
  contactName: string
  contactPhone: string
  auditStatus: string
  submitTime: string
  raw?: unknown
}

interface RealNameRow {
  id: string
  contact: string
  realName: string
  idCardNo: string
  frontUrl?: string
  backUrl?: string
  auditStatus: string
  submitTime: string
  raw?: Record<string, unknown>
}

interface CertRecord {
  id: string
  enterpriseName: string
  certificateNo: string
  qualificationType: string
  issuingAuthority: string
  serviceScope: string
  validDate: string
  certFile: string
  certFiles: UploadAsset[]
}

interface UploadAsset {
  id: string
  url: string
  name: string
  mimeType?: string
  localPreviewUrl?: string
}

const tabs = [
  { label: '用户实名', value: 'personal' },
] as const

const serviceOptions = ['检验检测', '计量', '认证认可', '标准化', '质量诊断', '质量培训']
const activeTab = ref<CertTab>('personal')
const mode = ref<PageMode>('list')
const loading = ref(false)
const submitting = ref(false)
const currentId = ref('')
const currentStatus = ref('--')
const tableData = ref<CertListRow[]>([])
const personalRows = ref<RealNameRow[]>([])
const total = ref(0)
const institutionUsesEnterpriseFallback = ref(false)
const query = reactive({
  keyword: '',
  pageNum: 1,
  pageSize: 10,
})
let suppressNextPageChange = false
let activeLoadKey = ''
let loadSequence = 0
const auditForm = reactive({
  result: 'approved' as AuditResult,
  remark: '',
})
const orgForm = reactive({
  userId: '',
  enterpriseName: '',
  creditCode: '',
  legalPerson: '',
  establishedDate: '',
  registerAddress: '',
  registeredCapital: '',
  contactName: '',
  contactPhone: '',
  area: '',
  address: '',
  email: '',
  serviceTypes: [] as string[],
  businessLicense: '',
  logo: '',
})
const realNameForm = reactive({
  mobile: '',
  realName: '',
  idCardNo: '',
  frontUrl: '',
  backUrl: '',
})
const certRows = ref<CertRecord[]>([])
const editingCertIndex = ref(-1)
const certUploadIndex = ref(-1)
const certDraft = reactive<CertRecord>({
  id: '',
  enterpriseName: '',
  certificateNo: '',
  qualificationType: '',
  issuingAuthority: '',
  serviceScope: '',
  validDate: '',
  certFile: '',
  certFiles: [],
})
const businessInput = ref<HTMLInputElement | null>(null)
const certInput = ref<HTMLInputElement | null>(null)
const frontInput = ref<HTMLInputElement | null>(null)
const backInput = ref<HTMLInputElement | null>(null)
const textDialogVisible = ref(false)
const textDialogTitle = ref('')
const textDialogContent = ref('')
const businessLicenseFiles = ref<UploadAsset[]>([])
const userOptions = ref<UserItem[]>([])
const userOptionsLoading = ref(false)
const userOptionsCache = new Map<string, UserItem[]>()
let pendingUserOptionsKeyword = ''
let pendingUserOptionsRequest: Promise<void> | null = null
const { tableDragRef, tableDragging, handleTablePointerDown, handleTablePointerMove, handleTablePointerEnd } =
  useTableDragScroll()

const isOrgTab = computed(() => activeTab.value !== 'personal')
const isCreate = computed(() => mode.value === 'create')
const isEditable = computed(() => mode.value === 'create' || mode.value === 'edit')
const isAudit = computed(() => mode.value === 'audit')
const isReadonly = computed(() => mode.value === 'detail')
const activeTabLabel = computed(() => tabs.find((item) => item.value === activeTab.value)?.label || '认证')
const currentRowsCount = computed(() =>
  activeTab.value === 'personal' ? personalRows.value.length : tableData.value.length,
)
const approvedCount = computed(() => {
  const rows = activeTab.value === 'personal' ? personalRows.value : tableData.value
  return rows.filter((item) => item.auditStatus === '通过').length
})
const pendingCount = computed(() => {
  const rows = activeTab.value === 'personal' ? personalRows.value : tableData.value
  return rows.filter((item) => item.auditStatus === '待审核').length
})
const rejectedCount = computed(() => {
  const rows = activeTab.value === 'personal' ? personalRows.value : tableData.value
  return rows.filter((item) => item.auditStatus === '不通过').length
})
const pageTitle = computed(() => {
  const target = activeTab.value === 'personal' ? '用户实名' : activeTab.value === 'enterprise' ? '企业认证' : '机构认证'
  if (mode.value === 'create') return `${target}新增`
  if (mode.value === 'detail' || mode.value === 'audit' || mode.value === 'edit') return `${target}信息`
  return ''
})
const statusText = computed(() => currentStatus.value || '--')

function statusLabel(status?: string) {
  const value = String(status || '')
  if ([AuditStatus.Approved, 'approved', '1', '2', '通过'].includes(value)) return '通过'
  if ([AuditStatus.Rejected, 'rejected', '3', '不通过', '未通过'].includes(value)) return '不通过'
  if ([AuditStatus.Pending, 'pending', '0', '待审核'].includes(value)) return '待审核'
  return value || '--'
}

function statusClass(status?: string) {
  if (status === '通过') return 'approved'
  if (status === '不通过') return 'rejected'
  if (status === '待审核') return 'pending'
  return 'unknown'
}

function openTextDialog(title: string, content?: string) {
  if (!content || content === '-') return
  textDialogTitle.value = title
  textDialogContent.value = content
  textDialogVisible.value = true
}

function getPreviewFileUrl(value?: string) {
  const url = String(value || '').trim()
  if (!url) return ''
  if (/^(https?:|blob:|data:)/i.test(url)) return url
  if (url.startsWith('//')) return `https:${url}`
  if (url.startsWith('/')) return `${API_BASE_URL}${url}`
  return `${API_BASE_URL}/${url}`
}

function getFileNameFromUrl(value?: string) {
  const url = String(value || '').trim()
  if (!url) return ''
  const cleanUrl = (url.split('?')[0] || '').split('#')[0] || ''
  const name = cleanUrl.split('/').pop() || ''
  try {
    return decodeURIComponent(name)
  } catch {
    return name
  }
}

function createUploadAsset(url: string, file?: File): UploadAsset {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    url,
    name: file?.name || getFileNameFromUrl(url) || '已上传文件',
    mimeType: file?.type || '',
    localPreviewUrl: file?.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
  }
}

function createUploadAssetsFromValue(value?: unknown): UploadAsset[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') return createUploadAsset(item)
        if (item && typeof item === 'object') {
          const record = item as Record<string, unknown>
          return createUploadAsset(String(record.url || record.fileUrl || record.objectName || record.fileKey || ''))
        }
        return null
      })
      .filter((item): item is UploadAsset => Boolean(item?.url))
  }

  const text = String(value || '').trim()
  if (!text) return []

  try {
    const parsed = JSON.parse(text) as unknown
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === 'string') return createUploadAsset(item)
          if (item && typeof item === 'object') {
            const record = item as Record<string, unknown>
            return createUploadAsset(String(record.url || record.fileUrl || record.objectName || record.fileKey || ''))
          }
          return null
        })
        .filter((item): item is UploadAsset => Boolean(item?.url))
    }
  } catch {
    // Continue with separator parsing below.
  }

  return text
    .split(/[,\n;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((url) => createUploadAsset(url))
}

function getAssetPreviewUrl(asset: UploadAsset) {
  return asset.localPreviewUrl || getPreviewFileUrl(asset.url)
}

function isImageAsset(asset: UploadAsset) {
  if (asset.mimeType) return asset.mimeType.startsWith('image/')
  return /\.(png|jpe?g|gif|webp|bmp)$/i.test(getAssetPreviewUrl(asset))
}

function revokeUploadAsset(asset: UploadAsset) {
  if (asset.localPreviewUrl) URL.revokeObjectURL(asset.localPreviewUrl)
}

function revokeUploadAssets(files: UploadAsset[]) {
  files.forEach((item) => revokeUploadAsset(item))
}

function syncBusinessLicenseValue() {
  orgForm.businessLicense = businessLicenseFiles.value.map((item) => item.url).filter(Boolean).join(',')
}

function setBusinessLicenseFilesFromValue(value?: unknown) {
  revokeUploadAssets(businessLicenseFiles.value)
  businessLicenseFiles.value = createUploadAssetsFromValue(value)
  syncBusinessLicenseValue()
}

function removeBusinessLicenseFile(index: number) {
  const [removed] = businessLicenseFiles.value.splice(index, 1)
  if (removed) revokeUploadAsset(removed)
  syncBusinessLicenseValue()
}

function syncCertFileValue(row: CertRecord) {
  row.certFile = row.certFiles.map((item) => item.url).filter(Boolean).join(',')
}

function removeCertFile(index: number, fileIndex: number) {
  const row = certRows.value[index]
  if (!row) return
  const [removed] = row.certFiles.splice(fileIndex, 1)
  if (removed) revokeUploadAsset(removed)
  syncCertFileValue(row)
}

function mapEnterpriseRow(item: any): CertListRow {
  return {
    id: String(item.id),
    name: item.enterpriseName || '',
    creditCode: item.socialCreditCode || '',
    legalPerson: item.legalPerson || '',
    registerAddress: item.registerAddress || '',
    area: [item.province, item.city, item.district].filter(Boolean).join('') || item.area || '',
    contactName: item.contactName || '',
    contactPhone: item.contactPhone || '',
    auditStatus: statusLabel(item.status),
    submitTime: item.submitTime || '',
    raw: item,
  }
}

function getRecordText(record: Record<string, unknown>, keys: string[]) {
  const value = keys.map((key) => record[key]).find((item) => item !== undefined && item !== null && item !== '')
  return String(value || '')
}

function getCertificationUserLabel(user: UserItem) {
  const name = user.enterpriseName || user.name || user.realName || user.nickname || user.username || user.mobile || user.id
  const account = user.username || user.mobile || user.email || user.id
  return `${name}（${account}）`
}

function isCertificationCandidateUser(user: UserItem) {
  const roles = user.roleNames.map((item) => item.toLowerCase())
  const isPlatformUser =
    user.accountGroup === 'operator' ||
    roles.some((item) => item.includes('admin') || item.includes('operator') || item.includes('super'))
  const hasEnterpriseBinding = Boolean(
    user.enterpriseId ||
      user.enterpriseName ||
      user.socialCreditCode ||
      user.enterpriseCapabilities?.length ||
      user.currentIdentity?.startsWith('enterprise'),
  )

  return user.accountGroup === 'personal' && user.userType === UserType.Personal && !isPlatformUser && !hasEnterpriseBinding
}

function normalizeUserKeyword(keyword = '') {
  return keyword.trim()
}

async function loadCertificationUsers(keyword = '') {
  const normalizedKeyword = normalizeUserKeyword(keyword)
  const cachedOptions = userOptionsCache.get(normalizedKeyword)
  if (cachedOptions) {
    userOptions.value = cachedOptions
    return
  }

  if (pendingUserOptionsRequest && pendingUserOptionsKeyword === normalizedKeyword) {
    return pendingUserOptionsRequest
  }

  userOptionsLoading.value = true
  pendingUserOptionsKeyword = normalizedKeyword
  pendingUserOptionsRequest = getUserList({
    pageNum: 1,
    pageSize: 50,
    keyword: normalizedKeyword || undefined,
    userType: UserType.Personal,
  })
    .then((res) => {
      const options = res.list.filter((item) => item.id && isCertificationCandidateUser(item))
      userOptionsCache.set(normalizedKeyword, options)
      userOptions.value = options
    })
    .finally(() => {
      if (pendingUserOptionsKeyword === normalizedKeyword) {
        pendingUserOptionsKeyword = ''
        pendingUserOptionsRequest = null
        userOptionsLoading.value = false
      }
    })

  try {
    await pendingUserOptionsRequest
  } catch {
    userOptionsCache.delete(normalizedKeyword)
    userOptions.value = []
  }
}

function handleUserSelectVisibleChange(visible: boolean) {
  if (visible) void loadCertificationUsers()
}

function mapPersonalRow(item: unknown): RealNameRow {
  const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
  return {
    id: getRecordText(record, ['userId', 'id', 'accountId']),
    contact: maskMobile(getRecordText(record, ['mobile', 'phone', 'contactPhone'])),
    realName: getRecordText(record, ['realName', 'name', 'nickname']),
    idCardNo: getRecordText(record, ['idCardNo', 'idNo', 'identityNo']),
    frontUrl: getRecordText(record, ['idCardFront', 'frontUrl', 'idCardFrontUrl']),
    backUrl: getRecordText(record, ['idCardBack', 'backUrl', 'idCardBackUrl']),
    auditStatus: statusLabel(getRecordText(record, ['realNameStatus', 'auditStatus', 'status', 'certificationStatus'])),
    submitTime: getRecordText(record, ['submitTime', 'createTime', 'createdAt']),
    raw: record,
  }
}

async function loadData() {
  const loadKey = JSON.stringify({
    tab: activeTab.value,
    keyword: query.keyword,
    pageNum: query.pageNum,
    pageSize: query.pageSize,
  })
  if (activeLoadKey === loadKey) return

  activeLoadKey = loadKey
  const currentSequence = ++loadSequence
  loading.value = true
  tableData.value = []
  personalRows.value = []
  total.value = 0
  try {
    if (activeTab.value === 'personal') {
      try {
        const res = await getPendingRealNameList({ ...query, silentError: true })
        if (currentSequence !== loadSequence) return
        personalRows.value = res.list.map(mapPersonalRow)
        total.value = res.total
      } catch {
        const res = await getUserList({
          pageNum: query.pageNum,
          pageSize: query.pageSize,
          keyword: query.keyword,
          userType: UserType.Personal,
        })
        if (currentSequence !== loadSequence) return
        personalRows.value = res.list.map(mapPersonalRow)
        total.value = res.total
      }
      return
    }

    if (activeTab.value === 'institution') {
      institutionUsesEnterpriseFallback.value = false
      try {
        const res = await getCertificationAgencyList({ ...query, silentError: true })
        if (currentSequence !== loadSequence) return
        tableData.value = res.list.map((item) => ({
          id: item.id,
          name: item.agencyName,
          creditCode: item.creditCode,
          legalPerson: item.legalPerson,
          registerAddress: item.registerAddress,
          area: item.area,
          contactName: item.contactName,
          contactPhone: maskMobile(item.contactPhone),
          auditStatus: statusLabel(item.auditStatus),
          submitTime: item.submitTime,
          raw: item,
        }))
        total.value = res.total
        return
      } catch {
        institutionUsesEnterpriseFallback.value = true
        // Fall back to enterprise audit list when agency service is unavailable.
      }
    } else {
      institutionUsesEnterpriseFallback.value = false
    }

    try {
      const res = await getEnterpriseAuditList({
        pageNum: query.pageNum,
        pageSize: query.pageSize,
        keyword: query.keyword,
      })
      if (currentSequence !== loadSequence) return
      tableData.value = res.list.map(mapEnterpriseRow)
      total.value = res.total
    } catch {
      if (currentSequence !== loadSequence) return
      tableData.value = []
      total.value = 0
    }
  } finally {
    if (activeLoadKey === loadKey) activeLoadKey = ''
    if (currentSequence === loadSequence) loading.value = false
  }
}

function switchTab(tab: CertTab) {
  if (activeTab.value === tab && mode.value === 'list') return
  activeTab.value = tab
  mode.value = 'list'
  query.pageNum = 1
  void loadData()
}

function search() {
  query.pageNum = 1
  void loadData()
}

function handlePageChange() {
  if (suppressNextPageChange) {
    suppressNextPageChange = false
    return
  }
  void loadData()
}

function handleSizeChange() {
  suppressNextPageChange = true
  query.pageNum = 1
  void loadData()
  window.setTimeout(() => {
    suppressNextPageChange = false
  })
}

function resetForms() {
  revokeUploadAssets(businessLicenseFiles.value)
  revokeUploadAssets(certRows.value.flatMap((item) => item.certFiles))
  revokeUploadAssets(certDraft.certFiles)
  currentId.value = ''
  currentStatus.value = '--'
  auditForm.result = 'approved'
  auditForm.remark = ''
  Object.assign(orgForm, {
    userId: '',
    enterpriseName: '',
    creditCode: '',
    legalPerson: '',
    establishedDate: '',
    registerAddress: '',
    registeredCapital: '',
    contactName: '',
    contactPhone: '',
    area: '',
    address: '',
    email: '',
    serviceTypes: [],
    businessLicense: '',
    logo: '',
  })
  businessLicenseFiles.value = []
  Object.assign(realNameForm, {
    mobile: '',
    realName: '',
    idCardNo: '',
    frontUrl: '',
    backUrl: '',
  })
  certRows.value = []
  editingCertIndex.value = -1
  certUploadIndex.value = -1
  Object.assign(certDraft, {
    id: '',
    enterpriseName: '',
    certificateNo: '',
    qualificationType: '',
    issuingAuthority: '',
    serviceScope: '',
    validDate: '',
    certFile: '',
    certFiles: [],
  })
}

function openCreate() {
  resetForms()
  mode.value = 'create'
  if (activeTab.value !== 'personal') void loadCertificationUsers()
}

async function openOrgMode(row: CertListRow, targetMode: PageMode) {
  resetForms()
  mode.value = targetMode
  currentId.value = row.id
  try {
    if (activeTab.value === 'institution' && !institutionUsesEnterpriseFallback.value) {
      const detail = await getCertificationAgencyDetail(row.id, { silentError: true })
      fillOrgFromRecord(detail as any)
      currentStatus.value = statusLabel(detail.auditStatus)
    } else {
      const detail = await getEnterpriseAuditDetail(row.id)
      fillOrgFromEnterprise(detail)
      currentStatus.value = statusLabel(detail.status)
    }
  } catch {
    fillOrgFromRecord(row)
    currentStatus.value = statusLabel(row.auditStatus)
  }
}

function openPersonalMode(row: RealNameRow, targetMode: PageMode) {
  resetForms()
  mode.value = targetMode
  currentId.value = row.id
  currentStatus.value = statusLabel(row.auditStatus)
  const raw = (row.raw || {}) as Record<string, unknown>
  realNameForm.mobile = getRecordText(raw, ['mobile', 'phone', 'contactPhone']) || row.contact
  realNameForm.realName = row.realName
  realNameForm.idCardNo = row.idCardNo
  realNameForm.frontUrl = row.frontUrl || ''
  realNameForm.backUrl = row.backUrl || ''
}

function fillOrgFromRecord(record: Record<string, any>) {
  orgForm.userId = getRecordText(record, ['userId', 'ownerUserId', 'accountId'])
  orgForm.enterpriseName = record.enterpriseName || record.agencyName || record.name || ''
  orgForm.creditCode = record.socialCreditCode || record.creditCode || record.unifiedCreditCode || ''
  orgForm.legalPerson = record.legalPerson || ''
  orgForm.establishedDate = record.establishedDate || ''
  orgForm.registerAddress = record.registerAddress || record.registeredAddress || ''
  orgForm.registeredCapital = record.registeredCapital || ''
  orgForm.contactName = record.contactName || ''
  orgForm.contactPhone = record.contactPhone || ''
  orgForm.area = record.area || record.region || ''
  orgForm.address = record.address || ''
  orgForm.email = record.email || ''
  orgForm.serviceTypes = String(record.serviceType || record.enterpriseType || '')
    .split(/[、,\s]+/)
    .filter((item) => serviceOptions.includes(item))
  setBusinessLicenseFilesFromValue(record.businessLicenses || record.businessLicenseUrls || record.businessLicense || record.businessLicenseUrl || '')
}

function fillOrgFromEnterprise(detail: EnterpriseAuditDetail) {
  orgForm.userId = String((detail as unknown as Record<string, unknown>).userId || '')
  orgForm.enterpriseName = detail.enterpriseName
  orgForm.creditCode = detail.socialCreditCode
  orgForm.legalPerson = detail.legalPerson
  orgForm.establishedDate = detail.submitTime?.slice(0, 10) || ''
  orgForm.registerAddress = detail.registeredCapital ? detail.address : detail.address
  orgForm.registeredCapital = detail.registeredCapital || ''
  orgForm.contactName = detail.contactName
  orgForm.contactPhone = detail.contactPhone
  orgForm.area = [detail.province, detail.city, detail.district].filter(Boolean).join('')
  orgForm.address = detail.address
  orgForm.email = detail.email
  orgForm.serviceTypes = detail.serviceTypes.map(String).filter((item) => serviceOptions.includes(item))
  businessLicenseFiles.value = detail.businessLicense?.url
    ? [
        {
          id: detail.businessLicense.id || 'business-license',
          url: detail.businessLicense.url,
          name: detail.businessLicense.name || getFileNameFromUrl(detail.businessLicense.url) || '营业执照',
          mimeType: detail.businessLicense.fileType || '',
        },
      ]
    : []
  syncBusinessLicenseValue()
  certRows.value = detail.qualifications.map((item) => {
    const certUrl = detail.qualificationFiles.find((file) => file.id === item.id)?.url || ''
    return {
      id: item.id,
      enterpriseName: detail.enterpriseName,
      certificateNo: item.number,
      qualificationType: item.name,
      issuingAuthority: '中国xxx',
      serviceScope: '这个是服务范围xxxxxxx',
      validDate: item.validUntil?.slice(0, 10) || '',
      certFile: certUrl,
      certFiles: createUploadAssetsFromValue(certUrl),
    }
  })
}

function backToList() {
  mode.value = 'list'
  void loadData()
}

function getSubmitTargetName() {
  if (activeTab.value === 'personal') return '用户实名'
  if (activeTab.value === 'enterprise') return '企业认证'
  return '机构认证'
}

function getSubmitErrorText(error: unknown) {
  const source = error && typeof error === 'object' ? (error as Record<string, unknown>) : {}
  const response = source.response && typeof source.response === 'object' ? (source.response as Record<string, unknown>) : {}
  const data = response.data && typeof response.data === 'object' ? (response.data as Record<string, unknown>) : {}
  const message = String(data.message || source.message || '')

  if (message === 'Network Error' || (!response.status && source.request)) {
    return `${getSubmitTargetName()}提交接口暂不可用，请检查后端服务或接口地址`
  }

  return message || `${getSubmitTargetName()}提交失败`
}

function validateAgencyForm() {
  if (mode.value === 'create' && !orgForm.userId) {
    ElMessage.warning('请选择认证所属用户')
    return false
  }

  if (!orgForm.enterpriseName || !orgForm.creditCode || !orgForm.contactPhone) {
    ElMessage.warning('请填写机构名称、统一社会信用代码和联系电话')
    return false
  }

  if (!UNIFIED_SOCIAL_CODE_PATTERN.test(orgForm.creditCode)) {
    ElMessage.warning('统一社会信用代码需为 18 位数字或大写字母')
    return false
  }

  if (!MOBILE_PATTERN.test(orgForm.contactPhone)) {
    ElMessage.warning('联系电话需为 11 位手机号')
    return false
  }

  if (orgForm.establishedDate && !/^\d{4}-\d{2}-\d{2}$/.test(orgForm.establishedDate)) {
    ElMessage.warning('成立日期需为 YYYY-MM-DD 格式')
    return false
  }

  const invalidCert = certRows.value.find((item) => item.validDate && !/^\d{4}-\d{2}-\d{2}$/.test(item.validDate))
  if (invalidCert) {
    ElMessage.warning('资质有效期需为 YYYY-MM-DD 格式')
    return false
  }

  const certNos = certRows.value.map((item) => item.certificateNo.trim()).filter(Boolean)
  if (new Set(certNos).size !== certNos.length) {
    ElMessage.warning('资质证书编号不能重复')
    return false
  }

  return true
}

async function submitForm() {
  submitting.value = true
  try {
    if (activeTab.value === 'personal') {
      const payload = {
        userId: mode.value === 'create' ? realNameForm.mobile : currentId.value,
        mobile: realNameForm.mobile,
        realName: realNameForm.realName,
        idCardNo: realNameForm.idCardNo,
        frontUrl: realNameForm.frontUrl,
        backUrl: realNameForm.backUrl,
      }
      if (mode.value === 'create') await createRealNameCertification(payload, { silentError: true })
      else await updateRealNameCertification(currentId.value, payload, { silentError: true })
    } else if (activeTab.value === 'institution' && !institutionUsesEnterpriseFallback.value) {
      if (!validateAgencyForm()) return
      const payload = buildAgencyPayload()
      if (mode.value === 'create') await createCertificationAgency(payload, { silentError: true })
      else await updateCertificationAgency(currentId.value, payload, { silentError: true })
    } else {
      if (!validateAgencyForm()) return
      if (mode.value === 'create') await createEnterpriseCertification(buildEnterpriseRegisterPayload(), { silentError: true })
      else await updateEnterpriseProfile(buildEnterpriseProfile(), { silentError: true })
    }
    ElMessage.success(mode.value === 'create' ? '提交成功' : '保存成功')
    backToList()
  } catch (error) {
    ElMessage.error(getSubmitErrorText(error))
  } finally {
    submitting.value = false
  }
}

function buildAgencyPayload() {
  const businessLicenseUrls = businessLicenseFiles.value.map((item) => item.url).filter(Boolean)
  return {
    userId: orgForm.userId,
    institutionName: orgForm.enterpriseName,
    unifiedCreditCode: orgForm.creditCode,
    legalPerson: orgForm.legalPerson,
    establishDate: orgForm.establishedDate,
    registeredAddress: orgForm.registerAddress,
    registeredCapital: orgForm.registeredCapital,
    contactName: orgForm.contactName,
    contactPhone: orgForm.contactPhone,
    region: orgForm.area,
    address: orgForm.address,
    email: orgForm.email,
    serviceTypes: orgForm.serviceTypes,
    businessLicense: businessLicenseUrls[0] || orgForm.businessLicense,
    qualifications: certRows.value.map((item) => ({
      certNo: item.certificateNo,
      qualificationType: item.qualificationType,
      issuingAuthority: item.issuingAuthority,
      serviceScope: item.serviceScope,
      expireDate: item.validDate,
      certFile: item.certFiles[0]?.url || item.certFile,
    })),
  }
}

function buildEnterpriseProfile(): EnterpriseProfile {
  const businessLicenseUrl = businessLicenseFiles.value[0]?.url || orgForm.businessLicense
  const firstCert = certRows.value[0]
  const firstCertFile = firstCert?.certFiles[0]?.url || firstCert?.certFile || ''
  return {
    enterpriseId: currentId.value,
    enterpriseName: orgForm.enterpriseName,
    enterpriseType: activeTab.value === 'institution' ? '机构' : '企业',
    socialCreditCode: orgForm.creditCode,
    legalPerson: orgForm.legalPerson,
    contactName: orgForm.contactName,
    contactPhone: orgForm.contactPhone,
    email: orgForm.email,
    region: orgForm.area,
    address: orgForm.address || orgForm.registerAddress,
    registeredCapital: orgForm.registeredCapital,
    serviceRange: orgForm.serviceTypes.join(','),
    qualification: certRows.value.map((item) => item.qualificationType).filter(Boolean).join('/'),
    certFileUrl: firstCertFile,
    certNo: firstCert?.certificateNo,
    certExpiry: firstCert?.validDate,
    certScope: firstCert?.serviceScope,
    serviceTypes: [] as EnterpriseProfile['serviceTypes'],
    businessLicense: businessLicenseUrl
      ? { id: 'business-license', name: '营业执照', url: businessLicenseUrl, fileType: 'image' }
      : undefined,
    qualificationFiles: certRows.value.flatMap((item) =>
      (item.certFiles.length ? item.certFiles : createUploadAssetsFromValue(item.certFile)).map((file) => ({
        id: file.id || item.id || item.certificateNo,
        name: item.qualificationType || file.name || item.certificateNo,
        url: file.url,
        fileType: file.mimeType || 'image',
      })),
    ),
  }
}

function buildEnterpriseRegisterPayload() {
  const businessLicenseUrls = businessLicenseFiles.value.map((item) => item.url).filter(Boolean)
  const qualificationFiles = certRows.value.flatMap((item) =>
    (item.certFiles.length ? item.certFiles : createUploadAssetsFromValue(item.certFile)).map((file) => ({
      fileUrl: file.url,
      fileName: file.name,
      certNo: item.certificateNo,
      certName: item.qualificationType,
      expireDate: item.validDate,
      remark: item.serviceScope || undefined,
    })),
  )
  const firstCert = certRows.value[0]
  const firstCertFile = firstCert?.certFiles[0]?.url || firstCert?.certFile || ''

  return {
    userId: orgForm.userId,
    enterpriseName: orgForm.enterpriseName,
    unifiedCreditCode: orgForm.creditCode,
    businessLicense: businessLicenseUrls[0] || orgForm.businessLicense,
    businessLicenses: businessLicenseUrls,
    businessLicenseUrls,
    legalPerson: orgForm.legalPerson,
    establishDate: orgForm.establishedDate,
    contactName: orgForm.contactName,
    contactPhone: orgForm.contactPhone,
    enterpriseType: 1,
    region: orgForm.area,
    address: orgForm.address || orgForm.registerAddress,
    introduction: '',
    qualification: certRows.value.map((item) => item.qualificationType).filter(Boolean).join('/'),
    certFileUrl: firstCertFile,
    certNo: firstCert?.certificateNo,
    certExpiry: firstCert?.validDate,
    certScope: firstCert?.serviceScope,
    email: orgForm.email,
    registeredCapital: orgForm.registeredCapital,
    qualificationFiles,
    serviceRange: orgForm.serviceTypes.join('、'),
  }
}

async function submitAudit(passed?: boolean) {
  const finalPassed = passed ?? auditForm.result === 'approved'
  submitting.value = true
  try {
    if (activeTab.value === 'personal') {
      await auditRealNameCertification(currentId.value, {
        passed: finalPassed,
        remark: auditForm.remark || undefined,
      })
    } else if (activeTab.value === 'institution' && !institutionUsesEnterpriseFallback.value) {
      await updateCertificationAgency(currentId.value, {
        ...buildAgencyPayload(),
        auditStatus: finalPassed ? 'approved' : 'rejected',
        passed: finalPassed,
        rejectReason: finalPassed ? undefined : auditForm.remark || undefined,
      })
    } else {
      await submitEnterpriseAuditAction({
        auditId: currentId.value,
        action: finalPassed ? AuditAction.Approve : AuditAction.Reject,
        remark: auditForm.remark,
      })
    }
    ElMessage.success(finalPassed ? '审核通过' : '审核不通过')
    backToList()
  } finally {
    submitting.value = false
  }
}

async function removeRow(row: CertListRow | RealNameRow) {
  try {
    await ElMessageBox.confirm('确认删除该认证信息吗?', '提示', { type: 'warning' })
  } catch {
    return
  }
  if (activeTab.value === 'personal') await deleteRealNameCertification(row.id)
  else if (activeTab.value === 'institution' && !institutionUsesEnterpriseFallback.value)
    await deleteCertificationAgency(row.id)
  else await deleteEnterpriseCertification(row.id)
  ElMessage.success('删除成功')
  await loadData()
}

async function addCertRow() {
  const nextRow = {
    ...certDraft,
    id: certDraft.id || `cert-${Date.now()}`,
    enterpriseName: certDraft.enterpriseName || orgForm.enterpriseName,
    certFiles: [...certDraft.certFiles],
  }
  syncCertFileValue(nextRow)

  if (currentId.value && nextRow.certificateNo) {
    const created = await createEnterpriseCertificate(currentId.value, {
      id: nextRow.id,
      certType: nextRow.qualificationType || 'OTHER',
      certNo: nextRow.certificateNo,
      certName: nextRow.qualificationType || nextRow.certificateNo,
      certFile: nextRow.certFile,
      expireDate: nextRow.validDate,
    })
    nextRow.id = String(created.id || nextRow.id)
  }

  certRows.value.push(nextRow)
  Object.assign(certDraft, {
    id: '',
    enterpriseName: '',
    certificateNo: '',
    qualificationType: '',
    issuingAuthority: '',
    serviceScope: '',
    validDate: '',
    certFile: '',
    certFiles: [],
  })
}

function updateCertRow(index: number) {
  const current = certRows.value[index]
  if (!current) return
  Object.assign(certDraft, {
    ...current,
    certFiles: [...current.certFiles],
  })
  certRows.value.splice(index, 1)
  if (editingCertIndex.value === index) editingCertIndex.value = -1
  else if (editingCertIndex.value > index) editingCertIndex.value -= 1
  ElMessage.info('已载入当前证书，请修改后点击保存')
}

async function deleteCertRow(index: number) {
  const current = certRows.value[index]
  if (!current) return

  if (currentId.value && current.id) {
    await deleteEnterpriseCertificate(currentId.value, current.id)
  }

  revokeUploadAssets(current.certFiles)
  certRows.value.splice(index, 1)
  ElMessage.success('资质证书已删除')
}

function startAppendCertRow() {
  if (editingCertIndex.value !== -1) {
    ElMessage.warning('请先保存当前正在编辑的资质证书')
    return
  }

  certRows.value.push({
    id: `cert-${Date.now()}`,
    enterpriseName: orgForm.enterpriseName,
    certificateNo: '',
    qualificationType: '',
    issuingAuthority: '',
    serviceScope: '',
    validDate: '',
    certFile: '',
    certFiles: [],
  })
  editingCertIndex.value = certRows.value.length - 1
}

function editCertRowInline(index: number) {
  if (editingCertIndex.value !== -1 && editingCertIndex.value !== index) {
    ElMessage.warning('请先保存当前正在编辑的资质证书')
    return
  }
  editingCertIndex.value = index
}

async function saveCertRowInline(index: number) {
  const current = certRows.value[index]
  if (!current) return

  current.enterpriseName = current.enterpriseName || orgForm.enterpriseName

  if (currentId.value && current.certificateNo) {
    syncCertFileValue(current)
    const created = await createEnterpriseCertificate(currentId.value, {
      id: current.id,
      certType: current.qualificationType || 'OTHER',
      certNo: current.certificateNo,
      certName: current.qualificationType || current.certificateNo,
      certFile: current.certFile,
      expireDate: current.validDate,
    })
    current.id = String(created.id || current.id)
  }

  editingCertIndex.value = -1
  ElMessage.success('资质证书已保存')
}

function isEmptyLocalCert(row: CertRecord) {
  return (
    row.id.startsWith('cert-') &&
    !row.certificateNo &&
    !row.qualificationType &&
    !row.issuingAuthority &&
    !row.serviceScope &&
    !row.validDate &&
    !row.certFile
  )
}

function cancelCertEdit(index: number) {
  const current = certRows.value[index]
  if (current && isEmptyLocalCert(current)) {
    certRows.value.splice(index, 1)
  }
  editingCertIndex.value = -1
}

function chooseCertFile(index: number) {
  certUploadIndex.value = index
  certInput.value?.click()
}

async function removeCertRowInline(index: number) {
  await deleteCertRow(index)
  if (editingCertIndex.value === index) editingCertIndex.value = -1
  else if (editingCertIndex.value > index) editingCertIndex.value -= 1
}

async function uploadFromInput(event: Event, type: 'license' | 'cert' | 'front' | 'back') {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return

  const uploadFiles = type === 'front' || type === 'back' ? files.slice(0, 1) : files

  for (const file of uploadFiles) {
    const uploaded =
      type === 'license'
        ? await uploadLicenseFile(file)
        : type === 'cert'
          ? await uploadCertFile(file)
          : await uploadIdCardFile(file)
    const url = uploaded.url || uploaded.objectName || uploaded.fileKey || ''

    if (type === 'license') {
      businessLicenseFiles.value.push(createUploadAsset(url, file))
      syncBusinessLicenseValue()
    }
    if (type === 'cert') {
      const targetRow = certRows.value[certUploadIndex.value]
      const asset = createUploadAsset(url, file)
      if (targetRow) {
        targetRow.certFiles.push(asset)
        syncCertFileValue(targetRow)
      } else {
        certDraft.certFiles.push(asset)
        syncCertFileValue(certDraft)
      }
    }
    if (type === 'front') realNameForm.frontUrl = url
    if (type === 'back') realNameForm.backUrl = url
  }

  if (type === 'cert') certUploadIndex.value = -1
  ElMessage.success('上传成功')
}

function maskMobile(mobile?: string) {
  if (!mobile) return '-'
  return mobile.replace(/^(\d{3})\d{4}(\d+)/, '$1****$2')
}

function exportCsv() {
  const rows = activeTab.value === 'personal' ? personalRows.value : tableData.value
  const csv = rows.map((row) => Object.values(row).slice(0, 9).join(',')).join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${tabs.find((item) => item.value === activeTab.value)?.label}-${Date.now()}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

onMounted(() => {
  void loadData()
})

onBeforeUnmount(() => {
  revokeUploadAssets(businessLicenseFiles.value)
  revokeUploadAssets(certRows.value.flatMap((item) => item.certFiles))
  revokeUploadAssets(certDraft.certFiles)
})
</script>

<template>
  <section class="cert-page">
    <template v-if="mode === 'list'">
      <section class="cert-list-panel">
        <div class="cert-list-head">
          <div>
            <h1>用户认证</h1>
            <p>{{ activeTabLabel }}列表，共 {{ total }} 条记录</p>
          </div>
          <div class="cert-stat-strip">
            <div class="cert-stat-item primary">
              <span>当前页</span>
              <strong>{{ currentRowsCount }}</strong>
            </div>
            <div class="cert-stat-item success">
              <span>通过</span>
              <strong>{{ approvedCount }}</strong>
            </div>
            <div class="cert-stat-item warning">
              <span>待审核</span>
              <strong>{{ pendingCount }}</strong>
            </div>
            <div class="cert-stat-item danger">
              <span>不通过</span>
              <strong>{{ rejectedCount }}</strong>
            </div>
          </div>
        </div>

        <div class="cert-tabs">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            type="button"
            :class="{ active: activeTab === tab.value }"
            @click="switchTab(tab.value)"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="cert-toolbar">
          <div class="cert-search">
            <el-input v-model="query.keyword" class="cert-keyword" clearable placeholder="搜索名称、证件号、联系人、手机号" @keyup.enter="search" />
            <el-button type="primary" @click="search">搜索</el-button>
          </div>
          <div class="cert-actions">
            <el-button class="outline-button" @click="exportCsv">导出</el-button>
            <el-button type="primary" @click="openCreate">新增</el-button>
          </div>
        </div>

        <div
          ref="tableDragRef"
          class="cert-table-wrap"
          :class="{ dragging: tableDragging }"
          @pointerdown="handleTablePointerDown"
          @pointermove="handleTablePointerMove"
          @pointerup="handleTablePointerEnd"
          @pointercancel="handleTablePointerEnd"
        >
          <el-table
            v-if="activeTab !== 'personal'"
            v-loading="loading"
            :data="tableData"
            border
            class="cert-table"
            empty-text="暂无认证数据"
          >
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column :label="activeTab === 'institution' ? '机构名称' : '企业名称'" min-width="190" align="left">
              <template #default="{ row }">
                <button class="cert-cell strong" type="button" @click="openTextDialog(activeTab === 'institution' ? '机构名称' : '企业名称', row.name || '-')">
                  {{ row.name || '-' }}
                </button>
              </template>
            </el-table-column>
            <el-table-column label="统一社会信用代码" min-width="180" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('统一社会信用代码', row.creditCode || '-')">{{ row.creditCode || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="法人" width="90" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('法人', row.legalPerson || '-')">{{ row.legalPerson || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="注册地址" min-width="180" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('注册地址', row.registerAddress || '-')">{{ row.registerAddress || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="所在地区" min-width="150" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('所在地区', row.area || '-')">{{ row.area || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="联系人" width="96" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('联系人', row.contactName || '-')">{{ row.contactName || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="联系电话" min-width="140" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('联系电话', row.contactPhone || '-')">{{ row.contactPhone || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="审核状态" width="110" align="center">
              <template #default="{ row }">
                <span class="audit-pill" :class="statusClass(row.auditStatus)">{{ row.auditStatus || '--' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="提交认证时间" min-width="180" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('提交认证时间', row.submitTime || '-')">{{ row.submitTime || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="210" fixed="right" align="center">
              <template #default="{ row }">
                <div class="cert-action-group">
                  <button class="text-action primary" type="button" @click="openOrgMode(row, 'detail')">查看</button>
                  <button class="text-action warning" type="button" @click="openOrgMode(row, 'audit')">审核</button>
                  <button class="text-action" type="button" @click="openOrgMode(row, 'edit')">编辑</button>
                  <button class="text-action danger" type="button" @click="removeRow(row)">删除</button>
                </div>
              </template>
            </el-table-column>
          </el-table>

          <el-table v-else v-loading="loading" :data="personalRows" border class="cert-table personal-table" empty-text="暂无实名数据">
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column label="联系方式" min-width="140" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('联系方式', row.contact || '-')">{{ row.contact || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="真实姓名" min-width="140" align="center">
              <template #default="{ row }">
                <button class="cert-cell strong" type="button" @click="openTextDialog('真实姓名', row.realName || '-')">{{ row.realName || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="身份证号码" min-width="200" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('身份证号码', row.idCardNo || '-')">{{ row.idCardNo || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="身份证正面" min-width="130" align="center">
              <template #default="{ row }">
                <button class="file-chip" type="button" @click="openTextDialog('身份证正面文件', row.frontUrl || '-')">{{ row.frontUrl ? '已上传' : '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="身份证背面" min-width="130" align="center">
              <template #default="{ row }">
                <button class="file-chip" type="button" @click="openTextDialog('身份证背面文件', row.backUrl || '-')">{{ row.backUrl ? '已上传' : '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="审核状态" width="110" align="center">
              <template #default="{ row }">
                <span class="audit-pill" :class="statusClass(row.auditStatus)">{{ row.auditStatus || '--' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="提交认证时间" min-width="180" align="center">
              <template #default="{ row }">
                <button class="cert-cell" type="button" @click="openTextDialog('提交认证时间', row.submitTime || '-')">{{ row.submitTime || '-' }}</button>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="210" fixed="right" align="center">
              <template #default="{ row }">
                <div class="cert-action-group">
                  <button class="text-action primary" type="button" @click="openPersonalMode(row, 'detail')">查看</button>
                  <button class="text-action warning" type="button" @click="openPersonalMode(row, 'audit')">审核</button>
                  <button class="text-action" type="button" @click="openPersonalMode(row, 'edit')">编辑</button>
                  <button class="text-action danger" type="button" @click="removeRow(row)">删除</button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="cert-pagination">
          <el-pagination
            v-model:current-page="query.pageNum"
            v-model:page-size="query.pageSize"
            :total="total"
            :page-sizes="[10, 20, 50]"
            background
            layout="total, sizes, prev, pager, next, jumper"
            @current-change="handlePageChange"
            @size-change="handleSizeChange"
          />
        </div>
      </section>
    </template>

    <template v-else>
      <section class="cert-detail-panel">
        <div class="detail-head">
          <button class="back-btn" type="button" @click="backToList">‹ 返回</button>
          <h1>{{ pageTitle }}</h1>
          <div class="status-read">审核状态&nbsp;&nbsp;&nbsp;&nbsp;<span>{{ statusText }}</span></div>
        </div>

        <template v-if="isOrgTab">
        <div class="cert-form-card cert-form-card--basic">
          <div class="form-card-head">
            <div>
              <strong>基础信息</strong>
            </div>
          </div>
        <div v-if="isEditable" class="required-hint">
          <span class="required-mark">*</span>为必填内容
        </div>
        <div class="org-grid">
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>选择用户</div>
          <div class="value-cell">
            <el-select
              v-if="isEditable"
              v-model="orgForm.userId"
              class="user-select"
              clearable
              filterable
              remote
              reserve-keyword
              :loading="userOptionsLoading"
              placeholder="请选择用户"
              :remote-method="loadCertificationUsers"
              @visible-change="handleUserSelectVisibleChange"
            >
              <el-option
                v-for="user in userOptions"
                :key="user.id"
                :label="getCertificationUserLabel(user)"
                :value="user.id"
              />
            </el-select>
            <span v-else>{{ orgForm.userId || '-' }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>企业名称</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.enterpriseName" />
            <span v-else>{{ orgForm.enterpriseName }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>联系人</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.contactName" />
            <span v-else>{{ orgForm.contactName }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>统一社会信用代码</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.creditCode" />
            <span v-else>{{ orgForm.creditCode }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>联系电话</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.contactPhone" />
            <span v-else>{{ orgForm.contactPhone }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>法人</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.legalPerson" />
            <span v-else>{{ orgForm.legalPerson }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>所在地区</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.area" />
            <span v-else>{{ orgForm.area }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>成立日期</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.establishedDate" />
            <span v-else>{{ orgForm.establishedDate }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>详细地址</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.address" />
            <span v-else>{{ orgForm.address }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>注册地址</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.registerAddress" />
            <span v-else>{{ orgForm.registerAddress }}</span>
          </div>
          <div class="label-cell">企业邮箱</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.email" />
            <span v-else>{{ orgForm.email }}</span>
          </div>
          <div class="label-cell">注册资本</div>
          <div class="value-cell">
            <el-input v-if="isEditable" v-model="orgForm.registeredCapital" />
            <span v-else>{{ orgForm.registeredCapital }}</span>
          </div>
          <div class="label-cell"><span v-if="isEditable" class="required-mark">*</span>质量服务类型</div>
          <div class="value-cell service-cell">
            <el-checkbox-group v-model="orgForm.serviceTypes" :disabled="isReadonly">
              <el-checkbox v-for="item in serviceOptions" :key="item" :label="item" />
            </el-checkbox-group>
          </div>
        </div>
        </div>

        <div class="cert-form-card cert-form-card--media">
          <div class="form-card-head">
            <div>
              <strong>证照材料</strong>
            </div>
        </div>
        <div class="media-row">
          <div class="field-name">营业执照</div>
          <div class="upload-list">
            <article
              v-for="(file, index) in businessLicenseFiles"
              :key="file.id"
              class="upload-file-card"
            >
              <img v-if="isImageAsset(file)" :src="getAssetPreviewUrl(file)" :alt="file.name" />
              <span v-else class="file-card-name">{{ file.name }}</span>
              <button
                v-if="isEditable"
                class="file-remove-btn"
                type="button"
                aria-label="删除文件"
                @click.stop="removeBusinessLicenseFile(index)"
              >
                ×
              </button>
            </article>
            <button v-if="isEditable" class="upload-add-card" type="button" @click="businessInput?.click()">
              <span class="upload-add-icon">+</span>
              <span>添加文件</span>
            </button>
            <span v-if="!isEditable && !businessLicenseFiles.length" class="empty-file-text">暂无文件</span>
          </div>
          <input ref="businessInput" hidden multiple type="file" @change="uploadFromInput($event, 'license')" />
        </div>
        </div>

        <div v-if="activeTab === 'institution'" class="cert-form-card cert-form-card--certs">
        <div class="cert-section">
          <div class="form-card-head">
            <div>
              <strong>资质证书</strong>
            </div>
          </div>
          <div class="cert-section-head">
            <div class="field-name">资质证书</div>
            <button v-if="isEditable" class="small-primary" type="button" @click="startAppendCertRow">添加资质证书</button>
          </div>
          <table class="mini-table">
            <thead>
              <tr>
                <th>企业名称</th>
                <th>证书编号</th>
                <th>资质类型</th>
                <th>颁发单位</th>
                <th>服务范围</th>
                <th>有效期限</th>
                <th>证书文件</th>
                <th v-if="isEditable">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!certRows.length" class="cert-empty-row">
                <td :colspan="isEditable ? 8 : 7">
                  暂无资质证书，点击“添加资质证书”
                </td>
              </tr>
              <tr v-for="(item, index) in certRows" :key="item.id || index">
                <td>
                  <input v-if="editingCertIndex === index" v-model="item.enterpriseName" />
                  <span v-else>{{ item.enterpriseName }}</span>
                </td>
                <td>
                  <input v-if="editingCertIndex === index" v-model="item.certificateNo" />
                  <span v-else>{{ item.certificateNo }}</span>
                </td>
                <td>
                  <input v-if="editingCertIndex === index" v-model="item.qualificationType" />
                  <span v-else>{{ item.qualificationType }}</span>
                </td>
                <td>
                  <input v-if="editingCertIndex === index" v-model="item.issuingAuthority" />
                  <span v-else>{{ item.issuingAuthority }}</span>
                </td>
                <td>
                  <input v-if="editingCertIndex === index" v-model="item.serviceScope" />
                  <span v-else>{{ item.serviceScope }}</span>
                </td>
                <td>
                  <input v-if="editingCertIndex === index" v-model="item.validDate" />
                  <span v-else>{{ item.validDate }}</span>
                </td>
                <td>
                  <div class="table-file-list">
                    <span v-if="!item.certFiles.length" class="empty-file-text">暂无文件</span>
                    <span v-for="(file, fileIndex) in item.certFiles" :key="file.id" class="table-file-chip">
                      <button
                        class="table-file-name"
                        type="button"
                        @click="openTextDialog('证书文件', getAssetPreviewUrl(file))"
                      >
                        {{ file.name }}
                      </button>
                      <button
                        v-if="isEditable"
                        class="table-file-remove"
                        type="button"
                        aria-label="删除文件"
                        @click="removeCertFile(index, fileIndex)"
                      >
                        ×
                      </button>
                    </span>
                    <button v-if="isEditable" class="file-add-btn" type="button" @click="chooseCertFile(index)">
                      添加文件
                    </button>
                  </div>
                </td>
                <td v-if="isEditable">
                  <div class="operation-inline">
                    <template v-if="editingCertIndex === index">
                      <button class="text-action" type="button" @click="saveCertRowInline(index)">保存</button>
                      <button class="text-action" type="button" @click="cancelCertEdit(index)">取消</button>
                      <button class="text-action" type="button" @click="removeCertRowInline(index)">删除</button>
                    </template>
                    <template v-else>
                      <button class="text-action" type="button" @click="editCertRowInline(index)">编辑</button>
                      <button class="text-action" type="button" @click="removeCertRowInline(index)">删除</button>
                    </template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <input ref="certInput" hidden multiple type="file" @change="uploadFromInput($event, 'cert')" />
        </div>
        </div>
        </template>

        <template v-else>
          <div class="real-card">
            <div class="section-title">
              <strong>实名基础信息</strong>
              <span>请填写用户身份信息，并上传身份证正反面。</span>
            </div>
            <div v-if="isEditable" class="required-hint real-required-hint">
              <span class="required-mark">*</span>为必填内容
            </div>
            <div class="real-form">
              <label>
                <span><span v-if="isEditable" class="required-mark">*</span>手机号</span>
                <el-input v-model="realNameForm.mobile" :disabled="isReadonly" placeholder="请输入手机号" />
              </label>
              <label>
                <span><span v-if="isEditable" class="required-mark">*</span>真实姓名</span>
                <el-input v-model="realNameForm.realName" :disabled="isReadonly" placeholder="请输入真实姓名" />
              </label>
              <label>
                <span><span v-if="isEditable" class="required-mark">*</span>身份证号</span>
                <el-input v-model="realNameForm.idCardNo" :disabled="isReadonly" placeholder="请输入身份证号" />
              </label>
            </div>
          </div>
          <div class="idcard-card">
            <div class="section-title">
              <strong>身份证照片</strong>
              <span>支持 png、jpg、pdf，点击卡片上传或替换。</span>
            </div>
            <div class="idcard-row">
              <button class="idcard-box" type="button" @click="frontInput?.click()">
                <span>身份证正面</span>
                <img v-if="realNameForm.frontUrl" :src="realNameForm.frontUrl" alt="身份证正面" />
                <img v-else class="id-placeholder-image" src="/id-card-front.png" alt="身份证正面示意" />
              </button>
              <button class="idcard-box" type="button" @click="backInput?.click()">
                <span>身份证背面</span>
                <img v-if="realNameForm.backUrl" :src="realNameForm.backUrl" alt="身份证背面" />
                <img v-else class="id-placeholder-image" src="/id-card-back.png" alt="身份证背面示意" />
              </button>
              <input ref="frontInput" hidden type="file" @change="uploadFromInput($event, 'front')" />
              <input ref="backInput" hidden type="file" @change="uploadFromInput($event, 'back')" />
            </div>
          </div>
        </template>

        <div v-if="isAudit || mode === 'edit' || isReadonly" class="audit-block">
          <label class="audit-remark">
            <span>审核说明</span>
            <textarea v-model="auditForm.remark" :readonly="isReadonly" placeholder="请输入审核不通过原因"></textarea>
          </label>
        </div>

        <div class="bottom-actions">
          <el-button v-if="mode === 'create'" class="bottom-btn" @click="backToList">返回</el-button>
          <el-button v-if="mode === 'create'" class="bottom-btn" type="primary" :loading="submitting" @click="submitForm">提交</el-button>
          <el-button v-if="mode === 'edit'" class="bottom-btn" @click="backToList">取消</el-button>
          <el-button v-if="mode === 'edit'" class="bottom-btn" type="primary" :loading="submitting" @click="submitForm">保存</el-button>
          <el-button v-if="mode === 'audit'" class="bottom-btn reject-btn" :loading="submitting" @click="submitAudit(false)">审核不通过</el-button>
          <el-button v-if="mode === 'audit'" class="bottom-btn" type="primary" :loading="submitting" @click="submitAudit(true)">审核通过</el-button>
        </div>
      </section>
    </template>

    <el-dialog v-model="textDialogVisible" :title="textDialogTitle" width="560px" class="cert-text-dialog">
      <div class="cert-full-text">{{ textDialogContent }}</div>
    </el-dialog>
  </section>
</template>

<style lang="scss">
.cert-page {
  min-height: calc(100vh - 64px);
  padding: 18px 20px 42px;
  background: #eef4ff;
  color: #0b2451;
  box-sizing: border-box;
  --cert-left: 76px;
  --cert-main-width: min(1160px, calc(100vw - 330px));
}

.cert-page .cert-list-panel {
  min-height: calc(100vh - 118px);
  padding: 24px 26px 28px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 10px 26px rgb(21 58 122 / 6%);
}

.cert-page .cert-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 16px;
}

.cert-page .cert-list-head h1 {
  margin: 0;
  color: #0b2451;
  font-size: 22px;
  font-weight: 800;
}

.cert-page .cert-list-head p {
  margin: 8px 0 0;
  color: #66758f;
  font-size: 13px;
}

.cert-page .cert-stat-strip {
  display: grid;
  grid-template-columns: repeat(4, 112px);
  gap: 10px;
}

.cert-page .cert-stat-item {
  height: 58px;
  padding: 9px 12px;
  border: 1px solid #dce7fb;
  border-radius: 7px;
  background: #f8fbff;
  box-sizing: border-box;
}

.cert-page .cert-stat-item span {
  display: block;
  color: #66758f;
  font-size: 12px;
}

.cert-page .cert-stat-item strong {
  display: block;
  margin-top: 4px;
  color: #0b2451;
  font-size: 22px;
  line-height: 1;
}

.cert-page .cert-stat-item.primary {
  border-color: #b8d1ff;
  background: #f2f7ff;
}

.cert-page .cert-stat-item.success {
  border-color: #bfe8d4;
  background: #f4fcf8;
}

.cert-page .cert-stat-item.warning {
  border-color: #ffe2a8;
  background: #fffaf0;
}

.cert-page .cert-stat-item.danger {
  border-color: #ffc9cf;
  background: #fff6f7;
}

.cert-page .cert-tabs {
  display: flex;
  width: fit-content;
  min-width: 286px;
  border-bottom: 1px solid #d7dfed;
}

.cert-page .cert-tabs button {
  position: relative;
  min-width: 94px;
  height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1f3556;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}

.cert-page .cert-tabs button.active {
  color: #1f73ff;
}

.cert-page .cert-tabs button.active::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: #1f73ff;
}

.cert-page .cert-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 10px 0 8px;
  padding: 12px 14px;
  border: 1px solid #e2e9f5;
  border-radius: 6px;
  background: #f8fbff;
}

.cert-page .cert-search,
.cert-page .cert-actions {
  display: flex;
  gap: 8px;
}

.cert-page .cert-keyword {
  width: 320px;
}

.cert-page .cert-keyword .el-input__wrapper {
  height: 34px;
  border-radius: 4px;
  box-shadow: 0 0 0 1px #cdd7e8 inset;
}

.cert-page .el-button {
  min-width: 72px;
  height: 34px;
  border-radius: 4px;
  font-weight: 600;
}

.cert-page .el-button--primary {
  background: #1f73ff;
  border-color: #1f73ff;
}

.cert-page .outline-button {
  color: #1f73ff;
  border-color: #1f73ff;
  background: #fff;
}

.cert-page .cert-table {
  min-width: 1700px;
  border-radius: 6px;
  overflow: hidden;
  font-size: 14px;
}

.cert-page .personal-table {
  min-width: 1320px;
}

.cert-page .cert-table-wrap {
  position: relative;
  overflow-x: auto;
  cursor: default;
}

.cert-page .cert-table-wrap.dragging {
  cursor: ew-resize;
  user-select: none;
}

.cert-page .cert-table-wrap.dragging .cert-table {
  pointer-events: none;
}

.cert-page .cert-table .el-table__header th {
  height: 44px;
  background: #e9edf4;
  color: #0f2748;
  font-weight: 700;
}

.cert-page .cert-table .el-table__body td {
  height: 52px;
  color: #0f2748;
}

.cert-page .cert-table .el-table__row:hover td {
  background: #f7faff;
}

.cert-page .cert-cell {
  display: block;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: #0b2451;
  cursor: pointer;
  font: inherit;
  line-height: 22px;
  overflow: hidden;
  text-align: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cert-page .cert-cell:hover {
  color: #1f73ff;
}

.cert-page .cert-cell.strong {
  font-weight: 700;
}

.cert-page .audit-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 64px;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  box-sizing: border-box;
  font-size: 12px;
  font-weight: 700;
}

.cert-page .audit-pill.approved {
  border: 1px solid #a7d9c1;
  background: #effaf4;
  color: #16814a;
}

.cert-page .audit-pill.pending {
  border: 1px solid #ffe2a8;
  background: #fffaf0;
  color: #b56a00;
}

.cert-page .audit-pill.rejected {
  border: 1px solid #ffc9cf;
  background: #fff1f2;
  color: #e5484d;
}

.cert-page .audit-pill.unknown {
  border: 1px solid #e3e8ef;
  background: #f6f7f9;
  color: #667085;
}

.cert-page .file-chip {
  min-width: 58px;
  height: 24px;
  padding: 0 10px;
  border: 1px solid #d8e4f5;
  border-radius: 999px;
  background: #f6f9ff;
  color: #3267c7;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
}

.cert-page .file-chip:hover {
  border-color: #9fc1ff;
  background: #eaf2ff;
}

.cert-page .cert-action-group {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 184px;
  white-space: nowrap;
}

.cert-page .text-action {
  margin: 0;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: #f5f8ff;
  color: #005fff;
  cursor: pointer;
  font-size: 14px;
  line-height: 24px;
  font-weight: 600;
}

.cert-page .text-action:hover {
  border-color: #9fc1ff;
  background: #eaf2ff;
}

.cert-page .text-action.primary {
  background: #eaf2ff;
}

.cert-page .text-action.warning {
  color: #b56a00;
  background: #fff6e8;
}

.cert-page .text-action.danger {
  color: #e5484d;
  background: #fff1f2;
}

.cert-page .cert-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.cert-page .detail-head {
  display: grid;
  grid-template-columns: 72px 1fr auto;
  align-items: center;
  width: var(--cert-main-width);
  margin: 0 0 22px 0;
}

.cert-page .cert-detail-panel {
  position: relative;
  min-height: calc(100vh - 118px);
  padding: 26px 34px 128px;
  border-radius: 8px;
  background:
    linear-gradient(180deg, #fbfdff 0, #fff 172px),
    #fff;
  box-shadow: 0 10px 26px rgb(21 58 122 / 6%);
}

.cert-page .back-btn {
  border: 0;
  background: transparent;
  color: #0b2451;
  cursor: pointer;
  font-size: 15px;
  text-align: left;
}

.cert-page .detail-head h1 {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
}

.cert-page .status-read {
  display: inline-flex;
  align-items: center;
  gap: 16px;
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
}

.cert-page .status-read span {
  color: #1f73ff;
}

.cert-page .cert-form-card {
  width: var(--cert-main-width);
  margin: 0 0 18px var(--cert-left);
  padding: 18px 20px 20px;
  border: 1px solid #dfe8f6;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 20px rgb(22 73 154 / 5%);
  box-sizing: border-box;
}

.cert-page .cert-form-card--basic {
  padding-bottom: 18px;
}

.cert-page .cert-form-card--media {
  width: min(760px, var(--cert-main-width));
}

.cert-page .form-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid #edf2f8;
}

.cert-page .form-card-head strong {
  display: block;
  color: #0b2451;
  font-size: 17px;
  font-weight: 800;
  line-height: 1.2;
}

.cert-page .form-card-head span {
  display: block;
  margin-top: 6px;
  color: #6b7890;
  font-size: 13px;
  line-height: 1.4;
}

.cert-page .org-grid {
  display: grid;
  grid-template-columns: 178px minmax(230px, 1fr) 178px minmax(230px, 1fr);
  width: 100%;
  margin: 0;
  border-top: 1px solid #dfe5ee;
  border-left: 1px solid #dfe5ee;
  border-radius: 6px;
  overflow: hidden;
}

.cert-page .required-hint {
  display: flex;
  align-items: center;
  gap: 2px;
  margin: 0 0 8px;
  color: #5f6f89;
  font-size: 13px;
}

.cert-page .required-mark {
  color: #f04438;
  font-weight: 800;
}

.cert-page .real-required-hint {
  margin-top: -2px;
  margin-bottom: 14px;
}

.cert-page .label-cell,
.cert-page .value-cell {
  min-height: 36px;
  border-right: 1px solid #dfe5ee;
  border-bottom: 1px solid #dfe5ee;
  box-sizing: border-box;
}

.cert-page .label-cell {
  display: flex;
  align-items: center;
  padding: 0 12px;
  background: #f4f7fb;
  font-size: 13px;
  font-weight: 700;
}

.cert-page .value-cell {
  display: flex;
  align-items: center;
  padding: 0 10px;
  background: #fff;
  font-size: 13px;
  min-width: 0;
}

.cert-page .value-cell > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cert-page .value-cell .el-input__wrapper {
  min-height: 32px;
  border-radius: 3px;
  box-shadow: 0 0 0 1px #dce5f2 inset;
}

.cert-page .service-cell .el-checkbox {
  margin-right: 10px;
  height: 22px;
}

.cert-page .audit-block {
  margin-left: var(--cert-left);
}

.cert-page .media-row {
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  width: 100%;
  margin-top: 0;
  padding: 14px 16px 16px;
  border: 1px solid #e1e8f3;
  border-radius: 6px;
  background: #f8fbff;
  box-sizing: border-box;
}

.cert-page .field-name {
  padding-top: 6px;
  font-size: 13px;
  font-weight: 700;
}

.cert-page .upload-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}

.cert-page .upload-file-card,
.cert-page .upload-add-card {
  position: relative;
  width: 132px;
  height: 88px;
  border: 1px solid #d8e5f6;
  border-radius: 6px;
  background: #fff;
  overflow: hidden;
  box-sizing: border-box;
}

.cert-page .upload-file-card img,
.cert-page .idcard-box img:not(.id-placeholder-image) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cert-page .upload-add-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-style: dashed;
  background: linear-gradient(180deg, #fff 0%, #f8fbff 100%);
  color: #1f5ea8;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
}

.cert-page .upload-add-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #eaf2ff;
  box-shadow: inset 0 0 0 1px #b9d2fb;
  color: #1f5ea8;
  font-size: 22px;
  font-weight: 400;
  line-height: 1;
}

.cert-page .upload-add-card:hover {
  border-color: #6c9dff;
  box-shadow: 0 8px 18px rgb(31 115 255 / 10%);
  transform: translateY(-1px);
}

.cert-page .file-remove-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid rgb(255 255 255 / 80%);
  border-radius: 50%;
  background: rgb(15 23 42 / 64%);
  color: #fff;
  cursor: pointer;
  font-size: 18px;
  line-height: 18px;
  opacity: 0;
  transition:
    background 0.16s ease,
    opacity 0.16s ease;
}

.cert-page .upload-file-card:hover .file-remove-btn {
  opacity: 1;
}

.cert-page .file-remove-btn:hover {
  background: #ef4444;
}

.cert-page .file-card-name {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 12px;
  box-sizing: border-box;
  color: #0b2451;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
  text-align: center;
  word-break: break-all;
}

.cert-page .empty-file-text {
  color: #8a96a8;
  font-size: 13px;
}

.cert-page .cert-section {
  width: 100%;
  margin-top: 0;
  padding-top: 2px;
}

.cert-page .cert-section-head {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 36px;
  margin-bottom: 10px;
}

.cert-page .small-primary {
  min-width: 96px;
  height: 30px;
  padding: 0 14px;
  border: 0;
  border-radius: 3px;
  background: #1f73ff;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.cert-page .mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: center;
  table-layout: fixed;
  border: 1px solid #e3e8f0;
  background: #fff;
}

.cert-page .mini-table th {
  height: 38px;
  background: #eef0f4;
  color: #0f2748;
  border: 1px solid #e3e8f0;
  font-weight: 700;
}

.cert-page .mini-table td {
  height: 40px;
  padding: 0 6px;
  border: 1px solid #e3e8f0;
  color: #111827;
  word-break: break-all;
  box-sizing: border-box;
}

.cert-page .cert-empty-row td {
  height: 72px;
  color: #7a8799;
  background: #fbfcff;
  font-size: 13px;
}

.cert-page .mini-table th:last-child,
.cert-page .mini-table td:last-child {
  width: 150px;
  min-width: 150px;
  white-space: nowrap;
}

.cert-page .mini-table th:nth-child(7),
.cert-page .mini-table td:nth-child(7) {
  width: 88px;
}

.cert-page .mini-table th:nth-child(2),
.cert-page .mini-table td:nth-child(2),
.cert-page .mini-table th:nth-child(6),
.cert-page .mini-table td:nth-child(6) {
  width: 145px;
}

.cert-page .operation-inline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
}

.cert-page .mini-table input {
  width: 100%;
  height: 30px;
  border: 1px solid #dce5f2;
  border-radius: 3px;
  text-align: center;
  box-sizing: border-box;
  background: #fff;
}

.cert-page .table-file-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  min-width: 0;
}

.cert-page .table-file-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  overflow: hidden;
  border: 1px solid #d7e4f4;
  border-radius: 3px;
  background: #f8fbff;
}

.cert-page .table-file-name,
.cert-page .table-file-remove,
.cert-page .file-add-btn {
  height: 26px;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 12px;
}

.cert-page .table-file-name {
  max-width: 120px;
  padding: 0 8px;
  overflow: hidden;
  color: #1f5ea8;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cert-page .table-file-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  padding: 0;
  border-left: 1px solid #d7e4f4;
  color: #d92d20;
  font-size: 18px;
  line-height: 1;
}

.cert-page .table-file-remove:hover {
  background: #fff1f2;
}

.cert-page .file-add-btn {
  padding: 0 9px;
  border: 1px solid #c9dbf4;
  border-radius: 3px;
  background: #edf4ff;
  color: #2f5f9f;
  font-weight: 700;
}

.cert-page .real-form {
  display: grid;
  gap: 14px;
  width: 500px;
  margin: 0;
}

.cert-page .real-form label {
  display: grid;
  grid-template-columns: 92px 1fr;
  align-items: center;
  font-weight: 700;
}

.cert-page .real-form .el-input__wrapper {
  min-height: 36px;
  border-radius: 5px;
  box-shadow: 0 0 0 1px #d9e2ef inset;
}

.cert-page .idcard-row {
  display: flex;
  gap: 24px;
  margin: 0;
}

.cert-page .idcard-box {
  position: relative;
  width: 300px;
  height: 146px;
  border: 1px dashed #c8d1df;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
}

.cert-page .idcard-box:hover {
  border-color: #8fb8ff;
  background: #f8fbff;
}

.cert-page .idcard-box > span {
  position: absolute;
  left: 10px;
  top: 10px;
  color: #667085;
  font-weight: 700;
}

.cert-page .idcard-box .id-placeholder-image {
  display: block;
  width: 142px;
  height: 86px;
  margin: 36px auto 0;
  object-fit: contain;
}

.cert-page .real-card,
.cert-page .idcard-card {
  width: min(760px, var(--cert-main-width));
  margin-left: var(--cert-left);
  margin-bottom: 18px;
  padding: 20px 24px;
  border: 1px solid #dfe8f6;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 20px rgb(22 73 154 / 5%);
  box-sizing: border-box;
}

.cert-page .section-title {
  display: grid;
  gap: 5px;
  margin-bottom: 16px;
}

.cert-page .section-title strong {
  color: #0b2451;
  font-size: 16px;
}

.cert-page .section-title span {
  color: #6b7890;
  font-size: 13px;
}

.cert-page .audit-block {
  margin-top: 42px;
}

.cert-page .audit-remark {
  display: grid;
  grid-template-columns: 70px minmax(0, 1fr);
  align-items: start;
  width: var(--cert-main-width);
  font-weight: 700;
}

.cert-page .audit-remark textarea {
  height: 90px;
  padding: 12px;
  border: 1px solid #cfd6df;
  border-radius: 3px;
  resize: none;
}

.cert-page .bottom-actions {
  position: fixed;
  left: calc(var(--dj-sidebar-width, 188px) + 20px);
  right: 20px;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 14px 26px;
  border-top: 1px solid #e2e9f3;
  background: rgb(255 255 255 / 94%);
  box-shadow: 0 -10px 24px rgb(21 58 122 / 7%);
  backdrop-filter: blur(6px);
  z-index: 8;
}

.cert-page .bottom-btn {
  width: 120px;
  height: 38px;
  border-radius: 4px;
  font-weight: 700;
}

.cert-page .reject-btn {
  color: #f5222d;
  border: 0;
  background: #f3f4f6;
}

.cert-text-dialog .el-dialog {
  border-radius: 6px;
}

.cert-text-dialog .el-dialog__title {
  color: #0f2748;
  font-weight: 700;
}

.cert-text-dialog .cert-full-text {
  min-height: 72px;
  max-height: 420px;
  overflow: auto;
  padding: 14px 16px;
  border: 1px solid #e1e7f0;
  border-radius: 4px;
  background: #f8fbff;
  color: #0b2451;
  font-size: 15px;
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
