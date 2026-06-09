<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

import {
  createInstitutionInfo,
  deleteInstitutionInfo,
  getInstitutionInfoDetail,
  getInstitutionInfoList,
  updateInstitutionInfo,
  type InstitutionInfoItem,
  type InstitutionInfoPayload,
} from '@/api/modules/institution'
import { getEnterpriseAuditList } from '@/api/modules/enterprise'
import { uploadGeneralFile } from '@/api/modules/file'
import { useTableDragScroll } from '@/hooks/useTableDragScroll'
import { API_BASE_URL } from '@/utils/request'

type PageMode = 'list' | 'create' | 'detail' | 'edit'
type UploadTarget = 'logo' | 'report' | 'display'
type DisplayImageItem = {
  url: string
  description: string
}

interface EnterpriseOption {
  id: string
  name: string
}

const MAX_MEDIA_COUNT = 3
const mode = ref<PageMode>('list')
const loading = ref(false)
const submitting = ref(false)
const currentId = ref('')
const tableData = ref<InstitutionInfoItem[]>([])
const total = ref(0)
const enterpriseOptions = ref<EnterpriseOption[]>([])
const query = reactive({
  keyword: '',
  pageNum: 1,
  pageSize: 10,
})
let suppressNextPageChange = false
const textDialog = reactive({
  visible: false,
  title: '',
  content: '',
})
const form = reactive({
  enterpriseId: '',
  institutionName: '',
  introduction: '',
  serviceRange: '',
  equipmentList: '',
  supportStandard: '',
  contactName: '',
  contactPhone: '',
  province: '湖南省',
  city: '株洲市',
  district: '天元区',
  address: '',
  mailingAddress: '',
  bookable: true,
  bookableScope: '',
  logo: '',
  reportSamples: [] as string[],
  displayImages: [] as DisplayImageItem[],
})
const uploadTarget = ref<UploadTarget>('logo')
const uploadIndex = ref(0)
const fileInput = ref<HTMLInputElement | null>(null)
const localPreviewUrls = reactive<Record<string, string>>({})
const { tableDragRef, tableDragging, handleTablePointerDown, handleTablePointerMove, handleTablePointerEnd } =
  useTableDragScroll()

const isReadonly = computed(() => mode.value === 'detail')
const isEditable = computed(() => mode.value === 'create' || mode.value === 'edit')
const pageTitle = computed(() => (mode.value === 'list' ? '机构信息列表' : '机构信息'))
const currentRowsCount = computed(() => tableData.value.length)
const bookableCount = computed(() => tableData.value.filter((item) => item.bookable).length)
const materialCount = computed(
  () =>
    tableData.value.filter(
      (item) =>
        Boolean(item.logo) ||
        item.reportSamples.some(Boolean) ||
        item.displayImages.some((image) => image.url),
    ).length,
)
const selectedEnterpriseName = computed(
  () => enterpriseOptions.value.find((item) => item.id === form.enterpriseId)?.name || form.institutionName,
)
const canAddReportSample = computed(() => isEditable.value && form.reportSamples.length < MAX_MEDIA_COUNT)
const canAddDisplayImage = computed(() => isEditable.value && form.displayImages.length < MAX_MEDIA_COUNT)

function resetForm() {
  currentId.value = ''
  Object.assign(form, {
    enterpriseId: '',
    institutionName: '',
    introduction: '',
    serviceRange: '',
    equipmentList: '',
    supportStandard: '',
    contactName: '',
    contactPhone: '',
    province: '湖南省',
    city: '株洲市',
    district: '天元区',
    address: '',
    mailingAddress: '',
    bookable: true,
    bookableScope: '',
    logo: '',
    reportSamples: [],
    displayImages: [],
  })
}

function splitRegion(region: string) {
  const parts = region.split(/[,\s/]+/).filter(Boolean)
  form.province = parts[0] || '湖南省'
  form.city = parts[1] || '株洲市'
  form.district = parts[2] || '天元区'
}

function fillForm(item: InstitutionInfoItem) {
  currentId.value = item.id
  form.enterpriseId = item.enterpriseId
  form.institutionName = item.institutionName
  form.introduction = item.introduction
  form.serviceRange = item.serviceRange
  form.equipmentList = item.equipmentList
  form.supportStandard = item.supportStandard
  form.contactName = item.contactName
  form.contactPhone = item.contactPhone
  splitRegion(item.region)
  form.address = item.address
  form.mailingAddress = item.mailingAddress
  form.bookable = item.bookable
  form.bookableScope = item.bookableScope
  form.logo = item.logo
  form.reportSamples = item.reportSamples.filter(Boolean).slice(0, MAX_MEDIA_COUNT)
  form.displayImages = item.displayImages
    .filter((image) => image.url || image.description)
    .slice(0, MAX_MEDIA_COUNT)
}

