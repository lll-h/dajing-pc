<script setup lang="ts">
import { ArrowLeft, Search, UploadFilled } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, reactive, ref } from 'vue'

import {
  assignDemand,
  deleteDemand,
  getDemandDetail,
  getDemandList,
  publishDemandDraft,
  searchDemandInstitutions,
  updateDemandDraft,
  type DemandInstitutionOption,
} from '@/api/modules/demand'
import { uploadGeneralFile } from '@/api/modules/file'
import AttachmentPreview from '@/components-business/AttachmentPreview/index.vue'
import { DEMAND_STATUS_MAP } from '@/constants/dicts'
import { DemandStatus, ServiceType } from '@/enum/status'
import { useTableDragScroll } from '@/hooks/useTableDragScroll'
import type { AttachmentItem, DemandDetail, DemandItem, DemandQuery } from '@/types/business'

type PageMode = 'list' | 'view' | 'edit'

interface DemandEditorForm {
  id: string
  title: string
  content: string
  regionParts: string[]
  detailAddress: string
  contactName: string
  contactPhone: string
  qualificationRequirement: string
  isUrgent: boolean
  expectedFinishDate: string
  budgetMin: string
  budgetMax: string
  attachments: AttachmentItem[]
}

const regionOptions = [
  {
    value: '湖南省',
    label: '湖南省',
    children: [
      {
        value: '长沙市',
        label: '长沙市',
        children: [
          { value: '雨花区', label: '雨花区' },
          { value: '岳麓区', label: '岳麓区' },
          { value: '天心区', label: '天心区' },
        ],
      },
      {
        value: '株洲市',
        label: '株洲市',
        children: [
          { value: '荷塘区', label: '荷塘区' },
          { value: '天元区', label: '天元区' },
        ],
      },
    ],
  },
  {
    value: '广东省',
    label: '广东省',
    children: [
      {
        value: '深圳市',
        label: '深圳市',
        children: [
          { value: '南山区', label: '南山区' },
          { value: '宝安区', label: '宝安区' },
        ],
      },
    ],
  },
  {
    value: '江苏省',
    label: '江苏省',
    children: [
      {
        value: '苏州市',
        label: '苏州市',
        children: [
          { value: '工业园区', label: '工业园区' },
          { value: '高新区', label: '高新区' },
        ],
      },
    ],
  },
]

const statusFilterOptions = [
  { label: '全部状态', value: '' },
  ...Object.values(DEMAND_STATUS_MAP),
]

const loading = ref(false)
const submitting = ref(false)
const total = ref(0)
const mode = ref<PageMode>('list')
const tableData = ref<DemandItem[]>([])
const currentDetail = ref<DemandDetail | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const previewVisible = ref(false)
const previewFiles = ref<AttachmentItem[]>([])
const assignVisible = ref(false)
const assignedDemand = ref<DemandItem | DemandDetail | null>(null)
const institutionLoading = ref(false)
const institutionOptions = ref<DemandInstitutionOption[]>([])
const { tableDragRef, tableDragging, handleTablePointerDown, handleTablePointerMove, handleTablePointerEnd } =
  useTableDragScroll()

const queryForm = reactive<DemandQuery>({
  pageNum: 1,
  pageSize: 10,
  keyword: '',
  status: '',
})
let suppressNextPageChange = false

const assignForm = reactive({
  institutionId: '',
  institutionName: '',
})

const form = reactive<DemandEditorForm>({
  id: '',
  title: '',
  content: '',
  regionParts: [],
  detailAddress: '',
  contactName: '',
  contactPhone: '',
  qualificationRequirement: '',
  isUrgent: false,
  expectedFinishDate: '',
  budgetMin: '',
  budgetMax: '',
  attachments: [],
})

const isReadonly = computed(() => mode.value === 'view')
const pageTitle = computed(() => (mode.value === 'list' ? '需求大厅' : '需求信息'))
const stats = computed(() => {
  const published = tableData.value.filter((item) => getDemandStatusText(item) === '已发布').length
  const closed = tableData.value.filter((item) => item.status === DemandStatus.Closed).length
  const completed = tableData.value.filter((item) => item.status === DemandStatus.Completed).length

  return [
    { label: '全部需求', value: total.value },
    { label: '已发布', value: published },
    { label: '已关闭', value: closed },
    { label: '已完成', value: completed },
  ]
})

