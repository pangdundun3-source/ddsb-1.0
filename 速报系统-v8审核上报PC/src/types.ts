export type PageId =
  | 'login'
  | 'home'
  | 'report-summary'
  | 'report-records'
  | 'report-detail'
  | 'report-statistics'
  | 'report-audit'
  | 'audit-statistics'
  | 'audit-detail'
  | 'audit-records'
  | 'audit-record-detail'
  | 'stats-management'
  | 'negative-info'
  | 'negative-detail'
  | 'personal-info'
  | 'external-contacts'
  | 'org-management'
  | 'role-permission'
  | 'business-config'
  | 'system-logs'
  | 'messages';

/** 与 H5 一致：平台公告 / 待办通知 / 结果通知 */
export type NotificationType = 'platform_notice' | 'todo' | 'result';

/** 结果通知的细分结论（列表摘要/强调色用） */
export type NotificationResultKind = 'mid_pass' | 'rejected' | 'adopted' | 'transferred';

/** 待办通知细分：普通待办 / 超时催办（超规定时限未处理后再发） */
export type NotificationTodoKind = 'normal' | 'timeout';

/** 平台公告紧急程度 */
export type AnnouncementUrgency = '普通' | '重要' | '紧急' | '特急';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  content: string;
  contentHighlight?: boolean;
  time: string;
  isUnread: boolean;
  readAt?: string;
  relatedReportId?: number;
  /** 业务速报定标/预判标识，展示在标题后：疑似首发 / 疑似重复 / 首发 / 重复 */
  originLabel?: OriginTypeLabel;
  /** 仅结果通知：中间通过 / 驳回 / 终审采纳 / 转办 */
  resultKind?: NotificationResultKind;
  /** 仅待办通知：普通待办 / 超时提醒 */
  todoKind?: NotificationTodoKind;
  /** 仅平台公告：紧急程度 */
  urgency?: AnnouncementUrgency;
  announcementContent?: string;
  /** 仅平台公告：公文附件 */
  attachments?: Attachment[];
}

export interface OrgAccount {
  id: string;
  name: string;
  role: string;
  code: string;
  type: string;
  roles?: string[];
}

export interface UserProfileData {
  name: string;
  username: string;
  avatarText?: string;
  roles: string[];
  associatedOrgs: string[];
  phone: string;
  rawPhone?: string;
  realName: string;
  idCard: string;
  rawIdCard?: string;
  bankCard: string;
  rawBankCard?: string;
  bankName: string;
  verifiedStatus?: '已实名认证' | '未认证';
  updateTime: string;
}

export type AuditStatus = '待审核' | '审核中' | '已通过' | '已采纳' | '已驳回' | '被驳回' | '草稿' | '待转办' | '已转办';
export type AuditStage = '初审' | '复核' | '终审';

export type OriginTypeLabel = '疑似首发' | '疑似重复' | '识别中' | '首发' | '重复';

export interface SimilarReportMatch {
  id: number;
  title: string;
  submitTime?: string;
  organization?: string;
  similarity?: number;
  matchReason?: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: string;
  type: 'image' | 'pdf' | 'link';
  url?: string;
  thumbnailUrl?: string;
}

export interface TimelineNode {
  title: string;
  operator: string;
  time?: string;
  status: 'completed' | 'current' | 'pending' | 'rejected';
  score?: number;
  note?: string;
}

export interface DraftReport {
  id: string;
  title: string;
  source: string;
  region: string;
  infoType: string;
  author: string;
  organization: string;
  summary: string;
  demands: string;
  recommendations: string;
  saveTime: string;
}

export interface NewReportFormData {
  title: string;
  source: string;
  region: string;
  occurAddress?: string;
  matchUrl?: string;
  infoType: string;
  author: string;
  organization: string;
  summary: string;
  demands: string;
  recommendations: string;
  attachments?: Attachment[];
  templateId?: string;
  templateName?: string;
  templateFieldValues?: Record<string, TemplateFieldValue>;
}

export type TemplateFieldType =
  | 'number'
  | 'date'
  | 'radio'
  | 'checkbox'
  | 'select'
  | 'multi_select'
  | 'link'
  | 'attachment'
  | 'static_text';

export interface TemplateFieldOption {
  label: string;
  value: string;
}

export type TemplateFieldValue = string | string[] | number | null;

