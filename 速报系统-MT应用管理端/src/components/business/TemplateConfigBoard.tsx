import React, { useState, useEffect, useRef } from 'react';
import { alertDialog, confirmDialog } from '../common/ConfirmDialog';
import { ControlNoticeTip } from './ControlNoticeTip';
import { LinkExtractCapabilityPicker } from './LinkExtractCapabilityPicker';
import { LinkAiExtractPreviewButton } from './LinkFieldPreviewExtras';
import {
  type LinkFieldFeature,
  type ValueAddedProvisionLike,
  hasLinkAiExtract,
  hasLinkScreenshot,
  normalizeLinkFieldFeatures
} from '../../shared/linkFieldFeatures';
import {
  publishGlobalTemplateCatalog,
  readGlobalTemplateCatalog
} from '../../shared/globalTemplateCatalog';
import {
  FileText,
  Zap,
  Plus,
  Lock,
  Edit3,
  Trash2,
  Copy,
  ArrowRight,
  Smartphone,
  Monitor,
  Check,
  Calendar as CalendarIcon,
  Paperclip,
  Link as LinkIcon,
  Hash,
  Type,
  ListFilter,
  UserCheck,
  User,
  Eye,
  RotateCcw,
  MoveHorizontal,
  Undo2,
  Save,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Shield,
  CreditCard,
  Phone,
  Info,
  Award,
  GitBranch,
  Wand2,
  ChevronDown,
  ArrowUpDown,
  Clock,
  X,
  Layers,
  MoreHorizontal,
  Loader2,
  Camera,
  RefreshCw,
  AlertCircle,
  AlignLeft,
  CircleDot,
  CheckSquare,
  ListChecks,
  Square,
  Search
} from 'lucide-react';

export type TemplateType = '报送' | '激活';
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
  | 'identity'
  | 'phone'
  | 'gender'
  | 'id_card'
  | 'bank_card'
  | 'email'
  | 'address';

export interface TemplateFieldItem {
  id: string;
  name: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  /** 链接字段功能配置：AI 三档 → AI识别；截图 → 截图按钮 */
  linkFeatures?: LinkFieldFeature[];
  /** 来自全局固定字段规则：true 锁定不可改，false 默认带入可改；未设置时按旧版固定字段判断 */
  locked?: boolean;
  /** 文本字段以多行输入框展示 */
  multiline?: boolean;
  /** 单行 / 多行文本的字数上限，未设置表示不限制 */
  maxLength?: number;
  /** PC 端手动指定的宽度，未设置时按字段类型自动排布；H5 端不受影响 */
  pcWidth?: PcFieldWidth;
}

export type PcFieldWidth = 'full' | 'half';

/** PC 端默认全部控件占整行；仅显式设置 pcWidth='half' 时半行 */
export const isAutoWideOnPc = (_field: TemplateFieldItem) => true;

export const TEXT_MAX_LENGTH_DEFAULT = 20;
export const TEXTAREA_MAX_LENGTH_DEFAULT = 500;
export const TEXT_MAX_LENGTH_LIMIT = 5000;

export const defaultMaxLengthOf = (multiline?: boolean) =>
  multiline ? TEXTAREA_MAX_LENGTH_DEFAULT : TEXT_MAX_LENGTH_DEFAULT;

/** 单行 / 多行互切时，仍为原默认值的上限随之切换到新默认值，自定义值保留 */
export const switchMaxLength = (current: number | undefined, fromMultiline: boolean, toMultiline: boolean) =>
  current === defaultMaxLengthOf(fromMultiline) ? defaultMaxLengthOf(toMultiline) : current;

export const isValidMaxLength = (value?: number) =>
  value === undefined || (Number.isInteger(value) && value >= 1 && value <= TEXT_MAX_LENGTH_LIMIT);

export const parseMaxLengthInput = (raw: string): number | undefined => (raw.trim() === '' ? undefined : Number(raw));

/** 设计器中的字段控件：多行文本以 text + multiline 存储，兼容固定字段规则的「输入方式」 */
export type FieldControl = FieldType | 'textarea';

export const OPTION_FIELD_TYPES: FieldType[] = ['radio', 'checkbox', 'select', 'multi_select'];

export const fieldControlOf = (field: TemplateFieldItem): FieldControl =>
  field.type === 'text' && field.multiline ? 'textarea' : field.type;

export interface BusinessTemplateItem {
  id: string;
  name: string;
  templateType: TemplateType;
  isDefault: boolean;
  /** 历史标准模板标记（兼容旧数据；「设为标准模板」入口已下线） */
  isPreset?: boolean;
  /** 机构侧快捷上报模板（报送类；全机构仅允许一个） */
  isQuickReportTemplate?: boolean;
  status: '启用' | '停用';
  /** 创建时间；缺省时排序回退到 updateTime */
  createTime?: string;
  updateTime: string;
  description: string;
  fields: TemplateFieldItem[];
  // Other business rules attached to template
  scoreRuleId?: string;
  scoreTiming?: '初审打分' | '终审打分';
  includeInEvaluation?: boolean;
  auditFlowId?: string;
  // Verification options for activation
  verificationOptions?: {
    phoneVerify: boolean;
    idCardVerify: boolean;
    bankCardVerify: boolean;
  };
  adaptedRoles?: string[];
}

interface TemplateConfigBoardProps {
  institutionId?: number | string | null;
  isGlobalScope?: boolean;
  onSaveNotice?: (msg: string) => void;
  onNavigateToWorkflow?: () => void;
  onNavigateToScoring?: () => void;
  titleMode?: 'card' | 'plain' | 'hidden';
  titleExtra?: React.ReactNode;
  /** 来自审核打分规则模块的启用项（停用项不传） */
  scoringRuleOptions?: ScoringRuleOptionItem[];
  /** 来自审核流程配置模块的启用项（停用项不传） */
  auditFlowOptions?: AuditFlowOptionItem[];
  /**
   * 为 true 时：模板若绑定模式一/二流程则禁止启用 / 关联。
   * 应用端「外部审核」未开通时应传 true；机构侧已开通后停用只控入口，传 false。
   */
  blockExternalDependentFlows?: boolean;
  /** 模式一/二审核流程 id（不论启停），用于启用模板时校验 */
  externalDependentFlowIds?: string[];
  /** 当前作用域增值业务列表，用于链接「功能配置」VIP 开通校验 */
  valueAddedItems?: ValueAddedProvisionLike[];
}

export interface ScoringRuleOptionItem {
  id: string;
  name: string;
  maxScore: number;
  grades: { name: string; score: number }[];
}

const SCORING_RULE_OPTIONS: ScoringRuleOptionItem[] = [
  {
    id: 'sr_100_standard',
    name: '标准五级百分制打分规则组',
    maxScore: 100,
    grades: [
      { name: '一等', score: 100 },
      { name: '二等', score: 90 },
      { name: '三等', score: 80 },
      { name: '四等', score: 70 },
      { name: '五等', score: 60 }
    ]
  },
  {
    id: 'sr_30_simple',
    name: '三级简易打分规则组',
    maxScore: 30,
    grades: [
      { name: '一等（采用）', score: 30 },
      { name: '二等（存留）', score: 20 },
      { name: '三等（参考）', score: 10 }
    ]
  },
  {
    id: 'sr_custom_score',
    name: '自定义加减分评价规则组',
    maxScore: 100,
    grades: [
      { name: '重特大正面', score: 100 },
      { name: '常规正面', score: 80 },
      { name: '一般动态', score: 60 },
      { name: '瑕疵需整改', score: 30 }
    ]
  }
];

export interface AuditFlowNodePreview {
  order: number;
  name: string;
  role: string;
  duration: string;
}

export interface AuditFlowOptionItem {
  id: string;
  name: string;
  depth: number;
  fallbackText: string;
  applyScopeText: string;
  nodes: AuditFlowNodePreview[];
  /** adaptive/max_n 依赖外部审核；direct 不依赖 */
  flowMode?: 'adaptive' | 'max_n' | 'direct';
}

const AUDIT_FLOW_PRESET_OPTIONS: AuditFlowOptionItem[] = [
  {
    id: 'flow_adaptive_tree_3',
    name: '逐级审核流程（组织树自适应）（3级）',
    depth: 3,
    fallbackText: '兜底: 直转上级',
    applyScopeText: '全辖机构适用',
    nodes: [
      { order: 1, name: '本级机构初审', role: '本级机构负责人', duration: '15m' },
      { order: 2, name: '上级机构逐级复核', role: '上级机构负责人', duration: '30m' },
      { order: 3, name: '总机构终审并评分', role: '总机构管理员', duration: '60m' }
    ]
  },
  {
    id: 'flow_max_3_fast',
    name: '最多3级快速审核流程（2级/3级）',
    depth: 3,
    fallbackText: '兜底: 越级送审',
    applyScopeText: '直报模板适用',
    nodes: [
      { order: 1, name: '本级机构初审', role: '本级机构负责人', duration: '15m' },
      { order: 2, name: '中继机构复核（至多3级）', role: '归属机构负责人', duration: '20m' },
      { order: 3, name: '总机构终审并评分', role: '总机构管理员', duration: '60m' }
    ]
  },
  {
    id: 'flow_direct_2_fast',
    name: '两级极速直签研判流程（2级）',
    depth: 2,
    fallbackText: '兜底: 超时默认签发',
    applyScopeText: '应急模板适用',
    nodes: [
      { order: 1, name: '应急初审与研判', role: '归属机构负责人', duration: '10m' },
      { order: 2, name: '总机构终审并评分', role: '总机构管理员', duration: '30m' }
    ]
  },
  {
    id: 'flow_multi_4_level',
    name: '四级跨层级全辖联审流程（4级）',
    depth: 4,
    fallbackText: '兜底: 联合会商转办',
    applyScopeText: '重点事件模板适用',
    nodes: [
      { order: 1, name: '本级机构初审', role: '本级机构负责人', duration: '15m' },
      { order: 2, name: '区县中心复核', role: '区县级网信负责人', duration: '30m' },
      { order: 3, name: '市级应急指挥中心初核', role: '市级值班负责人', duration: '45m' },
      { order: 4, name: '总机构终审并评分', role: '总机构管理员', duration: '60m' }
    ]
  }
];

// 报送模板固定字段：第 1 行锁定单行文本（必填不可改）、第 2 行锁定多行文本（必填可改）；名称 / 提示 / 字数可改，不可删除或排序
export const TITLE_FIELD_ID = 'fixed_event_title';
export const DETAIL_FIELD_ID = 'fixed_event_detail';

export const fixedReportFields: TemplateFieldItem[] = [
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

export const isFixedReportField = (id?: string) => fixedReportFields.some(f => f.id === id);

export const withFixedReportFields = (fields: TemplateFieldItem[]): TemplateFieldItem[] => [
  ...fixedReportFields.map(f => ({ ...f })),
  ...fields.filter(f => !isFixedReportField(f.id) && !/事件标题|事件详情|上报标题|上报内容描述/.test(f.name))
];

export const isLockedField = (field?: TemplateFieldItem) =>
  !!field && (field.locked ?? isFixedReportField(field.id));

/** 上报标题必填开关锁定；上报内容描述必填可改 */
export const isRequiredLockedField = (field?: TemplateFieldItem) => !!field && field.id === TITLE_FIELD_ID;

/** 固定字段结构约束：第 1 行单行文本且必填，第 2 行多行文本；旧默认字数 50 迁移为 20 */
export const normalizeFixedFieldConstraints = (fields: TemplateFieldItem[]): TemplateFieldItem[] =>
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

const usesFixedFieldRule = (fields: TemplateFieldItem[] = []) => fields.some(f => f.locked !== undefined);

const normalizeTemplateFields = (list: BusinessTemplateItem[]): BusinessTemplateItem[] =>
  list.map(t => {
    if (t.templateType !== '报送') return t;
    const fields = usesFixedFieldRule(t.fields)
      ? normalizeFixedFieldConstraints(t.fields || [])
      : withFixedReportFields(t.fields || []);
    return { ...t, fields };
  });

// 全局固定字段规则：控制全平台（含全局与各机构）之后新建报送模板时带入的前置字段，已创建的模板不受影响
export const FIXED_FIELD_RULE_STORAGE_KEY = 'mt_global_fixed_report_field_rule';
export const FIXED_FIELD_RULE_MAX = 5;

export const defaultFixedFieldRule: TemplateFieldItem[] = fixedReportFields.map(f => ({ ...f }));

/** 存储中 maxLength 为 null 表示不限制；旧规则没有该字段时按输入方式补默认上限 */
type StoredRuleField = Omit<TemplateFieldItem, 'maxLength'> & { maxLength?: number | null };

const fromStoredRule = (list: StoredRuleField[]): TemplateFieldItem[] =>
  normalizeFixedFieldConstraints(
    list.map(f => ({
      ...f,
      locked: true,
      // 规则侧多行固定字段统一默认必填（模板内仍可改为选填）
      required: f.id === DETAIL_FIELD_ID ? true : f.required,
      maxLength: f.maxLength === undefined ? defaultMaxLengthOf(f.multiline) : f.maxLength ?? undefined,
    }))
  );

const toStoredRule = (rule: TemplateFieldItem[]): StoredRuleField[] =>
  rule.map(f => ({ ...f, maxLength: f.maxLength ?? null }));

export const readFixedFieldRule = (): TemplateFieldItem[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(FIXED_FIELD_RULE_STORAGE_KEY) || 'null');
    if (Array.isArray(parsed) && parsed.some((f: TemplateFieldItem) => f.id === TITLE_FIELD_ID)) {
      return fromStoredRule(parsed);
    }
  } catch {
    // ignore malformed rule
  }
  return defaultFixedFieldRule.map(f => ({ ...f }));
};

export const writeFixedFieldRule = (rule: TemplateFieldItem[]) => {
  localStorage.setItem(FIXED_FIELD_RULE_STORAGE_KEY, JSON.stringify(toStoredRule(rule)));
};

const institutionFixedFieldRuleKey = (institutionId: string | number) => `mt_inst_fixed_field_rule_${institutionId}`;

/** 机构自行维护的固定字段规则；未设置时沿用全局规则 */
export const readInstitutionFixedFieldRule = (institutionId?: string | number): TemplateFieldItem[] | null => {
  if (institutionId === undefined || institutionId === '') return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(institutionFixedFieldRuleKey(institutionId)) || 'null');
    if (Array.isArray(parsed) && parsed.some((f: TemplateFieldItem) => f.id === TITLE_FIELD_ID)) {
      return fromStoredRule(parsed);
    }
  } catch {
    // ignore malformed rule
  }
  return null;
};

export const writeInstitutionFixedFieldRule = (institutionId: string | number, rule: TemplateFieldItem[]) => {
  localStorage.setItem(institutionFixedFieldRuleKey(institutionId), JSON.stringify(toStoredRule(rule)));
};

export const readEffectiveFixedFieldRule = (institutionId?: string | number): TemplateFieldItem[] =>
  readInstitutionFixedFieldRule(institutionId) ?? readFixedFieldRule();

/** 固定字段按规则重建时，保留模板中该字段已设置的 PC 宽度 */
const withPcWidthFrom = (fields: TemplateFieldItem[], ruleField: TemplateFieldItem): TemplateFieldItem => {
  const pcWidth = fields.find(f => f.id === ruleField.id)?.pcWidth;
  return pcWidth ? { ...ruleField, pcWidth } : ruleField;
};

/** 新建报送模板时按规则重排前置固定字段，其余字段保留为自定义字段 */
export const applyFixedFieldRule = (fields: TemplateFieldItem[], institutionId?: string | number): TemplateFieldItem[] => {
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
    ),
  ]);
};

/** 已创建模板按规则替换前置固定字段；不再属于规则的原固定字段转为普通字段保留 */
export const rebaseOnFixedFieldRule = (fields: TemplateFieldItem[], rule: TemplateFieldItem[]): TemplateFieldItem[] => {
  const ruleIds = new Set(rule.map(f => f.id));
  const ruleNames = new Set(rule.map(f => f.name));
  return [
    ...rule.map(f => withPcWidthFrom(fields, { ...f, locked: true })),
    ...fields
      .filter(f => !ruleIds.has(f.id) && !ruleNames.has(f.name))
      .map(f => (isLockedField(f) ? { ...f, locked: false } : f)),
  ];
};

const readGlobalTemplateStore = (): BusinessTemplateItem[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(GLOBAL_TEMPLATE_STORAGE_KEY) || 'null');
    if (Array.isArray(parsed) && parsed.length > 0) return normalizeTemplateFields(parsed);
  } catch {
    // ignore malformed store
  }
  return initialDefaultTemplates;
};

export const countGlobalReportTemplates = () => readGlobalTemplateStore().filter(t => t.templateType === '报送').length;

