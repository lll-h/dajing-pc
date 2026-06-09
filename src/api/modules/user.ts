import {
  createClientPageResult,
  getRecordValue,
  normalizePageResult,
  toRecord,
} from '@/api/helper'
import type { EnterpriseUpgradeForm, EnterpriseUpgradeSummary } from '@/types/auth'
import type { PageResult } from '@/types/api'
import type { UserDetail, UserItem, UserQuery } from '@/types/business'
import { ACCOUNT_TYPE, normalizeAccountType } from '@/enum/role'
import { AccountStatus, UserType } from '@/enum/status'
import { formatDateTime } from '@/utils/date'
import { http } from '@/utils/request'
import { getCurrentUser as getCurrentAuthUser } from './auth'
import { uploadLicenseFile } from './file'

const adminApiPrefix = '/api/admin/admin'
const enterpriseNameCacheKey = 'dajing:user-enterprise-name-cache'

function compactPayload<T extends Record<string, unknown>>(payload: T) {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  ) as Partial<T>
}

function readEnterpriseNameCache() {
  if (typeof window === 'undefined') return {}

  try {
    const raw = window.localStorage.getItem(enterpriseNameCacheKey)
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function writeEnterpriseNameCache(cache: Record<string, string>) {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(enterpriseNameCacheKey, JSON.stringify(cache))
  } catch {
    // localStorage can be unavailable in private or restricted browser contexts.
  }
}

function buildEnterpriseNameCacheKeys(source: Record<string, unknown>) {
  const id = pickText(source, ['id', 'userId', 'accountId'])
  const username = pickText(source, ['username', 'account', 'loginAccount'])
  const phone = pickText(source, ['phone', 'mobile', 'contactPhone'])

  return [
    id ? `id:${id}` : '',
    username ? `username:${username}` : '',
    phone ? `phone:${phone}` : '',
  ].filter(Boolean)
}

function getCachedEnterpriseName(source: Record<string, unknown>) {
  const cache = readEnterpriseNameCache()
  return buildEnterpriseNameCacheKeys(source).map((key) => cache[key]).find(Boolean) || ''
}

export function rememberUserEnterpriseName(payload: Record<string, unknown>, enterpriseName?: string) {
  const name = String(enterpriseName || '').trim()
  if (!name) return

  const keys = buildEnterpriseNameCacheKeys(payload)
  if (!keys.length) return

  const cache = readEnterpriseNameCache()
  keys.forEach((key) => {
    cache[key] = name
  })
  writeEnterpriseNameCache(cache)
}

function normalizeUserStatus(value: unknown) {
  const text = String(value ?? '').trim().toUpperCase()
  if (['1', 'DISABLED', 'DISABLE', 'OFF', 'FALSE', AccountStatus.Disabled.toUpperCase()].includes(text)) {
    return AccountStatus.Disabled
  }
  return AccountStatus.Enabled
}

function normalizeAdminUserType(value: unknown) {
  if (value === UserType.Personal) return 0
  if (value === UserType.Enterprise) return 3

  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : undefined
}

function normalizeCertificationStatus(value: unknown): UserItem['certificationStatus'] {
  const text = String(value ?? '').trim().toUpperCase()
  if (['APPROVED', 'PASS', 'PASSED', 'ENABLE', 'ENABLED', '1'].includes(text)) return 'approved'
  if (['REJECTED', 'REJECT', 'FAIL', 'FAILED', '2', '3'].includes(text)) return 'rejected'
  if (['PENDING', 'REVIEWING', 'AUDITING', '0'].includes(text)) return 'reviewing'
  return 'not_started'
}

function normalizeUserGroup(
  source: Record<string, unknown>,
  accountType: UserItem['accountType'],
): UserItem['accountGroup'] {
  const rawUserType = Number(
    getRecordValue(source, ['userType', 'user_type', 'accountType', 'account_type']) ?? -1,
  )
  const rawUserTypeText = String(
    getRecordValue(source, ['userType', 'user_type', 'accountType', 'account_type', 'currentIdentity']) ?? '',
  ).toUpperCase()

  if (accountType === ACCOUNT_TYPE.operator || rawUserType === 4 || rawUserTypeText.includes('OPERATOR')) {
    return 'operator'
  }

  if (
    accountType === ACCOUNT_TYPE.enterprise ||
    [1, 2, 3].includes(rawUserType) ||
    ['ENTERPRISE', 'INSTITUTION'].some((type) => rawUserTypeText.includes(type))
  ) {
    return 'enterprise'
  }

  return 'personal'
}

function toText(value: unknown) {
  return value === undefined || value === null ? '' : String(value)
}

function pickText(source: Record<string, unknown>, keys: string[]) {
  return toText(getRecordValue(source, keys)).trim()
}

function looksLikeEnterpriseName(value: string) {
  return /公司|企业|机构|协会|中心|检测|科技|研究院|实验室|分公司|有限公司|集团|质检|计量|标准化/.test(
    value,
  )
}

function inferEnterpriseName(source: Record<string, unknown>) {
  const explicit = pickText(source, [
    'enterpriseName',
    'companyName',
    'company',
    'orgName',
    'organizationName',
    'institutionName',
    'enterprise_name',
    'institution_name',
  ])
  if (explicit) return explicit

  const nameCandidates = [
    pickText(source, ['name']),
    pickText(source, ['nickname', 'nickName']),
    pickText(source, ['realName', 'real_name']),
  ].filter(Boolean)

  return (
    nameCandidates.find((item) => looksLikeEnterpriseName(item)) ||
    nameCandidates.find((item) => !/^\d+$/.test(item)) ||
    ''
  )
}

function clearIfEnterpriseName(value: string, enterpriseName: string) {
  if (!value || !enterpriseName) return value
  return value === enterpriseName ? '' : value
}

function isPersonalAccount(item: UserItem) {
  return item.accountGroup === 'personal'
}

function isEnterpriseAccount(item: UserItem) {
  return item.accountGroup === 'enterprise'
}

function normalizeUserItem(raw: unknown): UserItem {
  const source = toRecord(raw)
  const accountType = normalizeAccountType(
    getRecordValue(source, ['accountType', 'account_type', 'userType', 'user_type']) as
      | string
      | number
      | null
      | undefined,
  )
  const enterpriseTags = Array.isArray(source.enterpriseTags)
    ? (source.enterpriseTags as UserItem['enterpriseCapabilities'])
    : []
  const roleNames = Array.isArray(source.roleNames)
    ? (source.roleNames as string[])
    : Array.isArray(source.roleCodes)
      ? (source.roleCodes as string[])
      : Array.isArray(source.roles)
        ? (source.roles as string[])
        : []
  const accountGroup = normalizeUserGroup(source, accountType)
  const rawUsername = pickText(source, ['username', 'account', 'loginAccount'])
  const rawRealName = pickText(source, ['realName', 'real_name', 'contactName'])
  const rawNickname = pickText(source, ['nickname', 'nickName'])
  const rawName = pickText(source, ['name'])
  const enterpriseName = accountGroup === 'enterprise'
    ? inferEnterpriseName(source) || getCachedEnterpriseName(source)
    : ''
  const username =
    accountGroup === 'enterprise'
      ? clearIfEnterpriseName(rawUsername, enterpriseName)
      : rawUsername
  const realName =
    accountGroup === 'enterprise'
      ? clearIfEnterpriseName(rawRealName, enterpriseName)
      : rawRealName || rawName
  const nickname =
    accountGroup === 'enterprise'
      ? clearIfEnterpriseName(rawNickname, enterpriseName)
      : rawNickname

  return {
    id: String(getRecordValue(source, ['id', 'userId']) || ''),
    userType: accountGroup === 'enterprise' ? UserType.Enterprise : UserType.Personal,
    accountGroup,
    accountType,
    currentIdentity: source.currentIdentity as UserItem['currentIdentity'],
    enterpriseId: getRecordValue(source, ['enterpriseId', 'certificationId'])
      ? String(getRecordValue(source, ['enterpriseId', 'certificationId']))
      : undefined,
    username,
    realName,
    nickname,
    realNameVerified: Boolean(getRecordValue(source, ['realNameVerified', 'verified', 'certified'])),
    name:
      accountGroup === 'enterprise'
        ? realName || nickname || username || enterpriseName
        : rawName || realName || nickname || username || pickText(source, ['phone']),
    mobile: String(getRecordValue(source, ['mobile', 'phone']) || ''),
    email: source.email ? String(source.email) : undefined,
    enterpriseName: enterpriseName || undefined,
    socialCreditCode: getRecordValue(source, ['socialCreditCode', 'unifiedCreditCode'])
      ? String(getRecordValue(source, ['socialCreditCode', 'unifiedCreditCode']))
      : undefined,
    enterpriseCapabilities: enterpriseTags,
    certificationStatus: normalizeCertificationStatus(
      getRecordValue(source, [
        'certStatus',
        'certificationStatus',
        'realNameStatus',
        'auditStatus',
        'status',
      ]),
    ),
    sourceLabel: source.sourceLabel ? String(source.sourceLabel) : undefined,
    riskLabel: source.riskLabel ? String(source.riskLabel) : undefined,
    roleNames,
    status: normalizeUserStatus(source.status),
    createdAt: formatDateTime(getRecordValue(source, ['createdAt', 'createTime']), { fallback: '' }),
    lastLoginTime: source.lastLoginTime ? formatDateTime(source.lastLoginTime) : undefined,
  }
}

export function getUserList(params?: UserQuery): Promise<PageResult<UserItem>> {
  const shouldUseClientFilter = Boolean(params?.userType)
  const pageNum = Number(params?.pageNum || 1)
  const pageSize = Number(params?.pageSize || 10)

  return http<unknown>({
    url: `${adminApiPrefix}/users`,
    method: 'get',
    silentError: true,
    params: {
      keyword: params?.keyword || undefined,
      status:
        params?.accountStatus === AccountStatus.Enabled
          ? 0
          : params?.accountStatus === AccountStatus.Disabled
            ? 1
            : undefined,
      userType:
        params?.userType === UserType.Personal
          ? 0
          : params?.userType === UserType.Enterprise
            ? 3
            : undefined,
      pageNum: shouldUseClientFilter ? 1 : pageNum,
      page: shouldUseClientFilter ? 1 : pageNum,
      pageSize: shouldUseClientFilter ? Math.max(pageSize * 10, 200) : pageSize,
      size: shouldUseClientFilter ? Math.max(pageSize * 10, 200) : pageSize,
    },
  }).then((res) => {
    const page = normalizePageResult(res, normalizeUserItem, params)
    const filtered = params?.userType
      ? page.list.filter((item) =>
          params.userType === UserType.Personal ? isPersonalAccount(item) : isEnterpriseAccount(item),
        )
      : page.list

    if (!shouldUseClientFilter) return page

    return createClientPageResult(filtered, params)
  })
}

export function getUserDetail(id: string): Promise<UserDetail> {
  return http<unknown>({
    url: `${adminApiPrefix}/users/${id}`,
    method: 'get',
    silentError: true,
  }).then((res) => ({
    ...normalizeUserItem(res),
    id,
    remark: String(toRecord(res).remark || ''),
  }))
}

export function toggleUserStatus(id: string, currentStatus?: string): Promise<boolean> {
  const action =
    currentStatus === AccountStatus.Enabled ? 'disable' : 'enable'

  return http<boolean>({
    url: `${adminApiPrefix}/users/${id}/${action}`,
    method: 'put',
    silentError: true,
  }).then(() => true)
}

export function createUser(payload: Partial<UserDetail> & {
  password?: string
  username?: string
}): Promise<UserDetail> {
  return http<unknown>({
    url: `${adminApiPrefix}/users`,
    method: 'post',
    data: buildUserPayload(payload),
    silentError: true,
  }).then((res) => normalizeUserItem(res))
}

export function updateUser(payload: Partial<UserDetail> & { id: string }): Promise<boolean> {
  return http<boolean>({
    url: `${adminApiPrefix}/users/${payload.id}`,
    method: 'put',
    data: buildUserPayload(payload),
    silentError: true,
  }).then(() => true)
}

export function deleteUser(id: string): Promise<boolean> {
  return http<boolean>({
    url: `${adminApiPrefix}/users/${id}`,
    method: 'delete',
    silentError: true,
  }).then(() => true)
}

function buildUserPayload(payload: Partial<UserDetail> & {
  password?: string
  username?: string
}) {
  const source = payload as Partial<UserDetail> & {
    avatar?: string
    phone?: string
    mobile?: string
  }

  return compactPayload({
    phone: source.phone || source.mobile || payload.contactPhone,
    nickname: payload.nickname || payload.name || payload.realName || payload.username,
    userType: normalizeAdminUserType(payload.userType),
    email: payload.email,
    username: payload.username,
    avatar: source.avatar,
  })
}

export function getEnterpriseUpgradeSummary(): Promise<EnterpriseUpgradeSummary> {
  return getCurrentAuthUser()
    .then(async (currentUser) => {
      const accountType = normalizeAccountType(currentUser.accountType)

      if (accountType === ACCOUNT_TYPE.operator) {
        return {
          canUpgrade: false,
          hasPendingApplication: false,
          currentStatus: 'approved',
          remark: '平台运营账号无需发起企业升级申请。',
        } satisfies EnterpriseUpgradeSummary
      }

      if (accountType === ACCOUNT_TYPE.enterprise) {
        return {
          canUpgrade: false,
          hasPendingApplication: false,
          currentStatus: 'approved',
          remark: currentUser.enterpriseName
            ? `当前账号已绑定企业：${currentUser.enterpriseName}`
            : '当前账号已升级为企业账号。',
        } satisfies EnterpriseUpgradeSummary
      }

      try {
        const enterprise = await http<unknown>({
          url: '/api/user/enterprise/my',
          method: 'get',
        })
        const source = toRecord(enterprise)
        const certStatus = Number(getRecordValue(source, ['certStatus']) ?? -1)
        const currentStatus: EnterpriseUpgradeSummary['currentStatus'] =
          certStatus === 1 ? 'approved' : certStatus === 2 ? 'rejected' : 'reviewing'

        return {
          canUpgrade: currentStatus !== 'reviewing' && currentStatus !== 'approved',
          hasPendingApplication: currentStatus === 'reviewing',
          currentStatus,
          lastApplyTime: formatDateTime(
            getRecordValue(source, ['createTime', 'submitTime']),
            { fallback: '' },
          ),
          remark: String(
            getRecordValue(source, ['rejectReason', 'reviewRemark', 'remark']) ||
              (currentStatus === 'approved'
                ? '企业升级申请已通过。'
                : currentStatus === 'reviewing'
                  ? '企业升级申请正在审核中。'
                  : '企业升级申请未通过，请根据审核意见调整后重新提交。'),
          ),
        } satisfies EnterpriseUpgradeSummary
      } catch (error) {
        const source = toRecord(error)
        const code = Number(source.code || 0)
        const message = String(source.message || '')

        if (code === 42001 || message.includes('企业不存在')) {
          return {
            canUpgrade: true,
            hasPendingApplication: false,
            currentStatus: 'not_started',
            remark: '当前账号尚未发起企业升级申请。',
          } satisfies EnterpriseUpgradeSummary
        }

        throw error
      }
    })
}

async function ensureEnterpriseLicenseObjectName(
  item: EnterpriseUpgradeForm['businessLicense'][number] | undefined,
) {
  if (!item) return ''
  if (item.raw) {
    const uploaded = await uploadLicenseFile(item.raw)
    return String(uploaded.objectName || uploaded.fileKey || uploaded.url || '')
  }
  return String(item.url || '')
}

function ensureEnterpriseLicenseObjectNames(items: EnterpriseUpgradeForm['businessLicense']) {
  return Promise.all((items || []).map((item) => ensureEnterpriseLicenseObjectName(item))).then((urls) =>
    urls.filter(Boolean),
  )
}

export async function submitEnterpriseUpgrade(payload: EnterpriseUpgradeForm): Promise<boolean> {
  const businessLicenses = await ensureEnterpriseLicenseObjectNames(payload.businessLicense)
  const businessLicense = businessLicenses[0] || ''
  const enterpriseType = payload.enterpriseTags.includes('provider') ? 2 : 1

  return http<boolean>({
    url: '/api/user/enterprise/register',
    method: 'post',
    data: {
      enterpriseName: payload.enterpriseName,
      unifiedCreditCode: payload.unifiedSocialCode || undefined,
      businessLicense,
      businessLicenses,
      businessLicenseUrls: businessLicenses,
      legalPerson: payload.contactName,
      contactName: payload.contactName,
      contactPhone: payload.contactMobile,
      enterpriseType,
      region: payload.region.join(''),
      address: payload.registeredAddress,
      serviceRange: payload.businessScope,
      introduction: payload.enterpriseIntro || undefined,
      qualification: payload.enterpriseCapabilities?.join(' / ') || undefined,
    },
  }).then(() => true)
}
