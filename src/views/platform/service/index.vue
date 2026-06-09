<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

import { getInstitutionInfoList, type InstitutionInfoItem } from '@/api/modules/institution'
import {
  deleteService,
  getOperatorServiceDetail,
  getOperatorServiceCountsByOwners,
  getOperatorServiceListByEnterprise,
  saveService,
  toggleOperatorServiceStatus,
} from '@/api/modules/service'
import { uploadGeneralFile } from '@/api/modules/file'
import { ServiceShelfStatus, ServiceType } from '@/enum/status'
import { useTableDragScroll } from '@/hooks/useTableDragScroll'
import type { ServiceForm, ServiceItem } from '@/types/business'
import { API_BASE_URL } from '@/utils/request'

type PageMode = 'list' | 'manage'
type DialogMode = 'create' | 'detail' | 'edit'
type UploadTarget = 'video' | 'main' | 'gallery'

interface ServiceOwner extends InstitutionInfoItem {
  serviceCount: number
}

const MAX_GALLERY_IMAGE_COUNT = 3
const pageMode = ref<PageMode>('list')
const loading = ref(false)
const serviceLoading = ref(false)
const submitting = ref(false)
const dialogVisible = ref(false)
const dialogMode = ref<DialogMode>('create')
const currentOwner = ref<ServiceOwner | null>(null)
const currentServiceId = ref('')
const currentServiceStatus = ref(ServiceShelfStatus.Disabled)
const ownerRows = ref<ServiceOwner[]>([])
const serviceRows = ref<ServiceItem[]>([])
const total = ref(0)
const serviceTotal = ref(0)
const uploadTarget = ref<UploadTarget>('main')
const uploadIndex = ref(0)
const fileInput = ref<HTMLInputElement | null>(null)
const localPreviewUrls = reactive<Record<string, string>>({})
const {
  tableDragRef: ownerTableDragRef,
  tableDragging: ownerTableDragging,
  handleTablePointerDown: handleOwnerTablePointerDown,
  handleTablePointerMove: handleOwnerTablePointerMove,
  handleTablePointerEnd: handleOwnerTablePointerEnd,
} = useTableDragScroll()
const {
  tableDragRef: serviceTableDragRef,
  tableDragging: serviceTableDragging,
  handleTablePointerDown: handleServiceTablePointerDown,
  handleTablePointerMove: handleServiceTablePointerMove,
  handleTablePointerEnd: handleServiceTablePointerEnd,
} = useTableDragScroll()
const ownerQuery = reactive({
  keyword: '',
  pageNum: 1,
  pageSize: 10,
})
const serviceQuery = reactive({
  keyword: '',
  pageNum: 1,
  pageSize: 10,
})
let suppressNextOwnerPageChange = false
let suppressNextServicePageChange = false
const form = reactive<ServiceForm>({
  serviceName: '',
  serviceCode: '',
  inspectionItemId: '',
  institutionId: '',
  serviceType: ServiceType.Inspection,
  categoryCode: '检验检测',
  categoryName: '检验检测',
  specification: '',
  sampleType: '',
  defaultStd: '',
  targetCustomer: '',
  contactName: '',
  contactPhone: '',
  priceText: '',
  price: undefined,
  cycleDays: undefined,
  cycleNegotiable: false,
  supportCma: false,
  supportCnas: false,
  supportUrgent: false,
  urgentExtraFee: undefined,
  description: '',
  serviceRequirement: '',
  sampleMailingAddress: '',
  videoUrl: '',
  coverUrl: '',
  imageUrls: [],
  sort: 0,
})

const dialogTitle = computed(() => {
  if (dialogMode.value === 'create') return '服务新增'
  if (dialogMode.value === 'edit') return '服务编辑'
  return '服务查看'
})
const isDialogReadonly = computed(() => dialogMode.value === 'detail')
const currentOwnerName = computed(() => currentOwner.value?.institutionName || '')
const currentOwnerRowsCount = computed(() => ownerRows.value.length)
const listedServiceCount = computed(() => ownerRows.value.reduce((sum, item) => sum + formatServiceCount(item.serviceCount), 0))
const emptyServiceOwnerCount = computed(() => ownerRows.value.filter((item) => formatServiceCount(item.serviceCount) <= 0).length)
const canAddGalleryImage = computed(
  () =>
    !isDialogReadonly.value &&
    (Boolean(form.coverUrl) || Boolean(form.imageUrls?.length)) &&
    (form.imageUrls?.length || 0) < MAX_GALLERY_IMAGE_COUNT,
)
const uploadAccept = computed(() =>
  uploadTarget.value === 'video' ? '.avi,.mp4,video/*' : 'image/*',
)

function maskPhone(phone?: string) {
  return phone ? phone.replace(/^(\d{3})\d{4}(\d+)/, '$1****$2') : '-'
}

function formatServiceCount(count: number) {
  return Number.isFinite(count) ? count : 0
}

function resetForm() {
  Object.assign(form, {
    serviceName: '',
    serviceCode: '',
    inspectionItemId: '',
    institutionId: currentOwner.value?.id || '',
    serviceType: ServiceType.Inspection,
    categoryCode: '检验检测',
    categoryName: '检验检测',
    specification: '',
    sampleType: '',
    defaultStd: '',
    targetCustomer: '',
    contactName: '',
    contactPhone: '',
    priceText: '',
    price: undefined,
    cycleDays: undefined,
    cycleNegotiable: false,
    supportCma: false,
    supportCnas: false,
    supportUrgent: false,
    urgentExtraFee: undefined,
    description: '',
    serviceRequirement: '',
    sampleMailingAddress: '',
    videoUrl: '',
    coverUrl: '',
    imageUrls: [],
    sort: 0,
  })
}

