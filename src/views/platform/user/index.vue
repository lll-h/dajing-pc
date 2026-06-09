<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, onMounted, reactive, ref } from 'vue'

import {
  createUser,
  deleteUser,
  getUserDetail,
  getUserList,
  rememberUserEnterpriseName,
  toggleUserStatus,
  updateUser,
} from '@/api/modules/user'
import {
  createEnterpriseCertification,
  updateEnterpriseCertification,
} from '@/api/modules/certification'
import { AccountStatus, UserType } from '@/enum/status'
import { useTableDragScroll } from '@/hooks/useTableDragScroll'
import type { UserDetail, UserItem, UserQuery } from '@/types/business'

type UserTab = UserType.Enterprise | UserType.Personal
type DialogMode = 'create' | 'edit'
type ConfirmAction = 'delete' | 'disable'

const loading = ref(false)
const submitting = ref(false)
const activeTab = ref<UserTab>(UserType.Enterprise)
const tableData = ref<UserItem[]>([])
const total = ref(0)
const detailVisible = ref(false)
const formVisible = ref(false)
const confirmVisible = ref(false)
const dialogMode = ref<DialogMode>('create')
const confirmAction = ref<ConfirmAction>('delete')
const currentRow = ref<UserItem | null>(null)
const currentDetail = ref<UserDetail | null>(null)
const textDialogVisible = ref(false)
const textDialogTitle = ref('')
const textDialogContent = ref('')
const { tableDragRef, tableDragging, handleTablePointerDown, handleTablePointerMove, handleTablePointerEnd } =
  useTableDragScroll()

const queryForm = reactive<UserQuery>({
  pageNum: 1,
  pageSize: 10,
  keyword: '',
  userType: activeTab.value,
  accountStatus: '',
})
let suppressNextPageChange = false

const form = reactive({
  id: '',
  enterpriseName: '',
  username: '',
  realName: '',
  nickname: '',
  mobile: '',
  email: '',
})

const isEnterpriseTab = computed(() => activeTab.value === UserType.Enterprise)
const dialogTitle = computed(() => {
  const action = dialogMode.value === 'create' ? '新增' : '编辑'
  return `${action}${isEnterpriseTab.value ? '企业用户' : '个人用户'}`
})
const confirmTitle = computed(() => (confirmAction.value === 'delete' ? '删除提示' : '禁用提示'))
const confirmMessage = computed(() =>
  confirmAction.value === 'delete'
    ? `确认删除该${isEnterpriseTab.value ? '企业' : '用户'}吗?`
    : `确认禁用该${isEnterpriseTab.value ? '企业' : '用户'}吗?`,
)
const enterpriseOptions = computed(() => {
  const names = tableData.value
    .map((item) => item.enterpriseName)
    .filter((item): item is string => Boolean(item))
  return Array.from(new Set(names))
})
const activeTabLabel = computed(() => (isEnterpriseTab.value ? '企业用户' : '个人用户'))
const enabledCount = computed(
  () => tableData.value.filter((item) => item.status === AccountStatus.Enabled).length,
)
const disabledCount = computed(
  () => tableData.value.filter((item) => item.status !== AccountStatus.Enabled).length,
)
const verifiedCount = computed(
  () =>
    tableData.value.filter(
      (item) => item.realNameVerified || item.certificationStatus === 'approved',
    ).length,
)

async function loadData() {
  loading.value = true
  try {
    queryForm.userType = activeTab.value
    const res = await getUserList(queryForm)
    tableData.value = res.list
    total.value = res.total
  } finally {
    loading.value = false
  }
}

function switchTab(tab: UserTab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  queryForm.userType = tab
  queryForm.pageNum = 1
  void loadData()
}

function handleSearch() {
  queryForm.pageNum = 1
  void loadData()
}

function handlePageChange(page: number) {
  if (suppressNextPageChange) {
    suppressNextPageChange = false
    return
  }
  queryForm.pageNum = page
  void loadData()
}

function handleSizeChange(size: number) {
  suppressNextPageChange = true
  queryForm.pageSize = size
  queryForm.pageNum = 1
  void loadData()
  window.setTimeout(() => {
    suppressNextPageChange = false
  })
}

