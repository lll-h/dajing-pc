import type { ListQuery } from './api'
import type { AccountType, CurrentIdentity, EnterpriseCapability } from './auth'
import type {
  AccountStatus,
  AuditAction,
  AuditStatus,
  CommunityContentStatus,
  CommentStatus,
  ConsultStatus,
  DemandStatus,
  GoodsStatus,
  MessageReadStatus,
  MessageType,
  OperationStatus,
  OrderStatus,
  PaymentStatus,
  PublishMode,
  ReportStatus,
  SampleDeliveryMode,
  SampleReceiveStatus,
  ServiceShelfStatus,
  ServiceType,
  UserType,
  WorkflowNodeType,
  WorkflowTemplateStatus,
} from '@/enum/status'

export interface DictOption {
  label: string
  value: string
  tagType?: 'success' | 'warning' | 'danger' | 'info' | 'primary'
}

export interface AttachmentItem {
  id: string
  name: string
  url: string
  fileType: string
  size?: number
}

export interface OperationTimelineNode {
  id?: string
  title: string
  time: string
  description: string
  status: OperationStatus
  operator?: string
}

export interface EnterpriseQualification {
  id: string
  name: string
  number: string
  validUntil: string
  status: 'valid' | 'expiring' | 'expired'
}

export interface AuditRecord extends OperationTimelineNode {
  remark?: string
}

export interface UserItem {
  id: string
  userType: UserType
  accountGroup?: 'personal' | 'enterprise' | 'operator'
  accountType?: AccountType
  currentIdentity?: CurrentIdentity
  enterpriseId?: string
  username?: string
  realName?: string
  nickname?: string
  realNameVerified?: boolean
  name: string
  mobile: string
  email?: string
  enterpriseName?: string
  socialCreditCode?: string
  enterpriseCapabilities?: EnterpriseCapability[]
  certificationStatus?: 'not_started' | 'reviewing' | 'approved' | 'rejected'
  sourceLabel?: string
  riskLabel?: string
  roleNames: string[]
  status: AccountStatus
  createdAt: string
  lastLoginTime?: string
}

export interface UserDetail extends UserItem {
  contactName?: string
  contactPhone?: string
  remark?: string
}

export interface UserQuery extends ListQuery {
  userType?: UserType | ''
  accountStatus?: AccountStatus | ''
}

export interface EnterpriseAuditItem {
  id: string
  enterpriseName: string
  socialCreditCode: string
  contactName: string
  contactPhone: string
  enterpriseType: string
  serviceTypes: ServiceType[]
  status: AuditStatus
  submitTime: string
  reviewerName?: string
}

export interface EnterpriseAuditDetail extends EnterpriseAuditItem {
  email: string
  province: string
  city: string
  district: string
  address: string
  registeredCapital: string
  companyType: string
  legalPerson: string
  businessLicense: AttachmentItem
  qualificationFiles: AttachmentItem[]
  qualifications: EnterpriseQualification[]
  auditRecords: AuditRecord[]
  remark?: string
}

export interface EnterpriseAuditQuery extends ListQuery {
  serviceType?: string
  enterpriseType?: string | number
}

export interface EnterpriseProfile {
  enterpriseId: string
  enterpriseName: string
  enterpriseType: string
  capabilities?: EnterpriseCapability[]
  socialCreditCode: string
  legalPerson: string
  contactName: string
  contactPhone: string
  email: string
  region?: string
  address: string
  registeredCapital?: string
  serviceRange?: string
  qualification?: string
  certFileUrl?: string
  certNo?: string
  certExpiry?: string
  certScope?: string
  intro?: string
  serviceTypes: ServiceType[]
  businessLicense?: AttachmentItem
  qualificationFiles?: AttachmentItem[]
}

export interface EnterpriseCertificate {
  id?: string
  certType: string
  certNo: string
  certName: string
  certFile: string
  expireDate?: string
  raw?: Record<string, unknown>
}