function fillForm(row: ServiceItem) {
  Object.assign(form, {
    serviceName: row.serviceName,
    serviceCode: row.serviceCode || row.inspectionItemId || '',
    inspectionItemId: row.inspectionItemId || row.serviceCode || '',
    institutionId: row.institutionId || currentOwner.value?.id || '',
    serviceType: row.serviceType,
    categoryCode: row.categoryCode || '检验检测',
    categoryName: row.categoryName || row.categoryCode || '检验检测',
    specification: row.specification || '',
    sampleType: row.sampleType || '',
    defaultStd: row.defaultStd || '',
    targetCustomer: row.targetCustomer || '',
    contactName: row.contactName || currentOwner.value?.contactName || '',
    contactPhone: row.contactPhone || currentOwner.value?.contactPhone || '',
    priceText: row.priceText,
    price: row.price,
    cycleDays: row.cycleDays,
    cycleNegotiable: Boolean(row.cycleNegotiable),
    supportCma: row.supportCma,
    supportCnas: row.supportCnas,
    supportUrgent: row.supportUrgent,
    urgentExtraFee: row.urgentExtraFee,
    description: row.description || '',
    serviceRequirement: row.serviceRequirement || '',
    sampleMailingAddress: row.sampleMailingAddress || currentOwner.value?.mailingAddress || '',
    videoUrl: row.videoUrl || '',
    coverUrl: row.coverUrl || '',
    imageUrls: (row.imageUrls || []).filter(Boolean).slice(0, MAX_GALLERY_IMAGE_COUNT),
    sort: row.sort ?? 0,
  })
}

async function loadOwners() {
  loading.value = true
  try {
    const res = await getInstitutionInfoList(ownerQuery)
    const countMap = await getOperatorServiceCountsByOwners(
      res.list,
      ServiceShelfStatus.Enabled,
    ).catch(() => new Map<string, number>())
    const rows = res.list.map((item) => ({
      ...item,
      serviceCount: countMap.get(item.id) || 0,
    }))
    ownerRows.value = rows
    total.value = res.total
  } finally {
    loading.value = false
  }
}

async function loadServices() {
  if (!currentOwner.value) return
  serviceLoading.value = true
  try {
    const res = await getOperatorServiceListByEnterprise(
      currentOwner.value.enterpriseId || currentOwner.value.id,
      currentOwner.value.institutionName,
      {
        pageNum: serviceQuery.pageNum,
        pageSize: serviceQuery.pageSize,
        keyword: serviceQuery.keyword,
        institutionId: currentOwner.value.id,
      },
    )
    serviceRows.value = res.list
    serviceTotal.value = res.total
  } finally {
    serviceLoading.value = false
  }
}

function searchOwners() {
  ownerQuery.pageNum = 1
  void loadOwners()
}

function searchServices() {
  serviceQuery.pageNum = 1
  void loadServices()
}

function handleOwnerPageChange() {
  if (suppressNextOwnerPageChange) {
    suppressNextOwnerPageChange = false
    return
  }
  void loadOwners()
}

function handleOwnerSizeChange() {
  suppressNextOwnerPageChange = true
  ownerQuery.pageNum = 1
  void loadOwners()
  window.setTimeout(() => {
    suppressNextOwnerPageChange = false
  })
}

function handleServicePageChange() {
  if (suppressNextServicePageChange) {
    suppressNextServicePageChange = false
    return
  }
  void loadServices()
}

function handleServiceSizeChange() {
  suppressNextServicePageChange = true
  serviceQuery.pageNum = 1
  void loadServices()
  window.setTimeout(() => {
    suppressNextServicePageChange = false
  })
}

async function openManage(row: ServiceOwner) {
  currentOwner.value = row
  serviceQuery.keyword = ''
  serviceQuery.pageNum = 1
  pageMode.value = 'manage'
  await loadServices()
}

function backToList() {
  pageMode.value = 'list'
  currentOwner.value = null
  void loadOwners()
}

async function openCreateDialog(owner?: ServiceOwner) {
  if (owner) currentOwner.value = owner
  if (!currentOwner.value) {
    if (!ownerRows.value.length) {
      ElMessage.warning('请先新增机构信息后再新增服务')
      return
    }
    currentOwner.value = ownerRows.value[0] || null
  }
  dialogMode.value = 'create'
  currentServiceId.value = ''
  currentServiceStatus.value = ServiceShelfStatus.Disabled
  resetForm()
  dialogVisible.value = true
}

async function openServiceDialog(row: ServiceItem, mode: DialogMode) {
  dialogMode.value = mode
  currentServiceId.value = row.id
  currentServiceStatus.value = row.status
  const detail = await getOperatorServiceDetail(row.id).catch(() => row)
  fillForm(detail)
  dialogVisible.value = true
}

async function submitForm() {
  if (!currentOwner.value) return
  if (!form.cycleNegotiable && !(typeof form.cycleDays === 'number' && Number.isFinite(form.cycleDays) && form.cycleDays > 0)) {
    ElMessage.warning('请输入服务周期或选择周期面议')
    return
  }
  submitting.value = true
  try {
    const serviceId = await saveService({
      ...form,
      id: currentServiceId.value || undefined,
      enterpriseId: currentOwner.value.enterpriseId || currentOwner.value.id,
      enterpriseName: currentOwner.value.institutionName,
      institutionId: currentOwner.value.id,
    })
    if (dialogMode.value === 'create' && serviceId) {
      currentServiceStatus.value = ServiceShelfStatus.Disabled
    }
    ElMessage.success(dialogMode.value === 'create' ? '提交成功' : '保存成功')
    dialogVisible.value = false
    await loadServices()
    await loadOwners()
  } finally {
    submitting.value = false
  }
}