/** 全局规则保存后仅同步全局业务配置中的报送模板；机构侧模板均为本机构自有，不再被全局规则覆盖 */
export const applyFixedFieldRuleToGlobalTemplates = (): number => {
  const rule = readFixedFieldRule();
  let count = 0;
  const next = readGlobalTemplateStore().map(t => {
    if (t.templateType !== '报送') return t;
    count++;
    return { ...t, fields: rebaseOnFixedFieldRule(t.fields || [], rule) };
  });
  localStorage.setItem(GLOBAL_TEMPLATE_STORAGE_KEY, JSON.stringify(next));
  publishGlobalTemplateCatalog(next);
  return count;
};

/** 机构侧不存在系统默认模板：自全局拷贝或历史数据一律视为机构自有 */
const asInstitutionOwnedTemplates = (list: BusinessTemplateItem[]): BusinessTemplateItem[] =>
  list.map((t) => ({ ...t, isDefault: false, isPreset: false }));

// System standard preset fields for 报送模板
export const standardReportFields: TemplateFieldItem[] = [
  ...fixedReportFields,
  { id: 'rf_2', name: '事件发生/发现时间', type: 'date', required: true, placeholder: '请选择事件发生或传播时间' },
  { id: 'rf_3', name: '涉事热度/影响数据', type: 'number', required: false, placeholder: '请输入传播量/阅读量等数据' },
  { id: 'rf_4', name: '来源网址/文章出处', type: 'link', required: false, placeholder: 'https://...' },
  { id: 'rf_5', name: '现场图片/证据附件', type: 'file', required: true, placeholder: '支持图片、文档，单文件≤20MB，单次附件最多 5 个' },
  { id: 'rf_6', name: '事件分类', type: 'select', required: true, placeholder: '请选择事件分类', options: ['突发敏感事件', '网络舆情动态', '民生诉求建议'] }
];

// System standard preset fields for 激活模板
export const standardActivationFields: TemplateFieldItem[] = [
  { id: 'af_1', name: '真实姓名', type: 'text', required: true, placeholder: '请输入真实姓名' },
  {
    id: 'af_2',
    name: '身份角色',
    type: 'identity',
    required: true,
    placeholder: '请选择身份角色',
    options: ['超级管理员', '机构管理员', '上报员', '审核员', '运营管理员', '临时审核员']
  },
  { id: 'af_3', name: '手机号码', type: 'phone', required: true, placeholder: '请输入 11 位手机号码' },
  { id: 'af_4', name: '性别', type: 'gender', required: false, placeholder: '请选择性别' },
  { id: 'af_5', name: '身份证号', type: 'id_card', required: true, placeholder: '请输入身份证号码' },
  { id: 'af_6', name: '银行卡号', type: 'bank_card', required: false, placeholder: '请输入银行卡号' },
  { id: 'af_7', name: '身份证照片/证明附件', type: 'file', required: true, placeholder: '支持图片、文档，单文件≤20MB，单次附件最多 5 个' }
];

// Initial default templates
const initialDefaultTemplates: BusinessTemplateItem[] = [
  {
    id: 'tpl_report_std',
    name: '标准图文报送模板',
    templateType: '报送',
    isDefault: true,
    status: '启用',
    createTime: '2023-10-24 10:00:00',
    updateTime: '2023-10-24 10:00:00',
    description: '适用于日常标准文字、图片、附件类线索报送场景',
    fields: standardReportFields,
    scoreRuleId: '201',
    scoreTiming: '终审打分',
    includeInEvaluation: true,
    auditFlowId: '601'
  },
  {
    id: 'tpl_report_quick',
    name: '突发事件快速上报',
    templateType: '报送',
    isDefault: false,
    isQuickReportTemplate: true,
    status: '启用',
    createTime: '2023-11-02 14:30:22',
    updateTime: '2023-11-02 14:30:22',
    description: '精简版快速通道，优先确保应急态势快速流转',
    fields: [
      ...fixedReportFields,
      { id: 'qf_2', name: '事件发生/发现时间', type: 'date', required: true, placeholder: '请选择事件发生或传播时间' },
      { id: 'qf_3', name: '现场图片/证据附件', type: 'file', required: true, placeholder: '支持图片、文档，单文件≤20MB，单次附件最多 5 个' },
      { id: 'qf_4', name: '事件分类', type: 'select', required: true, placeholder: '请选择事件分类', options: ['突发敏感事件', '网络舆情动态', '民生诉求建议'] }
    ],
    scoreRuleId: '201',
    scoreTiming: '初审打分',
    includeInEvaluation: true,
    auditFlowId: '602'
  },
  {
    id: 'tpl_act_std',
    name: '登录验证激活模板',
    templateType: '激活',
    isDefault: true,
    status: '启用',
    createTime: '2023-10-25 11:20:00',
    updateTime: '2023-10-25 11:20:00',
    description: '新用户与网格人员入驻时统一采用的实名核验与激活标准表单',
    fields: standardActivationFields,
    verificationOptions: {
      phoneVerify: true,
      idCardVerify: true,
      bankCardVerify: false
    },
    adaptedRoles: ['上报员', '审核员']
  },
  {
    id: 'tpl_act_sub',
    name: '登录验证激活模板-01',
    templateType: '激活',
    isDefault: false,
    status: '启用',
    createTime: '2023-11-01 09:40:15',
    updateTime: '2023-11-01 09:40:15',
    description: '专用于一线直报员与特约网格员的快速身份激活通道',
    fields: [
      { id: 'eaf_1', name: '真实姓名', type: 'text', required: true, placeholder: '请输入真实姓名' },
      { id: 'eaf_2', name: '身份角色', type: 'identity', required: true, placeholder: '请选择身份角色', options: ['上报员', '审核员', '临时审核员'] },
      { id: 'eaf_3', name: '手机号码', type: 'phone', required: true, placeholder: '请输入 11 位手机号码' },
      { id: 'eaf_4', name: '性别', type: 'gender', required: false, placeholder: '请选择性别' },
      { id: 'eaf_5', name: '银行卡号', type: 'bank_card', required: false, placeholder: '请输入银行卡号' },
      { id: 'eaf_6', name: '身份证照片/证明附件', type: 'file', required: true, placeholder: '支持图片、文档，单文件≤20MB，单次附件最多 5 个' }
    ],
    verificationOptions: {
      phoneVerify: true,
      idCardVerify: true,
      bankCardVerify: false
    },
    adaptedRoles: ['上报员']
  }
];

const GLOBAL_TEMPLATE_STORAGE_KEY = 'v8_template_board_data_global';
export const TEMPLATE_BOARD_UPDATED_EVENT = 'v8-template-board-updated';

export const getTemplateBoardStorageKey = (institutionId?: string | number | null) =>
  `v8_template_board_data_${institutionId ?? 'global'}`;

const readBoardTemplates = (storageKey: string): BusinessTemplateItem[] => {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return normalizeTemplateFields(parsed);
    }
  } catch {
    // ignore malformed store
  }
  return storageKey === GLOBAL_TEMPLATE_STORAGE_KEY ? initialDefaultTemplates : readGlobalTemplates();
};

/** 打分规则 / 审核流程停用时：解绑并停用模板配置板中的关联报送模板 */
export const unbindAndDisableBoardTemplates = (options: {
  institutionId?: string | number | null;
  bindKey: 'scoreRuleId' | 'auditFlowId';
  sourceId: string;
  applyAllReportTemplates?: boolean;
  linkedNames?: string[];
  nowStr: string;
}): { count: number; names: string[] } => {
  const storageKey = getTemplateBoardStorageKey(options.institutionId);
  const templates = readBoardTemplates(storageKey);
  const nameSet = new Set((options.linkedNames || []).filter(Boolean));
  const linked: BusinessTemplateItem[] = [];

  templates.forEach((item) => {
    if ((item.templateType || '报送') !== '报送') return;
    const boundById = item[options.bindKey] === options.sourceId;
    const boundByApplyAll = Boolean(options.applyAllReportTemplates);
    const boundByName = nameSet.has(item.name);
    if (boundById || boundByApplyAll || boundByName) linked.push(item);
  });

  if (linked.length === 0) return { count: 0, names: [] };

  const linkedIds = new Set(linked.map((item) => item.id));
  const next = templates.map((item) => {
    if (!linkedIds.has(item.id)) return item;
    return {
      ...item,
      [options.bindKey]: undefined,
      status: '停用' as const,
      updateTime: options.nowStr
    };
  });
  localStorage.setItem(storageKey, JSON.stringify(next));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TEMPLATE_BOARD_UPDATED_EVENT, { detail: { storageKey } })
    );
  }
  return { count: linked.length, names: linked.map((item) => item.name) };
};

/** 外部审核未开通时：按审核流程 id 停用关联报送模板（保留绑定，便于开通后恢复） */
export const disableBoardTemplatesByAuditFlowIds = (options: {
  institutionId?: string | number | null;
  flowIds: string[];
  nowStr: string;
}): { count: number; names: string[] } => {
  const flowIdSet = new Set((options.flowIds || []).filter(Boolean));
  if (flowIdSet.size === 0) return { count: 0, names: [] };
  const storageKey = getTemplateBoardStorageKey(options.institutionId);
  const templates = readBoardTemplates(storageKey);
  const linked: BusinessTemplateItem[] = [];
  const next = templates.map((item) => {
    if ((item.templateType || '报送') !== '报送') return item;
    if (!item.auditFlowId || !flowIdSet.has(item.auditFlowId)) return item;
    if (item.status !== '启用') return item;
    linked.push(item);
    return { ...item, status: '停用' as const, updateTime: options.nowStr };
  });
  if (linked.length === 0) return { count: 0, names: [] };
  localStorage.setItem(storageKey, JSON.stringify(next));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TEMPLATE_BOARD_UPDATED_EVENT, { detail: { storageKey } })
    );
  }
  return { count: linked.length, names: linked.map((item) => item.name) };
};

/** 预览将受停用影响的模板（不解绑，仅查询） */
export const findLinkedBoardTemplates = (options: {
  institutionId?: string | number | null;
  bindKey: 'scoreRuleId' | 'auditFlowId';
  sourceId: string;
  applyAllReportTemplates?: boolean;
  linkedNames?: string[];
}): BusinessTemplateItem[] => {
  const storageKey = getTemplateBoardStorageKey(options.institutionId);
  const templates = readBoardTemplates(storageKey);
  const nameSet = new Set((options.linkedNames || []).filter(Boolean));
  return templates.filter((item) => {
    if ((item.templateType || '报送') !== '报送') return false;
    return (
      item[options.bindKey] === options.sourceId ||
      Boolean(options.applyAllReportTemplates) ||
      nameSet.has(item.name)
    );
  });
};

const readGlobalTemplates = (): BusinessTemplateItem[] => {
  try {
    const saved = localStorage.getItem(GLOBAL_TEMPLATE_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return normalizeTemplateFields(parsed);
    }
  } catch {
    // ignore storage failures
  }
  const fromCatalog = readGlobalTemplateCatalog();
  if (fromCatalog.length > 0) {
    return normalizeTemplateFields(fromCatalog as BusinessTemplateItem[]);
  }
  return initialDefaultTemplates;
};

const COLUMN_WIDTH_STORAGE_KEY = 'v8_template_board_column_widths';
const LEFT_COL_DEFAULT = 260;
const RIGHT_COL_DEFAULT = 310;
const LEFT_COL_MIN = 200;
const LEFT_COL_MAX = 420;
const RIGHT_COL_MIN = 260;
const RIGHT_COL_MAX = 480;
const CENTER_COL_MIN = 320;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const readStoredColumnWidths = (): { left: number; right: number } => {
  try {
    const raw = localStorage.getItem(COLUMN_WIDTH_STORAGE_KEY);
    if (!raw) return { left: LEFT_COL_DEFAULT, right: RIGHT_COL_DEFAULT };
    const parsed = JSON.parse(raw) as { left?: number; right?: number };
    return {
      left: clamp(Number(parsed.left) || LEFT_COL_DEFAULT, LEFT_COL_MIN, LEFT_COL_MAX),
      right: clamp(Number(parsed.right) || RIGHT_COL_DEFAULT, RIGHT_COL_MIN, RIGHT_COL_MAX),
    };
  } catch {
    return { left: LEFT_COL_DEFAULT, right: RIGHT_COL_DEFAULT };
  }
};