export interface EnterpriseBusinessLicenseOcrResult {
  enterpriseName?: string
  socialCreditCode?: string
  legalPerson?: string
  registeredAddress?: string
  address?: string
  businessScope?: string
  imageUrl?: string
  raw?: Record<string, unknown>
}

export interface EnterpriseCapabilityProfile {
  enterpriseId: string
  enterpriseName: string
  capabilities: EnterpriseCapability[]
}

export interface AuditActionPayload {
  auditId: string
  action: AuditAction
  remark: string
}

export interface DemandReplyRecord extends OperationTimelineNode {
  content?: string
}

export interface DemandItem {
  id: string
  title: string
  serviceType: ServiceType
  enterpriseName: string
  publishMode: PublishMode
  status: DemandStatus
  statusText?: string
  createdAt: string
  publishedAt?: string
  expectedFinishDate?: string
  region?: string
  detailAddress?: string
  qualificationRequirement?: string
  isUrgent?: boolean
  budgetAmount?: number
  budgetMin?: number
  budgetMax?: number
  communicatedEnterprises?: string[]
  bidCount?: number
  assignedOrg?: string
  contactName: string
  contactPhone: string
}

export interface DemandDetail extends DemandItem {
  content: string
  attachments: AttachmentItem[]
  replyRecords: DemandReplyRecord[]
}

export interface DemandForm {
  title: string
  serviceType: ServiceType
  publishMode: PublishMode
  contactName: string
  contactPhone: string
  content: string
}

export interface DemandQuery extends ListQuery {
  serviceType?: ServiceType | ''
}

export interface ConsultItem {
  id: string
  title: string
  enterpriseName: string
  contactName: string
  contactPhone: string
  status: ConsultStatus
  createdAt: string
}

export interface ConsultDetail extends ConsultItem {
  content: string
  attachments: AttachmentItem[]
  replyRecords: OperationTimelineNode[]
}

export type ConsultQuery = ListQuery

export interface OrderItem {
  id: string
  orderNo: string
  enterpriseName: string
  orgName: string
  projectName: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  sampleReceiveStatus: SampleReceiveStatus
  amount: number
  reportNo?: string
  createdAt: string
}

export interface OrderSampleItem {
  id: string
  sampleName: string
  sampleCode: string
  sampleCount: number
  sampleRemark?: string
}

export interface OrderProjectItem {
  id: string
  projectName: string
  standardName: string
  price: number
}

export interface OrderExceptionRecord extends OperationTimelineNode {
  level?: 'normal' | 'warning' | 'danger'
}

export interface OrderReportInfo {
  reportNo?: string
  reportStatus: ReportStatus
  reportFile?: AttachmentItem
}

export interface OrderCommentInfo {
  score?: number
  content?: string
  createdAt?: string
}

export interface OrderRefundRecord {
  id: string
  applyTime: string
  amount: number
  status: string
  remark: string
}

export interface OrderDetail extends OrderItem {
  sampleMode: SampleDeliveryMode
  receiverName: string
  receiverPhone: string
  receiverAddress: string
  sampleItems: OrderSampleItem[]
  projectItems: OrderProjectItem[]
  attachments: AttachmentItem[]
  timeline: OperationTimelineNode[]
  exceptionRecords: OrderExceptionRecord[]
  reportInfo: OrderReportInfo
  commentInfo?: OrderCommentInfo
  refundRecords: OrderRefundRecord[]
}

export interface OrderUpdatePayload {
  orgName: string
  projectName: string
  amount: number
  receiverName: string
  receiverPhone: string
  receiverAddress: string
}

export interface ReportItem {
  id: string
  reportNo: string
  enterpriseName: string
  orderNo: string
  projectName: string
  status: ReportStatus
  sealStatus?: 'pending' | 'sealed' | 'rejected'
  publishAt: string
}

export interface ReportDetail extends ReportItem {
  reportFile: AttachmentItem
  hidden: boolean
  extractRecords: OperationTimelineNode[]
}

export interface ReportQuery extends ListQuery {
  status?: ReportStatus | ''
  sealStatus?: 'pending' | 'sealed' | 'rejected' | ''
}

