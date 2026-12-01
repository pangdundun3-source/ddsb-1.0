import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Save,
  RotateCcw,
  Check,
  CheckCircle2,
  Award,
  GitFork,
  ArrowRight,
  Clock,
  UserCheck,
  Smartphone,
  ShieldCheck,
  CreditCard,
  Users,
  Info,
  Plus
} from 'lucide-react';

export interface TemplateOtherConfigData {
  relatedScoreRuleId?: string;
  scoreTiming?: 'first_audit' | 'final_audit';
  syncToPerformance?: boolean;
  relatedFlowId?: string;
  verifyPhone?: boolean;
  verifyIdCard?: boolean;
  verifyBankCard?: boolean;
  adaptedRoles?: string[];
  [key: string]: any;
}

interface ScoreLevelItem {
  id: string;
  levelName: string;
  score: number;
  description?: string;
  isDefault?: boolean;
}

export interface ScoreRuleItem {
  id: string;
  name: string;
  totalScore?: number;
  levelCount?: number;
  status?: string;
  description?: string;
  scoreLevels?: ScoreLevelItem[];
  relatedTemplateId?: string;
  relatedTemplateName?: string;
}

export interface AuditNodeItem {
  id: string;
  nodeName: string;
  approverRole: string;
  timeLimitMinutes?: number;
  assigneeSource?: string;
  rejectStrategy?: string;
}

export interface AuditFlowItem {
  id: string;
  name: string;
  status?: string;
  description?: string;
  flowDepth?: number;
  orgApplyMode?: string;
  ownerMissingStrategy?: string;
  ownerMissingFallbackRole?: string;
  auditNodes?: AuditNodeItem[];
  relatedTemplateId?: string;
  relatedTemplateName?: string;
  /** 与 MT / BusinessConfig 审核模式对齐；模式一/二为 VIP */
  auditFlowMode?: 'step_by_step' | 'max_n_steps' | 'direct_headquarters' | string;
}

interface TemplateOtherConfigPanelProps {
  template: {
    id: string;
    name: string;
    description?: string;
    status: '启用' | '停用';
    templateType?: '报送' | '激活';
    isDefault?: boolean;
    updateTime?: string;
    relatedScoreRuleId?: string;
    scoreTiming?: 'first_audit' | 'final_audit';
    syncToPerformance?: boolean;
    relatedFlowId?: string;
    verifyPhone?: boolean;
    verifyIdCard?: boolean;
    verifyBankCard?: boolean;
    adaptedRoles?: string[];
    fields?: any[];
    [key: string]: any;
  };
  scoreRules?: ScoreRuleItem[];
  auditFlows?: AuditFlowItem[];
  /** 返回 false 表示保存被拦截，面板保持未保存态 */
  onSave: (
    updatedConfig: Partial<TemplateOtherConfigData>
  ) => boolean | void | Promise<boolean | void>;
  onNavigateToModule?: (moduleId: string) => void;
}

const DEFAULT_SCORE_RULES: ScoreRuleItem[] = [
  {
    id: '201',
    name: '标准五级百分制打分规则组',
    totalScore: 100,
    levelCount: 5,
    scoreLevels: [
      { id: 'sl_1', levelName: '一等', score: 100 },
      { id: 'sl_2', levelName: '二等', score: 90 },
      { id: 'sl_3', levelName: '三等', score: 80, isDefault: true },
      { id: 'sl_4', levelName: '四等', score: 70 },
      { id: 'sl_5', levelName: '五等', score: 60 }
    ]
  },
  {
    id: '202',
    name: '精简三级考核打分规则组',
    totalScore: 10,
    levelCount: 3,
    scoreLevels: [
      { id: 'sl_201', levelName: '一级', score: 10 },
      { id: 'sl_202', levelName: '二级', score: 8 },
      { id: 'sl_203', levelName: '三级', score: 6 }
    ]
  },
  {
    id: '203',
    name: '四级专项引导打分组',
    totalScore: 50,
    levelCount: 4,
    scoreLevels: [
      { id: 'sl_301', levelName: 'A级', score: 50 },
      { id: 'sl_302', levelName: 'B级', score: 40 },
      { id: 'sl_303', levelName: 'C级', score: 30 },
      { id: 'sl_304', levelName: 'D级', score: 20 }
    ]
  }
];