export const TemplateConfigBoard: React.FC<TemplateConfigBoardProps> = ({
  institutionId,
  isGlobalScope = false,
  valueAddedItems,
  onSaveNotice,
  onNavigateToWorkflow,
  onNavigateToScoring,
  titleMode = 'card',
  titleExtra,
  scoringRuleOptions,
  auditFlowOptions,
  blockExternalDependentFlows = false,
  externalDependentFlowIds,
}) => {
  // 传入 props 时只展示真实启用项（可为空）；未传时才回退本地预置
  const scoringRules = scoringRuleOptions !== undefined ? scoringRuleOptions : SCORING_RULE_OPTIONS;
  const allAuditFlows = auditFlowOptions !== undefined ? auditFlowOptions : AUDIT_FLOW_PRESET_OPTIONS;
  const externalDependentFlowIdSet = new Set(externalDependentFlowIds || []);
  const KNOWN_MODE12_FLOW_IDS = new Set([
    '601',
    '602',
    'flow_adaptive_tree_3',
    'flow_max_3_fast',
    'flow_multi_4_level'
  ]);
  const isExternalDependentFlowId = (flowId?: string) => {
    if (!flowId) return false;
    if (externalDependentFlowIdSet.has(flowId)) return true;
    if (KNOWN_MODE12_FLOW_IDS.has(flowId)) return true;
    const matched = allAuditFlows.find((f) => f.id === flowId || f.name === flowId);
    if (matched?.flowMode === 'adaptive' || matched?.flowMode === 'max_n') return true;
    if (matched?.flowMode === 'direct') return false;
    const label = matched?.name || flowId;
    if (/直达/.test(label)) return false;
    return /逐级|最多|自适应|组织树/.test(label);
  };
  // 外部审核未开通时，下拉中不提供模式一/二，避免误选后仍能启用
  const auditFlows = blockExternalDependentFlows
    ? allAuditFlows.filter((f) => !isExternalDependentFlowId(f.id))
    : allAuditFlows;
  const storageKey = `v8_template_board_data_${institutionId ?? 'global'}`;

  // State: Templates data store
  const [templates, setTemplates] = useState<BusinessTemplateItem[]>(() => {
    let list: BusinessTemplateItem[] = [];
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          list = normalizeTemplateFields(parsed);
        }
      }
    } catch (e) {
      console.error(e);
    }
    if (list.length === 0) {
      list =
        isGlobalScope || storageKey === GLOBAL_TEMPLATE_STORAGE_KEY
          ? initialDefaultTemplates
          : asInstitutionOwnedTemplates(readGlobalTemplates());
    } else if (!isGlobalScope) {
      list = asInstitutionOwnedTemplates(list);
    }
    if (!isGlobalScope) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(list));
      } catch {
        // ignore quota / private mode
      }
    }
    return list;
  });

  // Save to local storage
  const saveTemplates = (newTemplates: BusinessTemplateItem[]) => {
    setTemplates(newTemplates);
    localStorage.setItem(storageKey, JSON.stringify(newTemplates));
    if (isGlobalScope || storageKey === GLOBAL_TEMPLATE_STORAGE_KEY) {
      publishGlobalTemplateCatalog(newTemplates);
    }
  };

  // 全局模板变更时发布到门户中转 / cookie，供客户管理端「使用全局标准模板」读取
  useEffect(() => {
    if (!(isGlobalScope || storageKey === GLOBAL_TEMPLATE_STORAGE_KEY)) return;
    if (templates.length === 0) return;
    publishGlobalTemplateCatalog(templates);
  }, [isGlobalScope, storageKey, templates]);

  useEffect(() => {
    const normalizeSynced = (parsed: BusinessTemplateItem[]) => {
      const next = normalizeTemplateFields(parsed);
      return isGlobalScope ? next : asInstitutionOwnedTemplates(next);
    };
    const syncFromOtherWindow = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (Array.isArray(parsed)) setTemplates(normalizeSynced(parsed));
      } catch {
        // ignore malformed payloads
      }
    };
    const syncFromSameWindow = (event: Event) => {
      const detail = (event as CustomEvent<{ storageKey?: string }>).detail;
      if (detail?.storageKey && detail.storageKey !== storageKey) return;
      try {
        const saved = localStorage.getItem(storageKey);
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setTemplates(normalizeSynced(parsed));
      } catch {
        // ignore malformed payloads
      }
    };
    window.addEventListener('storage', syncFromOtherWindow);
    window.addEventListener(TEMPLATE_BOARD_UPDATED_EVENT, syncFromSameWindow as EventListener);
    return () => {
      window.removeEventListener('storage', syncFromOtherWindow);
      window.removeEventListener(TEMPLATE_BOARD_UPDATED_EVENT, syncFromSameWindow as EventListener);
    };
  }, [storageKey, isGlobalScope]);

  // Desktop 3-column widths (mouse-draggable)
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
        setLeftColWidth(clamp(x, LEFT_COL_MIN, Math.max(LEFT_COL_MIN, maxLeft)));
        return;
      }

      const fromRight = rect.width - x;
      const maxRight = Math.min(
        RIGHT_COL_MAX,
        rect.width - leftColWidthRef.current - CENTER_COL_MIN - 16
      );
      setRightColWidth(clamp(fromRight, RIGHT_COL_MIN, Math.max(RIGHT_COL_MIN, maxRight)));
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

  // Active top tab: 报送模板 vs 激活模板
  const [topTab] = useState<TemplateType>('报送');
  const [templateSearchKeyword, setTemplateSearchKeyword] = useState('');
  const [moreMenuId, setMoreMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!moreMenuId) return;
    const close = () => setMoreMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [moreMenuId]);

  // Currently previewed template ID
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    const list = templates.filter(t => t.templateType === '报送');
    return list[0]?.id || 'tpl_report_std';
  });

  // Designer Mode State (null means in 3-column view; item means editing / creating in designer view)
  const [designerItem, setDesignerItem] = useState<{
    mode: 'add' | 'edit' | 'copy';
    template: BusinessTemplateItem;
  } | null>(null);

  // Designer Form fields
  const [designerName, setDesignerName] = useState('');
  const [designerDesc, setDesignerDesc] = useState('');
  const [designerFields, setDesignerFields] = useState<TemplateFieldItem[]>([]);
  const [designerBaseline, setDesignerBaseline] = useState('');
  const [designerNameError, setDesignerNameError] = useState(false);
  const [designerFieldNameErrorId, setDesignerFieldNameErrorId] = useState<string | null>(null);
  const designerNameInputRef = useRef<HTMLInputElement>(null);
  const [draggingFieldIndex, setDraggingFieldIndex] = useState<number | null>(null);
  /** 机构侧：从全局标准模板快速复制字段 */
  const [globalTemplatePickerOpen, setGlobalTemplatePickerOpen] = useState(false);
  const [draftGlobalTemplateId, setDraftGlobalTemplateId] = useState<string | null>(null);

  // Drag and drop sorting for template designer fields
  const handleDropDesignerField = (targetIndex: number) => {
    if (draggingFieldIndex === null || draggingFieldIndex === targetIndex) {
      setDraggingFieldIndex(null);
      return;
    }
    setDesignerFields(prev => {
      if (isLockedField(prev[draggingFieldIndex]) || isLockedField(prev[targetIndex])) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(draggingFieldIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDraggingFieldIndex(null);
  };
  // Right column sub-tab for 报送模板: 'score' | 'flow' (Default to 'flow' per user audit flow optimization)
  const [rightSubTab, setRightSubTab] = useState<'score' | 'flow'>('flow');

  // Pending changes for right side other config (规则打分 / 审核流程 / 实名核验 / 适配角色)
  const [pendingOtherConfig, setPendingOtherConfig] = useState<{
    templateId: string;
    scoreRuleId?: string;
    scoreTiming?: '初审打分' | '终审打分';
    includeInEvaluation?: boolean;
    auditFlowId?: string;
    verificationOptions?: {
      phoneVerify: boolean;
      idCardVerify: boolean;
      bankCardVerify: boolean;
    };
    adaptedRoles?: string[];
  } | null>(null);

  // When selectedTemplateId or topTab changes, reset pending changes
  useEffect(() => {
    setPendingOtherConfig(null);
  }, [selectedTemplateId, topTab]);

  // Interactive phone preview input states
  const [phoneFormValues, setPhoneFormValues] = useState<Record<string, any>>({});
  const [previewDevice, setPreviewDevice] = useState<'h5' | 'pc'>(() => {
    try {
      return localStorage.getItem('mt_template_preview_device') === 'pc' ? 'pc' : 'h5';
    } catch {
      return 'h5';
    }
  });
  const [submittedSimulate, setSubmittedSimulate] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [linkShots, setLinkShots] = useState<
    Record<
      string,
      { status: 'loading' | 'done' | 'error' | 'empty' | 'invalid'; url: string; shotAt?: string; reason?: string }
    >
  >({});
  const [linkShotViewer, setLinkShotViewer] = useState<{ url: string; shotAt?: string } | null>(null);

  const isValidLinkUrl = (value: string) => {
    try {
      const parsed = new URL(value.trim());
      return /^https?:$/.test(parsed.protocol) && /\.[a-z]{2,}$/i.test(parsed.hostname);
    } catch {
      return false;
    }
  };

  // 原型内模拟访问结果：域名含 404 / error / unreachable 或以 .invalid 结尾时视为无法访问，并返回网站的访问反馈
  const simulateUnreachableReason = (value: string): string | null => {
    try {
      const host = new URL(value.trim()).hostname;
      if (/404/.test(host)) return '页面不存在（404）';
      if (/error/i.test(host)) return '网站服务器错误（500）';
      if (/unreachable/i.test(host) || host.endsWith('.invalid')) return '无法连接到该网站，请求超时';
      return null;
    } catch {
      return '网址无法解析';
    }
  };

  const captureLinkShot = (fieldId: string, url: string) => {
    setLinkShots(prev => ({ ...prev, [fieldId]: { status: 'loading', url } }));
    window.setTimeout(() => {
      setLinkShots(prev => {
        if (prev[fieldId]?.url !== url) return prev;
        const reason = simulateUnreachableReason(url);
        if (reason) {
          return { ...prev, [fieldId]: { status: 'error', url, reason } };
        }
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const shotAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
        return { ...prev, [fieldId]: { status: 'done', url, shotAt } };
      });
    }, 1200);
  };

  const removeLinkShot = (fieldId: string) => {
    setLinkShots(prev => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  };

  const renderLinkShotMock = (url: string, large = false) => {
    let host = url;
    try {
      host = new URL(url).hostname;
    } catch {}
    return (
      <div className="w-full h-full bg-white flex flex-col overflow-hidden">
        <div className={`flex items-center gap-1 bg-slate-100 border-b border-slate-200 ${large ? 'px-3 py-2' : 'px-1.5 py-1'}`}>
          <span className={`${large ? 'w-2 h-2' : 'w-1 h-1'} rounded-full bg-rose-300`} />
          <span className={`${large ? 'w-2 h-2' : 'w-1 h-1'} rounded-full bg-amber-300`} />
          <span className={`${large ? 'w-2 h-2' : 'w-1 h-1'} rounded-full bg-emerald-300`} />
          <span className={`ml-1 flex-1 truncate bg-white rounded text-slate-400 ${large ? 'text-xs px-2 py-0.5' : 'text-[7px] px-1'}`}>
            {host}
          </span>
        </div>
        <div className={`flex-1 flex flex-col ${large ? 'p-6 gap-3' : 'p-2 gap-1'}`}>
          <div className={`bg-slate-700 rounded-sm ${large ? 'h-4 w-3/4' : 'h-1.5 w-3/4'}`} />
          <div className={`bg-slate-300 rounded-sm ${large ? 'h-2.5 w-1/3' : 'h-1 w-1/3'}`} />
          <div className={`bg-blue-100 rounded-sm ${large ? 'h-40 mt-2' : 'h-6 mt-0.5'}`} />
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className={`bg-slate-200 rounded-sm ${large ? 'h-2.5' : 'h-1'}`}
              style={{ width: `${[96, 88, 92, 60][i]}%` }}
            />
          ))}
        </div>
      </div>
    );
  };

  // Trigger Toast
  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (onSaveNotice) onSaveNotice(msg);
    setTimeout(() => setToastMessage(null), 2600);
  };

  // Filter templates by current top tab
  const currentCategoryTemplates = templates.filter(t => t.templateType === topTab);

  const parseTemplateTimeMs = (value?: string) => {
    if (!value) return 0;
    const ms = new Date(value.trim().replace(/-/g, '/')).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  };
  const templateCreateTimeMs = (t: BusinessTemplateItem) =>
    parseTemplateTimeMs(t.createTime || t.updateTime);
  const normalizedTemplateKeyword = templateSearchKeyword.trim().toLowerCase();
  // 启用在前、停用在后；各组按创建时间倒序
  const visibleTemplates = [...currentCategoryTemplates]
    .filter(t =>
      !normalizedTemplateKeyword ||
      t.name.toLowerCase().includes(normalizedTemplateKeyword) ||
      (t.description || '').toLowerCase().includes(normalizedTemplateKeyword)
    )
    .sort((a, b) => {
      const aOff = a.status === '启用' ? 0 : 1;
      const bOff = b.status === '启用' ? 0 : 1;
      if (aOff !== bOff) return aOff - bOff;
      return templateCreateTimeMs(b) - templateCreateTimeMs(a);
    });
  const templateListEmpty = visibleTemplates.length === 0;
  const hasTemplateKeyword = Boolean(normalizedTemplateKeyword);

  // Active preview：仅取当前可见列表，筛空时不回落到筛外模板
  const activeTemplate =
    visibleTemplates.find(t => t.id === selectedTemplateId) ||
    visibleTemplates[0] ||
    null;

  const pendingForActive =
    activeTemplate && pendingOtherConfig?.templateId === activeTemplate.id
      ? pendingOtherConfig
      : null;

  // Active scoreRuleId with pending state fallback
  const currentScoreRuleId =
    pendingForActive?.scoreRuleId !== undefined
      ? pendingForActive.scoreRuleId
      : activeTemplate?.scoreRuleId || '';

  // Active scoreTiming with pending state fallback
  const currentScoreTiming =
    pendingForActive?.scoreTiming !== undefined
      ? pendingForActive.scoreTiming
      : activeTemplate?.scoreTiming || '终审打分';

  // Active includeInEvaluation with pending state fallback
  const currentIncludeInEvaluation =
    pendingForActive?.includeInEvaluation !== undefined
      ? pendingForActive.includeInEvaluation
      : activeTemplate?.includeInEvaluation ?? true;

  // Active auditFlowId with pending state fallback
  const currentAuditFlowId =
    pendingForActive?.auditFlowId !== undefined
      ? pendingForActive.auditFlowId
      : activeTemplate?.auditFlowId || '';

  // Default verification options fallback
  const defaultVerificationOptions = {
    phoneVerify: true,
    idCardVerify: true,
    bankCardVerify: false
  };

  // Active verification options with pending state fallback
  const currentVerificationOptions =
    pendingForActive?.verificationOptions !== undefined
      ? pendingForActive.verificationOptions
      : activeTemplate?.verificationOptions || defaultVerificationOptions;

  // Default adapted roles fallback
  const defaultAdaptedRoles = ['上报员', '审核员'];

  // Active adapted roles with pending state fallback
  const currentAdaptedRoles =
    pendingForActive?.adaptedRoles !== undefined
      ? pendingForActive.adaptedRoles
      : activeTemplate?.adaptedRoles || defaultAdaptedRoles;

  // Check if there are unsaved pending changes compared to activeTemplate
  const isOtherConfigDirty = Boolean(
    pendingForActive &&
    activeTemplate &&
    (
      (pendingForActive.scoreRuleId !== undefined && pendingForActive.scoreRuleId !== activeTemplate.scoreRuleId) ||
      (pendingForActive.scoreTiming !== undefined && pendingForActive.scoreTiming !== (activeTemplate.scoreTiming || '终审打分')) ||
      (pendingForActive.includeInEvaluation !== undefined && pendingForActive.includeInEvaluation !== (activeTemplate.includeInEvaluation ?? true)) ||
      (pendingForActive.auditFlowId !== undefined && pendingForActive.auditFlowId !== activeTemplate.auditFlowId) ||
      (pendingForActive.verificationOptions !== undefined && (
        pendingForActive.verificationOptions.phoneVerify !== (activeTemplate.verificationOptions?.phoneVerify ?? defaultVerificationOptions.phoneVerify) ||
        pendingForActive.verificationOptions.idCardVerify !== (activeTemplate.verificationOptions?.idCardVerify ?? defaultVerificationOptions.idCardVerify) ||
        pendingForActive.verificationOptions.bankCardVerify !== (activeTemplate.verificationOptions?.bankCardVerify ?? defaultVerificationOptions.bankCardVerify)
      )) ||
      (pendingForActive.adaptedRoles !== undefined && (
        pendingForActive.adaptedRoles.length !== (activeTemplate.adaptedRoles || defaultAdaptedRoles).length ||
        pendingForActive.adaptedRoles.some(r => !(activeTemplate.adaptedRoles || defaultAdaptedRoles).includes(r))
      ))
    )
  );

  // 报送模板：打分规则与审核流程都关联后，保存按钮才可点亮；脏检测逻辑不变
  const isReportOtherConfigReady =
    Boolean(currentScoreRuleId) && Boolean(currentAuditFlowId);
  const canHighlightOtherConfigSave =
    isOtherConfigDirty &&
    (activeTemplate?.templateType !== '报送' || isReportOtherConfigReady);
  const isOtherConfigSaveDisabled =
    activeTemplate?.templateType === '报送' && !isReportOtherConfigReady;

  const confirmDiscardPending = async () =>
    !isOtherConfigDirty ||
    (await confirmDialog('右侧「其他业务配置」有未保存的修改，切换后将丢失，确认继续吗？', { okText: '继续切换' }));

  const handleSelectTemplate = async (id: string) => {
    if (id === activeTemplate?.id || !(await confirmDiscardPending())) return;
    setSelectedTemplateId(id);
  };

  // 主从联动：筛空清空选中；有结果但当前不在可见列表则选第一项
  useEffect(() => {
    if (templateListEmpty) {
      if (selectedTemplateId) setSelectedTemplateId('');
      return;
    }
    if (!visibleTemplates.some(t => t.id === selectedTemplateId)) {
      setSelectedTemplateId(visibleTemplates[0].id);
    }
  }, [templateListEmpty, visibleTemplates, selectedTemplateId]);

  // Toggle template enabled status
  const handleToggleTemplateStatus = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const target = templates.find(t => t.id === id);
    if (!target) return;
    const nextStatus: '启用' | '停用' = target.status === '启用' ? '停用' : '启用';
    // 全局业务配置不展示「其他业务配置」，启用时不校验打分/流程关联
    if (nextStatus === '启用' && target.templateType === '报送' && !isGlobalScope) {
      const effectiveScoreRuleId =
        pendingOtherConfig?.templateId === target.id && pendingOtherConfig.scoreRuleId !== undefined
          ? pendingOtherConfig.scoreRuleId
          : target.scoreRuleId;
      const effectiveAuditFlowId =
        pendingOtherConfig?.templateId === target.id && pendingOtherConfig.auditFlowId !== undefined
          ? pendingOtherConfig.auditFlowId
          : target.auditFlowId;

      if (!effectiveScoreRuleId || !effectiveAuditFlowId) {
        const missing =
          !effectiveScoreRuleId && !effectiveAuditFlowId
            ? '打分规则和审核流程'
            : !effectiveScoreRuleId
              ? '打分规则'
              : '审核流程';
        await alertDialog(`请先在右侧「其他业务配置」关联${missing}并保存，再启用该模板`);
        return;
      }
      if (blockExternalDependentFlows && isExternalDependentFlowId(effectiveAuditFlowId)) {
        await alertDialog(
          '未开通外部审核功能，当前模板关联的审核流程依赖外部审核，暂时无法启用。请先开通外部审核，或更换流程后再启用。'
        );
        return;
      }
    }
    const updated = templates.map(t =>
      t.id === id
        ? {
            ...t,
            status: nextStatus,
            ...(nextStatus === '停用' && t.isPreset ? { isPreset: false } : {}),
            ...(nextStatus === '停用' ? { isQuickReportTemplate: false } : {}),
          }
        : t
    );
    saveTemplates(updated);
    showToast(`模板已${nextStatus}`);
  };

  /** 机构侧：设为 / 取消快捷上报模板（报送类唯一） */
  const handleToggleQuickReportTemplate = async (tpl: BusinessTemplateItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isGlobalScope || tpl.templateType !== '报送') return;

    if (tpl.isQuickReportTemplate) {
      const updated = templates.map((t) =>
        t.id === tpl.id ? { ...t, isQuickReportTemplate: false } : t
      );
      saveTemplates(updated);
      showToast('已取消快捷上报模板');
      return;
    }

    if (tpl.status !== '启用') {
      await alertDialog('请先启用该模板，再设为快捷上报模板');
      return;
    }

    const updated = templates.map((t) => ({
      ...t,
      isQuickReportTemplate:
        t.templateType === '报送' ? t.id === tpl.id : Boolean(t.isQuickReportTemplate),
    }));
    saveTemplates(updated);
    showToast(`已设「${tpl.name}」为快捷上报模板`);
  };

  const isTemplateNameTaken = (name: string, type: BusinessTemplateItem['templateType'], excludeId?: string) =>
    templates.some(t => t.id !== excludeId && t.templateType === type && t.name.trim() === name);

  /** 「{原名} - 副本」已存在时依次追加数字：副本2、副本3… */
  const nextCopyName = (tpl: BusinessTemplateItem) => {
    const base = `${tpl.name.replace(/ - 副本\d*$/, '')} - 副本`;
    let name = base;
    for (let n = 2; isTemplateNameTaken(name, tpl.templateType); n++) name = `${base}${n}`;
    return name;
  };

  // Duplicate a template
  const handleCopyTemplate = (tpl: BusinessTemplateItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const newId = `tpl_${Date.now()}`;
    const newTpl: BusinessTemplateItem = {
      ...tpl,
      id: newId,
      name: nextCopyName(tpl),
      isDefault: false,
      isPreset: false,
      isQuickReportTemplate: false,
      updateTime: new Date().toISOString().replace('T', ' ').substring(0, 19),
      fields: tpl.fields.map(f => ({ ...f, id: `f_${Date.now()}_${Math.random().toString(36).substring(2, 6)}` }))
    };
    const updated = [...templates, newTpl];
    saveTemplates(updated);
    setSelectedTemplateId(newId);
    showToast(`已成功复制模板「${tpl.name}」`);
  };

  // Delete a template
  const handleDeleteTemplate = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const target = templates.find(t => t.id === id);
    if (await confirmDialog(`确认删除模板「${target?.name}」吗？`, { title: '删除模板', okText: '确认删除', danger: true })) {
      const updated = templates.filter(t => t.id !== id);
      saveTemplates(updated);
      showToast('模板已删除');
    }
  };

  const designerSnapshot = (name: string, description: string, fields: TemplateFieldItem[]) =>
    JSON.stringify({
      name,
      description,
      fields: fields.map(f => ({
        id: f.id,
        name: f.name,
        type: f.type,
        required: !!f.required,
        placeholder: f.placeholder ?? '',
        options: f.options ?? [],
        multiline: !!f.multiline,
        maxLength: f.maxLength ?? null,
        pcWidth: f.pcWidth ?? null,
        locked: f.locked ?? null,
      })),
    });

  // Open Designer
  const handleOpenDesigner = (mode: 'add' | 'edit' | 'copy', tpl?: BusinessTemplateItem) => {
    if (mode === 'add') {
      // 新增：名称/说明为空；报送仅带固定字段骨架，不预填业务示例字段
      const emptyFields =
        topTab === '报送'
          ? normalizeFixedFieldConstraints(applyFixedFieldRule([], institutionId))
          : [];
      const newTpl: BusinessTemplateItem = {
        id: `tpl_${Date.now()}`,
        name: '',
        templateType: topTab,
        isDefault: false,
        status: '停用',
        updateTime: new Date().toISOString().replace('T', ' ').substring(0, 19),
        description: '',
        fields: emptyFields,
      };
      setDesignerItem({ mode: 'add', template: newTpl });
      setDesignerName('');
      setDesignerDesc('');
      setDesignerNameError(false);
      setDesignerFieldNameErrorId(null);
      setDesignerFields(emptyFields);
      setDesignerBaseline(designerSnapshot('', '', emptyFields));
    } else if (tpl) {
      setDesignerItem({ mode, template: tpl });
      const nextName = tpl.name;
      const nextDesc = tpl.description || '';
      setDesignerName(nextName);
      setDesignerDesc(nextDesc);
      setDesignerNameError(false);
      setDesignerFieldNameErrorId(null);
      const copied = tpl.fields.map(f => ({ ...f }));
      const nextFields =
        tpl.templateType === '报送'
          ? normalizeFixedFieldConstraints(
              mode === 'copy' ? applyFixedFieldRule(copied, institutionId) : copied
            )
          : copied;
      setDesignerFields(nextFields);
      setDesignerBaseline(designerSnapshot(nextName, nextDesc, nextFields));
    }
  };

  const handleLeaveDesigner = async () => {
    if (!designerItem) return;
    const dirty = designerSnapshot(designerName, designerDesc, designerFields) !== designerBaseline;
    if (dirty) {
      const leavingNew = designerItem.mode !== 'edit';
      const confirmed = await confirmDialog(
        leavingNew
          ? '当前填写的内容尚未保存，退出后将不会保留。确认退出吗？'
          : '已修改的内容尚未保存，退出后将不会保留。确认退出吗？',
        { okText: '确认退出', cancelText: '继续编辑' }
      );
      if (!confirmed) return;
    }
    setGlobalTemplatePickerOpen(false);
    setDesignerItem(null);
  };

  const presetSource = isGlobalScope ? templates : readGlobalTemplates();

  // Save in Designer
  const handleSaveDesigner = () => {
    if (!designerName.trim()) {
      setDesignerNameError(true);
      setDesignerFieldNameErrorId(null);
      alertDialog('请填写模板名称', { title: '无法保存' });
      window.setTimeout(() => designerNameInputRef.current?.focus(), 0);
      return;
    }
    setDesignerNameError(false);
    if (designerFields.length === 0) {
      alertDialog('至少需要配置一个表单字段', { title: '无法保存' });
      return;
    }

    if (!designerItem) return;
    const emptyNamedField = designerFields.find(
      f => f.type !== 'static_text' && !(f.name || '').trim()
    );
    if (emptyNamedField) {
      setDesignerFieldNameErrorId(emptyNamedField.id);
      alertDialog('存在未命名的表单字段，请完善字段名称', { title: '无法保存' });
      return;
    }
    setDesignerFieldNameErrorId(null);
    const emptyOptionField = designerFields.find(
      f => OPTION_FIELD_TYPES.includes(f.type) && !(f.options || []).some(o => o.trim())
    );
    if (emptyOptionField) {
      alertDialog(`字段「${emptyOptionField.name || '未命名字段'}」至少需要配置一个选项`, { title: '无法保存' });
      return;
    }
    if (designerFields.some(f => f.type === 'static_text' && !(f.placeholder || '').trim())) {
      alertDialog('请填写静态提示文本的内容', { title: '无法保存' });
      return;
    }
    const badLengthField = designerFields.find(f => f.type === 'text' && !isValidMaxLength(f.maxLength));
    if (badLengthField) {
      alertDialog(`字段「${badLengthField.name || '未命名字段'}」的字数上限需为 1–${TEXT_MAX_LENGTH_LIMIT} 的整数`, {
        title: '无法保存'
      });
      return;
    }
    if (
      isTemplateNameTaken(
        designerName.trim(),
        designerItem.template.templateType,
        designerItem.mode === 'edit' ? designerItem.template.id : undefined
      )
    ) {
      setDesignerNameError(true);
      alertDialog(`模板名称「${designerName.trim()}」已存在，请更换名称`, { title: '无法保存' });
      window.setTimeout(() => designerNameInputRef.current?.focus(), 0);
      return;
    }
    setDesignerNameError(false);
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const fieldsToSave =
      designerItem.template.templateType === '报送'
        ? normalizeFixedFieldConstraints(designerFields)
        : designerFields;

    if (designerItem.mode === 'add') {
      const newItem: BusinessTemplateItem = {
        ...designerItem.template,
        name: designerName.trim(),
        description: designerDesc.trim(),
        fields: fieldsToSave,
        createTime: nowStr,
        updateTime: nowStr
      };
      const updated = [...templates, newItem];
      saveTemplates(updated);
      setSelectedTemplateId(newItem.id);
      showToast(
        newItem.templateType === '报送' && !isGlobalScope
          ? `新增模板「${newItem.name}」已保存，当前为停用。请关联打分规则和审核流程后再启用`
          : `新增模板「${newItem.name}」已成功保存，当前为停用状态`
      );
    } else {
      const updated = templates.map(t => {
        if (t.id === designerItem.template.id) {
          return {
            ...t,
            name: designerName.trim(),
            description: designerDesc.trim(),
            fields: fieldsToSave,
            updateTime: nowStr
          };
        }
        return t;
      });
      saveTemplates(updated);
      showToast(`模板「${designerName}」配置已成功保存！`);
    }
    setDesignerItem(null);
  };

  const TEMPLATE_FIELD_LIMIT = 20;
  const fieldLimitReached = designerFields.length >= TEMPLATE_FIELD_LIMIT;
  const fieldLimitTip = '当前模板最多支持20个表单字段，请删除已有字段后新增';

  // Add a new blank field in designer
  const handleAddField = () => {
    if (designerFields.length >= TEMPLATE_FIELD_LIMIT) return;
    const newField: TemplateFieldItem = {
      id: `fld_${Date.now()}`,
      name: '自定义字段',
      type: 'text',
      required: true,
      placeholder: '请输入相关信息',
      maxLength: TEXT_MAX_LENGTH_DEFAULT
    };
    setDesignerFields([...designerFields, newField]);
  };

  // Field type options for designer dropdown
  const getFieldTypeOptions = (tType: TemplateType): { value: FieldControl; label: string }[] => {
    if (tType === '激活') {
      return [
        { value: 'text', label: '文本字段' },
        { value: 'identity', label: '身份选择' },
        { value: 'phone', label: '手机号' },
        { value: 'gender', label: '性别' },
        { value: 'id_card', label: '身份证号' },
        { value: 'bank_card', label: '银行卡号' },
        { value: 'file', label: '附件字段' },
        { value: 'date', label: '时间字段' },
        { value: 'select', label: '选择字段' }
      ];
    }
    return [
      { value: 'text', label: '单行文本' },
      { value: 'textarea', label: '多行文本' },
      { value: 'number', label: '数据字段' },
      { value: 'date', label: '日期选择字段' },
      { value: 'radio', label: '单选框组' },
      { value: 'checkbox', label: '多选框组' },
      { value: 'select', label: '下拉单选' },
      { value: 'multi_select', label: '下拉多选' },
      { value: 'link', label: '链接字段' },
      { value: 'file', label: '附件字段' },
      { value: 'static_text', label: '静态提示文本' }
    ];
  };

  const FILE_FIELD_HINT = '支持图片、文档，单文件≤20MB，单次附件最多 5 个';

  const changeFieldControl = (field: TemplateFieldItem, control: FieldControl): TemplateFieldItem => {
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

  // Update right side business config (score rules / verification switches / adapted roles)
  const handleSaveOtherConfig = async () => {
    if (!activeTemplate) return;
    if (activeTemplate.templateType === '报送' && !isReportOtherConfigReady) {
      await alertDialog('请关联规则打分和审核流程');
      return;
    }
    if (
      activeTemplate.templateType === '报送' &&
      blockExternalDependentFlows &&
      isExternalDependentFlowId(currentAuditFlowId)
    ) {
      await alertDialog(
        '未开通外部审核功能，该流程所依赖的外部审核暂不可用，暂时无法关联到模板。'
      );
      return;
    }
    const updatedTpl: BusinessTemplateItem = {
      ...activeTemplate,
      scoreRuleId: currentScoreRuleId || undefined,
      scoreTiming: currentScoreTiming,
      includeInEvaluation: currentIncludeInEvaluation,
      auditFlowId: currentAuditFlowId || undefined,
      verificationOptions: currentVerificationOptions,
      adaptedRoles: currentAdaptedRoles
    };
    const updatedList = templates.map(t => (t.id === activeTemplate.id ? updatedTpl : t));
    saveTemplates(updatedList);
    setPendingOtherConfig(null);
    showToast('其他业务配置已成功保存并实时生效！');
  };

  // Revert / Undo pending changes in right side business config
  const handleUndoOtherConfig = () => {
    if (!isOtherConfigDirty) return;
    setPendingOtherConfig(null);
    showToast('已撤回更改，恢复为已保存配置');
  };

  // Select score rule (pending modification)
  const handleSelectScoreRule = (ruleId: string) => {
    if (!activeTemplate) return;
    setPendingOtherConfig(prev => ({
      templateId: activeTemplate.id,
      scoreRuleId: ruleId,
      scoreTiming: prev?.templateId === activeTemplate.id && prev.scoreTiming !== undefined ? prev.scoreTiming : (activeTemplate.scoreTiming || '终审打分'),
      includeInEvaluation: prev?.templateId === activeTemplate.id && prev.includeInEvaluation !== undefined ? prev.includeInEvaluation : (activeTemplate.includeInEvaluation ?? true),
      auditFlowId: prev?.templateId === activeTemplate.id && prev.auditFlowId !== undefined ? prev.auditFlowId : (activeTemplate.auditFlowId),
      verificationOptions: prev?.templateId === activeTemplate.id && prev.verificationOptions !== undefined ? prev.verificationOptions : (activeTemplate.verificationOptions || defaultVerificationOptions),
      adaptedRoles: prev?.templateId === activeTemplate.id && prev.adaptedRoles !== undefined ? prev.adaptedRoles : (activeTemplate.adaptedRoles || defaultAdaptedRoles)
    }));
  };

  // Select score timing (pending modification)
  const handleSelectScoreTiming = (timing: '初审打分' | '终审打分') => {
    if (!activeTemplate) return;
    setPendingOtherConfig(prev => ({
      templateId: activeTemplate.id,
      scoreRuleId: prev?.templateId === activeTemplate.id && prev.scoreRuleId !== undefined ? prev.scoreRuleId : (activeTemplate.scoreRuleId),
      scoreTiming: timing,
      includeInEvaluation: prev?.templateId === activeTemplate.id && prev.includeInEvaluation !== undefined ? prev.includeInEvaluation : (activeTemplate.includeInEvaluation ?? true),
      auditFlowId: prev?.templateId === activeTemplate.id && prev.auditFlowId !== undefined ? prev.auditFlowId : (activeTemplate.auditFlowId),
      verificationOptions: prev?.templateId === activeTemplate.id && prev.verificationOptions !== undefined ? prev.verificationOptions : (activeTemplate.verificationOptions || defaultVerificationOptions),
      adaptedRoles: prev?.templateId === activeTemplate.id && prev.adaptedRoles !== undefined ? prev.adaptedRoles : (activeTemplate.adaptedRoles || defaultAdaptedRoles)
    }));
  };

  // Toggle include in evaluation (pending modification)
  const handleToggleIncludeInEvaluation = () => {
    if (!activeTemplate) return;
    setPendingOtherConfig(prev => ({
      templateId: activeTemplate.id,
      scoreRuleId: prev?.templateId === activeTemplate.id && prev.scoreRuleId !== undefined ? prev.scoreRuleId : (activeTemplate.scoreRuleId),
      scoreTiming: prev?.templateId === activeTemplate.id && prev.scoreTiming !== undefined ? prev.scoreTiming : (activeTemplate.scoreTiming || '终审打分'),
      includeInEvaluation: !currentIncludeInEvaluation,
      auditFlowId: prev?.templateId === activeTemplate.id && prev.auditFlowId !== undefined ? prev.auditFlowId : (activeTemplate.auditFlowId),
      verificationOptions: prev?.templateId === activeTemplate.id && prev.verificationOptions !== undefined ? prev.verificationOptions : (activeTemplate.verificationOptions || defaultVerificationOptions),
      adaptedRoles: prev?.templateId === activeTemplate.id && prev.adaptedRoles !== undefined ? prev.adaptedRoles : (activeTemplate.adaptedRoles || defaultAdaptedRoles)
    }));
  };

  // 快捷新增审核流程（由上层打开弹窗，不跳转模块）
  const handleManageWorkflowModel = () => {
    if (onNavigateToWorkflow) {
      onNavigateToWorkflow();
    } else {
      showToast('请在业务配置中新增审核流程');
    }
  };

  // 快捷新增打分规则（由上层打开弹窗，不跳转模块）
  const handleManageScoringRules = () => {
    if (onNavigateToScoring) {
      onNavigateToScoring();
    } else {
      showToast('请在业务配置中新增打分规则');
    }
  };

  // Switch and select audit flow (pending modification)
  const handleSelectAuditFlow = (flowId: string) => {
    if (!activeTemplate) return;
    setPendingOtherConfig(prev => ({
      templateId: activeTemplate.id,
      scoreRuleId: prev?.templateId === activeTemplate.id && prev.scoreRuleId !== undefined ? prev.scoreRuleId : (activeTemplate.scoreRuleId),
      scoreTiming: prev?.templateId === activeTemplate.id && prev.scoreTiming !== undefined ? prev.scoreTiming : (activeTemplate.scoreTiming || '终审打分'),
      includeInEvaluation: prev?.templateId === activeTemplate.id && prev.includeInEvaluation !== undefined ? prev.includeInEvaluation : (activeTemplate.includeInEvaluation ?? true),
      auditFlowId: flowId,
      verificationOptions: prev?.templateId === activeTemplate.id && prev.verificationOptions !== undefined ? prev.verificationOptions : (activeTemplate.verificationOptions || defaultVerificationOptions),
      adaptedRoles: prev?.templateId === activeTemplate.id && prev.adaptedRoles !== undefined ? prev.adaptedRoles : (activeTemplate.adaptedRoles || defaultAdaptedRoles)
    }));
  };

  // Update active template verification option (pending modification)
  const handleToggleVerificationOption = (key: 'phoneVerify' | 'idCardVerify' | 'bankCardVerify') => {
    if (!activeTemplate) return;
    const nextVerification = {
      ...currentVerificationOptions,
      [key]: !currentVerificationOptions[key]
    };
    setPendingOtherConfig(prev => ({
      templateId: activeTemplate.id,
      scoreRuleId: prev?.templateId === activeTemplate.id && prev.scoreRuleId !== undefined ? prev.scoreRuleId : (activeTemplate.scoreRuleId),
      scoreTiming: prev?.templateId === activeTemplate.id && prev.scoreTiming !== undefined ? prev.scoreTiming : (activeTemplate.scoreTiming || '终审打分'),
      includeInEvaluation: prev?.templateId === activeTemplate.id && prev.includeInEvaluation !== undefined ? prev.includeInEvaluation : (activeTemplate.includeInEvaluation ?? true),
      auditFlowId: prev?.templateId === activeTemplate.id && prev.auditFlowId !== undefined ? prev.auditFlowId : (activeTemplate.auditFlowId),
      verificationOptions: nextVerification,
      adaptedRoles: prev?.templateId === activeTemplate.id && prev.adaptedRoles !== undefined ? prev.adaptedRoles : (activeTemplate.adaptedRoles || defaultAdaptedRoles)
    }));
  };

  // Update active template adapted roles (pending modification)
  const handleToggleAdaptedRole = (role: string) => {
    if (!activeTemplate) return;
    const nextRoles = currentAdaptedRoles.includes(role)
      ? currentAdaptedRoles.filter(r => r !== role)
      : [...currentAdaptedRoles, role];
    setPendingOtherConfig(prev => ({
      templateId: activeTemplate.id,
      scoreRuleId: prev?.templateId === activeTemplate.id && prev.scoreRuleId !== undefined ? prev.scoreRuleId : (activeTemplate.scoreRuleId),
      scoreTiming: prev?.templateId === activeTemplate.id && prev.scoreTiming !== undefined ? prev.scoreTiming : (activeTemplate.scoreTiming || '终审打分'),
      includeInEvaluation: prev?.templateId === activeTemplate.id && prev.includeInEvaluation !== undefined ? prev.includeInEvaluation : (activeTemplate.includeInEvaluation ?? true),
      auditFlowId: prev?.templateId === activeTemplate.id && prev.auditFlowId !== undefined ? prev.auditFlowId : (activeTemplate.auditFlowId),
      verificationOptions: prev?.templateId === activeTemplate.id && prev.verificationOptions !== undefined ? prev.verificationOptions : (activeTemplate.verificationOptions || defaultVerificationOptions),
      adaptedRoles: nextRoles
    }));
  };

  // Helper: Get icon for field type in mobile preview & designer (1:1 with design)
  const renderFieldIcon = (type: FieldControl) => {
    switch (type) {
      case 'textarea':
        return <AlignLeft className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'radio':
        return <CircleDot className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'checkbox':
        return <CheckSquare className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'multi_select':
        return <ListChecks className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'static_text':
        return <Info className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'text':
      case 'phone':
        return (
          <span className="inline-flex items-center justify-center w-3.5 h-3.5 text-[#1E5ABB] font-serif font-bold text-xs select-none">
            T
          </span>
        );
      case 'number':
      case 'id_card':
      case 'bank_card':
        return (
          <span className="inline-flex items-center justify-center w-3.5 h-3.5 text-[#1E5ABB] font-sans font-bold text-xs select-none">
            #
          </span>
        );
      case 'date':
        return <CalendarIcon className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'file':
        return <Paperclip className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'link':
        return <LinkIcon className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'select':
        return <ListFilter className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      case 'identity':
      case 'gender':
        return <User className="w-3.5 h-3.5 text-[#1E5ABB]" />;
      default:
        return (
          <span className="inline-flex items-center justify-center w-3.5 h-3.5 text-[#1E5ABB] font-serif font-bold text-xs select-none">
            T
          </span>
        );
    }
  };

  // Interactive Form Preview Simulator Control Renderer (1:1 Restoration with Screenshot)
  const renderPhoneSimulator = (
    fields: TemplateFieldItem[],
    headerTitle: string,
    isActivation: boolean,
    onChangePcWidth?: (fieldId: string, width: PcFieldWidth | undefined) => void
  ) => {
    const isPc = previewDevice === 'pc';
    const titleText = headerTitle || (isActivation ? '账号激活' : '快速上报');
    const fieldBox = isPc ? 'py-2 bg-white rounded-lg text-xs' : 'py-2.5 bg-[#F7F9FC] rounded-xl text-[13px]';
    return (
      <div
        className={`w-full mx-auto transition-all ${
          isPc
            ? 'max-w-[720px]'
            : 'max-w-[460px] bg-white rounded-2xl border border-gray-200/90 p-3 shadow-2xs'
        }`}
      >
        {/* Inner Container */}
        <div
          className={`overflow-hidden flex flex-col ${
            isPc
              ? 'bg-white rounded-lg border border-gray-200 w-full max-w-[720px] mx-auto'
              : 'rounded-xl border bg-[#EEF2F7] border-slate-200/60'
          }`}
        >
          {isPc ? (
            <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-3 select-none">
              <div className="min-w-0 flex items-center gap-2">
                <span className="text-sm font-bold text-gray-800 truncate">{titleText}</span>
                {onChangePcWidth && (
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[11px] text-[#1E5ABB] shrink-0">
                    鼠标悬停字段，可切换整行 / 半行布局
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#1E5ABB] text-white py-3 px-4 text-center select-none shadow-xs">
              <div className="font-bold text-sm tracking-wide">{titleText}</div>
            </div>
          )}

          <div className={isPc ? 'p-6 grid grid-cols-2 gap-x-5 gap-y-4 bg-white' : 'm-3 p-4 space-y-4 bg-white rounded-2xl border border-slate-200/70 shadow-[0_1px_3px_rgba(0,0,0,0.03)]'}>
            {/* Submission Result Notice */}
            {submittedSimulate && (
              <div className={`bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs text-emerald-800 animate-in fade-in slide-in-from-top-2 ${isPc ? 'col-span-2' : ''}`}>
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>模拟填报已成功提交！</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedSimulate(false)}
                  className="text-emerald-700 hover:underline text-[11px] font-medium cursor-pointer shrink-0 ml-1"
                >
                  继续模拟
                </button>
              </div>
            )}

            {fields.length === 0 ? (
              <div className={`py-12 text-center text-slate-400 text-xs bg-white rounded-xl border border-dashed border-slate-200 ${isPc ? 'col-span-2' : ''}`}>
                请在左侧添加表单字段以实时预览
              </div>
            ) : (
              fields.map(field => {
                const currentValue = phoneFormValues[field.id];
                const selectedRole = phoneFormValues[`${field.id}_role`] || '超级管理员';
                const selectedGender = phoneFormValues[`${field.id}_gender`] || '男';
                const autoWideOnPc = isAutoWideOnPc(field);
                const isWideOnPc = field.pcWidth ? field.pcWidth === 'full' : autoWideOnPc;
                const canSetPcWidth = isPc && !!onChangePcWidth;

                return (
                  <div
                    key={field.id}
                    className={
                      isPc
                        ? `space-y-1.5 min-w-0 ${isWideOnPc ? 'col-span-2' : ''} ${
                            canSetPcWidth
                              ? 'relative group/pcw rounded-md outline-1 outline-dashed outline-offset-4 outline-transparent hover:outline-blue-300 transition-[outline-color]'
                              : ''
                          }`
                        : 'space-y-2'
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
                    {/* Card Header: Icon + Label + Asterisk */}
                    {field.type !== 'static_text' && (
                    <div className={`flex items-center gap-1.5 text-slate-800 font-bold ${isPc ? 'text-xs' : 'text-[13px]'}`}>
                      {isPc && renderFieldIcon(fieldControlOf(field))}
                      <span>{field.name}</span>
                      {field.required && <span className="text-rose-500 font-bold ml-0.5">*</span>}
                    </div>
                    )}

                    {/* Card Body by Field Type */}
                    {field.type === 'static_text' ? (
                      <div className="flex items-start gap-1.5 px-3 py-2 rounded-lg bg-blue-50/70 border border-blue-100 text-xs leading-5 text-[#1E5ABB]">
                        <Info className="w-3.5 h-3.5 mt-[3px] shrink-0" />
                        <span className="whitespace-pre-wrap break-words min-w-0">{field.placeholder || '提示文本内容'}</span>
                      </div>
                    ) : field.type === 'radio' || field.type === 'checkbox' ? (
                      (() => {
                        const isMulti = field.type === 'checkbox';
                        const picked: string[] = isMulti ? currentValue || [] : currentValue ? [currentValue] : [];
                        return (
                          <div className="flex flex-wrap gap-x-4 gap-y-2 pt-0.5">
                            {(field.options?.length ? field.options : ['选项一', '选项二']).map((opt, oIdx) => {
                              const checked = picked.includes(opt);
                              return (
                                <button
                                  key={oIdx}
                                  type="button"
                                  onClick={() => {
                                    setPhoneFormValues(prev => ({
                                      ...prev,
                                      [field.id]: isMulti
                                        ? checked
                                          ? picked.filter(p => p !== opt)
                                          : [...picked, opt]
                                        : opt
                                    }));
                                    setSubmittedSimulate(false);
                                  }}
                                  className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer"
                                >
                                  {isMulti ? (
                                    checked ? (
                                      <CheckSquare className="w-4 h-4 text-[#1E5ABB]" />
                                    ) : (
                                      <Square className="w-4 h-4 text-slate-300" />
                                    )
                                  ) : (
                                    <span
                                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                        checked ? 'border-[#1E5ABB]' : 'border-slate-300'
                                      }`}
                                    >
                                      {checked && <span className="w-2 h-2 rounded-full bg-[#1E5ABB]" />}
                                    </span>
                                  )}
                                  <span>{opt}</span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()
                    ) : field.type === 'multi_select' ? (
                      (() => {
                        const picked: string[] = currentValue || [];
                        const open = !!phoneFormValues[`${field.id}_open`];
                        const toggle = (opt: string) => {
                          setPhoneFormValues(prev => ({
                            ...prev,
                            [field.id]: picked.includes(opt) ? picked.filter(p => p !== opt) : [...picked, opt]
                          }));
                          setSubmittedSimulate(false);
                        };
                        return (
                          <div className="relative">
                            <div
                              onClick={() => setPhoneFormValues(prev => ({ ...prev, [`${field.id}_open`]: !open }))}
                              className={`relative min-h-[34px] w-full flex items-center gap-1.5 flex-wrap pl-2 pr-8 ${fieldBox} border cursor-pointer transition-colors ${
                                open ? 'border-[#1E5ABB]' : 'border-slate-200'
                              }`}
                            >
                              {picked.length === 0 ? (
                                <span className="pl-1 min-w-0 max-w-full truncate text-slate-400">{field.placeholder || '请选择（可多选）'}</span>
                              ) : (
                                picked.map(p => (
                                  <span
                                    key={p}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-[#1E5ABB] text-[11px]"
                                  >
                                    {p}
                                    <X
                                      className="w-3 h-3 cursor-pointer hover:text-rose-500"
                                      onClick={e => {
                                        e.stopPropagation();
                                        toggle(p);
                                      }}
                                    />
                                  </span>
                                ))
                              )}
                              <ChevronDown
                                className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-800 transition-transform ${open ? 'rotate-180' : ''}`}
                              />
                            </div>
                            {open && (
                              <div className="mt-1 py-1 bg-white border border-slate-200 rounded-lg shadow-sm">
                                {(field.options?.length ? field.options : ['选项一', '选项二']).map((opt, oIdx) => {
                                  const checked = picked.includes(opt);
                                  return (
                                    <button
                                      key={oIdx}
                                      type="button"
                                      onClick={() => toggle(opt)}
                                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer hover:bg-slate-50 ${
                                        checked ? 'text-[#1E5ABB] font-medium' : 'text-slate-700'
                                      }`}
                                    >
                                      <span>{opt}</span>
                                      {checked && <Check className="w-3.5 h-3.5" />}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : field.type === 'identity' ? (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {(field.options && field.options.length > 0
                          ? field.options
                          : ['超级管理员', '机构管理员', '上报员', '审核员', '运营管理员', '临时审核员']
                        ).map((role, rIdx) => {
                          const isRoleSelected = selectedRole === role;
                          return (
                            <button
                              key={rIdx}
                              type="button"
                              onClick={() => {
                                setPhoneFormValues(prev => ({
                                  ...prev,
                                  [`${field.id}_role`]: role
                                }));
                                setSubmittedSimulate(false);
                              }}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                                isRoleSelected
                                  ? 'bg-blue-50/80 border-[#1E5ABB] text-[#1E5ABB] font-bold shadow-2xs'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:text-[#1E5ABB]'
                              }`}
                            >
                              {role}
                            </button>
                          );
                        })}
                      </div>
                    ) : field.type === 'gender' ? (
                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        {['男', '女'].map(g => {
                          const isGenderSelected = selectedGender === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() => {
                                setPhoneFormValues(prev => ({
                                  ...prev,
                                  [`${field.id}_gender`]: g
                                }));
                                setSubmittedSimulate(false);
                              }}
                              className={`py-2 text-center rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                                isGenderSelected
                                  ? 'bg-blue-50/80 border-[#1E5ABB] text-[#1E5ABB] font-bold shadow-2xs'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:text-[#1E5ABB]'
                              }`}
                            >
                              {g}
                            </button>
                          );
                        })}
                      </div>
                    ) : field.type === 'file' ? (
                      <div
                        onClick={() => showToast('已模拟唤起文件选择器')}
                        className="border border-dashed border-slate-300 bg-white rounded-xl px-4 py-4 text-center flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer hover:border-blue-400 group"
                      >
                        <Paperclip className="w-6 h-6 text-slate-400 -rotate-45 group-hover:text-[#1E5ABB] transition-colors stroke-[1.5]" />
                        <span className="text-[11px] font-medium text-slate-600 leading-relaxed max-w-[17rem] px-1 break-words">
                          支持图片、文档，单文件≤20MB，单次附件最多 5 个
                        </span>
                      </div>
                    ) : field.type === 'date' ? (
                      <div className={`flex items-center justify-between px-3 ${fieldBox} border border-slate-200 text-slate-400`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <CalendarIcon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{currentValue || field.placeholder || '年 /月/日 --:--'}</span>
                        </div>
                        <CalendarIcon className="w-3.5 h-3.5 shrink-0 ml-2 text-slate-700" />
                      </div>
                    ) : field.type === 'select' ? (
                      <div className="relative">
                        <select
                          value={currentValue ?? ''}
                          onChange={e => {
                            setPhoneFormValues(prev => ({
                              ...prev,
                              [field.id]: e.target.value
                            }));
                            setSubmittedSimulate(false);
                          }}
                          className={`w-full appearance-none px-3 ${fieldBox} border border-slate-200 text-slate-700 focus:outline-none focus:border-[#1E5ABB] transition-colors pr-8 cursor-pointer`}
                        >
                          <option value="" disabled hidden>
                            {field.placeholder || '请选择'}
                          </option>
                          {(field.options && field.options.length > 0
                            ? field.options
                            : ['重大突发', '网络舆情', '安全隐患', '民生诉求', '日常报送']
                          ).map((opt, oIdx) => (
                            <option key={oIdx} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <div className="absolute inset-y-0 right-0 flex items-center px-2.5 pointer-events-none text-slate-700">
                          <ChevronDown className="w-4 h-4 text-slate-800" />
                        </div>
                      </div>
                    ) : field.type === 'link' ? (
                      (() => {
                        const linkValue = String(currentValue ?? '').trim();
                        const linkValid = linkValue !== '' && isValidLinkUrl(linkValue);
                        const linkInvalid = linkValue !== '' && !linkValid;
                        const shot = linkShots[field.id];
                        return (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <div className="relative flex-1 min-w-0">
                                <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
                                  <LinkIcon className={`w-3.5 h-3.5 ${linkInvalid ? 'text-rose-400' : 'text-slate-400'}`} />
                                </div>
                                <input
                                  type="url"
                                  value={currentValue ?? ''}
                                  onChange={e => {
                                    setPhoneFormValues(prev => ({
                                      ...prev,
                                      [field.id]: e.target.value
                                    }));
                                    removeLinkShot(field.id);
                                    setSubmittedSimulate(false);
                                  }}
                                  placeholder={field.placeholder || 'https://...'}
                                  className={`w-full pl-8 pr-3 ${fieldBox} border text-slate-700 placeholder:text-slate-400 focus:outline-none transition-colors ${
                                    linkInvalid ? 'border-rose-300 focus:border-rose-400' : 'border-slate-200 focus:border-[#1E5ABB]'
                                  }`}
                                />
                              </div>
                              {hasLinkAiExtract(field) ? (
                                <LinkAiExtractPreviewButton field={field} />
                              ) : hasLinkScreenshot(field) && shot?.status !== 'done' ? (
                                <button
                                  type="button"
                                  disabled={shot?.status === 'loading'}
                                  onClick={() => {
                                    if (!linkValue) {
                                      setLinkShots(prev => ({ ...prev, [field.id]: { status: 'empty', url: '' } }));
                                      return;
                                    }
                                    if (linkInvalid) {
                                      setLinkShots(prev => ({ ...prev, [field.id]: { status: 'invalid', url: linkValue } }));
                                      return;
                                    }
                                    captureLinkShot(field.id, linkValue);
                                  }}
                                  className="shrink-0 self-stretch px-3 flex items-center gap-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer border-[#1E5ABB] text-[#1E5ABB] bg-white hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300 disabled:bg-slate-50"
                                >
                                  {shot?.status === 'loading' ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>截图中</span>
                                    </>
                                  ) : (
                                    <>
                                      <Camera className="w-3.5 h-3.5" />
                                      <span>截图</span>
                                    </>
                                  )}
                                </button>
                              ) : null}
                            </div>

                            {linkInvalid &&
                              (shot?.status === 'invalid' && hasLinkScreenshot(field) ? (
                                <p className="flex items-center gap-1 text-[11px] text-rose-500">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>网址格式不正确，无法截图，请修改为以 http:// 或 https:// 开头的正确网址</span>
                                </p>
                              ) : (
                                <p className="text-[11px] text-rose-500">请输入正确的网址，需以 http:// 或 https:// 开头</p>
                              ))}

                            {hasLinkScreenshot(field) && shot?.status === 'empty' && !linkValue && (
                              <p className="flex items-center gap-1 text-[11px] text-amber-600">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>原文地址为空，请先输入原文链接再截图</span>
                              </p>
                            )}

                            {hasLinkScreenshot(field) && shot?.status === 'error' && (
                              <div className="flex items-start justify-between gap-2 px-2.5 py-2 rounded-lg bg-rose-50 border border-rose-100 text-[11px] text-rose-600">
                                <div className="flex items-start gap-1.5 min-w-0">
                                  <AlertCircle className="w-3.5 h-3.5 mt-px shrink-0" />
                                  <div className="min-w-0">
                                    <div className="font-medium">原文地址不可访问</div>
                                    {shot.reason && <div className="truncate text-rose-500/90">访问反馈：{shot.reason}</div>}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => captureLinkShot(field.id, linkValue)}
                                  className="shrink-0 font-medium hover:underline cursor-pointer"
                                >
                                  重试
                                </button>
                              </div>
                            )}

                            {hasLinkScreenshot(field) && shot?.status === 'done' && (
                              <div className="flex items-start gap-3 p-2 rounded-lg bg-slate-50 border border-slate-200">
                                <button
                                  type="button"
                                  onClick={() => setLinkShotViewer({ url: shot.url, shotAt: shot.shotAt })}
                                  className="w-28 h-[72px] shrink-0 rounded-md overflow-hidden border border-slate-200 cursor-zoom-in hover:border-[#1E5ABB] transition-colors"
                                  title="查看原图"
                                >
                                  {renderLinkShotMock(shot.url)}
                                </button>
                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>已截取原文</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400">{shot.shotAt}</div>
                                  <div className="flex items-center gap-3 text-[11px]">
                                    <button
                                      type="button"
                                      onClick={() => captureLinkShot(field.id, shot.url)}
                                      className="flex items-center gap-0.5 text-[#1E5ABB] hover:underline cursor-pointer"
                                    >
                                      <RefreshCw className="w-3 h-3" />
                                      <span>重新截图</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeLinkShot(field.id)}
                                      className="flex items-center gap-0.5 text-slate-500 hover:text-rose-500 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>删除</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : field.type === 'number' ? (
                      <input
                        type="number"
                        value={currentValue ?? ''}
                        onChange={e => {
                          setPhoneFormValues(prev => ({
                            ...prev,
                            [field.id]: e.target.value
                          }));
                          setSubmittedSimulate(false);
                        }}
                        placeholder={field.placeholder || '请输入传播量/阅读量等数据'}
                        className={`w-full px-3 ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB] transition-colors`}
                      />
                    ) : (
                      (() => {
                        const isTextarea = field.multiline || (field.id === 'fixed_event_detail' && field.locked === undefined);
                        const limit = field.type === 'text' && isValidMaxLength(field.maxLength) ? field.maxLength : undefined;
                        const textValue = String(currentValue ?? '');
                        const counter = limit !== undefined && (
                          <span
                            className={`pointer-events-none absolute right-3 text-[11px] ${isTextarea ? 'bottom-2' : 'top-1/2 -translate-y-1/2'} ${
                              textValue.length >= limit ? 'text-rose-500' : 'text-slate-400'
                            }`}
                          >
                            {textValue.length}/{limit}
                          </span>
                        );
                        const handleTextChange = (value: string) => {
                          setPhoneFormValues(prev => ({ ...prev, [field.id]: value }));
                          setSubmittedSimulate(false);
                        };
                        return (
                          <div className="relative">
                            {isTextarea ? (
                              <textarea
                                rows={3}
                                value={textValue}
                                maxLength={limit}
                                onChange={e => handleTextChange(e.target.value)}
                                placeholder={field.placeholder || '请输入上报内容描述'}
                                className={`w-full px-3 ${limit !== undefined ? 'pb-6' : ''} ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB] transition-colors resize-none`}
                              />
                            ) : (
                              <input
                                type="text"
                                value={textValue}
                                maxLength={limit}
                                onChange={e => handleTextChange(e.target.value)}
                                placeholder={field.placeholder || `请输入${field.name}`}
                                className={`w-full pl-3 ${limit !== undefined ? 'pr-16' : 'pr-3'} ${fieldBox} border border-slate-200 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#1E5ABB] transition-colors`}
                              />
                            )}
                            {counter}
                          </div>
                        );
                      })()
                    )}
                  </div>
                );
              })
            )}
          </div>

        </div>

        {linkShotViewer && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6"
            onClick={() => setLinkShotViewer(null)}
          >
            <div
              className="w-full max-w-[640px] bg-white rounded-xl shadow-2xl overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-gray-800">原文截图</div>
                  <div className="text-[11px] text-gray-400 truncate">
                    {linkShotViewer.url}
                    {linkShotViewer.shotAt ? ` · ${linkShotViewer.shotAt}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLinkShotViewer(null)}
                  className="w-7 h-7 shrink-0 rounded flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 bg-gray-50">
                <div className="h-[380px] rounded-lg overflow-hidden border border-gray-200">
                  {renderLinkShotMock(linkShotViewer.url, true)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const changePreviewDevice = (device: 'h5' | 'pc') => {
    setPreviewDevice(device);
    try {
      localStorage.setItem('mt_template_preview_device', device);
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

  // =========================================================================
  // VIEW B: Full Designer View (Screenshots 3 & 4)
  // =========================================================================
  if (designerItem) {
    const isActivation = designerItem.template.templateType === '激活';
    const enabledGlobalTemplates = presetSource.filter(
      (t) => t.status === '启用' && t.templateType === designerItem.template.templateType
    );
    const applyTemplateFields = (source: BusinessTemplateItem, toastText: string) => {
      const stamp = Date.now();
      const copied = source.fields.map((f, index) =>
        isLockedField(f) ? { ...f } : { ...f, id: `fld_${stamp}_${index}` }
      );
      setDesignerFields(isActivation ? copied : applyFixedFieldRule(copied, institutionId));
      showToast(toastText);
    };

    const resetDesignerFieldsToInitial = () => {
      const emptyFields = isActivation
        ? []
        : normalizeFixedFieldConstraints(applyFixedFieldRule([], institutionId));
      setDesignerFields(emptyFields);
      showToast('已清空字段，恢复为初始状态');
    };

    return (
      <div className="bg-white space-y-7">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Top Header Bar */}
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleLeaveDesigner}
              className="flex items-center gap-1 shrink-0 text-xs text-gray-500 hover:text-[#1890ff] transition-colors cursor-pointer"
              title="返回模板列表"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>返回</span>
            </button>
            <span className="w-px h-3.5 bg-gray-200 shrink-0" />
            <span className="text-[15px] font-bold text-gray-900 truncate">
              {designerItem.mode === 'add' ? '新增模板' : designerName || '编辑模板'}
            </span>
            <span className="shrink-0 px-2 py-0.5 rounded bg-blue-50 text-[#1890ff] text-[11px] font-medium">
              {isActivation ? '激活模板' : '报送模板'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleLeaveDesigner}
              className="px-4 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSaveDesigner}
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
                ref={designerNameInputRef}
                type="text"
                value={designerName}
                onChange={e => {
                  setDesignerName(e.target.value);
                  if (e.target.value.trim()) setDesignerNameError(false);
                }}
                placeholder={isActivation ? '例如：重点应急目标快速激活' : '例如：重大突发事件应急处置报送'}
                className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-1 bg-white ${
                  designerNameError
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                    : 'border-gray-200 focus:border-[#1890ff] focus:ring-blue-100'
                }`}
              />
              {designerNameError && (
                <p className="mt-1 text-[11px] text-rose-500">请填写模板名称</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                说明描述
              </label>
              <input
                type="text"
                value={designerDesc}
                onChange={e => setDesignerDesc(e.target.value)}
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

          {/* 2-Column Split: Left Editor, Right Live Phone Mockup */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Field Editor */}
            <div className="lg:col-span-7 flex flex-col bg-gray-50 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700">
                  <span>已配置字段</span>
                  <span className="text-[11px] font-medium text-gray-400">{designerFields.length}</span>
                </div>
                {!isGlobalScope ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftGlobalTemplateId(null);
                        setGlobalTemplatePickerOpen(true);
                      }}
                      className="flex items-center gap-1.5 text-xs text-[#1E5ABB] hover:bg-blue-50 font-medium px-2 py-1 rounded-md border border-blue-200 bg-white transition-colors cursor-pointer"
                      title="从全局启用模板中选择并复制字段"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>使用全局标准模板</span>
                    </button>
                    <button
                      type="button"
                      onClick={resetDesignerFieldsToInitial}
                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 font-medium px-2 py-1 rounded-md transition-colors cursor-pointer"
                      title="清空当前字段，恢复为初始状态"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>清空</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const standard = enabledGlobalTemplates.find((t) => t.isPreset);
                      if (standard) {
                        applyTemplateFields(standard, `已调用标准模板「${standard.name}」的字段`);
                        return;
                      }
                      setDesignerFields(
                        isActivation
                          ? [...standardActivationFields]
                          : applyFixedFieldRule(standardReportFields, institutionId)
                      );
                      showToast('平台暂未设置标准模板，已使用系统默认字段');
                    }}
                    className="flex items-center gap-1.5 text-xs text-[#1E5ABB] hover:bg-blue-50 font-medium px-2 py-1 rounded-md transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>使用全局标准模板</span>
                  </button>
                )}
              </div>

              {/* Field Rows */}
              <div className="mt-3 space-y-2">
                {designerFields.map((field, idx) => {
                  const isFixed = isLockedField(field);
                  return (
                  <div
                    key={field.id}
                    draggable={!isFixed}
                    onDragStart={e => {
                      setDraggingFieldIndex(idx);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={e => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                    }}
                    onDrop={() => handleDropDesignerField(idx)}
                    onDragEnd={() => setDraggingFieldIndex(null)}
                    className={`group flex items-start gap-2.5 py-3 px-3 rounded-lg transition-shadow ${
                      draggingFieldIndex === idx ? 'bg-blue-50 opacity-60' : 'bg-white hover:shadow-sm'
                    }`}
                  >
                    {isFixed ? (
                      <div
                        className="mt-1.5 w-8 h-6 flex items-center justify-center gap-0.5 rounded-md bg-gray-50 text-gray-400 font-mono text-[11px] select-none shrink-0 cursor-not-allowed"
                        title="固定字段，不可调整排序"
                      >
                        <Lock className="w-3 h-3" />
                        <span>{idx + 1}</span>
                      </div>
                    ) : (
                      <div
                        className="mt-1.5 w-8 h-6 flex items-center justify-center gap-0.5 rounded-md bg-gray-50 text-gray-400 font-mono text-[11px] select-none shrink-0 cursor-grab active:cursor-grabbing hover:text-blue-600 hover:bg-blue-50 transition-colors"
                        title="按住拖拽以调整字段排序"
                      >
                        <ArrowUpDown className="w-3 h-3" />
                        <span>{idx + 1}</span>
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-2">
                    {/* Row 1: Label & Type */}
                    <div className="flex items-center gap-2">
                      {field.type === 'static_text' ? (
                        <span className="flex-1 min-w-0 text-[12px] text-gray-400">仅展示下方文本内容，不显示标题</span>
                      ) : (
                      <div className="relative flex-1 min-w-0">
                        <input
                          type="text"
                          value={field.name}
                          onChange={e => {
                            const nextName = e.target.value;
                            setDesignerFields(
                              designerFields.map(f => (f.id === field.id ? { ...f, name: nextName } : f))
                            );
                            if (nextName.trim() && designerFieldNameErrorId === field.id) {
                              setDesignerFieldNameErrorId(null);
                            }
                          }}
                          placeholder="字段标题 *"
                          className={`w-full px-3 py-2 border rounded-md text-[13px] font-medium focus:outline-none bg-white text-gray-800 ${
                            designerFieldNameErrorId === field.id
                              ? 'border-rose-400 focus:border-rose-500'
                              : 'border-gray-200 hover:border-gray-300 focus:border-[#1890ff]'
                          }`}
                        />
                        {designerFieldNameErrorId === field.id && (
                          <p className="mt-1 text-[11px] text-rose-500">请填写字段名称</p>
                        )}
                      </div>
                      )}

                      {/* Field Type Chip */}
                      {(() => {
                        const typeOptions = getFieldTypeOptions(designerItem.template.templateType);
                        const control = fieldControlOf(field);
                        const typeLabel = typeOptions.find(opt => opt.value === control)?.label ?? control;
                        return (
                          <div
                            className={`relative shrink-0 w-[142px] inline-flex items-center gap-1.5 py-2 px-2.5 rounded-md border text-[13px] font-medium transition-colors ${
                              isFixed
                                ? 'border-gray-200 bg-gray-50 text-gray-500 cursor-not-allowed'
                                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 focus-within:border-[#1890ff]'
                            }`}
                            title={isFixed ? '系统固定字段，类型不可修改' : '点击切换字段类型'}
                          >
                            <span className="flex items-center [&_svg]:w-3.5 [&_svg]:h-3.5">{renderFieldIcon(control)}</span>
                            <span className="flex-1 min-w-0 truncate">{typeLabel}</span>
                            {!isFixed && <ChevronDown className="w-3 h-3 shrink-0 opacity-60" />}
                            <select
                              value={control}
                              onChange={e => {
                                const nextControl = e.target.value as FieldControl;
                                setDesignerFields(
                                  designerFields.map(f => (f.id === field.id ? changeFieldControl(f, nextControl) : f))
                                );
                              }}
                              disabled={isFixed}
                              aria-label="字段类型"
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {typeOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Row 2: Placeholder Input */}
                    {field.type === 'static_text' ? (
                      <textarea
                        rows={2}
                        value={field.placeholder || ''}
                        onChange={e => {
                          const nextPh = e.target.value;
                          setDesignerFields(
                            designerFields.map(f => (f.id === field.id ? { ...f, placeholder: nextPh } : f))
                          );
                        }}
                        placeholder="设置展示给填报人的提示文本内容..."
                        className="w-full px-3 py-2 border border-gray-200 rounded-md text-[13px] text-gray-600 bg-gray-50/70 resize-none hover:border-gray-300 focus:outline-none focus:border-[#1890ff] focus:bg-white focus:text-gray-700"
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
                    <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={field.placeholder || ''}
                      onChange={e => {
                        const nextPh = e.target.value;
                        setDesignerFields(
                          designerFields.map(f =>
                            f.id === field.id ? { ...f, placeholder: nextPh } : f
                          )
                        );
                      }}
                      placeholder="设置填报提示引导词 (Placeholder)..."
                      className="flex-1 min-w-0 px-3 py-2 border border-gray-200 rounded-md text-[13px] text-gray-500 bg-gray-50/70 focus:outline-none hover:border-gray-300 focus:border-[#1890ff] focus:bg-white focus:text-gray-700"
                    />
                    {field.type === 'text' && (
                      <label
                        className={`w-[142px] shrink-0 flex items-center gap-1 px-2.5 py-2 border rounded-md text-[13px] ${
                          !isValidMaxLength(field.maxLength)
                            ? 'border-rose-300 bg-white text-gray-500'
                            : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 focus-within:border-[#1890ff]'
                        }`}
                        title={`填报内容的最大字数，留空表示不限制（1–${TEXT_MAX_LENGTH_LIMIT}）`}
                      >
                        <span className="shrink-0">最多</span>
                        <input
                          type="number"
                          min={1}
                          max={TEXT_MAX_LENGTH_LIMIT}
                          value={field.maxLength ?? ''}
                          onChange={e => {
                            const next = parseMaxLengthInput(e.target.value);
                            setDesignerFields(
                              designerFields.map(f => (f.id === field.id ? { ...f, maxLength: next } : f))
                            );
                          }}
                          placeholder="不限"
                          className="w-full min-w-0 text-center bg-transparent focus:outline-none text-gray-800 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <span className="shrink-0">字</span>
                      </label>
                    )}
                    </div>
                    )}

                    {field.type === 'link' && !isGlobalScope && (
                      <LinkExtractCapabilityPicker
                        linkFeatures={field.linkFeatures}
                        valueAddedItems={valueAddedItems}
                        onChange={(next) => {
                          setDesignerFields(
                            designerFields.map((f) =>
                              f.id === field.id ? { ...f, linkFeatures: next } : f
                            )
                          );
                        }}
                      />
                    )}

                    {/* Sub-box: Options for radio / checkbox / dropdown fields */}
                    {OPTION_FIELD_TYPES.includes(field.type) && (
                      <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-100 space-y-2">
                        <div className="text-xs font-bold text-[#1890ff]">选择项配置</div>
                        <div className="space-y-2">
                          {(field.options || []).map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={opt}
                                onChange={e => {
                                  const nextOpts = [...(field.options || [])];
                                  nextOpts[optIdx] = e.target.value;
                                  setDesignerFields(
                                    designerFields.map(f =>
                                      f.id === field.id ? { ...f, options: nextOpts } : f
                                    )
                                  );
                                }}
                                className="flex-1 px-3 py-1.5 text-[13px] text-gray-700 border border-gray-200 rounded-md bg-white hover:border-gray-300 focus:outline-none focus:border-[#1890ff]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextOpts = (field.options || []).filter((_, i) => i !== optIdx);
                                  setDesignerFields(
                                    designerFields.map(f =>
                                      f.id === field.id ? { ...f, options: nextOpts } : f
                                    )
                                  );
                                }}
                                className="text-gray-400 hover:text-rose-600 p-1.5 cursor-pointer"
                                title="删除该选项"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const nextOpts = [...(field.options || []), `新选项 ${(field.options || []).length + 1}`];
                              setDesignerFields(
                                designerFields.map(f =>
                                  f.id === field.id ? { ...f, options: nextOpts } : f
                                )
                              );
                            }}
                            className="px-2.5 py-1 text-xs text-[#1890ff] font-bold bg-white border border-blue-200 hover:bg-blue-50 rounded-md inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>新增选项</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Sub-box: Role tags for Identity field */}
                    {field.type === 'identity' && (
                      <div className="pt-1 space-y-1.5">
                        <div className="text-[11px] font-medium text-gray-400">角色列表 (可多选)</div>
                        <div className="flex flex-wrap gap-1.5">
                          {['超级管理员', '机构管理员', '上报员', '审核员', '运营管理员', '临时审核员'].map(r => (
                            <span
                              key={r}
                              className="px-2.5 py-1 rounded bg-[#1890ff] text-white text-[11px] font-medium"
                            >
                              {r}
                            </span>
                          ))}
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
                      ) : isRequiredLockedField(field) ? (
                        <span
                          className="w-7 h-7 rounded-md border text-xs font-bold flex items-center justify-center cursor-not-allowed bg-rose-50 text-rose-400 border-rose-100"
                          title="单行文本固定字段默认必填，不可修改"
                        >
                          必
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDesignerFields(
                              designerFields.map(f =>
                                f.id === field.id ? { ...f, required: !f.required } : f
                              )
                            );
                          }}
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
                      {isFixed ? (
                        <span
                          className="p-1 text-gray-300 cursor-not-allowed"
                          title="固定字段不可删除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (designerFields.length <= 1) {
                              alertDialog('模板至少需要保留一个表单字段');
                              return;
                            }
                            setDesignerFields(designerFields.filter(f => f.id !== field.id));
                          }}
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

              {/* Add Field Button */}
              <button
                type="button"
                onClick={handleAddField}
                disabled={fieldLimitReached}
                title={fieldLimitReached ? fieldLimitTip : undefined}
                className={`w-full mt-2 py-2.5 border border-dashed rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  fieldLimitReached
                    ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
                    : 'border-blue-300 bg-white/60 hover:bg-blue-50/60 hover:border-[#1890ff] text-[#1E5ABB] cursor-pointer'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>添加字段</span>
              </button>
            </div>

            {/* Right Column: Live Form Mockup (1:1 Restoration with Screenshot) */}
            <div className="lg:col-span-5 bg-gray-50 rounded-xl p-4 lg:sticky lg:top-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-800">
                  <Eye className="w-3.5 h-3.5 text-[#1E5ABB]" />
                  <span>用户填报界面实时交互预览</span>
                  {renderPreviewDeviceToggle()}
                </div>
                <span className="text-[11px] text-gray-400">
                  {isActivation ? '激活填报模式' : '报送填报模式'}
                </span>
              </div>

              {/* Phone Mockup 1:1 Restoration */}
              {renderPhoneSimulator(
                designerFields,
                isActivation ? '账号激活' : designerName || '快速上报',
                isActivation,
                (fieldId, width) =>
                  setDesignerFields(prev => prev.map(f => (f.id === fieldId ? { ...f, pcWidth: width } : f)))
              )}
            </div>
          </div>
        </div>

        {globalTemplatePickerOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-6"
            onClick={() => {
              setGlobalTemplatePickerOpen(false);
              setDraftGlobalTemplateId(null);
            }}
          >
            <div
              className="w-full max-w-[440px] bg-white rounded-xl shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-gray-800">选择全局标准模板</div>
                  <div className="text-[11px] text-gray-400 mt-0.5">
                    选择后点击确认，将复制其字段到当前表单
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGlobalTemplatePickerOpen(false);
                    setDraftGlobalTemplateId(null);
                  }}
                  className="w-7 h-7 shrink-0 rounded flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-[360px] overflow-y-auto p-3 space-y-1.5">
                {enabledGlobalTemplates.length === 0 ? (
                  <div className="py-10 text-center text-xs text-gray-400">
                    暂无同类型已启用的全局模板
                  </div>
                ) : (
                  enabledGlobalTemplates.map((t) => {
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
                            {t.fields.length} 个字段
                          </span>
                        </div>
                        {t.description ? (
                          <div className="mt-1 text-[11px] text-gray-400 line-clamp-2">
                            {t.description}
                          </div>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
              <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGlobalTemplatePickerOpen(false);
                    setDraftGlobalTemplateId(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-600 transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={!draftGlobalTemplateId}
                  onClick={() => {
                    const selected = enabledGlobalTemplates.find(
                      (t) => t.id === draftGlobalTemplateId
                    );
                    if (!selected) return;
                    applyTemplateFields(selected, `已复制「${selected.name}」的字段`);
                    setGlobalTemplatePickerOpen(false);
                    setDraftGlobalTemplateId(null);
                  }}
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
  }

  // =========================================================================
  // VIEW A: 3-Column Main Dashboard (Screenshots 1 & 2)
  // =========================================================================
  const isActivationMode = topTab === '激活';

  const renderTemplatePanelEmpty = () => {
    if (templateListEmpty && hasTemplateKeyword) {
      return (
        <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-6">
          <span className="material-symbols-outlined text-[48px] text-gray-300 mb-2">search_off</span>
          <div className="text-sm font-semibold text-gray-700">当前筛选下暂无模板</div>
        </div>
      );
    }
    if (templateListEmpty) {
      return (
        <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-6">
          <span className="material-symbols-outlined text-[48px] text-gray-300 mb-2">draft</span>
          <div className="text-sm font-semibold text-gray-700">暂无{topTab}模板</div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-4">
      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {titleMode !== 'hidden' && (
        <div
          className={`flex items-center justify-between gap-3 ${
            titleMode === 'card' ? 'bg-white px-5 py-4 rounded-lg border border-gray-200/80 shadow-2xs' : ''
          }`}
        >
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-bold text-gray-800">模板配置</h3>
            {isGlobalScope && (
              <ControlNoticeTip
                title="全平台模板配置说明"
                content={`此处配置的${topTab}模板用于各机构初始化，并可供机构在新增模板时通过「使用全局标准模板」选用。机构侧模板均为本机构自有，可自行编辑、启停与删除。`}
              />
            )}
          </div>
          <div className="flex items-center gap-3">
            {titleExtra}
            <button
              type="button"
              onClick={() => handleOpenDesigner('add')}
              className="px-3.5 py-1.5 bg-[#1E5ABB] hover:bg-[#134092] text-white text-xs font-bold rounded shadow-2xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title={isActivationMode ? '新增激活模板' : '新增报送模板'}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增</span>
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 工作台：全局仅模板目录+预览；机构端另含「其他业务配置」三栏 */}
      {/* ================================================================= */}
      <div
        ref={workbenchRef}
        className={`bg-white rounded-xl border border-gray-200/80 shadow-2xs flex flex-col lg:flex-row min-h-[760px] overflow-hidden ${
          resizingSide ? 'select-none' : ''
        }`}
      >
        <style>{`
          @media (min-width: 1024px) {
            .tpl-board-col-left { width: ${leftColWidth}px !important; max-width: ${leftColWidth}px !important; }
            ${
              isGlobalScope
                ? ''
                : `.tpl-board-col-right { width: ${rightColWidth}px !important; max-width: ${rightColWidth}px !important; }`
            }
          }
        `}</style>

        {/* ================================================================= */}
        {/* COLUMN 1: 模板目录 (Left Column, ~260px) */}
        {/* ================================================================= */}
        <div className="tpl-board-col-left w-full shrink-0 border-b lg:border-b-0 flex flex-col bg-white">
          {/* Header */}
          <div className="h-[52px] px-3.5 border-b border-gray-200/80 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#1890ff]" />
              <span className="text-xs font-bold text-gray-800">模板目录</span>
              <span className="w-4.5 h-4.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium flex items-center justify-center border border-gray-200">
                {visibleTemplates.length}
              </span>
            </div>
            {titleMode === 'hidden' && (
              <button
                type="button"
                onClick={() => handleOpenDesigner('add')}
                className="w-6 h-6 rounded-md flex items-center justify-center text-[#1890ff] hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-colors cursor-pointer"
                title={isActivationMode ? '新增激活模板' : '新增报送模板'}
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="px-2.5 pt-2.5 shrink-0 bg-white">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={templateSearchKeyword}
                onChange={e => {
                  setTemplateSearchKeyword(e.target.value);
                }}
                placeholder="搜索模板名称或描述"
                aria-label="搜索模板名称或描述"
                className="w-full pl-8 pr-8 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-[#1890ff] rounded-lg text-[11px] text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1890ff]/10 transition-all"
              />
              {templateSearchKeyword && (
                <button
                  type="button"
                  onClick={() => {
                    setTemplateSearchKeyword('');
                  }}
                  aria-label="清空模板搜索"
                  title="清空搜索"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Template Cards List */}
          <div className="p-2.5 space-y-2.5 flex-1 overflow-y-auto bg-white">
            {templateListEmpty && (
              <div className="py-10 text-center text-[11px] text-gray-400 border border-dashed border-gray-200 rounded-xl">
                {hasTemplateKeyword ? '未找到匹配模板' : `暂无${topTab}模板`}
              </div>
            )}
            {visibleTemplates.map(tpl => {
              const isSelected = activeTemplate?.id === tpl.id;
              const isEnabled = tpl.status === '启用';
              const canDelete = true;

              return (
                <div
                  key={tpl.id}
                  onClick={() => handleSelectTemplate(tpl.id)}
                  className={`rounded-xl border p-3 space-y-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#1890ff] bg-blue-50/20 shadow-xs'
                      : 'border-gray-200/90 hover:border-blue-200 bg-white'
                  }`}
                >
                  {/* Row 1: Title & Status Switch */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="min-w-0 text-xs font-bold text-gray-900 truncate" title={tpl.name}>
                        {tpl.name}
                      </span>
                      {!isGlobalScope && tpl.templateType === '报送' && tpl.isQuickReportTemplate && (
                        <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                          <Zap className="w-2.5 h-2.5" />
                          快捷上报
                        </span>
                      )}
                    </div>

                    {/* Enable Toggle Switch */}
                    <button
                      type="button"
                      onClick={e => handleToggleTemplateStatus(tpl.id, e)}
                      className={`flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap pl-2 pr-1 py-0.5 rounded-full border transition-colors ${
                        isEnabled ? 'bg-emerald-50 border-emerald-200' : 'bg-gray-50 border-gray-200'
                      }`}
                      title={isEnabled ? '点击停用' : '点击启用'}
                    >
                      <span className={`text-[11px] font-bold ${isEnabled ? 'text-emerald-700' : 'text-gray-500'}`}>
                        {isEnabled ? '启用' : '停用'}
                      </span>
                      <div
                        className={`w-7 h-4 flex items-center rounded-full p-0.5 transition-colors ${
                          isEnabled ? 'bg-emerald-500 justify-end' : 'bg-gray-300 justify-start'
                        }`}
                      >
                        <div className="w-3 h-3 bg-white rounded-full shadow-2xs" />
                      </div>
                    </button>
                  </div>

                  {/* Row 2: Update Time */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] text-gray-400 font-mono">
                      {tpl.updateTime}
                    </span>
                  </div>

                  {/* Row 3: Description */}
                  <div>
                    <p className="text-[11px] text-gray-500 line-clamp-1 leading-relaxed" title={tpl.description}>
                      {tpl.description || '暂无描述信息'}
                    </p>
                  </div>

                  {/* Row 4: Footer Actions */}
                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                    {isSelected ? (
                      <span className="text-[#1890ff] text-[11px] font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1890ff]" />
                        <span>正在预览</span>
                      </span>
                    ) : (
                      <span className="text-gray-400 text-[11px] hover:text-gray-600 transition-colors">
                        点击预览
                      </span>
                    )}

                    <div className="flex items-center gap-2 text-gray-500">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleOpenDesigner('edit', tpl);
                        }}
                        className="hover:text-[#1890ff] flex items-center gap-0.5 text-[11px] cursor-pointer"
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
                            setMoreMenuId(moreMenuId === tpl.id ? null : tpl.id);
                          }}
                          className={`p-0.5 rounded hover:text-[#1890ff] hover:bg-blue-50 cursor-pointer ${moreMenuId === tpl.id ? 'text-[#1890ff] bg-blue-50' : ''}`}
                          title="更多操作"
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </button>
                        {moreMenuId === tpl.id && (
                          <div
                            className="absolute right-0 top-full mt-1 z-20 w-32 py-1 bg-white rounded-lg border border-gray-200 shadow-lg text-[11px]"
                            onClick={e => e.stopPropagation()}
                          >
                            {!isGlobalScope && tpl.templateType === '报送' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  setMoreMenuId(null);
                                  void handleToggleQuickReportTemplate(tpl, e);
                                }}
                                className="w-full flex items-center gap-1.5 px-3 py-1.5 text-gray-700 hover:bg-gray-50 cursor-pointer"
                              >
                                <Zap className="w-3 h-3 text-sky-600" />
                                {tpl.isQuickReportTemplate ? '取消快捷上报' : '设为快捷上报模板'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={e => {
                                setMoreMenuId(null);
                                handleCopyTemplate(tpl, e);
                              }}
                              className="w-full flex items-center gap-1.5 px-3 py-1.5 text-gray-700 hover:bg-gray-50 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              复制为新模板
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={e => {
                                  setMoreMenuId(null);
                                  handleDeleteTemplate(tpl.id, e);
                                }}
                                className="w-full flex items-center gap-1.5 px-3 py-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                删除
                              </button>
                            )}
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

        {/* ================================================================= */}
        {/* COLUMN 2: 移动端填报实时模拟 (Center Column, flex-1) */}
        {/* ================================================================= */}
        <div className="flex-1 min-w-0 flex flex-col bg-white lg:min-w-[320px]">
          {templateListEmpty || !activeTemplate ? (
            renderTemplatePanelEmpty()
          ) : (
            <>
          {/* Top Info Header */}
          <div className="h-[52px] px-4 border-b border-gray-200/80 flex items-center justify-between shrink-0 bg-white gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-xs font-bold text-gray-800 truncate">
                当前预览: {activeTemplate.name}
              </span>
              <span
                className={`px-1.5 py-0.2 text-[10px] font-bold rounded border shrink-0 ${
                  activeTemplate.status === '启用'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-gray-100 text-gray-500 border-gray-200'
                }`}
              >
                {activeTemplate.status}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenDesigner('edit', activeTemplate)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1890ff] hover:bg-blue-600 text-white rounded-lg text-xs font-medium shadow-2xs transition-colors cursor-pointer shrink-0"
                title="编辑当前模板"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>编辑</span>
              </button>
            </div>
          </div>

          {/* Center Body: Preview Area */}
          <div className="p-4 flex-1 flex flex-col bg-[#F8FAFC]/60 overflow-y-auto">
            {/* Sub-header */}
            <div className="flex items-center justify-between text-xs text-gray-500 mb-3 shrink-0">
              <div className="flex items-center gap-2 font-bold text-gray-700">
                {previewDevice === 'pc' ? (
                  <Monitor className="w-3.5 h-3.5 text-[#1890ff]" />
                ) : (
                  <Smartphone className="w-3.5 h-3.5 text-[#1890ff]" />
                )}
                <span>{previewDevice === 'pc' ? 'PC 端填报实时模拟' : '移动端填报实时模拟'}</span>
                {renderPreviewDeviceToggle()}
              </div>
              <span className="text-[11px] text-gray-400">
                共 {activeTemplate.fields.length} 个表单项 · 可直接体验输入
              </span>
            </div>

            {/* Phone Mockup in Center */}
            <div className="flex-1 flex items-start justify-center pb-2">
              {renderPhoneSimulator(
                activeTemplate.fields,
                isActivationMode ? '账号激活' : activeTemplate.name || '快速上报',
                isActivationMode
              )}
            </div>
          </div>
            </>
          )}
        </div>

        {/* 全局业务配置不展示「其他业务配置」及模板打分/流程关联 */}
        {!isGlobalScope && (
          <>
        {/* Resize handle: center | right */}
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

        {/* ================================================================= */}
        {/* COLUMN 3: 其他业务配置 (Right Column, ~310px) */}
        {/* ================================================================= */}
        <div className="tpl-board-col-right w-full shrink-0 border-t lg:border-t-0 flex flex-col bg-white">
          {templateListEmpty || !activeTemplate ? (
            renderTemplatePanelEmpty()
          ) : (
            <>
          {/* Header */}
          <div className="h-[52px] px-4 border-b border-gray-200/80 flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
              <span className="material-symbols-outlined text-[#1890ff] text-[18px]">
                tune
              </span>
              <span>其他业务配置</span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Revert / Undo Changes Button - Display only when changes exist */}
              {isOtherConfigDirty && (
                <button
                  type="button"
                  onClick={handleUndoOtherConfig}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 cursor-pointer transition-colors flex items-center justify-center"
                  title="一键撤回未保存的更改"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Dynamic Save Configuration Button：报送模板两项未齐时置灰，齐选后按脏状态点亮 */}
              <button
                type="button"
                onClick={handleSaveOtherConfig}
                disabled={isOtherConfigSaveDisabled}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isOtherConfigSaveDisabled
                    ? 'border border-gray-100 bg-gray-100 text-gray-400 cursor-not-allowed'
                    : canHighlightOtherConfigSave
                      ? 'bg-[#1890ff] hover:bg-blue-600 text-white shadow-2xs cursor-pointer'
                      : 'border border-gray-200 hover:bg-gray-50 text-gray-600 bg-white cursor-pointer'
                }`}
                title={
                  isOtherConfigSaveDisabled
                    ? '请关联规则打分和审核流程'
                    : canHighlightOtherConfigSave
                      ? '配置已修改，点击保存生效'
                      : '配置已是最新状态'
                }
              >
                <Save
                  className={`w-3.5 h-3.5 ${
                    canHighlightOtherConfigSave ? 'text-white' : 'text-gray-400'
                  }`}
                />
                <span>保存配置</span>
              </button>
            </div>
          </div>

          {/* Right Body */}
          <div className="p-4 flex-1 overflow-y-auto space-y-4 bg-white">
            {!isActivationMode && (() => {
              const selectedFlow = auditFlows.find(
                f => f.id === currentAuditFlowId || f.name === currentAuditFlowId
              );
              const selectedScoreRule = scoringRules.find(r => r.id === currentScoreRuleId);
              const hasScoreLinked = Boolean(selectedScoreRule);
              const hasFlowLinked = Boolean(selectedFlow);
              const associationGuide =
                !hasScoreLinked && !hasFlowLinked
                  ? {
                      text: '请关联规则打分和审核流程',
                      nextTab: null as 'score' | 'flow' | null
                    }
                  : hasScoreLinked && !hasFlowLinked
                    ? {
                        text: '请关联「审核流程」',
                        nextTab: 'flow' as const
                      }
                    : !hasScoreLinked && hasFlowLinked
                      ? {
                          text: '请关联「规则打分」',
                          nextTab: 'score' as const
                        }
                      : null;

              const associationGuideTip = associationGuide ? (
                associationGuide.nextTab && rightSubTab !== associationGuide.nextTab ? (
                  <button
                    type="button"
                    onClick={() => setRightSubTab(associationGuide.nextTab!)}
                    className="w-full text-left rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800 hover:bg-amber-100/80 cursor-pointer inline-flex items-center justify-between gap-2"
                  >
                    <span>{associationGuide.text}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                  </button>
                ) : (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                    <p className="text-[11px] leading-relaxed text-amber-800">
                      {associationGuide.text}
                    </p>
                  </div>
                )
              ) : null;

              return (
                <div className="space-y-3.5">
                  {/* Segmented Sub-Tabs (Consistent Font Size) */}
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#f0f2f5] rounded-xl border border-gray-200/50">
                    <button
                      type="button"
                      onClick={() => setRightSubTab('score')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                        rightSubTab === 'score'
                          ? 'bg-white text-gray-800 font-semibold shadow-2xs'
                          : 'text-gray-500 hover:text-gray-700 font-medium'
                      }`}
                    >
                      <Award className={`w-3.5 h-3.5 ${rightSubTab === 'score' ? 'text-gray-700' : 'text-gray-400'}`} />
                      <span>规则打分</span>
                      {hasScoreLinked ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" title="待关联" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setRightSubTab('flow')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                        rightSubTab === 'flow'
                          ? 'bg-white text-[#873bf5] font-semibold shadow-2xs'
                          : 'text-gray-500 hover:text-gray-700 font-medium'
                      }`}
                    >
                      <GitBranch className={`w-3.5 h-3.5 ${rightSubTab === 'flow' ? 'text-[#873bf5]' : 'text-gray-400'}`} />
                      <span>审核流程</span>
                      {hasFlowLinked ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" title="待关联" />
                      )}
                    </button>
                  </div>

                  {/* Tab 1: 规则打分 Content */}
                  {rightSubTab === 'score' && (
                    <div className="space-y-3">
                      {/* Select Rule */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-medium text-gray-700">关联打分规则</label>
                          <button
                            type="button"
                            onClick={handleManageScoringRules}
                            className="shrink-0 inline-flex items-center gap-0.5 rounded-md border border-blue-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#1E5ABB] hover:bg-blue-50 hover:border-blue-300 transition-colors cursor-pointer"
                            title="新增打分规则"
                          >
                            <Plus className="w-3 h-3" />
                            <span>新增</span>
                          </button>
                        </div>
                        <div className="relative">
                          <select
                            value={selectedScoreRule?.id || ''}
                            onChange={(e) => handleSelectScoreRule(e.target.value)}
                            className="w-full appearance-none px-3 py-1.5 bg-white border border-gray-200 hover:border-gray-300 focus:border-[#1890ff] rounded-lg text-xs font-medium text-gray-800 pr-8 focus:outline-none transition-colors cursor-pointer shadow-2xs"
                          >
                            <option value="" disabled>
                              请选择打分规则
                            </option>
                            {scoringRules.map((rule) => (
                              <option key={rule.id} value={rule.id}>
                                {rule.name} ({rule.maxScore}分)
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>

                      {/* Rule Card Box */}
                      {selectedScoreRule ? (
                      <div className="border border-amber-200/90 rounded-xl p-3.5 bg-amber-50/30 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-900">
                            {selectedScoreRule.name}
                          </span>
                          <span className="text-xs font-bold text-amber-600">
                            满分 {selectedScoreRule.maxScore} 分
                          </span>
                        </div>

                        {/* Score Breakdown Standard Badges */}
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-medium text-gray-500">分级得分标准</div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {selectedScoreRule.grades.map((g, idx) => (
                              <div
                                key={idx}
                                className="px-2 py-1 bg-amber-50 text-amber-900 border border-amber-200/90 rounded text-[11px] font-medium text-center truncate"
                              >
                                {g.name}：{g.score}分
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* 打分时机 */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs text-gray-600 font-medium">打分时机</span>
                          <div className="inline-flex">
                            <button
                              type="button"
                              onClick={() => handleSelectScoreTiming('终审打分')}
                              className="px-2.5 py-1 text-[11px] rounded transition-colors cursor-pointer bg-amber-50 text-amber-800 font-bold border border-amber-200"
                            >
                              终审打分
                            </button>
                          </div>
                        </div>
                      </div>
                      ) : null}

                      {associationGuideTip}
                    </div>
                  )}

                  {/* Tab 2: 审核流程 Content (Consistent Font Size) */}
                  {rightSubTab === 'flow' && (
                    <div className="space-y-3.5">
                      {/* 关联审核流程 Dropdown */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-xs font-medium text-gray-700">关联审核流程</label>
                          <button
                            type="button"
                            onClick={handleManageWorkflowModel}
                            className="shrink-0 inline-flex items-center gap-0.5 rounded-md border border-blue-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#1E5ABB] hover:bg-blue-50 hover:border-blue-300 transition-colors cursor-pointer"
                            title="新增审核流程"
                          >
                            <Plus className="w-3 h-3" />
                            <span>新增</span>
                          </button>
                        </div>
                        <div className="relative">
                          <select
                            value={selectedFlow?.id || ''}
                            onChange={(e) => handleSelectAuditFlow(e.target.value)}
                            className="w-full appearance-none px-3 py-1.5 bg-white border border-gray-200 hover:border-gray-300 focus:border-[#873bf5] rounded-lg text-xs font-medium text-gray-800 pr-8 focus:outline-none transition-colors cursor-pointer shadow-2xs"
                          >
                            <option value="" disabled>
                              请选择审核流程
                            </option>
                            {auditFlows.map((flow) => (
                              <option key={flow.id} value={flow.id}>
                                {flow.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>

                      {selectedFlow ? (
                      <div className="border border-[#f0e6ff] rounded-xl p-3 bg-[#fbf9fe] space-y-2">
                        {/* Header */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-medium text-gray-400">
                            审批节点链路
                          </div>
                        </div>

                        {/* Nodes List */}
                        <div className="space-y-1.5">
                          {selectedFlow.nodes.map((node) => (
                            <div
                              key={node.order}
                              className="bg-white rounded-lg border border-[#efe7fa] px-2.5 py-2 shadow-2xs space-y-1"
                            >
                              <div className="flex items-start gap-1.5 min-w-0">
                                <span className="w-4 h-4 mt-px rounded-full bg-[#873bf5] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                                  {node.order}
                                </span>
                                <span className="font-semibold text-xs text-gray-800 leading-snug break-all">
                                  {node.name}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 pl-5.5 flex-wrap">
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#fbf7ff] text-[#873bf5] border border-[#f0e4ff] text-[10px] font-medium whitespace-nowrap">
                                  <User className="w-2.5 h-2.5 text-[#873bf5]" />
                                  <span>{node.role}</span>
                                </span>

                                <span className="inline-flex items-center gap-0.5 text-[10px] text-gray-400 font-normal whitespace-nowrap">
                                  <Clock className="w-2.5 h-2.5 text-gray-400 stroke-[1.75]" />
                                  <span>{node.duration}</span>
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Card Footer: 兜底 & 适用范围 */}
                        <div className="pt-2 mt-2 border-t border-[#f5ecff] flex items-center justify-between text-[11px] text-gray-400 font-normal">
                          <span>{selectedFlow.fallbackText}</span>
                          <span>{selectedFlow.applyScopeText}</span>
                        </div>
                      </div>
                      ) : null}

                      {associationGuideTip}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* FOR 激活模板 (Screenshot 2: 实名核验开关 & 适配注册角色) */}
            {isActivationMode && (
              <div className="space-y-5">
                {/* Section 1: 实名核验开关 */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
                      <Shield className="w-3.5 h-3.5 text-[#1890ff]" />
                      <span>实名核验开关</span>
                    </div>
                    <span className="text-[11px] text-gray-400">
                      已开启{' '}
                      {
                        [
                          currentVerificationOptions.phoneVerify,
                          currentVerificationOptions.idCardVerify,
                          currentVerificationOptions.bankCardVerify
                        ].filter(Boolean).length
                      }
                      /3 项
                    </span>
                  </div>

                  {/* Verification Item 1: Phone */}
                  <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-200/80 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#1890ff] flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-gray-800">手机号码验证</div>
                        <div className="text-[11px] text-gray-500 truncate">
                          填写并校验 11 位有效手机号码
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleVerificationOption('phoneVerify')}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        currentVerificationOptions.phoneVerify
                          ? 'bg-[#1890ff] justify-end'
                          : 'bg-gray-300 justify-start'
                      }`}
                    >
                      <div className="w-4 h-4 bg-white rounded-full shadow-2xs" />
                    </button>
                  </div>

                  {/* Verification Item 2: ID Card */}
                  <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-200/80 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#1890ff] flex items-center justify-center shrink-0">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-gray-800">身份证号码验证</div>
                        <div className="text-[11px] text-gray-500 truncate">
                          核验 18 位身份证号码与校验位
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleVerificationOption('idCardVerify')}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        currentVerificationOptions.idCardVerify
                          ? 'bg-[#1890ff] justify-end'
                          : 'bg-gray-300 justify-start'
                      }`}
                    >
                      <div className="w-4 h-4 bg-white rounded-full shadow-2xs" />
                    </button>
                  </div>

                  {/* Verification Item 3: Bank Card */}
                  <div className="p-3 bg-gray-50/80 rounded-xl border border-gray-200/80 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center shrink-0">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-gray-800">银行卡号验证</div>
                        <div className="text-[11px] text-gray-500 truncate">
                          校验银联 16-19 位卡号 (用于补贴结算)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleVerificationOption('bankCardVerify')}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        currentVerificationOptions.bankCardVerify
                          ? 'bg-[#1890ff] justify-end'
                          : 'bg-gray-300 justify-start'
                      }`}
                    >
                      <div className="w-4 h-4 bg-white rounded-full shadow-2xs" />
                    </button>
                  </div>
                </div>

                {/* Section 2: 适配注册角色 */}
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
                      <UserCheck className="w-3.5 h-3.5 text-[#1890ff]" />
                      <span>适配注册角色</span>
                    </div>
                    <span className="text-[11px] text-gray-400">
                      已选 {currentAdaptedRoles.length} 个
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Role 1: 上报员 */}
                    <div
                      onClick={() => handleToggleAdaptedRole('上报员')}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                        currentAdaptedRoles.includes('上报员')
                          ? 'bg-purple-50/40 border-purple-200'
                          : 'bg-gray-50/50 border-gray-200'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-purple-900">上报员</div>
                        <div className="text-[10px] text-gray-400">填报岗</div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center ${
                          currentAdaptedRoles.includes('上报员')
                            ? 'bg-[#873bf5] text-white'
                            : 'border border-gray-300'
                        }`}
                      >
                        {currentAdaptedRoles.includes('上报员') && (
                          <Check className="w-3 h-3" />
                        )}
                      </div>
                    </div>

                    {/* Role 2: 审核员 */}
                    <div
                      onClick={() => handleToggleAdaptedRole('审核员')}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                        currentAdaptedRoles.includes('审核员')
                          ? 'bg-purple-50/40 border-purple-200'
                          : 'bg-gray-50/50 border-gray-200'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-purple-900">审核员</div>
                        <div className="text-[10px] text-gray-400">审核岗</div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center ${
                          currentAdaptedRoles.includes('审核员')
                            ? 'bg-[#873bf5] text-white'
                            : 'border border-gray-300'
                        }`}
                      >
                        {currentAdaptedRoles.includes('审核员') && (
                          <Check className="w-3 h-3" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer notice */}
                <div className="pt-2 text-[11px] text-gray-400 flex items-start gap-1.5 leading-relaxed">
                  <Info className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                  <span>配置直接生效于新人员实名核验与角色注册。</span>
                </div>
              </div>
            )}
          </div>
            </>
          )}
        </div>
          </>
        )}
      </div>
    </div>
  );
};