export interface CommentItem {
  id: string
  orderNo: string
  enterpriseName: string
  projectName: string
  score: number
  content: string
  status: CommentStatus
  appealStatus?: 'none' | 'pending' | 'processing' | 'resolved'
  violated?: boolean
  createdAt: string
}

export interface CommentQuery extends ListQuery {
  score?: string
  appealStatus?: 'none' | 'pending' | 'processing' | 'resolved' | ''
}

export interface MessageItem {
  id: string
  title: string
  type: MessageType
  priority?: 'high' | 'medium' | 'low'
  category?: 'audit' | 'order' | 'alert' | 'other'
  readStatus: MessageReadStatus
  content: string
  createdAt: string
}

export interface MessageQuery extends ListQuery {
  type?: MessageType | ''
  readStatus?: MessageReadStatus | ''
  priority?: 'high' | 'medium' | 'low' | ''
}

export interface MessageStats {
  total: number
  unread: number
  system: number
  demand: number
  consult: number
  order: number
  audit: number
  orderNotice: number
  alert: number
}

export interface ServiceItem {
  id: string
  institutionId?: string
  enterpriseId?: string
  enterpriseName?: string
  inspectionItemId?: string
  serviceCode?: string
  serviceName: string
  serviceType: ServiceType
  categoryCode?: string
  categoryName?: string
  specification?: string
  targetCustomer: string
  contactName?: string
  contactPhone?: string
  priceText: string
  status: ServiceShelfStatus
  updatedAt: string
  description?: string
  sampleType?: string
  defaultStd?: string
  price?: number
  cycleDays?: number
  cycleNegotiable?: boolean
  supportCma?: boolean
  supportCnas?: boolean
  supportUrgent?: boolean
  urgentExtraFee?: number
  coverUrl?: string
  sampleMailingAddress?: string
  serviceRequirement?: string
  videoUrl?: string
  imageUrls?: string[]
  sort?: number
  viewCount?: number
  orderCount?: number
}

export interface ServiceQuery extends ListQuery {
  scope?: 'all' | 'self'
  serviceType?: ServiceType | ''
  status?: ServiceShelfStatus | ''
}

export interface OperatorEnterpriseServiceItem {
  id: string
  enterpriseId: string
  enterpriseName: string
  socialCreditCode: string
  contactName: string
  contactPhone: string
  enterpriseType: string
  serviceTypes: ServiceType[]
  status: AuditStatus
  submitTime: string
  serviceTotal: number | null
  enabledServiceCount: number | null
  disabledServiceCount: number | null
  latestServiceUpdate?: string
}

export interface OperatorEnterpriseServiceQuery extends ListQuery {
  status?: AuditStatus | ''
  serviceType?: ServiceType | ''
}

export interface OperatorEnterpriseServiceDetail {
  enterpriseId: string
  enterpriseName: string
  socialCreditCode: string
  contactName: string
  contactPhone: string
  enterpriseType: string
  serviceTypes: ServiceType[]
  address: string
  email?: string
  intro?: string
  serviceRange?: string
  qualificationCount: number
}

export interface ServiceForm {
  serviceName: string
  serviceCode?: string
  inspectionItemId?: string
  institutionId?: string
  serviceType: ServiceType
  categoryCode?: string
  categoryName?: string
  specification?: string
  sampleType?: string
  defaultStd?: string
  targetCustomer: string
  contactName?: string
  contactPhone?: string
  priceText: string
  price?: number
  cycleDays?: number
  cycleNegotiable?: boolean
  supportCma?: boolean
  supportCnas?: boolean
  supportUrgent?: boolean
  urgentExtraFee?: number
  description: string
  coverUrl?: string
  sampleMailingAddress?: string
  serviceRequirement?: string
  videoUrl?: string
  imageUrls?: string[]
  sort?: number
}

export interface CommunityArticleItem {
  id: string
  title: string
  authorName: string
  categoryName: string
  status: CommunityContentStatus
  createdAt: string
}

export interface CommunityQuestionItem {
  id: string
  title: string
  askerName: string
  answerCount: number
  status: CommunityContentStatus
  createdAt: string
}