function resetForm() {
  form.id = ''
  form.enterpriseName = ''
  form.username = ''
  form.realName = ''
  form.nickname = ''
  form.mobile = ''
  form.email = ''
}

function openCreate() {
  dialogMode.value = 'create'
  resetForm()
  formVisible.value = true
}

async function openEdit(row: UserItem) {
  dialogMode.value = 'edit'
  resetForm()
  currentDetail.value = await getUserDetail(row.id)
  fillForm(currentDetail.value)
  formVisible.value = true
}

async function openDetail(row: UserItem) {
  currentDetail.value = await getUserDetail(row.id)
  detailVisible.value = true
}

function fillForm(detail: UserDetail) {
  const isEnterprise = detail.accountGroup === 'enterprise' || detail.userType === UserType.Enterprise

  form.id = detail.id
  form.enterpriseName = detail.enterpriseName || (isEnterprise ? detail.name || '' : '')
  form.username = detail.username || (isEnterprise ? '' : detail.name) || ''
  form.realName = detail.realName || (isEnterprise ? '' : detail.name) || ''
  form.nickname = detail.nickname || (isEnterprise ? '' : detail.name) || ''
  form.mobile = detail.mobile || ''
  form.email = detail.email || ''
}

function validateForm() {
  if (isEnterpriseTab.value && !form.enterpriseName) {
    ElMessage.warning('请选择或输入企业名称')
    return false
  }

  const missingRequired = !form.username || !form.nickname || !form.mobile

  if (missingRequired) {
    ElMessage.warning('请填写必填项')
    return false
  }

  return true
}

async function handleSubmit() {
  if (!validateForm()) return

  submitting.value = true
  try {
    const enterpriseDisplayName = isEnterpriseTab.value ? form.enterpriseName.trim() : ''
    const payload = {
      id: form.id,
      userType: activeTab.value,
      enterpriseName: enterpriseDisplayName || undefined,
      username: form.username,
      realName: form.realName,
      name: enterpriseDisplayName || form.realName || form.nickname || form.username,
      nickname: form.nickname,
      mobile: form.mobile,
      email: form.email,
    }

    if (dialogMode.value === 'create') {
      const createdUser = await createUser(payload)
      rememberEnterpriseName(payload, createdUser, enterpriseDisplayName)
      await syncEnterpriseCertification(createdUser, enterpriseDisplayName)
      ElMessage.success(`${isEnterpriseTab.value ? '企业用户' : '个人用户'}已新增`)
    } else {
      await updateUser(payload)
      rememberEnterpriseName(payload, currentDetail.value, enterpriseDisplayName)
      await syncEnterpriseCertification(currentDetail.value || payload, enterpriseDisplayName)
      ElMessage.success(`${isEnterpriseTab.value ? '企业' : '用户'}信息已保存`)
    }

    formVisible.value = false
    await loadData()
  } finally {
    submitting.value = false
  }
}

function rememberEnterpriseName(
  payload: Record<string, unknown>,
  savedUser: Partial<UserDetail> | null | undefined,
  enterpriseName: string,
) {
  if (!isEnterpriseTab.value || !enterpriseName) return

  rememberUserEnterpriseName(
    {
      ...payload,
      id: savedUser?.id || payload.id,
      userId: savedUser?.id || payload.id,
      enterpriseId: savedUser?.enterpriseId,
    },
    enterpriseName,
  )
}

async function syncEnterpriseCertification(
  savedUser: Partial<UserDetail> | Record<string, unknown> | null | undefined,
  enterpriseName: string,
) {
  const userId = String(savedUser?.id || form.id || '').trim()
  if (!isEnterpriseTab.value || !enterpriseName || !userId) return

  const certificationPayload = {
    userId,
    enterpriseName,
    contactName: form.realName || form.nickname || form.username,
    contactPhone: form.mobile,
    phone: form.mobile,
    email: form.email,
  }
  const enterpriseId = String(savedUser?.enterpriseId || '').trim()

  try {
    if (enterpriseId) {
      await updateEnterpriseCertification(enterpriseId, certificationPayload, { silentError: true })
      return
    }

    await createEnterpriseCertification(certificationPayload, { silentError: true })
  } catch {
    // Enterprise certification may require extra qualification fields on some backends.
  }
}