async function toggleShelf(row: ServiceItem) {
  await toggleOperatorServiceStatus(row.id, row.status)
  ElMessage.success(row.status === ServiceShelfStatus.Enabled ? '下架成功' : '上架成功')
  await loadServices()
  await loadOwners()
}

async function removeService(row: ServiceItem) {
  try {
    await ElMessageBox.confirm('确认删除该服务吗?', '提示', { type: 'warning' })
  } catch {
    return
  }
  await deleteService(row.id)
  ElMessage.success('删除成功')
  await loadServices()
  await loadOwners()
}

function chooseFile(target: UploadTarget, index = 0) {
  if (isDialogReadonly.value) return
  uploadTarget.value = target
  uploadIndex.value = index
  fileInput.value?.click()
}

function removeVideo() {
  form.videoUrl = ''
}

function removeMainImage() {
  revokeLocalPreviewUrl(form.coverUrl)
  form.coverUrl = ''
}

function removeGalleryImage(index: number) {
  revokeLocalPreviewUrl(form.imageUrls?.[index])
  form.imageUrls?.splice(index, 1)
}

function setLocalPreviewUrl(value: string, file: File) {
  if (!value || !file.type.startsWith('image/')) return
  revokeLocalPreviewUrl(value)
  localPreviewUrls[value] = URL.createObjectURL(file)
}

function revokeLocalPreviewUrl(value?: string) {
  const key = String(value || '')
  const previewUrl = localPreviewUrls[key]
  if (!previewUrl) return
  URL.revokeObjectURL(previewUrl)
  delete localPreviewUrls[key]
}

function revokeAllLocalPreviewUrls() {
  Object.keys(localPreviewUrls).forEach((key) => revokeLocalPreviewUrl(key))
}

function getFileNameFromUrl(value?: string) {
  const text = String(value || '').trim()
  if (!text) return '已上传文件'
  const clean = (text.split('?')[0] || '').split('#')[0] || ''
  try {
    return decodeURIComponent(clean.split('/').pop() || '已上传文件')
  } catch {
    return clean.split('/').pop() || '已上传文件'
  }
}

function getPreviewFileUrl(value?: string) {
  const url = String(value || '').trim()
  if (!url) return ''
  if (localPreviewUrls[url]) return localPreviewUrls[url]
  if (/^(https?:|blob:|data:)/i.test(url)) return url
  if (url.startsWith('//')) return `https:${url}`
  if (url.startsWith('/')) return `${API_BASE_URL}${url}`
  return `${API_BASE_URL}/${url}`
}

async function uploadFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  const uploaded = await uploadGeneralFile(file, 'service')
  const url = uploaded.url || uploaded.objectName || uploaded.fileKey || ''
  if (uploadTarget.value === 'video') form.videoUrl = url
  if (uploadTarget.value === 'main') {
    if (form.coverUrl !== url) revokeLocalPreviewUrl(form.coverUrl)
    form.coverUrl = url
    setLocalPreviewUrl(url, file)
  }
  if (uploadTarget.value === 'gallery') {
    if (!form.imageUrls) form.imageUrls = []
    if (uploadIndex.value >= form.imageUrls.length) {
      if (form.imageUrls.length < MAX_GALLERY_IMAGE_COUNT) {
        form.imageUrls.push(url)
        setLocalPreviewUrl(url, file)
      }
    } else {
      if (form.imageUrls[uploadIndex.value] !== url) revokeLocalPreviewUrl(form.imageUrls[uploadIndex.value])
      form.imageUrls[uploadIndex.value] = url
      setLocalPreviewUrl(url, file)
    }
  }
  ElMessage.success('上传成功')
}