export interface ExpertItem {
  id: string
  name: string
  title: string
  organization: string
  specialties: string[]
  status: AccountStatus
  updatedAt: string
}

export interface CommunityQuery extends ListQuery {
  categoryCode?: string
}

export interface GoodsItem {
  id: string
  goodsCode: string
  goodsName: string
  categoryName: string
  specification: string
  status: GoodsStatus
  priceText: string
  updatedAt: string
}

export interface GoodsForm {
  goodsCode: string
  goodsName: string
  categoryName: string
  specification: string
  priceText: string
  status: GoodsStatus
}

export interface GoodsQuery extends ListQuery {
  categoryCode?: string
  status?: GoodsStatus | ''
}

export interface LogisticsTrackItem {
  id: string
  orderNo: string
  trackingNo: string
  logisticsCompany: string
  receiverName: string
  receiverPhone: string
  address: string
  thirdPartyCode?: string
  thirdPartyStatus?: string
  latestNode: string
  updatedAt: string
}

export interface LogisticsAddressItem {
  id: string
  contactName: string
  contactPhone: string
  province: string
  city: string
  district: string
  detailAddress: string
  postalCode?: string
  thirdPartyWarehouseCode?: string
  remark?: string
}

export type LogisticsQuery = ListQuery

export interface WorkflowTemplateItem {
  id: string
  templateCode: string
  templateName: string
  businessType: string
  version: string
  status: WorkflowTemplateStatus
  updatedAt: string
}

export interface WorkflowNodeItem {
  id: string
  templateCode: string
  nodeCode: string
  nodeName: string
  nodeType: WorkflowNodeType
  approverType: string
  sort: number
}

export interface WorkflowRecordItem {
  id: string
  businessNo: string
  templateName: string
  currentNodeName: string
  result: string
  operator: string
  operatedAt: string
}

export interface WorkflowQuery extends ListQuery {
  businessType?: string
}

export interface MonthlyOrderStatItem {
  month: string
  orderCount: number
  reportCount: number
  refundCount: number
}

export interface KeyMetricItem {
  key: string
  label: string
  value: number
  unit?: string
  hint?: string
}

export interface PermissionTreeNode {
  id: string
  label: string
  type: 'menu' | 'button'
  children?: PermissionTreeNode[]
}

export interface RoleItem {
  id: string
  name: string
  code: string
  dataScope: string
  permissions: string[]
}

export interface DashboardMetric {
  label: string
  value: number
  hint?: string
  type?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

export interface DashboardOverviewMetric {
  key: string
  label: string
  value: number
  unit?: string
  highlight?: string
  description?: string
  level?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  path?: string
}

export interface QuickEntryItem {
  title: string
  path: string
  description: string
}

export interface DashboardTodoItem {
  code: string
  title: string
  value: number
  path: string
  level: 'primary' | 'warning' | 'danger' | 'info'
}

export interface RecentOperationItem {
  id: string
  title: string
  description: string
  operator: string
  createdAt: string
}

export interface WorkbenchQueueItem {
  id: string
  title: string
  description: string
  businessType: string
  priority: 'p1' | 'p2' | 'p3'
  owner?: string
  deadlineText?: string
  statusText: string
  path: string
}

export interface WorkbenchFlowBoardItem {
  id: string
  label: string
  value: number
  highlight?: string
  path?: string
}

export interface WorkbenchRiskAlertItem {
  id: string
  title: string
  description: string
  level: 'warning' | 'danger' | 'info'
  path: string
}

export interface PlatformWorkbenchData {
  todos: DashboardTodoItem[]
  recentOperations: RecentOperationItem[]
  quickEntries: QuickEntryItem[]
  overviewMetrics?: DashboardOverviewMetric[]
  priorityQueue?: WorkbenchQueueItem[]
  flowBoard?: WorkbenchFlowBoardItem[]
  riskAlerts?: WorkbenchRiskAlertItem[]
}

export type MerchantWorkbenchData = PlatformWorkbenchData