function getDemandStatusText(row: DemandItem | DemandDetail) {
  return row.statusText || DEMAND_STATUS_MAP[row.status]?.label || '-'
}

function getStatusClass(row: DemandItem | DemandDetail) {
  const text = getDemandStatusText(row)
  if (text.includes('发布')) return 'published'
  if (text.includes('完成')) return 'completed'
  if (text.includes('关闭')) return 'closed'
  if (text.includes('草稿')) return 'draft'
  return 'pending'
}

function maskPhone(value?: string) {
  if (!value) return '-'
  return value.replace(/^(\d{3})\d{4}(\d+)/, '$1****$2')
}

function formatMoney(value?: number) {
  if (!Number.isFinite(value)) return ''
  return Number(value).toLocaleString('zh-CN')
}

function getBudgetText(row: DemandItem | DemandDetail) {
  if (Number.isFinite(row.budgetMin) && Number.isFinite(row.budgetMax)) {
    return `${formatMoney(row.budgetMin)}-${formatMoney(row.budgetMax)}`
  }
  if (Number.isFinite(row.budgetAmount)) return formatMoney(row.budgetAmount)
  if (Number.isFinite(row.budgetMin)) return formatMoney(row.budgetMin)
  if (Number.isFinite(row.budgetMax)) return formatMoney(row.budgetMax)
  return '-'
}

function getRegionText(row: DemandItem | DemandDetail) {
  return row.region || '-'
}

function getCommunicatedText(row: DemandItem | DemandDetail) {
  if (row.communicatedEnterprises?.length) return row.communicatedEnterprises.join('、')
  if (row.bidCount) return `已沟通 ${row.bidCount} 家`
  return '-'
}