async function loadData() {
  loading.value = true
  try {
    const res = await getInstitutionInfoList(query)
    tableData.value = res.list
    total.value = res.total
  } finally {
    loading.value = false
  }
}

async function loadEnterpriseOptions() {
  try {
    const res = await getEnterpriseAuditList(
      { pageNum: 1, pageSize: 200 },
      { silentError: true, timeout: 4500 },
    )
    enterpriseOptions.value = res.list.map((item) => ({
      id: item.id,
      name: item.enterpriseName,
    }))
  } catch {
    enterpriseOptions.value = []
  }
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

async function openCreate() {
  resetForm()
  mode.value = 'create'
  await loadEnterpriseOptions()
}

async function openMode(row: InstitutionInfoItem, targetMode: PageMode) {
  resetForm()
  mode.value = targetMode
  await loadEnterpriseOptions()
  const detail = await getInstitutionInfoDetail(row.id)
  fillForm(detail)
}

function backToList() {
  mode.value = 'list'
  void loadData()
}

function buildPayload(): InstitutionInfoPayload {
  return {
    enterpriseId: form.enterpriseId,
    institutionName:
      enterpriseOptions.value.find((item) => item.id === form.enterpriseId)?.name ||
      form.institutionName,
    introduction: form.introduction,
    serviceRange: form.serviceRange,
    equipmentList: form.equipmentList,
    supportStandard: form.supportStandard,
    contactName: form.contactName,
    contactPhone: form.contactPhone,
    region: [form.province, form.city, form.district].filter(Boolean).join(' '),
    address: form.address,
    mailingAddress: form.mailingAddress,
    bookable: form.bookable,
    bookableScope: form.bookableScope,
    logo: form.logo,
    reportSamples: form.reportSamples.filter(Boolean),
    displayImages: form.displayImages.filter((item) => item.url || item.description),
  }
}

async function submitForm() {
  submitting.value = true
  try {
    if (mode.value === 'create') await createInstitutionInfo(buildPayload())
    else await updateInstitutionInfo(currentId.value, buildPayload())
    ElMessage.success(mode.value === 'create' ? '提交成功' : '保存成功')
    backToList()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '机构信息保存失败，请检查机构接口返回')
  } finally {
    submitting.value = false
  }
}

async function removeRow(row: InstitutionInfoItem) {
  try {
    await ElMessageBox.confirm('确认删除该机构信息吗?', '提示', { type: 'warning' })
  } catch {
    return
  }
  await deleteInstitutionInfo(row.id)
  ElMessage.success('删除成功')
  await loadData()
}

function chooseFile(target: UploadTarget, index = 0) {
  uploadTarget.value = target
  uploadIndex.value = index
  fileInput.value?.click()
}

function removeLogo() {
  revokeLocalPreviewUrl(form.logo)
  form.logo = ''
}

function removeReportSample(index: number) {
  revokeLocalPreviewUrl(form.reportSamples[index])
  form.reportSamples.splice(index, 1)
}