function exportCsv() {
  const rows = pageMode.value === 'list' ? ownerRows.value : serviceRows.value
  const csv = rows.map((row) => Object.values(row).slice(0, 8).join(',')).join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `服务管理-${Date.now()}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function priceText(row: ServiceItem) {
  return row.price ?? row.priceText?.match(/\d+(?:\.\d+)?/)?.[0] ?? '-'
}

function cycleDaysText(value?: number, negotiable?: boolean) {
  if (negotiable) return '周期面议'
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? `${value}天` : '-'
}

function statusText(row: ServiceItem) {
  return row.status === ServiceShelfStatus.Enabled ? '已上架' : '未上架'
}

onMounted(() => {
  void loadOwners()
})

onBeforeUnmount(() => {
  revokeAllLocalPreviewUrls()
})
</script>

<template>
  <section class="platform-service-page">
    <template v-if="pageMode === 'list'">
      <section class="service-list-panel">
      <div class="list-head">
        <div>
          <h1>服务列表</h1>
          <p>按机构维护服务上架、下架和服务资料。</p>
        </div>
        <div class="service-stat-strip">
          <div class="service-stat-item primary">
            <span>当前页</span>
            <strong>{{ currentOwnerRowsCount }}</strong>
          </div>
          <div class="service-stat-item">
            <span>机构总数</span>
            <strong>{{ total }}</strong>
          </div>
          <div class="service-stat-item success">
            <span>上架服务</span>
            <strong>{{ listedServiceCount }}</strong>
          </div>
          <div class="service-stat-item warning">
            <span>暂无服务</span>
            <strong>{{ emptyServiceOwnerCount }}</strong>
          </div>
        </div>
      </div>
      <h1>服务列表</h1>
      <div class="service-toolbar">
        <div class="service-search">
          <el-input v-model="ownerQuery.keyword" class="keyword-input" clearable placeholder="请输入搜索关键词" @keyup.enter="searchOwners" />
          <el-button type="primary" @click="searchOwners">搜索</el-button>
        </div>
        <div class="service-actions">
          <el-button class="outline-button" @click="exportCsv">导出</el-button>
          <el-button type="primary" @click="openCreateDialog()">新增</el-button>
        </div>
      </div>

      <div
        ref="ownerTableDragRef"
        class="service-table-wrap"
        :class="{ dragging: ownerTableDragging }"
        @pointerdown="handleOwnerTablePointerDown"
        @pointermove="handleOwnerTablePointerMove"
        @pointerup="handleOwnerTablePointerEnd"
        @pointercancel="handleOwnerTablePointerEnd"
      >
      <el-table v-loading="loading" :data="ownerRows" border class="plain-table service-owner-table">
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="institutionName" label="机构名称" min-width="260" align="center" show-overflow-tooltip />
        <el-table-column prop="creditCode" label="统一社会信用代码" min-width="230" align="center" show-overflow-tooltip />
        <el-table-column prop="contactName" label="联系人" width="150" align="center" />
        <el-table-column label="联系方式" width="150" align="center">
          <template #default="{ row }">{{ maskPhone(row.contactPhone) }}</template>
        </el-table-column>
        <el-table-column label="上架服务总数" width="170" align="center">
          <template #default="{ row }">{{ formatServiceCount(row.serviceCount) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="160" align="center">
          <template #default="{ row }">
            <button class="text-action" type="button" @click="openManage(row)">管理服务</button>
          </template>
        </el-table-column>
      </el-table>
      </div>

      <div class="service-pagination">
        <el-pagination
          v-model:current-page="ownerQuery.pageNum"
          v-model:page-size="ownerQuery.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          background
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="handleOwnerPageChange"
          @size-change="handleOwnerSizeChange"
        />
      </div>
      </section>
    </template>

    <template v-else>
      <div class="detail-head">
        <button class="back-btn" type="button" @click="backToList">‹ 返回</button>
        <h1>服务管理</h1>
      </div>

      <div class="manage-card owner-card">
        <div class="manage-card-head">
          <div>
            <strong>机构概览</strong>
            <span>当前机构基础联系信息。</span>
          </div>
        </div>
      <table class="owner-info-table">
        <tbody>
          <tr>
            <th>企业名称</th>
            <td>{{ currentOwnerName }}</td>
            <th>联系人</th>
            <td>{{ currentOwner?.contactName || '-' }}</td>
          </tr>
          <tr>
            <th>统一社会信用代码</th>
            <td>{{ currentOwner?.creditCode || '-' }}</td>
            <th>联系电话</th>
            <td>{{ currentOwner?.contactPhone || '-' }}</td>
          </tr>
        </tbody>
      </table>
      </div>

      <div class="manage-card service-card">
        <div class="manage-card-head">
          <div>
            <strong>服务明细</strong>
            <span>维护当前机构的服务项目、价格、周期和上下架状态。</span>
          </div>
        </div>
      <div class="service-toolbar manage-toolbar">
        <div class="service-search">
          <el-input v-model="serviceQuery.keyword" class="keyword-input" clearable placeholder="请输入搜索关键词" @keyup.enter="searchServices" />
          <el-button type="primary" @click="searchServices">搜索</el-button>
        </div>
        <el-button type="primary" @click="openCreateDialog()">新增</el-button>
      </div>

      <div
        ref="serviceTableDragRef"
        class="service-table-wrap"
        :class="{ dragging: serviceTableDragging }"
        @pointerdown="handleServiceTablePointerDown"
        @pointermove="handleServiceTablePointerMove"
        @pointerup="handleServiceTablePointerEnd"
        @pointercancel="handleServiceTablePointerEnd"
      >
        <el-table v-loading="serviceLoading" :data="serviceRows" border class="plain-table service-detail-table">
          <el-table-column type="index" label="序号" width="58" align="center" />
          <el-table-column prop="serviceName" label="服务名称" min-width="230" align="center" show-overflow-tooltip />
          <el-table-column label="参考价（元）" width="110" align="center">
            <template #default="{ row }">{{ priceText(row) }}</template>
          </el-table-column>
          <el-table-column label="服务周期" width="120" align="center">
            <template #default="{ row }">{{ cycleDaysText(row.cycleDays, row.cycleNegotiable) }}</template>
          </el-table-column>
          <el-table-column prop="categoryCode" label="服务类别" width="120" align="center" />
          <el-table-column label="状态" width="90" align="center">
            <template #default="{ row }">{{ statusText(row) }}</template>
          </el-table-column>
          <el-table-column label="用户评价" width="110" align="center">
            <template #default="{ row }">{{ row.orderCount || 0 }}条</template>
          </el-table-column>
          <el-table-column label="综合评分" width="100" align="center">
            <template #default="{ row }">{{ row.viewCount ? '4.9' : '-' }}</template>
          </el-table-column>
          <el-table-column prop="updatedAt" label="更新时间" min-width="170" align="center" />
          <el-table-column label="操作" width="180" align="center">
            <template #default="{ row }">
              <button class="text-action" type="button" @click="openServiceDialog(row, 'detail')">查看</button>
              <button class="text-action" type="button" @click="openServiceDialog(row, 'edit')">编辑</button>
              <button class="text-action" type="button" @click="toggleShelf(row)">
                {{ row.status === ServiceShelfStatus.Enabled ? '下架' : '上架' }}
              </button>
              <button class="text-action danger" type="button" @click="removeService(row)">删除</button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="service-pagination">
        <el-pagination
          v-model:current-page="serviceQuery.pageNum"
          v-model:page-size="serviceQuery.pageSize"
          :total="serviceTotal"
            :page-sizes="[10, 20, 50]"
            background
            layout="total, sizes, prev, pager, next, jumper"
            @current-change="handleServicePageChange"
            @size-change="handleServiceSizeChange"
          />
      </div>
      </div>
    </template>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="930px" class="service-dialog" append-to-body>
      <button class="dialog-close" type="button" @click="dialogVisible = false">×</button>
      <div class="dialog-section">
        <div class="dialog-section-title">
          <strong>服务信息</strong>
          <span>填写服务名称、价格、周期和服务要求。</span>
        </div>
      <table class="service-form-table">
        <tbody>
          <tr>
            <th>服务名称</th>
            <td>
              <el-input v-if="!isDialogReadonly" v-model="form.serviceName" />
              <span v-else>{{ form.serviceName }}</span>
            </td>
            <th>样品邮寄地址</th>
            <td>
              <el-input v-if="!isDialogReadonly" v-model="form.sampleMailingAddress" />
              <span v-else>{{ form.sampleMailingAddress }}</span>
            </td>
          </tr>
          <tr>
            <th>参考价格</th>
            <td>
              <el-input v-if="!isDialogReadonly" v-model="form.priceText" />
              <span v-else>{{ form.priceText }}</span>
            </td>
            <th>联系电话</th>
            <td>
              <el-input v-if="!isDialogReadonly" v-model="form.contactPhone" />
              <span v-else>{{ form.contactPhone }}</span>
            </td>
          </tr>
          <tr>
            <th>服务周期</th>
            <td>
              <div v-if="!isDialogReadonly" class="cycle-field">
                <el-radio-group v-model="form.cycleNegotiable" class="cycle-mode-group">
                  <el-radio-button :value="false">按天</el-radio-button>
                  <el-radio-button :value="true">面议</el-radio-button>
                </el-radio-group>
                <div v-if="!form.cycleNegotiable" class="cycle-days-input">
                  <el-input-number
                    v-model="form.cycleDays"
                    :min="1"
                    controls-position="right"
                  />
                  <span class="cycle-days-input__unit">天</span>
                </div>
                <span v-else class="cycle-negotiable-preview">周期面议</span>
              </div>
              <span v-else>{{ cycleDaysText(form.cycleDays, form.cycleNegotiable) }}</span>
            </td>
            <th>联系人</th>
            <td>
              <el-input v-if="!isDialogReadonly" v-model="form.contactName" />
              <span v-else>{{ form.contactName }}</span>
            </td>
          </tr>
          <tr>
            <th>服务简介</th>
            <td colspan="3">
              <el-input v-if="!isDialogReadonly" v-model="form.description" type="textarea" :rows="4" />
              <span v-else>{{ form.description }}</span>
            </td>
          </tr>
          <tr>
            <th>服务要求</th>
            <td colspan="3">
              <el-input v-if="!isDialogReadonly" v-model="form.serviceRequirement" type="textarea" :rows="4" />
              <span v-else>{{ form.serviceRequirement }}</span>
            </td>
          </tr>
        </tbody>
      </table>
      </div>

      <div class="dialog-section media-dialog-section">
        <div class="dialog-section-title">
          <strong>素材资料</strong>
          <span>上传服务视频、主图和最多 3 张展示图。</span>
        </div>
      <div class="media-line">
        <span>视频:</span>
        <button v-if="!isDialogReadonly" class="upload-small" type="button" @click="chooseFile('video')">
          {{ form.videoUrl ? '更换' : '上传' }}
        </button>
        <span v-if="form.videoUrl" class="file-chip">
          <span>{{ getFileNameFromUrl(form.videoUrl) }}</span>
          <button
            v-if="!isDialogReadonly"
            class="media-remove-btn inline-remove-btn"
            type="button"
            aria-label="删除视频"
            @click="removeVideo"
          >
            ×
          </button>
        </span>
        <div v-if="isDialogReadonly && form.videoUrl" class="video-preview"></div>
        <small>提示：上传视频格式avi、mp4，大小不超过20mb</small>
      </div>

      <div class="image-line">
        <span>图片</span>
        <div class="image-list">
          <button class="image-box main-image" type="button" @click="chooseFile('main')">
            <img v-if="form.coverUrl" :src="getPreviewFileUrl(form.coverUrl)" alt="主图" />
            <span v-else class="upload-add-icon">+</span>
            <em>添加文件</em>
            <span
              v-if="!isDialogReadonly && form.coverUrl"
              class="media-remove-btn"
              aria-label="删除主图"
              @click.stop="removeMainImage"
            >
              ×
            </span>
          </button>
          <button
            v-for="(_, index) in form.imageUrls"
            :key="index"
            class="image-box"
            type="button"
            @click="chooseFile('gallery', index)"
          >
            <img v-if="form.imageUrls?.[index]" :src="getPreviewFileUrl(form.imageUrls[index])" alt="其他图片" />
            <template v-else>
              <span class="upload-add-icon">+</span>
              <em>添加文件</em>
            </template>
            <span
              v-if="!isDialogReadonly && form.imageUrls?.[index]"
              class="media-remove-btn"
              aria-label="删除展示图"
              @click.stop="removeGalleryImage(index)"
            >
              ×
            </span>
          </button>
          <button
            v-if="canAddGalleryImage"
            class="image-box add-image"
            type="button"
            @click="chooseFile('gallery', form.imageUrls?.length || 0)"
          >
            <span class="upload-add-icon">+</span>
            <em>添加文件</em>
          </button>
        </div>
      </div>

      </div>

      <input ref="fileInput" hidden type="file" :accept="uploadAccept" @change="uploadFile" />

      <template #footer>
        <div class="dialog-footer">
          <el-button class="bottom-btn" @click="dialogVisible = false">{{ isDialogReadonly ? '返回' : '取消' }}</el-button>
          <el-button v-if="!isDialogReadonly" class="bottom-btn" type="primary" :loading="submitting" @click="submitForm">
            {{ dialogMode === 'create' ? '提交' : '保存' }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </section>
</template>

<style lang="scss">
.platform-service-page {
  min-height: calc(100vh - 64px);
  margin: 14px 14px 0;
  padding: 20px 18px 42px;
  border-radius: 8px 8px 0 0;
  background: #fff;
  color: #0b2451;
  box-sizing: border-box;
}

.platform-service-page h1 {
  margin: 0 0 14px;
  font-size: 20px;
  font-weight: 700;
}

.service-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.manage-toolbar {
  margin-top: 34px;
}

.service-search,
.service-actions {
  display: flex;
  gap: 8px;
}

.platform-service-page .keyword-input {
  width: 250px;
}

.platform-service-page .el-button {
  min-width: 72px;
  height: 32px;
  border-radius: 3px;
  font-weight: 600;
}

.platform-service-page .el-button--primary,
.service-dialog .el-button--primary {
  background: #1f73ff;
  border-color: #1f73ff;
}

.platform-service-page .outline-button {
  color: #1f73ff;
  border-color: #1f73ff;
  background: #fff;
}

.plain-table {
  width: 100%;
  font-size: 13px;
}

.plain-table .el-table__header th {
  height: 38px;
  background: #eef0f4;
  color: #0f2748;
  font-weight: 700;
}

.plain-table .el-table__body td {
  height: 38px;
  color: #0f2748;
}

.platform-service-page .text-action {
  margin: 0 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #005fff;
  cursor: pointer;
  font-size: 13px;
  white-space: nowrap;
}

.service-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}

.platform-service-page .detail-head {
  display: grid;
  grid-template-columns: 76px 1fr;
  align-items: center;
  margin-bottom: 12px;
}

.platform-service-page .back-btn {
  border: 0;
  background: transparent;
  color: #0b2451;
  cursor: pointer;
  font-size: 15px;
  text-align: left;
}

.owner-info-table,
.service-form-table {
  width: 1040px;
  border-collapse: collapse;
  margin-left: 56px;
  font-size: 13px;
}

.owner-info-table th,
.service-form-table th {
  width: 250px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid #dfe5ee;
  background: #f2f5f9;
  color: #0b2451;
  text-align: left;
  font-weight: 700;
}

.owner-info-table td,
.service-form-table td {
  height: 34px;
  padding: 0 10px;
  border: 1px solid #dfe5ee;
  color: #111827;
}

.service-detail-table {
  width: calc(100% - 100px);
  margin-left: 56px;
}

.service-dialog .el-dialog {
  --el-dialog-padding-primary: 0;
}

.service-dialog .el-dialog__header {
  height: 48px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid #dfe5ee;
}

.service-dialog .el-dialog__title {
  color: #0b2451;
  font-size: 18px;
  font-weight: 700;
}

.service-dialog .el-dialog__headerbtn {
  display: none;
}

.service-dialog .el-dialog__body {
  padding: 0 64px 20px;
}

.service-dialog .dialog-close {
  position: absolute;
  top: 12px;
  right: 18px;
  border: 0;
  background: transparent;
  color: #111827;
  cursor: pointer;
  font-size: 30px;
  line-height: 1;
}

.service-form-table {
  width: 825px;
  margin: 0;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  border: 1px solid #dfe5ee;
}

.service-form-table th {
  width: 180px;
  background: #f2f5f9;
}

.service-form-table td {
  width: 220px;
  background: #fff;
}

.service-form-table th,
.service-form-table td {
  border-right: 1px solid #dfe5ee;
  border-bottom: 1px solid #dfe5ee;
}

.service-form-table th:last-child,
.service-form-table td:last-child {
  border-right: 0;
}

.service-form-table tr:last-child th,
.service-form-table tr:last-child td {
  border-bottom: 0;
}

.service-form-table tr:hover th {
  background: #f2f5f9;
}

.service-form-table tr:hover td {
  background: #fff;
}

.service-form-table tr:nth-child(4) th,
.service-form-table tr:nth-child(5) th {
  height: 78px;
}

.service-form-table .el-input__wrapper,
.service-form-table .el-textarea__inner {
  background: #fff;
  box-shadow: 0 0 0 1px #dce5f2 inset;
}

.cycle-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.cycle-mode-group .el-radio-button__inner {
  height: 32px;
  padding: 0 10px;
  line-height: 30px;
}

.cycle-days-input {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 110px;
}

.cycle-days-input .el-input-number {
  flex: 1;
  min-width: 0;
}

.cycle-days-input__unit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  min-width: 38px;
  margin-left: -1px;
  border: 1px solid #dce5f2;
  border-radius: 0 4px 4px 0;
  background: #f5f7fa;
  color: #606266;
  font-size: 13px;
  box-sizing: border-box;
}

.cycle-days-input .el-input__wrapper {
  border-radius: 4px 0 0 4px;
}

.cycle-negotiable-preview {
  display: inline-flex;
  align-items: center;
  flex: 1;
  min-width: 110px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid #dce5f2;
  border-radius: 4px;
  background: #f8fbff;
  color: #1f5ea8;
  font-size: 13px;
  font-weight: 600;
  box-sizing: border-box;
}

.media-line {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 32px 0 36px 16px;
  font-size: 13px;
  font-weight: 700;
}

.media-line small {
  color: #8a94a6;
  font-weight: 400;
}

.upload-small {
  width: 54px;
  height: 26px;
  border: 1px solid #cfd6df;
  border-radius: 3px;
  background: #fff;
  cursor: pointer;
}

.file-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 220px;
  height: 28px;
  padding: 0 4px 0 10px;
  border: 1px solid #d7e4f4;
  border-radius: 999px;
  background: #f8fbff;
  color: #1f5ea8;
  font-size: 12px;
  font-weight: 700;
}

.file-chip > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-preview {
  width: 150px;
  height: 76px;
  background:
    linear-gradient(to top right, transparent calc(50% - 0.5px), #cfd6df 50%, transparent calc(50% + 0.5px)),
    linear-gradient(to bottom right, transparent calc(50% - 0.5px), #cfd6df 50%, transparent calc(50% + 0.5px)),
    #e5e5e5;
}

.image-line {
  display: grid;
  grid-template-columns: 40px 1fr;
  gap: 16px;
  align-items: start;
  margin-left: 16px;
  font-size: 13px;
  font-weight: 700;
}

.image-list {
  display: flex;
  align-items: flex-start;
  gap: 22px;
}

.image-box {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 145px;
  height: 72px;
  overflow: hidden;
  border: 1px solid #d7e4f4;
  border-radius: 8px;
  background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 70%);
  color: #0b2451;
  cursor: pointer;
  font-size: 0;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.image-box .upload-add-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #edf4ff;
  box-shadow: inset 0 0 0 1px #c9dbf4;
  color: #2f5f9f;
  font-size: 24px;
  font-weight: 400;
  line-height: 1;
}

.image-box img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.image-box em {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 8px;
  color: #1f5ea8;
  font-size: 13px;
  font-style: normal;
  font-weight: 700;
  text-align: center;
}

.image-box.has-image em,
.image-box:has(img) em {
  display: none;
}

.media-remove-btn {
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
  transition: background 0.16s ease, opacity 0.16s ease;
}

.image-box:hover .media-remove-btn,
.file-chip:hover .inline-remove-btn {
  opacity: 1;
}

.media-remove-btn:hover {
  background: #ef4444;
}

.inline-remove-btn {
  position: static;
  width: 20px;
  height: 20px;
  border-color: rgb(239 68 68 / 18%);
  background: #fff;
  color: #d92d20;
  opacity: 1;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 18px 64px 30px;
}

.service-dialog .bottom-btn {
  width: 120px;
  height: 36px;
}

.platform-service-page {
  margin: 14px 14px 0;
  padding: 24px 26px 80px;
  border: 1px solid #e3ebf7;
  border-radius: 8px 8px 0 0;
  background: #fff;
  box-shadow: 0 10px 24px rgb(21 58 122 / 4%);
}

.platform-service-page > h1 {
  display: none;
}

.platform-service-page .list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 14px;
}

.platform-service-page .list-head h1 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
}

.platform-service-page .list-head p {
  margin: 8px 0 0;
  color: #66758f;
  font-size: 13px;
}

.platform-service-page .list-stat {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 30px;
  padding: 0 12px;
  border: 1px solid #cfe0ff;
  border-radius: 999px;
  background: #f7fbff;
  box-sizing: border-box;
}

.platform-service-page .list-stat span {
  display: inline;
  color: #6b7890;
  font-size: 12px;
}

.platform-service-page .list-stat strong {
  display: inline;
  margin-top: 0;
  color: #0b2451;
  font-size: 16px;
  line-height: 1;
}

.service-toolbar {
  padding: 12px 14px;
  border: 1px solid #dbe7f7;
  border-radius: 8px 8px 0 0;
  background: #f8fbff;
}

.plain-table {
  overflow: hidden;
  border-radius: 0 0 8px 8px;
  background: #fff;
}

.plain-table .el-table__header th {
  height: 44px;
  background: #e9edf4;
}

.plain-table .el-table__body td {
  height: 52px;
}

.plain-table .el-table__row:hover td {
  background: #f7faff;
}

.platform-service-page .text-action {
  min-width: 36px;
  height: 24px;
  margin: 0 2px;
  padding: 0 6px;
  border-radius: 4px;
  background: #f4f8ff;
  font-weight: 700;
  line-height: 24px;
}

.plain-table .el-table__body td:last-child .cell {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  flex-wrap: nowrap;
}

.platform-service-page .text-action:hover {
  background: #eaf2ff;
}

.platform-service-page .detail-head {
  width: min(1160px, calc(100vw - 330px));
  margin-left: 52px;
  margin-bottom: 16px;
}

.platform-service-page .manage-card {
  width: min(1160px, calc(100vw - 330px));
  margin: 0 0 18px 52px;
  padding: 18px 20px 20px;
  border: 1px solid #dfe8f6;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 20px rgb(22 73 154 / 5%);
  box-sizing: border-box;
}

.platform-service-page .manage-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid #edf2f8;
}

.platform-service-page .manage-card-head strong {
  display: block;
  color: #0b2451;
  font-size: 17px;
  font-weight: 800;
}

.platform-service-page .manage-card-head span {
  display: block;
  margin-top: 6px;
  color: #6b7890;
  font-size: 13px;
}

.platform-service-page .manage-card-head i {
  min-width: 42px;
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  background: #eef5ff;
  color: #1f73ff;
  font-style: normal;
  font-weight: 800;
  line-height: 30px;
  text-align: center;
}

.owner-info-table,
.service-form-table {
  width: 100%;
  margin-left: 0;
}

.platform-service-page .manage-toolbar {
  margin-top: 0;
  border-radius: 6px 6px 0 0;
}

.service-detail-table {
  width: 100%;
  margin-left: 0;
}

.service-dialog .el-dialog {
  border-radius: 8px;
  overflow: hidden;
}

.service-dialog .el-dialog__body {
  padding: 18px 48px 22px;
  background: #fbfdff;
}

.service-dialog .dialog-section {
  margin-bottom: 18px;
  padding: 16px 18px 18px;
  border: 1px solid #dfe8f6;
  border-radius: 8px;
  background: #fff;
}

.service-dialog .dialog-section-title {
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid #edf2f8;
}

.service-dialog .dialog-section-title strong {
  display: block;
  color: #0b2451;
  font-size: 16px;
  font-weight: 800;
}

.service-dialog .dialog-section-title span {
  display: block;
  margin-top: 5px;
  color: #6b7890;
  font-size: 13px;
}

.service-form-table th,
.service-form-table td {
  height: 38px;
}

.service-form-table .el-input__wrapper,
.service-form-table .el-textarea__inner {
  border-radius: 5px;
  background: #fff;
  box-shadow: 0 0 0 1px #dce5f2 inset;
}

.service-form-table .el-input__wrapper:hover,
.service-form-table .el-textarea__inner:hover,
.service-form-table .el-input__wrapper.is-focus,
.service-form-table .el-textarea__inner:focus {
  box-shadow: 0 0 0 1px #7aa7ff inset;
}

.media-line,
.image-line {
  margin-left: 0;
}

.media-line {
  margin-top: 0;
  margin-bottom: 24px;
}

.image-box,
.video-preview {
  border-radius: 6px;
}

.image-box {
  border-color: #d7e4f4;
  border-radius: 8px;
  background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%);
}

.image-box:hover {
  border-color: #7aa7ff;
  box-shadow: 0 8px 20px rgb(31 115 255 / 12%);
  transform: translateY(-1px);
}

.dialog-footer {
  padding: 16px 48px 26px;
  border-top: 1px solid #e2e9f3;
  background: #fff;
}

.platform-service-page {
  min-height: calc(100vh - 64px);
  margin: 0;
  padding: 18px 20px 42px;
  border: 0;
  border-radius: 0;
  background: #eef4ff;
  box-shadow: none;
}

.platform-service-page .service-list-panel {
  position: relative;
  min-height: calc(100vh - 118px);
  padding: 24px 26px 28px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 10px 26px rgb(21 58 122 / 6%);
  box-sizing: border-box;
}

.platform-service-page .service-list-panel > h1 {
  display: none;
}

.platform-service-page .list-head {
  min-height: 74px;
  margin-bottom: 16px;
  padding-right: 520px;
  box-sizing: border-box;
}

.platform-service-page .service-stat-strip {
  position: absolute;
  top: 24px;
  right: 26px;
  display: grid;
  grid-template-columns: repeat(4, 112px);
  gap: 10px;
}

.platform-service-page .service-stat-item {
  height: 58px;
  padding: 9px 12px;
  border: 1px solid #dce7fb;
  border-radius: 7px;
  background: #f8fbff;
  box-sizing: border-box;
}

.platform-service-page .service-stat-item span {
  display: block;
  color: #66758f;
  font-size: 12px;
}

.platform-service-page .service-stat-item strong {
  display: block;
  margin-top: 4px;
  color: #0b2451;
  font-size: 22px;
  line-height: 1;
}

.platform-service-page .service-stat-item.primary {
  border-color: #b8d1ff;
  background: #f2f7ff;
}

.platform-service-page .service-stat-item.success {
  border-color: #bfe8d4;
  background: #f4fcf8;
}

.platform-service-page .service-stat-item.warning {
  border-color: #ffe2a8;
  background: #fffaf0;
}

.platform-service-page .service-toolbar {
  margin: 12px 0 12px;
  border-radius: 6px;
}

.platform-service-page .keyword-input {
  width: 320px;
}

.platform-service-page .service-table-wrap {
  overflow-x: auto;
  border-radius: 6px;
  cursor: default;
}

.platform-service-page .service-table-wrap.dragging {
  cursor: ew-resize;
  user-select: none;
}

.platform-service-page .service-table-wrap.dragging .plain-table {
  pointer-events: none;
}

.platform-service-page .service-owner-table {
  min-width: 1180px;
  border-radius: 6px;
}

.platform-service-page .service-detail-table {
  min-width: 1320px;
  border-radius: 6px;
}

.platform-service-page .service-owner-table .text-action {
  min-width: 72px;
}

.platform-service-page .text-action {
  min-width: auto;
  height: auto;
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
  white-space: nowrap;
}

.platform-service-page .text-action.primary {
  background: #eaf2ff;
}

.platform-service-page .text-action.warning {
  color: #b56a00;
  background: #fff6e8;
}

.platform-service-page .text-action.danger {
  color: #e5484d;
  background: #fff1f2;
}

.platform-service-page .text-action:hover {
  border-color: #9fc1ff;
  background: #eaf2ff;
}

.platform-service-page .service-owner-table .text-action {
  min-width: 72px;
}

.platform-service-page .cycle-days-input .el-input__wrapper {
  border-radius: 4px 0 0 4px;
}
</style>