function splitRegion(region?: string) {
  if (!region) return []
  return region
    .split(/[,\s/，-]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function fillForm(detail: DemandDetail) {
  form.id = detail.id
  form.title = detail.title
  form.content = detail.content
  form.regionParts = splitRegion(detail.region)
  form.detailAddress = detail.detailAddress || ''
  form.contactName = detail.contactName
  form.contactPhone = detail.contactPhone
  form.qualificationRequirement = detail.qualificationRequirement || ''
  form.isUrgent = Boolean(detail.isUrgent)
  form.expectedFinishDate = detail.expectedFinishDate || ''
  form.budgetMin = Number.isFinite(detail.budgetMin) ? String(detail.budgetMin) : ''
  form.budgetMax = Number.isFinite(detail.budgetMax ?? detail.budgetAmount)
    ? String(detail.budgetMax ?? detail.budgetAmount)
    : ''
  form.attachments = [...detail.attachments]
}

async function loadData() {
  loading.value = true
  try {
    const res = await getDemandList(queryForm)
    tableData.value = res.list
    total.value = res.total
  } finally {
    loading.value = false
  }
}

function search() {
  queryForm.pageNum = 1
  void loadData()
}

function resetSearch() {
  queryForm.keyword = ''
  queryForm.status = ''
  queryForm.pageNum = 1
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
  queryForm.pageNum = 1
  void loadData()
  window.setTimeout(() => {
    suppressNextPageChange = false
  })
}

async function openMode(row: DemandItem, targetMode: PageMode) {
  loading.value = true
  try {
    currentDetail.value = await getDemandDetail(row.id)
    fillForm(currentDetail.value)
    mode.value = targetMode
  } finally {
    loading.value = false
  }
}

function backToList() {
  mode.value = 'list'
  currentDetail.value = null
  void loadData()
}

function openPreview(files: AttachmentItem[]) {
  if (!files.length) return
  previewFiles.value = files
  previewVisible.value = true
}

async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return

  submitting.value = true
  try {
    const uploaded = await uploadGeneralFile(file, 'demand')
    form.attachments.push({
      id: uploaded.fileKey || `${Date.now()}`,
      name: uploaded.fileName || file.name,
      url: uploaded.url,
      fileType: uploaded.fileType || file.name.split('.').pop() || 'file',
      size: uploaded.size,
    })
    ElMessage.success('附件已上传')
  } finally {
    submitting.value = false
  }
}

function removeAttachment(index: number) {
  form.attachments.splice(index, 1)
}

async function saveDemand() {
  if (!form.title.trim()) {
    ElMessage.warning('请输入需求名称')
    return
  }
  if (!form.contactName.trim() || !form.contactPhone.trim()) {
    ElMessage.warning('请补充联系人和联系电话')
    return
  }

  submitting.value = true
  try {
    await updateDemandDraft(form.id, {
      title: form.title,
      content: form.content,
      contactName: form.contactName,
      contactPhone: form.contactPhone,
      serviceType: currentDetail.value?.serviceType || ServiceType.Inspection,
      region: form.regionParts.join(' '),
      detailAddress: form.detailAddress,
      qualificationRequirement: form.qualificationRequirement,
      isUrgent: form.isUrgent,
      expectedFinishDate: form.expectedFinishDate,
      budgetMin: Number(form.budgetMin) || undefined,
      budgetMax: Number(form.budgetMax) || undefined,
      attachments: form.attachments.map((item) => item.url),
    })
    ElMessage.success('保存成功')
    backToList()
  } finally {
    submitting.value = false
  }
}

async function publishDemand(row: DemandItem) {
  submitting.value = true
  try {
    await publishDemandDraft(row.id)
    ElMessage.success('发布成功')
    await loadData()
  } finally {
    submitting.value = false
  }
}

async function openAssign(row: DemandItem | DemandDetail) {
  assignedDemand.value = row
  assignForm.institutionId = ''
  assignForm.institutionName = ''
  assignVisible.value = true
  await loadInstitutionOptions('')
}

async function loadInstitutionOptions(keyword = '') {
  institutionLoading.value = true
  try {
    institutionOptions.value = await searchDemandInstitutions(keyword)
  } finally {
    institutionLoading.value = false
  }
}

function handleInstitutionChange(value: string) {
  const matched = institutionOptions.value.find((item) => item.value === value)
  assignForm.institutionId = value
  assignForm.institutionName = matched?.label || ''
}

async function submitAssign() {
  if (!assignedDemand.value || !assignForm.institutionName.trim()) {
    ElMessage.warning('请选择分配企业')
    return
  }

  await assignDemand(assignedDemand.value.id, {
    institutionId: assignForm.institutionId,
    institutionName: assignForm.institutionName,
  })
  ElMessage.success('分配成功')
  assignVisible.value = false
  await loadData()
}

async function removeDemand(row: DemandItem) {
  try {
    await ElMessageBox.confirm(`确认删除需求“${row.title}”吗？`, '删除确认', { type: 'warning' })
  } catch {
    return
  }

  await deleteDemand(row.id)
  ElMessage.success('删除成功')
  await loadData()
}

loadData()
</script>

<template>
  <section class="demand-page">
    <template v-if="mode === 'list'">
      <section class="demand-list-panel">
        <div class="demand-list-head">
          <h1>{{ pageTitle }}</h1>
          <div class="demand-inline-stats">
            <span v-for="item in stats" :key="item.label">{{ item.label }}{{ item.value }}</span>
          </div>
        </div>

        <div class="demand-toolbar">
          <div class="demand-search">
            <el-input
              v-model="queryForm.keyword"
              class="demand-keyword"
              clearable
              placeholder="请输入搜索关键词"
              @keyup.enter="search"
            />
            <el-select v-model="queryForm.status" class="demand-status-select">
              <el-option
                v-for="item in statusFilterOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
            <el-button type="primary" :icon="Search" @click="search">搜索</el-button>
            <el-button @click="resetSearch">重置</el-button>
          </div>
        </div>

        <div
          ref="tableDragRef"
          class="demand-table-wrap"
          :class="{ dragging: tableDragging }"
          @pointerdown="handleTablePointerDown"
          @pointermove="handleTablePointerMove"
          @pointerup="handleTablePointerEnd"
          @pointercancel="handleTablePointerEnd"
        >
          <el-table v-loading="loading" :data="tableData" border class="demand-table">
            <el-table-column type="index" label="序号" width="44" align="center" />
            <el-table-column prop="enterpriseName" label="需求企业/用户" min-width="94" show-overflow-tooltip />
            <el-table-column prop="title" label="需求名称" min-width="132" show-overflow-tooltip />
            <el-table-column label="所在地区" min-width="118" show-overflow-tooltip>
              <template #default="{ row }">{{ getRegionText(row) }}</template>
            </el-table-column>
            <el-table-column prop="contactName" label="联系人" width="72" show-overflow-tooltip />
            <el-table-column label="联系方式" width="98">
              <template #default="{ row }">{{ maskPhone(row.contactPhone) }}</template>
            </el-table-column>
            <el-table-column label="资质要求" min-width="106" show-overflow-tooltip>
              <template #default="{ row }">{{ row.qualificationRequirement || '-' }}</template>
            </el-table-column>
            <el-table-column label="发布时间" width="128" show-overflow-tooltip>
              <template #default="{ row }">{{ row.publishedAt || row.createdAt || '-' }}</template>
            </el-table-column>
            <el-table-column label="期望完成时间" width="128" show-overflow-tooltip>
              <template #default="{ row }">{{ row.expectedFinishDate || '-' }}</template>
            </el-table-column>
            <el-table-column label="是否加急" width="74" align="center">
              <template #default="{ row }">
                <span :class="['urgent-text', row.isUrgent ? 'yes' : '']">{{ row.isUrgent ? '是' : '否' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="预算" width="88" align="right" show-overflow-tooltip>
              <template #default="{ row }">
                <button class="budget-link" type="button">{{ getBudgetText(row) }}</button>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="82" align="center">
              <template #default="{ row }">
                <span :class="['status-pill', getStatusClass(row)]">{{ getDemandStatusText(row) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="已沟通企业" min-width="112" show-overflow-tooltip>
              <template #default="{ row }">{{ getCommunicatedText(row) }}</template>
            </el-table-column>
            <el-table-column label="发布" width="156" align="center" header-align="center">
              <template #default="{ row }">
                <div class="demand-action-group">
                  <button class="text-action" type="button" @click="openMode(row, 'view')">
                    查看
                  </button>
                  <button class="text-action" type="button" @click="openMode(row, 'edit')">
                    编辑
                  </button>
                  <button class="text-action assign" type="button" @click="openAssign(row)">分配</button>
                  <button
                    v-if="getDemandStatusText(row) === '草稿'"
                    class="text-action primary"
                    type="button"
                    @click="publishDemand(row)"
                  >
                    发布
                  </button>
                  <button class="text-action danger" type="button" @click="removeDemand(row)">
                    删除
                  </button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="demand-pagination">
          <el-pagination
            v-model:current-page="queryForm.pageNum"
            v-model:page-size="queryForm.pageSize"
            background
            layout="total, sizes, prev, pager, next, jumper"
            :total="total"
            :page-sizes="[10, 20, 50]"
            @current-change="handlePageChange"
            @size-change="handleSizeChange"
          />
        </div>
      </section>
    </template>

    <template v-else>
      <section class="demand-detail-panel">
        <div class="detail-head">
          <button class="back-btn" type="button" @click="backToList">
            <el-icon><ArrowLeft /></el-icon>
            返回
          </button>
          <h1>{{ pageTitle }}</h1>
        </div>

        <div class="detail-form">
          <label class="field-row field-row--single">
            <span class="field-label">需求名称</span>
            <el-input v-model="form.title" :disabled="isReadonly" />
          </label>

          <label class="field-row field-row--textarea">
            <span class="field-label">需求描述</span>
            <el-input v-model="form.content" :disabled="isReadonly" type="textarea" :rows="4" />
          </label>

          <div class="field-grid">
            <label class="field-row">
              <span class="field-label">所在地区</span>
              <el-cascader
                v-model="form.regionParts"
                :disabled="isReadonly"
                :options="regionOptions"
                clearable
                class="region-picker"
              />
            </label>
            <label class="field-row">
              <span class="field-label">详细地址</span>
              <el-input v-model="form.detailAddress" :disabled="isReadonly" />
            </label>
            <label class="field-row">
              <span class="field-label">联系人</span>
              <el-input v-model="form.contactName" :disabled="isReadonly" />
            </label>
            <label class="field-row">
              <span class="field-label">联系电话</span>
              <el-input v-model="form.contactPhone" :disabled="isReadonly" />
            </label>
            <label class="field-row">
              <span class="field-label">资质要求</span>
              <el-input v-model="form.qualificationRequirement" :disabled="isReadonly" />
            </label>
            <div class="field-row">
              <span class="field-label">是否加急</span>
              <div class="switch-wrap">
                <span>否</span>
                <el-switch v-model="form.isUrgent" :disabled="isReadonly" />
                <span>是</span>
              </div>
            </div>
            <label class="field-row">
              <span class="field-label">期望完成时间</span>
              <el-date-picker
                v-model="form.expectedFinishDate"
                :disabled="isReadonly"
                type="datetime"
                value-format="YYYY-MM-DD HH:mm:ss"
                class="date-picker"
              />
            </label>
            <div class="field-row">
              <span class="field-label">预算范围</span>
              <div class="budget-range">
                <el-input v-model="form.budgetMin" :disabled="isReadonly" />
                <i></i>
                <el-input v-model="form.budgetMax" :disabled="isReadonly" />
              </div>
            </div>
          </div>

          <div class="attachment-row">
            <span class="field-label">附件</span>
            <div class="attachment-main">
              <button
                v-if="!isReadonly"
                class="upload-box"
                type="button"
                :disabled="submitting"
                @click="fileInput?.click()"
              >
                <el-icon><UploadFilled /></el-icon>
                <span>上传附件</span>
              </button>
              <button
                v-else-if="!form.attachments.length"
                class="upload-box readonly"
                type="button"
                disabled
              >
                <el-icon><UploadFilled /></el-icon>
                <span>暂无附件</span>
              </button>
              <div v-if="form.attachments.length" class="attachment-list">
                <div v-for="(file, index) in form.attachments" :key="file.id || file.url" class="attachment-item">
                  <button type="button" @click="openPreview([file])">{{ file.name }}</button>
                  <button v-if="!isReadonly" type="button" class="remove-file" @click="removeAttachment(index)">删除</button>
                </div>
              </div>
              <input ref="fileInput" hidden type="file" @change="handleFileChange" />
            </div>
          </div>
        </div>

        <div v-if="mode === 'edit'" class="bottom-actions">
          <el-button class="bottom-btn" @click="backToList">返回</el-button>
          <el-button class="bottom-btn" type="primary" :loading="submitting" @click="saveDemand">保存</el-button>
        </div>
      </section>
    </template>

    <el-dialog v-model="assignVisible" title="分配企业" width="520px">
      <el-form label-width="86px">
        <el-form-item label="需求名称">
          <el-input :model-value="assignedDemand?.title || ''" disabled />
        </el-form-item>
        <el-form-item label="分配企业">
          <el-select
            v-model="assignForm.institutionId"
            filterable
            remote
            reserve-keyword
            clearable
            placeholder="请输入企业或机构名称"
            style="width: 100%"
            :remote-method="loadInstitutionOptions"
            :loading="institutionLoading"
            @change="handleInstitutionChange"
          >
            <el-option
              v-for="item in institutionOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAssign">确认分配</el-button>
      </template>
    </el-dialog>

    <AttachmentPreview v-model:visible="previewVisible" :files="previewFiles" />
  </section>
</template>

<style scoped lang="scss">
.demand-page {
  min-height: calc(100vh - 64px);
  padding: 0;
  background: #eef4ff;
  color: #0b2451;
  box-sizing: border-box;
}

.demand-list-panel,
.demand-detail-panel {
  min-height: calc(100vh - 118px);
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 10px 26px rgb(21 58 122 / 6%);
  box-sizing: border-box;
}

.demand-list-panel {
  padding: 10px 10px 18px;
}

.demand-list-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.demand-list-head h1,
.detail-head h1 {
  margin: 0;
  color: #0b2451;
  font-size: 22px;
  font-weight: 800;
}

.demand-inline-stats {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  color: #0b2451;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
}

.demand-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0;
  padding: 6px 0;
  border: 1px solid #e2e9f5;
  border-radius: 4px 4px 0 0;
  background: #f8fbff;
}

.demand-search {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-left: 10px;
}

.demand-keyword {
  width: 200px;
}

.demand-status-select {
  width: 126px;
}

.demand-page :deep(.el-button) {
  min-width: 58px;
  height: 30px;
  border-radius: 4px;
  font-weight: 600;
}

.demand-page :deep(.el-button--primary) {
  background: #1f73ff;
  border-color: #1f73ff;
}

.demand-keyword :deep(.el-input__wrapper),
.demand-status-select :deep(.el-select__wrapper) {
  min-height: 30px;
  border-radius: 4px;
  box-shadow: 0 0 0 1px #cdd7e8 inset;
}

.demand-table-wrap {
  position: relative;
  overflow-x: auto;
  cursor: default;
}

.demand-table-wrap.dragging {
  cursor: ew-resize;
  user-select: none;
}

.demand-table-wrap.dragging .demand-table {
  pointer-events: none;
}

.demand-table {
  width: 100%;
  min-width: 1440px;
  border-radius: 0;
  overflow: hidden;
  font-size: 13px;
}

.demand-table :deep(.el-table__header th) {
  height: 40px;
  background: #e9edf4;
  color: #0f2748;
  font-weight: 700;
}

.demand-table :deep(.el-table__body td) {
  height: 42px;
  color: #0f2748;
}

.demand-table :deep(.cell) {
  padding: 0 8px;
  line-height: 20px;
}

.demand-table :deep(.el-table__row:hover td) {
  background: #f7faff;
}

.budget-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #005fff;
  cursor: pointer;
  font: inherit;
  font-weight: 700;
}

.urgent-text {
  color: #667085;
  font-weight: 700;
}

.urgent-text.yes {
  color: #e5484d;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 50px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  box-sizing: border-box;
  font-size: 12px;
  font-weight: 700;
}

.status-pill.published {
  border: 1px solid #b8d1ff;
  background: #f2f7ff;
  color: #1f73ff;
}

.status-pill.completed {
  border: 1px solid #a7d9c1;
  background: #effaf4;
  color: #16814a;
}

.status-pill.closed {
  border: 1px solid #ffc9cf;
  background: #fff1f2;
  color: #e5484d;
}

.status-pill.draft,
.status-pill.pending {
  border: 1px solid #ffe2a8;
  background: #fffaf0;
  color: #b56a00;
}

.demand-action-group {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  white-space: nowrap;
}

.text-action {
  display: inline-flex;
  align-items: center;
  margin: 0;
  padding: 0;
  border: 1px solid transparent;
  background: transparent;
  color: #005fff;
  cursor: pointer;
  font-size: 13px;
  line-height: 22px;
  font-weight: 600;
}

.text-action:hover {
  color: #1f73ff;
}

.text-action.primary {
  background: transparent;
}

.text-action.assign {
  height: 22px;
  padding: 0 6px;
  border-color: #9bd8c7;
  border-radius: 3px;
  background: #eefbf7;
  color: #00856a;
}

.text-action.assign:hover {
  border-color: #57c3a8;
  background: #ddf7ef;
  color: #00735c;
}

.text-action.danger {
  color: #e5484d;
  background: transparent;
}

.demand-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

.demand-detail-panel {
  position: relative;
  padding: 22px 42px 120px;
  background:
    linear-gradient(180deg, #fbfdff 0, #fff 172px),
    #fff;
}

.detail-head {
  display: grid;
  grid-template-columns: 74px 1fr;
  align-items: center;
  width: min(1020px, calc(100vw - 330px));
  margin: 0 0 18px 0;
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  color: #0b2451;
  cursor: pointer;
  font-size: 15px;
  text-align: left;
}

.detail-form {
  width: min(960px, calc(100vw - 380px));
  margin-left: 68px;
  padding-top: 0;
}

.field-row,
.attachment-row {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  min-height: 42px;
  margin-bottom: 13px;
}

.field-row--single {
  width: 320px;
}

.field-row--textarea {
  width: 100%;
  align-items: start;
}

.field-row--textarea .field-label {
  padding-top: 8px;
}

.field-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  column-gap: 54px;
  row-gap: 2px;
  width: 100%;
}

.field-label {
  color: #0b2451;
  font-size: 14px;
  font-weight: 800;
  text-align: right;
  white-space: nowrap;
}

.detail-form :deep(.el-input__wrapper),
.detail-form :deep(.el-select__wrapper) {
  min-height: 34px;
  border-radius: 4px;
  box-shadow: 0 0 0 1px #d9e2ef inset;
}

.detail-form :deep(.el-input__inner),
.detail-form :deep(.el-textarea__inner) {
  color: #0b2451;
  font-size: 14px;
}

.detail-form :deep(.el-textarea__inner) {
  min-height: 94px;
  border-radius: 4px;
  box-shadow: 0 0 0 1px #d9e2ef inset;
}

.region-picker,
.date-picker {
  width: 100% !important;
}

.switch-wrap,
.budget-range {
  display: flex;
  align-items: center;
  gap: 10px;
}

.switch-wrap {
  height: 34px;
  color: #0b2451;
  font-size: 14px;
  font-weight: 700;
}

.budget-range :deep(.el-input) {
  flex: 1;
  min-width: 0;
}

.budget-range i {
  width: 12px;
  height: 1px;
  background: #aeb8c8;
}

.attachment-row {
  align-items: start;
  margin-top: 12px;
}

.attachment-main {
  display: grid;
  gap: 10px;
  justify-items: start;
}

.upload-box {
  display: grid;
  grid-template-rows: 26px 18px;
  gap: 4px;
  align-items: center;
  justify-content: center;
  justify-items: center;
  width: 148px;
  height: 74px;
  border: 1px dashed #c8d1df;
  border-radius: 4px;
  background: #fff;
  color: #0b2451;
  cursor: pointer;
  font-size: 22px;
}

.upload-box span {
  color: #5d6b82;
  font-size: 13px;
  font-weight: 700;
}

.upload-box:hover:not(:disabled) {
  border-color: #7aa7ff;
  background: #f8fbff;
}

.upload-box.readonly {
  cursor: default;
}

.attachment-list {
  display: grid;
  gap: 8px;
  width: min(520px, 100%);
}

.attachment-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 34px;
  padding: 0 10px;
  border: 1px solid #e1e8f3;
  border-radius: 4px;
  background: #f8fbff;
  box-sizing: border-box;
}

.attachment-item button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #005fff;
  cursor: pointer;
  font: inherit;
  font-weight: 700;
}

.attachment-item .remove-file {
  color: #e5484d;
}

.bottom-actions {
  position: fixed;
  left: calc(var(--dj-sidebar-width, 188px) + 20px);
  right: 20px;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
  gap: 28px;
  padding: 14px 94px;
  border-top: 1px solid #e2e9f3;
  background: rgb(255 255 255 / 94%);
  box-shadow: 0 -10px 24px rgb(21 58 122 / 7%);
  backdrop-filter: blur(6px);
  z-index: 8;
}

.bottom-btn {
  width: 120px;
  height: 38px;
  border-radius: 4px;
  font-weight: 700;
}

@media (max-width: 1100px) {
  .demand-list-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .demand-inline-stats {
    flex-wrap: wrap;
    gap: 8px;
  }

  .detail-form,
  .detail-head {
    width: 100%;
    margin-left: 0;
  }

  .field-grid {
    grid-template-columns: 1fr;
  }

  .bottom-actions {
    left: 20px;
    padding-right: 26px;
  }
}
</style>