export interface TemplateExtraField {
  id: string;
  label: string;
  type: TemplateFieldType;
  required?: boolean;
  placeholder?: string;
  options?: TemplateFieldOption[];
  content?: string;
  accept?: string;
  multiple?: boolean;
  min?: number;
  max?: number;
  defaultValue?: TemplateFieldValue;
  /** 链接字段提取档位（与后台模板配置 linkFeatures 对齐） */
  linkFeatures?: Array<'ai_text_extract' | 'ocr' | 'ai_multimodal_deep' | 'screenshot'>;
}

export interface ReportTemplateDef {
  id: string;
  name: string;
  badge: string;
  badgeColor: string;
  iconName: 'zap' | 'file-text' | 'shield' | 'help' | 'book';
  description: string;
  recommendedFor: string;
  defaultSource: string;
  defaultRegion: string;
  defaultInfoType: string;
  defaultTitle: string;
  summaryTemplate: string;
  demandsTemplate: string;
  recommendationsTemplate: string;
  extraFields: TemplateExtraField[];
  /** 关联模式一/二等外部审核流程时为 true；机构停用外部审核后不可选用 */
  requiresExternalAudit?: boolean;
}

export interface ReportTemplateInput {
  templateId?: string;
  title?: string;
  source?: string;
  region?: string;
  infoType?: string;
  occurAddress?: string;
  summary?: string;
  demands?: string;
  recommendations?: string;
}

export interface ReportEditInput {
  title: string;
  occurAddress: string;
  source: string;
  region: string;
  infoType: string;
  summary: string;
  coreDemands: string;
}

export interface ReportItem {
  id: number;
  title: string;
  source: string; // e.g. 群众举报, 新闻网站, 社交媒体, 政府官网, 内部系统, 热线12345, 网格巡查
  region: string; // e.g. 西屯区, 西坝区, 全市, 北屯区, 南屯区, 南坝区
  infoType: string; // e.g. 突发事件, 舆情动态, 政策解读, 民生诉求, 网络谣言
  author: string; // e.g. 张三, 李四, 王五
  organization: string; // e.g. 台中市网信办, XX市委宣传部舆情科, 西坝区教育局
  submitTime: string; // e.g. 2026-08-13 14:30 上报时间
  /** 流转到当前审核人待办的提交时间；未填时可由时间轴推导 */
  arrivedAt?: string;
  auditStatus: AuditStatus;
  auditStage?: AuditStage;
  score?: number | string; // e.g. 85, 95, '--'
  templateId?: string;
  templateName?: string;
  occurAddress?: string; // 发生地址
  rejectReason?: string; // 驳回原因
  rejectDetail?: string; // 详细驳回意见
  matchUrl?: string;
  detailContent?: {
    summary: string;
    coreDemands?: string;
    publicOpinionTrend?: string;
    recommendations?: string[] | string;
  };
  attachments?: Attachment[];
  timeline?: TimelineNode[];
  transferOpinion?: string;
  transferTime?: string;
  auditor?: string;
  auditTime?: string;
  originLabel?: OriginTypeLabel;
  originReason?: string;
  originSimilarReports?: SimilarReportMatch[];
  templateFieldValues?: Record<string, TemplateFieldValue>;
}

export interface AuditRecordItem {
  id: number;
  title: string;
  organization: string;
  submitter?: string;
  submitTime?: string;
  auditor: string;
  auditorOrg?: string;
  auditResult: '已通过' | '被驳回';
  auditTime: string;
  reportId: number;
  score?: number;
  rejectReason?: string;
  rejectDetail?: string;
  originLabel?: OriginTypeLabel;
  originReason?: string;
}

export interface OrgItem {
  id: number;
  code: string;
  name: string;
  parentOrg: string;
  contactPerson: string;
  phone: string;
  status: '启用' | '禁用';
}

export interface OrgUser {
  id: string;
  subOrg: string;
  account: string;
  realName: string;
  wechat: string;
  phone: string;
  role: '管理员' | '报送员' | '审核员' | '数据分析员' | '超级管理员';
  registerTime: string;
  status: '启用' | '禁用';
}

export interface OrgNode {
  id: string;
  name: string;
  children?: OrgNode[];
  level: string; // e.g. 市级党政机关
  version?: string;
  expireDate?: string;
  subOrgCount?: number;
  totalMembers?: number;
}

export interface TemplateItem {
  id: string;
  name: string;
  isSystemDefault?: boolean;
  status: '启用' | '停用';
  updateTime: string;
}

export interface LogItem {
  id: number;
  operator: string;
  logType?: '登录日志' | '操作日志';
  actionType: string;
  content?: string;
  details?: string;
  result?: '成功' | '失败';
  time?: string;
  timestamp?: string;
  organization?: string;
  ipAddress?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
