import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PageId } from '../types';
import {
  Search,
  Plus,
  PlusCircle,
  Edit3,
  Trash2,
  Eye,
  Lock,
  Check,
  Type,
  Hash,
  Calendar,
  Paperclip,
  Link as LinkIcon,
  ListFilter,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Save,
  Sparkles,
  Info,
  Layers,
  FileText,
  Zap,
  Award,
  Building2,
  GitBranch,
  GitCommit,
  UserCheck,
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  CheckSquare,
  Square,
  GripVertical,
  ArrowUpDown,
  ChevronDown,
  Smartphone,
  Monitor,
  ArrowRight,
  Copy,
  MoreHorizontal,
  MoveHorizontal,
  RotateCcw,
  Sliders,
  SlidersHorizontal,
  Wand2,
  X as WinCloseIcon
} from 'lucide-react';
import { TemplateOtherConfigPanel } from '../components/TemplateOtherConfigPanel';
import { alertDialog, confirmDialog } from '../components/common/ConfirmDialog';
import { LinkExtractCapabilityPicker } from '../components/business/LinkExtractCapabilityPicker';
import {
  LinkAiExtractPreviewButton,
  LinkScreenshotPreviewButton
} from '../components/business/LinkFieldPreviewExtras';
import {
  VALUE_ADDED_PROVISION_EVENT,
  VALUE_ADDED_PROVISION_STORAGE_KEY,
  applyValueAddedProvision,
  readCurrentOrgName
} from '../shared/valueAddedProvision';
import {
  VALUE_ADDED_CATALOG_EVENT,
  VALUE_ADDED_CATALOG_STORAGE_KEY,
  applyValueAddedCatalog,
  isValueAddedCatalogApplied,
} from '../shared/valueAddedCatalog';
import { publishValueAddedClientStatus } from '../shared/valueAddedClientStatus';
import {
  LINK_EXTRACT_PACKAGES,
  alignAiValueAddedList,
  isLinkExtractCapabilityItem,
  isLinkExtractPackageActivatedForDisplay,
} from '../shared/valueAddedAiAlign';
import {
  DEFAULT_LINK_FIELD_FEATURES,
  type LinkFieldFeature,
  hasLinkAiExtract,
  hasLinkScreenshot,
  enabledLinkExtractLabels,
  normalizeLinkFieldFeatures,
} from '../shared/linkFieldFeatures';
import {
  GLOBAL_TEMPLATE_CATALOG_EVENT,
  readEnabledGlobalTemplates,
  refreshGlobalTemplateCatalogFromApi,
  type GlobalTemplateCatalogItem
} from '../shared/globalTemplateCatalog';
import { INITIAL_ORG_NODES, INITIAL_PERSONNEL } from '../data/userOrgShared';

export type FieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'file'
  | 'link'
  | 'select'
  | 'multi_select'
  | 'radio'
  | 'checkbox'
  | 'static_text'
  | 'phone'
  | 'gender'
  | 'id_card'
  | 'bank_card'
  | 'email'
  | 'address'
  | 'identity';

export type PcFieldWidth = 'full' | 'half';
export type FieldControl = FieldType | 'textarea';

export interface TemplateField {
  id: string;
  name: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  /** 链接字段功能配置：AI 三档 → AI识别；截图 → 截图按钮 */
  linkFeatures?: LinkFieldFeature[];
  /** 固定字段锁定：不可删除/排序/改类型 */
  locked?: boolean;
  /** 文本字段以多行输入框展示 */
  multiline?: boolean;
  /** 单行 / 多行文本字数上限 */
  maxLength?: number;
  /** PC 端手动指定宽度；未设置时按字段类型自动排布 */
  pcWidth?: PcFieldWidth;
}

export interface ScoreLevel {
  id: string;
  levelName: string;
  score: number;
  description?: string;
  /** 同组评分规则内仅可有一个默认等级 */
  isDefault?: boolean;
}

export type AuditFlowMode = 'step_by_step' | 'max_n_steps' | 'direct_headquarters';

export interface AuditNode {
  id: string;
  nodeName: string;
  approverRole: string;
  /** 处理角色多选 */
  approverRoles?: string[];
  assigneeSource?: 'role' | 'user' | 'org_owner';
  assigneeUserName?: string;
  /** 外部组织人员所属组织节点（单选兼容） */
  assigneeOrgId?: string;
  /** 外部组织人员多选 */
  assigneeUsers?: Array<{ orgId: string; userName: string }>;
  rejectStrategy?: 'return_submitter' | 'return_previous';
  timeLimitMinutes?: number;
  enableTimeout?: boolean;
  isUnifiedFinalNode?: boolean;
  /** 上报发起阶段（非审核节点） */
  isSubmitStage?: boolean;
  dynamicMechanism?: string;
  missingRule?: 'skip' | 'block' | 'terminate_error' | 'transfer_admin';
  timeoutReminderEnabled?: boolean;
  ownerMissingStrategy?: AuditOwnerMissingStrategy;
  ownerMissingFallbackRole?: string;
  ownerMissingFallbackUserName?: string;
}

export interface OrgScopeSetting {
  orgId: string;
  orgName: string;
  enabled: boolean;
}

type AuditTemplateApplyMode = 'single_template' | 'all_report_templates';
type AuditOwnerMissingStrategy = 'block_submit' | 'skip_to_next' | 'fallback_role' | 'fallback_user';

export interface EvaluationIndicator {
  id: string;
  name: string;
  calcType: '基础分' | '通过率/采纳率' | '时效响应' | '参与率' | '加分项' | '扣分项';
  basePoints: number;
  weightPercent: number;
  unitRule: string;
}

type EvaluationTarget = 'person' | 'org' | 'category';
type EvaluationPeriod = 'day' | 'week' | 'month' | 'quarter' | 'year';
type EvaluationScoreMode = 'ratio' | 'fixed';

interface EvaluationScoreSegment {
  id: string;
  label: string;
  minValue?: number;
  maxValue?: number;
  scoreRatio: number;
  fixedScore: number;
}

interface EvaluationMetricRule {
  id: string;
  metricId: string;
  metricName: string;
  metricUnit: string;
  metricFormula: string;
  enabled: boolean;
  weight: number;
  scoreMode: EvaluationScoreMode;
  scoreType: 'achievement' | 'lower_better';
  segments: EvaluationScoreSegment[];
}

interface EvaluationGrade {
  id: string;
  name: string;
  minScore: number;
  maxScore: number;
}

export type MetricDisplayPage = 'home_kpi' | 'stats_kpi' | 'trend_chart' | 'ranking_panel' | 'distribution_panel';
export type MetricCalcType = 'count' | 'rate' | 'average' | 'trend' | 'ranking' | 'distribution';
export type MetricCategory = 'scale' | 'quality' | 'efficiency' | 'closure' | 'coverage' | 'trend' | 'distribution' | 'ranking';

export interface MetricDisplayBinding {
  page: MetricDisplayPage;
  pageName: string;
  slotName: string;
  metricId: string;
  metricName: string;
}

export interface MetricRule {
  id: string;
  name: string;
  displayName: string;
  metricCategory?: MetricCategory;
  calcType: MetricCalcType;
  unit: string;
  formulaText?: string;
  supportsDerived?: boolean;
  period: 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';
  pages: MetricDisplayPage[];
  status: '启用' | '停用';
  isDefault: boolean;
  updateTime: string;
  description: string;
  canEdit?: boolean;
  canDelete?: boolean;
}

interface ConfigModuleItem {
  id: string;
  name: string;
  templateType?: '报送' | '激活';
  displayName?: string;
  metricCategory?: MetricCategory;
  calcType?: MetricCalcType;
  unit?: string;
  formulaText?: string;
  supportsDerived?: boolean;
  period?: 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';
  pages?: MetricDisplayPage[];
  isDefault?: boolean;
  /** 机构侧快捷上报模板（报送类；全机构仅允许一个） */
  isQuickReportTemplate?: boolean;
  status: '启用' | '停用';
  activatedStatus?: '已开通' | '未开通';
  /** 链接提取套餐独立开通标记（由应用端同步） */
  linkPackageEnabled?: boolean;
  /** 创建时间；缺省时排序回退到 updateTime */
  createTime?: string;
  updateTime: string;
  description?: string;
  fields?: TemplateField[];
  totalScore?: number;
  levelCount?: number;
  scoreLevels?: ScoreLevel[];
  relatedTemplateId?: string;
  relatedTemplateName?: string;
  templateApplyMode?: AuditTemplateApplyMode;
  auditFlowMode?: AuditFlowMode;
  /** MT 对齐：adaptive↔step_by_step, max_n↔max_n_steps, direct↔direct_headquarters */
  flowMode?: 'adaptive' | 'max_n' | 'direct';
  maxIntermediateNodes?: number;
  flowDepth?: number;
  /** 最多N级时的级数计算方向，默认 up（从本级向上） */
  flowLevelDirection?: 'up' | 'down';
  auditNodes?: AuditNode[];
  orgApplyMode?: 'all_orgs' | 'specific_orgs';
  orgSettings?: OrgScopeSetting[];
  ownerMissingStrategy?: AuditOwnerMissingStrategy;
  ownerMissingFallbackRole?: string;
  ownerMissingFallbackUserName?: string;
  evalDimension?: 'category' | 'org' | 'person' | 'comprehensive';
  evalTarget?: EvaluationTarget;
  targetDay?: number;
  targetWeek?: number;
  targetMonth?: number;
  targetQuarter?: number;
  targetYear?: number;
  customTargetPeriods?: Array<'week' | 'month' | 'quarter' | 'year'>;
  targetValue?: number;
  coverageTarget?: number;
  quantityWeight?: number;
  qualityWeight?: number;
  coverageWeight?: number;
  enabledPeriods?: EvaluationPeriod[];
  fixedFormula?: string;
  parameterDescription?: string;
  evalTotalScore?: number;
  evalMetricRules?: EvaluationMetricRule[];
  evalGrades?: EvaluationGrade[];
  indicators?: EvaluationIndicator[];
  dictCategory?: string;
  dictCategoryName?: string;
  dictCode?: string;
  sortOrder?: number;
  personnelRoleGroup?: '上报员' | '审核员';
  loginType?: 'password' | 'sms' | 'wechat';
  loginTypeName?: string;
  configStatus?: '已配置' | '待配置';
  isFallback?: boolean;
  verifyPhone?: boolean;
  verifyIdCard?: boolean;
  verifyBankCard?: boolean;
  adaptedRoles?: string[];
  relatedScoreRuleId?: string;
  relatedFlowId?: string;
  scoreTiming?: 'first_audit' | 'final_audit';
  syncToPerformance?: boolean;
}

const getFieldTypeMeta = (type: FieldType) => {
  switch (type) {
    case 'text':
      return { label: '文本字段', icon: Type, color: 'text-blue-600 bg-blue-50 border-blue-200' };
    case 'number':
      return { label: '数据字段', icon: Hash, color: 'text-purple-600 bg-purple-50 border-purple-200' };
    case 'date':
      return { label: '时间字段', icon: Calendar, color: 'text-amber-600 bg-amber-50 border-amber-200' };
    case 'file':
      return { label: '附件字段', icon: Paperclip, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' };
    case 'link':
      return { label: '链接字段', icon: LinkIcon, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' };
    case 'select':
      return { label: '下拉单选', icon: ListFilter, color: 'text-rose-600 bg-rose-50 border-rose-200' };
    case 'multi_select':
      return { label: '下拉多选', icon: ListFilter, color: 'text-fuchsia-600 bg-fuchsia-50 border-fuchsia-200' };
    case 'radio':
      return { label: '单选框组', icon: CheckSquare, color: 'text-sky-600 bg-sky-50 border-sky-200' };
    case 'checkbox':
      return { label: '多选框组', icon: CheckSquare, color: 'text-teal-600 bg-teal-50 border-teal-200' };
    case 'static_text':
      return { label: '静态提示文本', icon: Info, color: 'text-slate-600 bg-slate-50 border-slate-200' };
    case 'phone':
      return { label: '手机号', icon: Type, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' };
    case 'gender':
      return { label: '性别', icon: UserCheck, color: 'text-pink-600 bg-pink-50 border-pink-200' };
    case 'id_card':
      return { label: '身份证号', icon: Hash, color: 'text-orange-600 bg-orange-50 border-orange-200' };
    case 'bank_card':
      return { label: '银行卡号', icon: Hash, color: 'text-cyan-600 bg-cyan-50 border-cyan-200' };
    case 'email':
      return { label: '邮箱', icon: LinkIcon, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' };
    case 'address':
      return { label: '地址', icon: Type, color: 'text-slate-600 bg-slate-50 border-slate-200' };
    case 'identity':
      return { label: '身份选择', icon: UserCheck, color: 'text-blue-600 bg-blue-50 border-blue-200' };
    default:
      return { label: '文本字段', icon: Type, color: 'text-gray-600 bg-gray-50 border-gray-200' };
  }
};

const reportFieldTypeOptions: FieldType[] = [
  'text',
  'number',
  'date',
  'radio',
  'checkbox',
  'select',
  'multi_select',
  'link',
  'file',
  'static_text'
];
const activationFieldTypeOptions: FieldType[] = [
  'text',
  'identity',
  'phone',
  'gender',
  'id_card',
  'bank_card',
  'email',
  'address',
  'date',
  'file',
  'select'
];
const systemRoleOptions = ['超级管理员', '机构管理员', '上报员', '审核员', '运营管理员', '临时审核员'];
const OPTION_FIELD_TYPES: FieldType[] = ['radio', 'checkbox', 'select', 'multi_select'];

const getDefaultFieldPlaceholder = (type: FieldType) => {
  switch (type) {
    case 'phone':
      return '请输入 11 位手机号码';
    case 'gender':
      return '请选择性别';
    case 'id_card':
      return '请输入身份证号码';
    case 'bank_card':
      return '请输入银行卡号';
    case 'email':
      return '请输入邮箱地址';
    case 'address':
      return '请输入联系地址';
    case 'identity':
      return '请选择身份角色';
    case 'date':
      return '请选择日期';
    case 'file':
      return '支持图片、文档，单文件≤20MB，单次附件最多 5 个';
    case 'link':
      return '请输入链接地址';
    case 'select':
    case 'multi_select':
    case 'radio':
    case 'checkbox':
      return '请选择选项';
    case 'static_text':
      return '请输入展示给填报人的提示文案';
    default:
      return '请输入相关信息';
  }
};

const TITLE_FIELD_ID = 'fixed_event_title';
const DETAIL_FIELD_ID = 'fixed_event_detail';
const TEXT_MAX_LENGTH_DEFAULT = 20;
const TEXTAREA_MAX_LENGTH_DEFAULT = 500;
const TEXT_MAX_LENGTH_LIMIT = 5000;

const defaultMaxLengthOf = (multiline?: boolean) =>
  multiline ? TEXTAREA_MAX_LENGTH_DEFAULT : TEXT_MAX_LENGTH_DEFAULT;

/** 单行 / 多行互切时，仍为原默认值的上限随之切换；自定义值保留 */
const switchMaxLength = (current: number | undefined, fromMultiline: boolean, toMultiline: boolean) =>
  current === defaultMaxLengthOf(fromMultiline) ? defaultMaxLengthOf(toMultiline) : current;

const isValidMaxLength = (value?: number) =>
  value === undefined || (Number.isInteger(value) && value >= 1 && value <= TEXT_MAX_LENGTH_LIMIT);

const parseMaxLengthInput = (raw: string): number | undefined =>
  raw.trim() === '' ? undefined : Number(raw);

const fixedReportFields: TemplateField[] = [
  {
    id: TITLE_FIELD_ID,
    name: '上报标题',
    type: 'text',
    required: true,
    placeholder: '请输入上报标题',
    maxLength: TEXT_MAX_LENGTH_DEFAULT,
    locked: true,
  },
  {
    id: DETAIL_FIELD_ID,
    name: '上报内容描述',
    type: 'text',
    required: true,
    placeholder: '请输入上报内容描述',
    maxLength: TEXTAREA_MAX_LENGTH_DEFAULT,
    multiline: true,
    locked: true,
  },
];

const isFixedReportField = (id?: string) => fixedReportFields.some(f => f.id === id);
const isLockedField = (field?: TemplateField) => !!field && (field.locked ?? isFixedReportField(field.id));
const isRequiredLockedField = (field?: TemplateField) => !!field && field.id === TITLE_FIELD_ID;

/** PC 端默认全部控件占整行；仅显式设置 pcWidth='half' 时半行 */
const isAutoWideOnPc = (_field: TemplateField) => true;

/** 与 MT 共用存储键：机构端可消费平台下发的固定字段规则 */
const FIXED_FIELD_RULE_STORAGE_KEY = 'mt_global_fixed_report_field_rule';
const institutionFixedFieldRuleKey = (institutionId: string | number) =>
  `mt_inst_fixed_field_rule_${institutionId}`;

type StoredRuleField = Omit<TemplateField, 'maxLength'> & { maxLength?: number | null };

const fromStoredRule = (list: StoredRuleField[]): TemplateField[] =>
  normalizeFixedFieldConstraints(
    list.map(f => ({
      ...f,
      locked: true,
      required: f.id === DETAIL_FIELD_ID ? true : f.required,
      maxLength: f.maxLength === undefined ? defaultMaxLengthOf(f.multiline) : f.maxLength ?? undefined
    }))
  );

const readFixedFieldRule = (): TemplateField[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(FIXED_FIELD_RULE_STORAGE_KEY) || 'null');
    if (Array.isArray(parsed) && parsed.some((f: TemplateField) => f.id === TITLE_FIELD_ID)) {
      return fromStoredRule(parsed);
    }
  } catch {
    // ignore
  }
  return fixedReportFields.map(f => ({ ...f }));
};

const readInstitutionFixedFieldRule = (institutionId?: string | number): TemplateField[] | null => {
  if (institutionId === undefined || institutionId === '') return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(institutionFixedFieldRuleKey(institutionId)) || 'null');
    if (Array.isArray(parsed) && parsed.some((f: TemplateField) => f.id === TITLE_FIELD_ID)) {
      return fromStoredRule(parsed);
    }
  } catch {
    // ignore
  }
  return null;
};

const readEffectiveFixedFieldRule = (institutionId?: string | number): TemplateField[] =>
  readInstitutionFixedFieldRule(institutionId) ?? readFixedFieldRule();

const withPcWidthFrom = (fields: TemplateField[], ruleField: TemplateField): TemplateField => {
  const pcWidth = fields.find(f => f.id === ruleField.id)?.pcWidth;
  return pcWidth ? { ...ruleField, pcWidth } : ruleField;
};

/** 新建报送模板时按规则重排前置固定字段 */
const applyFixedFieldRule = (fields: TemplateField[], institutionId?: string | number): TemplateField[] => {
  const rule = readEffectiveFixedFieldRule(institutionId);
  const ruleIds = new Set(rule.map(f => f.id));
  const ruleNames = new Set([...rule, ...readFixedFieldRule()].map(f => f.name));
  return normalizeFixedFieldConstraints([
    ...rule.map(f => withPcWidthFrom(fields, { ...f, locked: true })),
    ...fields.filter(
      f =>
        !ruleIds.has(f.id) &&
        !isFixedReportField(f.id) &&
        !isLockedField(f) &&
        !ruleNames.has(f.name) &&
        !/事件标题|事件详情|上报标题|上报内容描述/.test(f.name)
    )
  ]);
};

const fieldControlOf = (field: TemplateField): FieldControl =>
  field.type === 'text' && field.multiline ? 'textarea' : field.type;

const FILE_FIELD_HINT = '支持图片、文档，单文件≤20MB，单次附件最多 5 个';

const changeFieldControl = (field: TemplateField, control: FieldControl): TemplateField => {
  const type: FieldType = control === 'textarea' ? 'text' : control;
  return {
    ...field,
    type,
    multiline: control === 'textarea' ? true : undefined,
    maxLength:
      type !== 'text'
        ? undefined
        : field.type === 'text'
          ? switchMaxLength(field.maxLength, !!field.multiline, control === 'textarea')
          : defaultMaxLengthOf(control === 'textarea'),
    options: OPTION_FIELD_TYPES.includes(type)
      ? field.options?.length
        ? field.options
        : ['选项一', '选项二', '选项三']
      : type === 'identity'
        ? field.options || ['超级管理员', '机构管理员', '上报员', '审核员']
        : undefined,
    linkFeatures:
      type === 'link'
        ? normalizeLinkFieldFeatures(field.type === 'link' ? field.linkFeatures : undefined)
        : undefined,
    ...(type === 'static_text' ? { required: false } : {}),
    ...(type === 'file' ? { placeholder: FILE_FIELD_HINT } : {}),
    ...((type === 'static_text') !== (field.type === 'static_text')
      ? { placeholder: type === 'file' ? FILE_FIELD_HINT : '', name: type === 'static_text' ? '' : field.name || '自定义字段' }
      : {})
  };
};

const normalizeFixedFieldConstraints = (fields: TemplateField[]): TemplateField[] =>
  fields.map(f => {
    if (f.id === TITLE_FIELD_ID) {
      const maxLength =
        f.maxLength === undefined || f.maxLength === 50 ? TEXT_MAX_LENGTH_DEFAULT : f.maxLength;
      return {
        ...f,
        type: 'text' as const,
        multiline: false,
        required: true,
        locked: true,
        maxLength,
      };
    }
    if (f.id === DETAIL_FIELD_ID) {
      return {
        ...f,
        type: 'text' as const,
        multiline: true,
        locked: true,
        required: f.required ?? true,
        maxLength: f.maxLength === undefined ? TEXTAREA_MAX_LENGTH_DEFAULT : f.maxLength,
      };
    }
    return f;
  });

const withFixedReportFields = (fields: TemplateField[]): TemplateField[] => [
  ...fixedReportFields.map(f => ({ ...f })),
  ...fields.filter(f => !isFixedReportField(f.id) && !/事件标题|事件详情|上报标题|上报内容描述|报送主题/.test(f.name)),
];

const standardReportFields: TemplateField[] = withFixedReportFields([
  { id: 'p_2', name: '事件发生/发现时间', type: 'date', required: true, placeholder: '请选择事件发生或传播时间' },
  { id: 'p_3', name: '涉事热度/影响数据', type: 'number', required: false, placeholder: '请输入传播量/阅读量等数据' },
  { id: 'p_4', name: '来源网址/文章出处', type: 'link', required: false, placeholder: 'https://...' },
  { id: 'p_5', name: '现场图片/证据附件', type: 'file', required: true, placeholder: '支持图片、文档，单文件≤20MB，单次附件最多 5 个' },
  { id: 'p_6', name: '事件分类', type: 'select', required: true, placeholder: '请选择事件分类', options: ['突发敏感事件', '网络舆情动态', '民生诉求建议'] }
]);

const standardActivationFields: TemplateField[] = [
  { id: 'ap_1', name: '真实姓名', type: 'text', required: true, placeholder: '请输入真实姓名' },
  { id: 'ap_2', name: '身份角色', type: 'identity', required: true, placeholder: '请选择身份角色', options: [...systemRoleOptions] },
  { id: 'ap_3', name: '手机号码', type: 'phone', required: true, placeholder: '请输入 11 位手机号码' },
  { id: 'ap_4', name: '性别', type: 'gender', required: false, placeholder: '请选择性别' },
  { id: 'ap_5', name: '身份证号', type: 'id_card', required: true, placeholder: '请输入身份证号码' },
  { id: 'ap_6', name: '银行卡号', type: 'bank_card', required: false, placeholder: '请输入银行卡号' },
  { id: 'ap_7', name: '身份证照片/证明附件', type: 'file', required: true, placeholder: '支持图片、文档，单文件≤20MB，单次附件最多 5 个' }
];

const buildTargetsFromDay = (day: number) => ({
  targetDay: day,
  targetWeek: day * 7,
  targetMonth: day * 30,
  targetQuarter: day * 90,
  targetYear: day * 365
});

const defaultAchievementSegments: EvaluationScoreSegment[] = [
  { id: 'seg_full', label: '达标及以上', minValue: 100, scoreRatio: 100, fixedScore: 0 },
  { id: 'seg_good', label: '基本达标', minValue: 80, maxValue: 99, scoreRatio: 80, fixedScore: 0 },
  { id: 'seg_pass', label: '部分达标', minValue: 60, maxValue: 79, scoreRatio: 60, fixedScore: 0 },
  { id: 'seg_zero', label: '未达标', maxValue: 59, scoreRatio: 0, fixedScore: 0 }
];

const defaultEfficiencySegments: EvaluationScoreSegment[] = [
  { id: 'seg_fast', label: '响应优秀', maxValue: 15, scoreRatio: 100, fixedScore: 0 },
  { id: 'seg_normal', label: '响应良好', minValue: 16, maxValue: 30, scoreRatio: 80, fixedScore: 0 },
  { id: 'seg_slow', label: '响应一般', minValue: 31, maxValue: 60, scoreRatio: 60, fixedScore: 0 },
  { id: 'seg_timeout', label: '响应超时', minValue: 61, scoreRatio: 0, fixedScore: 0 }
];

const cloneSegments = (segments: EvaluationScoreSegment[]) => segments.map(segment => ({ ...segment }));

const defaultEvaluationGrades: EvaluationGrade[] = [
  { id: 'grade_1', name: '优秀', minScore: 90, maxScore: 100 },
  { id: 'grade_2', name: '良好', minScore: 80, maxScore: 89 },
  { id: 'grade_3', name: '合格', minScore: 60, maxScore: 79 },
  { id: 'grade_4', name: '不合格', minScore: 0, maxScore: 59 }
];

const defaultEvaluationMetricLibrary: Array<{
  metricId: string;
  metricName: string;
  metricUnit: string;
  metricFormula: string;
  scoreType: EvaluationMetricRule['scoreType'];
}> = [
  { metricId: '501', metricName: '上报总数', metricUnit: '件', metricFormula: '统计周期内已提交的速报记录总数', scoreType: 'achievement' },
  { metricId: '531', metricName: '采纳通过数', metricUnit: '件', metricFormula: '统计周期内审核通过且被采纳的报送记录数', scoreType: 'achievement' },
  { metricId: '505', metricName: '审核通过率', metricUnit: '%', metricFormula: '审核通过数 ÷ 审核总数 × 100%', scoreType: 'achievement' },
  { metricId: '510', metricName: '平均响应时效', metricUnit: '分钟', metricFormula: '审核总耗时 ÷ 审核件数', scoreType: 'lower_better' },
  { metricId: '521', metricName: '全员参与率', metricUnit: '%', metricFormula: '活跃人员数 ÷ 在册人员总数 × 100%', scoreType: 'achievement' }
];

const getDefaultEvaluationMetricRules = (target: EvaluationTarget): EvaluationMetricRule[] => {
  const weights: Record<EvaluationTarget, Record<string, number>> = {
    person: { '501': 35, '531': 30, '505': 25, '510': 10 },
    org: { '501': 30, '531': 25, '505': 20, '510': 10, '521': 15 },
    category: { '501': 30, '531': 25, '505': 20, '510': 10, '521': 15 }
  };

  return defaultEvaluationMetricLibrary
    .filter(metric => target !== 'person' || metric.metricId !== '521')
    .map(metric => ({
      id: `erm_${target}_${metric.metricId}`,
      metricId: metric.metricId,
      metricName: metric.metricName,
      metricUnit: metric.metricUnit,
      metricFormula: metric.metricFormula,
      enabled: true,
      weight: weights[target][metric.metricId] || 0,
      scoreMode: 'ratio',
      scoreType: metric.scoreType,
      segments: cloneSegments(metric.scoreType === 'lower_better' ? defaultEfficiencySegments : defaultAchievementSegments)
    }));
};

const COLUMN_WIDTH_STORAGE_KEY = 'v8_template_board_column_widths';
const LEFT_COL_DEFAULT = 260;
const RIGHT_COL_DEFAULT = 310;
const LEFT_COL_MIN = 200;
const LEFT_COL_MAX = 420;
const RIGHT_COL_MIN = 260;
const RIGHT_COL_MAX = 480;
const CENTER_COL_MIN = 320;

const clampColumnWidth = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const readStoredColumnWidths = (): { left: number; right: number } => {
  try {
    const raw = localStorage.getItem(COLUMN_WIDTH_STORAGE_KEY);
    if (!raw) return { left: LEFT_COL_DEFAULT, right: RIGHT_COL_DEFAULT };
    const parsed = JSON.parse(raw) as { left?: number; right?: number };
    return {
      left: clampColumnWidth(Number(parsed.left) || LEFT_COL_DEFAULT, LEFT_COL_MIN, LEFT_COL_MAX),
      right: clampColumnWidth(Number(parsed.right) || RIGHT_COL_DEFAULT, RIGHT_COL_MIN, RIGHT_COL_MAX),
    };
  } catch {
    return { left: LEFT_COL_DEFAULT, right: RIGHT_COL_DEFAULT };
  }
};

interface BusinessConfigProps {
  initialModule?: string;
  standaloneTitle?: string;
  standaloneDescription?: string;
  onNavigatePage?: (page: PageId, extraModule?: string) => void;
}

export const BusinessConfig: React.FC<BusinessConfigProps> = ({
  initialModule,
  standaloneTitle,
  standaloneDescription,
  onNavigatePage
}) => {
  // Currently active configuration module in the left column
  const [activeModule, setActiveModule] = useState<string>(initialModule || 'report_template');
  const [templateMoreMenuId, setTemplateMoreMenuId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!templateMoreMenuId) return;
    const close = () => setTemplateMoreMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [templateMoreMenuId]);

  React.useEffect(() => {
    if (initialModule) {
      setActiveModule(initialModule);
    }
  }, [initialModule]);

  // Module items list definition - matching the 5 sub-modules for 其他业务配置
  const moduleList = [
    {
      id: 'report_template',
      label: '模板配置',
      icon: FileText,
      desc: '报送/激活模版与动态表单'
    },
    {
      id: 'audit_flow',
      label: '审核流程配置',
      icon: GitBranch,
      desc: '多级流转节点与审批链路'
    },
    {
      id: 'audit_score',
      label: '审核打分规则',
      icon: Award,
      desc: '五级打分标准与评分规则'
    },
    {
      id: 'data_dict',
      label: '数据字典管理',
      icon: ListFilter,
      desc: '驳回原由/信息分类/来源渠道'
    },
    {
      id: 'value_added',
      label: '增值业务申请',
      icon: Sparkles,
      desc: '扩展服务能力与业务开通'
    }
  ];

  // Data state for each configuration module
  const [dataStore, setDataStore] = useState<Record<string, ConfigModuleItem[]>>({
    report_template: [
      {
        id: '1',
        name: '标准图文报送模板',
        templateType: '报送',
        isDefault: false,
        status: '启用',
        updateTime: '2023-10-24 10:00:00',
        description: '适用于日常标准文字、图片及证明材料的合规上报',
        fields: standardReportFields
      },
      {
        id: '2',
        name: '登录验证激活模板',
        templateType: '激活',
        isDefault: false,
        status: '启用',
        updateTime: '2023-10-25 11:20:00',
        description: '新用户与网格人员入驻时的手机号与身份证实名核验与角色分配',
        fields: standardActivationFields,
        verifyPhone: true,
        verifyIdCard: true,
        verifyBankCard: false,
        adaptedRoles: ['上报员', '审核员']
      },
      {
        id: '3',
        name: '突发事件快速上报',
        templateType: '报送',
        isDefault: false,
        isQuickReportTemplate: true,
        status: '启用',
        updateTime: '2023-11-02 14:30:22',
        description: '精简版快速通道，优先确保事件核心要素第一时间到达',
        fields: [
          { id: 'f301', name: '突发事件简述', type: 'text', required: true, placeholder: '请一句话描述突发情况' },
          { id: 'f302', name: '发生精准时间', type: 'date', required: true, placeholder: '时间选择' },
          { id: 'f303', name: '现场第一手图片凭证', type: 'file', required: true, placeholder: '即时拍照或图片凭证' },
          { id: 'f304', name: '紧急线索网址链接', type: 'link', required: false, placeholder: '来源链接' }
        ]
      },
      {
        id: '4',
        name: '登录验证激活模板-01',
        templateType: '激活',
        isDefault: false,
        status: '启用',
        updateTime: '2023-11-01 09:40:15',
        description: '专用于一线直报员与特约上报员的手机/身份证/银行卡全要素实名认证激活',
        fields: [
          { id: 'f401', name: '手机号码', type: 'phone', required: true, placeholder: '请输入有效手机号' },
          { id: 'f402', name: '身份证号', type: 'id_card', required: true, placeholder: '请输入18位身份证号' },
          { id: 'f403', name: '银行卡号', type: 'bank_card', required: true, placeholder: '请输入稿酬补贴结算卡号' }
        ],
        verifyPhone: true,
        verifyIdCard: true,
        verifyBankCard: true,
        adaptedRoles: ['上报员']
      }
    ],
    audit_score: [
      {
        id: '201',
        name: '标准五级百分制打分规则组',
        isDefault: true,
        status: '启用',
        updateTime: '2023-10-20 08:30:00',
        description: '适用于标准报送事件的五级梯次打分，规则总分为 100 分',
        totalScore: 100,
        levelCount: 5,
        relatedTemplateId: '1',
        relatedTemplateName: '标准图文报送模板',
        scoreLevels: [
          { id: 'sl_1', levelName: '一等', score: 100, description: '省级以上领导批示或极高价值采纳' },
          { id: 'sl_2', levelName: '二等', score: 90, description: '市级领导批示或形成深度专报' },
          { id: 'sl_3', levelName: '三等', score: 80, description: '研判要素齐全且上报迅速及时', isDefault: true },
          { id: 'sl_4', levelName: '四等', score: 70, description: '基础提报符合规范与事实' },
          { id: 'sl_5', levelName: '五等', score: 60, description: '提供线索参考价值' }
        ]
      },
      {
        id: '202',
        name: '精简三级考核打分规则组',
        isDefault: false,
        status: '停用',
        updateTime: '2023-10-28 14:22:00',
        description: '适用于突发事件快速处置阶段的三级简易评定',
        totalScore: 10,
        levelCount: 3,
        relatedTemplateId: '3',
        relatedTemplateName: '突发事件快速上报',
        scoreLevels: [
          { id: 'sl_201', levelName: '一级', score: 10, description: '快速高效且要素极其精准' },
          { id: 'sl_202', levelName: '二级', score: 8, description: '基本要素完整无缺失', isDefault: true },
          { id: 'sl_203', levelName: '三级', score: 6, description: '仅提供初始简报线索' }
        ]
      },
      {
        id: '203',
        name: '四级专项引导打分组',
        isDefault: false,
        status: '停用',
        updateTime: '2023-11-05 16:10:00',
        description: '专项舆情引导行动评分规则，设4个互斥评分等级，规则总分为50分',
        totalScore: 50,
        levelCount: 4,
        relatedTemplateId: '1',
        relatedTemplateName: '标准图文报送模板',
        scoreLevels: [
          { id: 'sl_301', levelName: 'A级', score: 50, description: '关键引导节点起到决定性效果' },
          { id: 'sl_302', levelName: 'B级', score: 40, description: '有效正向引导并扭转态势', isDefault: true },
          { id: 'sl_303', levelName: 'C级', score: 30, description: '按指令要求完成跟进' },
          { id: 'sl_304', levelName: 'D级', score: 20, description: '参与协同排查' }
        ]
      }
    ],
    data_dict: [
      { id: '301', name: '信息真实性核查不通过', dictCategory: 'reject_reason', dictCategoryName: '拒绝理由', dictCode: 'REJECT_001', sortOrder: 1, isDefault: true, status: '启用', updateTime: '2023-10-15 09:00:00', description: '缺乏实质性事实依据或为虚假流言' },
      { id: '302', name: '内容重复提交', dictCategory: 'reject_reason', dictCategoryName: '拒绝理由', dictCode: 'REJECT_002', sortOrder: 2, isDefault: true, status: '启用', updateTime: '2023-10-15 09:00:00', description: '同一事件或舆情线索已由其他部门先行报送' },
      { id: '303', name: '格式要素不健全', dictCategory: 'reject_reason', dictCategoryName: '拒绝理由', dictCode: 'REJECT_003', sortOrder: 3, isDefault: false, status: '启用', updateTime: '2023-10-22 13:45:00', description: '缺少时间、地点或核心事实等关键佐证材料' },
      { id: '304', name: '跨管辖范围报送', dictCategory: 'reject_reason', dictCategoryName: '拒绝理由', dictCode: 'REJECT_004', sortOrder: 4, isDefault: false, status: '启用', updateTime: '2023-11-02 11:10:00', description: '不属于本辖区或本部门职责处理范畴，需退回重拟' },
      { id: '305', name: '凭证图片模糊不符', dictCategory: 'reject_reason', dictCategoryName: '拒绝理由', dictCode: 'REJECT_005', sortOrder: 5, isDefault: false, status: '启用', updateTime: '2023-11-05 14:00:00', description: '上传的现场截图或说明文件无法有效佐证主张' },

      { id: 'd201', name: '通知公告', dictCategory: 'info_category', dictCategoryName: '公告分类', dictCode: 'NOTICE_001', sortOrder: 1, isDefault: true, status: '启用', updateTime: '2023-10-01 08:00:00', description: '工作安排、会议通知等日常通知类公告' },
      { id: 'd202', name: '工作动态', dictCategory: 'info_category', dictCategoryName: '公告分类', dictCode: 'NOTICE_002', sortOrder: 2, isDefault: false, status: '启用', updateTime: '2023-10-01 08:00:00', description: '机构工作进展与重要活动动态' },
      { id: 'd203', name: '政策解读', dictCategory: 'info_category', dictCategoryName: '公告分类', dictCode: 'NOTICE_003', sortOrder: 3, isDefault: false, status: '启用', updateTime: '2023-10-10 10:00:00', description: '上级政策文件发布与解读说明' },
      { id: 'd204', name: '培训通知', dictCategory: 'info_category', dictCategoryName: '公告分类', dictCode: 'NOTICE_004', sortOrder: 4, isDefault: false, status: '启用', updateTime: '2023-10-12 09:00:00', description: '上报员、审核员业务培训安排' },
      { id: 'd205', name: '表彰通报', dictCategory: 'info_category', dictCategoryName: '公告分类', dictCode: 'NOTICE_005', sortOrder: 5, isDefault: false, status: '启用', updateTime: '2023-10-12 09:00:00', description: '优秀报送表彰与考核结果通报' },
      { id: 'd206', name: '系统公告', dictCategory: 'info_category', dictCategoryName: '公告分类', dictCode: 'NOTICE_006', sortOrder: 6, isDefault: false, status: '启用', updateTime: '2023-10-12 09:00:00', description: '系统升级、维护停机等平台公告' },

      { id: 'd301', name: '网格员现场提报', dictCategory: 'source_channel', dictCategoryName: '来源渠道', dictCode: 'CHANNEL_001', sortOrder: 1, isDefault: true, status: '启用', updateTime: '2023-10-01 08:00:00', description: '基层网格人员实地巡查采集上报' },
      { id: 'd302', name: '全网自动化爬虫捕获', dictCategory: 'source_channel', dictCategoryName: '来源渠道', dictCode: 'CHANNEL_002', sortOrder: 2, isDefault: false, status: '启用', updateTime: '2023-10-05 11:30:00', description: '舆情监测系统自动预警推送' },
      { id: 'd303', name: '12345热线协同转办', dictCategory: 'source_channel', dictCategoryName: '来源渠道', dictCode: 'CHANNEL_003', sortOrder: 3, isDefault: false, status: '启用', updateTime: '2023-10-12 16:20:00', description: '市民热线平台跨部门流转单据' },

      { id: 'd401', name: '特急 (15分钟内首报)', dictCategory: 'urgency_level', dictCategoryName: '紧急程度', dictCode: 'URGENT_001', sortOrder: 1, isDefault: true, status: '启用', updateTime: '2023-10-01 08:00:00', description: '涉及重大安全风险或突发重大事件' },
      { id: 'd402', name: '加急 (1小时内处置)', dictCategory: 'urgency_level', dictCategoryName: '紧急程度', dictCode: 'URGENT_002', sortOrder: 2, isDefault: false, status: '启用', updateTime: '2023-10-01 08:00:00', description: '热点舆情快速发酵期需要跟进' },
      { id: 'd403', name: '常规 (24小时内流转)', dictCategory: 'urgency_level', dictCategoryName: '紧急程度', dictCode: 'URGENT_003', sortOrder: 3, isDefault: false, status: '启用', updateTime: '2023-10-01 08:00:00', description: '日常普通报送信息' }
    ],
    evaluation_rule: [
      {
        id: '401',
        name: '人员考核配置',
        isDefault: true,
        status: '启用',
        updateTime: '2023-10-10 16:00:00',
        description: '用于配置人员月度目标上报量和数量、质量评分权重，考核页面按周期自动计算人员得分、等级和排名。',
        evalDimension: 'person',
        evalTarget: 'person',
        ...buildTargetsFromDay(1),
        customTargetPeriods: [],
        targetValue: 5,
        enabledPeriods: ['day', 'week', 'month', 'quarter', 'year'],
        fixedFormula: '最终得分 = Σ（各启用统计指标按分段规则折算后的得分）',
        parameterDescription: '目标值可按日设置，系统自动汇总周、月、季度和年度目标；统计指标的计算方式沿用统计指标库。',
        evalTotalScore: 100,
        evalMetricRules: getDefaultEvaluationMetricRules('person'),
        evalGrades: defaultEvaluationGrades
      },
      {
        id: '402',
        name: '机构考核配置',
        isDefault: true,
        status: '启用',
        updateTime: '2023-10-18 10:30:00',
        description: '用于配置机构人均目标、覆盖率目标和数量、质量、覆盖评分权重，考核页面自动计算机构综合得分。',
        evalDimension: 'org',
        evalTarget: 'org',
        ...buildTargetsFromDay(1),
        customTargetPeriods: [],
        targetValue: 5,
        coverageTarget: 80,
        enabledPeriods: ['day', 'week', 'month', 'quarter', 'year'],
        fixedFormula: '最终得分 = Σ（各启用统计指标按分段规则折算后的得分）',
        parameterDescription: '目标值可按日设置，系统自动汇总周、月、季度和年度目标；统计指标的计算方式沿用统计指标库。',
        evalTotalScore: 100,
        evalMetricRules: getDefaultEvaluationMetricRules('org'),
        evalGrades: defaultEvaluationGrades
      },
      {
        id: '403',
        name: '大分类考核配置',
        isDefault: true,
        status: '启用',
        updateTime: '2023-11-01 15:20:00',
        description: '用于配置每个信息大分类的月度目标上报量和数量、质量评分权重，考核页面按分类自动计算达标情况。',
        evalDimension: 'category',
        evalTarget: 'category',
        ...buildTargetsFromDay(1),
        customTargetPeriods: [],
        targetValue: 5,
        enabledPeriods: ['day', 'week', 'month', 'quarter', 'year'],
        fixedFormula: '最终得分 = Σ（各启用统计指标按分段规则折算后的得分）',
        parameterDescription: '目标值可按日设置，系统自动汇总周、月、季度和年度目标；统计指标的计算方式沿用统计指标库。',
        evalTotalScore: 100,
        evalMetricRules: getDefaultEvaluationMetricRules('category'),
        evalGrades: defaultEvaluationGrades
      }
    ],
    stats_metric: [
      { id: '501', name: '速报上报总量', displayName: '速报上报总量', metricCategory: 'scale', calcType: 'count', unit: '件', formulaText: '统计所有已提交的速报记录总数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量平台整体报送规模的基础指标' },
      { id: '531', name: '采纳通过数', displayName: '采纳通过数', metricCategory: 'quality', calcType: 'count', unit: '件', formulaText: '统计审核通过且被采纳的报送记录数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量有效报送被采纳的数量' },
      { id: '502', name: '今日新增上报', displayName: '今日新增上报', metricCategory: 'scale', calcType: 'count', unit: '件', formulaText: '统计当天新增提交的速报记录数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于观察实时上报活跃度' },
      { id: '503', name: '审核总量', displayName: '审核总量', metricCategory: 'scale', calcType: 'count', unit: '件', formulaText: '统计已进入审核流程的报送记录数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量审核工作规模的基础指标' },
      { id: '504', name: '负面舆情转办数', displayName: '负面舆情转办数', metricCategory: 'scale', calcType: 'count', unit: '件', formulaText: '统计被判定为负面舆情并进入转办流程的记录数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '反映风险事项转办规模' },
      { id: '505', name: '审核通过率', displayName: '审核通过率', metricCategory: 'quality', calcType: 'rate', unit: '%', formulaText: '审核通过数 ÷ 审核总数 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量报送内容审核质量与合规程度' },
      { id: '506', name: '驳回率', displayName: '驳回率', metricCategory: 'quality', calcType: 'rate', unit: '%', formulaText: '审核驳回数 ÷ 审核总数 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '反映低质量或不合规报送占比' },
      { id: '507', name: '采纳转化率', displayName: '采纳转化率', metricCategory: 'quality', calcType: 'rate', unit: '%', formulaText: '被采纳件数 ÷ 审核通过数 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '反映有效报送被处置或采用的转化能力' },
      { id: '508', name: '重复上报率', displayName: '重复上报率', metricCategory: 'quality', calcType: 'rate', unit: '%', formulaText: '重复上报件数 ÷ 上报总量 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于识别重复线索和协同去重压力' },
      { id: '509', name: '信息要素完整率', displayName: '信息要素完整率', metricCategory: 'quality', calcType: 'rate', unit: '%', formulaText: '要素完整报送数 ÷ 上报总量 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量报送内容是否包含时间、地点、主体、证据等关键要素' },
      { id: '510', name: '平均审核耗时', displayName: '平均审核耗时', metricCategory: 'efficiency', calcType: 'average', unit: '分钟', formulaText: '审核总耗时 ÷ 审核件数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量从提交到完成审核的平均响应速度' },
      { id: '511', name: '首审平均耗时', displayName: '首审平均耗时', metricCategory: 'efficiency', calcType: 'average', unit: '分钟', formulaText: '首审环节总耗时 ÷ 首审件数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量初审环节响应效率' },
      { id: '512', name: '转办平均耗时', displayName: '转办平均耗时', metricCategory: 'efficiency', calcType: 'average', unit: '分钟', formulaText: '转办处理总耗时 ÷ 转办件数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量转办派发和处理效率' },
      { id: '513', name: '超时处置率', displayName: '超时处置率', metricCategory: 'efficiency', calcType: 'rate', unit: '%', formulaText: '超时处置件数 ÷ 应处置件数 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '反映时限管控风险' },
      { id: '514', name: '负面舆情已办结数', displayName: '负面舆情已办结数', metricCategory: 'closure', calcType: 'count', unit: '件', formulaText: '统计负面舆情转办中已完成办结的记录数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量风险处置闭环成果' },
      { id: '515', name: '按时办结率', displayName: '按时办结率', metricCategory: 'closure', calcType: 'rate', unit: '%', formulaText: '按时办结数 ÷ 应办结数 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量闭环处置是否满足时限要求' },
      { id: '516', name: '待办转办数', displayName: '待办转办数', metricCategory: 'closure', calcType: 'count', unit: '件', formulaText: '统计仍处于待处理状态的转办记录数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '反映当前处置压力' },
      { id: '517', name: '高风险待处置数', displayName: '高风险待处置数', metricCategory: 'closure', calcType: 'count', unit: '件', formulaText: '统计风险等级较高且尚未办结的事件数量', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于突出当前需要优先关注的风险事项' },
      { id: '518', name: '子机构总数', displayName: '子机构总数', metricCategory: 'coverage', calcType: 'count', unit: '个', formulaText: '统计当前机构树中的子机构节点总数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '平台组织覆盖规模指标' },
      { id: '519', name: '平台人员总数', displayName: '平台人员总数', metricCategory: 'coverage', calcType: 'count', unit: '人', formulaText: '统计平台在册人员账号总数', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '平台人员覆盖规模指标' },
      { id: '520', name: '活跃机构数', displayName: '活跃机构数', metricCategory: 'coverage', calcType: 'count', unit: '个', formulaText: '统计周期内存在上报或审核行为的机构数量', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量机构参与活跃度' },
      { id: '521', name: '人员参与率', displayName: '人员参与率', metricCategory: 'coverage', calcType: 'rate', unit: '%', formulaText: '活跃人员数 ÷ 在册人员总数 × 100%', supportsDerived: true, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '衡量人员参与覆盖程度' },
      { id: '522', name: '上报趋势', displayName: '上报趋势', metricCategory: 'trend', calcType: 'trend', unit: '件', formulaText: '按时间序列聚合上报数量形成趋势', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于趋势图展示上报变化' },
      { id: '523', name: '审核通过趋势', displayName: '审核通过趋势', metricCategory: 'trend', calcType: 'trend', unit: '件', formulaText: '按时间序列聚合审核通过数量形成趋势', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于观察审核通过变化趋势' },
      { id: '524', name: '负面舆情趋势', displayName: '负面舆情趋势', metricCategory: 'trend', calcType: 'trend', unit: '件', formulaText: '按时间序列聚合负面舆情转办数量形成趋势', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于观察负面事件发展变化' },
      { id: '525', name: '舆情分类分布', displayName: '舆情分类分布', metricCategory: 'distribution', calcType: 'distribution', unit: '件/%', formulaText: '按舆情分类聚合数量并计算占比', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于展示不同舆情分类构成' },
      { id: '526', name: '来源渠道分布', displayName: '来源渠道分布', metricCategory: 'distribution', calcType: 'distribution', unit: '件/%', formulaText: '按来源渠道聚合数量并计算占比', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于分析不同来源渠道贡献' },
      { id: '527', name: '审核状态分布', displayName: '审核状态分布', metricCategory: 'distribution', calcType: 'distribution', unit: '件/%', formulaText: '按待审、通过、驳回等审核状态聚合数量并计算占比', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于分析审核结构和处理阶段' },
      { id: '528', name: '机构上报排行', displayName: '机构上报排行', metricCategory: 'ranking', calcType: 'ranking', unit: '名次/件', formulaText: '按机构上报总量从高到低排序', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于展示机构报送绩效排名' },
      { id: '529', name: '人员报送排行', displayName: '人员报送排行', metricCategory: 'ranking', calcType: 'ranking', unit: '名次/件', formulaText: '按人员上报总量从高到低排序', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于展示人员报送活跃排名' },
      { id: '530', name: '响应效率排行', displayName: '响应效率排行', metricCategory: 'ranking', calcType: 'ranking', unit: '名次/分钟', formulaText: '按平均响应耗时从低到高排序', supportsDerived: false, period: 'custom', pages: [], isDefault: true, status: '启用', updateTime: '2023-10-01 00:00:00', description: '用于展示机构或人员处置效率排名' }
    ],
    audit_flow: [
      {
        id: '601',
        name: '逐级审核流程（组织树自适应）',
        isDefault: true,
        status: '启用',
        updateTime: '2023-10-05 10:00:00',
        description: '本级机构提报后沿组织树逐级向上传递审核，最终由总机构终审并评分。管理员无需配置上1级、上2级、上3级，系统根据实际组织树动态解析并自动自适应任意组织深度。',
        relatedTemplateId: 'all_report_templates',
        relatedTemplateName: '全部报送模板通用',
        templateApplyMode: 'all_report_templates',
        auditFlowMode: 'step_by_step',
        flowMode: 'adaptive',
        flowDepth: 3,
        flowLevelDirection: 'up',
        orgApplyMode: 'all_orgs',
        ownerMissingStrategy: 'skip_to_next',
        auditNodes: [
          { id: 'an0', nodeName: '上报人', approverRole: '上报功能人员暂无限制', rejectStrategy: 'return_submitter', timeLimitMinutes: 10, dynamicMechanism: '上报功能人员暂无限制', isSubmitStage: true, enableTimeout: false },
          { id: 'an2', nodeName: '外部组织逐级审核', approverRole: '审核员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 30, dynamicMechanism: '自上报机构逐级向上审核' },
          { id: 'an3', nodeName: '总机构终审并评分', approverRole: '总机构管理员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 60, dynamicMechanism: '固定总机构管理员终审+评分', isUnifiedFinalNode: true }
        ],
        orgSettings: [
          { orgId: 'org1', orgName: '市委宣传部', enabled: true },
          { orgId: 'org2', orgName: '市公安局网安支队', enabled: true },
          { orgId: 'org3', orgName: '市应急管理局', enabled: true },
          { orgId: 'org4', orgName: '区县级网信中心', enabled: true },
          { orgId: 'org5', orgName: '市场监督管理局', enabled: true }
        ]
      },
      {
        id: '602',
        name: '最多3级快速审核流程',
        isDefault: false,
        status: '启用',
        updateTime: '2023-11-04 17:30:00',
        description: '最多经过3个中间机构审核后直达总机构终审并评分。注意：这是“最多”，不是“必须”。组织实际不足3级时按实际存在机构审核，不报错、不卡单、不强制补齐。',
        relatedTemplateId: '3',
        relatedTemplateName: '突发事件快速上报',
        templateApplyMode: 'single_template',
        auditFlowMode: 'max_n_steps',
        flowMode: 'max_n',
        maxIntermediateNodes: 3,
        flowDepth: 3,
        flowLevelDirection: 'up',
        orgApplyMode: 'all_orgs',
        ownerMissingStrategy: 'skip_to_next',
        auditNodes: [
          { id: 'an200', nodeName: '上报人', approverRole: '上报功能人员暂无限制', rejectStrategy: 'return_submitter', timeLimitMinutes: 10, dynamicMechanism: '上报功能人员暂无限制', isSubmitStage: true, enableTimeout: false },
          { id: 'an202', nodeName: '外部组织流转', approverRole: '审核员', assigneeSource: 'role', rejectStrategy: 'return_previous', timeLimitMinutes: 20, dynamicMechanism: '含本级初审，从上报机构向上最多经过设定级数，超出直达总机构' },
          { id: 'an203', nodeName: '总机构终审并评分', approverRole: '总机构管理员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 60, dynamicMechanism: '固定总机构管理员终审+评分', isUnifiedFinalNode: true }
        ],
        orgSettings: [
          { orgId: 'org1', orgName: '市委宣传部', enabled: true },
          { orgId: 'org2', orgName: '市公安局网安支队', enabled: true },
          { orgId: 'org3', orgName: '市应急管理局', enabled: true },
          { orgId: 'org4', orgName: '区县级网信中心', enabled: true },
          { orgId: 'org5', orgName: '市场监督管理局', enabled: true }
        ]
      },
      {
        id: '603',
        name: '直达总机构审核通道',
        isDefault: false,
        status: '启用',
        updateTime: '2023-11-08 09:15:00',
        description: '适用于无需基层/中间机构审核的业务。上报人提报后直接流转至总机构管理员，进行终审并评分。',
        relatedTemplateId: '1',
        relatedTemplateName: '标准图文报送模板',
        templateApplyMode: 'single_template',
        auditFlowMode: 'direct_headquarters',
        flowMode: 'direct',
        flowDepth: 2,
        orgApplyMode: 'all_orgs',
        ownerMissingStrategy: 'skip_to_next',
        auditNodes: [
          { id: 'an301', nodeName: '上报', approverRole: '上报功能人员暂无限制', rejectStrategy: 'return_submitter', timeLimitMinutes: 10, dynamicMechanism: '上报功能人员暂无限制', isSubmitStage: true, enableTimeout: false },
          { id: 'an302', nodeName: '总机构终审并评分', approverRole: '总机构管理员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 60, dynamicMechanism: '总机构直审并打分一体化', isUnifiedFinalNode: true }
        ],
        orgSettings: [
          { orgId: 'org1', orgName: '市委宣传部', enabled: true },
          { orgId: 'org2', orgName: '市公安局网安支队', enabled: true }
        ]
      }
    ],
    value_added: [
      {
        id: 'va_1',
        name: '批量审核',
        dictCategoryName: '增值业务',
        dictCode: 'VA_BATCH_AUDIT',
        status: '启用',
        activatedStatus: '已开通',
        updateTime: '2023-11-10 10:00:00',
        description: '支持批量勾选多条报送线索与事项目录、快捷批量审核通过、批量驳回与一键签发转办，大幅提升处置效率',
        isDefault: true
      },
      {
        id: 'va_dup',
        name: '首发查重',
        dictCategoryName: '增值业务',
        dictCode: 'VA_FIRST_DUPLICATE_IDENTIFY',
        status: '启用',
        activatedStatus: '已开通',
        updateTime: '2023-11-10 10:00:00',
        description: '通过抓取报送链接的文章原文比对判断内容是否重复，并结合提交时间线智能判定首发，避免多头报送与重复审核计分。',
        isDefault: true
      },
      {
        id: 'va_3',
        name: '指令流转',
        dictCategoryName: '增值业务',
        dictCode: 'VA_INSTRUCTION_FLOW',
        status: '启用',
        activatedStatus: '已开通',
        updateTime: '2023-11-10 10:00:00',
        description: '跨部门与下级节点指令下发、时限催办、督查跟进、反馈回复与闭环归档全流程协作引擎',
        isDefault: true
      },
      {
        id: 'va_4',
        name: '系统公告',
        dictCategoryName: '增值业务',
        dictCode: 'VA_SYSTEM_ANNOUNCEMENT',
        status: '启用',
        activatedStatus: '已开通',
        updateTime: '2023-11-10 10:00:00',
        description: '支撑全网节点重大通知广播、突发风险预警弹窗强提醒及全局公告消息穿透推送',
        isDefault: true
      },
      {
        id: 'va_6',
        name: '外部审核',
        dictCategoryName: '增值业务',
        dictCode: 'VA_EXTERNAL_CONTACT_AUDIT',
        status: '启用',
        activatedStatus: '已开通',
        updateTime: '2023-11-10 10:00:00',
        description: '针对外部联系人的注册激活、资料变更与组织节点调整进行审核把关，支持通过 / 驳回与审核留痕，保障外部协作人员身份真实可控',
        isDefault: true
      },
      {
        id: 'va_7',
        name: '文本提取',
        dictCategoryName: '增值业务',
        dictCode: 'VA_AI_TEXT_EXTRACT',
        status: '启用',
        activatedStatus: '已开通',
        linkPackageEnabled: true,
        updateTime: '2026-11-25 10:00:00',
        description:
          '从链接正文中抽取相关字段，并自动回填至报送表单，提升结构化录入效率。',
        isDefault: true
      },
      {
        id: 'va_8',
        name: '图片OCR提取',
        dictCategoryName: '增值业务',
        dictCode: 'VA_OCR_RECOGNIZE',
        status: '停用',
        activatedStatus: '未开通',
        linkPackageEnabled: false,
        updateTime: '2026-11-25 10:00:00',
        description:
          '在文本提取基础上，叠加图片 OCR 识别，将视觉素材转成可编辑文本并辅助回填报送表单；',
        isDefault: true
      },
      {
        id: 'va_9',
        name: '多模态提取',
        dictCategoryName: '增值业务',
        dictCode: 'VA_AI_MULTIMODAL_DEEP',
        status: '停用',
        activatedStatus: '未开通',
        linkPackageEnabled: false,
        updateTime: '2026-11-25 10:00:00',
        description:
          '在文本提取与 OCR 之上，叠加多模态提取，对图文、视频等复杂素材做深度结构化解析并回填关键字段。适用于需解析外链、富媒体与视频的深度报送场景。',
        isDefault: true
      }
    ]
  });

  // 与应用端联动：开通态 + 全局增值名称/描述（同域 storage + 跨端口 cookie）
  React.useEffect(() => {
    const isExternalVa = (item?: ConfigModuleItem | null) =>
      !!item &&
      ((item.name || '').includes('外部审核') || item.dictCode === 'VA_EXTERNAL_CONTACT_AUDIT');
    const isVipFlowMode = (mode?: AuditFlowMode | string) =>
      mode === 'step_by_step' || mode === 'max_n_steps';

    const syncFromMt = () => {
      const orgName = readCurrentOrgName();
      setDataStore((prev) => {
        const prevList = prev.value_added || [];
        const aligned = alignAiValueAddedList(prevList);
        const withCatalog = alignAiValueAddedList(applyValueAddedCatalog(aligned));
        const nextList = applyValueAddedProvision(withCatalog, orgName);
        const unchanged =
          prevList.length === nextList.length &&
          isValueAddedCatalogApplied(prevList, nextList) &&
          prevList.every(
            (item, idx) =>
              item.status === nextList[idx]?.status &&
              item.activatedStatus === nextList[idx]?.activatedStatus &&
              item.linkPackageEnabled === nextList[idx]?.linkPackageEnabled
          );

        const wasExternalProvisioned = prevList.some(
          (item) => isExternalVa(item) && item.activatedStatus === '已开通'
        );
        const nowExternalProvisioned = nextList.some(
          (item) => isExternalVa(item) && item.activatedStatus === '已开通'
        );

        if (unchanged && !(wasExternalProvisioned && !nowExternalProvisioned)) return prev;

        let next: Record<string, ConfigModuleItem[]> = { ...prev, value_added: nextList };
        if (wasExternalProvisioned && !nowExternalProvisioned) {
          const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
          const vipFlows = (next.audit_flow || []).filter((flow) => {
            const mode =
              flow.auditFlowMode ||
              (flow.name.includes('最多')
                ? 'max_n_steps'
                : flow.name.includes('直达') || flow.name.includes('总机构')
                  ? 'direct_headquarters'
                  : 'step_by_step');
            return isVipFlowMode(mode);
          });
          const vipFlowIds = new Set(vipFlows.map((f) => f.id));
          next = {
            ...next,
            audit_flow: (next.audit_flow || []).map((flow) =>
              vipFlowIds.has(flow.id) && flow.status === '启用'
                ? { ...flow, status: '停用' as const, updateTime: nowStr }
                : flow
            ),
            report_template: (next.report_template || []).map((tpl) => {
              if ((tpl.templateType || '报送') !== '报送' || tpl.status !== '启用') return tpl;
              const boundById = !!tpl.relatedFlowId && vipFlowIds.has(tpl.relatedFlowId);
              const boundByFlowApply = vipFlows.some((flow) => {
                const applyAll =
                  flow.templateApplyMode === 'all_report_templates' ||
                  flow.relatedTemplateId === 'all_report_templates';
                return applyAll || flow.relatedTemplateId === tpl.id;
              });
              if (!boundById && !boundByFlowApply) return tpl;
              return { ...tpl, status: '停用' as const, isQuickReportTemplate: false, updateTime: nowStr };
            })
          };
        }
        return next;
      });
    };
    syncFromMt();
    const onStorage = (event: StorageEvent) => {
      if (
        event.key &&
        event.key !== VALUE_ADDED_PROVISION_STORAGE_KEY &&
        event.key !== VALUE_ADDED_CATALOG_STORAGE_KEY
      ) {
        return;
      }
      syncFromMt();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(VALUE_ADDED_PROVISION_EVENT, syncFromMt as EventListener);
    window.addEventListener(VALUE_ADDED_CATALOG_EVENT, syncFromMt as EventListener);
    window.addEventListener('focus', syncFromMt);
    document.addEventListener('visibilitychange', syncFromMt);
    const timer = window.setInterval(syncFromMt, 2000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(VALUE_ADDED_PROVISION_EVENT, syncFromMt as EventListener);
      window.removeEventListener(VALUE_ADDED_CATALOG_EVENT, syncFromMt as EventListener);
      window.removeEventListener('focus', syncFromMt);
      document.removeEventListener('visibilitychange', syncFromMt);
      window.clearInterval(timer);
    };
  }, []);

  // 把增值业务启禁态发布给审核转办等跨页面能力读取
  React.useEffect(() => {
    publishValueAddedClientStatus(dataStore.value_added || []);
  }, [dataStore.value_added]);

  const [searchQuery, setSearchQuery] = useState('');
  const [templateTypeFilter] = useState<'报送' | '激活'>('报送');  const [auditFlowModeFilter, setAuditFlowModeFilter] = useState<'all' | 'step_by_step' | 'direct_headquarters' | 'max_n_steps'>('all');
  const [auditScoreStatusFilter, setAuditScoreStatusFilter] = useState<'all' | 'active' | 'backup'>('all');
  const [metricNameInput, setMetricNameInput] = useState('');
  const [metricNameQuery, setMetricNameQuery] = useState('');
  const [metricBindings, setMetricBindings] = useState<MetricDisplayBinding[]>(() => getDefaultMetricBindings());
  const [configToastMessage, setConfigToastMessage] = useState<string | null>(null);
  const configToastTimerRef = useRef<number | null>(null);

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  /** 从模板「其他业务配置」快捷新增时，弹窗模块与当前左侧模块解耦，避免跳转 */
  const [modalModuleOverride, setModalModuleOverride] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<ConfigModuleItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formTemplateType, setFormTemplateType] = useState<'报送' | '激活'>('报送');
  const [formDesc, setFormDesc] = useState('');
  const [formFields, setFormFields] = useState<TemplateField[]>([]);
  const [modalActiveTab, setModalActiveTab] = useState<'build' | 'preview'>('build');
  const [previewDevice, setPreviewDevice] = useState<'h5' | 'pc'>(() => {
    try {
      return localStorage.getItem('v8_template_preview_device') === 'pc' ? 'pc' : 'h5';
    } catch {
      return 'h5';
    }
  });
  const [draggingFieldIndex, setDraggingFieldIndex] = useState<number | null>(null);
  const [fieldAddNotice, setFieldAddNotice] = useState('');
  const [globalTemplatePickerOpen, setGlobalTemplatePickerOpen] = useState(false);
  const [draftGlobalTemplateId, setDraftGlobalTemplateId] = useState<string | null>(null);
  const latestFieldRef = useRef<HTMLDivElement | null>(null);
  const [previewValues, setPreviewValues] = useState<Record<string, string>>({});

  // Audit Score Rule Modal States
  const [formTotalScore, setFormTotalScore] = useState<number>(100);
  const [formLevelCount, setFormLevelCount] = useState<number>(5);
  const [formScoreLevels, setFormScoreLevels] = useState<ScoreLevel[]>([]);
  const [formScoreStatus, setFormScoreStatus] = useState<'启用' | '停用'>('停用');
  const [formRelatedTemplateId, setFormRelatedTemplateId] = useState<string>('');
  const [formTemplateApplyMode, setFormTemplateApplyMode] = useState<AuditTemplateApplyMode>('single_template');

  // Audit Flow / Hierarchy Modal States
  const [formFlowDepth, setFormFlowDepth] = useState<number>(2);
  const [formAuditNodes, setFormAuditNodes] = useState<AuditNode[]>([]);
  const [selectedAuditNodeId, setSelectedAuditNodeId] = useState<string | null>(null);
  const [formOrgApplyMode, setFormOrgApplyMode] = useState<'all_orgs' | 'specific_orgs'>('all_orgs');
  const [formOrgSettings, setFormOrgSettings] = useState<OrgScopeSetting[]>([]);
  const [formOwnerMissingStrategy, setFormOwnerMissingStrategy] = useState<AuditOwnerMissingStrategy>('skip_to_next');
  const [formOwnerMissingFallbackRole, setFormOwnerMissingFallbackRole] = useState<string>('机构管理员');
  const [formOwnerMissingFallbackUserName, setFormOwnerMissingFallbackUserName] = useState<string>('');
  const [orgPickerSearch, setOrgPickerSearch] = useState<string>('');
  const [isOrgPickerOpen, setIsOrgPickerOpen] = useState(false);
  const [orgPickerRootId, setOrgPickerRootId] = useState<string>('root_city');
  const [orgPickerGroupId, setOrgPickerGroupId] = useState<string>('city_units');
  const [orgPickerPosition, setOrgPickerPosition] = useState({ top: 0, left: 0 });
  const orgPickerAnchorRef = useRef<HTMLDivElement | null>(null);
  const orgPickerPanelRef = useRef<HTMLDivElement | null>(null);
  const [newCustomOrgName, setNewCustomOrgName] = useState<string>('');
  const [externalPersonPickerOrgId, setExternalPersonPickerOrgId] = useState<string | null>(null);
  const [isExternalPersonPickerOpen, setIsExternalPersonPickerOpen] = useState(false);
  const externalPersonPickerRef = useRef<HTMLDivElement | null>(null);
  const [isRolePickerOpen, setIsRolePickerOpen] = useState(false);
  const rolePickerRef = useRef<HTMLDivElement | null>(null);
  type AuditFlowModeDraft = {
    nodes: AuditNode[];
    selectedId: string | null;
    depth: number;
    direction?: 'up' | 'down';
  };
  const flowModeDraftsRef = useRef<Partial<Record<AuditFlowMode, AuditFlowModeDraft>>>({});
  const auditFlowBaselineRef = useRef<string | null>(null);

  // Audit Flow Hierarchy Enhanced States
  const [formAuditFlowMode, setFormAuditFlowMode] = useState<AuditFlowMode>('step_by_step');
  const [formFlowLevelDirection, setFormFlowLevelDirection] = useState<'up' | 'down'>('up');
  const [formMaxIntermediateNodes, setFormMaxIntermediateNodes] = useState<number>(3);
  const [formSimulatorScenario, setFormSimulatorScenario] = useState<'depth_5' | 'depth_3' | 'depth_2'>('depth_5');
  const [detailSimulatorScenario, setDetailSimulatorScenario] = useState<'depth_5' | 'depth_3' | 'depth_2'>('depth_5');
  const [simFinalScore, setSimFinalScore] = useState<number>(5);
  const [simFinalRemark, setSimFinalRemark] = useState<string>('经综合研判，该舆情线索要素完整真实，现场处置核实属实，符合首发入库标准，同意终审通过并赋分。');
  const [simResultStatus, setSimResultStatus] = useState<'idle' | 'approved' | 'rejected'>('idle');

  // Evaluation Rule Modal States
  const [formEvalDimension, setFormEvalDimension] = useState<'category' | 'org' | 'person' | 'comprehensive'>('category');
  const [formIndicators, setFormIndicators] = useState<EvaluationIndicator[]>([]);
  const [formEvalTarget, setFormEvalTarget] = useState<EvaluationTarget>('person');
  const [formCoverageTarget, setFormCoverageTarget] = useState<number>(80);
  const [formEnabledPeriods, setFormEnabledPeriods] = useState<EvaluationPeriod[]>(['month', 'quarter', 'year']);
  const [formTargetDay, setFormTargetDay] = useState<number>(1);
  const [formTargetWeek, setFormTargetWeek] = useState<number>(7);
  const [formTargetMonth, setFormTargetMonth] = useState<number>(30);
  const [formTargetQuarter, setFormTargetQuarter] = useState<number>(90);
  const [formTargetYear, setFormTargetYear] = useState<number>(365);
  const [formCustomTargetPeriods, setFormCustomTargetPeriods] = useState<Array<'week' | 'month' | 'quarter' | 'year'>>([]);
  const [formEvalTotalScore, setFormEvalTotalScore] = useState<number>(100);
  const [formEvalMetricRules, setFormEvalMetricRules] = useState<EvaluationMetricRule[]>([]);
  const [formEvalGrades, setFormEvalGrades] = useState<EvaluationGrade[]>([]);

  // Data Dictionary Maintenance Sub-Category & Form States
  const [dictSubCategoryFilter, setDictSubCategoryFilter] = useState<string>('reject_reason');
  const [formDictCategory, setFormDictCategory] = useState<string>('reject_reason');
  const [formDictCategoryName, setFormDictCategoryName] = useState<string>('拒绝理由');
  const [formDictCode, setFormDictCode] = useState<string>('');
  const [formSortOrder, setFormSortOrder] = useState<number>(1);
  // Stats metric module states
  const [metricModalOpen, setMetricModalOpen] = useState(false);
  const [metricEditingItem, setMetricEditingItem] = useState<ConfigModuleItem | null>(null);
  const [metricName, setMetricName] = useState('');
  const [metricDisplayName, setMetricDisplayName] = useState('');
  const [metricCalcType, setMetricCalcType] = useState<MetricCalcType>('count');
  const [metricUnit, setMetricUnit] = useState('件');
  const [metricPeriod, setMetricPeriod] = useState<MetricRule['period']>('today');
  const [metricPages, setMetricPages] = useState<MetricDisplayPage[]>(['home_kpi']);
  const [metricDesc, setMetricDesc] = useState('');
  const [restoreTargetPage, setRestoreTargetPage] = useState<'home_kpi' | 'stats_kpi' | 'trend_chart' | 'ranking_panel' | 'distribution_panel' | 'all'>('home_kpi');
  const [metricCategoryFilter, setMetricCategoryFilter] = useState<MetricCategory | 'all'>('all');
  const [metricCategoryInput, setMetricCategoryInput] = useState<MetricCategory | 'all'>('all');
  const [selectedMetricId, setSelectedMetricId] = useState<string | null>(null);
  const [hoveredMetricId, setHoveredMetricId] = useState<string | null>(null);
  const [selectedAuditFlowId, setSelectedAuditFlowId] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [isTemplateDetailPageOpen, setIsTemplateDetailPageOpen] = useState(false);
  const [templateDetailMode, setTemplateDetailMode] = useState<'create' | 'edit' | 'view'>('create');
  /** 未设置快捷上报时的提示条；每次进入模板配置模块重置，支持手动关闭 */
  const [quickReportTipDismissed, setQuickReportTipDismissed] = useState(false);

  useEffect(() => {
    if (activeModule === 'report_template') {
      setQuickReportTipDismissed(false);
    }
  }, [activeModule]);

  // Desktop 3-column widths for template workbench (mouse-draggable, synced with MT)
  const [leftColWidth, setLeftColWidth] = useState(() => readStoredColumnWidths().left);
  const [rightColWidth, setRightColWidth] = useState(() => readStoredColumnWidths().right);
  const [resizingSide, setResizingSide] = useState<'left' | 'right' | null>(null);
  const workbenchRef = useRef<HTMLDivElement | null>(null);
  const leftColWidthRef = useRef(leftColWidth);
  const rightColWidthRef = useRef(rightColWidth);

  useEffect(() => {
    leftColWidthRef.current = leftColWidth;
  }, [leftColWidth]);

  useEffect(() => {
    rightColWidthRef.current = rightColWidth;
  }, [rightColWidth]);

  useEffect(() => {
    try {
      localStorage.setItem(
        COLUMN_WIDTH_STORAGE_KEY,
        JSON.stringify({ left: leftColWidth, right: rightColWidth })
      );
    } catch {
      // ignore storage failures
    }
  }, [leftColWidth, rightColWidth]);

  useEffect(() => {
    if (!resizingSide) return;

    const handlePointerMove = (event: PointerEvent) => {
      const container = workbenchRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;

      if (resizingSide === 'left') {
        const maxLeft = Math.min(
          LEFT_COL_MAX,
          rect.width - rightColWidthRef.current - CENTER_COL_MIN - 16
        );
        setLeftColWidth(clampColumnWidth(x, LEFT_COL_MIN, Math.max(LEFT_COL_MIN, maxLeft)));
        return;
      }

      const fromRight = rect.width - x;
      const maxRight = Math.min(
        RIGHT_COL_MAX,
        rect.width - leftColWidthRef.current - CENTER_COL_MIN - 16
      );
      setRightColWidth(clampColumnWidth(fromRight, RIGHT_COL_MIN, Math.max(RIGHT_COL_MIN, maxRight)));
    };

    const stopResize = () => setResizingSide(null);

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);
    };
  }, [resizingSide]);

  useEffect(() => {
    if (!fieldAddNotice) return;
    latestFieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const timer = window.setTimeout(() => setFieldAddNotice(''), 1800);
    return () => window.clearTimeout(timer);
  }, [fieldAddNotice, formFields.length]);

  const showConfigToast = (message: string) => {
    if (configToastTimerRef.current) {
      window.clearTimeout(configToastTimerRef.current);
    }
    setConfigToastMessage(message);
    configToastTimerRef.current = window.setTimeout(() => {
      setConfigToastMessage(null);
      configToastTimerRef.current = null;
    }, 3000);
  };


  const metricPageOptions: Array<{ id: MetricDisplayPage; label: string; description: string }> = [
    { id: 'home_kpi', label: '首页核心指标', description: '首页顶部 7 大核心数据卡片' },
    { id: 'stats_kpi', label: '统计管理KPI', description: '统计管理大屏顶部 KPI 卡片' },
    { id: 'trend_chart', label: '趋势图指标', description: '上报趋势与通过趋势图表' },
    { id: 'ranking_panel', label: '排行面板指标', description: '机构、人员、区域排行表' },
    { id: 'distribution_panel', label: '分布面板指标', description: '分类、区域、来源渠道分布' }
  ];

  const metricCalcOptions: Array<{ id: MetricCalcType; label: string; description: string; unit: string }> = [
    { id: 'count', label: '计数统计', description: '按上报件数、机构数、人员数等总量汇总', unit: '件' },
    { id: 'rate', label: '比率统计', description: '通过数 / 总审核数、办结数 / 转办数等比例', unit: '%' },
    { id: 'average', label: '均值统计', description: '总耗时 / 审核件数等平均值', unit: '分钟' },
    { id: 'trend', label: '趋势统计', description: '当前周期与历史周期形成时间序列', unit: '件' },
    { id: 'ranking', label: '排名统计', description: '按机构、区域、人员排序输出 Top 列表', unit: '名次' },
    { id: 'distribution', label: '分布统计', description: '按分类、区域、渠道切分占比', unit: '%' }
  ];

  const metricCategoryOptions: Array<{ id: MetricCategory; label: string }> = [
    { id: 'scale', label: '规模类' },
    { id: 'quality', label: '质量类' },
    { id: 'efficiency', label: '效率类' },
    { id: 'closure', label: '处置闭环类' },
    { id: 'coverage', label: '覆盖参与类' },
    { id: 'trend', label: '趋势类' },
    { id: 'distribution', label: '分布类' },
    { id: 'ranking', label: '排行类' }
  ];

  const dictCategoryOptions = [
    {
      id: 'reject_reason',
      label: '拒绝理由',
      fullLabel: '审核驳回理由',
      codePrefix: 'REJECT_',
      tone: 'rose',
      description: '审核驳回时给审核人员快速选择，并同步给上报人作为退回原因。'
    },
    {
      id: 'info_category',
      label: '公告分类',
      fullLabel: '公告分类',
      codePrefix: 'NOTICE_',
      tone: 'purple',
      description: '发布公告时选择所属分类，便于公告筛选与统计。'
    },
    {
      id: 'source_channel',
      label: '来源渠道',
      fullLabel: '来源渠道',
      codePrefix: 'CHANNEL_',
      tone: 'blue',
      description: '用于区分线索来源、采集方式和渠道统计。'
    },
    {
      id: 'urgency_level',
      label: '紧急程度',
      fullLabel: '紧急程度',
      codePrefix: 'URGENT_',
      tone: 'amber',
      description: '用于流转优先级、响应要求和处置提醒扩展。'
    }
  ];
  const dictCategoryTabOptions = dictCategoryOptions.filter(
    option => option.id !== 'source_channel' && option.id !== 'urgency_level'
  );

  const metricPeriodOptions = [
    { id: 'today', label: '今日' },
    { id: 'week', label: '本周' },
    { id: 'month', label: '本月' },
    { id: 'quarter', label: '本季度' },
    { id: 'year', label: '本年' },
    { id: 'custom', label: '自定义周期' }
  ] as const;

  const evaluationPeriodOptions: Array<{ id: EvaluationPeriod; label: string }> = [
    { id: 'day', label: '日度' },
    { id: 'week', label: '周度' },
    { id: 'month', label: '月度' },
    { id: 'quarter', label: '季度' },
    { id: 'year', label: '年度' }
  ];

  const evaluationTargetPeriodOptions: Array<{ id: 'day' | 'week' | 'month' | 'quarter' | 'year'; label: string; suffix: string }> = [
    { id: 'day', label: '日目标', suffix: '条/日' },
    { id: 'week', label: '周目标', suffix: '条/周' },
    { id: 'month', label: '月目标', suffix: '条/月' },
    { id: 'quarter', label: '季度目标', suffix: '条/季度' },
    { id: 'year', label: '年目标', suffix: '条/年' }
  ];

  const getEvaluationTargetLabel = (target?: EvaluationTarget) => {
    if (target === 'org') return '机构考核';
    if (target === 'category') return '大分类考核';
    return '人员考核';
  };

  const getEvaluationTargetBadge = (target?: EvaluationTarget) => {
    if (target === 'org') return 'bg-blue-50 text-blue-700 border-blue-200';
    if (target === 'category') return 'bg-purple-50 text-purple-700 border-purple-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const getEvaluationTargetName = (target?: EvaluationTarget) => {
    if (target === 'org') return '机构目标上报量';
    if (target === 'category') return '大分类目标上报量';
    return '人员目标上报量';
  };

  const getEvaluationParameterDescription = (target?: EvaluationTarget) => {
    if (target === 'org') {
      return '人均月目标上报量用于衡量机构数量达标；覆盖率目标用于衡量机构成员参与覆盖。';
    }
    if (target === 'category') {
      return '每分类月目标上报量用于衡量分类上报规模；质量分来自该分类下报送审核质量和采纳结果。';
    }
    return '每人每月目标上报量为数量分达标基准；质量分来自审核打分、通过率和采纳情况。';
  };

  const getEvaluationPeriodText = (periods?: EvaluationPeriod[]) => {
    const enabled = periods && periods.length > 0 ? periods : [];
    return enabled.length > 0
      ? evaluationPeriodOptions.filter(option => enabled.includes(option.id)).map(option => option.label).join('、')
      : '未配置';
  };

  const getEvaluationWeightTotal = (item?: Partial<ConfigModuleItem>) => {
    if (item?.evalMetricRules && item.evalMetricRules.length > 0) {
      return item.evalMetricRules.filter(rule => rule.enabled).reduce((sum, rule) => sum + (Number(rule.weight) || 0), 0);
    }
    return (item?.quantityWeight || 0) + (item?.qualityWeight || 0) + (item?.evalTarget === 'org' ? (item?.coverageWeight || 0) : 0);
  };

  const toggleEvaluationPeriod = (period: EvaluationPeriod) => {
    setFormEnabledPeriods(prev =>
      prev.includes(period) ? prev.filter(item => item !== period) : [...prev, period]
    );
  };

  const getEvaluationTargetSummary = (item: ConfigModuleItem) => {
    const day = item.targetDay ?? item.targetValue ?? 0;
    const week = item.targetWeek ?? day * 7;
    const month = item.targetMonth ?? day * 30;
    const quarter = item.targetQuarter ?? day * 90;
    const year = item.targetYear ?? day * 365;
    return `日 ${day} / 周 ${week} / 月 ${month} / 季 ${quarter} / 年 ${year}`;
  };

  const applyEvaluationDayTarget = (day: number) => {
    const targets = buildTargetsFromDay(day);
    setFormTargetDay(targets.targetDay);
    setFormTargetWeek(targets.targetWeek);
    setFormTargetMonth(targets.targetMonth);
    setFormTargetQuarter(targets.targetQuarter);
    setFormTargetYear(targets.targetYear);
    setFormCustomTargetPeriods([]);
  };

  const markCustomTargetPeriod = (period: 'week' | 'month' | 'quarter' | 'year') => {
    setFormCustomTargetPeriods(prev => (prev.includes(period) ? prev : [...prev, period]));
  };

  const updateEvaluationMetricRule = (index: number, updates: Partial<EvaluationMetricRule>) => {
    setFormEvalMetricRules(prev => prev.map((rule, idx) => (idx === index ? { ...rule, ...updates } : rule)));
  };

  const deleteEvaluationMetricRule = (index: number) => {
    setFormEvalMetricRules(prev => prev.filter((_, idx) => idx !== index));
  };

  const addEvaluationMetricRule = (metricId?: string) => {
    const existingIds = new Set(formEvalMetricRules.map(rule => rule.metricId));
    const candidate = defaultEvaluationMetricLibrary.find(metric => {
      if (metricId && metric.metricId !== metricId) return false;
      if (existingIds.has(metric.metricId)) return false;
      if (formEvalTarget === 'person' && metric.metricId === '521') return false;
      return true;
    });
    if (!candidate) {
      alert('当前考核对象暂无可继续添加的统计指标');
      return;
    }
    setFormEvalMetricRules(prev => [
      ...prev,
      {
        id: `erm_${formEvalTarget}_${candidate.metricId}_${Date.now()}`,
        metricId: candidate.metricId,
        metricName: candidate.metricName,
        metricUnit: candidate.metricUnit,
        metricFormula: candidate.metricFormula,
        enabled: true,
        weight: 0,
        scoreMode: 'ratio',
        scoreType: candidate.scoreType,
        segments: cloneSegments(candidate.scoreType === 'lower_better' ? defaultEfficiencySegments : defaultAchievementSegments)
      }
    ]);
  };

  const updateEvaluationMetricSegment = (ruleIndex: number, segmentIndex: number, updates: Partial<EvaluationScoreSegment>) => {
    setFormEvalMetricRules(prev => prev.map((rule, idx) => {
      if (idx !== ruleIndex) return rule;
      return {
        ...rule,
        segments: rule.segments.map((segment, sIdx) => (sIdx === segmentIndex ? { ...segment, ...updates } : segment))
      };
    }));
  };

  const addEvaluationMetricSegment = (ruleIndex: number) => {
    setFormEvalMetricRules(prev => prev.map((rule, idx) => {
      if (idx !== ruleIndex) return rule;
      return {
        ...rule,
        segments: [
          ...rule.segments,
          { id: `seg_${Date.now()}`, label: '自定义分段', minValue: 0, maxValue: 0, scoreRatio: 0, fixedScore: 0 }
        ]
      };
    }));
  };

  const deleteEvaluationMetricSegment = (ruleIndex: number, segmentIndex: number) => {
    setFormEvalMetricRules(prev => prev.map((rule, idx) => {
      if (idx !== ruleIndex) return rule;
      return { ...rule, segments: rule.segments.filter((_, sIdx) => sIdx !== segmentIndex) };
    }));
  };

  const updateEvaluationGrade = (index: number, updates: Partial<EvaluationGrade>) => {
    setFormEvalGrades(prev => prev.map((grade, idx) => (idx === index ? { ...grade, ...updates } : grade)));
  };

  const addEvaluationGrade = () => {
    setFormEvalGrades(prev => [
      ...prev,
      { id: `grade_${Date.now()}`, name: '自定义等次', minScore: 0, maxScore: 0 }
    ]);
  };

  const deleteEvaluationGrade = (index: number) => {
    setFormEvalGrades(prev => prev.filter((_, idx) => idx !== index));
  };

  function getDefaultMetricBindings(): MetricDisplayBinding[] {
    return [
    { page: 'home_kpi', pageName: '首页', slotName: '核心指标卡1', metricId: '501', metricName: '上报总量统计指标' },
    { page: 'home_kpi', pageName: '首页', slotName: '核心指标卡2', metricId: '502', metricName: '采纳率转化指标' },
    { page: 'home_kpi', pageName: '首页', slotName: '核心指标卡3', metricId: '503', metricName: '审核平均耗时' },
    { page: 'stats_kpi', pageName: '统计管理', slotName: 'KPI卡1', metricId: '501', metricName: '上报总量统计指标' },
    { page: 'stats_kpi', pageName: '统计管理', slotName: 'KPI卡2', metricId: '502', metricName: '采纳率转化指标' },
    { page: 'stats_kpi', pageName: '统计管理', slotName: 'KPI卡3', metricId: '503', metricName: '审核平均耗时' },
    { page: 'trend_chart', pageName: '趋势图', slotName: '趋势主指标', metricId: '505', metricName: '区域上报趋势' },
    { page: 'ranking_panel', pageName: '排行面板', slotName: '排行主指标', metricId: '506', metricName: '机构上报排行' },
    { page: 'distribution_panel', pageName: '分布面板', slotName: '分布主指标', metricId: '507', metricName: '分类分布指标' }
    ];
  }

  const defaultOrgList: OrgScopeSetting[] = [
    { orgId: 'org1', orgName: '市委宣传部', enabled: true },
    { orgId: 'org2', orgName: '市公安局网安支队', enabled: true },
    { orgId: 'org3', orgName: '市应急管理局', enabled: true },
    { orgId: 'org4', orgName: '区县级网信中心', enabled: true },
    { orgId: 'org5', orgName: '市场监督管理局', enabled: true },
    { orgId: 'org6', orgName: '卫健委应急办', enabled: true }
  ];

  const orgTreeGroups = [
    {
      id: 'root_city',
      name: '台中市网信办',
      children: [
        {
          id: 'city_units',
          name: '市级联动部门',
          children: ['org1', 'org2', 'org3', 'org5', 'org6']
        },
        {
          id: 'district_units',
          name: '区县网信节点',
          children: ['org4']
        }
      ]
    }
  ];

  // Dynamic Audit Flow Scenarios for Live Tree Path Resolution & Testing
  const scenarioOrgDefinitions = {
    depth_5: {
      id: 'depth_5',
      name: '五级深层组织（网格基层上报）',
      hierarchyPath: '总机构 ↓ A (市级) ↓ B (区县) ↓ C (街道) ↓ D (社区网格)',
      submitter: '中建三局社区网格员 (李明)',
      submitterOrg: '中建三局社区网格站 D',
      nodes: [
        { id: 'd', name: '中建三局社区网格 D', levelTitle: '基层网格', role: '网格站站长', operator: '赵志刚', action: '就地核实与初审' },
        { id: 'c', name: '中南路街道工作站 C', levelTitle: '街道综治', role: '街道综治主任', operator: '孙建国', action: '属地研判与复审' },
        { id: 'b', name: '武昌区网信中心 B', levelTitle: '区县主管', role: '区网信中心科长', operator: '周小波', action: '区级综合核验' },
        { id: 'a', name: '市委宣传部舆情科 A', levelTitle: '市级统筹', role: '市舆情科科长', operator: '陈立群', action: '市级统筹复核' },
        { id: 'root', name: '台中市网信办 (总机构)', levelTitle: '总机构指挥中心', role: '总机构管理员', operator: '高主任', action: '终审并评分（一体化闭环）' }
      ]
    },
    depth_3: {
      id: 'depth_3',
      name: '三级常规组织（直属大队上报）',
      hierarchyPath: '总机构 ↓ A (市公安局网安支队) ↓ B (网安直属一大队)',
      submitter: '网安直属一大队值班员 (王警官)',
      submitterOrg: '网安直属一大队 B',
      nodes: [
        { id: 'b', name: '网安直属一大队 B', levelTitle: '直属大队', role: '大队长', operator: '张建军', action: '机构初审' },
        { id: 'a', name: '市公安局网安支队 A', levelTitle: '市局支队', role: '支队长', operator: '李副局长', action: '上级机构复核' },
        { id: 'root', name: '台中市网信办 (总机构)', levelTitle: '总机构指挥中心', role: '总机构管理员', operator: '高主任', action: '终审并评分（一体化闭环）' }
      ]
    },
    depth_2: {
      id: 'depth_2',
      name: '两级直属组织（直属处室上报）',
      hierarchyPath: '总机构 ↓ A (市应急管理局直属办)',
      submitter: '应急值班处室人员 (刘工)',
      submitterOrg: '市应急管理局直属办 A',
      nodes: [
        { id: 'a', name: '市应急管理局直属办 A', levelTitle: '直属处室', role: '处室主任', operator: '钱主任', action: '本级机构审核' },
        { id: 'root', name: '台中市网信办 (总机构)', levelTitle: '总机构指挥中心', role: '总机构管理员', operator: '高主任', action: '终审并评分（一体化闭环）' }
      ]
    }
  };

  const resolveDynamicAuditScenario = (
    mode: AuditFlowMode = 'step_by_step',
    scenarioKey: 'depth_5' | 'depth_3' | 'depth_2' = 'depth_5',
    maxNodes: number = 3
  ) => {
    const scenario = scenarioOrgDefinitions[scenarioKey] || scenarioOrgDefinitions.depth_5;
    const allNodes = scenario.nodes;
    const rootNode = allNodes[allNodes.length - 1];
    const intermediateAndBase = allNodes.slice(0, allNodes.length - 1);

    if (mode === 'direct_headquarters') {
      return {
        scenarioName: scenario.name,
        hierarchyPath: scenario.hierarchyPath,
        submitter: scenario.submitter,
        submitterOrg: scenario.submitterOrg,
        steps: [
          {
            index: 1,
            nodeName: '上报人直报',
            orgName: scenario.submitterOrg,
            levelTitle: '业务发起人',
            role: '提报员',
            operator: scenario.submitter,
            action: '发起舆情直报',
            isFinal: false,
            note: '无需基层与中间机构审核，直达总机构'
          },
          {
            index: 2,
            nodeName: '总机构终审并评分',
            orgName: rootNode.name,
            levelTitle: rootNode.levelTitle,
            role: rootNode.role,
            operator: rootNode.operator,
            action: '终审并评分（一体化统一节点）',
            isFinal: true,
            note: '查看上报内容 / 前序记录 / 填写意见 / 按模板评分 / 驳回或通过评分完成'
          }
        ],
        ruleExplanation: '【模式三：直达总机构审核】：无需任何基层或中间机构复核，直接流转至总机构管理员终审并评分，扁平极速直达。'
      };
    }

    if (mode === 'max_n_steps') {
      const actualAvailable = intermediateAndBase.length;
      const takenNodes = intermediateAndBase.slice(0, maxNodes);
      const skippedNodes = intermediateAndBase.slice(maxNodes);

      const steps = [
        ...takenNodes.map((item, idx) => ({
          index: idx + 1,
          nodeName: idx === 0 ? `${item.name}（本级初审）` : `${item.name}（中间流转）`,
          orgName: item.name,
          levelTitle: item.levelTitle,
          role: item.role,
          operator: item.operator,
          action: item.action,
          isFinal: false,
          note: idx === 0 ? '提报单位负责人就地审核' : `中间审核机构（最多第 ${idx} 级）`
        })),
        {
          index: takenNodes.length + 1,
          nodeName: '总机构终审并评分',
          orgName: rootNode.name,
          levelTitle: rootNode.levelTitle,
          role: rootNode.role,
          operator: rootNode.operator,
          action: '终审并评分（一体化统一节点）',
          isFinal: true,
          note: '查看上报内容 / 前序记录 / 填写意见 / 按模板评分 / 驳回或通过评分完成'
        }
      ];

      const ruleExplanation = actualAvailable > maxNodes
        ? `当前组织实际深度为 ${actualAvailable} 级中间层，管理员配置“最多审核 ${maxNodes} 个中间机构”，系统动态截取前 ${maxNodes} 个机构（${takenNodes.map(n => n.name).join(' → ')}），更高层级机构（${skippedNodes.map(n => n.name).join('、')}）自动平滑穿透，直接提交总机构终审并评分。`
        : `组织实际只有 ${actualAvailable} 个机构（小于配置的最多 ${maxNodes} 级上限），系统自动取实际存在的 ${actualAvailable} 个机构审核。这是“最多”，不是“必须”，系统不报错、不阻止提交、不强制补齐三级。`;

      return {
        scenarioName: scenario.name,
        hierarchyPath: scenario.hierarchyPath,
        submitter: scenario.submitter,
        submitterOrg: scenario.submitterOrg,
        steps,
        ruleExplanation
      };
    }

    // Default: step_by_step
    const steps = [
      ...intermediateAndBase.map((item, idx) => ({
        index: idx + 1,
        nodeName: idx === 0 ? `${item.name}（本级机构审核）` : `${item.name}（上级机构审核）`,
        orgName: item.name,
        levelTitle: item.levelTitle,
        role: item.role,
        operator: item.operator,
        action: item.action,
        isFinal: false,
        note: idx === 0 ? '本级机构负责人初核' : '沿组织树逐级向上传递审核'
      })),
      {
        index: intermediateAndBase.length + 1,
        nodeName: '总机构终审并评分',
        orgName: rootNode.name,
        levelTitle: rootNode.levelTitle,
        role: rootNode.role,
        operator: rootNode.operator,
        action: '终审并评分（一体化统一节点）',
        isFinal: true,
        note: '查看上报内容 / 前序记录 / 填写意见 / 按模板评分 / 驳回或通过评分完成'
      }
    ];

    return {
      scenarioName: scenario.name,
      hierarchyPath: scenario.hierarchyPath,
      submitter: scenario.submitter,
      submitterOrg: scenario.submitterOrg,
      steps,
      ruleExplanation: `【模式一：逐级审核】：管理员无需人工配置上1级、上2级、上3级；系统根据实际组织树动态解析审核路径（当前深度为 ${intermediateAndBase.length} 级中间层），自动自适应，不要求组织必须存在三级。`
    };
  };

  /** 终审节点取内部机构角色/人员，其余节点取外部组织角色/人员（与 MT 对齐） */
  const internalAuditRoleOptions = ['总机构管理员', '审核主管', '值班审核员', '评分专员'];
  /** 模式一/二外部组织角色可选 */
  const externalOrgRoleOptions = ['审核员', '系统管理员'];

  /** 模式一/二中间阶段、以及终审节点不提供「归属外部机构负责人」 */
  const getAuditAssigneeSourceOptionsForNode = (node?: AuditNode | null, index = 0) => {
    const isSubmit = Boolean(node?.isSubmitStage || node?.nodeName === '上报人' || node?.nodeName === '上报');
    const isFinal = Boolean(node?.isUnifiedFinalNode || (!isSubmit && index === formAuditNodes.length - 1));
    const isMode12Intermediate =
      (formAuditFlowMode === 'step_by_step' || formAuditFlowMode === 'max_n_steps') && !isSubmit && !isFinal;
    if (isFinal) {
      return [
        { id: 'role' as const, label: '内部机构角色', hint: '在总机构内部按角色匹配处理人员' },
        { id: 'user' as const, label: '内部机构人员', hint: '固定由总机构内部的某个人员处理' }
      ];
    }
    if (isMode12Intermediate) {
      return [
        { id: 'role' as const, label: '外部组织角色', hint: '仅在上报人归属的外部组织内按角色匹配处理人员' },
        { id: 'org_owner' as const, label: '外部组织联系人', hint: '' }
      ];
    }
    return [
      { id: 'org_owner' as const, label: '归属外部机构负责人', hint: '仅在上报人归属的外部机构内匹配负责人' },
      { id: 'role' as const, label: '归属外部机构角色', hint: '仅在上报人归属的外部机构内匹配该外部角色人员' },
      { id: 'user' as const, label: '指定外部人员（可跨机构）', hint: '指定外部人员可跨机构选择，不受上报人归属机构限制' }
    ];
  };
  const getNodeSourceOption = (node?: AuditNode | null, index = 0) => {
    const options = getAuditAssigneeSourceOptionsForNode(node, index);
    return options.find(o => o.id === (node?.assigneeSource || 'role')) || options[0];
  };
  const getNodeRoleOptions = (node?: AuditNode | null, index = 0) => {
    const isSubmit = Boolean(node?.isSubmitStage || node?.nodeName === '上报人' || node?.nodeName === '上报');
    const isFinal = Boolean(node?.isUnifiedFinalNode || (!isSubmit && index === formAuditNodes.length - 1));
    return isFinal ? internalAuditRoleOptions : externalOrgRoleOptions;
  };

  const auditFlowModeOptions: Array<{
    id: AuditFlowMode;
    title: string;
    subtitle: string;
    badge: string;
    badgeStyle: string;
    summary: string;
    description: string;
    features: string[];
  }> = [
    {
      id: 'step_by_step',
      title: '模式一：逐级审核',
      subtitle: '组织树自适应解析',
      badge: '自适应',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      summary: '本级机构提报 → 上级机构逐级审核 → 总机构终审并评分',
      description: '系统根据实际组织树动态解析审核路径。管理员无需配置上1级、上2级、上3级，无论组织深度是5级、3级还是2级均自动适配流转，不需要必须有三级。',
      features: [
        '组织树自适应向上推演路径',
        '无需人工配置上1/2/3级',
        '支持任意组织深度(5级/3级/2级)',
        '总机构终审与评分一体化结案'
      ]
    },
    {
      id: 'max_n_steps',
      title: '模式二：最多N级审核',
      subtitle: '中间机构层级上限截断',
      badge: '上限截断',
      badgeStyle: 'bg-amber-50 text-amber-800 border-amber-200',
      summary: '下级机构提报后，至多经过 N 个中间机构审核后直达总机构',
      description: '满足特殊业务审批效率需求，限制中间机构审核最多为 N 级。若中间机构不足 N 级，按实际层级审核后直接进入总机构，不需要必须有 N 级。',
      features: [
        '可配置最多中间审核机构数 N',
        '不足N级按实际审核，不强制补齐',
        '超出N级自动平滑穿透直达总机构',
        '杜绝层级过深审批延误'
      ]
    },
    {
      id: 'direct_headquarters',
      title: '模式三：直达总机构审核',
      subtitle: '扁平极速直达通道',
      badge: '极速直审',
      badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200',
      summary: '无需下级或中间机构审核，直接由总机构管理员终审并评分',
      description: '跳过所有基层和中间机构，上报人提报后直接流转至总机构待审池，总机构终审通过并评分结案。适用于特急舆情直报。',
      features: [
        '两步极速直通闭环',
        '跳过所有下级中间层',
        '适用于特急重大舆情直报',
        '总机构终审与评分一步到位'
      ]
    }
  ];

  /** 总机构（内部）根节点 */
  const INTERNAL_HQ_ROOT_ID = 'org-2';
  const collectOrgSubtreeIds = (rootId: string) => {
    const ids = new Set<string>([rootId]);
    let growing = true;
    while (growing) {
      growing = false;
      INITIAL_ORG_NODES.forEach(node => {
        if (node.parentId && ids.has(node.parentId) && !ids.has(node.id)) {
          ids.add(node.id);
          growing = true;
        }
      });
    }
    return ids;
  };
  const internalOrgIdSet = collectOrgSubtreeIds(INTERNAL_HQ_ROOT_ID);
  const flattenOrgNodesByFilter = (
    allow: (id: string) => boolean,
    parentId: string | null = null,
    depth = 0
  ): Array<{ id: string; name: string; depth: number }> =>
    INITIAL_ORG_NODES.filter(
      node => (node.parentId ?? null) === parentId && allow(node.id)
    )
      .sort((a, b) => (b.sortOrder || 0) - (a.sortOrder || 0))
      .flatMap(node => [
        { id: node.id, name: node.name, depth },
        ...flattenOrgNodesByFilter(allow, node.id, depth + 1)
      ]);
  /** 外部组织：非总机构子树 */
  const flatExternalOrgNodes = flattenOrgNodesByFilter(id => !internalOrgIdSet.has(id));
  /** 内部机构：总机构及其下级 */
  const flatInternalOrgNodes = (() => {
    const root = INITIAL_ORG_NODES.find(node => node.id === INTERNAL_HQ_ROOT_ID);
    if (!root) return [] as Array<{ id: string; name: string; depth: number }>;
    return [
      { id: root.id, name: root.name, depth: 0 },
      ...flattenOrgNodesByFilter(id => internalOrgIdSet.has(id) && id !== INTERNAL_HQ_ROOT_ID, INTERNAL_HQ_ROOT_ID, 1)
    ];
  })();
  const getOrgNameById = (orgId?: string) =>
    INITIAL_ORG_NODES.find(item => item.id === orgId)?.name || '';
  const getPeopleByOrgId = (orgId?: string | null) =>
    INITIAL_PERSONNEL.filter(
      person =>
        person.status === '启用' &&
        !person.recycled &&
        (person.primaryOrgId === orgId || person.orgIds.includes(orgId || ''))
    );
  /** 内部机构补充演示人员（总机构树人员较少时） */
  const internalDemoPeopleByOrg: Record<string, string[]> = {
    'org-2': ['陈主任', '王飞飞'],
    'org-2-1': ['刘审核', '周值班']
  };
  const getInternalPeopleByOrgId = (orgId?: string | null) => {
    const fromShared = getPeopleByOrgId(orgId).map(person => ({
      id: String(person.id),
      name: person.realName
    }));
    const demo = (internalDemoPeopleByOrg[orgId || ''] || []).map((name, index) => ({
      id: `demo-${orgId}-${index}`,
      name
    }));
    const names = new Set(fromShared.map(item => item.name));
    return [...fromShared, ...demo.filter(item => !names.has(item.name))];
  };
  const getAssigneeUsers = (node?: AuditNode | null): Array<{ orgId: string; userName: string }> => {
    if (!node) return [];
    if (node.assigneeUsers?.length) return node.assigneeUsers;
    if (node.assigneeUserName) {
      return node.assigneeUserName.split('、').filter(Boolean).map((userName, index) => ({
        orgId: index === 0 ? (node.assigneeOrgId || '') : '',
        userName: userName.trim()
      }));
    }
    return [];
  };
  const formatAssigneeUsersLabel = (node?: AuditNode | null, internal = false) => {
    const users = getAssigneeUsers(node);
    if (users.length === 0) return '';
    // 内部机构人员：仅展示姓名；外部仍带组织路径
    if (internal) return users.map(user => user.userName).join('、');
    const fallback = '外部组织';
    return users
      .map(user => `${getOrgNameById(user.orgId) || fallback} / ${user.userName}`)
      .join('、');
  };
  const buildAssigneeUserUpdates = (users: Array<{ orgId: string; userName: string }>) => ({
    assigneeUsers: users,
    assigneeUserName: users.map(user => user.userName).join('、'),
    assigneeOrgId: users[0]?.orgId,
    approverRole: users.map(user => user.userName).join('、')
  });
  const getApproverRoles = (node?: AuditNode | null, options?: string[]): string[] => {
    if (!node) return [];
    const available = options || [];
    if (node.approverRoles?.length) {
      return available.length ? node.approverRoles.filter(role => available.includes(role)) : node.approverRoles;
    }
    if (node.approverRole) {
      const parts = node.approverRole.split('、').map(role => role.trim()).filter(Boolean);
      return available.length ? parts.filter(role => available.includes(role)) : parts;
    }
    return [];
  };
  const buildApproverRoleUpdates = (roles: string[]) => ({
    approverRoles: roles,
    approverRole: roles.join('、')
  });
  const auditTemplateApplyOptions: Array<{ id: AuditTemplateApplyMode; label: string; description: string }> = [
    { id: 'single_template', label: '指定模板', description: '仅绑定一个上报模板，适合专项流程' },
    { id: 'all_report_templates', label: '全部报送模板通用', description: '所有报送类模板统一使用该审核流程' }
  ];
  const ownerMissingStrategyOptions: Array<{ id: AuditOwnerMissingStrategy; label: string; description: string }> = [
    { id: 'fallback_role', label: '转交兜底角色', description: '自动分配给指定兜底角色，保障流程继续流转' },
    { id: 'block_submit', label: '阻止提交并提示', description: '提交前提示当前机构未配置负责人，需先补全组织负责人' },
    { id: 'skip_to_next', label: '跳过该节点', description: '无负责人时跳过当前节点，流转到下一审核节点' },
    { id: 'fallback_user', label: '转交指定人员', description: '自动分配给固定人员临时代办' }
  ];

  const getAuditAssigneeSourceLabel = (node?: AuditNode | null, index = 0) =>
    getNodeSourceOption(node, index)?.label || '外部组织角色';

  const getAuditTemplateScopeText = (item: ConfigModuleItem) => {
    if (item.templateApplyMode === 'all_report_templates' || item.relatedTemplateId === 'all_report_templates') return '全部报送模板通用';
    return item.relatedTemplateName || '标准图文报送模板';
  };

  const getOwnerMissingStrategyText = (item: ConfigModuleItem) => {
    const strategy = item.ownerMissingStrategy || 'block_submit';
    const option = ownerMissingStrategyOptions.find(entry => entry.id === strategy);
    if (strategy === 'fallback_role') return `${option?.label || '转交兜底角色'}：${item.ownerMissingFallbackRole || '机构管理员'}`;
    if (strategy === 'fallback_user') return `${option?.label || '转交指定人员'}：${item.ownerMissingFallbackUserName || '未指定'}`;
    return option?.label || '阻止提交并提示';
  };

  const getNodeOwnerMissingStrategyText = (node?: AuditNode, fallbackItem?: ConfigModuleItem) => {
    const strategy = node?.ownerMissingStrategy || fallbackItem?.ownerMissingStrategy || 'block_submit';
    const option = ownerMissingStrategyOptions.find(entry => entry.id === strategy);
    const fallbackRole = node?.ownerMissingFallbackRole || fallbackItem?.ownerMissingFallbackRole || '机构管理员';
    const fallbackUser = node?.ownerMissingFallbackUserName || fallbackItem?.ownerMissingFallbackUserName || '未指定';
    if (strategy === 'fallback_role') return `${option?.label || '转交兜底角色'} (${fallbackRole})`;
    if (strategy === 'fallback_user') return `${option?.label || '转交指定人员'} (${fallbackUser})`;
    return option?.label || '阻止提交并提示';
  };

  const fromMtFlowMode = (mode?: 'adaptive' | 'max_n' | 'direct'): AuditFlowMode => {
    if (mode === 'max_n') return 'max_n_steps';
    if (mode === 'direct') return 'direct_headquarters';
    return 'step_by_step';
  };

  const toMtFlowMode = (mode?: AuditFlowMode): 'adaptive' | 'max_n' | 'direct' => {
    if (mode === 'max_n_steps') return 'max_n';
    if (mode === 'direct_headquarters') return 'direct';
    return 'adaptive';
  };

  const resolveAuditFlowMode = (item: ConfigModuleItem): AuditFlowMode => {
    if (item.auditFlowMode) return item.auditFlowMode;
    if (item.flowMode) return fromMtFlowMode(item.flowMode);
    if (item.name.includes('直接') || item.name.includes('直达')) return 'direct_headquarters';
    if (item.name.includes('最多')) return 'max_n_steps';
    return 'step_by_step';
  };

  const adaptiveStepName = '外部组织逐级审核';
  const adaptiveStepMechanism = '自上报机构逐级向上审核';

  const collapseAdaptiveMiddleNodes = (nodes: AuditNode[]): AuditNode[] => {
    const isMiddle = (node: AuditNode) => {
      if (node.isSubmitStage || node.isUnifiedFinalNode) return false;
      const name = node.nodeName || '';
      return name === adaptiveStepName || name.includes('本级') || name.includes('初审') || name.includes('逐级');
    };
    const middles = nodes.filter(isMiddle);
    if (middles.length === 0) return nodes;
    const kept = middles.find(node => (node.nodeName || '').includes('逐级') || node.nodeName === adaptiveStepName) || middles[0];
    let inserted = false;
    return nodes.flatMap(node => {
      if (!isMiddle(node)) return [node];
      if (!inserted && node.id === kept.id) {
        inserted = true;
        return [{ ...kept, nodeName: adaptiveStepName, dynamicMechanism: adaptiveStepMechanism }];
      }
      return [];
    });
  };

  const maxNMiddleNodeName = (_depth?: number, _direction: 'up' | 'down' = 'up') =>
    '外部组织流转';

  const maxNMiddleNodeMechanism = (direction: 'up' | 'down' = 'up') =>
    direction === 'down'
      ? '从总机构下一层向下取设定级数，更低层级穿透到其中最底层'
      : '含本级初审，从上报机构向上最多经过设定级数，超出直达总机构';

  const buildDefaultFlowNodes = (mode: AuditFlowMode, depth: number, direction: 'up' | 'down' = 'up'): AuditNode[] => {
    if (mode === 'step_by_step') {
      return [
        { id: 'an_0', nodeName: '上报人', approverRole: '上报功能人员暂无限制', rejectStrategy: 'return_submitter', timeLimitMinutes: 10, dynamicMechanism: '上报功能人员暂无限制', missingRule: 'skip', isSubmitStage: true, enableTimeout: false },
        { id: 'an_2', nodeName: adaptiveStepName, approverRole: '审核员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 30, dynamicMechanism: adaptiveStepMechanism, missingRule: 'skip', enableTimeout: false },
        { id: 'an_3', nodeName: '总机构终审并评分', approverRole: '总机构管理员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 60, dynamicMechanism: '固定总机构管理员终审+评分', missingRule: 'block', isUnifiedFinalNode: true, enableTimeout: false }
      ];
    }
    if (mode === 'max_n_steps') {
      const level = depth || 3;
      return [
        { id: 'an_200', nodeName: '上报人', approverRole: '上报功能人员暂无限制', rejectStrategy: 'return_submitter', timeLimitMinutes: 10, dynamicMechanism: '上报功能人员暂无限制', missingRule: 'skip', isSubmitStage: true, enableTimeout: false },
        { id: 'an_202', nodeName: maxNMiddleNodeName(level, direction), approverRole: '审核员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 30, dynamicMechanism: maxNMiddleNodeMechanism(direction), missingRule: 'skip', enableTimeout: false },
        { id: 'an_203', nodeName: '总机构终审并评分', approverRole: '总机构管理员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 60, dynamicMechanism: '固定总机构管理员终审+评分', missingRule: 'block', isUnifiedFinalNode: true, enableTimeout: false }
      ];
    }
    return [
      { id: 'an_301', nodeName: '上报', approverRole: '上报功能人员暂无限制', rejectStrategy: 'return_submitter', timeLimitMinutes: 10, dynamicMechanism: '上报功能人员暂无限制', missingRule: 'skip', isSubmitStage: true, enableTimeout: false },
      { id: 'an_302', nodeName: '总机构终审并评分', approverRole: '总机构管理员', assigneeSource: 'role', rejectStrategy: 'return_submitter', timeLimitMinutes: 60, dynamicMechanism: '总机构直审并打分一体化', missingRule: 'block', isUnifiedFinalNode: true, enableTimeout: false }
    ];
  };

  const normalizeAuditFlowNodesForMode = (
    mode: AuditFlowMode,
    rawNodes: AuditNode[],
    depth: number,
    direction: 'up' | 'down' = 'up'
  ): AuditNode[] => {
    const mapped = rawNodes.map(node => {
      const isSubmitStage =
        Boolean(node.isSubmitStage) || node.nodeName === '上报人' || node.nodeName === '上报';
      return {
        ...node,
        assigneeSource: isSubmitStage ? node.assigneeSource : node.assigneeSource || 'role',
        rejectStrategy: node.rejectStrategy || 'return_submitter',
        isSubmitStage: isSubmitStage || undefined,
        enableTimeout: isSubmitStage ? false : node.enableTimeout,
        approverRole: isSubmitStage ? '上报功能人员暂无限制' : node.approverRole,
        dynamicMechanism: isSubmitStage ? '上报功能人员暂无限制' : node.dynamicMechanism,
      };
    });
    const normalized = mode === 'max_n_steps'
      ? mapped.flatMap(node => {
          const name = node.nodeName || '';
          if (!node.isSubmitStage && !node.isUnifiedFinalNode && name.includes('初审') && !name.includes('中间')) return [];
          if (name.includes('中间') || name.includes('中继') || name.includes('外部组织流转')) {
            return [{ ...node, nodeName: maxNMiddleNodeName(depth, direction), dynamicMechanism: maxNMiddleNodeMechanism(direction) }];
          }
          return [node];
        })
      : mode === 'step_by_step'
        ? collapseAdaptiveMiddleNodes(mapped)
        : mapped;
    if (mode !== 'direct_headquarters' && !normalized.some(node => node.isSubmitStage)) {
      return [
        {
          id: mode === 'max_n_steps' ? 'an_200' : 'an_0',
          nodeName: '上报人',
          approverRole: '上报功能人员暂无限制',
          rejectStrategy: 'return_submitter' as const,
          timeLimitMinutes: 10,
          dynamicMechanism: '上报功能人员暂无限制',
          missingRule: 'skip' as const,
          enableTimeout: false,
          isSubmitStage: true,
        },
        ...normalized,
      ];
    }
    return normalized;
  };

  const buildAuditFlowLinearPreviewData = (item: ConfigModuleItem, _preferredStepsPerRow = 6, _singleRowLimit = 6) => {
    const mode = resolveAuditFlowMode(item);
    const direction = item.flowLevelDirection === 'down' ? 'down' : 'up';
    const depth = item.flowDepth || item.maxIntermediateNodes || 3;
    const rawNodes = item.auditNodes || [];
    const nodes = mode === 'max_n_steps'
      ? (rawNodes.length > 0
          ? normalizeAuditFlowNodesForMode(mode, rawNodes, depth, direction)
          : buildDefaultFlowNodes(mode, depth, direction))
      : mode === 'direct_headquarters'
        ? (rawNodes.length > 0 ? rawNodes : buildDefaultFlowNodes(mode, depth, direction))
        : (rawNodes.length > 0
            ? collapseAdaptiveMiddleNodes(rawNodes)
            : buildDefaultFlowNodes(mode, depth, direction));

    const needsSubmitStage =
      mode !== 'direct_headquarters' && !nodes.some(node => node.isSubmitStage);
    const previewNodes = needsSubmitStage
      ? [
          {
            id: 'submit-stage',
            nodeName: '上报人',
            approverRole: '上报功能人员暂无限制',
            isSubmitStage: true,
            timeLimitMinutes: 0,
          } as AuditNode,
          ...nodes,
        ]
      : nodes;

    const flowSteps = [
      { id: 'start', type: 'start' as const, title: '开始', description: '' },
      ...previewNodes.map((node, index) => {
        const isFinalScoreNode = Boolean(
          node.isUnifiedFinalNode || (!node.isSubmitStage && index === previewNodes.length - 1)
        );
        const roleText = node.isSubmitStage
          ? '发起上报'
          : node.assigneeSource === 'org_owner' &&
              (item.auditFlowMode === 'step_by_step' || item.auditFlowMode === 'max_n_steps')
            ? '外部组织联系人'
            : node.approverRole ||
              (node.assigneeSource === 'org_owner' ? '归属机构负责人' : '指定角色');
        const timeText = node.timeLimitMinutes
          ? node.timeLimitMinutes >= 60
            ? `${node.timeLimitMinutes / 60}小时`
            : `${node.timeLimitMinutes}分`
          : '15分';
        return {
          id: node.id || `node-${index}`,
          type: 'node' as const,
          isFinalScoreNode,
          title: node.nodeName || `审核节点 ${index + 1}`,
          description: node.isSubmitStage ? roleText : `${roleText}；限时${timeText}`,
          ruleDescription: '',
        };
      }),
      { id: 'end', type: 'end' as const, title: '结束', description: '' },
    ];
    const stepsPerRow = flowSteps.length;
    const flowRows = [flowSteps];
    const panelWidth = Math.min(960, Math.max(680, flowSteps.length * 150 + 60));

    const modeText =
      mode === 'direct_headquarters'
        ? '模式三：直达总机构审核（极速直达）'
        : mode === 'max_n_steps'
          ? '模式二：最多N级审核（上限截断）'
          : '模式一：逐级审核（组织树自适应）';

    const stageText =
      mode === 'direct_headquarters'
        ? '2 级阶段（标准固定）'
        : mode === 'max_n_steps'
          ? `3 级阶段（上限${depth}级截断）`
          : `${previewNodes.length} 级阶段（组织树自适应）`;

    const missingText =
      item.auditNodes?.[0]?.missingRule === 'block' ||
      item.auditNodes?.[0]?.ownerMissingStrategy === 'block_submit'
        ? '阻断提报'
        : getOwnerMissingStrategyText(item) || '跳过该节点';

    const enabledTimeoutCount = previewNodes.filter(
      n => !n.isSubmitStage && n.enableTimeout !== false && (n.timeLimitMinutes ?? 0) > 0
    ).length;

    return {
      flowSteps,
      flowRows,
      stepsPerRow,
      panelWidth,
      summaryItems: [
        { label: '流程模式', value: modeText },
        { label: '启用状态', value: item.status || '启用' },
        { label: '审批阶段', value: stageText },
        { label: '终审评分机制', value: '总机构终审并评分（一体化统一节点）' },
        {
          label: '超时提醒配置',
          value: `全部节点开启提醒（${enabledTimeoutCount || previewNodes.length} 个）`,
        },
        { label: '无负责人策略', value: missingText },
      ],
    };
  };

  const renderAuditFlowLinearRows = (
    flowSteps: ReturnType<typeof buildAuditFlowLinearPreviewData>['flowSteps'],
    _flowRows: ReturnType<typeof buildAuditFlowLinearPreviewData>['flowRows'],
    _stepsPerRow: number,
    _compact = false
  ) => {
    return (
      <div className="w-full bg-white rounded-xl border border-gray-200/80 px-3 py-5 overflow-hidden">
        <div className="flex items-start w-full">
          {flowSteps.map((step, index) => {
            const isStart = step.type === 'start';
            const isEnd = step.type === 'end';
            const isFinal =
              ('isFinalScoreNode' in step && Boolean(step.isFinalScoreNode)) ||
              step.title.includes('终审并评分');

            return (
              <React.Fragment key={step.id}>
                <div className="flex flex-col items-center text-center min-w-0 flex-1">
                  {isStart ? (
                    <div className="w-9 h-9 rounded-full bg-[#f6ffed] border border-[#b7eb8f] text-[#52c41a] flex items-center justify-center shadow-2xs shrink-0">
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    </div>
                  ) : isEnd ? (
                    <div className="w-9 h-9 rounded-full bg-gray-100 border border-gray-300 text-gray-500 flex items-center justify-center shadow-2xs shrink-0">
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    </div>
                  ) : isFinal ? (
                    <div className="relative flex flex-col items-center">
                      <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 rounded border border-amber-300 whitespace-nowrap shadow-2xs z-10">
                        终审+评分一体
                      </span>
                      <div className="w-9 h-9 rounded-full bg-amber-50 border border-amber-300 text-amber-600 flex items-center justify-center shadow-2xs">
                        <Award className="w-5 h-5" />
                      </div>
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-200 text-[#1890ff] flex items-center justify-center font-bold text-xs shadow-2xs shrink-0">
                      {index}
                    </div>
                  )}

                  <div className="mt-2 w-full text-xs font-bold text-gray-900 leading-snug break-words">
                    {step.title}
                  </div>
                  {step.description ? (
                    <div className="mt-1 w-full text-[11px] text-gray-500 leading-normal break-words">
                      {step.description}
                    </div>
                  ) : null}
                </div>
                {index < flowSteps.length - 1 && (
                  <div className="w-4 shrink-0 h-[2px] bg-gray-200 mt-[17px] rounded-full" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  const createDefaultAuditNode = (level: number): AuditNode => ({
    id: 'an_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    nodeName: level === 1 ? '一级初审' : level === 2 ? '二级复核' : `${level}级签发`,
    approverRole: level === 1 ? '审核员' : level === 2 ? '审核员' : '系统管理员',
    assigneeSource: 'role',
    assigneeUserName: '',
    rejectStrategy: 'return_submitter',
    timeLimitMinutes: level === 1 ? 15 : level === 2 ? 30 : 45
  });

  // Audit Flow Handlers
  const handleFlowDepthChange = (depth: number) => {
    const newDepth = Math.max(1, Math.min(10, depth));
    setFormFlowDepth(newDepth);
    setFormAuditNodes(prev => {
      if (newDepth === prev.length) return prev;
      if (newDepth > prev.length) {
        const added: AuditNode[] = [];
        for (let i = prev.length; i < newDepth; i++) {
          added.push(createDefaultAuditNode(i + 1));
        }
        return [...prev, ...added];
      } else {
        return prev.slice(0, newDepth);
      }
    });
    setSelectedAuditNodeId(prev => prev || formAuditNodes[0]?.id || null);
  };

  const handleUpdateAuditNode = (index: number, updates: Partial<AuditNode>) => {
    setFormAuditNodes(prev => prev.map((node, i) => (i === index ? { ...node, ...updates } : node)));
  };

  // 模式一/二中间阶段、以及终审节点：纠正处理人来源与角色可选值（与 MT 对齐）
  useEffect(() => {
    setFormAuditNodes(prev => {
      let changed = false;
      const next = prev.map((node, index) => {
        const isSubmit = Boolean(node.isSubmitStage || node.nodeName === '上报人' || node.nodeName === '上报');
        if (isSubmit) return node;
        const isFinal = Boolean(node.isUnifiedFinalNode || index === prev.length - 1);

        // 终审：内部机构负责人 → 内部机构角色
        if (isFinal && node.assigneeSource === 'org_owner') {
          changed = true;
          return {
            ...node,
            assigneeSource: 'role' as const,
            ...buildApproverRoleUpdates([
              internalAuditRoleOptions.includes(node.approverRole || '')
                ? (node.approverRole as string)
                : internalAuditRoleOptions[0]
            ]),
            dynamicMechanism: '固定总机构管理员终审+评分'
          };
        }

        const isMode12Intermediate =
          (formAuditFlowMode === 'step_by_step' || formAuditFlowMode === 'max_n_steps') && !isFinal;
        if (!isMode12Intermediate) return node;

        let nextNode = node;
        if (node.assigneeSource === 'role' || !node.assigneeSource) {
          const validRoles = getApproverRoles(node, externalOrgRoleOptions);
          if (validRoles.length === 0) {
            changed = true;
            nextNode = { ...nextNode, ...buildApproverRoleUpdates([externalOrgRoleOptions[0]]) };
          } else if (
            (node.approverRoles?.join('、') || node.approverRole) !== validRoles.join('、')
          ) {
            changed = true;
            nextNode = { ...nextNode, ...buildApproverRoleUpdates(validRoles) };
          }
        }
        return nextNode;
      });
      return changed ? next : prev;
    });
  }, [formAuditFlowMode, formAuditNodes.length]);

  const handleAddAuditNode = () => {
    const nextLevel = formAuditNodes.length + 1;
    const newNode = createDefaultAuditNode(nextLevel);
    setFormAuditNodes(prev => [...prev, newNode]);
    setSelectedAuditNodeId(newNode.id);
    setFormFlowDepth(prev => prev + 1);
  };

  const handleDeleteAuditNode = (index: number) => {
    if (formAuditNodes.length <= 1) {
      alert('至少需要保留 1 个审批节点');
      return;
    }
    setFormAuditNodes(prev => {
      const next = prev.filter((_, i) => i !== index);
      setSelectedAuditNodeId(current => current === prev[index]?.id ? next[0]?.id || null : current);
      return next;
    });
    setFormFlowDepth(prev => prev - 1);
  };

  const handleToggleOrgSetting = (orgId: string) => {
    setFormOrgSettings(prev =>
      prev.map(org => (org.orgId === orgId ? { ...org, enabled: !org.enabled } : org))
    );
  };

  const handleBatchToggleOrgSettings = (enabled: boolean) => {
    setFormOrgSettings(prev => prev.map(org => ({ ...org, enabled })));
  };

  const resetOrgPickerState = () => {
    setOrgPickerSearch('');
    setIsOrgPickerOpen(false);
    setOrgPickerRootId('root_city');
    setOrgPickerGroupId('city_units');
  };

  useEffect(() => {
    if (!isOrgPickerOpen) return;

    const syncOrgPickerPosition = () => {
      const anchor = orgPickerAnchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const panelWidth = Math.min(560, window.innerWidth - 96);
      const left = Math.min(Math.max(24, rect.left), Math.max(24, window.innerWidth - panelWidth - 24));
      const top = Math.min(rect.bottom + 8, Math.max(24, window.innerHeight - 24));
      setOrgPickerPosition({ top, left });
    };

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (orgPickerAnchorRef.current?.contains(target)) return;
      if (orgPickerPanelRef.current?.contains(target)) return;
      setIsOrgPickerOpen(false);
    };

    syncOrgPickerPosition();
    window.addEventListener('resize', syncOrgPickerPosition);
    window.addEventListener('scroll', syncOrgPickerPosition, true);
    document.addEventListener('mousedown', handlePointerDown, true);
    document.addEventListener('touchstart', handlePointerDown, true);

    return () => {
      window.removeEventListener('resize', syncOrgPickerPosition);
      window.removeEventListener('scroll', syncOrgPickerPosition, true);
      document.removeEventListener('mousedown', handlePointerDown, true);
      document.removeEventListener('touchstart', handlePointerDown, true);
    };
  }, [isOrgPickerOpen]);

  useEffect(() => {
    if (!isExternalPersonPickerOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (externalPersonPickerRef.current?.contains(target)) return;
      setIsExternalPersonPickerOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown, true);
    document.addEventListener('touchstart', handlePointerDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown, true);
      document.removeEventListener('touchstart', handlePointerDown, true);
    };
  }, [isExternalPersonPickerOpen]);

  useEffect(() => {
    if (!isRolePickerOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (rolePickerRef.current?.contains(target)) return;
      setIsRolePickerOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown, true);
    document.addEventListener('touchstart', handlePointerDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown, true);
      document.removeEventListener('touchstart', handlePointerDown, true);
    };
  }, [isRolePickerOpen]);

  const selectedOrgSettings = formOrgSettings.filter(org => org.enabled);
  const orgPickerQuery = orgPickerSearch.trim().toLowerCase();
  const isOrgMatchedInPicker = (org?: OrgScopeSetting) =>
    !orgPickerQuery || !!org?.orgName.toLowerCase().includes(orgPickerQuery);

  const handleAddCustomOrg = () => {
    if (!newCustomOrgName.trim()) return;
    const newOrg: OrgScopeSetting = {
      orgId: 'org_' + Date.now(),
      orgName: newCustomOrgName.trim(),
      enabled: true
    };
    setFormOrgSettings(prev => [...prev, newOrg]);
    setNewCustomOrgName('');
  };

  const renderFormStatusSegment = (label = '启用状态 *') => (
    <div>
      <label className="block text-gray-700 font-medium mb-1">{label}</label>
      <div className="grid h-[31px] grid-cols-2 gap-1 rounded border border-gray-200 bg-gray-50 p-0.5">
        {(['启用', '停用'] as const).map(status => {
          const isActive = formScoreStatus === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setFormScoreStatus(status)}
              className={`rounded-[3px] border text-xs font-bold transition-colors cursor-pointer ${
                isActive
                  ? status === '启用'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm'
                    : 'bg-white text-gray-600 border-gray-300 shadow-sm'
                  : 'bg-transparent text-gray-500 border-transparent hover:bg-white hover:border-blue-200 hover:text-[#1E5ABB]'
              }`}
            >
              {status}
            </button>
          );
        })}
      </div>
    </div>
  );

  // Dynamically query enabled report templates from 'report_template' module
  const enabledReportTemplates = (dataStore.report_template || []).filter(
    t => t.status === '启用' && (t.templateType === '报送' || !t.templateType)
  );

  // Preview Modal State
  const [previewItem, setPreviewItem] = useState<ConfigModuleItem | null>(null);
  const [auditFlowPreviewItem, setAuditFlowPreviewItem] = useState<ConfigModuleItem | null>(null);

  // Score level helper handlers
  const getDefaultScoreForLevel = (index: number, totalScore = formTotalScore) => {
    const step = totalScore >= 100 ? 10 : Math.max(1, Math.round(totalScore * 0.2));
    return Math.max(0, totalScore - index * step);
  };

  /** 同组恰好保留一个默认等级 */
  const ensureOneDefaultScoreLevel = (levels: ScoreLevel[], preferIndex = 0): ScoreLevel[] => {
    if (levels.length === 0) return levels;
    if (levels.some(level => level.isDefault)) {
      let seen = false;
      return levels.map(level => {
        const isDefault = !!level.isDefault && !seen;
        if (isDefault) seen = true;
        return { ...level, isDefault };
      });
    }
    const target = Math.min(Math.max(0, preferIndex), levels.length - 1);
    return levels.map((level, i) => ({ ...level, isDefault: i === target }));
  };

  const handleLevelCountChange = (count: number) => {
    const newCount = Math.max(2, Math.min(10, count));
    setFormLevelCount(newCount);
    setFormScoreLevels(prev => {
      if (newCount === prev.length) return prev;
      if (newCount > prev.length) {
        const added: ScoreLevel[] = [];
        for (let i = prev.length; i < newCount; i++) {
          added.push({
            id: 'sl_' + Date.now() + '_' + i,
            levelName: `${i + 1}等`,
            score: getDefaultScoreForLevel(i),
            description: '请填写该等级的评定说明',
            isDefault: false
          });
        }
        return ensureOneDefaultScoreLevel([...prev, ...added], Math.floor(prev.length / 2));
      }
      return ensureOneDefaultScoreLevel(prev.slice(0, newCount), Math.min(newCount - 1, Math.floor(newCount / 2)));
    });
  };

  const handleUpdateScoreLevel = (index: number, updates: Partial<ScoreLevel>) => {
    setFormScoreLevels(prev => prev.map((item, i) => (i === index ? { ...item, ...updates } : item)));
  };

  /** 同组恰好一个默认等级：点选即切换 */
  const handleSetDefaultScoreLevel = (index: number) => {
    setFormScoreLevels(prev =>
      prev.map((item, i) => ({
        ...item,
        isDefault: i === index
      }))
    );
  };

  const handleAddScoreLevel = () => {
    const nextIdx = formScoreLevels.length + 1;
    setFormScoreLevels(prev => [
      ...prev,
      {
        id: 'sl_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        levelName: `${nextIdx}等`,
        score: getDefaultScoreForLevel(nextIdx - 1),
        description: '请填写该等级的评定说明',
        isDefault: false
      }
    ]);
    setFormLevelCount(prev => prev + 1);
  };

  const handleDeleteScoreLevel = (index: number) => {
    if (formScoreLevels.length <= 2) {
      alert('至少需要保留 2 个得分等级');
      return;
    }
    setFormScoreLevels(prev => {
      const next = prev.filter((_, i) => i !== index);
      const preferIndex = Math.min(index, next.length - 1);
      return ensureOneDefaultScoreLevel(next, preferIndex);
    });
    setFormLevelCount(prev => prev - 1);
  };

  const [draggingScoreLevelIndex, setDraggingScoreLevelIndex] = useState<number | null>(null);
  const handleDropScoreLevel = (targetIndex: number) => {
    if (draggingScoreLevelIndex === null || draggingScoreLevelIndex === targetIndex) {
      setDraggingScoreLevelIndex(null);
      return;
    }
    setFormScoreLevels(prev => {
      const next = [...prev];
      const [moved] = next.splice(draggingScoreLevelIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDraggingScoreLevelIndex(null);
  };

  // Field element handlers
  const handleAddField = (type: FieldType = 'text') => {
    const meta = getFieldTypeMeta(type);
    const newField: TemplateField = {
      id: 'f_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      name: type === 'static_text' ? '' : `${meta.label}${formFields.length + 1}`,
      type,
      required: type !== 'static_text',
      placeholder: getDefaultFieldPlaceholder(type),
      maxLength: type === 'text' ? TEXT_MAX_LENGTH_DEFAULT : undefined,
      options: type === 'identity'
        ? [...systemRoleOptions]
        : OPTION_FIELD_TYPES.includes(type)
          ? ['选项一', '选项二', '选项三']
          : undefined,
      linkFeatures: type === 'link' ? [...DEFAULT_LINK_FIELD_FEATURES] : undefined
    };
    setFormFields(prev => [...prev, newField]);
    setFieldAddNotice(`${meta.label}添加成功`);
  };

  const handleUpdateField = (index: number, updates: Partial<TemplateField>) => {
    setFormFields(prev => prev.map((f, i) => {
      if (i !== index) return f;
      if (isLockedField(f)) {
        const next = { ...f, ...updates };
        // 锁定字段不可改类型 / 多行属性 / 锁定标记
        next.type = f.type;
        next.multiline = f.multiline;
        next.locked = true;
        if (isRequiredLockedField(f)) next.required = true;
        return next;
      }
      const next = { ...f, ...updates };
      if (next.type === 'file') next.placeholder = FILE_FIELD_HINT;
      return next;
    }));
  };

  const handleDeleteField = (index: number) => {
    if (isLockedField(formFields[index])) {
      alert('固定字段不可删除');
      return;
    }
    const removedFieldId = formFields[index]?.id;
    setFormFields(prev => prev.filter((_, i) => i !== index));
    if (removedFieldId) {
      setPreviewValues(prev => {
        const next = { ...prev };
        delete next[removedFieldId];
        return next;
      });
    }
  };

  const handlePreviewValueChange = (fieldId: string, value: string) => {
    setPreviewValues(prev => ({ ...prev, [fieldId]: value }));
  };

  const openPreviewItem = (item: ConfigModuleItem) => {
    // 增值业务不提供详情弹窗，仅卡片展示开通状态
    if (activeModule === 'value_added') return;
    // 审核流程走专用详情弹窗（与 MT 一致）
    if (activeModule === 'audit_flow') {
      setSelectedAuditFlowId(item.id);
      return;
    }
    setPreviewValues({});
    setPreviewItem(item);
  };

  const handleDropField = (targetIndex: number) => {
    if (draggingFieldIndex === null || draggingFieldIndex === targetIndex) {
      setDraggingFieldIndex(null);
      return;
    }
    if (isLockedField(formFields[draggingFieldIndex]) || isLockedField(formFields[targetIndex])) {
      setDraggingFieldIndex(null);
      return;
    }
    setFormFields(prev => {
      const next = [...prev];
      const [moved] = next.splice(draggingFieldIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDraggingFieldIndex(null);
  };

  const handleLoadStandardPreset = () => {
    const seed =
      formTemplateType === '激活'
        ? standardActivationFields
        : applyFixedFieldRule(standardReportFields);
    setFormFields(
      seed.map(field => ({
        ...field,
        options: field.options ? [...field.options] : undefined
      }))
    );
    setFieldAddNotice('已使用标准模板');
  };

  const [enabledGlobalTemplatesForDesigner, setEnabledGlobalTemplatesForDesigner] = useState<
    GlobalTemplateCatalogItem[]
  >(() => readEnabledGlobalTemplates(formTemplateType));

  React.useEffect(() => {
    const refresh = () => setEnabledGlobalTemplatesForDesigner(readEnabledGlobalTemplates(formTemplateType));
    refresh();
    void refreshGlobalTemplateCatalogFromApi().then(() => refresh());
    window.addEventListener(GLOBAL_TEMPLATE_CATALOG_EVENT, refresh as EventListener);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(() => {
      void refreshGlobalTemplateCatalogFromApi().then(() => refresh());
    }, 2000);
    return () => {
      window.removeEventListener(GLOBAL_TEMPLATE_CATALOG_EVENT, refresh as EventListener);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [formTemplateType]);

  const applyGlobalTemplateFields = (source: GlobalTemplateCatalogItem) => {
    const stamp = Date.now();
    const sourceFields = (Array.isArray(source.fields) ? source.fields : []) as TemplateField[];
    const copied = sourceFields.map((field, index) => {
      const next: TemplateField = {
        ...field,
        options: field.options ? [...field.options] : undefined,
        id: isLockedField(field) ? field.id : `fld_${stamp}_${index}`
      };
      return next;
    });
    setFormFields(
      formTemplateType === '激活' ? copied : applyFixedFieldRule(copied)
    );
    setFieldAddNotice(`已复制「${source.name}」的字段`);
  };

  const openGlobalTemplatePicker = () => {
    setDraftGlobalTemplateId(null);
    setGlobalTemplatePickerOpen(true);
  };

  const closeGlobalTemplatePicker = () => {
    setGlobalTemplatePickerOpen(false);
    setDraftGlobalTemplateId(null);
  };

  const confirmGlobalTemplatePicker = () => {
    const selected = enabledGlobalTemplatesForDesigner.find((t) => t.id === draftGlobalTemplateId);
    if (!selected) return;
    applyGlobalTemplateFields(selected);
    closeGlobalTemplatePicker();
  };

  /** 清空字段，恢复为初始状态（报送保留固定字段骨架） */
  const resetFormFieldsToInitial = () => {
    const emptyFields =
      formTemplateType === '激活'
        ? []
        : normalizeFixedFieldConstraints(applyFixedFieldRule([]));
    setFormFields(emptyFields);
    setFieldAddNotice('已清空字段，恢复为初始状态');
  };

  // Get active module title
  const currentModuleLabel = moduleList.find(m => m.id === activeModule)?.label || '配置项';
  const configModalModule = modalModuleOverride || activeModule;
  const configModalLabel =
    moduleList.find((m) => m.id === configModalModule)?.label || currentModuleLabel;

  React.useEffect(() => {
    if (!isModalOpen) setModalModuleOverride(null);
  }, [isModalOpen]);

  // Current list for active module
  const currentList = dataStore[activeModule] || (activeModule === 'data_dict' ? (dataStore.data_dict || []) : []);

  // Filtered list
  const filteredList = currentList.filter(item => {
    if (activeModule === 'report_template' && (item.templateType || '报送') !== templateTypeFilter) {
      return false;
    }

    const normalizedSearchQuery = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !normalizedSearchQuery ||
      item.name.toLowerCase().includes(normalizedSearchQuery) ||
      (item.description && item.description.toLowerCase().includes(normalizedSearchQuery)) ||
      (item.dictCode && item.dictCode.toLowerCase().includes(normalizedSearchQuery));

    if (activeModule === 'data_dict' && dictSubCategoryFilter !== 'all') {
      const cat = item.dictCategory || 'reject_reason';
      return matchesQuery && cat === dictSubCategoryFilter;
    }
    return matchesQuery;
  });

  const valueAddedSortRank = (item: ConfigModuleItem) =>
    item.activatedStatus === '已开通' ? 0 : 1;

  const parseConfigTimeMs = (value?: string) => {
    if (!value) return 0;
    const ms = new Date(value.trim().replace(/-/g, '/')).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  };
  const itemCreateTimeMs = (item: { createTime?: string; updateTime?: string }) =>
    parseConfigTimeMs(item.createTime || item.updateTime);
  /** 启用在前、停用在后；各组按创建时间倒序 */
  const compareEnabledThenCreateTimeDesc = (a: ConfigModuleItem, b: ConfigModuleItem) => {
    const aOff = a.status === '启用' ? 0 : 1;
    const bOff = b.status === '启用' ? 0 : 1;
    if (aOff !== bOff) return aOff - bOff;
    return itemCreateTimeMs(b) - itemCreateTimeMs(a);
  };

  const sortedConfigList =
    activeModule === 'report_template' ||
    activeModule === 'audit_score' ||
    activeModule === 'audit_flow' ||
    activeModule === 'data_dict'
      ? [...filteredList].sort(compareEnabledThenCreateTimeDesc)
      : activeModule === 'value_added'
        ? [...filteredList].sort((a, b) => valueAddedSortRank(a) - valueAddedSortRank(b))
        : filteredList;

  /** 链接提取三项改由套餐卡片展示，列表只展示其他增值业务 */
  const valueAddedDisplayList =
    activeModule === 'value_added'
      ? sortedConfigList.filter((item) => !isLinkExtractCapabilityItem(item))
      : sortedConfigList;

  const statsMetrics = (dataStore.stats_metric || []).filter(item => {
    if (metricCategoryFilter !== 'all' && item.metricCategory !== metricCategoryFilter) return false;
    if (!metricNameQuery) return true;
    const q = metricNameQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      (item.displayName || '').toLowerCase().includes(q)
    );
  });
  const activeMetricDetail = statsMetrics.find(item => item.id === selectedMetricId);
  const selectedAuditFlow = (dataStore.audit_flow || []).find(item => item.id === selectedAuditFlowId);
  const selectedAuditFlowPreviewData = selectedAuditFlow ? buildAuditFlowLinearPreviewData(selectedAuditFlow) : null;
  const selectedTemplate = (dataStore.report_template || []).find(item => item.id === selectedTemplateId);
  const auditFlowItems = dataStore.audit_flow || [];
  const enabledAuditFlows = auditFlowItems.filter(item => item.status === '启用');
  const defaultAuditFlow = enabledAuditFlows.find(item => item.isDefault);
  const orgCoverageUniverse = [{ orgId: 'root_city', orgName: '台中市网信办', enabled: true }, ...defaultOrgList];
  const configuredOrgIds = new Set(
    enabledAuditFlows
      .filter(item => item.orgApplyMode === 'specific_orgs')
      .flatMap(item => (item.orgSettings || []).filter(org => org.enabled).map(org => org.orgId))
  );
  const auditFlowCoverageSummary = {
    enabledFlowCount: enabledAuditFlows.length,
    specificOrgCount: configuredOrgIds.size,
    fallbackOrgCount: defaultAuditFlow ? Math.max(0, orgCoverageUniverse.length - configuredOrgIds.size) : 0,
    missingOrgCount: defaultAuditFlow ? 0 : Math.max(0, orgCoverageUniverse.length - configuredOrgIds.size),
  };

  const renderUserReportPreview = (
    fields: TemplateField[],
    emptyText = '请先配置表单字段',
    templateType: ConfigModuleItem['templateType'] = formTemplateType,
    variant: 'compact' | 'full' = 'compact',
    customTitle?: string,
    device: 'h5' | 'pc' = 'h5',
    onChangePcWidth?: (fieldId: string, width: PcFieldWidth | undefined) => void
  ) => {
    const titleText = customTitle || (templateType === '激活' ? '账号激活' : '快速上报');
    const isPc = device === 'pc';
    const fieldBox = isPc ? 'py-2 bg-white rounded-lg text-xs' : 'py-2.5 bg-white rounded-xl text-[13px]';

    const panel = (
      <div
        className={
          isPc
            ? 'bg-white rounded-lg border border-gray-200 overflow-hidden w-full max-w-[720px] mx-auto'
            : 'bg-[#F8FAFC] rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden w-full'
        }
      >
        {isPc ? (
          <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-3 select-none">
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-sm font-bold text-gray-800 truncate">{titleText}</span>
              {onChangePcWidth ? (
                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[11px] text-[#1E5ABB] shrink-0">
                  鼠标悬停字段，可切换整行 / 半行布局
                </span>
              ) : (
                <span className="text-[11px] text-gray-400 shrink-0">
                  带 <span className="text-rose-500">*</span> 为必填项
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="h-11 bg-[#1E5ABB] text-white flex items-center justify-center px-4 select-none">
            <span className="text-sm font-bold tracking-wide truncate max-w-[90%]">{titleText}</span>
          </div>
        )}

        <div
          className={
            isPc
              ? 'p-6 grid grid-cols-2 gap-x-5 gap-y-4 bg-white'
              : `p-3.5 sm:p-4 ${variant === 'full' ? 'space-y-3' : 'space-y-2.5'}`
          }
        >
          {fields.length === 0 ? (
            <div className={`py-12 text-center text-gray-400 text-xs bg-white rounded-xl border border-dashed border-gray-200 ${isPc ? 'col-span-2' : ''}`}>
              {emptyText}
            </div>
          ) : (
            fields.map((field, idx) => {
              const fieldValue = previewValues[field.id] || '';
              const meta = getFieldTypeMeta(field.type);
              const IconComp = meta.icon;
              const isLongText = field.type === 'text' && (
                !!field.multiline || /内容|摘要|简述|说明|情况|描述|详情/.test(field.name)
              );
              const autoWideOnPc = isAutoWideOnPc(field);
              const isWideOnPc = field.pcWidth ? field.pcWidth === 'full' : autoWideOnPc;
              const canSetPcWidth = isPc && !!onChangePcWidth;
              const selectOptions = field.options && field.options.length > 0
                ? field.options.filter(option => option.trim())
                : ['突发敏感事件', '网络舆情动态', '民生诉求建议'];
              const textLimit = field.type === 'text' && isValidMaxLength(field.maxLength) ? field.maxLength : undefined;

              return (
                <div
                  key={field.id || idx}
                  className={
                    isPc
                      ? `space-y-1.5 min-w-0 ${isWideOnPc ? 'col-span-2' : ''} ${
                          canSetPcWidth
                            ? 'relative group/pcw rounded-md outline-1 outline-dashed outline-offset-4 outline-transparent hover:outline-blue-300 transition-[outline-color]'
                            : ''
                        }`
                      : 'bg-white rounded-xl border border-gray-200/80 p-3 sm:p-3.5 space-y-2 shadow-2xs'
                  }
                >
                  {canSetPcWidth && (
                    <div className="absolute -top-1 right-0 z-10 flex items-center gap-1 opacity-0 pointer-events-none group-hover/pcw:opacity-100 group-hover/pcw:pointer-events-auto transition-opacity">
                      {field.pcWidth && (
                        <button
                          type="button"
                          onClick={() => onChangePcWidth(field.id, undefined)}
                          title="恢复为默认整行"
                          className="h-5 px-1.5 flex items-center gap-0.5 rounded border border-gray-200 bg-white text-[11px] text-gray-500 hover:text-[#1E5ABB] hover:border-blue-200 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          恢复默认
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const nextWide = !isWideOnPc;
                          onChangePcWidth(field.id, nextWide === autoWideOnPc ? undefined : nextWide ? 'full' : 'half');
                        }}
                        title="切换该字段在 PC 端占整行或半行，H5 端不受影响"
                        className="h-5 px-1.5 flex items-center gap-0.5 rounded border border-blue-200 bg-blue-50 text-[11px] font-medium text-[#1E5ABB] hover:bg-blue-100 cursor-pointer"
                      >
                        <MoveHorizontal className="w-3 h-3" />
                        {isWideOnPc ? '改为半行' : '改为整行'}
                      </button>
                    </div>
                  )}

                  {field.type !== 'static_text' && (
                    <label className="flex items-center justify-between gap-2">
                      <span className={`font-bold text-slate-800 flex items-center gap-1.5 min-w-0 ${isPc ? 'text-xs' : 'text-xs'}`}>
                        {field.type === 'text' ? (
                          <span className="w-4 h-4 text-blue-600 font-bold font-serif text-sm flex items-center justify-center shrink-0">T</span>
                        ) : field.type === 'number' ? (
                          <span className="w-4 h-4 text-[#1E5ABB] font-bold text-sm flex items-center justify-center shrink-0">#</span>
                        ) : (
                          <IconComp className="w-3.5 h-3.5 text-[#1E5ABB] shrink-0" />
                        )}
                        <span className="truncate">{field.name}</span>
                        {field.required && <span className="text-rose-500 font-bold ml-0.5 shrink-0">*</span>}
                      </span>
                    </label>
                  )}

                  {field.type === 'static_text' && (
                    <div className="flex items-start gap-1.5 px-3 py-2 rounded-lg bg-blue-50/70 border border-blue-100 text-xs leading-5 text-[#1E5ABB]">
                      <Info className="w-3.5 h-3.5 mt-[3px] shrink-0" />
                      <span className="whitespace-pre-wrap break-words min-w-0">{field.placeholder || '提示文本内容'}</span>
                    </div>
                  )}

                  {field.type === 'text' && (
                    <div className="relative">
                      {isLongText ? (
                        <textarea
                          rows={3}
                          maxLength={textLimit}
                          value={fieldValue}
                          onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                          placeholder={field.placeholder || '请输入上报内容描述'}
                          className={`w-full px-3 ${textLimit !== undefined ? 'pb-6' : ''} ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB] resize-none`}
                        />
                      ) : (
                        <input
                          type="text"
                          maxLength={textLimit}
                          value={fieldValue}
                          onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                          placeholder={field.placeholder || `请输入${field.name}`}
                          className={`w-full pl-3 ${textLimit !== undefined ? 'pr-16' : 'pr-3'} ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB]`}
                        />
                      )}
                      {textLimit !== undefined && (
                        <span
                          className={`pointer-events-none absolute right-3 text-[11px] ${
                            isLongText ? 'bottom-2' : 'top-1/2 -translate-y-1/2'
                          } ${fieldValue.length >= textLimit ? 'text-rose-500' : 'text-slate-400'}`}
                        >
                          {fieldValue.length}/{textLimit}
                        </span>
                      )}
                    </div>
                  )}

                  {field.type === 'number' && (
                    <input
                      type="number"
                      value={fieldValue}
                      onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                      placeholder={field.placeholder || '请输入数值'}
                      className={`w-full px-3 ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB]`}
                    />
                  )}

                  {['phone', 'id_card', 'bank_card', 'email'].includes(field.type) && (
                    <input
                      type={field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : 'text'}
                      value={fieldValue}
                      onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                      placeholder={field.placeholder || getDefaultFieldPlaceholder(field.type)}
                      className={`w-full px-3 ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB]`}
                    />
                  )}

                  {field.type === 'address' && (
                    <textarea
                      rows={3}
                      value={fieldValue}
                      onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                      placeholder={field.placeholder || getDefaultFieldPlaceholder(field.type)}
                      className={`w-full px-3 ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB] resize-none`}
                    />
                  )}

                  {field.type === 'gender' && (
                    <div className="grid grid-cols-2 gap-2">
                      {['男', '女'].map(option => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => handlePreviewValueChange(field.id, option)}
                          className={`px-3 py-2 text-xs rounded-md border font-bold ${
                            fieldValue === option
                              ? 'bg-blue-50 text-[#1E5ABB] border-blue-200'
                              : 'bg-white text-gray-600 border-gray-200'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  )}

                  {field.type === 'date' && (
                    <div className={`relative flex items-center border border-slate-200 px-3 ${fieldBox} focus-within:border-[#1E5ABB]`}>
                      <Calendar className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0 pointer-events-none" />
                      <input
                        type={fieldValue ? 'datetime-local' : 'text'}
                        onFocus={(e) => { e.currentTarget.type = 'datetime-local'; }}
                        onBlur={(e) => { if (!e.currentTarget.value) e.currentTarget.type = 'text'; }}
                        value={fieldValue}
                        onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                        placeholder={field.placeholder || '请选择事件发生或传播时间'}
                        className="w-full text-xs text-slate-700 bg-transparent focus:outline-none placeholder:text-slate-400 cursor-pointer"
                      />
                      <Calendar className="w-3.5 h-3.5 text-slate-700 ml-2 shrink-0 pointer-events-none" />
                    </div>
                  )}

                  {field.type === 'file' && (
                    <label className="block border border-dashed border-slate-300 rounded-xl px-4 py-4 text-center hover:border-blue-400 transition-colors cursor-pointer bg-white group">
                      <input
                        type="file"
                        className="sr-only"
                        onChange={(e) => handlePreviewValueChange(field.id, e.target.files?.[0]?.name || '')}
                      />
                      <Paperclip className="w-6 h-6 text-slate-400 -rotate-45 mx-auto mb-1.5 group-hover:text-[#1E5ABB] transition-colors stroke-[1.5]" />
                      <p className="text-[11px] font-medium text-slate-600 leading-relaxed max-w-[17rem] mx-auto px-1 break-words">
                        {fieldValue || '支持图片、文档，单文件≤20MB，单次附件最多 5 个'}
                      </p>
                    </label>
                  )}

                  {field.type === 'link' && (
                    <div className="flex items-center gap-2">
                      <div className={`relative flex-1 min-w-0 flex items-center border border-slate-200 px-3 ${fieldBox} focus-within:border-[#1E5ABB]`}>
                        <LinkIcon className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0 pointer-events-none" />
                        <input
                          type="url"
                          value={fieldValue}
                          onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                          placeholder={field.placeholder || 'https://...'}
                          className="w-full text-xs text-slate-700 bg-transparent focus:outline-none placeholder:text-slate-400"
                        />
                      </div>
                      {hasLinkAiExtract(field) ? (
                        <LinkAiExtractPreviewButton field={field} />
                      ) : hasLinkScreenshot(field) ? (
                        <LinkScreenshotPreviewButton />
                      ) : null}
                    </div>
                  )}

                  {field.type === 'select' && (
                    <div className="relative">
                      <select
                        value={fieldValue}
                        onChange={(e) => handlePreviewValueChange(field.id, e.target.value)}
                        className={`w-full appearance-none px-3 pr-8 ${fieldBox} border border-slate-200 text-slate-700 focus:outline-none focus:border-[#1E5ABB] cursor-pointer`}
                      >
                        <option value="">{field.placeholder || '请选择事件分类'}</option>
                        {selectOptions.map(option => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-800 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  )}

                  {field.type === 'identity' && (
                    <div className="flex flex-wrap gap-1.5">
                      {(field.options && field.options.length > 0 ? field.options : systemRoleOptions).map(option => {
                        const selectedRoles = fieldValue ? fieldValue.split('、').filter(Boolean) : [];
                        const checked = selectedRoles.includes(option);
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              const next = checked
                                ? selectedRoles.filter(role => role !== option)
                                : [...selectedRoles, option];
                              handlePreviewValueChange(field.id, next.join('、'));
                            }}
                            className={`px-2.5 py-1.5 text-[11px] rounded-md border font-bold ${
                              checked
                                ? 'bg-blue-50 text-[#1E5ABB] border-blue-200'
                                : 'bg-white text-gray-600 border-gray-200'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

      </div>
    );

    return panel;
  };

  const changePreviewDevice = (device: 'h5' | 'pc') => {
    setPreviewDevice(device);
    try {
      localStorage.setItem('v8_template_preview_device', device);
    } catch {
      // ignore storage failures
    }
  };

  const renderPreviewDeviceToggle = () => (
    <div className="inline-flex items-center rounded-md border border-gray-200 bg-white p-0.5">
      {([
        { id: 'h5', label: 'H5', icon: Smartphone },
        { id: 'pc', label: 'PC', icon: Monitor },
      ] as const).map(option => {
        const active = previewDevice === option.id;
        const OptionIcon = option.icon;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => changePreviewDevice(option.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
              active ? 'bg-[#1E5ABB] text-white' : 'text-gray-500 hover:text-[#1E5ABB]'
            }`}
          >
            <OptionIcon className="w-3.5 h-3.5" />
            {option.label}
          </button>
        );
      })}
    </div>
  );

  const enabledStatsMetrics = (dataStore.stats_metric || []).filter(item => item.status === '启用');
  const getMetricPageLabel = (page: MetricDisplayPage) => metricPageOptions.find(item => item.id === page)?.label || page;
  const getMetricCalcMeta = (calcType?: MetricCalcType) => metricCalcOptions.find(item => item.id === calcType) || metricCalcOptions[0];
  const getMetricCategoryLabel = (category?: MetricCategory) => metricCategoryOptions.find(item => item.id === category)?.label || '未分类';
  const getMetricPeriodLabel = (period?: ConfigModuleItem['period']) => metricPeriodOptions.find(item => item.id === period)?.label || '今日';
  const getDictCategoryMeta = (category?: string) => dictCategoryOptions.find(item => item.id === (category || 'reject_reason')) || dictCategoryOptions[0];
  const getDictCategoryBadge = (category?: string) => {
    const tone = getDictCategoryMeta(category).tone;
    if (tone === 'rose') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (tone === 'purple') return 'bg-purple-50 text-purple-700 border-purple-200';
    if (tone === 'blue') return 'bg-blue-50 text-blue-700 border-blue-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };
  const buildDictCode = (category: string, order?: number) => {
    const meta = getDictCategoryMeta(category);
    const nextOrder = order || ((dataStore.data_dict || []).filter(item => (item.dictCategory || 'reject_reason') === category).length + 1);
    return `${meta.codePrefix}${String(nextOrder).padStart(3, '0')}`;
  };

  const toggleMetricPage = (page: MetricDisplayPage) => {
    setMetricPages(prev =>
      prev.includes(page) ? prev.filter(item => item !== page) : [...prev, page]
    );
  };

  const openMetricModal = () => {
    setMetricEditingItem(null);
    setMetricName('');
    setMetricDisplayName('');
    setMetricCalcType('count');
    setMetricUnit('件');
    setMetricPeriod('today');
    setMetricPages(['home_kpi']);
    setMetricDesc('');
    setMetricModalOpen(true);
  };

  const handleSaveMetric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!metricName.trim() || metricPages.length === 0) return;

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const metricItem: ConfigModuleItem = {
      id: metricEditingItem?.id || String(Date.now()),
      name: metricName.trim(),
      displayName: metricDisplayName.trim() || metricName.trim(),
      calcType: metricCalcType,
      unit: metricUnit,
      period: metricPeriod,
      pages: metricPages,
      isDefault: metricEditingItem?.isDefault || false,
      status: '启用',
      updateTime: nowStr,
      description: metricDesc.trim() || getMetricCalcMeta(metricCalcType).description
    };

    setDataStore(prev => ({
      ...prev,
      stats_metric: metricEditingItem
        ? (prev.stats_metric || []).map(item => (item.id === metricEditingItem.id ? metricItem : item))
        : [...(prev.stats_metric || []), metricItem]
    }));
    setMetricModalOpen(false);
  };

  const handleMetricBindingChange = (binding: MetricDisplayBinding, metricId: string) => {
    const metric = (dataStore.stats_metric || []).find(item => item.id === metricId);
    if (!metric) return;
    setMetricBindings(prev =>
      prev.map(item =>
        item.page === binding.page && item.slotName === binding.slotName
          ? { ...item, metricId, metricName: metric.name }
          : item
      )
    );
  };

  const handleRestoreMetricDefaults = () => {
    const defaults = getDefaultMetricBindings();
    setMetricBindings(prev =>
      restoreTargetPage === 'all'
        ? defaults
        : [
            ...prev.filter(item => item.page !== restoreTargetPage),
            ...defaults.filter(item => item.page === restoreTargetPage)
          ]
    );
  };

  /** 审核流程 / 打分规则关联的报送模板：模板侧绑定 + 配置侧 relatedTemplateId / 全部通用 */
  const getLinkedReportTemplates = (
    source: ConfigModuleItem,
    templates: ConfigModuleItem[],
    bindKey: 'relatedFlowId' | 'relatedScoreRuleId'
  ) => {
    const reportTemplates = templates.filter((item) => (item.templateType || '报送') === '报送');
    const linked = new Map<string, ConfigModuleItem>();

    reportTemplates.forEach((item) => {
      if (item[bindKey] === source.id) linked.set(item.id, item);
    });

    const applyAll =
      source.templateApplyMode === 'all_report_templates' || source.relatedTemplateId === 'all_report_templates';
    if (applyAll) {
      reportTemplates.forEach((item) => linked.set(item.id, item));
    } else if (source.relatedTemplateId) {
      const matched = reportTemplates.find((item) => item.id === source.relatedTemplateId);
      if (matched) linked.set(matched.id, matched);
    }

    return Array.from(linked.values());
  };

  const formatLinkedTemplateNames = (templates: Array<{ name?: string }>) => {
    const names = templates.map((item) => item.name?.trim()).filter((name): name is string => Boolean(name));
    if (names.length === 0) return '';
    const maxShow = 5;
    if (names.length <= maxShow) return names.join('、');
    return `${names.slice(0, maxShow).join('、')}等 ${names.length} 个`;
  };

  /** 删除 / 停用共用：提示关联报送模板名称 */
  const buildLinkedTemplateConfirmMessage = (
    sourceName: string,
    templates: Array<{ name?: string }>,
    action: '停用' | '删除'
  ) => {
    const count = templates.length;
    const namesHint = formatLinkedTemplateNames(templates);
    const consequence =
      action === '停用'
        ? '停用后将解绑并停用这些模板，上报端将无法选用。确定停用？'
        : '删除后将解绑并停用这些模板，上报端将无法选用。确定删除？';
    return `「${sourceName}」已关联 ${count} 个报送模板${namesHint ? `：${namesHint}` : ''}。${consequence}`;
  };

  const disableLinkedReportTemplates = (
    prev: Record<string, ConfigModuleItem[]>,
    linkedIds: Set<string>,
    clearKey: 'relatedFlowId' | 'relatedScoreRuleId',
    now: string
  ) =>
    (prev.report_template || []).map((item) => {
      if (!linkedIds.has(item.id)) return item;
      return {
        ...item,
        [clearKey]: undefined,
        status: '停用' as const,
        isQuickReportTemplate: false,
        updateTime: now
      };
    });

  // Handle Toggle Status
  const handleToggleStatus = async (id: string) => {
    const list = dataStore[activeModule] || [];
    const targetItem = list.find((item) => item.id === id);
    if (!targetItem) return;

    // 打分规则系统默认项不支持启停；审核流程系统默认项允许启停（与 MT 机构侧一致）
    if (targetItem.isDefault && activeModule === 'audit_score') {
      await alertDialog('系统默认打分规则不支持启停。如需调整，请新建自定义打分规则。');
      return;
    }

    // 增值业务申请页已去掉启禁，仅展示开通状态
    if (activeModule === 'value_added') return;

    const newStatus = targetItem.status === '启用' ? '停用' : '启用';
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    // 应用端未开通时：禁止重新启用模式一/二（VIP）审核流程
    if (activeModule === 'audit_flow' && newStatus === '启用') {
      const mode = resolveAuditFlowMode(targetItem);
      if (!isExternalAuditProvisioned && isExternalDependentAuditFlowMode(mode)) {
        await alertDialog(
          '未开通外部审核功能，该 VIP 流程所依赖的外部审核暂不可用，暂时无法启用。请先开通外部审核后再启用。'
        );
        return;
      }
    }

    // 审核流程 / 打分规则停用：若有关联报送模板，先确认再解绑并停用
    if ((activeModule === 'audit_flow' || activeModule === 'audit_score') && newStatus === '停用') {
      const bindKey = activeModule === 'audit_flow' ? 'relatedFlowId' : 'relatedScoreRuleId';
      const linkedTemplates = getLinkedReportTemplates(targetItem, dataStore.report_template || [], bindKey);
      const kindLabel = activeModule === 'audit_flow' ? '审核流程' : '打分规则';

      if (activeModule === 'audit_score' && list.filter((item) => item.status === '启用').length <= 1) {
        alert('至少需要保留一组启用中的审核打分规则');
        return;
      }

      if (linkedTemplates.length > 0) {
        const confirmed = await confirmDialog(
          buildLinkedTemplateConfirmMessage(targetItem.name, linkedTemplates, '停用'),
          { title: `${kindLabel}停用确认`, okText: '确认停用', danger: true }
        );
        if (!confirmed) return;

        const linkedIds = new Set(linkedTemplates.map((item) => item.id));
        setDataStore((prev) => ({
          ...prev,
          [activeModule]: (prev[activeModule] || []).map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: '停用' as const,
                  relatedTemplateId: undefined,
                  relatedTemplateName: undefined,
                  updateTime: nowStr
                }
              : item
          ),
          report_template: disableLinkedReportTemplates(prev, linkedIds, bindKey, nowStr)
        }));
        return;
      }
    }

    // 报送模板启用前须关联打分规则与审核流程；应用端未开通时还拦截模式一/二依赖
    if (
      activeModule === 'report_template' &&
      newStatus === '启用' &&
      (targetItem.templateType || '报送') === '报送'
    ) {
      const resolveTemplateBoundFlow = () => {
        if (targetItem.relatedFlowId) {
          return (dataStore.audit_flow || []).find((flow) => flow.id === targetItem.relatedFlowId);
        }
        const byApply = (dataStore.audit_flow || []).find((flow) => {
          if (flow.status !== '启用') return false;
          const applyAll =
            flow.templateApplyMode === 'all_report_templates' ||
            flow.relatedTemplateId === 'all_report_templates';
          return applyAll || flow.relatedTemplateId === targetItem.id;
        });
        if (byApply) return byApply;
        const fallbackId = targetItem.id === '3' ? '602' : '601';
        return (dataStore.audit_flow || []).find((flow) => flow.id === fallbackId);
      };

      const boundFlow = resolveTemplateBoundFlow();
      if (!isExternalAuditProvisioned && boundFlow) {
        const mode = resolveAuditFlowMode(boundFlow);
        if (mode === 'step_by_step' || mode === 'max_n_steps') {
          await alertDialog(
            '未开通外部审核功能，当前模板关联的审核流程依赖外部审核，暂时无法启用。请先开通外部审核，或更换流程后再启用。'
          );
          return;
        }
      }

      if (!targetItem.relatedScoreRuleId || !targetItem.relatedFlowId) {
        const missing =
          !targetItem.relatedScoreRuleId && !targetItem.relatedFlowId
            ? '打分规则和审核流程'
            : !targetItem.relatedScoreRuleId
              ? '打分规则'
              : '审核流程';
        await alertDialog(`请先在右侧「其他业务配置」关联${missing}并保存，再启用该模板`);
        return;
      }
    }

    setDataStore((prev) => {
      const moduleList = prev[activeModule] || [];

      // Special constraint for audit_score: Only 1 rule group can be enabled at a time!
      if (activeModule === 'audit_score' && newStatus === '启用') {
        return {
          ...prev,
          audit_score: moduleList.map((item) => ({
            ...item,
            status: item.id === id ? '启用' : '停用',
            updateTime: item.id === id ? nowStr : item.updateTime
          }))
        };
      }

      return {
        ...prev,
        [activeModule]: moduleList.map((item) =>
          item.id === id
            ? {
                ...item,
                status: newStatus,
                ...(activeModule === 'report_template' && newStatus === '停用'
                  ? { isQuickReportTemplate: false }
                  : {}),
                updateTime: nowStr
              }
            : item
        )
      };
    });
  };

  /** 机构侧：设为 / 取消快捷上报模板（报送类唯一） */
  const handleToggleQuickReportTemplate = async (item: ConfigModuleItem) => {
    if ((item.templateType || '报送') !== '报送') return;

    if (item.isQuickReportTemplate) {
      setDataStore((prev) => ({
        ...prev,
        report_template: (prev.report_template || []).map((tpl) =>
          tpl.id === item.id ? { ...tpl, isQuickReportTemplate: false } : tpl
        )
      }));
      showConfigToast('已取消快捷上报模板');
      return;
    }

    if (item.status !== '启用') {
      await alertDialog('请先启用该模板，再设为快捷上报模板');
      return;
    }

    setDataStore((prev) => ({
      ...prev,
      report_template: (prev.report_template || []).map((tpl) => ({
        ...tpl,
        isQuickReportTemplate:
          (tpl.templateType || '报送') === '报送' ? tpl.id === item.id : Boolean(tpl.isQuickReportTemplate)
      }))
    }));
    showConfigToast(`已设「${item.name}」为快捷上报模板`);
  };

  // Handle Delete（审核流程 / 打分规则与停用校验一致：有关联报送模板时需确认并解绑停用）
  const handleDelete = async (item: ConfigModuleItem) => {
    // 模板均为机构自有，可删除；其它模块系统默认项仍不可删
    if (item.isDefault && activeModule !== 'report_template') {
      await alertDialog('系统默认配置项受平台全局管控，机构端不可删除！');
      return;
    }

    if (activeModule === 'audit_flow' || activeModule === 'audit_score') {
      const bindKey = activeModule === 'audit_flow' ? 'relatedFlowId' : 'relatedScoreRuleId';
      const kindLabel = activeModule === 'audit_flow' ? '审核流程' : '打分规则';
      const linkedTemplates = getLinkedReportTemplates(item, dataStore.report_template || [], bindKey);
      const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

      if (linkedTemplates.length > 0) {
        const confirmed = await confirmDialog(
          buildLinkedTemplateConfirmMessage(item.name, linkedTemplates, '删除'),
          { title: `${kindLabel}删除确认`, okText: '确认删除', danger: true }
        );
        if (!confirmed) return;

        const linkedIds = new Set(linkedTemplates.map((tpl) => tpl.id));
        setDataStore((prev) => ({
          ...prev,
          [activeModule]: (prev[activeModule] || []).filter((i) => i.id !== item.id),
          report_template: disableLinkedReportTemplates(prev, linkedIds, bindKey, nowStr)
        }));
        return;
      }

      const confirmed = await confirmDialog(`确定要删除${kindLabel}“${item.name}”吗？`, {
        title: `${kindLabel}删除确认`,
        okText: '确认删除',
        danger: true
      });
      if (!confirmed) return;
      setDataStore((prev) => ({
        ...prev,
        [activeModule]: (prev[activeModule] || []).filter((i) => i.id !== item.id)
      }));
      return;
    }

    if (await confirmDialog(`确定要删除配置项“${item.name}”吗？`, { title: '删除确认', okText: '确认删除', danger: true })) {
      setDataStore((prev) => ({
        ...prev,
        [activeModule]: prev[activeModule].filter((i) => i.id !== item.id)
      }));
    }
  };

  const isTemplateNameTaken = (name: string, type: '报送' | '激活', excludeId?: string) =>
    (dataStore.report_template || []).some(
      t => t.id !== excludeId && (t.templateType || '报送') === type && t.name.trim() === name
    );

  /** 「{原名} - 副本」已存在时依次追加数字：副本2、副本3… */
  const nextCopyName = (tpl: ConfigModuleItem) => {
    const base = `${(tpl.name || '').replace(/ - 副本\d*$/, '')} - 副本`;
    let name = base;
    for (let n = 2; isTemplateNameTaken(name, (tpl.templateType as '报送' | '激活') || '报送'); n++) {
      name = `${base}${n}`;
    }
    return name;
  };

  // Template Detail Page Handlers
  const openAddTemplatePage = () => {
    const targetType = templateTypeFilter === '激活' ? '激活' : '报送';
    setEditingItem(null);
    setFormName('');
    setFormTemplateType(targetType);
    setFormDesc('');
    setFormScoreStatus('停用');
    setPreviewValues({});
    const seedFields =
      targetType === '激活'
        ? standardActivationFields
        : applyFixedFieldRule(standardReportFields);
    setFormFields(
      seedFields.map(field => ({
        ...field,
        options: field.options ? [...field.options] : undefined
      }))
    );
    setTemplateDetailMode('create');
    setIsTemplateDetailPageOpen(true);
  };

  const openEditTemplatePage = (item: ConfigModuleItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormTemplateType(item.templateType || '报送');
    setFormDesc(item.description || '');
    setFormScoreStatus(item.status);
    setPreviewValues({});
    if (item.fields && item.fields.length > 0) {
      setFormFields(item.fields);
    } else {
      handleLoadStandardPreset();
    }
    setTemplateDetailMode('edit');
    setIsTemplateDetailPageOpen(true);
  };

  const openViewTemplatePage = (item: ConfigModuleItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormTemplateType(item.templateType || '报送');
    setFormDesc(item.description || '');
    setFormScoreStatus(item.status);
    setPreviewValues({});
    setFormFields(item.fields && item.fields.length > 0 ? item.fields : []);
    setTemplateDetailMode('edit');
    setIsTemplateDetailPageOpen(true);
  };

  const handleCloneDefaultTemplate = () => {
    setEditingItem(null);
    setFormName(`${formName} (自定义副本)`);
    setFormFields(formFields.map(f => ({ ...f, id: `f_${Date.now()}_${Math.random().toString(36).substring(2, 7)}` })));
    setTemplateDetailMode('create');
    showConfigToast('已基于该模板复制生成副本，您可自由调整字段并保存');
  };

  const handleDuplicateTemplate = (item: ConfigModuleItem) => {
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const copied = (item.fields || []).map(f => ({ ...f }));
    const duplicatedFields = (
      (item.templateType || '报送') === '报送' ? applyFixedFieldRule(copied) : copied
    ).map(f => ({
      ...f,
      id: isFixedReportField(f.id) || f.locked ? f.id : `f_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    }));
    const newItem: ConfigModuleItem = {
      id: String(Date.now()),
      name: nextCopyName(item),
      templateType: item.templateType || '报送',
      isDefault: false,
      isQuickReportTemplate: false,
      status: item.status || '停用',
      createTime: nowStr,
      updateTime: nowStr,
      description: item.description || '',
      fields: duplicatedFields,
      relatedScoreRuleId: item.relatedScoreRuleId,
      relatedFlowId: item.relatedFlowId,
      scoreTiming: item.scoreTiming,
      syncToPerformance: item.syncToPerformance
    };
    setDataStore(prev => ({
      ...prev,
      report_template: [...(prev.report_template || []), newItem]
    }));
    setSelectedTemplateId(newItem.id);
    showConfigToast(`已成功复制模板「${item.name}」`);
  };

  const handleSaveTemplateDetailPage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!formName.trim()) {
      alert('请输入模板名称');
      return;
    }
    if (formFields.length === 0) {
      alert('请至少配置一个表单字段');
      return;
    }
    const emptyField = formFields.find(
      f => f.type !== 'static_text' && !f.name.trim()
    );
    if (emptyField) {
      alert('存在未命名的表单字段，请完善字段名称');
      return;
    }
    const emptyOptionField = formFields.find(
      f => OPTION_FIELD_TYPES.includes(f.type) && !(f.options || []).some(o => o.trim())
    );
    if (emptyOptionField) {
      alert(`字段「${emptyOptionField.name || '未命名字段'}」至少需要配置一个选项`);
      return;
    }
    if (formFields.some(f => f.type === 'static_text' && !(f.placeholder || '').trim())) {
      alert('请填写静态提示文本的内容');
      return;
    }
    const badLengthField = formFields.find(f => f.type === 'text' && !isValidMaxLength(f.maxLength));
    if (badLengthField) {
      alert(`字段「${badLengthField.name || '未命名字段'}」的字数上限需为 1–${TEXT_MAX_LENGTH_LIMIT} 的整数`);
      return;
    }
    if (
      isTemplateNameTaken(
        formName.trim(),
        formTemplateType,
        editingItem ? editingItem.id : undefined
      )
    ) {
      alert(`模板名称「${formName.trim()}」已存在，请更换名称`);
      return;
    }

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const savedFields =
      formTemplateType === '报送'
        ? normalizeFixedFieldConstraints(formFields)
        : formFields;

    if (editingItem) {
      setDataStore(prev => ({
        ...prev,
        report_template: (prev.report_template || []).map(item =>
          item.id === editingItem.id
            ? {
                ...item,
                name: formName.trim(),
                templateType: formTemplateType,
                isDefault: false,
                status: formScoreStatus,
                ...(formScoreStatus === '停用' || formTemplateType !== '报送'
                  ? { isQuickReportTemplate: false }
                  : {}),
                description: formDesc.trim(),
                updateTime: nowStr,
                fields: savedFields
              }
            : item
        )
      }));
      showConfigToast(`模板「${formName.trim()}」配置已成功保存！`);
    } else {
      const newItem: ConfigModuleItem = {
        id: String(Date.now()),
        name: formName.trim(),
        templateType: formTemplateType,
        isDefault: false,
        isQuickReportTemplate: false,
        status: formScoreStatus,
        createTime: nowStr,
        updateTime: nowStr,
        description: formDesc.trim() || `${formTemplateType}模板配置`,
        fields: savedFields
      };
      setDataStore(prev => ({
        ...prev,
        report_template: [...(prev.report_template || []), newItem]
      }));
      showConfigToast(
        formTemplateType === '报送'
          ? `新增模板「${formName.trim()}」已保存，当前为停用。请关联打分规则和审核流程后再启用`
          : `新增模板「${formName.trim()}」已成功保存，当前为停用状态`
      );
    }
    setGlobalTemplatePickerOpen(false);
    setIsTemplateDetailPageOpen(false);
    setEditingItem(null);
  };

  const auditFlowSnapshot = (
    name: string,
    desc: string,
    status: '启用' | '停用',
    mode: AuditFlowMode,
    depth: number,
    nodes: AuditNode[]
  ) => JSON.stringify({ name: name.trim(), desc, status, mode, depth, nodes });

  const rememberAuditFlowBaseline = (
    name: string,
    desc: string,
    status: '启用' | '停用',
    mode: AuditFlowMode,
    depth: number,
    nodes: AuditNode[]
  ) => {
    flowModeDraftsRef.current = {};
    auditFlowBaselineRef.current = auditFlowSnapshot(name, desc, status, mode, depth, nodes);
  };

  const auditFlowModePreset = (mode: AuditFlowMode) => {
    if (mode === 'step_by_step') {
      return {
        name: '逐级审核流程（组织树自适应）',
        desc: '本级机构提报后沿组织树逐级向上传递审核，最终由总机构终审',
      };
    }
    if (mode === 'max_n_steps') {
      return {
        name: '最多3级快速审核流程',
        desc: '【上限截断】下级机构提报后最多经过3个中间机构审核后直达',
      };
    }
    return {
      name: '直达总机构审核通道',
      desc: '【扁平直审】无需下级或中间机构审核，上报人提报后直接由总',
    };
  };

  const isAuditFlowDirty = () => {
    if (!auditFlowBaselineRef.current) return false;
    let baseline: {
      name: string;
      desc: string;
      status: '启用' | '停用';
      mode: AuditFlowMode;
      depth: number;
      nodes: AuditNode[];
    };
    try {
      baseline = JSON.parse(auditFlowBaselineRef.current);
    } catch {
      return true;
    }
    const sameNodes = (left: AuditNode[], right: AuditNode[]) =>
      JSON.stringify(left) === JSON.stringify(right);
    const currentDepth = formMaxIntermediateNodes || formFlowDepth || 3;
    if (formAuditFlowMode === baseline.mode) {
      if (
        auditFlowSnapshot(
          formName,
          formDesc,
          formScoreStatus,
          formAuditFlowMode,
          currentDepth,
          formAuditNodes
        ) !== auditFlowBaselineRef.current
      ) {
        return true;
      }
    } else {
      const preset = auditFlowModePreset(formAuditFlowMode);
      if (
        formName.trim() !== preset.name ||
        formDesc !== preset.desc ||
        formScoreStatus !== baseline.status
      ) {
        return true;
      }
      if (
        !sameNodes(
          formAuditNodes,
          buildDefaultFlowNodes(formAuditFlowMode, currentDepth, formFlowLevelDirection)
        )
      ) {
        return true;
      }
      if (
        formAuditFlowMode === 'max_n_steps' &&
        (currentDepth !== 3 || formFlowLevelDirection !== 'up')
      ) {
        return true;
      }
    }
    return (
      Object.entries(flowModeDraftsRef.current) as Array<[AuditFlowMode, AuditFlowModeDraft]>
    ).some(([mode, draft]) => {
      if (mode === formAuditFlowMode) return false;
      if (mode === baseline.mode) {
        if (!sameNodes(draft.nodes, baseline.nodes)) return true;
        return mode === 'max_n_steps' && draft.depth !== baseline.depth;
      }
      if (
        !sameNodes(
          draft.nodes,
          buildDefaultFlowNodes(mode, draft.depth, draft.direction || 'up')
        )
      ) {
        return true;
      }
      return mode === 'max_n_steps' && (draft.depth !== 3 || (draft.direction || 'up') !== 'up');
    });
  };

  const requestCloseConfigModal = async () => {
    if (configModalModule === 'audit_flow' && isAuditFlowDirty()) {
      const confirmed = await confirmDialog(
        editingItem
          ? '已修改的内容尚未保存，退出后将不会保留。确认退出吗？'
          : '当前填写的内容尚未保存，退出后将不会保留。确认退出吗？',
        { title: '退出确认', okText: '确认退出', cancelText: '继续编辑' }
      );
      if (!confirmed) return;
    }
    flowModeDraftsRef.current = {};
    setModalModuleOverride(null);
    setIsModalOpen(false);
  };

  const isExternalAuditValueAddedItem = (item?: ConfigModuleItem | null) =>
    !!item &&
    ((item.name || '').includes('外部审核') || item.dictCode === 'VA_EXTERNAL_CONTACT_AUDIT');

  /** 应用端未开通：仍拦截模式一/二与模板关联；已开通后机构停用只控 PC/H5 入口，配置不锁 */
  const isExternalAuditProvisioned = (dataStore.value_added || []).some(
    (item) => isExternalAuditValueAddedItem(item) && item.activatedStatus === '已开通'
  );
  const isExternalAuditModeLocked = !isExternalAuditProvisioned;
  const isExternalDependentAuditFlowMode = (mode: AuditFlowMode) =>
    mode === 'step_by_step' || mode === 'max_n_steps';
  const isAuditFlowSaveLocked =
    activeModule === 'audit_flow' &&
    isExternalAuditModeLocked &&
    isExternalDependentAuditFlowMode(formAuditFlowMode);

  /** 外部审核改为未开通：同步停用 VIP 流程及关联报送模板（保留绑定） */
  const cascadeDisableVipFlowsAndTemplates = (
    prev: Record<string, ConfigModuleItem[]>,
    nowStr: string
  ): Record<string, ConfigModuleItem[]> => {
    const vipFlows = (prev.audit_flow || []).filter((flow) =>
      isExternalDependentAuditFlowMode(resolveAuditFlowMode(flow))
    );
    const vipFlowIds = new Set(vipFlows.map((flow) => flow.id));
    if (vipFlowIds.size === 0) return prev;

    const nextFlows = (prev.audit_flow || []).map((flow) =>
      vipFlowIds.has(flow.id) && flow.status === '启用'
        ? { ...flow, status: '停用' as const, updateTime: nowStr }
        : flow
    );

    const nextTemplates = (prev.report_template || []).map((tpl) => {
      if ((tpl.templateType || '报送') !== '报送' || tpl.status !== '启用') return tpl;
      const boundById = !!tpl.relatedFlowId && vipFlowIds.has(tpl.relatedFlowId);
      const boundByFlowApply = vipFlows.some((flow) => {
        const applyAll =
          flow.templateApplyMode === 'all_report_templates' ||
          flow.relatedTemplateId === 'all_report_templates';
        return applyAll || flow.relatedTemplateId === tpl.id;
      });
      if (!boundById && !boundByFlowApply) return tpl;
      return { ...tpl, status: '停用' as const, isQuickReportTemplate: false, updateTime: nowStr };
    });

    return {
      ...prev,
      audit_flow: nextFlows,
      report_template: nextTemplates
    };
  };

  const handleSwitchAuditFlowMode = (mode: AuditFlowMode, keepCurrentNameAndDesc = false) => {
    if (mode === formAuditFlowMode) return;
    flowModeDraftsRef.current[formAuditFlowMode] = {
      nodes: formAuditNodes.map(node => ({ ...node })),
      selectedId: selectedAuditNodeId,
      depth: formMaxIntermediateNodes || formFlowDepth || 3,
      direction: formFlowLevelDirection,
    };
    setFormAuditFlowMode(mode);
    setFormSimulatorScenario('depth_5');
    setSimResultStatus('idle');
    if (!keepCurrentNameAndDesc) {
      const preset = auditFlowModePreset(mode);
      setFormName(preset.name);
      setFormDesc(preset.desc);
    }

    const cached = flowModeDraftsRef.current[mode];
    if (cached) {
      const nodes = cached.nodes.map(node => ({ ...node }));
      setFormAuditNodes(nodes);
      setSelectedAuditNodeId(
        cached.selectedId && nodes.some(node => node.id === cached.selectedId)
          ? cached.selectedId
          : nodes[0]?.id || null
      );
      if (mode === 'max_n_steps') {
        setFormMaxIntermediateNodes(cached.depth);
        setFormFlowDepth(cached.depth);
        setFormFlowLevelDirection(cached.direction || 'up');
      }
      return;
    }

    const direction = mode === 'max_n_steps' ? 'up' : formFlowLevelDirection;
    if (mode === 'max_n_steps') setFormFlowLevelDirection('up');
    const depth = mode === 'max_n_steps' ? formMaxIntermediateNodes || 3 : mode === 'direct_headquarters' ? 2 : 3;
    const nodes = buildDefaultFlowNodes(mode, depth, direction);
    setFormAuditNodes(nodes);
    setSelectedAuditNodeId(nodes[0]?.id || null);
    setFormFlowDepth(depth);
    if (mode === 'max_n_steps') setFormMaxIntermediateNodes(depth);
  };

  const renameMaxNMiddleNode = (depth: number, direction: 'up' | 'down') => {
    setFormAuditNodes(prev =>
      prev.map(node => {
        if (node.id === 'an_202' || node.id === 'an202' || (node.nodeName || '').includes('中间机构') || (node.nodeName || '').includes('中继') || (node.nodeName || '').includes('外部组织流转')) {
          return { ...node, nodeName: maxNMiddleNodeName(depth, direction), dynamicMechanism: maxNMiddleNodeMechanism(direction) };
        }
        return node;
      })
    );
  };

  const handleMaxIntermediateNodesChange = (newCount: number) => {
    const val = Math.max(1, Math.min(5, newCount));
    setFormMaxIntermediateNodes(val);
    setFormFlowDepth(val);
    if (formAuditFlowMode === 'max_n_steps') {
      renameMaxNMiddleNode(val, formFlowLevelDirection);
      if (!editingItem || formName.includes('最多')) {
        setFormName(`最多${val}级快速审核流程`);
      }
    }
  };

  const handleMaxNDirectionChange = (direction: 'up' | 'down') => {
    setFormFlowLevelDirection(direction);
    if (formAuditFlowMode === 'max_n_steps') {
      renameMaxNMiddleNode(formMaxIntermediateNodes || formFlowDepth || 3, direction);
    }
  };

  // Handle Open Modal for Add / Edit（可从模板「其他业务配置」指定模块直接打开新增弹框，不跳转模块）
  // 注意：不能写成 onClick={openAddModal}，否则 React 会把 MouseEvent 当成 forcedModule
  const openAddModal = (forcedModule?: string) => {
    const moduleId = typeof forcedModule === 'string' ? forcedModule : activeModule;
    if (typeof forcedModule === 'string' && forcedModule !== activeModule) {
      setModalModuleOverride(forcedModule);
    } else {
      setModalModuleOverride(null);
    }
    if (moduleId === 'report_template') {
      openAddTemplatePage();
      return;
    }
    setEditingItem(null);
    setFormName('');
    setFormTemplateType('报送');
    setFormDesc('');
    setModalActiveTab('build');
    setPreviewValues({});

    if (moduleId === 'data_dict' || moduleId === 'reject_reason') {
      const targetCat = dictSubCategoryFilter !== 'all' ? dictSubCategoryFilter : 'reject_reason';
      const targetMeta = getDictCategoryMeta(targetCat);
      const count = (dataStore.data_dict || []).filter(i => (i.dictCategory || 'reject_reason') === targetCat).length + 1;
      setFormName('');
      setFormDictCategory(targetCat);
      setFormDictCategoryName(targetMeta.label);
      setFormDictCode(buildDictCode(targetCat, count));
      setFormSortOrder(count);
      setFormScoreStatus('启用');
      setFormDesc(
        targetCat === 'reject_reason'
          ? '审核驳回时展示给审核员选择，并作为退回原因同步给上报人。'
          : targetMeta.description
      );
    } else if (moduleId === 'audit_score') {
      setFormName('自定义百分制打分规则组');
      setFormDesc('按审核结果命中一个评分等级，设为启用后替代现有打分标准');
      setFormTotalScore(100);
      setFormLevelCount(5);
      setFormScoreStatus('启用');
      const defaultTpl = enabledReportTemplates[0];
      setFormRelatedTemplateId(defaultTpl ? defaultTpl.id : '1');
      setFormScoreLevels([
        { id: 'sl_1', levelName: '一等', score: 100, description: '特优级标准' },
        { id: 'sl_2', levelName: '二等', score: 90, description: '优秀级标准' },
        { id: 'sl_3', levelName: '三等', score: 80, description: '良好级标准', isDefault: true },
        { id: 'sl_4', levelName: '四等', score: 70, description: '合格级标准' },
        { id: 'sl_5', levelName: '五等', score: 60, description: '基本级标准' }
      ]);
    } else if (moduleId === 'audit_flow') {
      const defaultMode: AuditFlowMode = isExternalAuditProvisioned
        ? 'step_by_step'
        : 'direct_headquarters';
      const preset = auditFlowModePreset(defaultMode);
      const addName = preset.name;
      const addDesc = preset.desc;
      setFormName(addName);
      setFormDesc(addDesc);
      setFormScoreStatus('启用');
      const defaultTpl = enabledReportTemplates[0];
      setFormRelatedTemplateId(defaultTpl ? defaultTpl.id : '1');
      setFormTemplateApplyMode('all_report_templates');
      setFormAuditFlowMode(defaultMode);
      setFormMaxIntermediateNodes(3);
      setFormFlowLevelDirection('up');
      setFormSimulatorScenario('depth_5');
      setSimResultStatus('idle');
      setFormFlowDepth(3);
      setFormOrgApplyMode('all_orgs');
      setFormOrgSettings(defaultOrgList);
      setFormOwnerMissingStrategy('skip_to_next');
      setFormOwnerMissingFallbackRole('机构管理员');
      setFormOwnerMissingFallbackUserName('');
      resetOrgPickerState();
      const defaultFlowNodes = buildDefaultFlowNodes(defaultMode, 3);
      setFormAuditNodes(defaultFlowNodes);
      setSelectedAuditNodeId(defaultFlowNodes[0]?.id || null);
      rememberAuditFlowBaseline(addName, addDesc, '启用', defaultMode, 3, defaultFlowNodes);
    } else if (moduleId === 'evaluation_rule') {
      setFormName('人员考核配置');
      setFormDesc('用于配置人员月度目标上报量和数量、质量评分权重，考核页面按周期自动计算人员得分、等级和排名。');
      setFormEvalDimension('person');
      setFormEvalTarget('person');
      setFormCoverageTarget(80);
      setFormEnabledPeriods(['day', 'week', 'month', 'quarter', 'year']);
      applyEvaluationDayTarget(1);
      setFormEvalTotalScore(100);
      setFormEvalMetricRules(getDefaultEvaluationMetricRules('person'));
      setFormEvalGrades(defaultEvaluationGrades);
      setFormScoreStatus('启用');
      setFormIndicators([]);
    } else if (moduleId === 'value_added') {
      setFormName('');
      setFormDictCode(`VA_00${((dataStore.value_added || []).length + 1)}`);
      setFormDesc('请填写增值扩展业务功能介绍与申请条件说明...');
    } else {
      setFormFields([]);
    }
    setIsModalOpen(true);
  };

  const openEditModal = (item: ConfigModuleItem) => {
    if (activeModule === 'report_template') {
      openEditTemplatePage(item);
      return;
    }
    if (item.isDefault && activeModule !== 'evaluation_rule') {
      alert('系统默认配置受平台全局统一管控，机构端仅提供查看功能。如需个性化格式，请新建“自定义”规则。');
      openPreviewItem(item);
      return;
    }
    setEditingItem(item);
    setFormName(item.name);
    setFormTemplateType(item.templateType || '报送');
    setFormDesc(item.description || '');
    setModalActiveTab('build');
    setPreviewValues({});

    if (activeModule === 'data_dict' || activeModule === 'reject_reason') {
      setFormDictCategory(item.dictCategory || 'reject_reason');
      setFormDictCategoryName(item.dictCategoryName || '拒绝理由');
      setFormDictCode(item.dictCode || `DICT_${item.id}`);
      setFormSortOrder(item.sortOrder || 1);
      setFormScoreStatus(item.status);
    } else if (activeModule === 'value_added') {
      setFormDictCode(item.dictCode || `VA_${item.id}`);
    } else if (activeModule === 'report_template') {
      setFormScoreStatus(item.status);
      if (item.fields && item.fields.length > 0) {
        setFormFields(item.fields);
      } else {
        handleLoadStandardPreset();
      }
    } else if (activeModule === 'audit_score') {
      setFormTotalScore(item.totalScore || 100);
      setFormLevelCount(item.levelCount || (item.scoreLevels ? item.scoreLevels.length : 5));
      setFormScoreStatus(item.status);
      const defaultTpl = enabledReportTemplates[0];
      setFormRelatedTemplateId(item.relatedTemplateId || (defaultTpl ? defaultTpl.id : '1'));
      {
        const levels = item.scoreLevels && item.scoreLevels.length > 0 ? item.scoreLevels : [
          { id: 'sl_1', levelName: '一等', score: 30, description: '' },
          { id: 'sl_2', levelName: '二等', score: 25, description: '' },
          { id: 'sl_3', levelName: '三等', score: 20, description: '', isDefault: true },
          { id: 'sl_4', levelName: '四等', score: 15, description: '' },
          { id: 'sl_5', levelName: '五等', score: 10, description: '' }
        ];
        setFormScoreLevels(ensureOneDefaultScoreLevel(levels, Math.floor(levels.length / 2)));
      }
    } else if (activeModule === 'audit_flow') {
      setFormScoreStatus(item.status);
      const defaultTpl = enabledReportTemplates[0];
      setFormRelatedTemplateId(item.relatedTemplateId || (defaultTpl ? defaultTpl.id : '1'));
      setFormTemplateApplyMode(item.templateApplyMode || (item.relatedTemplateId === 'all_report_templates' ? 'all_report_templates' : 'single_template'));
      const mode = resolveAuditFlowMode(item);
      const direction = item.flowLevelDirection === 'down' ? 'down' : 'up';
      const depth = item.flowDepth || item.maxIntermediateNodes || 3;
      setFormAuditFlowMode(mode);
      setFormMaxIntermediateNodes(item.maxIntermediateNodes || depth || 3);
      setFormFlowLevelDirection(direction);
      setFormSimulatorScenario('depth_5');
      setSimResultStatus('idle');
      setFormFlowDepth(depth);
      setFormOrgApplyMode(item.orgApplyMode || 'all_orgs');
      setFormOrgSettings(item.orgSettings && item.orgSettings.length > 0 ? item.orgSettings : defaultOrgList);
      setFormOwnerMissingStrategy(item.ownerMissingStrategy || 'skip_to_next');
      setFormOwnerMissingFallbackRole(item.ownerMissingFallbackRole || '机构管理员');
      setFormOwnerMissingFallbackUserName(item.ownerMissingFallbackUserName || '');
      resetOrgPickerState();
      const editFlowNodes = (item.auditNodes && item.auditNodes.length > 0
        ? normalizeAuditFlowNodesForMode(mode, item.auditNodes, depth, direction)
        : buildDefaultFlowNodes(mode, depth, direction)
      ).map((node, index, nodes) => {
        const isSubmit =
          Boolean(node.isSubmitStage) || node.nodeName === '上报人' || node.nodeName === '上报';
        const isFinal = Boolean(node.isUnifiedFinalNode || (!isSubmit && index === nodes.length - 1));
        const isIntermediate =
          (mode === 'step_by_step' || mode === 'max_n_steps') && !isSubmit && !isFinal;
        if (!isIntermediate || node.assigneeSource !== 'user') return node;
        return {
          ...node,
          assigneeSource: 'org_owner' as const,
          assigneeUserName: undefined,
          assigneeOrgId: undefined,
          assigneeUsers: undefined,
          approverRole: '外部组织联系人'
        };
      });
      setFormAuditNodes(editFlowNodes);
      setSelectedAuditNodeId(editFlowNodes[0]?.id || null);
      rememberAuditFlowBaseline(
        item.name,
        item.description || '',
        item.status,
        mode,
        item.maxIntermediateNodes || depth || 3,
        editFlowNodes
      );
    } else if (activeModule === 'evaluation_rule') {
      const dim = item.evalDimension || 'category';
      setFormEvalDimension(dim);
      const target = item.evalTarget || (dim === 'org' ? 'org' : dim === 'category' ? 'category' : 'person');
      setFormEvalTarget(target);
      setFormCoverageTarget(item.coverageTarget || 80);
      setFormEnabledPeriods(item.enabledPeriods && item.enabledPeriods.length > 0 ? item.enabledPeriods : ['day', 'week', 'month', 'quarter', 'year']);
      const dayTarget = item.targetDay ?? item.targetValue ?? 1;
      setFormTargetDay(dayTarget);
      setFormTargetWeek(item.targetWeek ?? dayTarget * 7);
      setFormTargetMonth(item.targetMonth ?? dayTarget * 30);
      setFormTargetQuarter(item.targetQuarter ?? dayTarget * 90);
      setFormTargetYear(item.targetYear ?? dayTarget * 365);
      setFormCustomTargetPeriods(item.customTargetPeriods || []);
      setFormEvalTotalScore(item.evalTotalScore || 100);
      setFormEvalMetricRules(item.evalMetricRules && item.evalMetricRules.length > 0 ? item.evalMetricRules : getDefaultEvaluationMetricRules(target));
      setFormEvalGrades(item.evalGrades && item.evalGrades.length > 0 ? item.evalGrades : defaultEvaluationGrades);
      setFormScoreStatus(item.status);
      setFormIndicators([]);
    } else {
      setFormFields([]);
    }
    setIsModalOpen(true);
  };

  // Handle Save
  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    // 模板页快捷新增时以弹窗覆盖模块为准，避免依赖左侧已跳转的 activeModule
    const activeModule = configModalModule;

    if (activeModule === 'value_added') {
      const vaItem: ConfigModuleItem = {
        id: editingItem ? editingItem.id : String(Date.now()),
        name: formName.trim(),
        dictCategoryName: '增值业务',
        dictCode: formDictCode.trim() || `VA_${Date.now()}`,
        isDefault: editingItem ? editingItem.isDefault : false,
        status: editingItem ? editingItem.status : '启用',
        activatedStatus: editingItem?.activatedStatus || '已开通',
        updateTime: nowStr,
        description: formDesc.trim() || '自定义增值扩展业务配置与申请条件'
      };

      setDataStore(prev => ({
        ...prev,
        value_added: editingItem
          ? (prev.value_added || []).map(i => (i.id === editingItem.id ? vaItem : i))
          : [...(prev.value_added || []), vaItem]
      }));
      setIsModalOpen(false);
      return;
    }

    if (activeModule === 'data_dict' || activeModule === 'reject_reason') {
      const catMeta = getDictCategoryMeta(formDictCategory);
      const catName = catMeta.label || formDictCategoryName || '拒绝理由';
      const dictItem: ConfigModuleItem = {
        id: editingItem ? editingItem.id : String(Date.now()),
        name: formName.trim(),
        dictCategory: formDictCategory,
        dictCategoryName: catName,
        dictCode: formDictCode.trim() || buildDictCode(formDictCategory, formSortOrder),
        sortOrder: formSortOrder,
        isDefault: editingItem ? editingItem.isDefault : false,
        status: formScoreStatus,
        createTime: editingItem?.createTime || nowStr,
        updateTime: nowStr,
        description: formDesc.trim() || '自定义数据字典条目配置'
      };

      setDataStore(prev => ({
        ...prev,
        data_dict: editingItem
          ? (prev.data_dict || []).map(i => (i.id === editingItem.id ? dictItem : i))
          : [...(prev.data_dict || []), dictItem]
      }));
      setDictSubCategoryFilter(formDictCategory);
      setIsModalOpen(false);
      return;
    }

    if (activeModule === 'evaluation_rule') {
      const weightTotal = formEvalMetricRules.filter(rule => rule.enabled).reduce((sum, rule) => sum + (Number(rule.weight) || 0), 0);
      if (weightTotal !== 100) {
        alert('启用统计指标的权重合计需要等于 100%');
        return;
      }
      if (formEnabledPeriods.length === 0) {
        alert('请至少选择一个启用周期');
        return;
      }
      if (formEvalMetricRules.filter(rule => rule.enabled).length === 0) {
        alert('请至少启用一个统计指标');
        return;
      }
      const invalidGrade = formEvalGrades.some(grade => grade.minScore < 0 || grade.maxScore > formEvalTotalScore || grade.minScore > grade.maxScore);
      if (invalidGrade) {
        alert('考核等次分值区间需在 0 到总分值之间，且最小分不能大于最大分');
        return;
      }
      const evalDimensionMap: Record<EvaluationTarget, 'person' | 'org' | 'category'> = {
        person: 'person',
        org: 'org',
        category: 'category'
      };
      const evalItem: ConfigModuleItem = {
        id: editingItem ? editingItem.id : String(Date.now()),
        name: formName.trim(),
        isDefault: editingItem ? editingItem.isDefault : true,
        status: formScoreStatus,
        updateTime: nowStr,
        description: formDesc.trim() || '用于配置考核目标值和评分权重，考核管理页面按周期自动计算得分。',
        evalDimension: evalDimensionMap[formEvalTarget],
        evalTarget: formEvalTarget,
        targetDay: formTargetDay,
        targetWeek: formTargetWeek,
        targetMonth: formTargetMonth,
        targetQuarter: formTargetQuarter,
        targetYear: formTargetYear,
        customTargetPeriods: formCustomTargetPeriods,
        targetValue: formTargetMonth,
        coverageTarget: formEvalTarget === 'org' ? formCoverageTarget : undefined,
        quantityWeight: undefined,
        qualityWeight: undefined,
        coverageWeight: undefined,
        enabledPeriods: formEnabledPeriods,
        fixedFormula: '最终得分 = Σ（各启用统计指标按分段规则折算后的得分）',
        parameterDescription: '统计指标的原始计算方式来自统计指标库；考核配置页只维护目标、权重、评分分段和等次。',
        evalTotalScore: formEvalTotalScore,
        evalMetricRules: formEvalMetricRules,
        evalGrades: formEvalGrades,
        indicators: []
      };

      if (editingItem) {
        setDataStore(prev => ({
          ...prev,
          evaluation_rule: prev.evaluation_rule.map(i => (i.id === editingItem.id ? evalItem : i))
        }));
      } else {
        setDataStore(prev => ({
          ...prev,
          evaluation_rule: [...prev.evaluation_rule, evalItem]
        }));
      }
      setIsModalOpen(false);
      return;
    }

    if (activeModule === 'stats_metric') {
      const metricItem: ConfigModuleItem = {
        id: metricEditingItem ? metricEditingItem.id : String(Date.now()),
        name: metricName.trim(),
        displayName: metricDisplayName.trim() || metricName.trim(),
        calcType: metricCalcType,
        unit: metricUnit,
        period: metricPeriod,
        pages: metricPages,
        isDefault: metricEditingItem ? metricEditingItem.isDefault : false,
        status: '启用',
        updateTime: nowStr,
        description: metricDesc.trim() || getMetricCalcMeta(metricCalcType).description
      };

      setDataStore(prev => ({
        ...prev,
        stats_metric: metricEditingItem
          ? (prev.stats_metric || []).map(item => (item.id === metricEditingItem.id ? metricItem : item))
          : [...(prev.stats_metric || []), metricItem]
      }));
      setMetricModalOpen(false);
      return;
    }

    if (activeModule === 'audit_score') {
      const isEnabled = formScoreStatus === '启用';
      const relTplId = 'all_report_templates';
      const relTplName = '全部上报统一适用';
      const normalizedScoreLevels = ensureOneDefaultScoreLevel(
        formScoreLevels.map(level => ({
          ...level,
          levelName: level.levelName.trim(),
          description: level.description?.trim()
        })),
        Math.floor(formScoreLevels.length / 2)
      );
      const enabledScoreCount = (dataStore.audit_score || []).filter(item => item.status === '启用').length;

      if (formTotalScore <= 0) {
        alert('规则总分值必须大于 0');
        return;
      }

      if (normalizedScoreLevels.length < 2) {
        alert('至少需要配置 2 个互斥评分等级');
        return;
      }

      if (normalizedScoreLevels.some(level => !level.levelName)) {
        alert('评分等级名称不能为空');
        return;
      }

      if (normalizedScoreLevels.some(level => level.score < 0 || level.score > formTotalScore)) {
        alert(`每个评分等级的分值必须在 0 到 ${formTotalScore} 分之间`);
        return;
      }

      if (editingItem?.status === '启用' && formScoreStatus === '停用' && enabledScoreCount <= 1) {
        alert('至少需要保留一组启用中的审核打分规则');
        return;
      }

      if (editingItem?.status === '启用' && formScoreStatus === '停用') {
        const linkedTemplates = getLinkedReportTemplates(
          editingItem,
          dataStore.report_template || [],
          'relatedScoreRuleId'
        );
        if (linkedTemplates.length > 0) {
          const confirmed = await confirmDialog(
            buildLinkedTemplateConfirmMessage(
              formName.trim() || editingItem.name,
              linkedTemplates,
              '停用'
            ),
            { title: '打分规则停用确认', okText: '确认停用', danger: true }
          );
          if (!confirmed) return;
        }
        const linkedIds = new Set(linkedTemplates.map((item) => item.id));
        setDataStore((prev) => ({
          ...prev,
          audit_score: prev.audit_score.map((item) => {
            if (item.id !== editingItem.id) return item;
            return {
              ...item,
              name: formName.trim(),
              description: formDesc.trim(),
              status: '停用' as const,
              totalScore: formTotalScore,
              levelCount: normalizedScoreLevels.length,
              scoreLevels: normalizedScoreLevels,
              relatedTemplateId: undefined,
              relatedTemplateName: undefined,
              updateTime: nowStr
            };
          }),
          report_template: disableLinkedReportTemplates(prev, linkedIds, 'relatedScoreRuleId', nowStr)
        }));
        setIsModalOpen(false);
        return;
      }

      if (editingItem) {
        setDataStore(prev => ({
          ...prev,
          audit_score: prev.audit_score.map(item => {
            if (item.id === editingItem.id) {
              return {
                ...item,
                name: formName.trim(),
                description: formDesc.trim(),
                status: formScoreStatus,
                totalScore: formTotalScore,
                levelCount: normalizedScoreLevels.length,
                scoreLevels: normalizedScoreLevels,
                relatedTemplateId: relTplId,
                relatedTemplateName: relTplName,
                updateTime: nowStr
              };
            }
            return isEnabled ? { ...item, status: '停用' as const } : item;
          })
        }));
      } else {
        const newItem: ConfigModuleItem = {
          id: String(Date.now()),
          name: formName.trim(),
          isDefault: false,
          status: formScoreStatus,
          createTime: nowStr,
          updateTime: nowStr,
          description: formDesc.trim() || '自定义打分规则组',
          totalScore: formTotalScore,
          levelCount: normalizedScoreLevels.length,
          scoreLevels: normalizedScoreLevels,
          relatedTemplateId: relTplId,
          relatedTemplateName: relTplName
        };
        setDataStore(prev => ({
          ...prev,
          audit_score: [
            ...(isEnabled ? prev.audit_score.map(item => ({ ...item, status: '停用' as const })) : prev.audit_score),
            newItem
          ]
        }));
      }
      setIsModalOpen(false);
      return;
    }

    if (activeModule === 'audit_flow') {
      if (
        isExternalAuditModeLocked &&
        isExternalDependentAuditFlowMode(formAuditFlowMode)
      ) {
        await alertDialog('未开通外部审核功能，该模式所依赖的外部审核暂不可用，暂时无法使用。');
        return;
      }

      if (editingItem?.status === '启用' && formScoreStatus === '停用') {
        const sourceForLink: ConfigModuleItem = {
          ...editingItem,
          templateApplyMode: formTemplateApplyMode,
          relatedTemplateId:
            formTemplateApplyMode === 'all_report_templates'
              ? 'all_report_templates'
              : formRelatedTemplateId || editingItem.relatedTemplateId
        };
        const linkedTemplates = getLinkedReportTemplates(
          sourceForLink,
          dataStore.report_template || [],
          'relatedFlowId'
        );
        if (linkedTemplates.length > 0) {
          const confirmed = await confirmDialog(
            buildLinkedTemplateConfirmMessage(
              formName.trim() || editingItem.name,
              linkedTemplates,
              '停用'
            ),
            { title: '审核流程停用确认', okText: '确认停用', danger: true }
          );
          if (!confirmed) return;
        }
        const linkedIds = new Set(linkedTemplates.map((item) => item.id));
        setDataStore((prev) => ({
          ...prev,
          audit_flow: (prev.audit_flow || []).map((item) =>
            item.id === editingItem.id
              ? {
                  ...item,
                  name: formName.trim(),
                  description: formDesc.trim() || item.description,
                  status: '停用' as const,
                  relatedTemplateId: undefined,
                  relatedTemplateName: undefined,
                  updateTime: nowStr
                }
              : item
          ),
          report_template: disableLinkedReportTemplates(prev, linkedIds, 'relatedFlowId', nowStr)
        }));
        flowModeDraftsRef.current = {};
        auditFlowBaselineRef.current = null;
        setIsModalOpen(false);
        return;
      }

      if (editingItem) {
        const confirmed = await confirmDialog(
          '改动的流程只影响后续新增的相关上报，已经上报的流程不受影响。',
          { title: '保存确认', okText: '确认保存', cancelText: '取消' }
        );
        if (!confirmed) return;
      }

      const selTpl = (dataStore.report_template || []).find(t => t.id === formRelatedTemplateId);
      const relTplId = formTemplateApplyMode === 'all_report_templates'
        ? 'all_report_templates'
        : formRelatedTemplateId || (selTpl ? selTpl.id : '');
      const relTplName = formTemplateApplyMode === 'all_report_templates'
        ? '全部报送模板通用'
        : selTpl ? selTpl.name : (formRelatedTemplateId ? '关联上报模版' : '标准图文报送模板');

      const maxNDepth = formMaxIntermediateNodes || formFlowDepth || 3;
      const direction = formFlowLevelDirection === 'down' ? 'down' : 'up';
      let effectiveNodes: AuditNode[] = formAuditNodes.length >= 2
        ? formAuditNodes.map((n, idx) => {
            const isFinal = idx === formAuditNodes.length - 1 || Boolean(n.isUnifiedFinalNode);
            const isSubmit = Boolean(n.isSubmitStage) || n.nodeName === '上报人' || n.nodeName === '上报';
            return {
              ...n,
              isUnifiedFinalNode: isFinal ? true : n.isUnifiedFinalNode,
              missingRule: isFinal ? 'block' : isSubmit ? 'skip' : n.missingRule === 'block' ? 'block' : 'skip',
              ownerMissingStrategy: isFinal
                ? 'block_submit'
                : isSubmit
                  ? 'skip_to_next'
                  : n.missingRule === 'block' || n.ownerMissingStrategy === 'block_submit'
                    ? 'block_submit'
                    : 'skip_to_next',
            };
          })
        : buildDefaultFlowNodes(formAuditFlowMode, maxNDepth, direction);

      if (formAuditFlowMode === 'max_n_steps') {
        effectiveNodes = normalizeAuditFlowNodesForMode('max_n_steps', effectiveNodes, maxNDepth, direction);
      } else if (formAuditFlowMode === 'step_by_step') {
        effectiveNodes = collapseAdaptiveMiddleNodes(effectiveNodes);
      }

      const flowItem: ConfigModuleItem = {
        id: editingItem ? editingItem.id : String(Date.now()),
        name: formName.trim(),
        isDefault: editingItem ? editingItem.isDefault : false,
        status: formScoreStatus,
        createTime: editingItem?.createTime || nowStr,
        updateTime: nowStr,
        description: formDesc.trim() || '自定义审核流程层级规则',
        relatedTemplateId: relTplId,
        relatedTemplateName: relTplName,
        templateApplyMode: formTemplateApplyMode,
        auditFlowMode: formAuditFlowMode,
        flowMode: toMtFlowMode(formAuditFlowMode),
        maxIntermediateNodes: formAuditFlowMode === 'max_n_steps' ? maxNDepth : undefined,
        flowDepth: formAuditFlowMode === 'max_n_steps' ? maxNDepth : effectiveNodes.length,
        flowLevelDirection: formAuditFlowMode === 'max_n_steps' ? direction : undefined,
        auditNodes: effectiveNodes,
        orgApplyMode: formOrgApplyMode,
        orgSettings: formOrgSettings,
        ownerMissingStrategy: formOwnerMissingStrategy,
        ownerMissingFallbackRole: formOwnerMissingStrategy === 'fallback_role' ? formOwnerMissingFallbackRole : undefined,
        ownerMissingFallbackUserName: formOwnerMissingStrategy === 'fallback_user' ? formOwnerMissingFallbackUserName : undefined
      };

      if (editingItem) {
        setDataStore(prev => ({
          ...prev,
          audit_flow: (prev.audit_flow || []).map(i => (i.id === editingItem.id ? flowItem : i))
        }));
      } else {
        setDataStore(prev => ({
          ...prev,
          audit_flow: [...(prev.audit_flow || []), flowItem]
        }));
      }
      flowModeDraftsRef.current = {};
      auditFlowBaselineRef.current = null;
      setIsModalOpen(false);
      return;
    }

    if (editingItem) {
      setDataStore(prev => ({
        ...prev,
        [activeModule]: prev[activeModule].map(item =>
          item.id === editingItem.id
            ? {
                ...item,
                name: formName.trim(),
                templateType: activeModule === 'report_template' ? formTemplateType : item.templateType,
                status: activeModule === 'report_template' ? formScoreStatus : item.status,
                ...(activeModule === 'report_template' &&
                (formScoreStatus === '停用' || formTemplateType !== '报送')
                  ? { isQuickReportTemplate: false }
                  : {}),
                description: formDesc.trim(),
                updateTime: nowStr,
                fields: activeModule === 'report_template' ? formFields : item.fields
              }
            : item
        )
      }));
    } else {
      const newItem: ConfigModuleItem = {
        id: String(Date.now()),
        name: formName.trim(),
        templateType: activeModule === 'report_template' ? formTemplateType : undefined,
        isDefault: false,
        ...(activeModule === 'report_template' ? { isQuickReportTemplate: false } : {}),
        status: activeModule === 'report_template' ? formScoreStatus : '启用',
        createTime: nowStr,
        updateTime: nowStr,
        description: formDesc.trim() || '自定义模版配置',
        fields: activeModule === 'report_template' ? formFields : undefined
      };
      setDataStore(prev => ({
        ...prev,
        [activeModule]: [...prev[activeModule], newItem]
      }));
    }

    setIsModalOpen(false);
  };

  const currentModuleDesc =
    activeModule === 'report_template'
      ? '管理各业务报送模版与动态表单字段'
      : activeModule === 'audit_flow'
      ? '可视化设计多级审核流程链路、审批节点、责任人缺失兜底与适用机构范围'
      : activeModule === 'audit_score'
      ? '维护审核评分等级、各级分值标准、考核权重与打分触发时机规则'
      : activeModule === 'data_dict'
      ? '维护系统标准数据字典、驳回原由、信息分类、来源渠道与紧急程度代码'
      : activeModule === 'value_added'
      ? '展示系统当前支持的各项增值扩展功能及其详细功能介绍与开通申请'
      : '管理系统内的各类业务规则与数据配置';

  return (
    <div className="space-y-4">
      {/* Top Page Title - aligns with system-wide page layout */}
      <div>
        <h2 className="text-xl font-bold text-gray-800 tracking-tight">系统管理</h2>
        <p className="text-xs text-gray-400 mt-0.5">管理系统内的各类业务配置</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Left Navigation (切换导航放在左侧) */}
        <aside className="w-full lg:w-56 shrink-0 sticky top-4">
          {/* Sidebar Navigation Card - top aligned with right side card */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3 space-y-1.5">
            {moduleList.map(mod => {
              const isActive = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  onClick={() => {
                    setActiveModule(mod.id);
                    setSearchQuery('');
                    setGlobalTemplatePickerOpen(false);
                    setIsTemplateDetailPageOpen(false);
                    if (onNavigatePage) {
                      onNavigatePage('business-config', mod.id);
                    }
                  }}
                  className={`w-full text-left px-5 py-3 rounded-xl relative flex items-center transition-all duration-150 cursor-pointer text-sm ${
                    isActive
                      ? 'bg-[#F0F5FF] text-[#1E5ABB] font-bold'
                      : 'text-slate-700 font-normal hover:text-[#1E5ABB] hover:bg-slate-50'
                  }`}
                >
                  {/* Left Active Indicator Bar */}
                  {isActive && (
                    <span className="absolute left-2.5 top-2.5 bottom-2.5 w-1 bg-[#1E5ABB] rounded-full" />
                  )}
                  <span>{mod.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Content Area */}
        <section className="flex-1 min-w-0 w-full space-y-4">
          {/* Top Header — 模板新增/编辑页自带顶栏，此处隐藏以免双标题 */}
          {!isTemplateDetailPageOpen && (
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-gray-800 tracking-tight">
                  {currentModuleLabel}
                </h2>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-[#1E5ABB] font-medium border border-blue-100">
                  业务配置
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                {currentModuleDesc}
              </p>
            </div>

            {/* Right: Search and module actions */}
            <div className="flex items-center gap-2.5 min-w-0 self-start sm:self-auto">
              {['audit_flow', 'audit_score', 'data_dict'].includes(activeModule) && (
                <div className="relative min-w-0 w-52 xl:w-64">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => {
                      setSearchQuery(e.target.value);
                    }}
                    placeholder={
                      activeModule === 'data_dict'
                        ? '搜索字典名称、编码或描述...'
                        : activeModule === 'audit_flow'
                          ? '搜索审核流程名称或描述...'
                          : activeModule === 'audit_score'
                            ? '搜索审核打分规则名称或描述...'
                            : '搜索模板名称或描述...'
                    }
                    aria-label={
                      activeModule === 'data_dict'
                        ? '搜索字典名称、编码或描述'
                        : activeModule === 'audit_flow'
                          ? '搜索审核流程名称或描述'
                          : activeModule === 'audit_score'
                            ? '搜索审核打分规则名称或描述'
                            : '搜索模板名称或描述'
                    }
                    className="w-full pl-8 pr-8 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-gray-50/50 text-gray-700 placeholder:text-gray-400"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                      }}
                      aria-label="清空列表搜索"
                      title="清空搜索"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
                    >
                      <WinCloseIcon className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
              {activeModule === 'report_template' ? (
                <button
                  type="button"
                  onClick={openAddTemplatePage}
                  className="px-3.5 py-1.5 bg-[#1E5ABB] hover:bg-[#134092] text-white text-xs font-bold rounded shadow-2xs flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  title={templateTypeFilter === '激活' ? '新增激活模板' : '新增报送模板'}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增</span>
                </button>
              ) : (activeModule === 'audit_score' || activeModule === 'audit_flow' || activeModule === 'data_dict') && (
                <button
                  type="button"
                  onClick={() => openAddModal()}
                  className="px-3.5 py-1.5 bg-[#1E5ABB] hover:bg-[#134092] text-white text-xs font-bold rounded shadow-2xs flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {activeModule === 'audit_flow'
                      ? '新增审核流程'
                      : activeModule === 'audit_score'
                        ? '新增打分规则'
                        : '新增'}
                  </span>
                </button>
              )}
            </div>
          </div>
          )}

          {/* Main Card: Dynamic Detail View */}
          <div className={`w-full bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between min-h-[460px] ${isTemplateDetailPageOpen ? 'space-y-7' : 'space-y-4'}`}>
          <div className={isTemplateDetailPageOpen ? 'space-y-7' : 'space-y-4'}>
            {/* Action Bar / Search & Add Toolbar for Modules (hidden when editing/viewing template detail page) */}
            {!isTemplateDetailPageOpen && (
              activeModule === 'report_template' ? null : activeModule === 'audit_flow' ? null : activeModule === 'audit_score' ? null : activeModule === 'data_dict' ? (
                <div className="pb-1">
                  {/* Sub-category Tabs */}
                  <div className="inline-flex items-center gap-1 p-1 bg-gray-100 border border-gray-200 rounded-lg flex-wrap">
                    {dictCategoryTabOptions.map(option => {
                      const tab = {
                        ...option,
                        count: (dataStore.data_dict || []).filter(i => (i.dictCategory || 'reject_reason') === option.id).length,
                        isHighlight: option.id === 'reject_reason'
                      };
                      const isActive = dictSubCategoryFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setDictSubCategoryFilter(tab.id)}
                          className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors flex items-center space-x-1.5 ${
                            isActive
                              ? 'bg-white text-[#1E5ABB] shadow-sm'
                              : 'text-gray-500 hover:text-gray-700'
                          }`}
                        >
                          <span>{tab.fullLabel || tab.label}</span>
                          <span className={`text-[10px] ${isActive ? 'text-[#1E5ABB]' : 'text-gray-400'}`}>
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
              /* Fallback Action Bar for other modules */
              activeModule !== 'value_added' && activeModule !== 'stats_metric' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder={`搜索${currentModuleLabel}名称/编码/描述...`}
                        className="pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-md w-56 sm:w-64 focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-gray-50/50 text-gray-700 placeholder:text-gray-400"
                      />
                    </div>
                  </div>

                  {activeModule !== 'evaluation_rule' && (
                    <button
                      type="button"
                      onClick={() => openAddModal()}
                      className="px-3.5 py-1.5 bg-[#1E5ABB] hover:bg-[#134092] text-white text-xs font-bold rounded shadow-2xs flex items-center space-x-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>新增{currentModuleLabel}</span>
                    </button>
                  )}
                </div>
              )
            ))}

            {/* Content Display Area (Stats Metric Builder / Value Added Cards / Standard Table) */}
            {activeModule === 'stats_metric' ? (
              <div className="space-y-3">
                <div className="border border-gray-100 rounded-lg bg-gray-50/50 px-4 py-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-64">
                      <label className="block text-gray-600 font-medium text-xs mb-1">指标名称</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={metricNameInput}
                          onChange={e => setMetricNameInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              setMetricNameQuery(metricNameInput);
                              setMetricCategoryFilter(metricCategoryInput);
                              setSelectedMetricId(null);
                              setHoveredMetricId(null);
                            }
                          }}
                          placeholder="请输入系统默认指标名称"
                          className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-white text-gray-700 placeholder:text-gray-400"
                        />
                      </div>
                    </div>
                    <div className="w-44">
                      <label className="block text-gray-600 font-medium text-xs mb-1">指标分类</label>
                      <select
                        value={metricCategoryInput}
                        onChange={e => setMetricCategoryInput(e.target.value as MetricCategory | 'all')}
                        className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-white text-gray-700"
                      >
                        <option value="all">全部分类</option>
                        {metricCategoryOptions.map(option => (
                          <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2 pb-0">
                      <button
                        onClick={() => {
                          setMetricNameQuery(metricNameInput);
                          setMetricCategoryFilter(metricCategoryInput);
                          setSelectedMetricId(null);
                          setHoveredMetricId(null);
                        }}
                        className="px-3.5 py-1.5 bg-[#1E5ABB] hover:bg-[#134092] text-white text-xs font-bold rounded shadow-2xs flex items-center space-x-1 cursor-pointer whitespace-nowrap"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>查询</span>
                      </button>
                      <button
                        onClick={() => {
                          setMetricNameInput('');
                          setMetricNameQuery('');
                          setMetricCategoryInput('all');
                          setMetricCategoryFilter('all');
                          setSelectedMetricId(null);
                          setHoveredMetricId(null);
                        }}
                        className="px-3.5 py-1.5 border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 text-xs font-bold rounded cursor-pointer whitespace-nowrap"
                      >
                        重置
                      </button>
                    </div>
                  </div>
                </div>

                <div className={`grid grid-cols-1 ${activeMetricDetail ? 'lg:grid-cols-[1fr_340px]' : ''} gap-3`}>
                  <div className="border border-gray-100 rounded-lg bg-white overflow-hidden">
                    <div className="px-4 py-2.5 bg-gray-50/80 border-b border-gray-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-800">指标名称</span>
                      <span className="text-[11px] text-gray-400">共 {statsMetrics.length} 项</span>
                    </div>
                    {statsMetrics.length === 0 ? (
                      <div className="py-12 text-center text-gray-400 text-xs">
                        暂无匹配的统计指标
                      </div>
                    ) : (
                      <div className="p-4 flex flex-wrap gap-2 content-start min-h-[260px]">
                        {statsMetrics.map(metric => {
                          const isActive = activeMetricDetail?.id === metric.id;
                          return (
                            <button
                              key={metric.id}
                              type="button"
                              onClick={() => setSelectedMetricId(current => (current === metric.id ? null : metric.id))}
                              className={`px-2.5 py-1.5 rounded-md border text-xs font-medium transition-all cursor-pointer ${
                                isActive
                                  ? 'bg-blue-50 text-[#1E5ABB] border-[#1E5ABB] shadow-2xs'
                                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:text-[#1E5ABB] hover:border-blue-200'
                              }`}
                              title="请点击查看更多详情"
                            >
                              {metric.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {activeMetricDetail && (
                  <div className="border border-gray-100 rounded-lg bg-white overflow-hidden min-h-[260px]">
                    <div className="px-4 py-2.5 bg-gray-50/80 border-b border-gray-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-800">指标信息</span>
                        <span className="text-[11px] text-gray-400">
                          已选中
                        </span>
                    </div>
                      <div className="p-4 space-y-3 text-xs">
                        <div>
                          <span className="text-gray-400 block mb-1">指标名称</span>
                          <span className="font-bold text-gray-900 text-sm">{activeMetricDetail.name}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-gray-400 block mb-1">单位</span>
                            <span className="font-bold text-gray-700">{activeMetricDetail.unit || '-'}</span>
                          </div>
                          <div>
                            <span className="text-gray-400 block mb-1">分类</span>
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] rounded border border-indigo-100 font-bold">
                              {getMetricCategoryLabel(activeMetricDetail.metricCategory)}
                            </span>
                          </div>
                        </div>
                        <div>
                          <span className="text-gray-400 block mb-1">指标描述</span>
                          <p className="p-2.5 bg-gray-50 rounded border border-gray-100 text-gray-700 leading-relaxed">
                            {activeMetricDetail.description || '-'}
                          </p>
                        </div>
                        <div>
                          <span className="text-gray-400 block mb-1">指标计算方式</span>
                          <p className="p-2.5 bg-blue-50/40 rounded border border-blue-100 text-gray-700 leading-relaxed">
                            {activeMetricDetail.formulaText || getMetricCalcMeta(activeMetricDetail.calcType).description}
                          </p>
                        </div>
                      </div>
                  </div>
                  )}
                </div>
              </div>
            ) : activeModule === 'data_dict' ? (
              <div className="space-y-3">
                {(() => {
                  const isRejectReasonView = dictSubCategoryFilter === 'reject_reason';
                  const sortedDictList = [...sortedConfigList];

                  return (
                    <>
                      <div className="overflow-x-auto border border-gray-200/80 rounded-lg bg-white shadow-2xs">
                        <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-gray-50/80 text-gray-500 border-b border-gray-200 font-medium">
                            <th className="py-2.5 px-4 font-medium whitespace-nowrap w-14 text-center">序号</th>
                            <th className="py-2.5 px-4 font-medium whitespace-nowrap min-w-36">
                              字典名称
                            </th>
                            <th className="py-2.5 px-4 font-medium min-w-56">
                              提示说明
                            </th>
                            <th className="py-2.5 px-4 font-medium whitespace-nowrap w-24">状态</th>
                            <th className="py-2.5 px-4 font-medium whitespace-nowrap w-28">更新时间</th>
                            <th className="py-2.5 px-4 font-medium text-center whitespace-nowrap w-24">操作</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-gray-700">
                          {sortedDictList.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-gray-400 text-xs">
                                暂无相关字典条目
                              </td>
                            </tr>
                          ) : (
                            sortedDictList.map((item, index) => {
                              const itemCategory = item.dictCategory || 'reject_reason';
                              const itemMeta = getDictCategoryMeta(itemCategory);
                              return (
                                <tr key={item.id} className="hover:bg-blue-50/20 transition-colors">
                                  <td className="py-3 px-4 align-middle text-center whitespace-nowrap text-gray-400 font-mono">
                                    {index + 1}
                                  </td>
                                  <td className="py-3 px-4 align-middle">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-bold text-gray-900 whitespace-nowrap" title={item.name}>{item.name}</span>
                                      {item.isDefault ? (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200 shrink-0">
                                          <Lock className="w-2.5 h-2.5 text-gray-400" />
                                          系统默认
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200 shrink-0">
                                          <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                                          自定义
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 align-middle">
                                    <p className="text-[11px] text-gray-600 leading-relaxed line-clamp-2" title={item.description || ''}>
                                      {item.description || (isRejectReasonView ? '审核员选择该理由后，将作为本次驳回说明同步给上报人。' : itemMeta.description)}
                                    </p>
                                  </td>
                                  <td className="py-3 px-4 align-middle whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleStatus(item.id)}
                                      title={item.status === '启用' ? '点击停用' : '点击启用'}
                                      className="flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <div className={`w-7 h-3.5 flex items-center rounded-full p-0.5 transition-colors ${item.status === '启用' ? 'bg-emerald-500 justify-end' : 'bg-gray-300 justify-start'}`}>
                                        <div className="w-2.5 h-2.5 bg-white rounded-full shadow-2xs" />
                                      </div>
                                      <span className={`text-[11px] font-bold ${item.status === '启用' ? 'text-emerald-700' : 'text-gray-500'}`}>
                                        {item.status}
                                      </span>
                                    </button>
                                  </td>
                                  <td className="py-3 px-4 align-middle whitespace-nowrap font-mono text-gray-400 text-[11px]">
                                    {item.updateTime}
                                  </td>
                                  <td className="py-3 px-4 align-middle text-center whitespace-nowrap">
                                    <div className="flex items-center justify-center gap-1.5">
                                      {item.isDefault ? (
                                        <span className="p-1 text-gray-300 cursor-not-allowed" title="系统默认字典项暂不支持编辑">
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => openEditModal(item)}
                                          title="编辑"
                                          className="p-1 text-[#1E5ABB] hover:bg-blue-50 rounded cursor-pointer"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      {item.isDefault ? (
                                        <span className="p-1 text-gray-300 cursor-not-allowed" title="系统默认字典项不可删除">
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleDelete(item)}
                                          title="删除"
                                          className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                        </table>
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : activeModule === 'audit_score' ? (
              <div className="space-y-3">
                {filteredList.length === 0 ? (
                  <div className="py-12 text-center text-gray-400 text-xs bg-white rounded-lg border border-gray-100">
                    暂无相关审核打分规则配置
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {sortedConfigList.map(item => {
                      const isEnabled = item.status === '启用';
                      const levelCount = item.levelCount || (item.scoreLevels || []).length || 5;
                      const totalScore = item.totalScore ?? ((item.scoreLevels && item.scoreLevels[0]?.score) || 100);
                      const desc = item.description || '自定义审核打分规则组';

                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border transition-all flex flex-col justify-between overflow-hidden bg-white ${
                            isEnabled
                              ? 'border-blue-200/90 shadow-2xs hover:shadow-md hover:border-blue-300'
                              : 'border-gray-200/80 shadow-2xs hover:shadow-md hover:border-gray-300'
                          }`}
                        >
                          <div className="p-4 space-y-3 min-w-0">
                            {/* Top Title + Badge + Status Toggle */}
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                                <h3 className="font-bold text-sm text-gray-900 truncate" title={item.name}>
                                  {item.name}
                                </h3>
                                {item.isDefault ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs bg-gray-100 text-gray-500 font-medium rounded border border-gray-200 shrink-0 whitespace-nowrap">
                                    <Lock className="w-3 h-3 text-gray-400" />
                                    系统默认
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs bg-blue-50 text-[#1E5ABB] font-medium rounded border border-blue-200 shrink-0 whitespace-nowrap">
                                    <Sparkles className="w-3 h-3 text-[#1E5ABB]" />
                                    自定义
                                  </span>
                                )}
                              </div>

                              <div className="shrink-0">
                                <button
                                  type="button"
                                  disabled={Boolean(item.isDefault)}
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleToggleStatus(item.id);
                                  }}
                                  className={`flex items-center gap-1.5 py-1 rounded-full transition-colors shadow-2xs ${
                                    item.isDefault ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                                  } ${
                                    isEnabled
                                      ? 'pl-2.5 pr-1 bg-[#1E5ABB] text-white'
                                      : 'pl-1 pr-2.5 bg-gray-200 text-gray-500'
                                  }`}
                                  title={
                                    item.isDefault
                                      ? '系统默认打分规则不支持启停'
                                      : isEnabled
                                        ? '点击停用'
                                        : '点击启用'
                                  }
                                >
                                  {isEnabled ? (
                                    <>
                                      <span className="text-xs font-bold whitespace-nowrap">启用</span>
                                      <div className="w-3.5 h-3.5 bg-white rounded-full shadow-sm shrink-0" />
                                    </>
                                  ) : (
                                    <>
                                      <div className="w-3.5 h-3.5 bg-white rounded-full shadow-sm shrink-0" />
                                      <span className="text-xs font-bold whitespace-nowrap">停用</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Tags & Meta */}
                            <div className="flex items-center justify-between gap-2 text-xs pt-0.5 min-w-0 overflow-hidden">
                              <div className="flex items-center gap-2 shrink min-w-0 overflow-hidden">
                                <span className="px-2 py-0.5 text-xs text-gray-700 bg-gray-100/80 rounded border border-gray-200 shrink-0 whitespace-nowrap">
                                  总分 <strong className="font-bold text-gray-900">{totalScore} 分</strong>
                                </span>
                                <span className="px-2 py-0.5 text-xs font-medium rounded border border-blue-300 text-[#1E5ABB] bg-blue-50/50 shrink-0 whitespace-nowrap">
                                  {levelCount} 个打分等级
                                </span>
                              </div>
                              <span className="text-xs text-gray-400 font-mono shrink-0 ml-auto whitespace-nowrap">{item.updateTime}</span>
                            </div>

                            {/* Description Box: Single line truncated */}
                            <div className="rounded-lg bg-gray-50/80 border border-gray-100 px-3 py-2 text-xs text-gray-600">
                              <p className="truncate text-gray-600" title={desc}>
                                {desc}
                              </p>
                            </div>
                          </div>

                          {/* Footer */}
                          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                openPreviewItem(item);
                              }}
                              className="text-xs text-gray-500 hover:text-[#1E5ABB] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap truncate"
                            >
                              <Eye className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <span className="truncate">查看打分规则详情 →</span>
                            </button>

                            <div className="flex items-center gap-2 shrink-0">
                              {item.isDefault ? (
                                <span className="p-1 text-gray-300 select-none inline-flex items-center" title="系统默认">
                                  <Lock className="w-3.5 h-3.5 shrink-0" />
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      openEditModal(item);
                                    }}
                                    className="p-1 text-gray-400 hover:text-[#1E5ABB] rounded cursor-pointer transition-colors"
                                    title="编辑"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleDelete(item);
                                    }}
                                    className="p-1 text-gray-400 hover:text-red-600 rounded cursor-pointer transition-colors"
                                    title="删除"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeModule === 'report_template' ? (
              isTemplateDetailPageOpen ? (
                <div className="space-y-7 animate-in fade-in duration-200">
                  {/* Top Header Bar — 对齐 MT TemplateConfigBoard 设计师页 */}
                  <div className="flex items-center justify-between gap-4 pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setGlobalTemplatePickerOpen(false);
                          setIsTemplateDetailPageOpen(false);
                          setEditingItem(null);
                        }}
                        className="flex items-center gap-1 shrink-0 text-xs text-gray-500 hover:text-[#1890ff] transition-colors cursor-pointer"
                        title="返回模板列表"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>返回</span>
                      </button>
                      <span className="w-px h-3.5 bg-gray-200 shrink-0" />
                      <span className="text-[15px] font-bold text-gray-900 truncate">
                        {editingItem?.id
                          ? (formName || '编辑模板')
                          : '新增模板'}
                      </span>
                      <span className="shrink-0 px-2 py-0.5 rounded bg-blue-50 text-[#1890ff] text-[11px] font-medium">
                        {formTemplateType === '激活' ? '激活模板' : '报送模板'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setGlobalTemplatePickerOpen(false);
                          setIsTemplateDetailPageOpen(false);
                          setEditingItem(null);
                        }}
                        className="px-4 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveTemplateDetailPage()}
                        className="flex items-center gap-1.5 px-4 py-1.5 bg-[#1890ff] hover:bg-blue-600 text-white rounded-lg text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>保存模板配置</span>
                      </button>
                    </div>
                  </div>

                  {/* Section 1: 基本属性设置 */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-gray-800 font-bold text-sm">
                      <span className="w-1 h-3.5 rounded-full bg-[#1890ff]" />
                      <span>基本属性设置</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1.5">
                          模板名称 <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={formName}
                          onChange={e => setFormName(e.target.value)}
                          placeholder={formTemplateType === '激活' ? '例如：重点应急目标快速激活' : '例如：重大突发事件应急处置报送'}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#1890ff] focus:ring-1 focus:ring-blue-100 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1.5">
                          说明描述
                        </label>
                        <input
                          type="text"
                          value={formDesc}
                          onChange={e => setFormDesc(e.target.value)}
                          placeholder="请输入适用业务场景与填报说明..."
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#1890ff] focus:ring-1 focus:ring-blue-100 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: 表单字段设计与用户端交互预览 */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-gray-800 font-bold text-sm flex items-center gap-2">
                          <span className="w-1 h-3.5 rounded-full bg-[#1890ff]" />
                          <span>表单字段设计与用户端交互预览</span>
                        </span>
                      </div>
                      <span className="text-xs text-gray-400">
                        左侧自由调整表单字段，右侧实时体验上报用户的填报界面
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                      {/* Left: Field Editor */}
                      <div className="lg:col-span-7 relative flex flex-col bg-gray-50 rounded-xl p-4">
                        {fieldAddNotice && (
                          <div className="absolute left-1/2 top-2 z-20 -translate-x-1/2 px-3 py-1.5 bg-slate-900 text-white rounded-lg shadow-xl text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-3 pointer-events-none">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            <span>{fieldAddNotice}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                            <span>已配置字段</span>
                            <span className="text-[11px] font-medium text-gray-400">{formFields.length}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={openGlobalTemplatePicker}
                              className="flex items-center gap-1.5 text-xs text-[#1E5ABB] hover:bg-blue-50 font-medium px-2 py-1 rounded-md border border-blue-200 bg-white transition-colors cursor-pointer"
                              title="从全局启用模板中选择并复制字段"
                            >
                              <Wand2 className="w-3.5 h-3.5" />
                              <span>使用全局标准模板</span>
                            </button>
                            <button
                              type="button"
                              onClick={resetFormFieldsToInitial}
                              className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 font-medium px-2 py-1 rounded-md transition-colors cursor-pointer"
                              title="清空当前字段，恢复为初始状态"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>清空</span>
                            </button>
                          </div>
                        </div>

                        {formFields.length === 0 ? (
                          <div className="mt-3 p-8 text-center text-gray-400 space-y-3 bg-white rounded-lg">
                            <Layers className="w-8 h-8 text-gray-300 mx-auto" />
                            <p className="text-xs">暂未添加字段，请点击下方「添加字段」或右上角「使用全局标准模板」。</p>
                          </div>
                        ) : (
                          <div className="mt-3 space-y-2">
                            {formFields.map((field, index) => {
                              const meta = getFieldTypeMeta(field.type);
                              const IconComp = meta.icon;
                              const fieldLocked = isLockedField(field);
                              const isReadOnly = false;
                              const canReorder = !isReadOnly && !fieldLocked;
                              const typeLocked = isReadOnly || fieldLocked;
                              const requiredLocked = isReadOnly || isRequiredLockedField(field);
                              const controlValue = field.multiline ? 'textarea' : field.type;
                              const typeLabel = field.multiline
                                ? '多行文本'
                                : meta.label;

                              return (
                                <div
                                  key={field.id}
                                  ref={index === formFields.length - 1 ? latestFieldRef : null}
                                  draggable={canReorder}
                                  onDragStart={e => {
                                    if (!canReorder) return;
                                    setDraggingFieldIndex(index);
                                    e.dataTransfer.effectAllowed = 'move';
                                  }}
                                  onDragOver={e => {
                                    if (!canReorder) return;
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                  }}
                                  onDrop={() => canReorder && handleDropField(index)}
                                  onDragEnd={() => canReorder && setDraggingFieldIndex(null)}
                                  className={`group flex items-start gap-2.5 py-3 px-3 rounded-lg transition-shadow ${
                                    draggingFieldIndex === index ? 'bg-blue-50 opacity-60' : 'bg-white hover:shadow-sm'
                                  }`}
                                >
                                  {fieldLocked ? (
                                    <div
                                      className="mt-1.5 w-8 h-6 flex items-center justify-center gap-0.5 rounded-md bg-gray-50 text-gray-400 font-mono text-[11px] select-none shrink-0 cursor-not-allowed"
                                      title="固定字段，不可调整排序"
                                    >
                                      <Lock className="w-3 h-3" />
                                      <span>{index + 1}</span>
                                    </div>
                                  ) : (
                                    <div
                                      className={`mt-1.5 w-8 h-6 flex items-center justify-center gap-0.5 rounded-md bg-gray-50 text-gray-400 font-mono text-[11px] select-none shrink-0 ${
                                        canReorder
                                          ? 'cursor-grab active:cursor-grabbing hover:text-blue-600 hover:bg-blue-50 transition-colors'
                                          : 'cursor-default'
                                      }`}
                                      title={canReorder ? '按住拖拽以调整字段排序' : `第 ${index + 1} 个字段`}
                                    >
                                      {canReorder && <ArrowUpDown className="w-3 h-3" />}
                                      <span>{index + 1}</span>
                                    </div>
                                  )}

                                  <div className="flex-1 min-w-0 space-y-2">
                                    <div className="flex items-center gap-2">
                                      {field.type === 'static_text' ? (
                                        <span className="flex-1 min-w-0 text-[12px] text-gray-400">仅展示下方文本内容，不显示标题</span>
                                      ) : (
                                        <div className="relative flex-1 min-w-0">
                                          <input
                                            type="text"
                                            required
                                            disabled={isReadOnly}
                                            value={field.name}
                                            onChange={e => handleUpdateField(index, { name: e.target.value })}
                                            placeholder="字段标题"
                                            className="w-full px-3 py-2 border border-gray-200 rounded-md text-[13px] font-medium focus:outline-none bg-white text-gray-800 hover:border-gray-300 focus:border-[#1890ff] disabled:bg-gray-50 disabled:text-gray-600"
                                          />
                                        </div>
                                      )}

                                      <div
                                        className={`relative shrink-0 w-[142px] inline-flex items-center gap-1.5 py-2 px-2.5 rounded-md border text-[13px] font-medium transition-colors ${
                                          typeLocked
                                            ? 'border-gray-200 bg-gray-50 text-gray-500 cursor-not-allowed'
                                            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 focus-within:border-[#1890ff]'
                                        }`}
                                        title={typeLocked ? '系统固定字段，类型不可修改' : '点击切换字段类型'}
                                      >
                                        <span className="flex items-center [&_svg]:w-3.5 [&_svg]:h-3.5 text-[#1890ff]">
                                          <IconComp className="w-3.5 h-3.5" />
                                        </span>
                                        <span className="flex-1 min-w-0 truncate">{typeLabel}</span>
                                        {!typeLocked && <ChevronDown className="w-3 h-3 shrink-0 opacity-60" />}
                                        <select
                                          disabled={typeLocked}
                                          value={controlValue}
                                          onChange={e => {
                                            if (fieldLocked) return;
                                            const next = e.target.value as FieldControl;
                                            handleUpdateField(index, changeFieldControl(field, next));
                                          }}
                                          aria-label="字段类型"
                                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                                        >
                                          {field.multiline || fieldLocked ? (
                                            <>
                                              <option value="text">单行文本</option>
                                              <option value="textarea">多行文本</option>
                                            </>
                                          ) : (
                                            (formTemplateType === '激活' ? activationFieldTypeOptions : reportFieldTypeOptions).map(type => (
                                              <option key={type} value={type}>{getFieldTypeMeta(type).label}</option>
                                            ))
                                          )}
                                        </select>
                                      </div>
                                    </div>

                                    {field.type === 'static_text' ? (
                                      <textarea
                                        rows={2}
                                        disabled={isReadOnly}
                                        value={field.placeholder || ''}
                                        onChange={e => handleUpdateField(index, { placeholder: e.target.value })}
                                        placeholder="设置展示给填报人的提示文本内容..."
                                        className="w-full px-3 py-2 border border-gray-200 rounded-md text-[13px] text-gray-600 bg-gray-50/70 resize-none hover:border-gray-300 focus:outline-none focus:border-[#1890ff] focus:bg-white focus:text-gray-700 disabled:bg-gray-100 disabled:text-gray-500"
                                      />
                                    ) : field.type === 'file' ? (
                                      <input
                                        type="text"
                                        disabled
                                        value="支持图片、文档，单文件≤20MB，单次附件最多 5 个"
                                        title="附件控件提示语固定，不可编辑"
                                        className="w-full px-3 py-2 border border-gray-200 rounded-md text-[13px] text-gray-500 bg-gray-100 cursor-not-allowed"
                                      />
                                    ) : (
                                      <input
                                        type="text"
                                        disabled={isReadOnly}
                                        value={field.placeholder || ''}
                                        onChange={e => handleUpdateField(index, { placeholder: e.target.value })}
                                        placeholder="设置填报提示引导词 (Placeholder)..."
                                        className="w-full px-3 py-2 border border-gray-200 rounded-md text-[13px] text-gray-500 bg-gray-50/70 focus:outline-none hover:border-gray-300 focus:border-[#1890ff] focus:bg-white focus:text-gray-700 disabled:bg-gray-100 disabled:text-gray-500"
                                      />
                                    )}

                                    {field.type === 'link' && !isReadOnly && (
                                      <LinkExtractCapabilityPicker
                                        linkFeatures={field.linkFeatures}
                                        valueAddedItems={dataStore.value_added}
                                        onChange={(next) => handleUpdateField(index, { linkFeatures: next })}
                                      />
                                    )}
                                    {field.type === 'link' && isReadOnly && (
                                      <div className="text-[11px] text-violet-600">
                                        配置：{enabledLinkExtractLabels(field).join('、') || '未配置（纯链接）'}
                                      </div>
                                    )}

                                    {OPTION_FIELD_TYPES.includes(field.type) && (
                                      <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-100 space-y-2">
                                        <div className="text-xs font-bold text-[#1890ff]">选择项配置</div>
                                        <div className="space-y-2">
                                          {(field.options && field.options.length > 0 ? field.options : ['']).map((option, optionIndex) => (
                                            <div key={optionIndex} className="flex items-center gap-2">
                                              <input
                                                type="text"
                                                disabled={isReadOnly}
                                                value={option}
                                                onChange={e => {
                                                  const next = [...(field.options && field.options.length > 0 ? field.options : [''])];
                                                  next[optionIndex] = e.target.value;
                                                  handleUpdateField(index, { options: next });
                                                }}
                                                placeholder={`选项${optionIndex + 1}`}
                                                className="flex-1 px-3 py-1.5 text-[13px] text-gray-700 border border-gray-200 rounded-md bg-white hover:border-gray-300 focus:outline-none focus:border-[#1890ff] disabled:bg-gray-50"
                                              />
                                              {!isReadOnly && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleUpdateField(index, { options: (field.options || []).filter((_, idx) => idx !== optionIndex) })}
                                                  className="text-gray-400 hover:text-rose-600 p-1.5 cursor-pointer"
                                                  title="删除该选项"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              )}
                                            </div>
                                          ))}
                                          {!isReadOnly && (
                                            <button
                                              type="button"
                                              onClick={() => handleUpdateField(index, { options: [...(field.options || []), `新选项 ${(field.options || []).length + 1}`] })}
                                              className="px-2.5 py-1 text-xs text-[#1890ff] font-bold bg-white border border-blue-200 hover:bg-blue-50 rounded-md inline-flex items-center gap-1 cursor-pointer"
                                            >
                                              <Plus className="w-3 h-3" />
                                              <span>新增选项</span>
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {field.type === 'identity' && (
                                      <div className="pt-1 space-y-1.5">
                                        <div className="text-[11px] font-medium text-gray-400">角色列表 (可多选)</div>
                                        <div className="flex flex-wrap gap-1.5">
                                          {systemRoleOptions.map(role => {
                                            const selected = (field.options || []).includes(role);
                                            return (
                                              <button
                                                key={role}
                                                type="button"
                                                disabled={isReadOnly}
                                                onClick={() => !isReadOnly && handleUpdateField(index, {
                                                  options: selected
                                                    ? (field.options || []).filter(option => option !== role)
                                                    : [...(field.options || []), role]
                                                })}
                                                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                                                  selected
                                                    ? 'bg-[#1890ff] text-white'
                                                    : 'bg-white text-gray-600 border border-gray-200 hover:border-[#1890ff] hover:text-[#1890ff]'
                                                } ${isReadOnly ? 'cursor-default' : 'cursor-pointer'}`}
                                              >
                                                {role}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex flex-col items-center gap-2 shrink-0 pt-1">
                                    {field.type === 'static_text' ? (
                                      <span
                                        className="w-7 h-7 rounded-md border border-dashed border-gray-200 text-[11px] text-gray-300 flex items-center justify-center cursor-not-allowed"
                                        title="静态提示文本仅作展示，无需填写"
                                      >
                                        —
                                      </span>
                                    ) : requiredLocked ? (
                                      <span
                                        className="w-7 h-7 rounded-md border text-xs font-bold flex items-center justify-center cursor-not-allowed bg-rose-50 text-rose-400 border-rose-100"
                                        title="固定必填不可改"
                                      >
                                        必
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateField(index, { required: !field.required })}
                                        className={`w-7 h-7 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
                                          field.required
                                            ? 'bg-rose-50 text-rose-500 border-rose-200 hover:bg-rose-100'
                                            : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-gray-100'
                                        }`}
                                        title={field.required ? '必填项 (点击改为选填)' : '选填项 (点击改为必填)'}
                                      >
                                        {field.required ? '必' : '选'}
                                      </button>
                                    )}
                                    {fieldLocked || isReadOnly ? (
                                      <span className="p-1 text-gray-300 cursor-not-allowed" title="固定字段不可删除">
                                        <Trash2 className="w-4 h-4" />
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteField(index)}
                                        className="p-1 text-gray-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                        title="删除该字段"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {!editingItem?.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleAddField('text')}
                            className="w-full mt-2 py-2.5 border border-dashed border-blue-300 bg-white/60 hover:bg-blue-50/60 hover:border-[#1890ff] text-[#1E5ABB] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>添加字段</span>
                          </button>
                        )}
                      </div>

                      {/* Right: Live Preview */}
                      <div className="lg:col-span-5 bg-gray-50 rounded-xl p-4 lg:sticky lg:top-4">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2 text-xs font-bold text-gray-800">
                            <Eye className="w-3.5 h-3.5 text-[#1E5ABB]" />
                            <span>用户填报界面实时交互预览</span>
                            {renderPreviewDeviceToggle()}
                          </div>
                          <span className="text-[11px] text-gray-400">
                            {formTemplateType === '激活' ? '激活填报模式' : '报送填报模式'}
                          </span>
                        </div>

                        <div className="flex justify-center">
                          {previewDevice === 'pc' ? (
                            renderUserReportPreview(
                              formFields,
                              '请在左侧添加表单字段以实时预览',
                              formTemplateType,
                              'full',
                              formName.trim() || '快速上报',
                              'pc',
                              (fieldId, width) => {
                                setFormFields(prev =>
                                  prev.map(f => (f.id === fieldId ? { ...f, pcWidth: width } : f))
                                );
                              }
                            )
                          ) : (
                            <div className="w-[375px] max-w-full bg-white rounded-lg p-3.5 border border-gray-200/70 shadow-2xs">
                              {renderUserReportPreview(
                                formFields,
                                '请先在左侧添加表单字段，即可在此处实时体验用户填报效果',
                                formTemplateType,
                                'full',
                                formName.trim() || undefined,
                                'h5'
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const activeSelectedTemplate =
                      filteredList.find(item => item.id === selectedTemplateId) ||
                      sortedConfigList[0] ||
                      filteredList[0] ||
                      null;

                    return (
                      <div
                        ref={workbenchRef}
                        className={`bg-white rounded-xl border border-gray-200/90 shadow-2xs overflow-hidden flex flex-col lg:flex-row min-h-[760px] ${
                          resizingSide ? 'select-none' : ''
                        }`}
                      >
                        <style>{`
                          @media (min-width: 1024px) {
                            .tpl-board-col-left { width: ${leftColWidth}px !important; max-width: ${leftColWidth}px !important; }
                            .tpl-board-col-right { width: ${rightColWidth}px !important; max-width: ${rightColWidth}px !important; }
                          }
                        `}</style>

                          {/* Left Master Column: Template directory with key essential information */}
                          <div className="tpl-board-col-left w-full shrink-0 border-b lg:border-b-0 flex flex-col min-h-0 bg-white">
                            <div className="h-12 px-3.5 bg-gray-50/70 border-b border-gray-200 flex items-center shrink-0 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Layers className="w-3.5 h-3.5 text-[#1E5ABB] shrink-0" />
                                <span className="font-bold text-xs text-gray-800 shrink-0">模板目录</span>
                                <span className="px-1.5 py-0.5 text-[10px] bg-white border border-gray-200 text-gray-600 rounded-full font-mono font-medium shrink-0">
                                  {filteredList.length}
                                </span>
                              </div>
                            </div>

                            <div className="px-2.5 pt-2.5 shrink-0 bg-white">
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  value={searchQuery}
                                  onChange={e => {
                                    setSearchQuery(e.target.value);
                                  }}
                                  placeholder="搜索模板名称或描述"
                                  aria-label="搜索模板名称或描述"
                                  className="w-full pl-8 pr-8 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-[#1E5ABB] rounded-lg text-[11px] text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/10 transition-all"
                                />
                                {searchQuery && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSearchQuery('');
                                    }}
                                    aria-label="清空模板搜索"
                                    title="清空搜索"
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                                  >
                                    <WinCloseIcon className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {!quickReportTipDismissed &&
                              !(dataStore.report_template || []).some(
                                (tpl) =>
                                  (tpl.templateType || '报送') === '报送' && Boolean(tpl.isQuickReportTemplate)
                              ) && (
                              <div className="mx-2.5 mt-2.5 shrink-0 flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50/90 px-2.5 py-2">
                                <Zap className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                                <p className="flex-1 min-w-0 text-[11px] leading-relaxed text-sky-800">
                                  尚未设置快捷上报模板。
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setQuickReportTipDismissed(true)}
                                  className="shrink-0 p-0.5 rounded text-sky-500 hover:text-sky-700 hover:bg-sky-100/80 cursor-pointer"
                                  aria-label="关闭提示"
                                  title="关闭"
                                >
                                  <WinCloseIcon className="w-3 h-3" />
                                </button>
                              </div>
                            )}

                            <div className="p-3 space-y-2 bg-gray-50/20 flex-1 max-h-[750px] overflow-y-auto">
                              {sortedConfigList.length === 0 && (
                                <div className="py-8 text-center text-[11px] text-gray-400 border border-dashed border-gray-200 rounded-lg bg-white">
                                  暂无匹配的模板配置
                                </div>
                              )}
                              {sortedConfigList.map(item => {
                                const isSelected = activeSelectedTemplate?.id === item.id;
                                const isEnabled = item.status === '启用';

                                return (
                                  <div
                                    key={item.id}
                                    onClick={() => setSelectedTemplateId(item.id)}
                                    className={`p-3 rounded-lg border transition-all cursor-pointer relative group ${
                                      isSelected
                                        ? 'border-l-4 border-l-[#1E5ABB] border-t-blue-200 border-r-blue-200 border-b-blue-200 bg-blue-50/50 shadow-xs ring-1 ring-[#1E5ABB]/20'
                                        : 'border-gray-200/80 bg-white hover:border-blue-200 hover:bg-gray-50/50 hover:shadow-2xs'
                                    }`}
                                  >
                                    {/* Row 1: Template Name + Status Switch */}
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="min-w-0 flex items-center gap-1.5 flex-1">
                                        <h3 className={`font-bold text-xs truncate ${isSelected ? 'text-[#1E5ABB]' : 'text-gray-900'}`} title={item.name}>
                                          {item.name}
                                        </h3>
                                        {(item.templateType || '报送') === '报送' && item.isQuickReportTemplate && (
                                          <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                                            <Zap className="w-2.5 h-2.5" />
                                            快捷上报
                                          </span>
                                        )}
                                      </div>

                                      {/* Status Toggle */}
                                      <button
                                        type="button"
                                        onClick={e => {
                                          e.stopPropagation();
                                          handleToggleStatus(item.id);
                                        }}
                                        className={`shrink-0 flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-full border cursor-pointer whitespace-nowrap transition-colors ${
                                          isEnabled
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                            : 'bg-gray-50 border-gray-200 text-gray-500'
                                        }`}
                                        title={isEnabled ? '点击停用' : '点击启用'}
                                      >
                                        <span className="text-[11px] font-bold">{item.status}</span>
                                        <div className={`w-7 h-4 flex items-center rounded-full p-0.5 transition-colors ${isEnabled ? 'bg-emerald-500 justify-end' : 'bg-gray-300 justify-start'}`}>
                                          <div className="w-3 h-3 bg-white rounded-full shadow-2xs" />
                                        </div>
                                      </button>
                                    </div>

                                    {/* Row 2: Update Time */}
                                    <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                                      {item.updateTime && (
                                        <span className="text-[10px] text-gray-400 font-mono">
                                          {item.updateTime}
                                        </span>
                                      )}
                                    </div>

                                    {/* Row 3: Description */}
                                    <div className="mt-1.5 text-[11px] text-gray-500">
                                      <p className="truncate text-gray-500" title={item.description || ''}>
                                        {item.description || '暂无模板说明'}
                                      </p>
                                    </div>

                                    {/* Card bottom bar: selection state + actions */}
                                    <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-x-2 gap-y-1.5 flex-wrap text-xs">
                                      {isSelected ? (
                                        <span className="text-[#1E5ABB] text-[11px] font-bold flex items-center gap-1">
                                          <span className="w-1.5 h-1.5 rounded-full bg-[#1E5ABB]" />
                                          <span>正在预览</span>
                                        </span>
                                      ) : (
                                        <span className="text-[11px] text-gray-400 group-hover:text-gray-600 transition-colors">
                                          点击预览
                                        </span>
                                      )}

                                      <div className="flex items-center gap-2 text-gray-500">
                                        <button
                                          type="button"
                                          onClick={e => {
                                            e.stopPropagation();
                                            openEditTemplatePage(item);
                                          }}
                                          className="hover:text-[#1E5ABB] flex items-center gap-0.5 text-[11px] cursor-pointer"
                                          title="编辑模板"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                          <span>编辑</span>
                                        </button>
                                        <div className="relative">
                                          <button
                                            type="button"
                                            onClick={e => {
                                              e.stopPropagation();
                                              setTemplateMoreMenuId(templateMoreMenuId === item.id ? null : item.id);
                                            }}
                                            className={`p-0.5 rounded hover:text-[#1E5ABB] hover:bg-blue-50 cursor-pointer ${templateMoreMenuId === item.id ? 'text-[#1E5ABB] bg-blue-50' : ''}`}
                                            title="更多操作"
                                          >
                                            <MoreHorizontal className="w-3.5 h-3.5" />
                                          </button>
                                          {templateMoreMenuId === item.id && (
                                            <div
                                              className="absolute right-0 top-full mt-1 z-20 w-40 py-1 bg-white rounded-lg border border-gray-200 shadow-lg text-[11px]"
                                              onClick={e => e.stopPropagation()}
                                            >
                                              {(item.templateType || '报送') === '报送' && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setTemplateMoreMenuId(null);
                                                    void handleToggleQuickReportTemplate(item);
                                                  }}
                                                  className="w-full flex items-center gap-1.5 px-3 py-1.5 text-gray-700 hover:bg-gray-50 cursor-pointer"
                                                >
                                                  <Zap className="w-3 h-3 text-sky-600" />
                                                  {item.isQuickReportTemplate ? '取消快捷上报' : '设为快捷上报模板'}
                                                </button>
                                              )}
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setTemplateMoreMenuId(null);
                                                  handleDuplicateTemplate(item);
                                                }}
                                                className="w-full flex items-center gap-1.5 px-3 py-1.5 text-gray-700 hover:bg-gray-50 cursor-pointer"
                                              >
                                                <Copy className="w-3 h-3" />
                                                复制为新模板
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setTemplateMoreMenuId(null);
                                                  handleDelete(item);
                                                }}
                                                className="w-full flex items-center gap-1.5 px-3 py-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                                删除
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Resize handle: left | center */}
                          {activeSelectedTemplate && (
                            <div
                              role="separator"
                              aria-orientation="vertical"
                              aria-label="调整模板目录宽度"
                              title="拖动调整宽度"
                              onPointerDown={e => {
                                e.preventDefault();
                                setResizingSide('left');
                              }}
                              className={`hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center border-x border-gray-200/80 bg-gray-50 hover:bg-blue-50 transition-colors ${
                                resizingSide === 'left' ? 'bg-blue-100' : ''
                              }`}
                            >
                              <span className="w-px h-8 rounded-full bg-gray-300" />
                            </div>
                          )}

                          {/* Right Detail & Simulation Column: Synchronized Preview Studio */}
                          {activeSelectedTemplate && (
                            <div className="flex-1 min-w-0 flex flex-col min-h-0 bg-white lg:min-w-[320px]">
                              {/* Preview Header & Edit Entry */}
                              <div className="h-12 px-4 bg-gray-50/70 border-b border-gray-200 flex items-center justify-between gap-2.5 shrink-0 whitespace-nowrap">
                                <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                                  <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
                                  <span className="text-xs text-gray-500 font-medium shrink-0">当前预览:</span>
                                  <span className="text-xs font-bold text-gray-900 truncate max-w-[140px] sm:max-w-[200px] md:max-w-[260px]" title={activeSelectedTemplate.name}>
                                    {activeSelectedTemplate.name}
                                  </span>
                                  <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded border shrink-0 ${
                                    activeSelectedTemplate.status === '启用'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-gray-100 text-gray-500 border-gray-200'
                                  }`}>
                                    {activeSelectedTemplate.status}
                                  </span>
                                </div>

                                {/* Action Buttons: Edit into Detail Page */}
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditTemplatePage(activeSelectedTemplate)}
                                    className="px-3 py-1.5 bg-[#1E5ABB] hover:bg-[#134092] text-white text-xs font-bold rounded shadow-2xs flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 shrink-0" />
                                    <span>编辑</span>
                                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                                  </button>
                                </div>
                              </div>

                              {/* Simulation Stage Canvas matching Add/Edit Detail Page Style */}
                              <div className="bg-gray-50/80 rounded-lg border border-gray-200/80 p-4 space-y-3 m-4 flex flex-col items-center flex-1 overflow-y-auto">
                                {/* Preview Toolbar: Left and Right Aligned */}
                                <div className="w-full flex items-center justify-between gap-3 text-xs pb-1">
                                  <div className="inline-flex items-center gap-2 font-bold text-xs text-gray-800">
                                    {previewDevice === 'pc' ? (
                                      <Monitor className="w-3.5 h-3.5 text-[#1E5ABB]" />
                                    ) : (
                                      <Smartphone className="w-3.5 h-3.5 text-[#1E5ABB]" />
                                    )}
                                    <span>{previewDevice === 'pc' ? 'PC 端填报实时模拟' : '移动端填报实时模拟'}</span>
                                    {renderPreviewDeviceToggle()}
                                  </div>
                                  <div className="text-xs text-gray-500 font-medium">
                                    共 {(activeSelectedTemplate.fields || []).length} 个表单项 · 可直接体验输入
                                  </div>
                                </div>

                                <div
                                  className={`${previewDevice === 'pc' ? 'w-full' : 'w-[375px]'} max-w-full bg-white rounded-lg p-3.5 border border-gray-200/70 shadow-2xs`}
                                >
                                  {renderUserReportPreview(
                                    activeSelectedTemplate.fields || [],
                                    '当前模板暂未配置表单字段，请点击右上角“编辑”添加',
                                    activeSelectedTemplate.templateType || '报送',
                                    'full',
                                    activeSelectedTemplate.name,
                                    previewDevice
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Resize handle: center | right */}
                          {activeSelectedTemplate && (
                            <div
                              role="separator"
                              aria-orientation="vertical"
                              aria-label="调整其他业务配置宽度"
                              title="拖动调整宽度"
                              onPointerDown={e => {
                                e.preventDefault();
                                setResizingSide('right');
                              }}
                              className={`hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center border-x border-gray-200/80 bg-gray-50 hover:bg-blue-50 transition-colors ${
                                resizingSide === 'right' ? 'bg-blue-100' : ''
                              }`}
                            >
                              <span className="w-px h-8 rounded-full bg-gray-300" />
                            </div>
                          )}

                          {/* Right Column: Other configurations for this template (Scoring rule & Audit flow associations only) */}
                          {activeSelectedTemplate && (
                            <div className="tpl-board-col-right w-full shrink-0 border-t lg:border-t-0 flex flex-col min-h-0 bg-white">
                              <TemplateOtherConfigPanel
                                template={activeSelectedTemplate}
                                scoreRules={(dataStore.audit_score || []).filter((item) => item.status === '启用')}
                                auditFlows={(dataStore.audit_flow || []).filter((item) => {
                                  if (item.status !== '启用') return false;
                                  if (isExternalAuditProvisioned) return true;
                                  const mode = resolveAuditFlowMode(item);
                                  return mode !== 'step_by_step' && mode !== 'max_n_steps';
                                })}
                                onSave={async (updatedConfig) => {
                                  if (
                                    activeSelectedTemplate.templateType !== '激活' &&
                                    !isExternalAuditProvisioned &&
                                    updatedConfig.relatedFlowId
                                  ) {
                                    const flow = (dataStore.audit_flow || []).find(
                                      (item) => item.id === updatedConfig.relatedFlowId
                                    );
                                    if (flow) {
                                      const mode = resolveAuditFlowMode(flow);
                                      if (mode === 'step_by_step' || mode === 'max_n_steps') {
                                        await alertDialog(
                                          '未开通外部审核功能，该流程所依赖的外部审核暂不可用，暂时无法关联到模板。'
                                        );
                                        return false;
                                      }
                                    }
                                  }
                                  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
                                  setDataStore(prev => ({
                                    ...prev,
                                    report_template: (prev.report_template || []).map(item => {
                                      if (item.id === activeSelectedTemplate.id) {
                                        return {
                                          ...item,
                                          ...updatedConfig,
                                          updateTime: nowStr
                                        };
                                      }
                                      return item;
                                    })
                                  }));
                                  showConfigToast(
                                    activeSelectedTemplate.templateType === '激活'
                                      ? `已成功保存激活模板「${activeSelectedTemplate.name}」的验证与人员角色配置`
                                      : `已成功保存模板「${activeSelectedTemplate.name}」的打分与流程关联`
                                  );
                                  return true;
                                }}
                                onNavigateToModule={(moduleId) => {
                                  if (moduleId === 'audit_score' || moduleId === 'audit_flow') {
                                    openAddModal(moduleId);
                                    return;
                                  }
                                  setActiveModule(moduleId);
                                }}
                              />
                            </div>
                          )}
                      </div>
                    );
                  })()}
                </div>
              )
            ) : activeModule === 'evaluation_rule' ? (
              <div className="space-y-3">
                <div className="bg-blue-50/60 border border-blue-100 rounded-lg px-3.5 py-3 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#1E5ABB] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#1E5ABB]">考核规则配置</p>
                    <p className="text-[11px] text-gray-600 leading-relaxed mt-0.5">
                      本页面只配置目标值、评分权重、考核周期和启用状态；系统统一计算公式，实际得分、等级和排名由考核管理页面自动生成。
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto border border-gray-100 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs min-w-[980px]">
                    <thead>
                      <tr className="bg-gray-50/80 text-gray-500 border-b border-gray-200 font-medium">
                        <th className="py-2.5 px-4 font-medium">考核方案</th>
                        <th className="py-2.5 px-4 font-medium">考核对象</th>
                        <th className="py-2.5 px-4 font-medium">目标配置</th>
                        <th className="py-2.5 px-4 font-medium">指标 / 总分</th>
                        <th className="py-2.5 px-4 font-medium">启用周期</th>
                        <th className="py-2.5 px-4 font-medium">状态</th>
                        <th className="py-2.5 px-4 font-medium text-center">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-gray-700">
                      {filteredList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-gray-400 text-xs">暂无考核规则配置</td>
                        </tr>
                      ) : (
                        filteredList.map(item => {
                          const target = item.evalTarget || (item.evalDimension === 'org' ? 'org' : item.evalDimension === 'category' ? 'category' : 'person');
                          return (
                            <tr key={item.id} className="hover:bg-blue-50/20 transition-colors">
                              <td className="py-3 px-4 align-top">
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-gray-900 whitespace-nowrap">{item.name}</span>
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200 shrink-0">
                                      <Lock className="w-2.5 h-2.5 text-gray-400" />
                                      系统默认
                                    </span>
                                  </div>
                                  <span className="text-[11px] text-gray-400 max-w-[280px] truncate" title={item.description}>
                                    {item.description}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-4 align-top">
                                <span className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded border ${getEvaluationTargetBadge(target)}`}>
                                  {target === 'org' ? <Building2 className="w-3 h-3" /> : target === 'category' ? <Layers className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                                  {getEvaluationTargetLabel(target)}
                                </span>
                              </td>
                              <td className="py-3 px-4 align-top">
                                <div className="text-[11px] text-gray-600 leading-relaxed whitespace-nowrap">
                                  {getEvaluationTargetSummary(item)}
                                </div>
                              </td>
                              <td className="py-3 px-4 align-top whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200 text-[10px] font-bold">
                                    {item.evalMetricRules?.filter(rule => rule.enabled).length || 0} 个指标
                                  </span>
                                  <span className="px-2 py-0.5 bg-amber-50 text-amber-700 rounded border border-amber-200 text-[10px] font-bold">
                                    总分 {item.evalTotalScore || 100}
                                  </span>
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-200 text-[10px] font-bold">
                                    {item.evalGrades?.length || 0} 个等次
                                  </span>
                                </div>
                                <div className={`text-[10px] mt-1 ${getEvaluationWeightTotal(item) === 100 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                  启用指标权重合计 {getEvaluationWeightTotal(item)}%
                                </div>
                              </td>
                              <td className="py-3 px-4 align-top whitespace-nowrap text-[11px] text-gray-600">
                                {getEvaluationPeriodText(item.enabledPeriods)}
                              </td>
                              <td className="py-3 px-4 align-top">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(item.id)}
                                  title={item.status === '启用' ? '点击停用' : '点击启用'}
                                  className="flex items-center gap-1.5 cursor-pointer"
                                >
                                  <div className={`w-7 h-3.5 flex items-center rounded-full p-0.5 transition-colors ${item.status === '启用' ? 'bg-emerald-500 justify-end' : 'bg-gray-300 justify-start'}`}>
                                    <div className="w-2.5 h-2.5 bg-white rounded-full shadow-2xs" />
                                  </div>
                                  <span className={`text-[11px] font-bold ${item.status === '启用' ? 'text-emerald-700' : 'text-gray-500'}`}>
                                    {item.status === '启用' ? '已启用' : '已停用'}
                                  </span>
                                </button>
                              </td>
                              <td className="py-3 px-4 align-top">
                                <div className="flex items-center justify-center gap-3">
                                  <button type="button" onClick={() => openPreviewItem(item)} title="查看详情" className="text-gray-400 hover:text-gray-700 cursor-pointer">
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" onClick={() => openEditModal(item)} title="编辑考核参数" className="text-[#1E5ABB] hover:text-blue-600 cursor-pointer">
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : activeModule === 'audit_flow' ? (
              <div className="space-y-3">
                {filteredList.length === 0 ? (
                  <div className="py-12 text-center text-gray-400 text-xs bg-white rounded-lg border border-gray-100">
                    暂无相关审核流程配置
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {sortedConfigList.map(item => {
                      const isSelected = selectedAuditFlowId === item.id;
                      const isEnabled = item.status === '启用';

                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedAuditFlowId(item.id)}
                          className={`group rounded-xl border transition-all flex flex-col justify-between overflow-hidden bg-white cursor-pointer ${
                            isSelected
                              ? 'border-[#1E5ABB] ring-2 ring-[#1E5ABB]/20 shadow-sm'
                              : isEnabled
                                ? 'border-blue-200/90 shadow-2xs hover:shadow-md hover:border-blue-300'
                                : 'border-gray-200/80 shadow-2xs hover:shadow-md hover:border-gray-300'
                          }`}
                        >
                          <div className="p-4 space-y-3 min-w-0">
                            {/* Top Title + Badge + Status Toggle */}
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                                <h3 className="font-bold text-sm text-gray-900 truncate" title={item.name.replace(/【默认推荐】/g, '').replace(/默认推荐/g, '').trim()}>
                                  {item.name.replace(/【默认推荐】/g, '').replace(/默认推荐/g, '').trim()}
                                </h3>
                                {item.isDefault ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs bg-gray-100 text-gray-500 font-medium rounded border border-gray-200 shrink-0 whitespace-nowrap">
                                    <Lock className="w-3 h-3 text-gray-400" />
                                    系统默认
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs bg-blue-50 text-[#1E5ABB] font-medium rounded border border-blue-200 shrink-0 whitespace-nowrap">
                                    <Sparkles className="w-3 h-3 text-[#1E5ABB]" />
                                    自定义
                                  </span>
                                )}
                              </div>

                              <div className="shrink-0">
                                <button
                                  type="button"
                                  disabled={
                                    !isEnabled &&
                                    isExternalAuditModeLocked &&
                                    isExternalDependentAuditFlowMode(resolveAuditFlowMode(item))
                                  }
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleToggleStatus(item.id);
                                  }}
                                  className={`flex items-center gap-1.5 py-1 rounded-full transition-colors shadow-2xs ${
                                    !isEnabled &&
                                    isExternalAuditModeLocked &&
                                    isExternalDependentAuditFlowMode(resolveAuditFlowMode(item))
                                      ? 'opacity-60 cursor-not-allowed'
                                      : 'cursor-pointer'
                                  } ${
                                    isEnabled
                                      ? 'pl-2.5 pr-1 bg-[#1E5ABB] text-white'
                                      : 'pl-1 pr-2.5 bg-gray-200 text-gray-500'
                                  }`}
                                  title={
                                    !isEnabled &&
                                    isExternalAuditModeLocked &&
                                    isExternalDependentAuditFlowMode(resolveAuditFlowMode(item))
                                      ? '未开通外部审核，VIP 流程暂不可启用'
                                      : isEnabled
                                        ? '点击停用'
                                        : '点击启用'
                                  }
                                >
                                  {isEnabled ? (
                                    <>
                                      <span className="text-xs font-bold whitespace-nowrap">启用</span>
                                      <div className="w-3.5 h-3.5 bg-white rounded-full shadow-sm shrink-0" />
                                    </>
                                  ) : (
                                    <>
                                      <div className="w-3.5 h-3.5 bg-white rounded-full shadow-sm shrink-0" />
                                      <span className="text-xs font-bold whitespace-nowrap">停用</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Tags & Meta */}
                            <div className="flex items-center justify-between gap-2 text-xs pt-0.5 min-w-0 overflow-hidden">
                              <div className="flex items-center gap-2 shrink min-w-0 overflow-hidden">
                                {item.auditFlowMode === 'max_n_steps' ? (
                                  <span className="px-2 py-0.5 text-xs font-medium rounded border border-amber-300 text-amber-600 bg-amber-50/50 shrink-0 whitespace-nowrap">
                                    最多{item.maxIntermediateNodes || 3}级
                                  </span>
                                ) : item.auditFlowMode === 'direct_headquarters' ? (
                                  <span className="px-2 py-0.5 text-xs font-medium rounded border border-purple-300 text-purple-600 bg-purple-50/50 shrink-0 whitespace-nowrap">
                                    直达总机构
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 text-xs font-medium rounded border border-blue-300 text-[#1E5ABB] bg-blue-50/50 shrink-0 whitespace-nowrap">
                                    逐级审核
                                  </span>
                                )}
                                {(item.auditFlowMode === 'step_by_step' ||
                                  item.auditFlowMode === 'max_n_steps' ||
                                  (!item.auditFlowMode &&
                                    (item.name.includes('逐级') || item.name.includes('最多')))) && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold rounded border shrink-0 bg-amber-50 text-amber-700 border-amber-200 leading-none">
                                    VIP
                                  </span>
                                )}
                                <span className="px-2 py-0.5 text-xs text-gray-600 bg-gray-100/80 rounded border border-gray-200 shrink-0 whitespace-nowrap">
                                  {(item.auditNodes || []).length || (item.auditFlowMode === 'direct_headquarters' ? 2 : 3)} 级审核节点
                                </span>
                              </div>
                              <span className="text-xs text-gray-400 font-mono shrink-0 ml-auto whitespace-nowrap">{item.updateTime}</span>
                            </div>

                            {/* Description Box: Single line truncated */}
                            <div className="rounded-lg bg-gray-50/80 border border-gray-100 px-3 py-2 text-xs text-gray-600">
                              <p className="truncate text-gray-600" title={(item.description || '按节点顺序完成通过、驳回和退回修改').replace(/【默认推荐】/g, '').replace(/默认推荐/g, '').trim()}>
                                {(item.description || '按节点顺序完成通过、驳回和退回修改').replace(/【默认推荐】/g, '').replace(/默认推荐/g, '').trim()}
                              </p>
                            </div>
                          </div>

                          {/* Footer */}
                          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between gap-2 shrink-0">
                            <span className="text-xs text-gray-500 group-hover:text-[#1E5ABB] flex items-center gap-1 transition-colors whitespace-nowrap truncate">
                              <Eye className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <span className="truncate">查看流程节点设计 →</span>
                            </span>

                            <div className="flex items-center gap-2 shrink-0">
                              {item.isDefault ? (
                                <span className="p-1 text-gray-300 select-none inline-flex items-center" title="系统默认">
                                  <Lock className="w-3.5 h-3.5 shrink-0" />
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      openEditModal(item);
                                    }}
                                    className="p-1 text-gray-400 hover:text-[#1E5ABB] rounded cursor-pointer transition-colors"
                                    title="编辑"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleDelete(item);
                                    }}
                                    className="p-1 text-gray-400 hover:text-red-600 rounded cursor-pointer transition-colors"
                                    title="删除"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeModule === 'value_added' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {valueAddedDisplayList.length === 0 && LINK_EXTRACT_PACKAGES.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-gray-400 text-xs bg-white rounded-lg border border-gray-100">
                    暂无相关增值业务模块数据
                  </div>
                ) : (
                  <>
                    {LINK_EXTRACT_PACKAGES.map((pkg) => {
                      const list = dataStore.value_added || [];
                      const isActivated = isLinkExtractPackageActivatedForDisplay(pkg.id, list);
                      const desc = pkg.description;
                      const cardClass = isActivated
                        ? 'bg-white border-gray-200/80 hover:shadow-md hover:border-amber-300'
                        : 'bg-white border-gray-200/90 hover:shadow-sm hover:border-amber-200/60';

                      return (
                        <div
                          key={pkg.id}
                          className={`border rounded-xl p-5 transition-all flex flex-col justify-between space-y-3 relative overflow-hidden group ${cardClass}`}
                        >
                          <div className="absolute -top-10 -right-10 w-28 h-28 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10 transition-all pointer-events-none" />
                          <div className="space-y-3">
                            <div className="flex items-start gap-3">
                              <div className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs bg-[#FFFDF5] border-[#FDE68A]">
                                <Sparkles className="w-5 h-5 text-amber-600" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-bold text-sm truncate min-w-0 text-gray-900 group-hover:text-[#1E5ABB]">
                                    {pkg.title.replace(/套餐/g, '')}
                                  </h3>
                                  {isActivated ? (
                                    <div className="flex items-center space-x-1.5 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
                                      <span>已开通</span>
                                    </div>
                                  ) : (
                                    <div className="flex items-center space-x-1.5 bg-gray-100 px-2.5 py-1 rounded-full border border-gray-200 text-gray-500 text-[11px] font-medium shrink-0">
                                      <Lock className="w-3 h-3 text-gray-400" />
                                      <span>未开通</span>
                                    </div>
                                  )}
                                </div>
                                <div className="mt-1.5">
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-50 text-slate-600 border border-slate-200">
                                    {pkg.badge.split('·')[0]}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1.5 pt-1">
                              <div className="text-[11px] font-bold text-gray-700 flex items-center space-x-1">
                                <FileText className="w-3.5 h-3.5 text-amber-600" />
                                <span>产品功能介绍</span>
                              </div>
                              <div className="p-3 rounded-lg border bg-slate-50/80 border-slate-200/60">
                                <p
                                  className="text-xs leading-relaxed font-sans line-clamp-2 text-gray-700"
                                  title={desc}
                                >
                                  {desc}
                                </p>
                              </div>
                              {!isActivated && (
                                <div className="mt-2 text-[11px] text-amber-800 font-medium flex items-center space-x-1.5 bg-amber-50/90 px-3 py-1.5 rounded-md border border-amber-200/80">
                                  <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>如需开通请联系对应的销售人员</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {valueAddedDisplayList.map((item) => {
                    const isActivated = item.activatedStatus === '已开通';

                    const IconComp = item.name.includes('首发') || item.name.includes('重复') || item.dictCode === 'VA_FIRST_DUPLICATE_IDENTIFY'
                      ? Layers
                      : item.name.includes('批量')
                      ? CheckSquare
                      : item.name.includes('截图') || item.name.includes('取证')
                      ? Paperclip
                      : item.name.includes('指令')
                      ? GitBranch
                      : item.name.includes('公告')
                      ? Info
                      : Sparkles;

                    const cardClass = isActivated
                      ? 'bg-white border-gray-200/80 hover:shadow-md hover:border-amber-300'
                      : 'bg-white border-gray-200/90 hover:shadow-sm hover:border-amber-200/60';

                    return (
                      <div
                        key={item.id}
                        className={`border rounded-xl p-5 transition-all flex flex-col justify-between space-y-3 relative overflow-hidden group ${cardClass}`}
                      >
                        {/* Decorative subtle background tint */}
                        <div className="absolute -top-10 -right-10 w-28 h-28 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10 transition-all pointer-events-none" />

                        <div className="space-y-3">
                          {/* Header: 图标 + 标题行（开通状态）/ 标题下能力标签 */}
                          <div className="flex items-start gap-3">
                            <div className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs bg-[#FFFDF5] border-[#FDE68A]">
                              <IconComp className="w-5 h-5 text-amber-600" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-bold text-sm min-w-0 truncate text-gray-900 group-hover:text-[#1E5ABB]">
                                  {item.name}
                                </h3>
                                {isActivated ? (
                                  <div className="flex items-center space-x-1.5 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
                                    <span>已开通</span>
                                  </div>
                                ) : (
                                  <div className="flex items-center space-x-1.5 bg-gray-100 px-2.5 py-1 rounded-full border border-gray-200 text-gray-500 text-[11px] font-medium shrink-0">
                                    <Lock className="w-3 h-3 text-gray-400" />
                                    <span>未开通</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Product Function Introduction */}
                          <div className="space-y-1.5 pt-1">
                            <div className="text-[11px] font-bold text-gray-700 flex items-center space-x-1">
                              <FileText className="w-3.5 h-3.5 text-amber-600" />
                              <span>产品功能介绍</span>
                            </div>
                            <div className="p-3 rounded-lg border bg-slate-50/80 border-slate-200/60">
                              <p
                                className="text-xs leading-relaxed font-sans line-clamp-2 text-gray-700"
                                title={item.description || '暂无产品功能介绍说明'}
                              >
                                {item.description || '暂无产品功能介绍说明'}
                              </p>
                            </div>

                            {/* Contact Sales Notice - Only shown for non-activated products */}
                            {!isActivated && (
                              <div className="mt-2 text-[11px] text-amber-800 font-medium flex items-center space-x-1.5 bg-amber-50/90 px-3 py-1.5 rounded-md border border-amber-200/80">
                                <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>如需开通请联系对应的销售人员</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  </>
                )}
              </div>
            ) : (
              /* Standard Table Area */
              <div className="overflow-x-auto border border-gray-100 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50/80 text-gray-500 border-b border-gray-200 font-medium">
                      <th className="py-2.5 px-4 font-medium">
                        {activeModule === 'data_dict' ? '字典名称 / 类别与描述' : ['audit_score', 'evaluation_rule'].includes(activeModule) ? '规则名称' : '模板名称'}
                      </th>
                      <th className="py-2.5 px-4 font-medium whitespace-nowrap">
                        {activeModule === 'data_dict' ? '字典编码 & 排序号' : activeModule === 'report_template' ? '模板类型' : activeModule === 'audit_score' ? '适用范围与打分参数' : activeModule === 'audit_flow' ? '关联模版 / 层级节点 / 机构规则' : '属性类型'}
                      </th>
                      <th className="py-2.5 px-4 font-medium whitespace-nowrap">状态</th>
                      <th className="py-2.5 px-4 font-medium whitespace-nowrap">更新时间</th>
                      <th className="py-2.5 px-4 font-medium text-center whitespace-nowrap">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-700">
                    {filteredList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-400 text-xs">
                          暂无相关配置项数据
                        </td>
                      </tr>
                    ) : (
                      filteredList.map(item => (
                        <tr key={item.id} className="hover:bg-blue-50/20 transition-colors">
                          {/* Name Column with System Default / Custom Tag right next to name */}
                          <td className="py-3 px-4">
                            <div className="flex flex-col space-y-1">
                              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                                <span className="font-bold text-gray-900">{item.name}</span>

                                {/* Data Dict Sub Category Badge */}
                                {activeModule === 'data_dict' && (
                                  <span className={`px-2 py-0.2 text-[10px] font-bold rounded border shrink-0 ${
                                    (item.dictCategory || 'reject_reason') === 'reject_reason'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : item.dictCategory === 'info_category'
                                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                                      : item.dictCategory === 'source_channel'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}>
                                    {item.dictCategoryName || ((item.dictCategory || 'reject_reason') === 'reject_reason' ? '拒绝理由' : '字典分类')}
                                  </span>
                                )}

                                {item.isDefault ? (
                                  <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200 shrink-0">
                                    <Lock className="w-2.5 h-2.5 text-gray-400" />
                                    <span>系统默认</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200 shrink-0">
                                    <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>自定义</span>
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className="text-[11px] text-gray-400 line-clamp-1">{item.description}</p>
                              )}
                              {activeModule === 'report_template' && item.fields && item.fields.length > 0 && (
                                <div className="flex items-center space-x-1 pt-0.5">
                                  <span className="inline-flex items-center space-x-1 px-1.5 py-0.2 text-[10px] bg-blue-50 text-blue-700 border border-blue-100 rounded font-medium">
                                    <Layers className="w-2.5 h-2.5 text-blue-600" />
                                    <span>{item.fields.length} 个自定义字段</span>
                                  </span>
                                  <span className="text-[10px] text-gray-400">
                                    ({item.fields.filter(f => f.required).length} 必填)
                                  </span>
                                </div>
                              )}

                              {activeModule === 'audit_score' && item.scoreLevels && item.scoreLevels.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                  {item.scoreLevels.map((lvl, lIdx) => (
                                    <span
                                      key={lvl.id || lIdx}
                                      className={`px-1.5 py-0.2 text-[10px] font-mono rounded border ${
                                        lvl.isDefault
                                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                                          : 'bg-amber-50 text-amber-800 border-amber-200/60'
                                      }`}
                                    >
                                      {lvl.levelName}: {lvl.score}分{lvl.isDefault ? ' ·默认' : ''}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {activeModule === 'audit_flow' && item.auditNodes && item.auditNodes.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                  {item.auditNodes.map((node, nIdx) => (
                                    <React.Fragment key={node.id || nIdx}>
                                      <span className="px-1.5 py-0.2 bg-indigo-50 text-indigo-800 text-[10px] font-medium rounded border border-indigo-200/60 flex items-center space-x-1">
                                        <span className="font-bold">{nIdx + 1}. {node.nodeName}</span>
                                        <span className="text-gray-400">({node.approverRole})</span>
                                      </span>
                                      {nIdx < item.auditNodes!.length - 1 && (
                                        <span className="text-gray-300 text-[10px]">?</span>
                                      )}
                                    </React.Fragment>
                                  ))}
                                </div>
                              )}

                              {activeModule === 'evaluation_rule' && item.indicators && item.indicators.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                  {item.indicators.slice(0, 3).map((ind, iIdx) => (
                                    <span key={ind.id || iIdx} className="px-1.5 py-0.2 bg-purple-50 text-purple-800 text-[10px] font-medium rounded border border-purple-200/60">
                                      {ind.name}: {ind.basePoints > 0 ? `${ind.basePoints}分` : ind.calcType}
                                    </span>
                                  ))}
                                  {item.indicators.length > 3 && (
                                    <span className="text-[10px] text-purple-400 font-mono">+{item.indicators.length - 3}项指标</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Column 2 */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            {activeModule === 'data_dict' ? (
                              <div className="flex flex-col space-y-1 items-start">
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-slate-100 text-slate-800 font-mono font-bold rounded border border-slate-300">
                                  <Hash className="w-2.5 h-2.5 text-slate-500" />
                                  <span>编码: {item.dictCode || `DICT_${item.id}`}</span>
                                </span>
                                <span className="text-[10px] text-gray-500 font-medium">
                                  优先级排序号: <strong className="font-mono font-bold text-gray-700">{item.sortOrder || 1}</strong>
                                </span>
                              </div>
                            ) : activeModule === 'report_template' ? (
                              item.templateType === '激活' ? (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-purple-50 text-purple-700 font-bold rounded border border-purple-200">
                                  <Zap className="w-2.5 h-2.5 text-purple-600" />
                                  <span>激活</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-blue-50 text-blue-700 font-bold rounded border border-blue-200">
                                  <FileText className="w-2.5 h-2.5 text-blue-600" />
                                  <span>报送</span>
                                </span>
                              )
                            ) : activeModule === 'audit_score' ? (
                              <div className="flex flex-col space-y-1 items-start">
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-blue-50 text-blue-700 font-bold rounded border border-blue-200">
                                  <FileText className="w-2.5 h-2.5 text-blue-600" />
                                  <span>关联模版：{item.relatedTemplateName || '标准图文报送模板'}</span>
                                </span>
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-amber-50 text-amber-800 font-bold rounded border border-amber-200">
                                  <Award className="w-2.5 h-2.5 text-amber-600" />
                                  <span>总分 {item.totalScore || 100}分 / {item.levelCount || item.scoreLevels?.length || 5}等级</span>
                                </span>
                              </div>
                            ) : activeModule === 'audit_flow' ? (
                              <div className="flex flex-col space-y-1 items-start">
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-blue-50 text-blue-700 font-bold rounded border border-blue-200">
                                  <FileText className="w-2.5 h-2.5 text-blue-600" />
                                  <span>关联模版：{item.relatedTemplateName || '标准图文报送模板'}</span>
                                </span>
                                <div className="flex items-center space-x-1">
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-indigo-50 text-indigo-700 font-bold rounded border border-indigo-200">
                                    <GitBranch className="w-2.5 h-2.5 text-indigo-600" />
                                    <span>{item.flowDepth || item.auditNodes?.length || 2}层深度审批</span>
                                  </span>
                                  {item.orgApplyMode === 'all_orgs' ? (
                                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200">
                                      <Building2 className="w-2.5 h-2.5 text-emerald-600" />
                                      <span>所有机构同时生效</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-amber-50 text-amber-800 font-bold rounded border border-amber-200">
                                      <Building2 className="w-2.5 h-2.5 text-amber-600" />
                                      <span>单机构使能管控 ({item.orgSettings?.filter(o=>!o.enabled).length || 0}个机构失效)</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : activeModule === 'evaluation_rule' ? (
                              <div className="flex flex-col space-y-1 items-start">
                                {item.evalDimension === 'category' ? (
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-purple-50 text-purple-700 font-bold rounded border border-purple-200">
                                    <Layers className="w-2.5 h-2.5 text-purple-600" />
                                    <span>分类考核维度 (关联分类考核)</span>
                                  </span>
                                ) : item.evalDimension === 'org' ? (
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-blue-50 text-blue-700 font-bold rounded border border-blue-200">
                                    <Building2 className="w-2.5 h-2.5 text-blue-600" />
                                    <span>机构考核维度 (关联机构考核)</span>
                                  </span>
                                ) : item.evalDimension === 'person' ? (
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200">
                                    <UserCheck className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>人员考核维度 (关联人员考核)</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-indigo-50 text-indigo-700 font-bold rounded border border-indigo-200">
                                    <Award className="w-2.5 h-2.5 text-indigo-600" />
                                    <span>综合全维度考核</span>
                                  </span>
                                )}
                                <span className="text-[10px] text-gray-500 font-medium">
                                  包含 {item.indicators?.length || 0} 项具体考核指标
                                </span>
                              </div>
                            ) : (
                              <span className="text-gray-400 font-mono text-[11px]">-</span>
                            )}
                          </td>

                          {/* Status Column */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            {item.status === '启用' ? (
                              <span className="px-2 py-0.5 text-[10px] bg-emerald-50 text-emerald-600 font-bold rounded-full">
                                {activeModule === 'audit_score' ? '启用 (当前生效)' : '启用'}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] bg-gray-100 text-gray-500 font-bold rounded-full">
                                {activeModule === 'audit_score' ? '停用 (备用)' : '停用'}
                              </span>
                            )}
                          </td>

                          {/* Update Time Column */}
                          <td className="py-3 px-4 font-mono text-gray-500 whitespace-nowrap">
                            {item.updateTime}
                          </td>

                          {/* Actions Column */}
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center space-x-3">
                              {/* Eye View Button */}
                              <button
                                onClick={() => openPreviewItem(item)}
                                title="查看详情"
                                className="text-gray-400 hover:text-gray-700 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* Status Toggle Switch */}
                              <button
                                onClick={() => handleToggleStatus(item.id)}
                                title={item.status === '启用' ? '点击停用' : '点击启用'}
                                className="cursor-pointer"
                              >
                                <div
                                  className={`w-7 h-3.5 flex items-center rounded-full p-0.5 transition-colors ${
                                    item.status === '启用'
                                      ? 'bg-emerald-500 justify-end'
                                      : 'bg-gray-300 justify-start'
                                  }`}
                                >
                                  <div className="w-2.5 h-2.5 bg-white rounded-full shadow-2xs"></div>
                                </div>
                              </button>

                              {/* Edit Button */}
                              {item.isDefault && activeModule !== 'report_template' ? (
                                <button
                                  disabled
                                  title="系统默认项不支持修改"
                                  className="text-gray-300 cursor-not-allowed opacity-50"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => openEditModal(item)}
                                  title="编辑"
                                  className="text-[#1E5ABB] hover:text-blue-600 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Delete Button */}
                              {item.isDefault && activeModule !== 'report_template' ? (
                                <button
                                  disabled
                                  title="系统默认项不支持删除"
                                  className="text-gray-300 cursor-not-allowed opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleDelete(item)}
                                  title="删除"
                                  className="text-gray-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>


      {/* Audit Flow Detail Modal */}
      {activeModule === 'audit_flow' && selectedAuditFlow && selectedAuditFlowPreviewData && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedAuditFlowId(null)}
        >
          <div
            className="bg-white max-w-[calc(100vw-32px)] max-h-[86vh] rounded-lg shadow-xl border border-gray-200 animate-in fade-in zoom-in-95 duration-200 flex flex-col overflow-hidden"
            style={{ width: selectedAuditFlowPreviewData.panelWidth }}
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-gray-800">审核流程详情</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedAuditFlowId(null)}
                  className="text-gray-400 hover:text-gray-600 cursor-pointer font-bold"
                >
                  ×
                </button>
              </div>
            </div>

            {(() => {
              const previewData = selectedAuditFlowPreviewData;

              return (
                <>
                  <div className="p-5 space-y-4 text-xs overflow-y-auto overflow-x-hidden">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="text-sm font-bold text-gray-800 break-words">
                        {selectedAuditFlow.name}
                      </div>
                      {selectedAuditFlow.isDefault ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200 shrink-0 whitespace-nowrap">
                          <Lock className="w-2.5 h-2.5 text-gray-400" />
                          <span>系统默认</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200 shrink-0 whitespace-nowrap">
                          <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                          <span>自定义</span>
                        </span>
                      )}
                    </div>

                    <div className="rounded-md border border-gray-100 bg-gray-50/70 px-2.5 py-2">
                      <div className="text-[10px] text-gray-400 mb-0.5">说明描述</div>
                      <div className="text-[11px] text-gray-600 leading-relaxed break-words">
                        {selectedAuditFlow.description || '暂无说明描述'}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-gray-400 block">审核节点</span>
                      {renderAuditFlowLinearRows(previewData.flowSteps, previewData.flowRows, previewData.stepsPerRow)}
                    </div>
                  </div>

                  <div className="px-5 py-3 border-t border-gray-200 flex items-center justify-end shrink-0">
                    <button
                      type="button"
                      disabled={selectedAuditFlow.isDefault}
                      onClick={() => {
                        const item = selectedAuditFlow;
                        setSelectedAuditFlowId(null);
                        openEditModal(item);
                      }}
                      className={selectedAuditFlow.isDefault
                        ? 'inline-flex items-center gap-1 px-3 py-1.5 text-xs text-gray-300 bg-gray-50 border border-gray-200 cursor-not-allowed rounded'
                        : 'inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#1E5ABB] border border-blue-200 hover:bg-blue-50 rounded cursor-pointer'}
                      title={selectedAuditFlow.isDefault ? '系统默认流程仅支持查看' : '编辑审核流程'}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>编辑</span>
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Audit Flow Linear Preview Modal */}
      {auditFlowPreviewItem && (() => {
        const previewData = buildAuditFlowLinearPreviewData(auditFlowPreviewItem);

        return (
          <div
            className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4"
            onClick={() => setAuditFlowPreviewItem(null)}
          >
            <div
              className="bg-white rounded-lg shadow-xl max-w-[calc(100vw-32px)] overflow-hidden animate-in fade-in zoom-in-95"
              style={{ width: previewData.panelWidth }}
              onClick={e => e.stopPropagation()}
            >
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <GitBranch className="w-4 h-4 text-[#1E5ABB] shrink-0" />
                  <span className="text-sm font-bold text-gray-800 truncate">{auditFlowPreviewItem.name}</span>
                  {auditFlowPreviewItem.isDefault ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200 shrink-0 whitespace-nowrap">
                      <Lock className="w-2.5 h-2.5 text-gray-400" />
                      <span>系统默认</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200 shrink-0 whitespace-nowrap">
                      <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                      <span>自定义</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setAuditFlowPreviewItem(null)}
                  className="text-gray-400 hover:text-gray-600 cursor-pointer"
                  title="关闭"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {previewData.summaryItems.map(item => (
                    <div key={item.label} className="rounded-md border border-gray-100 bg-gray-50/70 px-2.5 py-2 min-w-0">
                      <div className="text-[10px] text-gray-400 mb-0.5">{item.label}</div>
                      <div className="text-[11px] font-bold text-gray-700 break-words" title={item.value}>{item.value}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-2 rounded-md border border-gray-100 bg-gray-50/70 px-2.5 py-2">
                  <div className="text-[10px] text-gray-400 mb-0.5">说明描述</div>
                  <div
                    className="text-[11px] text-gray-600 leading-relaxed line-clamp-2"
                    title={auditFlowPreviewItem.description || '暂无说明描述'}
                  >
                    {auditFlowPreviewItem.description || '暂无说明描述'}
                  </div>
                </div>
              </div>

              <div className="px-5 py-5">
                {renderAuditFlowLinearRows(previewData.flowSteps, previewData.flowRows, previewData.stepsPerRow)}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Detail Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className={`bg-white rounded-lg shadow-xl w-full ${activeModule === 'report_template' ? 'max-w-4xl' : activeModule === 'audit_score' ? 'max-w-2xl' : 'max-w-lg'} overflow-hidden animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col`}>
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center shrink-0">
              <h3 className="text-sm font-bold text-gray-800">
                {activeModule === 'audit_score' ? '审核打分规则详情' : activeModule === 'stats_metric' ? '指标详情' : activeModule === 'data_dict' ? '数据字典详情' : '配置详情'}{activeModule === 'audit_score' ? '' : ` - ${previewItem.name}`}
              </h3>
              <button
                onClick={() => setPreviewItem(null)}
                className="text-gray-400 hover:text-gray-600 font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs flex-1 overflow-y-auto">
              {activeModule === 'stats_metric' && (
                <div className="space-y-4">
                  <div>
                    <span className="text-gray-400 block mb-1">指标名称:</span>
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <span className="font-bold text-gray-800 text-sm">{previewItem.name}</span>
                      <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200">
                        <Lock className="w-2.5 h-2.5 text-gray-400" />
                        <span>系统默认</span>
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] bg-indigo-50 text-indigo-700 rounded border border-indigo-100 font-bold">
                        {getMetricCategoryLabel(previewItem.metricCategory)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-gray-400 block mb-1">指标分类:</span>
                      <span className="font-bold text-gray-800">{getMetricCategoryLabel(previewItem.metricCategory)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block mb-1">展示名称:</span>
                      <span className="font-bold text-gray-800">{previewItem.displayName || previewItem.name}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block mb-1">单位:</span>
                      <span className="font-bold text-gray-800">{previewItem.unit || getMetricCalcMeta(previewItem.calcType).unit}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block mb-1">未来二次计算:</span>
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded border inline-block ${
                        previewItem.supportsDerived
                          ? 'bg-violet-50 text-violet-700 border-violet-100'
                          : 'bg-slate-50 text-slate-500 border-slate-200'
                      }`}>
                        {previewItem.supportsDerived ? '支持' : '不支持'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-gray-400 block mb-1">计算方式:</span>
                    <p className="p-2.5 bg-blue-50/40 rounded border border-blue-100 text-gray-700 leading-relaxed">
                      {previewItem.formulaText || getMetricCalcMeta(previewItem.calcType).description}
                    </p>
                  </div>

                  <div>
                    <span className="text-gray-400 block mb-1">指标说明:</span>
                    <p className="p-2.5 bg-gray-50 rounded border border-gray-100 text-gray-700 leading-relaxed">
                      {previewItem.description || '暂无详细补充说明'}
                    </p>
                  </div>
                </div>
              )}

              {activeModule === 'data_dict' && (
                <div className="space-y-4">
                  {(() => {
                    const dictMeta = getDictCategoryMeta(previewItem.dictCategory);
                    return (
                      <>
                        <div>
                          <span className="text-gray-400 block mb-1">
                            字典名称:
                          </span>
                          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                            <span className="font-bold text-gray-800 text-sm">{previewItem.name}</span>
                            <span className={`px-1.5 py-0.5 text-[10px] rounded border font-bold ${getDictCategoryBadge(previewItem.dictCategory)}`}>
                              {dictMeta.fullLabel}
                            </span>
                            {previewItem.isDefault ? (
                              <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200">
                                <Lock className="w-2.5 h-2.5 text-gray-400" />
                                <span>系统默认</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200">
                                <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                                <span>自定义</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-gray-400 block mb-1">所属分类:</span>
                            <span className="font-bold text-gray-800">{dictMeta.label}</span>
                          </div>
                          <div>
                            <span className="text-gray-400 block mb-1">状态:</span>
                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                              previewItem.status === '启用' ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'
                            }`}>
                              {previewItem.status}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400 block mb-1">更新时间:</span>
                            <span className="font-mono text-gray-600">{previewItem.updateTime}</span>
                          </div>
                        </div>

                        <div>
                          <span className="text-gray-400 block mb-1">字典编码:</span>
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-slate-100 text-slate-800 font-mono font-bold rounded border border-slate-300">
                            <Hash className="w-2.5 h-2.5 text-slate-500" />
                            <span>{previewItem.dictCode || buildDictCode(previewItem.dictCategory || 'reject_reason', previewItem.sortOrder)}</span>
                          </span>
                        </div>

                        <div>
                          <span className="text-gray-400 block mb-1">
                            提示说明:
                          </span>
                          <p className="p-2.5 bg-gray-50 rounded border border-gray-100 text-gray-700 leading-relaxed">
                            {previewItem.description || dictMeta.description}
                          </p>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {activeModule === 'audit_score' && (() => {
                const levels = previewItem.scoreLevels || [];
                const isEnabled = previewItem.status === '启用';
                const levelCount = previewItem.levelCount || levels.length || 0;

                return (
                  <div className="space-y-4">
                    <div className="text-sm font-bold text-gray-800 break-words">
                      {previewItem.name}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="rounded-md border border-gray-100 bg-gray-50/70 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] text-gray-400 mb-0.5">规则总分</div>
                        <div className="text-[11px] font-bold text-amber-700">{previewItem.totalScore || 100} 分 / {levelCount} 等级</div>
                      </div>
                      <div className="rounded-md border border-gray-100 bg-gray-50/70 px-2.5 py-2 min-w-0">
                        <div className="text-[10px] text-gray-400 mb-0.5">规则状态</div>
                        <div className={`text-[11px] font-bold ${isEnabled ? 'text-emerald-700' : 'text-gray-500'}`}>
                          {isEnabled ? '启用（当前生效）' : '停用（备用规则）'}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-md border border-gray-100 bg-gray-50/70 px-2.5 py-2">
                      <div className="text-[10px] text-gray-400 mb-0.5">说明描述</div>
                      <div className="text-[11px] text-gray-600 leading-relaxed break-words">
                        {previewItem.description || '暂无规则说明'}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-gray-800">等级评分方案</span>
                        <span className="text-[11px] text-gray-400">互斥命中一个等级得分</span>
                      </div>

                      <div className="rounded-md border border-gray-100 bg-gray-50/70 p-2.5 space-y-2">
                        {levels.length > 0 ? levels.map((level, index) => (
                          <div key={level.id || index} className="flex items-center justify-between gap-3 rounded border border-gray-100 bg-white px-3 py-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-50 px-1 text-[10px] font-bold text-[#1E5ABB]">
                                  {index + 1}
                                </span>
                                <span className="font-bold text-gray-800 truncate">{level.levelName}</span>
                              </div>
                              {level.description && (
                                <div className="mt-1 pl-7 text-[10px] text-gray-400 truncate" title={level.description}>
                                  {level.description}
                                </div>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-sm font-bold text-amber-700">{level.score} 分</span>
                          </div>
                        )) : (
                          <div className="py-6 text-center text-[11px] text-gray-400">暂未配置等级评分方案</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {activeModule !== 'report_template' && activeModule !== 'stats_metric' && activeModule !== 'data_dict' && activeModule !== 'audit_score' && (
              <div>
                <span className="text-gray-400 block mb-1">配置项名称:</span>
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-gray-800 text-sm">{previewItem.name}</span>
                  {previewItem.isDefault ? (
                    <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-600 font-bold rounded border border-gray-200">
                      <Lock className="w-2.5 h-2.5 text-gray-400" />
                      <span>系统默认</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 font-bold rounded border border-emerald-200">
                      <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                      <span>自定义</span>
                    </span>
                  )}
                </div>
              </div>
              )}

              {activeModule !== 'report_template' && activeModule !== 'stats_metric' && activeModule !== 'data_dict' && activeModule !== 'audit_score' && (
              <div className="grid grid-cols-2 gap-3">
                {activeModule === 'report_template' && (
                  <div>
                    <span className="text-gray-400 block mb-1">模板类型:</span>
                    {previewItem.templateType === '激活' ? (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-purple-50 text-purple-700 font-bold rounded border border-purple-200">
                        <Zap className="w-2.5 h-2.5 text-purple-600" />
                        <span>激活模板</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] bg-blue-50 text-blue-700 font-bold rounded border border-blue-200">
                        <FileText className="w-2.5 h-2.5 text-blue-600" />
                        <span>模版配置</span>
                      </span>
                    )}
                  </div>
                )}

                {activeModule === 'audit_score' && (
                  <>
                    <div>
                      <span className="text-gray-400 block mb-1">适用范围:</span>
                      <span className="font-bold text-blue-900 text-xs flex items-center space-x-1">
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        <span>全部上报统一适用</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block mb-1">规则总分 / 等级数:</span>
                      <span className="font-bold text-[#1E5ABB] text-xs">
                        {previewItem.totalScore || 100} 分（分 {previewItem.levelCount || previewItem.scoreLevels?.length || 5} 个等级）
                      </span>
                    </div>
                  </>
                )}

                {activeModule === 'audit_flow' && (
                  <>
                    <div>
                      <span className="text-gray-400 block mb-1">关联上报模版:</span>
                      <span className="font-bold text-blue-900 text-xs flex items-center space-x-1">
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        <span>{previewItem.relatedTemplateName || '标准图文报送模板'}</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block mb-1">流程深度 / 机构生效模式:</span>
                      <span className="font-bold text-indigo-900 text-xs flex items-center space-x-1">
                        <GitBranch className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{previewItem.flowDepth || previewItem.auditNodes?.length || 2} 层审批 ({previewItem.orgApplyMode === 'all_orgs' ? '所有机构同时生效' : '针对单机构使能管控'})</span>
                      </span>
                    </div>
                  </>
                )}

                <div>
                  <span className="text-gray-400 block mb-1">属性状态:</span>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-full inline-block ${
                      previewItem.status === '启用'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {previewItem.status} {previewItem.status === '启用' ? '(当前生效)' : '(未启用)'}
                  </span>
                </div>

                <div>
                  <span className="text-gray-400 block mb-1">最后更新时间:</span>
                  <span className="font-mono text-gray-600">{previewItem.updateTime}</span>
                </div>
              </div>
              )}

              {activeModule !== 'report_template' && activeModule !== 'stats_metric' && activeModule !== 'data_dict' && activeModule !== 'audit_score' && (
              <div>
                <span className="text-gray-400 block mb-1">业务说明:</span>
                <p className="p-2.5 bg-gray-50 rounded border border-gray-100 text-gray-700 leading-relaxed">
                  {previewItem.description || '暂无详细补充说明'}
                </p>
              </div>
              )}

              {/* Evaluation Rule Reference & Indicator Breakdown Preview */}
              {activeModule === 'evaluation_rule' && (
                (() => {
                  const target = previewItem.evalTarget || (previewItem.evalDimension === 'org' ? 'org' : previewItem.evalDimension === 'category' ? 'category' : 'person');
                  return (
                    <div className="space-y-3 pt-2 border-t border-gray-100">
                      <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-blue-900 space-y-1.5">
                        <div className="font-bold flex items-center space-x-1.5 text-xs">
                          <Award className="w-4 h-4 text-[#1E5ABB]" />
                          <span>考核评分规则</span>
                        </div>
                        <p className="text-[11px] text-blue-800 leading-relaxed">
                          统计指标的原始计算方式来自统计指标库，考核配置页只维护目标、权重、评分分段和考核等次。
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-gray-800 flex items-center gap-1.5 text-xs">
                            <FileText className="w-3.5 h-3.5 text-[#1E5ABB]" />
                            得分口径
                          </span>
                          <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${getEvaluationTargetBadge(target)}`}>
                            {getEvaluationTargetLabel(target)}
                          </span>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-xs font-mono font-bold text-gray-800 leading-relaxed">
                          {previewItem.fixedFormula || '最终得分 = Σ（各启用统计指标按分段规则折算后的得分）'}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-2.5 rounded border border-gray-100 bg-white">
                          <span className="text-[11px] text-gray-400 block mb-1">目标配置</span>
                          <span className="font-bold text-gray-800 text-[11px]">{getEvaluationTargetSummary(previewItem)}</span>
                        </div>
                        <div className="p-2.5 rounded border border-gray-100 bg-white">
                          <span className="text-[11px] text-gray-400 block mb-1">启用周期</span>
                          <span className="font-bold text-gray-800">{getEvaluationPeriodText(previewItem.enabledPeriods)}</span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded border border-gray-100 bg-white">
                        <span className="text-[11px] text-gray-400 block mb-1">统计指标评分</span>
                        <div className="space-y-2">
                          {(previewItem.evalMetricRules || []).map(rule => (
                            <div key={rule.id} className="p-2 rounded border border-gray-100 bg-gray-50/60">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-gray-800">{rule.metricName}</span>
                                <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded font-bold">
                                  {rule.enabled ? `${rule.weight}%` : '停用'}
                                </span>
                              </div>
                              <p className="text-[10px] text-gray-500 mt-1">{rule.metricFormula}</p>
                              <p className="text-[10px] text-gray-400 mt-1">
                                {rule.scoreMode === 'ratio' ? '得分比例' : '固定分值'} / {rule.segments.length} 个分段
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="p-2.5 rounded border border-gray-100 bg-white">
                        <span className="text-[11px] text-gray-400 block mb-1">考核等次</span>
                        <div className="flex flex-wrap gap-2">
                          {(previewItem.evalGrades || []).map(grade => (
                            <span key={grade.id} className="px-2 py-1 rounded border border-emerald-100 bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                              {grade.name}: {grade.minScore}-{grade.maxScore}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="p-2.5 rounded border border-gray-100 bg-gray-50">
                        <span className="text-[11px] text-gray-400 block mb-1">配置说明</span>
                        <p className="text-[11px] text-gray-600 leading-relaxed">
                          {previewItem.parameterDescription || getEvaluationParameterDescription(target)}
                        </p>
                      </div>
                    </div>
                  );
                })()
              )}

              {/* Audit Flow Breakdown Preview */}
              {activeModule === 'audit_flow' && (
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  {/* Nodes breakdown */}
                  {previewItem.auditNodes && previewItem.auditNodes.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-gray-800 flex items-center space-x-1 text-xs">
                          <GitBranch className="w-3.5 h-3.5 text-indigo-600" />
                          <span>审批流程节点及责任人 ({previewItem.auditNodes.length} 级深度)</span>
                        </span>
                      </div>
                      <div className="bg-indigo-50/40 p-3 rounded-lg border border-indigo-200/60 space-y-2">
                        {previewItem.auditNodes.map((node, idx) => (
                          <div key={node.id || idx} className="bg-white p-2.5 rounded border border-indigo-100 shadow-2xs flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold text-[10px] flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <div>
                                <div className="font-bold text-gray-800 text-xs">{node.nodeName}</div>
                                <div className="text-[11px] text-gray-500 flex items-center space-x-1 mt-0.5">
                                  <UserCheck className="w-3 h-3 text-indigo-500" />
                                  <span>审批角色: <strong className="text-indigo-900 font-semibold">{node.approverRole}</strong></span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center space-x-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[10px] font-mono rounded border border-indigo-200">
                              <Clock className="w-3 h-3 text-indigo-500" />
                              <span>限时 {node.timeLimitMinutes || 15} 分钟</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Organization Scope Breakdown */}
                  <div className="space-y-2">
                    <span className="font-bold text-gray-800 flex items-center space-x-1 text-xs">
                      <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>机构适用范围与使能状态</span>
                    </span>
                    {previewItem.orgApplyMode === 'all_orgs' ? (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center space-x-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>全域生效模式：系统内部全部注册机构/部门均同时统一运行此审核流程。</span>
                      </div>
                    ) : (
                      <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 space-y-2">
                        <p className="text-[11px] text-gray-500 font-medium">单机构使能管控列表:</p>
                        <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                          {(previewItem.orgSettings || []).map(org => (
                            <div key={org.orgId} className={`p-1.5 rounded border text-[11px] flex items-center justify-between ${
                              org.enabled ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900' : 'bg-rose-50/80 border-rose-200 text-rose-900'
                            }`}>
                              <span className="truncate">{org.orgName}</span>
                              <span className={`px-1 py-0.2 rounded text-[9px] font-bold shrink-0 ${
                                org.enabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                              }`}>
                                {org.enabled ? '生效' : '失效'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeModule === 'report_template' && previewItem.fields && (
                <div className="space-y-3">
                  <div className="bg-blue-50/30 p-2.5 rounded border border-blue-100 flex items-center justify-between">
                    <span className="font-bold text-[#1E5ABB] flex items-center space-x-1">
                      <Layers className="w-3.5 h-3.5 text-[#1E5ABB]" />
                      <span>用户真实上报界面预览</span>
                    </span>
                    <span className="text-[11px] text-gray-500">
                      当前模板包含 {previewItem.fields.length} 个字段
                    </span>
                  </div>
                  {renderUserReportPreview(
                    previewItem.fields,
                    '当前模板暂未配置字段',
                    previewItem.templateType,
                    'full'
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/60 flex items-center justify-end gap-2 shrink-0">
              {activeModule === 'audit_score' ? (
                <button
                  type="button"
                  disabled={previewItem.isDefault}
                  onClick={() => {
                    const item = previewItem;
                    setPreviewItem(null);
                    openEditModal(item);
                  }}
                  className={previewItem.isDefault
                    ? 'inline-flex items-center gap-1 px-3 py-1.5 text-xs text-gray-300 bg-gray-50 border border-gray-200 cursor-not-allowed rounded'
                    : 'inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#1E5ABB] border border-blue-200 hover:bg-blue-50 rounded cursor-pointer'}
                  title={previewItem.isDefault ? '系统默认规则仅支持查看' : '编辑审核打分规则'}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>编辑</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="px-4 py-1.5 border border-gray-300 rounded text-gray-600 hover:bg-gray-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="px-4 py-1.5 bg-[#1E5ABB] text-white rounded font-bold hover:bg-[#134092] cursor-pointer"
                  >
                    保存配置
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stats Metric Rule Modal */}
      {metricModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col">
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center shrink-0">
              <h3 className="text-sm font-bold text-gray-800">
                新增统计指标规则
              </h3>
              <button
                onClick={() => setMetricModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveMetric} className="p-5 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-700 font-medium mb-1">规则名称 *</label>
                  <input
                    type="text"
                    required
                    value={metricName}
                    onChange={(e) => {
                      setMetricName(e.target.value);
                      if (!metricDisplayName) setMetricDisplayName(e.target.value);
                    }}
                    placeholder="如: 今日新增上报指标"
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-medium mb-1">前台展示名称</label>
                  <input
                    type="text"
                    value={metricDisplayName}
                    onChange={(e) => setMetricDisplayName(e.target.value)}
                    placeholder="如: 今日新增上报"
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-medium mb-1">系统支持计算口径 *</label>
                  <select
                    value={metricCalcType}
                    onChange={(e) => {
                      const next = e.target.value as MetricCalcType;
                      const meta = getMetricCalcMeta(next);
                      setMetricCalcType(next);
                      setMetricUnit(meta.unit);
                    }}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-white"
                  >
                    {metricCalcOptions.map(option => (
                      <option key={option.id} value={option.id}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-gray-700 font-medium mb-1">统计周期 *</label>
                  <select
                    value={metricPeriod}
                    onChange={(e) => setMetricPeriod(e.target.value as MetricRule['period'])}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-white"
                  >
                    {metricPeriodOptions.map(option => (
                      <option key={option.id} value={option.id}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-gray-700 font-medium mb-1">单位</label>
                  <input
                    type="text"
                    value={metricUnit}
                    onChange={(e) => setMetricUnit(e.target.value)}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-medium mb-1">说明描述</label>
                  <input
                    type="text"
                    value={metricDesc}
                    onChange={(e) => setMetricDesc(e.target.value)}
                    placeholder={getMetricCalcMeta(metricCalcType).description}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-gray-700 font-medium">绑定展示位置 * <span className="text-gray-400 font-normal">可多选，保存后可在页面绑定区继续换绑</span></label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {metricPageOptions.map(page => {
                    const checked = metricPages.includes(page.id);
                    return (
                      <button
                        type="button"
                        key={page.id}
                        onClick={() => toggleMetricPage(page.id)}
                        className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                          checked
                            ? 'bg-blue-50 border-blue-300 text-[#1E5ABB]'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {checked ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5 text-gray-300" />}
                          <span className="font-bold">{page.label}</span>
                        </div>
                        <div className="text-[10px] text-gray-400 mt-1 pl-5">{page.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-800">
                新建规则仅允许选择系统内置计算口径，不支持编辑底层计算公式。保存后可在“展示位置绑定”中换绑到首页或统计管理页面点位。
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setMetricModalOpen(false)}
                  className="px-4 py-1.5 border border-gray-300 rounded text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1E5ABB] text-white rounded font-bold hover:bg-[#134092] cursor-pointer"
                >
                  保存指标规则
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className={`relative bg-white rounded-lg shadow-xl w-full ${configModalModule === 'audit_flow' ? 'max-w-6xl' : configModalModule === 'report_template' ? 'max-w-6xl' : configModalModule === 'audit_score' || configModalModule === 'evaluation_rule' ? 'max-w-3xl' : 'max-w-md'} overflow-hidden animate-in fade-in zoom-in-95 max-h-[92vh] flex flex-col`}>
            {/* Header */}
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center shrink-0">
              <div className="flex items-center space-x-3">
                <h3 className="text-sm font-bold text-gray-800">
                  {editingItem
                    ? configModalModule === 'audit_flow'
                      ? '编辑审核流程层级设计'
                      : `编辑${configModalLabel}`
                    : configModalModule === 'audit_flow'
                      ? '新增审核流程层级设计'
                      : `新增${configModalLabel}`}
                </h3>
              </div>
              <button
                onClick={() => { void requestCloseConfigModal(); }}
                className="text-gray-400 hover:text-gray-600 font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveModal} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* Basic Fields */}
              {configModalModule === 'audit_score' ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr] gap-3">
                    <div>
                      <label className="block text-gray-700 font-medium mb-1">规则名称</label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={e => setFormName(e.target.value)}
                        placeholder="如：标准五级百分制打分规则组"
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-700 font-medium mb-1">说明</label>
                      <input
                        type="text"
                        value={formDesc}
                        onChange={e => setFormDesc(e.target.value)}
                        placeholder="请输入适用场景..."
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[120px_120px_180px] gap-3 items-end">
                    <div>
                      <label className="block text-gray-700 font-medium mb-1">总分</label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          required
                          value={formTotalScore}
                          onChange={e => setFormTotalScore(Number(e.target.value) || 0)}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] font-mono text-sm font-bold text-gray-800"
                        />
                        <span className="text-gray-500 font-bold shrink-0">分</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-gray-700 font-medium mb-1">等级</label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="number"
                          min={2}
                          max={10}
                          required
                          value={formLevelCount}
                          onChange={e => handleLevelCountChange(Number(e.target.value) || 2)}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] font-mono text-sm font-bold text-gray-800"
                        />
                        <span className="text-gray-500 font-bold shrink-0">个</span>
                      </div>
                    </div>

                    {renderFormStatusSegment('启用状态 *')}
                  </div>
                </div>
              ) : configModalModule === 'audit_flow' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-gray-700 font-medium mb-1 text-xs">审核流程名称 *</label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={e => setFormName(e.target.value)}
                        placeholder="请输入审核流程规则名称..."
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] text-xs"
                      />
                    </div>

                    {renderFormStatusSegment('启用状态 *')}

                    <div>
                      <label className="block text-gray-700 font-medium mb-1 text-xs">说明描述</label>
                      <input
                        type="text"
                        value={formDesc}
                        onChange={e => setFormDesc(e.target.value)}
                        placeholder="请输入适用场景与责任主体说明..."
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] text-xs"
                      />
                    </div>
                  </div>

                  {/* Flow Mode Selection Segment — 与 MT 应用管理端一致 */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                        <LinkIcon className="w-3.5 h-3.5 text-gray-500" />
                        <span>审核流程模式 *</span>
                      </span>
                      <span className="text-xs font-semibold text-[#1677ff] bg-[#e6f4ff] px-2.5 py-0.5 rounded-full">
                        当前选中: {formAuditFlowMode === 'step_by_step' ? '逐级审核' : formAuditFlowMode === 'max_n_steps' ? `最多${formMaxIntermediateNodes || 3}级审核` : '直达总机构审核'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        title={
                          isExternalAuditModeLocked
                            ? '未开通外部审核功能，该模式所依赖的外部审核暂不可用，暂时无法使用。'
                            : undefined
                        }
                        onClick={() => handleSwitchAuditFlowMode('step_by_step')}
                        className={`rounded-xl p-3.5 text-left transition-all flex flex-col justify-between cursor-pointer ${
                          formAuditFlowMode === 'step_by_step'
                            ? `border-2 border-[#1677ff] shadow-xs ${isExternalAuditModeLocked ? 'bg-gray-50' : 'bg-white'}`
                            : isExternalAuditModeLocked
                            ? 'border border-gray-200 opacity-55 bg-gray-50 hover:border-gray-300'
                            : 'border border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5 gap-2">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold min-w-0 ${isExternalAuditModeLocked ? 'text-gray-500' : 'text-gray-900'}`}>
                            <span className="truncate">模式一: 逐级审核</span>
                            <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded font-bold bg-amber-50 text-amber-700 border border-amber-200 leading-none">
                              VIP
                            </span>
                          </span>
                          {isExternalAuditModeLocked ? (
                            <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-gray-100 text-gray-500 border border-gray-200 shrink-0">
                              暂不可用
                            </span>
                          ) : (
                            <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-emerald-50 text-emerald-600 border border-emerald-200 shrink-0">
                              推荐
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed">
                          沿组织树逐级向上传递复核，最终由总机构终审并评分（自适应组织深度）。
                        </p>
                        {isExternalAuditModeLocked && (
                          <p className="text-[11px] text-amber-700 leading-relaxed mt-2 pt-2 border-t border-amber-100/80">
                            未开通外部审核功能，该模式所依赖的外部审核暂不可用，暂时无法使用。
                          </p>
                        )}
                      </button>

                      <button
                        type="button"
                        title={
                          isExternalAuditModeLocked
                            ? '未开通外部审核功能，该模式所依赖的外部审核暂不可用，暂时无法使用。'
                            : undefined
                        }
                        onClick={() => handleSwitchAuditFlowMode('max_n_steps')}
                        className={`rounded-xl p-3.5 text-left cursor-pointer transition-all flex flex-col justify-between ${
                          formAuditFlowMode === 'max_n_steps'
                            ? `border-2 border-[#1677ff] shadow-xs ${isExternalAuditModeLocked ? 'bg-gray-50' : 'bg-white'}`
                            : isExternalAuditModeLocked
                            ? 'border border-gray-200 opacity-55 bg-gray-50 hover:border-gray-300'
                            : 'border border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5 gap-2">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold min-w-0 ${isExternalAuditModeLocked ? 'text-gray-500' : 'text-gray-900'}`}>
                            <span className="truncate">模式二: 最多N级审核</span>
                            <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded font-bold bg-amber-50 text-amber-700 border border-amber-200 leading-none">
                              VIP
                            </span>
                          </span>
                          {isExternalAuditModeLocked ? (
                            <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-gray-100 text-gray-500 border border-gray-200 shrink-0">
                              暂不可用
                            </span>
                          ) : (
                            <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-amber-50 text-amber-600 border border-amber-200 shrink-0">
                              上限截断
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed">
                          提报后至多经过 {formMaxIntermediateNodes || 3} 级外部组织节点，超出部分直接穿透至总机构。
                        </p>
                        {isExternalAuditModeLocked && (
                          <p className="text-[11px] text-amber-700 leading-relaxed mt-2 pt-2 border-t border-amber-100/80">
                            未开通外部审核功能，该模式所依赖的外部审核暂不可用，暂时无法使用。
                          </p>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSwitchAuditFlowMode('direct_headquarters')}
                        className={`rounded-xl p-3.5 text-left cursor-pointer transition-all flex flex-col justify-between bg-white ${
                          formAuditFlowMode === 'direct_headquarters'
                            ? 'border-2 border-[#1677ff] shadow-xs'
                            : 'border border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-gray-900">模式三: 直达总机构审核</span>
                          <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-purple-50 text-purple-600 border border-purple-200">
                            极速直达
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed">
                          跳过所有外部组织节点，提报后直接由总机构终审并评分结案。
                        </p>
                      </button>
                    </div>

                    {formAuditFlowMode === 'max_n_steps' && (
                      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-2 mt-2">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-bold text-amber-900">外部组织上限</span>
                            <div className="flex items-center space-x-1.5">
                              {[1, 2, 3, 4, 5].map(depth => (
                                <button
                                  key={depth}
                                  type="button"
                                  onClick={() => handleMaxIntermediateNodesChange(depth)}
                                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                    (formMaxIntermediateNodes || 3) === depth
                                      ? 'bg-amber-500 text-white font-bold shadow-xs'
                                      : 'bg-white border border-gray-200 text-gray-700 hover:bg-amber-100/50'
                                  }`}
                                >
                                  {depth} 级
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-bold text-amber-900">级数计算</span>
                            <div className="flex items-center space-x-1.5">
                              {([
                                { id: 'up' as const, label: '从本级向上' },
                                { id: 'down' as const, label: '从总机构向下' },
                              ]).map(option => (
                                <button
                                  key={option.id}
                                  type="button"
                                  onClick={() => handleMaxNDirectionChange(option.id)}
                                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                    formFlowLevelDirection === option.id
                                      ? 'bg-amber-500 text-white font-bold shadow-xs'
                                      : 'bg-white border border-gray-200 text-gray-700 hover:bg-amber-100/50'
                                  }`}
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : configModalModule === 'data_dict' ? (
                <div className="space-y-3">
                  {(() => {
                    const currentDictMeta = getDictCategoryMeta(formDictCategory);
                    const isRejectReasonForm = formDictCategory === 'reject_reason';
                    const handleDictCategoryChange = (nextCat: string) => {
                      const meta = getDictCategoryMeta(nextCat);
                      const count =
                        (dataStore.data_dict || []).filter(
                          i => (i.dictCategory || 'reject_reason') === nextCat && i.id !== editingItem?.id
                        ).length + 1;
                      setFormDictCategory(nextCat);
                      setFormDictCategoryName(meta.label);
                      setFormDictCode(buildDictCode(nextCat, count));
                      setFormSortOrder(count);
                      if (!editingItem) {
                        setFormDesc(
                          nextCat === 'reject_reason'
                            ? '审核驳回时展示给审核员选择，并作为退回原因同步给上报人。'
                            : meta.description
                        );
                      }
                    };
                    return (
                      <>
                  <div>
                    <label className="block text-gray-700 font-medium mb-1">字典分类 *</label>
                    <select
                      value={formDictCategory}
                      onChange={e => handleDictCategoryChange(e.target.value)}
                      disabled={!!editingItem}
                      className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-white disabled:bg-gray-50 disabled:text-gray-500"
                    >
                      {dictCategoryTabOptions.map(option => (
                        <option key={option.id} value={option.id}>
                          {option.fullLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-medium mb-1">
                        字典名称 *
                      </label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={e => setFormName(e.target.value)}
                        placeholder={isRejectReasonForm ? '如: 信息真实性核查不通过' : `请输入${currentDictMeta.label}名称`}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                      />
                    </div>

                    {renderFormStatusSegment('启用状态 *')}
                  </div>

                  <div>
                    <label className="block text-gray-700 font-medium mb-1">
                      提示说明
                    </label>
                    <textarea
                      rows={2}
                      value={formDesc}
                      onChange={e => setFormDesc(e.target.value)}
                      placeholder={isRejectReasonForm ? '如: 缺乏实质性事实依据或为虚假流言，审核人选择此项将触发退回修改提示...' : '请输入提示说明...'}
                      className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] text-xs"
                    />
                  </div>
                      </>
                    );
                  })()}
                </div>
              ) : configModalModule === 'value_added' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-700 font-medium mb-1">增值业务名称 *</label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={e => setFormName(e.target.value)}
                        placeholder="如: 批量审核 / 指令流转"
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-700 font-medium mb-1">业务编码 *</label>
                      <input
                        type="text"
                        required
                        value={formDictCode}
                        onChange={e => setFormDictCode(e.target.value)}
                        placeholder="如: VA_BATCH_AUDIT"
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] font-mono font-bold text-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-gray-700 font-medium mb-1">业务使用说明与申请条件</label>
                    <textarea
                      rows={2}
                      value={formDesc}
                      onChange={e => setFormDesc(e.target.value)}
                      placeholder="请输入增值扩展业务功能介绍与申请条件说明..."
                      className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] text-xs"
                    />
                  </div>
                </div>
              ) : configModalModule === 'evaluation_rule' ? null : (
                <div className={`grid grid-cols-1 sm:grid-cols-4 gap-3 ${
                  configModalModule === 'report_template' && modalActiveTab === 'preview' ? 'hidden' : ''
                }`}>
                  <div className="sm:col-span-1">
                    <label className="block text-gray-700 font-medium mb-1">模板/配置名称 *</label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={e => setFormName(e.target.value)}
                      placeholder={`请输入${configModalLabel}名称...`}
                      className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                    />
                  </div>

                  {configModalModule === 'report_template' && (
                    <div>
                      <label className="block text-gray-700 font-medium mb-1">模板类型 *</label>
                      <select
                        value={formTemplateType}
                        onChange={e => setFormTemplateType(e.target.value as '报送' | '激活')}
                        className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] bg-white cursor-pointer font-bold text-gray-800"
                      >
                        <option value="报送">报送</option>
                        <option value="激活">激活</option>
                      </select>
                    </div>
                  )}

                  {configModalModule === 'report_template' && renderFormStatusSegment('启用状态 *')}

                  <div className={configModalModule === 'report_template' ? 'sm:col-span-1' : 'sm:col-span-2'}>
                    <label className="block text-gray-700 font-medium mb-1">说明描述</label>
                    <input
                      type="text"
                      value={formDesc}
                      onChange={e => setFormDesc(e.target.value)}
                      placeholder="请输入适用场景说明..."
                      className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                    />
                  </div>
                </div>
              )}

              {/* Audit Score Rule Group Builder */}
              {configModalModule === 'audit_score' && (() => {
                const invalidScoreCount = formScoreLevels.filter(lvl => lvl.score < 0 || lvl.score > formTotalScore).length;
                const isDescending = formScoreLevels.every((lvl, idx) => idx === 0 || formScoreLevels[idx - 1].score >= lvl.score);
                return (
                  <div className="space-y-3 pt-3">
                    {/* Score Levels Table */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1 gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-gray-800 text-xs">等级评分</span>
                          <span className="text-[10px] text-gray-400 font-medium truncate">审核打分时预选该等级</span>
                          {(invalidScoreCount > 0 || !isDescending) && (
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                              invalidScoreCount > 0
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}>
                              {invalidScoreCount > 0 ? `${invalidScoreCount} 项异常` : '建议降序'}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={handleAddScoreLevel}
                          className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded border border-blue-200 font-bold text-[11px] flex items-center space-x-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>新增等级</span>
                        </button>
                      </div>

                      <div className="bg-gray-50/70 p-3 rounded-lg border border-gray-200 space-y-2 max-h-[300px] overflow-y-auto">
                        {formScoreLevels.map((lvl, index) => (
                          <div
                            key={lvl.id}
                            draggable
                            onDragStart={e => {
                              setDraggingScoreLevelIndex(index);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragOver={e => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                            }}
                            onDrop={() => handleDropScoreLevel(index)}
                            onDragEnd={() => setDraggingScoreLevelIndex(null)}
                            className={`p-2.5 rounded-md border shadow-2xs grid grid-cols-1 sm:grid-cols-[42px_110px_80px_1fr_64px_28px] items-center gap-2 transition-all ${
                              draggingScoreLevelIndex === index
                                ? 'border-blue-400 bg-blue-50/70 opacity-60 scale-[0.99]'
                                : 'bg-white border-gray-200 hover:border-blue-200'
                            }`}
                          >
                            <div
                              className="flex items-center gap-1 text-gray-400 hover:text-blue-600 font-mono text-[11px] cursor-grab active:cursor-grabbing select-none p-1 -m-1 rounded hover:bg-gray-100"
                              title="按住拖拽以调整等级顺序"
                            >
                              <GripVertical className="w-3.5 h-3.5 text-gray-400" />
                              <span>#{index + 1}</span>
                            </div>

                            {/* Level Name */}
                            <div className="w-full">
                              <input
                                type="text"
                                required
                                value={lvl.levelName}
                                onChange={e => handleUpdateScoreLevel(index, { levelName: e.target.value })}
                                placeholder="等级名称(如: 一等)"
                                className="w-full px-2.5 py-1 border border-gray-300 rounded text-xs font-bold text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                              />
                            </div>

                            {/* Level Score */}
                            <div className="w-full flex items-center space-x-1">
                              <input
                                type="number"
                                min={0}
                                max={formTotalScore}
                                required
                                value={lvl.score}
                                onChange={e => handleUpdateScoreLevel(index, { score: Number(e.target.value) || 0 })}
                                placeholder="分值"
                                className="w-full px-2 py-1 border border-gray-300 rounded text-xs font-mono font-bold text-amber-700 text-right focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                              />
                              <span className="text-gray-500 font-bold text-xs shrink-0">分</span>
                            </div>

                            {/* Description */}
                            <div className="w-full">
                              <input
                                type="text"
                                value={lvl.description || ''}
                                onChange={e => handleUpdateScoreLevel(index, { description: e.target.value })}
                                placeholder="评定说明或达标要求..."
                                className="w-full px-2.5 py-1 border border-gray-200 rounded text-xs text-gray-600 placeholder:text-gray-300 focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                              />
                            </div>

                            {/* Default (exclusive radio) */}
                            <label
                              className="flex items-center justify-center gap-1 cursor-pointer select-none"
                              title="设为默认等级（审核打分时预选）"
                              onMouseDown={e => e.stopPropagation()}
                              onClick={e => e.stopPropagation()}
                            >
                              <input
                                type="radio"
                                name="score-level-default"
                                checked={!!lvl.isDefault}
                                onChange={() => handleSetDefaultScoreLevel(index)}
                                className="w-3.5 h-3.5 accent-[#1E5ABB] cursor-pointer"
                              />
                              {lvl.isDefault ? (
                                <span className="px-1 py-0.5 rounded text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200">
                                  默认
                                </span>
                              ) : (
                                <span className="text-[10px] text-gray-400 font-medium">设为</span>
                              )}
                            </label>

                            {/* Delete Level */}
                            <button
                              type="button"
                              onClick={() => handleDeleteScoreLevel(index)}
                              className="p-1 text-gray-400 hover:text-red-600 cursor-pointer justify-self-end"
                              title="删除等级"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Audit Flow Builder — 与 MT 应用管理端布局一致 */}
              {configModalModule === 'audit_flow' && (() => {
                const selectedIndex = Math.max(
                  0,
                  formAuditNodes.findIndex(node => node.id === selectedAuditNodeId)
                );
                const selectedNode = formAuditNodes[selectedIndex] || formAuditNodes[0];
                const assigneeSourceOptions = getAuditAssigneeSourceOptionsForNode(selectedNode, selectedIndex);
                const effectiveAssigneeSource = assigneeSourceOptions.some(
                  option => option.id === (selectedNode?.assigneeSource || 'role')
                )
                  ? selectedNode?.assigneeSource || 'role'
                  : assigneeSourceOptions[0]?.id || 'role';
                const isSubmitNode = (node?: AuditNode | null) =>
                  Boolean(
                    node?.isSubmitStage ||
                      node?.nodeName === '上报人' ||
                      node?.nodeName === '上报'
                  );
                const isFinalSelected = Boolean(
                  selectedNode &&
                    (selectedNode.isUnifiedFinalNode ||
                      (!isSubmitNode(selectedNode) && selectedIndex === formAuditNodes.length - 1))
                );
                const isMode12IntermediateSelected =
                  (formAuditFlowMode === 'step_by_step' || formAuditFlowMode === 'max_n_steps') &&
                  selectedNode &&
                  !isSubmitNode(selectedNode) &&
                  !isFinalSelected;
                return (
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                            <LinkIcon className="w-3.5 h-3.5 text-gray-500" />
                            <span>审核节点流转链（共 {formAuditNodes.length} 个阶段）</span>
                          </span>
                          <span className="text-xs text-gray-400 font-normal">
                            点击节点在右侧编辑
                          </span>
                        </div>

                        <div className="border border-gray-200 rounded-xl p-4 bg-white min-h-[420px]">
                          <div className="grid grid-cols-2 gap-3">
                            {formAuditNodes.map((node, index) => {
                              const isSelected = (selectedNode?.id || formAuditNodes[0]?.id) === node.id;
                              const isSubmitStage = isSubmitNode(node);
                              const isFinalScore = Boolean(
                                !isSubmitStage && (node.isUnifiedFinalNode || index === formAuditNodes.length - 1)
                              );

                              return (
                                <div
                                  key={node.id || index}
                                  onClick={() => setSelectedAuditNodeId(node.id)}
                                  className={`rounded-xl p-3.5 cursor-pointer transition-all flex flex-col justify-between ${
                                    isSelected
                                      ? 'border-2 border-[#1677ff] bg-blue-50/20 shadow-xs'
                                      : 'border border-gray-200 bg-white hover:border-blue-300'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center">
                                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${
                                          isFinalScore ? 'bg-[#fa8c16]' : 'bg-[#1677ff]'
                                        }`}>
                                          {index + 1}
                                        </span>
                                        {isFinalScore ? (
                                          <span className="bg-amber-50 text-amber-600 border border-amber-200 text-[11px] px-1.5 py-0.5 rounded font-medium ml-1.5 flex items-center gap-0.5">
                                            <span>🎗️</span>
                                            <span>终审评分</span>
                                          </span>
                                        ) : (
                                          <span className="text-xs font-medium text-gray-500 ml-1.5">
                                            第 {index + 1} 阶段
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center space-x-1 text-gray-400">
                                        {isFinalScore ? (
                                          <span className="bg-gray-100 border border-gray-200 text-gray-500 text-[11px] px-1.5 py-0.5 rounded font-normal">
                                            终点
                                          </span>
                                        ) : (
                                          <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center text-xs font-bold">
                                            →
                                          </span>
                                        )}
                                        <Lock className="w-3 h-3 text-gray-400" />
                                      </div>
                                    </div>

                                    <div className="mt-2.5">
                                      <h4 className="text-sm font-bold text-gray-900 truncate">
                                        {node.nodeName}
                                      </h4>
                                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                                        {isSubmitStage ? '不限固定角色' : getAuditAssigneeSourceLabel(node, index)}
                                      </p>
                                    </div>

                                    <div className={`rounded-lg p-2 text-xs font-medium mt-2.5 ${
                                      isSubmitStage ? 'leading-relaxed' : 'truncate'
                                    } ${
                                      isFinalScore
                                        ? 'bg-amber-50/70 border border-amber-200 text-amber-900'
                                        : 'bg-gray-50 border border-gray-100 text-gray-600'
                                    }`}>
                                      {isSubmitStage
                                        ? '上报功能人员暂无限制'
                                        : isFinalScore
                                        ? (node.approverRole || '总机构管理员')
                                        : node.assigneeSource === 'org_owner'
                                        ? (formAuditFlowMode === 'step_by_step' || formAuditFlowMode === 'max_n_steps')
                                          ? '外部组织联系人'
                                          : '归属外部机构负责人'
                                        : node.assigneeSource === 'user' && getAssigneeUsers(node).length > 0
                                        ? formatAssigneeUsersLabel(node, Boolean(isFinalScore))
                                        : (node.approverRole || '审核员')}
                                    </div>
                                  </div>

                                  {!isSubmitStage && (node.enableTimeout === false ? (
                                    <div className="text-xs text-gray-400 font-medium mt-3">超时提醒关闭</div>
                                  ) : (
                                    <div className="text-xs text-[#1677ff] font-medium flex items-center gap-1 mt-3">
                                      <Clock className="w-3.5 h-3.5 text-[#1677ff]" />
                                      <span>{(node.timeLimitMinutes || 15) >= 60 ? `${(node.timeLimitMinutes || 15) / 60}小时` : `${node.timeLimitMinutes || 15}分`}</span>
                                    </div>
                                  ))}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                            <span>🎛️</span>
                            <span>节点属性编辑 (第 {selectedIndex + 1} 阶段: {selectedNode?.nodeName})</span>
                          </span>
                          <span className="text-xs text-gray-500 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded font-normal flex items-center gap-1">
                            <Lock className="w-3 h-3 text-gray-400" />
                            <span>流程固定节点</span>
                          </span>
                        </div>

                        <div className="border border-gray-200 rounded-xl p-4 bg-white space-y-3.5 min-h-[420px]">
                          {selectedNode && isSubmitNode(selectedNode) ? (
                            <div className="flex flex-col items-center justify-center text-center min-h-[380px] px-8">
                              <p className="text-sm font-bold text-gray-800">上报阶段无需配置</p>
                              <p className="text-xs text-gray-500 mt-2 leading-relaxed">上报功能人员暂无限制，不配置节点属性。</p>
                            </div>
                          ) : selectedNode ? (
                            <>
                              {isFinalSelected && (
                                <div className="bg-amber-50 border border-amber-200 text-amber-800 p-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5">
                                  <span>🎗️</span>
                                  <span>总机构终审通过并完成评分后结案入库</span>
                                </div>
                              )}

                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-bold text-gray-800 mb-1">节点名称</label>
                                  <input
                                    type="text"
                                    readOnly
                                    value={selectedNode.nodeName}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs font-medium bg-gray-50 text-gray-700 cursor-not-allowed"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-bold text-gray-800 mb-1">处理人来源 *</label>
                                  <select
                                    value={effectiveAssigneeSource}
                                    onChange={e => {
                                      const source = e.target.value as AuditNode['assigneeSource'];
                                      const roleOptions = getNodeRoleOptions(selectedNode, selectedIndex);
                                      handleUpdateAuditNode(selectedIndex, {
                                        assigneeSource: source,
                                        assigneeUserName: source === 'user' ? '' : undefined,
                                        assigneeOrgId: undefined,
                                        assigneeUsers: source === 'user' ? [] : undefined,
                                        ...(source === 'org_owner'
                                          ? {
                                              approverRole: isMode12IntermediateSelected
                                                ? '外部组织联系人'
                                                : isFinalSelected
                                                  ? '内部机构负责人'
                                                  : '归属机构负责人',
                                              approverRoles: undefined
                                            }
                                          : source === 'role'
                                            ? buildApproverRoleUpdates([roleOptions[0]])
                                            : { approverRole: '', approverRoles: [] })
                                      });
                                      if (source === 'user') {
                                        const tree = isFinalSelected ? flatInternalOrgNodes : flatExternalOrgNodes;
                                        setExternalPersonPickerOrgId(
                                          selectedNode.assigneeOrgId || tree[0]?.id || null
                                        );
                                      }
                                      if (source !== 'role') setIsRolePickerOpen(false);
                                    }}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  >
                                    {assigneeSourceOptions.map(option => (
                                      <option key={option.id} value={option.id}>{option.label}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              <div>
                                <div>
                                  {effectiveAssigneeSource === 'org_owner' ? (
                                    isMode12IntermediateSelected ? (
                                      <>
                                        <label className="block text-xs font-bold text-gray-800 mb-1">外部组织联系人 *</label>
                                        <select
                                          disabled
                                          value="dynamic_org_contact"
                                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs font-medium bg-gray-100 text-gray-500 cursor-not-allowed"
                                        >
                                          <option value="dynamic_org_contact">按上报组织节点自动匹配联系人</option>
                                        </select>
                                        <p className="text-[11px] text-gray-400 mt-1.5">
                                          每个审核层级自动取对应组织节点的联系人，不支持在此固定选择人员。
                                        </p>
                                      </>
                                    ) : (
                                      <>
                                        <label className="block text-xs font-bold text-gray-800 mb-1">动态处理机制</label>
                                        <div className="bg-emerald-50/70 border border-emerald-200 text-emerald-700 font-medium text-xs px-3 py-2 rounded-lg truncate">
                                          {isFinalSelected ? '动态匹配总机构内部负责人' : '动态匹配归属外部机构负责人'}
                                        </div>
                                      </>
                                    )
                                  ) : effectiveAssigneeSource === 'user' ? (
                                    <>
                                      <label className="block text-xs font-bold text-gray-800 mb-1">
                                        {isFinalSelected
                                          ? '内部机构人员 *'
                                          : isMode12IntermediateSelected
                                            ? '外部组织人员 *'
                                            : '指定外部人员 *'}
                                      </label>
                                      {(() => {
                                        const isInternal = isFinalSelected;
                                        const flatOrgs = isInternal ? flatInternalOrgNodes : flatExternalOrgNodes;
                                        const selectedUsers = getAssigneeUsers(selectedNode);
                                        const resolvePeople = (orgId?: string | null) =>
                                          isInternal
                                            ? getInternalPeopleByOrgId(orgId)
                                            : getPeopleByOrgId(orgId).map(person => ({
                                                id: String(person.id),
                                                name: person.realName
                                              }));
                                        /** 总机构终审·内部机构人员：扁平用户列表，不展示组织节点 */
                                        const flatInternalPeople = isInternal
                                          ? flatOrgs.flatMap(org =>
                                              getInternalPeopleByOrgId(org.id).map(person => ({
                                                ...person,
                                                orgId: org.id,
                                                key: `${org.id}:${person.id}`
                                              }))
                                            )
                                          : [];
                                        return (
                                        <div className="relative" ref={externalPersonPickerRef}>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (!isInternal) {
                                                setExternalPersonPickerOrgId(
                                                  selectedUsers[0]?.orgId ||
                                                    selectedNode.assigneeOrgId ||
                                                    flatOrgs[0]?.id ||
                                                    null
                                                );
                                              }
                                              setIsExternalPersonPickerOpen(open => !open);
                                            }}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                          >
                                            <span className={`truncate ${selectedUsers.length ? 'text-gray-800' : 'text-gray-400'}`}>
                                              {selectedUsers.length
                                                ? formatAssigneeUsersLabel(selectedNode, isInternal)
                                                : '请选择人员（可多选）'}
                                            </span>
                                            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform ${isExternalPersonPickerOpen ? 'rotate-180' : ''}`} />
                                          </button>
                                          {isExternalPersonPickerOpen && (
                                            <div className="absolute left-0 right-0 top-full mt-1 z-30 border border-gray-200 rounded-lg overflow-hidden bg-white shadow-lg">
                                              {isInternal ? (
                                                <div className="h-44 text-xs overflow-y-auto">
                                                  <div className="px-2 py-1.5 text-[10px] font-bold text-gray-500 sticky top-0 bg-white border-b border-gray-100">
                                                    可选人员（多选）
                                                  </div>
                                                  {flatInternalPeople.length === 0 ? (
                                                    <div className="px-2 py-3 text-gray-400 text-[11px]">暂无内部机构人员</div>
                                                  ) : (
                                                    flatInternalPeople.map(person => {
                                                      const selected = selectedUsers.some(
                                                        user => user.orgId === person.orgId && user.userName === person.name
                                                      );
                                                      return (
                                                        <button
                                                          key={person.key}
                                                          type="button"
                                                          onClick={() => {
                                                            const nextUsers = selected
                                                              ? selectedUsers.filter(
                                                                  user => !(user.orgId === person.orgId && user.userName === person.name)
                                                                )
                                                              : [...selectedUsers, { orgId: person.orgId, userName: person.name }];
                                                            handleUpdateAuditNode(
                                                              selectedIndex,
                                                              buildAssigneeUserUpdates(nextUsers)
                                                            );
                                                          }}
                                                          className={`w-full text-left px-2 py-1.5 border-b border-gray-50 transition-colors flex items-center gap-1.5 ${
                                                            selected ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-700 hover:bg-slate-50'
                                                          }`}
                                                        >
                                                          {selected ? (
                                                            <CheckSquare className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                                                          ) : (
                                                            <Square className="w-3.5 h-3.5 shrink-0 text-gray-300" />
                                                          )}
                                                          <span className="truncate">{person.name}</span>
                                                        </button>
                                                      );
                                                    })
                                                  )}
                                                </div>
                                              ) : (
                                              <div className="grid grid-cols-2 h-44 text-xs">
                                                <div className="border-r border-gray-100 overflow-y-auto bg-slate-50/80">
                                                  <div className="px-2 py-1.5 text-[10px] font-bold text-gray-500 sticky top-0 bg-slate-50 border-b border-gray-100">
                                                    外部组织节点
                                                  </div>
                                                  {flatOrgs.map(org => {
                                                    const active =
                                                      (externalPersonPickerOrgId ||
                                                        selectedUsers[0]?.orgId ||
                                                        flatOrgs[0]?.id) === org.id;
                                                    const selectedCount = selectedUsers.filter(
                                                      user => user.orgId === org.id
                                                    ).length;
                                                    return (
                                                      <button
                                                        key={org.id}
                                                        type="button"
                                                        onClick={() => setExternalPersonPickerOrgId(org.id)}
                                                        className={`w-full text-left px-2 py-1.5 border-b border-gray-50 transition-colors ${
                                                          active ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-700 hover:bg-white'
                                                        }`}
                                                        style={{ paddingLeft: `${8 + org.depth * 12}px` }}
                                                      >
                                                        <span className="truncate">{org.name}</span>
                                                        {selectedCount > 0 && (
                                                          <span className="ml-1 text-[10px] text-blue-500">({selectedCount})</span>
                                                        )}
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                                <div className="overflow-y-auto">
                                                  <div className="px-2 py-1.5 text-[10px] font-bold text-gray-500 sticky top-0 bg-white border-b border-gray-100">
                                                    节点人员（多选）
                                                  </div>
                                                  {(() => {
                                                    const orgId =
                                                      externalPersonPickerOrgId ||
                                                      selectedUsers[0]?.orgId ||
                                                      flatOrgs[0]?.id;
                                                    const people = resolvePeople(orgId);
                                                    if (people.length === 0) {
                                                      return (
                                                        <div className="px-2 py-3 text-gray-400 text-[11px]">该组织节点暂无人员</div>
                                                      );
                                                    }
                                                    return people.map(person => {
                                                      const selected = selectedUsers.some(
                                                        user => user.orgId === orgId && user.userName === person.name
                                                      );
                                                      return (
                                                        <button
                                                          key={person.id}
                                                          type="button"
                                                          onClick={() => {
                                                            const nextUsers = selected
                                                              ? selectedUsers.filter(
                                                                  user => !(user.orgId === orgId && user.userName === person.name)
                                                                )
                                                              : [...selectedUsers, { orgId: orgId || '', userName: person.name }];
                                                            setExternalPersonPickerOrgId(orgId || null);
                                                            handleUpdateAuditNode(
                                                              selectedIndex,
                                                              buildAssigneeUserUpdates(nextUsers)
                                                            );
                                                          }}
                                                          className={`w-full text-left px-2 py-1.5 border-b border-gray-50 transition-colors flex items-center gap-1.5 ${
                                                            selected ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-700 hover:bg-slate-50'
                                                          }`}
                                                        >
                                                          {selected ? (
                                                            <CheckSquare className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                                                          ) : (
                                                            <Square className="w-3.5 h-3.5 shrink-0 text-gray-300" />
                                                          )}
                                                          <span className="truncate">{person.name}</span>
                                                        </button>
                                                      );
                                                    });
                                                  })()}
                                                </div>
                                              </div>
                                              )}
                                              <div className="px-2.5 py-1.5 border-t border-gray-100 bg-gray-50 text-[11px] text-gray-600 flex items-center justify-between gap-2">
                                                <span className="truncate">
                                                  已选 {selectedUsers.length} 人（{isInternal ? '可多选' : '可跨机构多选'}）
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() => setIsExternalPersonPickerOpen(false)}
                                                  className="shrink-0 px-2 py-0.5 rounded bg-blue-600 text-white text-[11px] font-medium hover:bg-blue-700"
                                                >
                                                  确定
                                                </button>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                        );
                                      })()}
                                    </>
                                  ) : (
                                    <>
                                      <label className="block text-xs font-bold text-gray-800 mb-1">
                                        {isFinalSelected
                                          ? '内部机构角色 *'
                                          : isMode12IntermediateSelected
                                            ? '外部组织角色 *'
                                            : '外部处理角色 *'}
                                      </label>
                                      {(() => {
                                        const roleOptions = getNodeRoleOptions(selectedNode, selectedIndex);
                                        const selectedRoles = getApproverRoles(selectedNode, roleOptions);
                                        return (
                                          <div className="relative" ref={rolePickerRef}>
                                            <button
                                              type="button"
                                              onClick={() => setIsRolePickerOpen(open => !open)}
                                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                            >
                                              <span className={`truncate ${selectedRoles.length ? 'text-gray-800' : 'text-gray-400'}`}>
                                                {selectedRoles.length ? selectedRoles.join('、') : '请选择角色（可多选）'}
                                              </span>
                                              <ChevronDown className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform ${isRolePickerOpen ? 'rotate-180' : ''}`} />
                                            </button>
                                            {isRolePickerOpen && (
                                              <div className="absolute left-0 right-0 top-full mt-1 z-30 border border-gray-200 rounded-lg overflow-hidden bg-white shadow-lg">
                                                <div className="max-h-44 overflow-y-auto text-xs">
                                                  {roleOptions.map(role => {
                                                    const selected = selectedRoles.includes(role);
                                                    return (
                                                      <button
                                                        key={role}
                                                        type="button"
                                                        onClick={() => {
                                                          const nextRoles = selected
                                                            ? selectedRoles.filter(item => item !== role)
                                                            : [...selectedRoles, role];
                                                          handleUpdateAuditNode(
                                                            selectedIndex,
                                                            buildApproverRoleUpdates(nextRoles)
                                                          );
                                                        }}
                                                        className={`w-full text-left px-3 py-2 border-b border-gray-50 transition-colors flex items-center gap-1.5 ${
                                                          selected ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-700 hover:bg-slate-50'
                                                        }`}
                                                      >
                                                        {selected ? (
                                                          <CheckSquare className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                                                        ) : (
                                                          <Square className="w-3.5 h-3.5 shrink-0 text-gray-300" />
                                                        )}
                                                        <span>{role}</span>
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                                <div className="px-2.5 py-1.5 border-t border-gray-100 bg-gray-50 text-[11px] text-gray-600 flex items-center justify-between gap-2">
                                                  <span>已选 {selectedRoles.length} 个角色</span>
                                                  <button
                                                    type="button"
                                                    onClick={() => setIsRolePickerOpen(false)}
                                                    className="shrink-0 px-2 py-0.5 rounded bg-blue-600 text-white text-[11px] font-medium hover:bg-blue-700"
                                                  >
                                                    确定
                                                  </button>
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </>
                                  )}
                                </div>
                                {getNodeSourceOption(selectedNode, selectedIndex)?.hint && (
                                  <p className="text-[11px] text-gray-400 mt-1.5">
                                    {getNodeSourceOption(selectedNode, selectedIndex)?.hint}
                                  </p>
                                )}
                              </div>

                              <div className="border border-amber-200 bg-amber-50/30 rounded-xl p-3.5 space-y-2">
                                <div className="flex items-center justify-between gap-3">
                                  <label className="text-xs font-bold text-gray-800 shrink-0">无处理人处理规则</label>
                                  {isFinalSelected ? (
                                    <span className="text-xs font-semibold text-amber-900 shrink-0">阻断提交</span>
                                  ) : (
                                    <select
                                      value={
                                        selectedNode.missingRule === 'block' ||
                                        selectedNode.ownerMissingStrategy === 'block_submit'
                                          ? 'block'
                                          : 'skip'
                                      }
                                      onChange={e => {
                                        const block = e.target.value === 'block';
                                        handleUpdateAuditNode(selectedIndex, {
                                          missingRule: block ? 'block' : 'skip',
                                          ownerMissingStrategy: block ? 'block_submit' : 'skip_to_next',
                                        });
                                      }}
                                      className="px-2.5 py-1 border border-amber-200 rounded-lg text-xs font-semibold text-amber-900 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    >
                                      <option value="skip">跳过该节点</option>
                                      <option value="block">阻断提交</option>
                                    </select>
                                  )}
                                </div>
                                <p className="text-xs text-gray-500">
                                  {isFinalSelected
                                    ? '上报时校验终审处理人。没有处理人则阻断提交，并提示联系管理员后再提交。终审固定为阻断提交，不支持修改。'
                                    : selectedNode.missingRule === 'block' || selectedNode.ownerMissingStrategy === 'block_submit'
                                      ? '上报时校验该中间节点处理人。没有处理人则阻断提交，并提示联系管理员后再提交。'
                                      : '无处理人时跳过当前节点，流转到下一审核节点。'}
                                </p>
                              </div>

                              <div className="border border-gray-200 rounded-xl p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-gray-500" />
                                    <span>审核超时提醒</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextState = selectedNode.enableTimeout === false;
                                      handleUpdateAuditNode(selectedIndex, {
                                        enableTimeout: nextState,
                                        timeLimitMinutes: nextState
                                          ? (selectedNode.timeLimitMinutes && selectedNode.timeLimitMinutes > 0
                                              ? selectedNode.timeLimitMinutes
                                              : 15)
                                          : 0
                                      });
                                    }}
                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                      selectedNode.enableTimeout !== false ? 'bg-[#1677ff]' : 'bg-gray-200'
                                    }`}
                                  >
                                    <span
                                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                        selectedNode.enableTimeout !== false ? 'translate-x-4' : 'translate-x-0'
                                      }`}
                                    />
                                  </button>
                                </div>
                                {selectedNode.enableTimeout !== false && (
                                  <>
                                    <div className="flex items-center justify-between gap-2 pt-1">
                                      <div className="flex items-center space-x-2">
                                        {[
                                          { label: '15分', val: 15 },
                                          { label: '30分', val: 30 },
                                          { label: '1小时', val: 60 },
                                          { label: '2小时', val: 120 }
                                        ].map(preset => (
                                          <button
                                            key={preset.val}
                                            type="button"
                                            onClick={() => handleUpdateAuditNode(selectedIndex, { timeLimitMinutes: preset.val, enableTimeout: true })}
                                            className={`px-3 py-1 text-xs rounded-lg font-medium cursor-pointer transition-colors ${
                                              selectedNode.timeLimitMinutes === preset.val
                                                ? 'bg-blue-50 text-[#1677ff] border border-blue-300 font-bold'
                                                : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                                            }`}
                                          >
                                            {preset.label}
                                          </button>
                                        ))}
                                      </div>
                                      <div className="flex items-center space-x-1.5">
                                        <input
                                          type="number"
                                          min="1"
                                          value={selectedNode.timeLimitMinutes || 15}
                                          onChange={e => handleUpdateAuditNode(selectedIndex, { timeLimitMinutes: Number(e.target.value) || 15, enableTimeout: true })}
                                          className="w-16 px-2 py-1 text-xs border border-gray-300 rounded-lg text-center font-bold focus:outline-none focus:ring-1 focus:ring-blue-500"
                                        />
                                        <span className="text-xs text-gray-500">分钟</span>
                                      </div>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">
                                      超过设定时限未处理将自动触发超时催办通知。
                                    </p>
                                  </>
                                )}
                              </div>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Evaluation Rule Builder */}
              {configModalModule === 'evaluation_rule' && (
                <div className="space-y-4 pt-3 border-t border-gray-200">
                  <div className="bg-blue-50/60 p-3.5 rounded-lg border border-blue-200/80 space-y-2">
                    <div className="font-bold text-[#1E5ABB] flex items-center gap-1.5 text-xs">
                      <Award className="w-4 h-4" />
                      <span>1. 基础信息</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-md border border-blue-100">
                      <div>
                        <label className="block text-[11px] text-gray-500 mb-1">方案名称</label>
                        <input type="text" value={formName} disabled className="w-full px-3 py-1.5 border border-gray-200 rounded bg-gray-50 text-gray-500 cursor-not-allowed" />
                      </div>
                      <div>
                        <label className="block text-[11px] text-gray-500 mb-1">考核对象</label>
                        <div className={`w-full px-3 py-1.5 border rounded bg-white font-bold ${getEvaluationTargetBadge(formEvalTarget)}`}>
                          {getEvaluationTargetLabel(formEvalTarget)}
                        </div>
                      </div>
                      {renderFormStatusSegment('启用状态')}
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-gray-500 mb-1">说明</label>
                        <textarea
                          rows={2}
                          value={formDesc}
                          onChange={e => setFormDesc(e.target.value)}
                          className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-emerald-50/40 p-3.5 rounded-lg border border-emerald-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-900 flex items-center gap-1.5 text-xs">
                        <Calendar className="w-4 h-4 text-emerald-600" />
                        <span>2. 目标设置</span>
                      </span>
                      <button type="button" onClick={() => applyEvaluationDayTarget(formTargetDay)} className="text-[11px] text-emerald-700 hover:text-emerald-900 font-bold underline cursor-pointer">
                        按日目标重新生成
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      {evaluationTargetPeriodOptions.map(option => {
                        const valueMap = {
                          day: formTargetDay,
                          week: formTargetWeek,
                          month: formTargetMonth,
                          quarter: formTargetQuarter,
                          year: formTargetYear
                        };
                        const setterMap = {
                          day: (value: number) => applyEvaluationDayTarget(value),
                          week: (value: number) => { setFormTargetWeek(value); markCustomTargetPeriod('week'); },
                          month: (value: number) => { setFormTargetMonth(value); markCustomTargetPeriod('month'); },
                          quarter: (value: number) => { setFormTargetQuarter(value); markCustomTargetPeriod('quarter'); },
                          year: (value: number) => { setFormTargetYear(value); markCustomTargetPeriod('year'); }
                        };
                        const customized = option.id !== 'day' && formCustomTargetPeriods.includes(option.id);
                        return (
                          <div key={option.id} className="bg-white rounded-md border border-emerald-100 p-2">
                            <label className="text-[11px] text-gray-500 mb-1 flex items-center justify-between">
                              <span>{option.label}</span>
                              {customized && <span className="text-[10px] text-amber-700 font-bold">已自定义</span>}
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                value={valueMap[option.id]}
                                onChange={e => setterMap[option.id](Number(e.target.value) || 0)}
                                className="w-full px-2 py-1.5 border border-gray-200 rounded text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                              />
                              <span className="text-[10px] text-gray-400 shrink-0">{option.suffix}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      <span className="text-[11px] text-gray-500 font-bold">启用周期</span>
                      {evaluationPeriodOptions.map(option => {
                        const checked = formEnabledPeriods.includes(option.id);
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => toggleEvaluationPeriod(option.id)}
                            className={`px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer transition-all ${
                              checked ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-600 border-gray-200 hover:border-emerald-300'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-gray-50/70 p-3.5 rounded-lg border border-gray-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-800 flex items-center gap-1.5 text-xs">
                        <ListFilter className="w-4 h-4 text-[#1E5ABB]" />
                        <span>3. 统计指标评分</span>
                      </span>
                      <span className={`text-[11px] font-bold ${formEvalMetricRules.filter(rule => rule.enabled).reduce((sum, rule) => sum + (Number(rule.weight) || 0), 0) === 100 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        启用权重合计 {formEvalMetricRules.filter(rule => rule.enabled).reduce((sum, rule) => sum + (Number(rule.weight) || 0), 0)}%
                      </span>
                    </div>

                    <div className="bg-white rounded-md border border-gray-200 p-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-gray-500 font-bold">从统计指标库添加</span>
                        <span className="text-[10px] text-gray-400">指标计算方式沿用统计指标库</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {defaultEvaluationMetricLibrary
                          .filter(metric => formEvalTarget !== 'person' || metric.metricId !== '521')
                          .map(metric => {
                            const selected = formEvalMetricRules.some(rule => rule.metricId === metric.metricId);
                            return (
                              <button
                                key={metric.metricId}
                                type="button"
                                disabled={selected}
                                onClick={() => addEvaluationMetricRule(metric.metricId)}
                                className={`px-2.5 py-1 rounded border text-[11px] font-bold ${
                                  selected ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed' : 'bg-blue-50 text-[#1E5ABB] border-blue-200 hover:bg-blue-100 cursor-pointer'
                                }`}
                              >
                                {selected ? '已添加 ' : '+ '}{metric.metricName}
                              </button>
                            );
                          })}
                      </div>
                    </div>

                    <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                      {formEvalMetricRules.map((rule, ruleIndex) => (
                        <div key={rule.id} className="bg-white rounded-lg border border-gray-200 p-3 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-gray-900">{rule.metricName}</span>
                                <span className="text-[10px] text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200">{rule.metricUnit}</span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${rule.scoreType === 'lower_better' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                                  {rule.scoreType === 'lower_better' ? '越低越好' : '越高越好'}
                                </span>
                              </div>
                              <p className="text-[10px] text-gray-500 mt-1">{rule.metricFormula}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => updateEvaluationMetricRule(ruleIndex, { enabled: !rule.enabled })}
                                className={`px-2 py-1 rounded-full border text-[10px] font-bold cursor-pointer ${rule.enabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}
                              >
                                {rule.enabled ? '已启用' : '已停用'}
                              </button>
                              <button type="button" onClick={() => deleteEvaluationMetricRule(ruleIndex)} className="p-1 text-gray-400 hover:text-red-600 cursor-pointer" title="删除指标绑定">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-1">权重</label>
                              <div className="flex items-center gap-1">
                                <input type="number" min={0} max={100} value={rule.weight} onChange={e => updateEvaluationMetricRule(ruleIndex, { weight: Number(e.target.value) || 0 })} className="w-full px-2 py-1.5 border border-gray-200 rounded text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                                <span className="text-[11px] text-gray-500">%</span>
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-1">得分模式</label>
                              <select value={rule.scoreMode} onChange={e => updateEvaluationMetricRule(ruleIndex, { scoreMode: e.target.value as EvaluationScoreMode })} className="w-full px-2 py-1.5 border border-gray-200 rounded text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]">
                                <option value="ratio">得分比例</option>
                                <option value="fixed">固定分值</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-gray-500 mb-1">评分方式</label>
                              <div className="px-2 py-1.5 border border-gray-100 rounded bg-gray-50 text-xs font-bold text-gray-700">
                                {rule.scoreType === 'lower_better' ? '时效型分段' : '达成率型分段'}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-gray-500 font-bold">评分分段</span>
                              <button type="button" onClick={() => addEvaluationMetricSegment(ruleIndex)} className="text-[11px] text-[#1E5ABB] hover:underline font-bold cursor-pointer">
                                + 新增分段
                              </button>
                            </div>
                            {rule.segments.map((segment, segmentIndex) => (
                              <div key={segment.id} className="grid grid-cols-12 gap-1.5 items-center">
                                <input value={segment.label} onChange={e => updateEvaluationMetricSegment(ruleIndex, segmentIndex, { label: e.target.value })} className="col-span-3 px-2 py-1.5 border border-gray-200 rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                                <input type="number" value={segment.minValue ?? ''} onChange={e => updateEvaluationMetricSegment(ruleIndex, segmentIndex, { minValue: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="最小" className="col-span-2 px-2 py-1.5 border border-gray-200 rounded text-[11px] font-mono focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                                <input type="number" value={segment.maxValue ?? ''} onChange={e => updateEvaluationMetricSegment(ruleIndex, segmentIndex, { maxValue: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="最大" className="col-span-2 px-2 py-1.5 border border-gray-200 rounded text-[11px] font-mono focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                                <input type="number" value={rule.scoreMode === 'ratio' ? segment.scoreRatio : segment.fixedScore} onChange={e => updateEvaluationMetricSegment(ruleIndex, segmentIndex, rule.scoreMode === 'ratio' ? { scoreRatio: Number(e.target.value) || 0 } : { fixedScore: Number(e.target.value) || 0 })} className="col-span-2 px-2 py-1.5 border border-gray-200 rounded text-[11px] font-mono font-bold focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                                <span className="col-span-2 text-[10px] text-gray-400">{rule.scoreMode === 'ratio' ? '得分比例%' : '固定分值'}</span>
                                <button type="button" onClick={() => deleteEvaluationMetricSegment(ruleIndex, segmentIndex)} className="col-span-1 text-gray-400 hover:text-red-600 cursor-pointer" title="删除分段">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-amber-50/50 p-3.5 rounded-lg border border-amber-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-900 flex items-center gap-1.5 text-xs">
                        <Award className="w-4 h-4 text-amber-600" />
                        <span>4. 考核等次</span>
                      </span>
                      <button type="button" onClick={addEvaluationGrade} className="text-[11px] text-amber-800 hover:underline font-bold cursor-pointer">+ 新增等次</button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-gray-500 mb-1">总分值</label>
                        <input type="number" min={1} value={formEvalTotalScore} onChange={e => setFormEvalTotalScore(Number(e.target.value) || 100)} className="w-full px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] font-mono font-bold" />
                      </div>
                      <div className="sm:col-span-2 flex items-end text-[11px] text-amber-800 leading-relaxed">
                        等次只定义最终得分区间，不参与统计指标原始计算。
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {formEvalGrades.map((grade, index) => (
                        <div key={grade.id} className="grid grid-cols-12 gap-1.5 items-center bg-white rounded border border-amber-100 p-2">
                          <input value={grade.name} onChange={e => updateEvaluationGrade(index, { name: e.target.value })} className="col-span-4 px-2 py-1.5 border border-gray-200 rounded text-xs font-bold focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                          <input type="number" value={grade.minScore} onChange={e => updateEvaluationGrade(index, { minScore: Number(e.target.value) || 0 })} className="col-span-3 px-2 py-1.5 border border-gray-200 rounded text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                          <span className="col-span-1 text-center text-gray-400">至</span>
                          <input type="number" value={grade.maxScore} onChange={e => updateEvaluationGrade(index, { maxScore: Number(e.target.value) || 0 })} className="col-span-3 px-2 py-1.5 border border-gray-200 rounded text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]" />
                          <button type="button" onClick={() => deleteEvaluationGrade(index)} className="col-span-1 text-gray-400 hover:text-red-600 cursor-pointer" title="删除等次">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Custom Field Elements Configuration for report_template */}
              {configModalModule === 'report_template' && (
                <div className="pt-2 border-t border-gray-200">
                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_390px] gap-4">
                      <div className="space-y-3 min-w-0">
                        <div className="relative bg-white rounded-lg border border-gray-200 overflow-hidden">
                          {fieldAddNotice && (
                            <div className="absolute left-1/2 top-2 z-20 -translate-x-1/2 px-3 py-1.5 bg-gray-900/90 text-white rounded-md shadow-lg text-xs font-bold flex items-center gap-1.5 animate-in fade-in zoom-in-95 pointer-events-none">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                              <span>{fieldAddNotice}</span>
                            </div>
                          )}

                          <div className="px-3 py-2 bg-gray-50/80 border-b border-gray-100 flex items-center justify-between gap-2">
                            <span className="font-bold text-gray-800 text-xs">字段配置 ({formFields.length} 项)</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={openGlobalTemplatePicker}
                                className="flex items-center gap-1.5 text-xs text-[#1E5ABB] hover:bg-blue-50 font-bold px-2 py-1 rounded border border-blue-200 bg-white transition-colors cursor-pointer"
                                title="从全局启用模板中选择并复制字段"
                              >
                                <Wand2 className="w-3.5 h-3.5" />
                                <span>使用全局标准模板</span>
                              </button>
                              <button
                                type="button"
                                onClick={resetFormFieldsToInitial}
                                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 font-medium px-2 py-1 rounded transition-colors cursor-pointer"
                                title="清空当前字段，恢复为初始状态"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>清空</span>
                              </button>
                            </div>
                          </div>

                          {formFields.length === 0 ? (
                            <div className="p-8 text-center bg-gray-50 text-gray-400 space-y-3">
                              <Layers className="w-8 h-8 text-gray-300 mx-auto" />
                              <p className="text-xs">暂未添加字段，请点击下方“添加字段”或右上角“使用全局标准模板”。</p>
                              <div className="pt-2 flex items-center justify-center">
                                <button
                                  type="button"
                                  onClick={() => handleAddField('text')}
                                  className="w-full max-w-xs py-2 px-4 bg-[#1E5ABB] hover:bg-[#134092] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>添加字段</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="p-3 space-y-2">
                              {formFields.map((field, index) => {
                                const meta = getFieldTypeMeta(field.type);
                                const IconComp = meta.icon;
                                return (
                                  <div
                                    key={field.id}
                                    ref={index === formFields.length - 1 ? latestFieldRef : null}
                                    draggable
                                    onDragStart={() => setDraggingFieldIndex(index)}
                                    onDragOver={e => e.preventDefault()}
                                    onDrop={() => handleDropField(index)}
                                    onDragEnd={() => setDraggingFieldIndex(null)}
                                    className={`bg-white p-3 rounded-lg border shadow-2xs hover:border-blue-200 transition-colors space-y-2 cursor-move ${
                                      draggingFieldIndex === index
                                        ? 'border-blue-300 bg-blue-50/50 opacity-70'
                                        : 'border-gray-200'
                                    }`}
                                  >
                                    <div className="flex items-start gap-2">
                                      <span className="w-6 h-6 rounded bg-gray-100 text-gray-500 text-[10px] font-mono flex items-center justify-center gap-0.5 shrink-0 mt-0.5" title="拖拽调整字段顺序">
                                        <GripVertical className="w-2.5 h-2.5 text-gray-300" aria-hidden="true" />
                                        <span>{index + 1}</span>
                                      </span>
                                      <div className="flex-1 min-w-0 space-y-2">
                                        <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr] gap-2">
                                          <div className="relative">
                                            <select
                                              value={field.type}
                                              onChange={e => {
                                                const nextType = e.target.value as FieldType;
                                                handleUpdateField(index, {
                                                  type: nextType,
                                                  linkFeatures:
                                                    nextType === 'link'
                                                      ? field.type === 'link'
                                                        ? field.linkFeatures
                                                        : [...DEFAULT_LINK_FIELD_FEATURES]
                                                      : undefined
                                                });
                                              }}
                                              className="w-full pl-7 pr-2 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] cursor-pointer"
                                            >
                                              {(formTemplateType === '激活' ? activationFieldTypeOptions : reportFieldTypeOptions).map(type => (
                                                <option key={type} value={type}>{getFieldTypeMeta(type).label}</option>
                                              ))}
                                            </select>
                                            <IconComp className="w-3.5 h-3.5 text-blue-600 absolute left-2 top-2 pointer-events-none" />
                                          </div>
                                          <input
                                            type="text"
                                            required
                                            value={field.name}
                                            onChange={e => handleUpdateField(index, { name: e.target.value })}
                                            placeholder="字段名称，例如: 事件主题"
                                            className="w-full px-2.5 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-[#1E5ABB] text-xs font-medium text-gray-800"
                                          />
                                        </div>

                                        {field.type === 'file' ? (
                                          <input
                                            type="text"
                                            disabled
                                            value="支持图片、文档，单文件≤20MB，单次附件最多 5 个"
                                            title="附件控件提示语固定，不可编辑"
                                            className="w-full px-2.5 py-1.5 text-xs bg-gray-100 border border-gray-200 rounded text-gray-500 cursor-not-allowed"
                                          />
                                        ) : (
                                          <input
                                            type="text"
                                            value={field.placeholder || ''}
                                            onChange={e => handleUpdateField(index, { placeholder: e.target.value })}
                                            placeholder="给提报人员看的填写提示，例如：请简要说明事件经过"
                                            className="w-full px-2.5 py-1.5 text-xs bg-gray-50/60 border border-gray-200 rounded text-gray-600 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                                          />
                                        )}
                                        {field.type === 'link' && (
                                          <LinkExtractCapabilityPicker
                                            compact
                                            linkFeatures={field.linkFeatures}
                                            valueAddedItems={dataStore.value_added}
                                            onChange={(next) =>
                                              handleUpdateField(index, { linkFeatures: next })
                                            }
                                          />
                                        )}
                                        {field.type === 'select' && (
                                          <div className="p-2 bg-rose-50/40 border border-rose-100 rounded space-y-1.5">
                                            <div className="text-[10px] text-rose-700 font-bold">选择项配置</div>
                                            <div className="space-y-1.5">
                                              {(field.options && field.options.length > 0 ? field.options : ['']).map((option, optionIndex) => (
                                                <div key={optionIndex} className="flex items-center gap-1.5">
                                                  <input
                                                    type="text"
                                                    value={option}
                                                    onChange={e => {
                                                      const next = [...(field.options && field.options.length > 0 ? field.options : [''])];
                                                      next[optionIndex] = e.target.value;
                                                      handleUpdateField(index, { options: next });
                                                    }}
                                                    placeholder={`选项${optionIndex + 1}`}
                                                    className="flex-1 px-2 py-1 text-[11px] bg-white border border-rose-100 rounded text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#1E5ABB]"
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() => handleUpdateField(index, { options: (field.options || []).filter((_, idx) => idx !== optionIndex) })}
                                                    className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                                    title="删除选项"
                                                  >
                                                    <Trash2 className="w-3 h-3" />
                                                  </button>
                                                </div>
                                              ))}
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => handleUpdateField(index, { options: [...(field.options || []), `选项${(field.options || []).length + 1}`] })}
                                              className="px-2 py-1 text-[10px] font-bold text-rose-700 bg-white border border-rose-100 rounded hover:border-rose-300 cursor-pointer"
                                            >
                                              新增选项
                                            </button>
                                          </div>
                                        )}
                                        {field.type === 'identity' && (
                                          <div className="p-2 bg-blue-50/50 border border-blue-100 rounded space-y-1.5">
                                            <div className="text-[10px] text-blue-700 font-bold">角色列表（可多选）</div>
                                            <div className="flex flex-wrap gap-1.5">
                                              {systemRoleOptions.map(role => {
                                                const selected = (field.options || []).includes(role);
                                                return (
                                                  <button
                                                    key={role}
                                                    type="button"
                                                    onClick={() => handleUpdateField(index, {
                                                      options: selected
                                                        ? (field.options || []).filter(option => option !== role)
                                                        : [...(field.options || []), role]
                                                    })}
                                                    className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                                                      selected
                                                        ? 'bg-[#1E5ABB] text-white border-[#1E5ABB]'
                                                        : 'bg-white text-blue-700 border-blue-100 hover:border-blue-300'
                                                    }`}
                                                  >
                                                    {role}
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>

                                      <div className="flex flex-col items-center gap-1 shrink-0 mt-0.5">
                                        <button
                                          type="button"
                                          onClick={() => handleUpdateField(index, { required: !field.required })}
                                          className={`h-6 px-1.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                                            field.required
                                              ? 'bg-red-50 text-red-600 border border-red-200'
                                              : 'bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200'
                                          }`}
                                          title={field.required ? '点击设为选填' : '点击设为必填'}
                                        >
                                          {field.required ? '必' : '选'}
                                        </button>
                                        <button type="button" onClick={() => handleDeleteField(index)} className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer" title="删除字段">
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}

                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={() => handleAddField('text')}
                                  className="w-full py-2.5 px-3 border-2 border-dashed border-[#1E5ABB]/30 hover:border-[#1E5ABB] bg-blue-50/40 hover:bg-blue-50/80 text-[#1E5ABB] hover:text-[#134092] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs group"
                                >
                                  <Plus className="w-4 h-4 transition-transform group-hover:scale-110 text-[#1E5ABB]" />
                                  <span>添加字段</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="block">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-gray-800">实时预览</span>
                            <span className="text-[11px] text-gray-400">模拟用户真实上报界面</span>
                          </div>
                          {renderUserReportPreview(
                            formFields,
                            '请先在左侧添加表单字段'
                          )}
                        </div>
                      </div>
                    </div>
                </div>
              )}

              {/* Modal Buttons */}
              <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 mt-3 flex justify-end space-x-2 border-t border-gray-100 bg-white px-5 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.04)]">
                <button
                  type="button"
                  onClick={() => { void requestCloseConfigModal(); }}
                  className="px-4 py-1.5 border border-gray-300 rounded text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isAuditFlowSaveLocked}
                  title={
                    isAuditFlowSaveLocked
                      ? '未开通外部审核功能，该模式所依赖的外部审核暂不可用，暂时无法使用。'
                      : undefined
                  }
                  className={`px-4 py-1.5 rounded font-bold ${
                    isAuditFlowSaveLocked
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-[#1E5ABB] text-white hover:bg-[#134092] cursor-pointer'
                  }`}
                >
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {globalTemplatePickerOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-6"
          onClick={closeGlobalTemplatePicker}
        >
          <div
            className="w-full max-w-[440px] bg-white rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-gray-800">选择全局标准模板</div>
                <div className="text-[11px] text-gray-400 mt-0.5">选择后点击确认，将复制其字段到当前表单</div>
              </div>
              <button
                type="button"
                onClick={closeGlobalTemplatePicker}
                className="w-7 h-7 shrink-0 rounded flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
              >
                <WinCloseIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[360px] overflow-y-auto p-3 space-y-1.5">
              {enabledGlobalTemplatesForDesigner.length === 0 ? (
                <div className="py-10 text-center text-xs text-gray-400">
                  暂无同类型已启用的全局模板
                </div>
              ) : (
                enabledGlobalTemplatesForDesigner.map((t) => {
                  const active = t.id === draftGlobalTemplateId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDraftGlobalTemplateId(t.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-400 bg-blue-50/80 ring-1 ring-blue-200'
                          : 'border-gray-100 hover:border-blue-200 hover:bg-blue-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            active ? 'text-[#1E5ABB]' : 'text-gray-800'
                          }`}
                        >
                          {t.name}
                        </span>
                        <span className="shrink-0 text-[10px] text-gray-400">
                          {(Array.isArray(t.fields) ? t.fields.length : 0)} 个字段
                        </span>
                      </div>
                      {t.description ? (
                        <div className="mt-1 text-[11px] text-gray-400 line-clamp-2">{t.description}</div>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
            <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeGlobalTemplatePicker}
                className="px-4 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-600 transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmGlobalTemplatePicker}
                disabled={!draftGlobalTemplateId}
                className="px-4 py-1.5 rounded-lg bg-[#1E5ABB] hover:bg-[#134092] disabled:bg-blue-300 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};