function openConfirm(row: UserItem, action: ConfirmAction) {
  currentRow.value = row
  confirmAction.value = action
  confirmVisible.value = true
}

async function handleConfirm() {
  if (!currentRow.value) return

  submitting.value = true
  try {
    if (confirmAction.value === 'delete') {
      await deleteUser(currentRow.value.id)
      ElMessage.success('删除成功')
    } else {
      await toggleUserStatus(currentRow.value.id, AccountStatus.Enabled)
      ElMessage.success('禁用成功')
    }

    confirmVisible.value = false
    await loadData()
  } finally {
    submitting.value = false
  }
}

async function handleEnable(row: UserItem) {
  await toggleUserStatus(row.id, AccountStatus.Disabled)
  ElMessage.success('启用成功')
  await loadData()
}

function maskMobile(mobile?: string) {
  if (!mobile) return '-'
  return mobile.replace(/^(\d{3})\d{4}(\d+)/, '$1****$2')
}

function displayAccount(row: UserItem) {
  return row.username || (row.accountGroup === 'enterprise' ? '-' : row.name) || '-'
}

function displayRealName(row: UserItem) {
  return row.realName || (row.accountGroup === 'enterprise' ? '-' : row.name) || '-'
}

function displayNickname(row: UserItem) {
  return row.nickname || (row.accountGroup === 'enterprise' ? '-' : row.name) || '-'
}

function isVerified(row: UserItem) {
  return row.realNameVerified || row.certificationStatus === 'approved'
}

function statusClass(row: UserItem) {
  return row.status === AccountStatus.Enabled ? 'enabled' : 'disabled'
}

function statusLabel(row: UserItem) {
  return row.status === AccountStatus.Enabled ? '启用' : '禁用'
}

function openTextDialog(title: string, content?: string) {
  if (!content || content === '-') return
  textDialogTitle.value = title
  textDialogContent.value = content
  textDialogVisible.value = true
}

function previewValue(title: string, value?: string) {
  openTextDialog(title, value || '-')
}