const DEFAULT_AUDIT_FLOWS: AuditFlowItem[] = [
  {
    id: '601',
    name: '标准二级复核流程',
    flowDepth: 2,
    ownerMissingStrategy: 'fallback_role',
    ownerMissingFallbackRole: '机构管理员',
    auditNodes: [
      { id: 'an1', nodeName: '一级基础初审', approverRole: '初审员', timeLimitMinutes: 15 },
      { id: 'an2', nodeName: '二级研判复核', approverRole: '归属机构负责人', timeLimitMinutes: 30 }
    ]
  },
  {
    id: '602',
    name: '突发事件三级特快签发流程',
    flowDepth: 3,
    ownerMissingStrategy: 'block_submit',
    auditNodes: [
      { id: 'an201', nodeName: '初审快速响应', approverRole: '值班员', timeLimitMinutes: 10 },
      { id: 'an202', nodeName: '专报会商审核', approverRole: '舆情专员', timeLimitMinutes: 20 },
      { id: 'an203', nodeName: '指挥中心签发', approverRole: '归属机构负责人', timeLimitMinutes: 30 }
    ]
  },
  {
    id: '603',
    name: '一级极速直审归档通道',
    flowDepth: 1,
    ownerMissingStrategy: 'skip_to_next',
    auditNodes: [
      { id: 'an301', nodeName: '直审归档岗', approverRole: '指定审核员', timeLimitMinutes: 5 }
    ]
  }
];

const AVAILABLE_ACTIVATION_ROLES = [
  {
    id: '上报员',
    name: '上报员',
    description: '负责基层信息、舆情线索、专项数据等一线填报与提报',
    color: 'blue'
  },
  {
    id: '审核员',
    name: '审核员',
    description: '负责信息初审研判、逐级复核与终审评分流转',
    color: 'purple'
  }
];