function removeDisplayImage(index: number) {
  revokeLocalPreviewUrl(form.displayImages[index]?.url)
  form.displayImages.splice(index, 1)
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

  try {
    const uploaded = await uploadGeneralFile(file, 'institution')
    const url = uploaded.url || uploaded.objectName || uploaded.fileKey || ''
    if (!url) {
      ElMessage.error('图片上传失败：接口未返回文件地址')
      return
    }
    if (uploadTarget.value === 'logo') {
      if (form.logo !== url) revokeLocalPreviewUrl(form.logo)
      form.logo = url
      setLocalPreviewUrl(url, file)
    }
    if (uploadTarget.value === 'report') {
      if (uploadIndex.value >= form.reportSamples.length) {
        if (form.reportSamples.length < MAX_MEDIA_COUNT) {
          form.reportSamples.push(url)
          setLocalPreviewUrl(url, file)
        }
      } else {
        if (form.reportSamples[uploadIndex.value] !== url) revokeLocalPreviewUrl(form.reportSamples[uploadIndex.value])
        form.reportSamples[uploadIndex.value] = url
        setLocalPreviewUrl(url, file)
      }
    }
    if (uploadTarget.value === 'display') {
      const target = form.displayImages[uploadIndex.value]
      if (target) {
        if (target.url !== url) revokeLocalPreviewUrl(target.url)
        form.displayImages.splice(uploadIndex.value, 1, {
          ...target,
          url,
          description: target.description || '',
        })
        setLocalPreviewUrl(url, file)
      } else if (form.displayImages.length < MAX_MEDIA_COUNT) {
        form.displayImages.push({ url, description: '' })
        setLocalPreviewUrl(url, file)
      }
    }
    ElMessage.success('上传成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '图片上传失败，请检查文件上传接口')
  }
}

function exportCsv() {
  const csv = tableData.value
    .map((item) =>
      [
        item.institutionName,
        item.creditCode,
        item.introduction,
        item.serviceRange,
        item.equipmentList,
        item.mailingAddress,
        item.bookable ? item.bookableScope || '支持' : '否',
        item.updateTime,
      ].join(','),
    )
    .join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `机构信息-${Date.now()}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function truncateText(text: string) {
  return text || '-'
}

function openTextDialog(title: string, content: string) {
  textDialog.title = title
  textDialog.content = content || '-'
  textDialog.visible = true
}

function bookableLabel(row: InstitutionInfoItem) {
  return row.bookable ? '支持' : '否'
}

function bookableClass(row: InstitutionInfoItem) {
  return row.bookable ? 'supported' : 'unsupported'
}

onMounted(() => {
  void loadData()
})

onBeforeUnmount(() => {
  revokeAllLocalPreviewUrls()
})
</script>

<template>
  <section class="institution-page">
    <template v-if="mode === 'list'">
      <section class="institution-list-panel">
        <div class="list-head">
          <div>
            <h1>{{ pageTitle }}</h1>
            <p>维护机构简介、服务能力、寄件地址和展示素材。</p>
          </div>
          <div class="list-stat">
            <span>当前记录</span>
            <strong>{{ total }}</strong>
          </div>
        </div>
        <div class="institution-stat-strip">
          <div class="institution-stat-item primary">
            <span>当前页</span>
            <strong>{{ currentRowsCount }}</strong>
          </div>
          <div class="institution-stat-item">
            <span>总记录</span>
            <strong>{{ total }}</strong>
          </div>
          <div class="institution-stat-item success">
            <span>支持上门</span>
            <strong>{{ bookableCount }}</strong>
          </div>
          <div class="institution-stat-item warning">
            <span>已传素材</span>
            <strong>{{ materialCount }}</strong>
          </div>
        </div>
        <div class="institution-toolbar">
          <div class="institution-search">
            <el-input v-model="query.keyword" class="keyword-input" clearable placeholder="请输入搜索关键词" @keyup.enter="search" />
            <el-button type="primary" @click="search">搜索</el-button>
          </div>
          <div class="institution-actions">
            <el-button class="outline-button" @click="exportCsv">导出</el-button>
            <el-button type="primary" @click="openCreate">新增</el-button>
          </div>
        </div>

        <div
          ref="tableDragRef"
          class="institution-table-wrap"
          :class="{ dragging: tableDragging }"
          @pointerdown="handleTablePointerDown"
          @pointermove="handleTablePointerMove"
          @pointerup="handleTablePointerEnd"
          @pointercancel="handleTablePointerEnd"
        >
          <el-table v-loading="loading" :data="tableData" border class="institution-table">
            <el-table-column type="index" label="序号" width="50" align="center" />
            <el-table-column prop="institutionName" label="机构名称" min-width="138" align="left" class-name="compact-text-column">
              <template #default="{ row }">
                <button class="summary-cell" type="button" @click="openTextDialog('机构名称', row.institutionName)">
                  <span>{{ truncateText(row.institutionName) }}</span>
                </button>
              </template>
            </el-table-column>
            <el-table-column prop="creditCode" label="统一社会信用代码" min-width="132" align="center" show-overflow-tooltip />
            <el-table-column prop="introduction" label="机构简介" min-width="156" align="left" class-name="compact-text-column">
              <template #default="{ row }">
                <button class="summary-cell" type="button" @click="openTextDialog('机构简介', row.introduction)">
                  <span>{{ truncateText(row.introduction) }}</span>
                </button>
              </template>
            </el-table-column>
            <el-table-column prop="serviceRange" label="服务简介" min-width="150" align="left" class-name="compact-text-column">
              <template #default="{ row }">
                <button class="summary-cell" type="button" @click="openTextDialog('服务简介', row.serviceRange)">
                  <span>{{ truncateText(row.serviceRange) }}</span>
                </button>
              </template>
            </el-table-column>
            <el-table-column prop="equipmentList" label="设备清单" min-width="126" align="left" class-name="compact-text-column">
              <template #default="{ row }">
                <button class="summary-cell" type="button" @click="openTextDialog('设备清单', row.equipmentList)">
                  <span>{{ truncateText(row.equipmentList) }}</span>
                </button>
              </template>
            </el-table-column>
            <el-table-column prop="mailingAddress" label="寄件地址" min-width="160" align="left" class-name="compact-text-column">
              <template #default="{ row }">
                <button class="summary-cell" type="button" @click="openTextDialog('寄件地址', row.mailingAddress)">
                  <span>{{ truncateText(row.mailingAddress) }}</span>
                </button>
              </template>
            </el-table-column>
            <el-table-column label="是否可预约上门" width="140" align="center">
              <template #default="{ row }">
                <div class="bookable-cell">
                  <span :class="['bookable-pill', bookableClass(row)]">{{ bookableLabel(row) }}</span>
                  <button
                    v-if="row.bookable && row.bookableScope"
                    class="scope-chip"
                    type="button"
                    @click="openTextDialog('预约上门范围', row.bookableScope)"
                  >
                    {{ row.bookableScope }}
                  </button>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="updateTime" label="最后更新时间" width="150" align="left" class-name="compact-text-column">
              <template #default="{ row }">
                <button class="summary-cell" type="button" @click="openTextDialog('最后更新时间', row.updateTime)">
                  <span>{{ truncateText(row.updateTime) }}</span>
                </button>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="132" align="center">
              <template #default="{ row }">
                <div class="institution-action-group">
                  <button class="text-action primary" type="button" @click="openMode(row, 'detail')">查看</button>
                  <button class="text-action" type="button" @click="openMode(row, 'edit')">编辑</button>
                  <button class="text-action danger" type="button" @click="removeRow(row)">删除</button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="institution-pagination">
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

        <el-dialog v-model="textDialog.visible" :title="textDialog.title" width="560px" class="text-preview-dialog">
          <div class="text-preview-content">{{ textDialog.content }}</div>
        </el-dialog>
      </section>
    </template>

    <template v-else>
      <div class="detail-head">
        <button class="back-btn" type="button" @click="backToList">‹ 返回</button>
        <h1>{{ pageTitle }}</h1>
      </div>

      <div class="institution-form">
        <div class="form-section-card">
          <div class="form-section-title">
            <strong>基础信息</strong>
            <span>选择企业并补充机构能力说明。</span>
          </div>
        <label class="form-row short-row">
          <span>选择企业</span>
          <el-select v-if="isEditable" v-model="form.enterpriseId" filterable placeholder="请选择企业">
            <el-option
              v-for="item in enterpriseOptions"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </el-select>
          <strong v-else>{{ selectedEnterpriseName }}</strong>
        </label>

        <label class="form-row">
          <span>机构简介</span>
          <textarea v-model="form.introduction" :readonly="isReadonly" maxlength="500" placeholder="不多于500字"></textarea>
        </label>
        <label class="form-row">
          <span>服务简介</span>
          <textarea v-model="form.serviceRange" :readonly="isReadonly" maxlength="100" placeholder="不多于100字"></textarea>
        </label>
        <label class="form-row">
          <span>设备清单</span>
          <textarea v-model="form.equipmentList" :readonly="isReadonly" maxlength="100" placeholder="不多于100字"></textarea>
        </label>
        <label class="form-row compact-row">
          <span>支持标准</span>
          <textarea v-model="form.supportStandard" :readonly="isReadonly" maxlength="100" placeholder="不多于100字"></textarea>
        </label>

        </div>

        <div class="form-section-card">
          <div class="form-section-title">
            <strong>联系与上门</strong>
            <span>维护联系人、寄件地址和是否支持预约上门。</span>
          </div>
        <div class="inline-row">
          <label><span>联系人</span><el-input v-model="form.contactName" :disabled="isReadonly" placeholder="请输入" /></label>
          <label><span>联系电话</span><el-input v-model="form.contactPhone" :disabled="isReadonly" placeholder="请输入" /></label>
        </div>

        <div class="address-row">
          <span>寄件地址</span>
          <el-select v-model="form.province" :disabled="isReadonly"><el-option label="湖南省" value="湖南省" /></el-select>
          <el-select v-model="form.city" :disabled="isReadonly"><el-option label="株洲市" value="株洲市" /></el-select>
          <el-select v-model="form.district" :disabled="isReadonly"><el-option label="天元区" value="天元区" /></el-select>
          <el-input v-model="form.mailingAddress" :disabled="isReadonly" placeholder="请输入详细地址精确到门牌号" />
        </div>

        <div :class="['book-row', { 'readonly-book-row': isReadonly }]">
          <span>是否可预约上门</span>
          <template v-if="isReadonly">
            <span :class="['readonly-status-pill', form.bookable ? 'supported' : 'unsupported']">
              {{ form.bookable ? '支持预约上门' : '不支持预约上门' }}
            </span>
            <span class="readonly-range-text">{{ form.bookable ? form.bookableScope || '未填写上门范围' : '-' }}</span>
          </template>
          <template v-else>
            <span>不支持</span>
            <el-switch v-model="form.bookable" />
            <span>支持</span>
            <el-input v-model="form.bookableScope" :disabled="!form.bookable" placeholder="上门城市或范围描述" />
          </template>
        </div>

        </div>

        <div class="form-section-card media-section-card">
          <div class="form-section-title">
            <strong>图片素材</strong>
            <span>上传企业 logo、报告样例和企业展示图片。</span>
          </div>
        <div class="media-row">
          <span>企业logo</span>
          <div v-if="isReadonly && !form.logo" class="media-empty-text">暂无图片</div>
          <button
            v-else
            :class="['image-slot', 'logo-slot', { 'has-image': form.logo }]"
            type="button"
            :disabled="isReadonly"
            @click="chooseFile('logo')"
          >
            <img v-if="form.logo" :src="getPreviewFileUrl(form.logo)" alt="企业logo" />
            <template v-else>
              <span class="upload-add-icon">+</span>
              <em>添加文件</em>
            </template>
            <span
              v-if="isEditable && form.logo"
              class="media-remove-btn"
              aria-label="删除企业logo"
              @click.stop="removeLogo"
            >
              ×
            </span>
          </button>
        </div>

        <div class="media-row multi-row">
          <span>报告样例</span>
          <div v-if="isReadonly && !form.reportSamples.length" class="media-empty-text">暂无图片</div>
          <button
            v-for="(_, index) in form.reportSamples"
            :key="index"
            :class="[
              'image-slot',
              {
                'has-image': form.reportSamples[index],
              },
            ]"
            type="button"
            :disabled="isReadonly"
            @click="chooseFile('report', index)"
          >
            <img v-if="form.reportSamples[index]" :src="getPreviewFileUrl(form.reportSamples[index])" alt="报告样例" />
            <template v-else>
              <span class="upload-add-icon">+</span>
              <em>添加文件</em>
            </template>
            <span
              v-if="isEditable && form.reportSamples[index]"
              class="media-remove-btn"
              aria-label="删除报告样例"
              @click.stop="removeReportSample(index)"
            >
              ×
            </span>
          </button>
          <button
            v-if="canAddReportSample"
            class="image-slot is-add"
            type="button"
            @click="chooseFile('report', form.reportSamples.length)"
          >
            <span class="upload-add-icon">+</span>
            <em>添加文件</em>
          </button>
        </div>

        <div class="media-row multi-row">
          <span>企业展示</span>
          <div v-if="isReadonly && !form.displayImages.length" class="media-empty-text">暂无图片</div>
          <div v-for="(item, index) in form.displayImages" :key="index" class="display-item">
            <button
              :class="[
                'image-slot',
                {
                  'has-image': item.url,
                },
              ]"
              type="button"
              :disabled="isReadonly"
              @click="chooseFile('display', index)"
            >
              <img v-if="item.url" :src="getPreviewFileUrl(item.url)" alt="企业展示" />
              <template v-else>
                <span class="upload-add-icon">+</span>
                <em>添加文件</em>
              </template>
              <span
                v-if="isEditable && item.url"
                class="media-remove-btn"
                aria-label="删除企业展示图片"
                @click.stop="removeDisplayImage(index)"
              >
                ×
              </span>
            </button>
            <input v-model="item.description" :readonly="isReadonly" placeholder="图片描述" />
          </div>
          <div v-if="canAddDisplayImage" class="display-item add-display-item">
            <button
              class="image-slot is-add"
              type="button"
              @click="chooseFile('display', form.displayImages.length)"
            >
              <span class="upload-add-icon">+</span>
              <em>添加文件</em>
            </button>
          </div>
        </div>
        </div>
      </div>

      <input ref="fileInput" hidden type="file" accept="image/*" @change="uploadFile" />

      <div class="bottom-actions">
        <el-button class="bottom-btn" @click="backToList">{{ mode === 'detail' ? '返回' : '取消' }}</el-button>
        <el-button v-if="isEditable" class="bottom-btn" type="primary" :loading="submitting" @click="submitForm">
          {{ mode === 'create' ? '提交' : '保存' }}
        </el-button>
      </div>
    </template>
  </section>
</template>

<style lang="scss">
.institution-page {
  min-height: calc(100vh - 64px);
  margin: 14px 14px 0;
  padding: 22px 20px 44px;
  border-radius: 8px 8px 0 0;
  background: #fff;
  color: #0b2451;
  box-sizing: border-box;
}

.institution-page h1 {
  margin: 0 0 16px;
  font-size: 20px;
  font-weight: 700;
}

.institution-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.institution-search,
.institution-actions {
  display: flex;
  gap: 8px;
}

.institution-page .keyword-input {
  width: 250px;
}

.institution-page .el-button {
  min-width: 72px;
  height: 32px;
  border-radius: 3px;
  font-weight: 600;
}

.institution-page .el-button--primary {
  background: #1f73ff;
  border-color: #1f73ff;
}

.institution-page .outline-button {
  color: #1f73ff;
  border-color: #1f73ff;
  background: #fff;
}

.institution-table {
  width: 100%;
  font-size: 13px;
}

.institution-table .el-table__header th {
  height: 38px;
  background: #eef0f4;
  color: #0f2748;
  font-weight: 700;
}

.institution-table .el-table__body td {
  height: 44px;
  color: #0f2748;
}

.institution-table .compact-text-column .cell {
  display: flex;
  align-items: center;
  text-align: left;
}

.institution-page .summary-cell {
  display: block;
  align-items: end;
  width: 100%;
  max-width: 100%;
  padding: 0;
  border: 0;
  border-radius: 0;
  outline: 0;
  background: transparent;
  box-shadow: none;
  color: #0f2748;
  cursor: pointer;
  appearance: none;
  font: inherit;
  text-align: left;
  line-height: 20px;
  overflow: hidden;
}

.institution-page .summary-cell span {
  display: -webkit-box;
  max-height: 40px;
  overflow: hidden;
  white-space: normal;
  word-break: break-all;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.institution-page .summary-cell:hover span {
  color: #005fff;
}

.text-preview-dialog .el-dialog__body {
  padding-top: 4px;
}

.text-preview-dialog .text-preview-content {
  max-height: 420px;
  overflow-y: auto;
  padding: 14px 16px;
  border: 1px solid #e3e8f0;
  border-radius: 4px;
  background: #f8fafc;
  color: #0f2748;
  font-size: 14px;
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
}

.institution-page .text-action {
  margin: 0 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #005fff;
  cursor: pointer;
  font-size: 13px;
  white-space: nowrap;
}

.institution-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.institution-page .detail-head {
  display: grid;
  grid-template-columns: 70px 1fr;
  align-items: center;
  margin: 0 0 22px;
}

.institution-page .back-btn {
  border: 0;
  background: transparent;
  color: #0b2451;
  cursor: pointer;
  font-size: 15px;
  text-align: left;
}

.institution-form {
  width: min(1180px, calc(100vw - 330px));
  min-width: 980px;
  margin-left: 62px;
  padding-bottom: 92px;
  --label-width: 86px;
}

.institution-form .form-row {
  display: grid;
  grid-template-columns: var(--label-width) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
  margin-bottom: 16px;
  font-weight: 700;
}

.institution-form .short-row {
  grid-template-columns: var(--label-width) 220px;
  align-items: center;
}

.institution-form .form-row > span,
.institution-form .inline-row span,
.institution-form .address-row > span,
.institution-form .book-row > span:first-child,
.institution-form .media-row > span {
  color: #0b2451;
  font-size: 13px;
  font-weight: 700;
  line-height: 32px;
  white-space: nowrap;
}

.institution-form textarea {
  width: 100%;
  height: 70px;
  padding: 10px 12px;
  border: 1px solid #cfd6df;
  border-radius: 3px;
  resize: none;
  box-sizing: border-box;
  line-height: 22px;
}

.institution-form .compact-row textarea {
  height: 54px;
}

.institution-form .inline-row {
  display: grid;
  grid-template-columns: 300px 360px;
  gap: 46px;
  margin: 6px 0 12px;
}

.institution-form .inline-row label {
  display: grid;
  grid-template-columns: var(--label-width) 1fr;
  gap: 14px;
  align-items: center;
}

.institution-form .address-row {
  display: grid;
  grid-template-columns: var(--label-width) 76px 86px 86px minmax(360px, 1fr);
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}

.institution-form .book-row {
  display: grid;
  grid-template-columns: var(--label-width) 54px 48px 42px 260px;
  gap: 8px;
  align-items: center;
  margin-bottom: 18px;
  font-weight: 700;
}

.institution-form .readonly-book-row {
  grid-template-columns: var(--label-width) max-content minmax(220px, 1fr);
  column-gap: 18px;
}

.institution-form .book-row > span {
  white-space: nowrap;
}

.institution-form .readonly-status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  min-width: 108px;
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  box-sizing: border-box;
  font-size: 13px;
  font-weight: 700;
}

.institution-form .readonly-status-pill.supported {
  border: 1px solid #9ed7b2;
  background: #effaf4;
  color: #15803d;
}

.institution-form .readonly-status-pill.unsupported {
  border: 1px solid #f3c0c0;
  background: #fff1f2;
  color: #c24141;
}

.institution-form .readonly-range-text {
  color: #52627a;
  font-weight: 600;
}

.institution-form .media-row {
  display: grid;
  grid-template-columns: var(--label-width) 1fr;
  gap: 14px;
  align-items: start;
  margin-bottom: 16px;
}

.institution-form .media-empty-text {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  min-width: 164px;
  height: 32px;
  padding: 0 12px;
  border: 1px dashed #c9d6e8;
  border-radius: 6px;
  background: #f8fbff;
  box-sizing: border-box;
  color: #718096;
  font-size: 13px;
  font-weight: 600;
}

.institution-form .multi-row {
  grid-template-columns: var(--label-width) repeat(4, 164px);
  column-gap: 16px;
}

.institution-form .image-slot {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 164px;
  height: 88px;
  padding: 0;
  overflow: hidden;
  border: 1px solid #d7e4f4;
  border-radius: 8px;
  background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 70%);
  color: #6b7890;
  cursor: pointer;
  font-size: 0;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.institution-form .logo-slot {
  width: 164px;
  height: 88px;
}

.institution-form .image-slot:disabled {
  cursor: default;
}

.institution-form .upload-add-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: #edf4ff;
  box-shadow: inset 0 0 0 1px #c9dbf4;
  color: #2f5f9f;
  font-size: 24px;
  font-weight: 400;
  line-height: 1;
}

.institution-form .image-slot em {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 12px;
  color: #1f5ea8;
  font-size: 12px;
  font-style: normal;
  font-weight: 700;
  text-align: center;
}

.institution-form .image-slot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.institution-form .media-remove-btn {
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

.institution-form .image-slot:hover .media-remove-btn {
  opacity: 1;
}

.institution-form .media-remove-btn:hover {
  background: #ef4444;
}

.institution-form .display-item {
  width: 164px;
}

.institution-form .display-item input {
  width: 164px;
  height: 28px;
  margin-top: 8px;
  padding: 0 8px;
  border: 1px solid #cfd6df;
  border-radius: 5px;
  box-sizing: border-box;
}

.institution-page .bottom-actions {
  position: fixed;
  right: 92px;
  bottom: 16px;
  display: flex;
  gap: 12px;
}

.institution-page .bottom-btn {
  width: 120px;
  height: 36px;
}

.institution-page {
  margin: 14px 14px 0;
  padding: 24px 26px 80px;
  border: 1px solid #e3ebf7;
  border-radius: 8px 8px 0 0;
  background: #fff;
  box-shadow: 0 10px 24px rgb(21 58 122 / 4%);
}

.institution-page .list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 14px;
}

.institution-page .list-head h1 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
}

.institution-page .list-head p {
  margin: 8px 0 0;
  color: #66758f;
  font-size: 13px;
}

.institution-page .list-stat {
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

.institution-page .list-stat span {
  display: inline;
  color: #6b7890;
  font-size: 12px;
}

.institution-page .list-stat strong {
  display: inline;
  margin-top: 0;
  color: #0b2451;
  font-size: 16px;
  line-height: 1;
}

.institution-toolbar {
  padding: 12px 14px;
  border: 1px solid #dbe7f7;
  border-radius: 8px 8px 0 0;
  background: #f8fbff;
}

.institution-table {
  overflow: hidden;
  border-radius: 0 0 8px 8px;
  background: #fff;
  min-width: 1304px;
}

.institution-table .el-table__header th {
  height: 44px;
  background: #e9edf4;
}

.institution-table .el-table__body td {
  height: 48px;
}

.institution-table .el-table__row:hover td {
  background: #f7faff;
}

.institution-page .text-action {
  min-width: 36px;
  height: 24px;
  margin: 0 2px;
  padding: 0 6px;
  border-radius: 4px;
  background: #f4f8ff;
  font-weight: 700;
  line-height: 24px;
}

.institution-table .el-table__body td:last-child .cell {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  flex-wrap: nowrap;
}

.institution-page .text-action:hover {
  background: #eaf2ff;
}

.institution-page .detail-head {
  width: min(1160px, calc(100vw - 330px));
  margin-left: 52px;
}

.institution-form {
  width: min(1160px, calc(100vw - 330px));
  min-width: 0;
  margin-left: 52px;
  padding-bottom: 104px;
}

.institution-form .form-section-card {
  margin-bottom: 18px;
  padding: 18px 20px 20px;
  border: 1px solid #dfe8f6;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 20px rgb(22 73 154 / 5%);
}

.institution-form .form-section-title {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #edf2f8;
}

.institution-form .form-section-title strong {
  display: block;
  color: #0b2451;
  font-size: 17px;
  font-weight: 800;
}

.institution-form .form-section-title span {
  display: block;
  margin-top: 6px;
  color: #6b7890;
  font-size: 13px;
}

.institution-form textarea,
.institution-form .display-item input {
  border-color: #d9e3f0;
  border-radius: 5px;
}

.institution-form textarea:focus,
.institution-form .display-item input:focus {
  border-color: #7aa7ff;
  outline: none;
}

.institution-form .inline-row,
.institution-form .address-row,
.institution-form .book-row,
.institution-form .media-row {
  margin-left: 0;
}

.institution-form .image-slot {
  border-color: #d7e4f4;
  border-radius: 8px;
  background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%);
}

.institution-form .image-slot:not(:disabled):hover {
  border-color: #7aa7ff;
  box-shadow: 0 8px 20px rgb(31 115 255 / 12%);
  transform: translateY(-1px);
}

.institution-form .image-slot.has-image {
  border-style: solid;
  background: #fff;
  box-shadow: 0 8px 20px rgb(11 36 81 / 8%);
}

.institution-form .image-slot.has-image:not(:disabled):hover {
  border-color: #1f73ff;
}

.institution-page .bottom-actions {
  left: calc(var(--dj-sidebar-width, 188px) + 20px);
  right: 20px;
  bottom: 0;
  justify-content: flex-end;
  padding: 14px 26px;
  border-top: 1px solid #e2e9f3;
  background: rgb(255 255 255 / 94%);
  box-shadow: 0 -10px 24px rgb(21 58 122 / 7%);
  backdrop-filter: blur(6px);
  z-index: 8;
}

.institution-page {
  min-height: calc(100vh - 64px);
  margin: 0;
  padding: 18px 20px 42px;
  border: 0;
  border-radius: 0;
  background: #eef4ff;
  box-shadow: none;
}

.institution-page .institution-list-panel {
  position: relative;
  min-height: calc(100vh - 118px);
  padding: 24px 26px 28px;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 10px 26px rgb(21 58 122 / 6%);
  box-sizing: border-box;
}

.institution-page .list-head {
  min-height: 74px;
  margin-bottom: 16px;
  padding-right: 520px;
  box-sizing: border-box;
}

.institution-page .list-head > .list-stat {
  display: none;
}

.institution-page .institution-stat-strip {
  position: absolute;
  top: 24px;
  right: 26px;
  display: grid;
  grid-template-columns: repeat(4, 112px);
  gap: 10px;
}

.institution-page .institution-stat-item {
  height: 58px;
  padding: 9px 12px;
  border: 1px solid #dce7fb;
  border-radius: 7px;
  background: #f8fbff;
  box-sizing: border-box;
}

.institution-page .institution-stat-item span {
  display: block;
  color: #66758f;
  font-size: 12px;
}

.institution-page .institution-stat-item strong {
  display: block;
  margin-top: 4px;
  color: #0b2451;
  font-size: 22px;
  line-height: 1;
}

.institution-page .institution-stat-item.primary {
  border-color: #b8d1ff;
  background: #f2f7ff;
}

.institution-page .institution-stat-item.success {
  border-color: #bfe8d4;
  background: #f4fcf8;
}

.institution-page .institution-stat-item.warning {
  border-color: #ffe2a8;
  background: #fffaf0;
}

.institution-page .institution-toolbar {
  margin: 12px 0 12px;
  border-radius: 6px;
}

.institution-page .keyword-input {
  width: 320px;
}

.institution-page .institution-table-wrap {
  overflow-x: auto;
  border-radius: 6px;
  cursor: default;
}

.institution-page .institution-table-wrap.dragging {
  cursor: ew-resize;
  user-select: none;
}

.institution-page .institution-table-wrap.dragging .institution-table {
  pointer-events: none;
}

.institution-page .institution-table {
  min-width: 1360px;
  border-radius: 6px;
}

.institution-page .institution-action-group {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  white-space: nowrap;
}

.institution-page .text-action.primary {
  background: #eaf2ff;
}

.institution-page .text-action.danger {
  color: #e5484d;
  background: #fff1f2;
}

.institution-page .text-action:hover {
  border-color: #9fc1ff;
  background: #eaf2ff;
}

.institution-page .text-action {
  margin: 0;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: #f5f8ff;
  color: #005fff;
  cursor: pointer;
  font-size: 13px;
  line-height: 24px;
  font-weight: 600;
  white-space: nowrap;
}

.institution-page .text-action.primary {
  background: #eaf2ff;
}

.institution-page .text-action.danger {
  color: #e5484d;
  background: #fff1f2;
}

.institution-page .text-action:hover {
  border-color: #9fc1ff;
  background: #eaf2ff;
}

.institution-page .bookable-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  max-width: 100%;
  white-space: nowrap;
}

.institution-page .bookable-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 54px;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  box-sizing: border-box;
  font-size: 12px;
  font-weight: 700;
}

.institution-page .bookable-pill.supported {
  border: 1px solid #a7d9c1;
  background: #effaf4;
  color: #16814a;
}

.institution-page .bookable-pill.unsupported {
  border: 1px solid #ffc9cf;
  background: #fff1f2;
  color: #e5484d;
}

.institution-page .scope-chip {
  display: inline-flex;
  align-items: center;
  max-width: 150px;
  min-width: 0;
  height: 24px;
  padding: 0 8px;
  border: 1px solid #d8e4f5;
  border-radius: 999px;
  background: #f6f9ff;
  color: #3267c7;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.institution-page .scope-chip:hover {
  border-color: #9fc1ff;
  background: #eaf2ff;
}
</style>