function exportCsv() {
  const headers = isEnterpriseTab.value
    ? ['序号', '企业名称', '登录账号', '真实姓名', '昵称', '手机号', '邮箱', '是否实名认证', '注册时间', '状态', '最近登录']
    : ['序号', '登录账号', '真实姓名', '昵称', '手机号', '邮箱', '是否实名认证', '注册时间', '状态', '最近登录']
  const rows = tableData.value.map((item, index) => {
    const common = [
      index + 1,
      displayAccount(item),
      displayRealName(item),
      displayNickname(item),
      maskMobile(item.mobile),
      item.email || '-',
      item.realNameVerified || item.certificationStatus === 'approved' ? '是' : '否',
      item.createdAt || '-',
      item.status === AccountStatus.Enabled ? '启用' : '禁用',
      item.lastLoginTime || '-',
    ]
    return isEnterpriseTab.value ? [index + 1, item.enterpriseName || '-', ...common.slice(1)] : common
  })
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${isEnterpriseTab.value ? '企业用户' : '个人用户'}-${Date.now()}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="user-management-page">
    <section class="user-panel">
      <div class="page-head">
        <div>
          <h1>用户管理</h1>
          <p>{{ activeTabLabel }}列表，共 {{ total }} 条记录</p>
        </div>
        <div class="stat-strip">
          <div class="stat-item primary">
            <span>当前页</span>
            <strong>{{ tableData.length }}</strong>
          </div>
          <div class="stat-item success">
            <span>启用</span>
            <strong>{{ enabledCount }}</strong>
          </div>
          <div class="stat-item warning">
            <span>禁用</span>
            <strong>{{ disabledCount }}</strong>
          </div>
          <div class="stat-item info">
            <span>已实名</span>
            <strong>{{ verifiedCount }}</strong>
          </div>
        </div>
      </div>

      <div class="tabs">
        <button
          type="button"
          :class="{ active: activeTab === UserType.Enterprise }"
          @click="switchTab(UserType.Enterprise)"
        >
          企业用户
        </button>
        <button
          type="button"
          :class="{ active: activeTab === UserType.Personal }"
          @click="switchTab(UserType.Personal)"
        >
          个人用户
        </button>
      </div>

      <div class="toolbar">
        <div class="search-row">
          <el-input
            v-model="queryForm.keyword"
            class="keyword-input"
            clearable
            placeholder="搜索企业、账号、姓名、手机号"
            @keyup.enter="handleSearch"
          />
          <el-button type="primary" @click="handleSearch">搜索</el-button>
        </div>
        <div class="toolbar-actions">
          <el-button class="outline-button" @click="exportCsv">导出</el-button>
          <el-button type="primary" @click="openCreate">新增</el-button>
        </div>
      </div>

      <div
        ref="tableDragRef"
        class="table-drag-wrap"
        :class="{ dragging: tableDragging }"
        @pointerdown="handleTablePointerDown"
        @pointermove="handleTablePointerMove"
        @pointerup="handleTablePointerEnd"
        @pointercancel="handleTablePointerEnd"
      >
        <el-table v-loading="loading" :data="tableData" border class="user-table" empty-text="暂无用户数据">
          <el-table-column type="index" label="序号" width="64" align="center" />
          <el-table-column v-if="isEnterpriseTab" label="企业名称" min-width="190" align="left">
            <template #default="{ row }">
              <button
                class="long-text-button strong-text"
                type="button"
                @click="openTextDialog('企业名称', row.enterpriseName || '-')"
              >
                {{ row.enterpriseName || '-' }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="登录账号" min-width="120" align="center">
            <template #default="{ row }">
              <div class="account-cell">
                <button
                  class="clickable-cell account-name"
                  type="button"
                  @click="previewValue('登录账号', displayAccount(row))"
                >
                  {{ displayAccount(row) }}
                </button>
                <button
                  class="clickable-cell account-id"
                  type="button"
                  @click="previewValue('用户ID', row.id || '-')"
                >
                  ID {{ row.id || '-' }}
                </button>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="真实姓名" min-width="120" align="center">
            <template #default="{ row }">
              <button class="clickable-cell" type="button" @click="previewValue('真实姓名', displayRealName(row))">
                {{ displayRealName(row) }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="昵称" min-width="120" align="center">
            <template #default="{ row }">
              <button class="clickable-cell" type="button" @click="previewValue('昵称', displayNickname(row))">
                {{ displayNickname(row) }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="手机号" min-width="130" align="center">
            <template #default="{ row }">
              <button class="clickable-cell" type="button" @click="previewValue('手机号', maskMobile(row.mobile))">
                {{ maskMobile(row.mobile) }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="邮箱" min-width="150" align="center">
            <template #default="{ row }">
              <button class="clickable-cell" type="button" @click="previewValue('邮箱', row.email || '-')">
                {{ row.email || '-' }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="是否实名认证" min-width="130" align="center">
            <template #default="{ row }">
              <span class="verify-pill" :class="{ yes: isVerified(row) }">
                {{ isVerified(row) ? '已实名' : '未实名' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="注册时间" min-width="170" align="center">
            <template #default="{ row }">
              <button class="clickable-cell" type="button" @click="previewValue('注册时间', row.createdAt || '-')">
                {{ row.createdAt || '-' }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="90" align="center">
            <template #default="{ row }">
              <span class="status-pill" :class="statusClass(row)">{{ statusLabel(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="最近登录" min-width="170" align="center">
            <template #default="{ row }">
              <button class="clickable-cell" type="button" @click="previewValue('最近登录', row.lastLoginTime || '-')">
                {{ row.lastLoginTime || '-' }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right" align="center">
            <template #default="{ row }">
              <div class="action-group">
                <button class="text-action primary" type="button" @click="openDetail(row)">查看</button>
                <button class="text-action" type="button" @click="openEdit(row)">编辑</button>
                <button
                  class="text-action"
                  :class="row.status === AccountStatus.Enabled ? 'warning' : 'success'"
                  type="button"
                  @click="row.status === AccountStatus.Enabled ? openConfirm(row, 'disable') : handleEnable(row)"
                >
                  {{ row.status === AccountStatus.Enabled ? '禁用' : '启用' }}
                </button>
                <button class="text-action danger" type="button" @click="openConfirm(row, 'delete')">删除</button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="pagination-row">
        <el-pagination
          v-model:current-page="queryForm.pageNum"
          v-model:page-size="queryForm.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </section>

    <el-dialog v-model="confirmVisible" :show-close="false" width="420px" class="plain-confirm">
      <template #header>
        <div class="dialog-title">提示</div>
      </template>
      <div class="confirm-content">
        <span class="warning-icon">!</span>
        <span>{{ confirmMessage }}</span>
      </div>
      <template #footer>
        <el-button @click="confirmVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleConfirm">
          {{ confirmAction === 'delete' ? '删除' : '禁用' }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="formVisible" :title="dialogTitle" width="640px" class="user-form-dialog">
      <div class="form-dialog-intro">
        <strong>{{ isEnterpriseTab ? '企业用户资料' : '个人用户资料' }}</strong>
        <span>带 * 的字段为必填项，保存后将同步到用户列表。</span>
      </div>
      <div class="form-card">
        <el-form label-width="104px" class="user-form">
          <el-form-item v-if="isEnterpriseTab" required label="企业名称">
            <el-select
              v-model="form.enterpriseName"
              allow-create
              filterable
              placeholder="请选择或输入"
              style="width: 100%"
            >
              <el-option v-for="item in enterpriseOptions" :key="item" :label="item" :value="item" />
            </el-select>
          </el-form-item>
          <el-form-item required label="登录账号">
            <el-input v-model="form.username" placeholder="请输入" />
          </el-form-item>
          <el-form-item label="真实姓名">
            <el-input v-model="form.realName" placeholder="请输入" />
          </el-form-item>
          <el-form-item required label="昵称">
            <el-input v-model="form.nickname" placeholder="请输入" />
          </el-form-item>
          <el-form-item required label="手机号">
            <el-input v-model="form.mobile" placeholder="请输入" />
          </el-form-item>
          <el-form-item label="邮箱">
            <el-input v-model="form.email" placeholder="请输入" />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ dialogMode === 'create' ? '确认' : '保存' }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="用户详情" width="560px">
      <el-descriptions v-if="currentDetail" :column="1" border>
        <el-descriptions-item v-if="isEnterpriseTab" label="企业名称">
          {{ currentDetail.enterpriseName || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="登录账号">
          {{ currentDetail.username || currentDetail.name || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="真实姓名">
          {{ currentDetail.realName || currentDetail.name || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="昵称">
          {{ currentDetail.nickname || currentDetail.name || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="手机号">{{ currentDetail.mobile || '-' }}</el-descriptions-item>
        <el-descriptions-item label="邮箱">{{ currentDetail.email || '-' }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          {{ currentDetail.status === AccountStatus.Enabled ? '启用' : '禁用' }}
        </el-descriptions-item>
      </el-descriptions>
    </el-dialog>

    <el-dialog v-model="textDialogVisible" :title="textDialogTitle" width="520px" class="text-preview-dialog">
      <div class="full-text-content">{{ textDialogContent }}</div>
    </el-dialog>
  </div>
</template>

<style lang="scss">
.user-management-page {
  min-height: calc(100vh - 64px);
  padding: 18px 20px 40px;
  background: #eef4ff;
  box-sizing: border-box;
  color: #0b2451;
}

.user-management-page .user-panel {
  min-height: calc(100vh - 118px);
  padding: 24px 26px 28px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 10px 26px rgb(21 58 122 / 6%);
}

.user-management-page .page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 16px;
}

.user-management-page .page-head h1 {
  margin: 0;
  color: #0b2451;
  font-size: 22px;
  font-weight: 800;
}

.user-management-page .page-head p {
  margin: 8px 0 0;
  color: #66758f;
  font-size: 13px;
}

.user-management-page .stat-strip {
  display: grid;
  grid-template-columns: repeat(4, 112px);
  gap: 10px;
}

.user-management-page .stat-item {
  height: 58px;
  padding: 9px 12px;
  border: 1px solid #dce7fb;
  border-radius: 7px;
  background: #f8fbff;
  box-sizing: border-box;
}

.user-management-page .stat-item span {
  display: block;
  color: #66758f;
  font-size: 12px;
}

.user-management-page .stat-item strong {
  display: block;
  margin-top: 4px;
  color: #0b2451;
  font-size: 22px;
  line-height: 1;
}

.user-management-page .stat-item.primary {
  border-color: #b8d1ff;
  background: #f2f7ff;
}

.user-management-page .stat-item.success {
  border-color: #bfe8d4;
  background: #f4fcf8;
}

.user-management-page .stat-item.warning {
  border-color: #ffe2a8;
  background: #fffaf0;
}

.user-management-page .stat-item.info {
  border-color: #cddcff;
  background: #f7f9ff;
}

.user-management-page .tabs {
  display: flex;
  width: fit-content;
  min-width: 220px;
  border-bottom: 1px solid #d7dfed;
}

.user-management-page .tabs button {
  position: relative;
  min-width: 102px;
  height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1f3556;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
}

.user-management-page .tabs button.active {
  color: #1f73ff;
}

.user-management-page .tabs button.active::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: #1f73ff;
}

.user-management-page .toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin: 12px 0 12px;
  padding: 12px 14px;
  border: 1px solid #e2e9f5;
  border-radius: 6px;
  background: #f8fbff;
}

.user-management-page .search-row,
.user-management-page .toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-management-page .keyword-input {
  width: 320px;
}

.user-management-page .keyword-input .el-input__wrapper {
  height: 34px;
  border-radius: 4px;
  box-shadow: 0 0 0 1px #cdd7e8 inset;
}

.user-management-page .el-button {
  min-width: 72px;
  height: 34px;
  border-radius: 4px;
  font-weight: 600;
}

.user-management-page .outline-button {
  color: #1f73ff;
  border-color: #1f73ff;
  background: #fff;
}

.user-management-page .user-table {
  min-width: 1900px;
  border-radius: 6px;
  overflow: hidden;
  font-size: 14px;
}

.user-management-page .table-drag-wrap {
  position: relative;
  overflow-x: auto;
  cursor: default;
}

.user-management-page .table-drag-wrap.dragging {
  cursor: ew-resize;
  user-select: none;
}

.user-management-page .table-drag-wrap.dragging .user-table {
  pointer-events: none;
}

.user-management-page .user-table .el-table__header th {
  height: 44px;
  background: #e9edf4;
  color: #0f2748;
  font-weight: 700;
}

.user-management-page .user-table .el-table__body td {
  height: 52px;
  color: #0f2748;
}

.user-management-page .user-table .el-table__row:hover td {
  background: #f7faff;
}

.user-management-page .user-table .cell {
  line-height: 22px;
}

.user-management-page .strong-text {
  display: -webkit-box;
  max-width: 100%;
  color: #0b2451;
  font-weight: 700;
  line-height: 20px;
  overflow: hidden;
  text-align: left;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.user-management-page .long-text-button {
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.user-management-page .long-text-button:hover {
  color: #1f73ff;
}

.user-management-page .account-cell {
  display: grid;
  gap: 2px;
  justify-items: center;
  min-width: 0;
}

.user-management-page .clickable-cell {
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
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-management-page .clickable-cell:hover {
  color: #1f73ff;
}

.user-management-page .clickable-cell.account-name {
  font-weight: 700;
}

.user-management-page .clickable-cell.account-id {
  color: #8a98ad;
  font-size: 12px;
  line-height: 18px;
}

.user-management-page .verify-pill,
.user-management-page .status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 58px;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  box-sizing: border-box;
  font-size: 12px;
  font-weight: 700;
}

.user-management-page .verify-pill {
  border: 1px solid #e3e8ef;
  background: #f6f7f9;
  color: #667085;
}

.user-management-page .verify-pill.yes {
  border-color: #a7d9c1;
  background: #effaf4;
  color: #16814a;
}

.user-management-page .status-pill.enabled {
  border: 1px solid #a7d9c1;
  background: #effaf4;
  color: #16814a;
}

.user-management-page .status-pill.disabled {
  border: 1px solid #ffd6a3;
  background: #fff6e8;
  color: #b56a00;
}

.user-management-page .action-group {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 186px;
  white-space: nowrap;
}

.user-management-page .text-action {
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

.user-management-page .text-action:hover {
  border-color: #9fc1ff;
  background: #eaf2ff;
}

.user-management-page .text-action.primary {
  background: #eaf2ff;
}

.user-management-page .text-action.success {
  color: #16814a;
  background: #effaf4;
}

.user-management-page .text-action.warning {
  color: #b56a00;
  background: #fff6e8;
}

.user-management-page .text-action.danger {
  color: #e5484d;
  background: #fff1f2;
}

.user-management-page .pagination-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.user-management-page .dialog-title {
  color: #0f2748;
  font-size: 20px;
  font-weight: 700;
}

.user-management-page .confirm-content {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 54px;
  color: #0f2748;
  font-size: 14px;
}

.user-management-page .warning-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffae19;
  color: #fff;
  font-weight: 700;
}

.user-management-page .user-form {
  width: 100%;
  margin: 0 auto;
}

.user-management-page .form-dialog-intro {
  display: grid;
  gap: 6px;
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid #d8e7ff;
  border-radius: 6px;
  background: #f6f9ff;
}

.user-management-page .form-dialog-intro strong {
  color: #0b2451;
  font-size: 15px;
}

.user-management-page .form-dialog-intro span {
  color: #6b7890;
  font-size: 13px;
}

.user-management-page .form-card {
  padding: 18px 22px 4px;
  border: 1px solid #e3eaf5;
  border-radius: 6px;
  background: #fff;
}

.plain-confirm .el-dialog,
.user-form-dialog .el-dialog {
  border-radius: 8px;
  box-shadow: 0 16px 38px rgb(15 35 70 / 24%);
}

.user-form-dialog .el-dialog__header {
  padding: 22px 24px 12px;
  border-bottom: 1px solid #d9dee7;
}

.user-form-dialog .el-dialog__title {
  color: #0f2748;
  font-size: 22px;
  font-weight: 800;
}

.user-form-dialog .el-dialog__headerbtn {
  top: 18px;
  right: 18px;
}

.user-form-dialog .el-dialog__body {
  min-height: 250px;
  padding: 18px 24px 18px;
  background: #fbfdff;
}

.user-form-dialog .el-form-item {
  margin-bottom: 16px;
}

.user-form-dialog .el-form-item__label {
  position: relative;
  justify-content: flex-start;
  padding-left: 14px;
  text-align: left;
  color: #0f2748;
  font-weight: 700;
}

.user-form-dialog .el-form-item.is-required:not(.is-no-asterisk).asterisk-left > .el-form-item__label::before {
  position: absolute;
  left: 0;
  margin-right: 0;
}

.user-form-dialog .el-input__wrapper,
.user-form-dialog .el-select__wrapper {
  min-height: 36px;
  border-radius: 5px;
  box-shadow: 0 0 0 1px #d9e2ef inset;
}

.user-form-dialog .el-input__wrapper:hover,
.user-form-dialog .el-select__wrapper:hover {
  box-shadow: 0 0 0 1px #a9c6ff inset;
}

.user-form-dialog .el-dialog__footer {
  padding: 14px 24px 20px;
  border-top: 1px solid #d9dee7;
  background: #fff;
}

.user-form-dialog .el-dialog__footer .el-button {
  min-width: 88px;
  height: 36px;
  border-radius: 5px;
  font-weight: 700;
}

.text-preview-dialog .el-dialog {
  border-radius: 6px;
}

.text-preview-dialog .el-dialog__title {
  color: #0f2748;
  font-weight: 700;
}

.text-preview-dialog .full-text-content {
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