export const TemplateOtherConfigPanel: React.FC<TemplateOtherConfigPanelProps> = ({
  template,
  scoreRules = DEFAULT_SCORE_RULES,
  auditFlows = DEFAULT_AUDIT_FLOWS,
  onSave,
  onNavigateToModule
}) => {
  const isActivationTemplate = template.templateType === '激活';

  // 只展示启用中的打分规则 / 审核流程（停用项不出现在下拉）
  const enabledScoreRules = scoreRules.filter((item) => !item.status || item.status === '启用');
  const enabledAuditFlows = auditFlows.filter((item) => !item.status || item.status === '启用');

  // 1. Report template state (Score rules & Audit flows) — 与 MT 一致：未关联时空选，须两项都关联后才可保存
  const [activeTab, setActiveTab] = useState<'score' | 'flow'>('score');

  const pickAvailableId = (preferred: string | undefined, options: { id: string }[]) => {
    if (preferred && preferred !== 'none' && options.some((item) => item.id === preferred)) {
      return preferred;
    }
    return '';
  };

  const initialScoreRuleId = pickAvailableId(template.relatedScoreRuleId, enabledScoreRules);
  const initialFlowId = pickAvailableId(template.relatedFlowId, enabledAuditFlows);

  const [selectedScoreRuleId, setSelectedScoreRuleId] = useState<string>(initialScoreRuleId);
  const [scoreTiming, setScoreTiming] = useState<'first_audit' | 'final_audit'>(
    template.scoreTiming || 'final_audit'
  );
  const [syncToPerformance, setSyncToPerformance] = useState<boolean>(
    template.syncToPerformance ?? true
  );
  const [selectedFlowId, setSelectedFlowId] = useState<string>(initialFlowId);

  // 2. Activation template state (Verification switches & Role adaptation)
  const [verifyPhone, setVerifyPhone] = useState<boolean>(template.verifyPhone ?? true);
  const [verifyIdCard, setVerifyIdCard] = useState<boolean>(template.verifyIdCard ?? true);
  const [verifyBankCard, setVerifyBankCard] = useState<boolean>(template.verifyBankCard ?? false);
  const [adaptedRoles, setAdaptedRoles] = useState<string[]>(
    template.adaptedRoles && template.adaptedRoles.length > 0
      ? template.adaptedRoles
      : ['上报员', '审核员']
  );

  const [isDirty, setIsDirty] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setSelectedScoreRuleId(pickAvailableId(template.relatedScoreRuleId, enabledScoreRules));
    setScoreTiming(template.scoreTiming || 'final_audit');
    setSyncToPerformance(template.syncToPerformance ?? true);
    setSelectedFlowId(pickAvailableId(template.relatedFlowId, enabledAuditFlows));

    // Activation template values
    setVerifyPhone(template.verifyPhone ?? true);
    setVerifyIdCard(template.verifyIdCard ?? true);
    setVerifyBankCard(template.verifyBankCard ?? false);
    setAdaptedRoles(
      template.adaptedRoles && template.adaptedRoles.length > 0
        ? template.adaptedRoles
        : ['上报员', '审核员']
    );

    setIsDirty(false);
    setSavedSuccess(false);
  }, [
    template.id,
    template.templateType,
    template.relatedScoreRuleId,
    template.relatedFlowId,
    template.scoreTiming,
    template.syncToPerformance,
    template.verifyPhone,
    template.verifyIdCard,
    template.verifyBankCard,
    template.adaptedRoles
  ]);

  const activeScoreRule = enabledScoreRules.find((r) => r.id === selectedScoreRuleId);
  const activeFlow = enabledAuditFlows.find((f) => f.id === selectedFlowId);
  const hasScoreLinked = Boolean(activeScoreRule);
  const hasFlowLinked = Boolean(activeFlow);
  const isReportAssociationsReady = hasScoreLinked && hasFlowLinked;
  const isSaveDisabled = !isActivationTemplate && !isReportAssociationsReady;
  const canHighlightSave = isDirty && (isActivationTemplate || isReportAssociationsReady);

  const associationGuide =
    isActivationTemplate
      ? null
      : !hasScoreLinked && !hasFlowLinked
        ? { text: '请关联规则打分和审核流程', nextTab: null as 'score' | 'flow' | null }
        : hasScoreLinked && !hasFlowLinked
          ? { text: '请关联「审核流程」', nextTab: 'flow' as const }
          : !hasScoreLinked && hasFlowLinked
            ? { text: '请关联「规则打分」', nextTab: 'score' as const }
            : null;

  const enabledScoreRuleIds = enabledScoreRules.map((item) => item.id).join(',');
  const enabledAuditFlowIds = enabledAuditFlows.map((item) => item.id).join(',');

  useEffect(() => {
    if (
      selectedScoreRuleId &&
      selectedScoreRuleId !== 'none' &&
      !enabledScoreRules.some((item) => item.id === selectedScoreRuleId)
    ) {
      setSelectedScoreRuleId('');
      setIsDirty(true);
    }
    if (
      selectedFlowId &&
      selectedFlowId !== 'none' &&
      !enabledAuditFlows.some((item) => item.id === selectedFlowId)
    ) {
      setSelectedFlowId('');
      setIsDirty(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在启用列表 ID 变化时校正选中项
  }, [enabledScoreRuleIds, enabledAuditFlowIds]);

  const handleSave = async () => {
    if (!isActivationTemplate && !isReportAssociationsReady) return;
    const result = isActivationTemplate
      ? await onSave({
          verifyPhone,
          verifyIdCard,
          verifyBankCard,
          adaptedRoles
        })
      : await onSave({
          relatedScoreRuleId: selectedScoreRuleId,
          scoreTiming,
          syncToPerformance,
          relatedFlowId: selectedFlowId
        });
    if (result === false) return;
    setIsDirty(false);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleReset = () => {
    if (isActivationTemplate) {
      setVerifyPhone(template.verifyPhone ?? true);
      setVerifyIdCard(template.verifyIdCard ?? true);
      setVerifyBankCard(template.verifyBankCard ?? false);
      setAdaptedRoles(
        template.adaptedRoles && template.adaptedRoles.length > 0
          ? template.adaptedRoles
          : ['上报员', '审核员']
      );
    } else {
      setSelectedScoreRuleId(pickAvailableId(template.relatedScoreRuleId, enabledScoreRules));
      setScoreTiming(template.scoreTiming || 'final_audit');
      setSyncToPerformance(template.syncToPerformance ?? true);
      setSelectedFlowId(pickAvailableId(template.relatedFlowId, enabledAuditFlows));
    }
    setIsDirty(false);
  };

  const handleSelectScoreRule = (value: string) => {
    setSelectedScoreRuleId(value);
    setIsDirty(true);
    setSavedSuccess(false);
  };

  const handleSelectAuditFlow = (value: string) => {
    setSelectedFlowId(value);
    setIsDirty(true);
    setSavedSuccess(false);
  };

  const toggleAdaptedRole = (roleName: string) => {
    setAdaptedRoles(prev => {
      let next: string[];
      if (prev.includes(roleName)) {
        next = prev.filter(r => r !== roleName);
      } else {
        next = [...prev, roleName];
      }
      // Ensure at least one role is retained
      if (next.length === 0) {
        next = [roleName];
      }
      return next;
    });
    setIsDirty(true);
    setSavedSuccess(false);
  };

  return (
    <div className="flex flex-col min-h-0 h-full bg-white">
      {/* 1. Header */}
      <div className="h-12 px-3 bg-gray-50/70 border-b border-gray-200 flex items-center justify-between gap-1.5 shrink-0 whitespace-nowrap">
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <Sliders className="w-3.5 h-3.5 text-[#1E5ABB] shrink-0" />
          <span className="font-bold text-xs text-gray-800 shrink-0 whitespace-nowrap">其他业务配置</span>
        </div>

        <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
          {isDirty && (
            <button
              type="button"
              onClick={handleReset}
              className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded cursor-pointer transition-colors shrink-0"
              title="撤销未保存修改"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaveDisabled}
            title={
              isSaveDisabled
                ? '请关联规则打分和审核流程'
                : canHighlightSave
                  ? '配置已修改，点击保存生效'
                  : '配置已是最新状态'
            }
            className={`px-2.5 py-1 text-xs font-bold rounded flex items-center gap-1 transition-colors shadow-2xs shrink-0 whitespace-nowrap ${
              savedSuccess
                ? 'bg-emerald-600 text-white cursor-pointer'
                : isSaveDisabled
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : canHighlightSave
                    ? 'bg-[#1E5ABB] hover:bg-[#134092] text-white ring-2 ring-[#1E5ABB]/20 cursor-pointer'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer'
            }`}
          >
            {savedSuccess ? (
              <>
                <Check className="w-3 h-3" />
                <span>已保存</span>
              </>
            ) : (
              <>
                <Save className="w-3 h-3" />
                <span>保存配置</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. Activation Template View: Streamlined Verification Switches & Adapted Roles */}
      {isActivationTemplate ? (
        <div className="p-4 overflow-y-auto max-h-[750px] space-y-4 text-xs">
          {/* Section A: Verification Switches (Clean Compact List) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
              <span className="font-bold text-gray-800 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1E5ABB]" />
                实名核验开关
              </span>
              <span className="text-[10px] text-gray-400 font-mono">
                已开启 {[verifyPhone, verifyIdCard, verifyBankCard].filter(Boolean).length}/3 项
              </span>
            </div>

            <div className="space-y-1.5">
              {/* 1. Phone Verification */}
              <div
                onClick={() => {
                  setVerifyPhone(!verifyPhone);
                  setIsDirty(true);
                  setSavedSuccess(false);
                }}
                className={`p-2.5 rounded-lg border flex items-center justify-between transition-all cursor-pointer ${
                  verifyPhone
                    ? 'bg-blue-50/40 border-blue-200'
                    : 'bg-gray-50/50 border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      verifyPhone ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-xs text-gray-900">手机号码验证</div>
                    <div className="text-[11px] text-gray-500">填写并校验 11 位有效手机号码</div>
                  </div>
                </div>

                <div
                  className={`w-8 h-4.5 flex items-center rounded-full p-0.5 transition-colors shrink-0 ${
                    verifyPhone ? 'bg-[#1E5ABB] justify-end' : 'bg-gray-300 justify-start'
                  }`}
                >
                  <div className="w-3.5 h-3.5 bg-white rounded-full shadow-xs" />
                </div>
              </div>

              {/* 2. ID Card Verification */}
              <div
                onClick={() => {
                  setVerifyIdCard(!verifyIdCard);
                  setIsDirty(true);
                  setSavedSuccess(false);
                }}
                className={`p-2.5 rounded-lg border flex items-center justify-between transition-all cursor-pointer ${
                  verifyIdCard
                    ? 'bg-blue-50/40 border-blue-200'
                    : 'bg-gray-50/50 border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      verifyIdCard ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-xs text-gray-900">身份证号码验证</div>
                    <div className="text-[11px] text-gray-500">核验 18 位身份证号码与校验位</div>
                  </div>
                </div>

                <div
                  className={`w-8 h-4.5 flex items-center rounded-full p-0.5 transition-colors shrink-0 ${
                    verifyIdCard ? 'bg-[#1E5ABB] justify-end' : 'bg-gray-300 justify-start'
                  }`}
                >
                  <div className="w-3.5 h-3.5 bg-white rounded-full shadow-xs" />
                </div>
              </div>

              {/* 3. Bank Card Verification */}
              <div
                onClick={() => {
                  setVerifyBankCard(!verifyBankCard);
                  setIsDirty(true);
                  setSavedSuccess(false);
                }}
                className={`p-2.5 rounded-lg border flex items-center justify-between transition-all cursor-pointer ${
                  verifyBankCard
                    ? 'bg-blue-50/40 border-blue-200'
                    : 'bg-gray-50/50 border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      verifyBankCard ? 'bg-amber-100 text-amber-700' : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-xs text-gray-900">银行卡号验证</div>
                    <div className="text-[11px] text-gray-500">校验银联 16-19 位卡号 (用于补贴结算)</div>
                  </div>
                </div>

                <div
                  className={`w-8 h-4.5 flex items-center rounded-full p-0.5 transition-colors shrink-0 ${
                    verifyBankCard ? 'bg-[#1E5ABB] justify-end' : 'bg-gray-300 justify-start'
                  }`}
                >
                  <div className="w-3.5 h-3.5 bg-white rounded-full shadow-xs" />
                </div>
              </div>
            </div>
          </div>

          {/* Section B: Adapted Roles (Clean Pill Badges) */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
              <span className="font-bold text-gray-800 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-purple-600" />
                适配注册角色
              </span>
              <span className="text-[10px] text-gray-400">
                已选 {adaptedRoles.length} 个
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {AVAILABLE_ACTIVATION_ROLES.map(role => {
                const isSelected = adaptedRoles.includes(role.id);
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => toggleAdaptedRole(role.id)}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-purple-50/60 border-purple-200 text-purple-900 font-bold'
                        : 'bg-gray-50/60 border-gray-200 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs">{role.name}</div>
                      <div className="text-[10px] text-gray-400 font-normal">
                        {role.id === '上报员' ? '填报岗' : '审核岗'}
                      </div>
                    </div>
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-purple-600 text-white' : 'border border-gray-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section C: Minimal Note */}
          <div className="pt-2 text-[11px] text-gray-400 leading-normal flex items-start gap-1">
            <Info className="w-3 h-3 text-gray-400 shrink-0 mt-0.5" />
            <span>配置直接生效于新人员实名核验与角色注册。</span>
          </div>
        </div>
      ) : (
        /* 3. Report Template View：与 MT 端其他业务配置对齐 */
        <>
          {/* Horizontal Segment Switcher */}
          <div className="px-4 py-2.5 bg-gray-50/40 border-b border-gray-100 shrink-0">
            <div className="grid grid-cols-2 p-0.5 bg-gray-200/70 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('score')}
                className={`py-1.5 rounded-md flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'score'
                    ? 'bg-white text-amber-700 font-bold shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>规则打分</span>
                {hasScoreLinked ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" title="待关联" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('flow')}
                className={`py-1.5 rounded-md flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'flow'
                    ? 'bg-white text-purple-700 font-bold shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <GitFork className="w-3.5 h-3.5" />
                <span>审核流程</span>
                {hasFlowLinked ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" title="待关联" />
                )}
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="p-4 overflow-y-auto max-h-[750px] text-xs">
            {(() => {
              const associationGuideTip = associationGuide ? (
                associationGuide.nextTab && activeTab !== associationGuide.nextTab ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab(associationGuide.nextTab!)}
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

              return activeTab === 'score' ? (
              /* Tab 1: 规则打分关联 */
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[11px] text-gray-600 font-medium">关联打分规则</label>
                    {onNavigateToModule && (
                      <button
                        type="button"
                        onClick={() => onNavigateToModule('audit_score')}
                        className="shrink-0 inline-flex items-center gap-0.5 rounded-md border border-blue-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#1E5ABB] hover:bg-blue-50 hover:border-blue-300 transition-colors cursor-pointer"
                        title="新增打分规则"
                      >
                        <Plus className="w-3 h-3" />
                        <span>新增</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={selectedScoreRuleId}
                    onChange={e => handleSelectScoreRule(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg bg-white font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="" disabled>
                      请选择打分规则
                    </option>
                    {enabledScoreRules.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} {r.totalScore ? `(${r.totalScore}分)` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {activeScoreRule ? (
                  <div className="p-3 bg-amber-50/30 rounded-lg border border-amber-100 space-y-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-gray-800">{activeScoreRule.name}</span>
                      <span className="font-mono font-bold text-amber-700">
                        满分 {activeScoreRule.totalScore || 100} 分
                      </span>
                    </div>

                    {activeScoreRule.scoreLevels && activeScoreRule.scoreLevels.length > 0 && (
                      <div>
                        <div className="text-[10px] text-gray-400 mb-1.5 font-medium">分级得分标准</div>
                        <div className="flex flex-wrap gap-1.5">
                          {activeScoreRule.scoreLevels.map(sl => (
                            <span
                              key={sl.id}
                              className={`px-2 py-0.5 bg-white rounded text-[11px] text-gray-700 border ${
                                sl.isDefault ? 'border-blue-300' : 'border-amber-200/80'
                              }`}
                            >
                              {sl.levelName}: <strong className="font-mono text-amber-800">{sl.score}分</strong>
                              {sl.isDefault ? <span className="ml-1 text-blue-600 font-bold">默认</span> : null}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-amber-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-600 text-[11px]">打分时机</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (scoreTiming === 'final_audit') return;
                            setScoreTiming('final_audit');
                            setIsDirty(true);
                            setSavedSuccess(false);
                          }}
                          className="px-2 py-0.5 rounded border border-amber-200 bg-amber-100 text-amber-900 font-bold text-[10px] cursor-pointer"
                        >
                          终审打分
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {associationGuideTip}
              </div>
            ) : (
              /* Tab 2: 审核流程关联 */
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[11px] text-gray-600 font-medium">关联审核流程</label>
                    {onNavigateToModule && (
                      <button
                        type="button"
                        onClick={() => onNavigateToModule('audit_flow')}
                        className="shrink-0 inline-flex items-center gap-0.5 rounded-md border border-blue-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#1E5ABB] hover:bg-blue-50 hover:border-blue-300 transition-colors cursor-pointer"
                        title="新增审核流程"
                      >
                        <Plus className="w-3 h-3" />
                        <span>新增</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={selectedFlowId}
                    onChange={e => handleSelectAuditFlow(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg bg-white font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-purple-500 cursor-pointer"
                  >
                    <option value="" disabled>
                      请选择审核流程
                    </option>
                    {enabledAuditFlows.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.flowDepth || f.auditNodes?.length || 1}级)
                      </option>
                    ))}
                  </select>
                </div>

                {activeFlow ? (
                  <div className="p-3 bg-purple-50/30 rounded-lg border border-purple-100 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] text-gray-400 font-medium">审批节点链路</div>
                      {(activeFlow.auditFlowMode === 'step_by_step' ||
                        activeFlow.auditFlowMode === 'max_n_steps' ||
                        (!activeFlow.auditFlowMode &&
                          (activeFlow.name.includes('逐级') || activeFlow.name.includes('最多')))) && (
                        <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded font-bold bg-amber-50 text-amber-700 border border-amber-200 leading-none">
                          VIP
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {activeFlow.auditNodes?.map((node, idx) => (
                        <div
                          key={node.id}
                          className="p-2 bg-white rounded border border-purple-100/90 text-xs space-y-1"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <span className="w-4 h-4 mt-px rounded-full bg-purple-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-medium text-gray-800 leading-snug break-all">{node.nodeName}</span>
                          </div>
                          <div className="flex items-center gap-1.5 pl-6 flex-wrap">
                            <span className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-medium flex items-center gap-0.5">
                              <UserCheck className="w-2.5 h-2.5" />
                              {node.approverRole}
                            </span>
                            {node.timeLimitMinutes && (
                              <span className="text-[10px] text-gray-400 flex items-center gap-0.5">
                                <Clock className="w-2.5 h-2.5" />
                                {node.timeLimitMinutes}m
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-purple-100 flex items-center justify-between text-[10px] text-gray-400">
                      <span>
                        兜底: {activeFlow.ownerMissingStrategy === 'fallback_role' ? `转${activeFlow.ownerMissingFallbackRole || '机构管理员'}` : '直转上级'}
                      </span>
                      <span>全辖机构适用</span>
                    </div>
                  </div>
                ) : null}

                {associationGuideTip}
              </div>
            );
            })()}
          </div>
        </>
      )}
    </div>
  );
};
