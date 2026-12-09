import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { UserProfile, UserRole, SpeedReport, PortalUserKind } from '../types';
import { DetailBottomSheet } from './DetailBottomSheet';
import {
  User,
  QrCode,
  Database,
  Download,
  Calendar,
  Award,
  Clock,
  TrendingUp,
  Filter,
  BarChart2,
  RotateCcw,
  Building2,
  ChevronRight,
  Copy,
  FileText,
  Edit3,
  Smartphone,
  Phone,
  ChevronDown,
  Check,
  X,
  Save,
} from 'lucide-react';

interface ProfileViewProps {
  user: UserProfile;
  onChangeRole: (newRole: UserRole) => void;
  onChangeDepartment?: (newDept: string) => void;
  onUpdateUser?: (patch: Partial<UserProfile>) => void;
  onLogout: () => void;
  onResetDemoData: () => void;
  onExportData: () => void;
  onToast: (msg: string) => void;
  reports: SpeedReport[];
  onActivateReport?: () => void;
  showUserDetail?: boolean;
  onToggleUserDetail?: (show: boolean) => void;
  showActivationDetail?: boolean;
  onToggleActivationDetail?: (show: boolean) => void;
  /** V8 机构用户：不展示报送统计；卡片去组织节点、角色固定「机构审核员」且不折叠 */
  hideReportStats?: boolean;
  isV8OrgUser?: boolean;
  /** 切换履职身份：外部（全功能）/ 内部（仅审核+我的） */
  onChangePortalUserKind?: (kind: PortalUserKind) => void;
}

type TimeFilter = '近7日' | '近30日' | '近90日' | '自定义';

const formatAuditDuration = (minutes: number) => {
  if (minutes <= 0) return '< 1 分钟';
  if (minutes < 60) {
    return `${Math.round(minutes * 10) / 10} 分钟`;
  }
  if (minutes < 1440) {
    return `${Math.round((minutes / 60) * 10) / 10} 小时`;
  }
  return `${Math.round((minutes / 1440) * 10) / 10} 天`;
};

const maskIdCard = (value: string) => {
  const text = value.replace(/\s+/g, '');
  if (text.length <= 8) return '*'.repeat(text.length);
  return `${text.slice(0, 6)}${'*'.repeat(text.length - 10)}${text.slice(-4)}`;
};

const maskBankCard = (value: string) => {
  const digits = value.replace(/\s+/g, '');
  if (digits.length <= 8) return '*'.repeat(digits.length);
  const middleLen = digits.length - 8;
  const fullGroups = Math.floor(middleLen / 4);
  const remainder = middleLen % 4;
  const middleParts = Array.from({ length: fullGroups }, () => '****');
  if (remainder) middleParts.push('*'.repeat(remainder));
  return `${digits.slice(0, 4)} ${middleParts.join(' ')} ${digits.slice(-4)}`.replace(/\s+/g, ' ').trim();
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  onChangeRole,
  onChangeDepartment,
  onUpdateUser,
  onLogout,
  onResetDemoData,
  onExportData,
  onToast,
  reports,
  onActivateReport,
  showUserDetail: externalShowDetail,
  onToggleUserDetail,
  showActivationDetail: externalShowActivationDetail,
  onToggleActivationDetail,
  hideReportStats = false,
  isV8OrgUser = false,
  onChangePortalUserKind,
}) => {
  /** 草稿：点选项只改 UI；点「查询」后写入 applied 才生效 */
  const [draftTimeFilter, setDraftTimeFilter] = useState<TimeFilter>('近7日');
  const [draftCustomStartDate, setDraftCustomStartDate] = useState<string>('2026-08-01');
  const [draftCustomEndDate, setDraftCustomEndDate] = useState<string>('2026-08-13');
  const [appliedTimeFilter, setAppliedTimeFilter] = useState<TimeFilter>('近7日');
  const [appliedCustomStartDate, setAppliedCustomStartDate] = useState<string>('2026-08-01');
  const [appliedCustomEndDate, setAppliedCustomEndDate] = useState<string>('2026-08-13');
  const [internalShowDetail, setInternalShowDetail] = useState<boolean>(false);
  const [internalShowActivationDetail, setInternalShowActivationDetail] = useState<boolean>(false);
  const [isActivationModalOpen, setIsActivationModalOpen] = useState<boolean>(false);
  const [showOrgSwitcher, setShowOrgSwitcher] = useState(false);
  const [showIdentitySwitcher, setShowIdentitySwitcher] = useState(false);
  const [draftPortalKind, setDraftPortalKind] = useState<PortalUserKind>('external');
  const [draftOrg, setDraftOrg] = useState('');

  const orgOptions = Array.from(
    new Set([user.department, ...(user.associatedDepts || [])].filter(Boolean))
  );
  const canSwitchOrg = Boolean(onChangeDepartment) && orgOptions.length > 1;
  const orgNodeLabel = `${user.department}/${
    user.subDepartment && user.subDepartment !== '西坝区网格03' ? user.subDepartment : '西坝区环保局'
  }`;
  /** 展示用身份标签 */
  const roleTags = isV8OrgUser ? ['机构审核员'] : ['网格员', '审核员'];

  const openOrgSwitcher = () => {
    setDraftOrg(user.department);
    setShowOrgSwitcher(true);
  };

  const handleConfirmOrg = () => {
    if (!onChangeDepartment || !draftOrg || draftOrg === user.department) {
      setShowOrgSwitcher(false);
      return;
    }
    onChangeDepartment(draftOrg);
    setShowOrgSwitcher(false);
    onToast(`已切换至「${draftOrg}」`);
  };

  /** 履职身份：角色名 + 内外类型 + 能力说明 */
  const identityOptions: {
    kind: PortalUserKind;
    title: string;
    scopeTag: '外部' | '内部';
    summary: string;
  }[] = [
    {
      kind: 'external',
      title: '网格员',
      scopeTag: '外部',
      summary: '可报送、审核，并查看「我的」',
    },
    {
      kind: 'v8_org',
      title: '机构审核员',
      scopeTag: '内部',
      summary: '仅可审核，并查看「我的」',
    },
  ];
  const currentPortalKind: PortalUserKind = isV8OrgUser ? 'v8_org' : 'external';
  const currentIdentity =
    identityOptions.find((item) => item.kind === currentPortalKind) || identityOptions[0];

  const openIdentitySwitcher = () => {
    setDraftPortalKind(currentPortalKind);
    setShowIdentitySwitcher(true);
  };

  const handleConfirmPortalKind = () => {
    if (!onChangePortalUserKind || draftPortalKind === currentPortalKind) {
      setShowIdentitySwitcher(false);
      return;
    }
    setShowIdentitySwitcher(false);
    onChangePortalUserKind(draftPortalKind);
  };

  const [activationData, setActivationData] = useState({
    phone: user.phone || '13892108888',
    idCard: '420106199208151234',
    bankCard: '6222 0214 0200 8888 912',
    bankName: '中国工商银行台中西坝支行',
  });

  const [editForm, setEditForm] = useState({ ...activationData });
  const [isProfileEditing, setIsProfileEditing] = useState<boolean>(false);
  const [showPhoneVerifyModal, setShowPhoneVerifyModal] = useState<boolean>(false);
  const [phoneVerifyCode, setPhoneVerifyCode] = useState<string>('');
  const [phoneVerifyInput, setPhoneVerifyInput] = useState<string>('');
  const [phoneVerifyCountdown, setPhoneVerifyCountdown] = useState<number>(0);
  const [phoneChangeInput, setPhoneChangeInput] = useState<string>('');
  const [pendingPhoneChange, setPendingPhoneChange] = useState<string | null>(null);
  const [profileEditForm, setProfileEditForm] = useState({
    account: user.account,
    name: user.name,
    phone: user.phone,
    idCard: activationData.idCard,
    bankCard: activationData.bankCard,
    bankName: activationData.bankName,
  });

  const isDetailActive = externalShowDetail !== undefined ? externalShowDetail : internalShowDetail;
  const isActivationDetailActive = externalShowActivationDetail !== undefined ? externalShowActivationDetail : internalShowActivationDetail;

  const setShowUserDetail = (show: boolean) => {
    if (onToggleUserDetail) {
      onToggleUserDetail(show);
    } else {
      setInternalShowDetail(show);
    }
  };

  const setShowActivationDetail = (show: boolean) => {
    if (show) {
      setEditForm({ ...activationData });
    }
    if (onToggleActivationDetail) {
      onToggleActivationDetail(show);
    } else {
      setInternalShowActivationDetail(show);
    }
  };

  const resetProfileEditForm = () => {
    setProfileEditForm({
      account: user.account,
      name: user.name,
      phone: user.phone,
      idCard: activationData.idCard,
      bankCard: activationData.bankCard,
      bankName: activationData.bankName,
    });
  };

  const maskPhone = (value: string) => {
    const digits = value.replace(/\s+/g, '');
    if (digits.length < 7) return value;
    return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
  };

  const createVerifyCode = () => String(Math.floor(100000 + Math.random() * 900000));

  const closePhoneVerifyModal = () => {
    setShowPhoneVerifyModal(false);
    setPhoneVerifyCode('');
    setPhoneVerifyInput('');
    setPhoneVerifyCountdown(0);
    setPhoneChangeInput('');
    setPendingPhoneChange(null);
  };

  const openPhoneVerifyModal = () => {
    setPhoneChangeInput('');
    setPendingPhoneChange(null);
    setPhoneVerifyCode('');
    setPhoneVerifyInput('');
    setPhoneVerifyCountdown(0);
    setShowPhoneVerifyModal(true);
  };

  const sendPhoneVerifyCode = () => {
    const digits = phoneChangeInput.replace(/\D/g, '');
    if (!/^1\d{10}$/.test(digits)) {
      onToast('请输入正确的新手机号', 'error');
      return;
    }
    if (maskPhone(digits) === user.phone) {
      onToast('新手机号不能与当前手机号相同', 'error');
      return;
    }
    const code = createVerifyCode();
    setPendingPhoneChange(digits);
    setPhoneVerifyCode(code);
    setPhoneVerifyInput('');
    setPhoneVerifyCountdown(60);
    onToast(`验证码已发送至 ${maskPhone(digits)}`);
  };

  const applyProfileDetailSave = (nextSave: { account: string; name: string }) => {
    onUpdateUser?.({
      account: nextSave.account,
      name: nextSave.name,
    });
    setIsProfileEditing(false);
    onToast('个人基础信息已保存');
  };

  const handleSaveProfileDetail = () => {
    const nextSave = {
      account: profileEditForm.account.trim() || user.account,
      name: profileEditForm.name.trim() || user.name,
    };

    applyProfileDetailSave(nextSave);
    setEditForm({
      phone: user.phone,
      idCard: profileEditForm.idCard.trim(),
      bankCard: profileEditForm.bankCard.trim(),
      bankName: profileEditForm.bankName.trim(),
    });
  };

  const handleConfirmPhoneVerify = () => {
    if (!pendingPhoneChange) {
      onToast('请先发送短信验证码', 'error');
      return;
    }
    if (phoneVerifyInput.trim() !== phoneVerifyCode) {
      onToast('验证码错误，请重新输入', 'error');
      return;
    }
    const maskedPhone = maskPhone(pendingPhoneChange);
    onUpdateUser?.({
      phone: maskedPhone,
    });
    setActivationData((current) => ({
      ...current,
      phone: maskedPhone,
    }));
    setEditForm((current) => ({
      ...current,
      phone: maskedPhone,
    }));
    closePhoneVerifyModal();
    onToast('手机号更换成功');
  };

  const handleResendPhoneVerify = () => {
    if (!pendingPhoneChange) {
      sendPhoneVerifyCode();
      return;
    }
    const code = createVerifyCode();
    setPhoneVerifyCode(code);
    setPhoneVerifyCountdown(60);
    onToast(`验证码已重新发送至 ${maskPhone(pendingPhoneChange)}`);
  };

  React.useEffect(() => {
    if (!isProfileEditing) {
      resetProfileEditForm();
    }
  }, [user, activationData, isProfileEditing]);

  React.useEffect(() => {
    if (!showPhoneVerifyModal || phoneVerifyCountdown <= 0) return;
    const timer = window.setTimeout(() => {
      setPhoneVerifyCountdown((value) => Math.max(value - 1, 0));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [showPhoneVerifyModal, phoneVerifyCountdown]);

  const timeOptions: TimeFilter[] = ['近7日', '近30日', '近90日', '自定义'];
  /** 自定义区间最多可选天数（含起止日） */
  const CUSTOM_MAX_DAYS = 90;

  // 滚动窗口锚定数据最新日，避免原型历史日期导致「近7日」等窗口全空
  const toDateKey = (value?: string) => (value || '').slice(0, 10);
  const shiftDateKey = (dateKey: string, days: number) => {
    const base = new Date(`${dateKey.replace(/-/g, '/')} 00:00:00`);
    if (Number.isNaN(base.getTime())) return dateKey;
    base.setDate(base.getDate() + days);
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };
  const minDateKey = (a: string, b: string) => (a <= b ? a : b);
  const daySpanInclusive = (startKey: string, endKey: string) => {
    const start = new Date(`${startKey.replace(/-/g, '/')} 00:00:00`);
    const end = new Date(`${endKey.replace(/-/g, '/')} 00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
    return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  };
  const latestDateKey =
    reports.reduce((max, item) => {
      const key = toDateKey(item.createTime);
      return key && key > max ? key : max;
    }, '') || new Date().toISOString().slice(0, 10);

  // 自定义：按草稿起止日动态给出另一侧可选范围（最多 90 天，且不超过数据最新日）
  const customStartMin = draftCustomEndDate
    ? shiftDateKey(draftCustomEndDate, -(CUSTOM_MAX_DAYS - 1))
    : undefined;
  const customStartMax = draftCustomEndDate
    ? minDateKey(draftCustomEndDate, latestDateKey)
    : latestDateKey;
  const customEndMin = draftCustomStartDate || undefined;
  const customEndMax = draftCustomStartDate
    ? minDateKey(shiftDateKey(draftCustomStartDate, CUSTOM_MAX_DAYS - 1), latestDateKey)
    : latestDateKey;

  const applyCustomStart = (nextStart: string) => {
    if (!nextStart) {
      setDraftCustomStartDate(nextStart);
      return;
    }
    let start = nextStart > latestDateKey ? latestDateKey : nextStart;
    let end = draftCustomEndDate;
    if (end) {
      if (end < start) end = start;
      if (daySpanInclusive(start, end) > CUSTOM_MAX_DAYS) {
        end = minDateKey(shiftDateKey(start, CUSTOM_MAX_DAYS - 1), latestDateKey);
      }
      if (end > latestDateKey) end = latestDateKey;
      setDraftCustomEndDate(end);
    }
    setDraftCustomStartDate(start);
  };

  const applyCustomEnd = (nextEnd: string) => {
    if (!nextEnd) {
      setDraftCustomEndDate(nextEnd);
      return;
    }
    let end = nextEnd > latestDateKey ? latestDateKey : nextEnd;
    let start = draftCustomStartDate;
    if (start) {
      if (end < start) start = end;
      if (daySpanInclusive(start, end) > CUSTOM_MAX_DAYS) {
        start = shiftDateKey(end, -(CUSTOM_MAX_DAYS - 1));
      }
      setDraftCustomStartDate(start);
    }
    setDraftCustomEndDate(end);
  };

  const handleQueryStatsPeriod = () => {
    if (draftTimeFilter === '自定义') {
      if (!draftCustomStartDate || !draftCustomEndDate) {
        onToast('请选择完整的自定义起止日期');
        return;
      }
    }
    setAppliedTimeFilter(draftTimeFilter);
    setAppliedCustomStartDate(draftCustomStartDate);
    setAppliedCustomEndDate(draftCustomEndDate);
    onToast(
      draftTimeFilter === '自定义'
        ? `已查询：${draftCustomStartDate} ~ ${draftCustomEndDate}`
        : `已查询统计周期：${draftTimeFilter}`
    );
  };

  const handleResetStatsPeriod = () => {
    setDraftTimeFilter('近7日');
    setDraftCustomStartDate('2026-08-01');
    setDraftCustomEndDate('2026-08-13');
    setAppliedTimeFilter('近7日');
    setAppliedCustomStartDate('2026-08-01');
    setAppliedCustomEndDate('2026-08-13');
    onToast('已重置为近7日');
  };

  const filteredReports = reports.filter((r) => {
    if (!r.createTime) return true;
    const rDay = toDateKey(r.createTime);

    if (appliedTimeFilter === '自定义') {
      if (appliedCustomStartDate && rDay < appliedCustomStartDate) return false;
      if (appliedCustomEndDate && rDay > appliedCustomEndDate) return false;
      return true;
    }

    if (appliedTimeFilter === '近7日') {
      const startKey = shiftDateKey(latestDateKey, -6);
      return rDay >= startKey && rDay <= latestDateKey;
    }
    if (appliedTimeFilter === '近30日') {
      const startKey = shiftDateKey(latestDateKey, -29);
      return rDay >= startKey && rDay <= latestDateKey;
    }
    if (appliedTimeFilter === '近90日') {
      const startKey = shiftDateKey(latestDateKey, -89);
      return rDay >= startKey && rDay <= latestDateKey;
    }
    return true;
  });

  const getElapsedMinutes = (report: SpeedReport) => {
    const cTime = new Date(report.createTime.replace(' ', 'T')).getTime();
    const uTime = new Date(report.updateTime.replace(' ', 'T')).getTime();
    if (isNaN(cTime) || isNaN(uTime) || uTime < cTime) return 0;
    return (uTime - cTime) / (1000 * 60);
  };

  // --- 1. 速报员角色统计数据 (Reporter Stats) ---
  const submittedReports = filteredReports.filter((r) => r.status !== 'draft');
  const reporterSubmittedTotal = submittedReports.length;
  const reporterApproved = submittedReports.filter((r) => r.status === 'approved').length;
  const reporterRejectedTodo = submittedReports.filter((r) => r.status === 'rejected').length;
  const reporterOverallPassRate =
    reporterSubmittedTotal > 0 ? Math.round((reporterApproved / reporterSubmittedTotal) * 100) : 0;
  // 首审直通率：近周期内无驳回重修口径（与 PC 报送统计一致）
  const reporterFirstPassRate =
    reporterSubmittedTotal > 0
      ? Math.round(((reporterSubmittedTotal - reporterRejectedTodo) / reporterSubmittedTotal) * 100)
      : 0;
  // 得分指标计算 (综合总分)
  const approvedReports = submittedReports.filter((r) => r.status === 'approved');
  const scoredReports = approvedReports.filter((r) => typeof r.score === 'number' && (r.score ?? 0) > 0);

  // 基础历史累计积分 + 本期已审核采纳速报积分累加
  const currentScoredTotal =
    scoredReports.reduce((acc, r) => acc + (r.score ?? 95), 0) +
    (approvedReports.length - scoredReports.length) * 95;
  const baseHistoricalCumulativeScore = 2380; // 历史考核累计底分
  const reporterComprehensiveScore =
    reporterSubmittedTotal > 0 ? baseHistoricalCumulativeScore + currentScoredTotal : 0;

  // 报送统计环图：累计采纳量 = 重复 + 首发 + 其他（与 PC 一致）
  const reporterAdoptedFirst = approvedReports.filter(
    (r) => r.identificationTag === 'official_first' || r.identificationTag === 'suspected_first'
  ).length;
  const reporterAdoptedDuplicate = approvedReports.filter(
    (r) => r.identificationTag === 'official_repeat' || r.identificationTag === 'suspected_repeat'
  ).length;
  const reporterAdoptedOther = Math.max(
    0,
    reporterApproved - reporterAdoptedFirst - reporterAdoptedDuplicate
  );
  const reportComposition = [
    { label: '重复', value: reporterAdoptedDuplicate, color: '#2F74FF', textClass: 'text-blue-600' },
    { label: '首发', value: reporterAdoptedFirst, color: '#08B889', textClass: 'text-emerald-600' },
    { label: '其他', value: reporterAdoptedOther, color: '#94A3B8', textClass: 'text-slate-500' },
  ];
  const reportSideItems = [
    { label: '累计采纳量', value: reporterApproved, color: '#08B889', textClass: 'text-emerald-700' },
    ...reportComposition,
  ];
  let reportCompositionCursor = 0;
  const reportDonutGradient =
    reporterApproved > 0
      ? `conic-gradient(${reportComposition
          .map((item) => {
            const start = reportCompositionCursor;
            const end = reportCompositionCursor + (item.value / reporterApproved) * 100;
            reportCompositionCursor = end;
            return `${item.color} ${start}% ${end}%`;
          })
          .join(', ')})`
      : 'conic-gradient(#e2e8f0 0% 100%)';

  // --- 2. 审核员角色统计数据 (按审核动作计次；环图仅通过+驳回，闭合为累计处理) ---
  const auditorApproved = filteredReports.filter((r) => r.status === 'approved').length;
  const auditorRejected = filteredReports.filter((r) => r.status === 'rejected').length;
  const auditorPending = filteredReports.filter(
    (r) => r.status === 'pending_audit' || r.status === 'auditing'
  ).length;
  const auditorAudited = auditorApproved + auditorRejected;
  const auditorTotal = auditorAudited;
  const auditorProcessDenom = auditorAudited + auditorPending;
  const auditorProcessRate =
    auditorProcessDenom > 0 ? Math.round((auditorAudited / auditorProcessDenom) * 100) : 0;
  const auditorHandledReports = filteredReports.filter(
    (r) => r.status === 'approved' || r.status === 'rejected'
  );
  const auditorAvgResponseMinutes =
    auditorHandledReports.length > 0
      ? Math.round(
          (auditorHandledReports.reduce((total, report) => total + getElapsedMinutes(report), 0) /
            auditorHandledReports.length) *
            10
        ) / 10
      : 0;
  const auditorAvgResponseTimeStr = formatAuditDuration(auditorAvgResponseMinutes);
  const auditComposition = [
    { label: '通过处理', value: auditorApproved, color: '#10B981', textClass: 'text-emerald-600' },
    { label: '驳回处理', value: auditorRejected, color: '#F43F5E', textClass: 'text-rose-600' },
  ];
  const auditSideItems = [
    { label: '累计处理', value: auditorTotal, color: '#0F766E', textClass: 'text-teal-700' },
    ...auditComposition,
  ];
  let auditCompositionCursor = 0;
  const auditDonutGradient =
    auditorTotal > 0
      ? `conic-gradient(${auditComposition
          .map((item) => {
            const start = auditCompositionCursor;
            const end = auditCompositionCursor + (item.value / auditorTotal) * 100;
            auditCompositionCursor = end;
            return `${item.color} ${start}% ${end}%`;
          })
          .join(', ')})`
      : 'conic-gradient(#e2e8f0 0% 100%)';

  const renderRoleBadges = () => {
    const roles = [user.role];

    return (
      <div className="flex items-center gap-1 shrink-0">
        {roles.map((role) => (
          <span
            key={role}
            className="px-2 py-0.5 rounded-full bg-white/20 text-sky-50 text-[10px] font-semibold border border-white/25 whitespace-nowrap"
          >
            {role}
          </span>
        ))}
      </div>
    );
  };

  const phoneScreenEl =
    typeof document !== 'undefined' ? document.getElementById('wechat-phone-screen') : null;

  const orgSwitcherSheet =
    showOrgSwitcher && phoneScreenEl
      ? createPortal(
          <div
            className="absolute inset-0 z-[80] bg-black/45 flex items-center justify-center p-5"
            onClick={() => setShowOrgSwitcher(false)}
          >
            <div
              className="w-full max-w-[320px] rounded-xl bg-white shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
                <div className="text-[15px] font-bold text-slate-900">切换机构</div>
                <button
                  type="button"
                  onClick={() => setShowOrgSwitcher(false)}
                  className="p-1 rounded-md text-slate-400 active:bg-slate-100"
                  aria-label="关闭"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-4 pb-3 space-y-2.5 max-h-[280px] overflow-y-auto">
                {orgOptions.map((org) => {
                  const active = org === draftOrg;
                  return (
                    <button
                      key={org}
                      type="button"
                      onClick={() => setDraftOrg(org)}
                      className={`relative w-full text-left rounded-lg border px-3.5 py-3.5 transition-colors overflow-hidden ${
                        active
                          ? 'border-blue-600 text-slate-900'
                          : 'border-slate-200 text-slate-400 active:bg-slate-50'
                      }`}
                    >
                      <span className={`text-[14px] font-semibold ${active ? 'text-slate-800' : 'text-slate-400'}`}>
                        {org}
                      </span>
                      {active && (
                        <span className="pointer-events-none absolute right-0 bottom-0 flex h-[22px] w-[22px] items-end justify-end overflow-hidden">
                          <span
                            className="absolute inset-0 bg-blue-600"
                            style={{ clipPath: 'polygon(100% 0, 0% 100%, 100% 100%)' }}
                          />
                          <Check className="relative z-10 mb-0.5 mr-0.5 w-2.5 h-2.5 text-white" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowOrgSwitcher(false)}
                  className="px-4 py-1.5 rounded-md bg-slate-100 text-[13px] font-semibold text-slate-600 active:bg-slate-200"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOrg}
                  className="px-4 py-1.5 rounded-md bg-blue-600 text-[13px] font-semibold text-white active:bg-blue-700"
                >
                  确定
                </button>
              </div>
            </div>
          </div>,
          phoneScreenEl
        )
      : null;

  const identitySwitcherSheet =
    showIdentitySwitcher && phoneScreenEl
      ? createPortal(
          <div
            className="absolute inset-0 z-[80] bg-black/45 flex items-end justify-center"
            onClick={() => setShowIdentitySwitcher(false)}
          >
            <div
              className="w-full rounded-t-2xl bg-white shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 pt-3 pb-3 text-center border-b border-blue-100 bg-gradient-to-b from-blue-50 to-white">
                <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-blue-200" />
                <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-blue-800">
                  <User className="w-4 h-4 text-blue-600" />
                  切换身份
                </div>
              </div>
              <div className="p-3 space-y-2">
                {identityOptions.map((item) => {
                  const active = item.kind === draftPortalKind;
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => setDraftPortalKind(item.kind)}
                      className={`w-full text-left rounded-2xl border px-3.5 py-3.5 transition-colors active:scale-[0.99] ${
                        active
                          ? 'border-blue-400 bg-blue-50 shadow-sm ring-1 ring-blue-200'
                          : 'border-slate-200 bg-white active:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 border ${
                            active
                              ? 'border-blue-500 bg-blue-100 text-blue-700'
                              : 'border-slate-200 bg-slate-50 text-slate-500'
                          }`}
                        >
                          {user.avatarUrl ? (
                            <img
                              src={user.avatarUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[15px] font-extrabold leading-none">
                              {user.name?.[0] || '用'}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`text-[15px] font-extrabold truncate ${
                                active ? 'text-blue-700' : 'text-slate-800'
                              }`}
                            >
                              {user.name}
                            </span>
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                item.scopeTag === '内部'
                                  ? 'bg-indigo-100 text-indigo-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {item.scopeTag}
                            </span>
                          </div>
                          <div
                            className={`mt-0.5 text-[12px] font-semibold truncate ${
                              active ? 'text-blue-600/80' : 'text-slate-500'
                            }`}
                          >
                            {item.title}
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            active ? 'border-blue-600 bg-blue-600' : 'border-slate-300 bg-white'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-white" />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2 px-3 pb-3 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowIdentitySwitcher(false)}
                  className="py-2.5 rounded-xl bg-slate-100 text-[14px] font-semibold text-slate-600 active:bg-slate-200"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPortalKind}
                  className="py-2.5 rounded-xl bg-blue-600 text-[14px] font-semibold text-white active:bg-blue-700"
                >
                  确认
                </button>
              </div>
            </div>
          </div>,
          phoneScreenEl
        )
      : null;

  if (isDetailActive) {
    const detailName = isProfileEditing ? profileEditForm.name || user.name : user.name;
    const ownedInstitution = `${user.department}-${
      user.subDepartment && user.subDepartment !== '西坝区网格03' ? user.subDepartment : '西坝区环保局'
    }`;

    // 个人卡片详情：整页进入，不用底部弹出层
    return (
      <div className="relative flex-1 min-h-0 p-3.5 space-y-3 overflow-y-auto bg-slate-50">
        {orgSwitcherSheet}
        {identitySwitcherSheet}

        {/* User Badge Profile Header Card */}
        <div className="overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-blue-600 via-sky-600 to-cyan-500 px-4 py-4 text-white">
            <div className="flex items-start gap-3">
              <div className="w-14 h-14 rounded-full border-2 border-white/45 overflow-hidden shrink-0 bg-white/95 flex items-center justify-center text-xl font-black text-blue-600 shadow-inner">
                {detailName[0]}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-white leading-tight truncate">{detailName}</h2>
                  {renderRoleBadges()}
                </div>
                <div className="mt-2 text-[11px] text-sky-50/95">
                  <div className="flex items-start gap-1 min-w-0">
                    <Building2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-100" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="min-w-0">
                          组织节点{' '}
                          <span className="font-semibold text-white break-all">{ownedInstitution}</span>
                        </span>
                        {canSwitchOrg && (
                          <button
                            type="button"
                            onClick={openOrgSwitcher}
                            className="shrink-0 rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white border border-white/25 hover:bg-white/25"
                          >
                            切换
                          </button>
                        )}
                      </div>
                      {canSwitchOrg && (
                        <p className="mt-1 text-[10px] text-sky-100/80">
                          可切换机构 {orgOptions.length} 个
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Phone Group */}
        <div className="relative bg-white rounded-2xl p-3.5 shadow-2xs border border-slate-200/90 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center space-x-2 text-xs font-bold text-slate-900 min-w-0">
              <Smartphone className="w-4 h-4 text-blue-600" />
              <span>手机号</span>
            </div>
          </div>
          <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/60 text-xs">
            <span className="font-mono font-bold text-slate-800">{user.phone}</span>
            <button
              type="button"
              onClick={openPhoneVerifyModal}
              className="shrink-0 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-600 border border-blue-100 hover:bg-blue-100"
            >
              更换手机号
            </button>
          </div>
        </div>

        {/* Basic Information Group */}
        <div className="relative bg-white rounded-2xl p-3.5 shadow-2xs border border-slate-200/90 space-y-3">
          <div className="flex items-center gap-2 pr-16 pb-2 border-b border-slate-100">
            <div className="flex items-center space-x-2 text-xs font-bold text-slate-900 min-w-0">
              <User className="w-4 h-4 text-blue-600" />
              <span>个人基础信息</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isProfileEditing) {
                  resetProfileEditForm();
                  setIsProfileEditing(false);
                } else {
                  resetProfileEditForm();
                  setIsProfileEditing(true);
                }
              }}
              className="absolute right-3 top-3 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold flex items-center gap-1"
            >
              {isProfileEditing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
              <span>{isProfileEditing ? '取消' : '编辑'}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 text-xs">
            <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/60">
              <span className="text-slate-500 font-medium">真实姓名</span>
              {isProfileEditing ? (
                <input
                  type="text"
                  value={profileEditForm.name}
                  onChange={(e) => setProfileEditForm({ ...profileEditForm, name: e.target.value })}
                  className="ml-3 min-w-0 flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-right font-bold text-slate-900 focus:outline-none focus:border-blue-500"
                />
              ) : (
                <span className="font-bold text-slate-900">{user.name}</span>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="text-slate-500 font-medium shrink-0">身份证号</span>
                {isProfileEditing ? (
                  <input
                    type="text"
                    value={profileEditForm.idCard}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, idCard: e.target.value })}
                    className="min-w-0 flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-right font-mono font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                ) : (
                  <span className="font-mono font-bold text-slate-800 truncate">{maskIdCard(activationData.idCard)}</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="text-slate-500 font-medium shrink-0">银行卡号</span>
                {isProfileEditing ? (
                  <input
                    type="text"
                    value={profileEditForm.bankCard}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, bankCard: e.target.value })}
                    className="min-w-0 flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-right font-mono font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                ) : (
                  <span className="font-mono font-bold text-slate-800 truncate">{maskBankCard(activationData.bankCard)}</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="text-slate-500 font-medium shrink-0">开户银行</span>
                {isProfileEditing ? (
                  <input
                    type="text"
                    value={profileEditForm.bankName}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, bankName: e.target.value })}
                    className="min-w-0 flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-right font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                ) : (
                  <span className="font-bold text-slate-800 text-right leading-snug">{activationData.bankName}</span>
                )}
              </div>
            </div>
          </div>

          {isProfileEditing && (
            <button
              type="button"
              onClick={handleSaveProfileDetail}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white rounded-xl font-bold transition-all flex items-center justify-center space-x-1.5 text-xs shadow-2xs"
            >
              <Save className="w-4 h-4" />
              <span>保存基础信息</span>
            </button>
          )}
        </div>

        {showPhoneVerifyModal && (
          <div
            className="absolute inset-0 z-[60] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) closePhoneVerifyModal();
            }}
          >
            <div className="relative w-[calc(100%-2rem)] max-w-[22rem] rounded-3xl bg-white p-4 shadow-2xl border border-slate-200 space-y-4">
              <button
                type="button"
                onClick={closePhoneVerifyModal}
                className="absolute right-3 top-3 h-8 w-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="关闭"
                title="关闭"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 pr-10">
                <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Smartphone className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">短信验证码验证</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    当前手机号 {user.phone}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-600">新手机号</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneChangeInput}
                  onChange={(e) => {
                    setPhoneChangeInput(e.target.value);
                    setPendingPhoneChange(null);
                    setPhoneVerifyCode('');
                    setPhoneVerifyInput('');
                    setPhoneVerifyCountdown(0);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  placeholder="请输入新的11位手机号"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-600">验证码</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={phoneVerifyInput}
                  onChange={(e) => setPhoneVerifyInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-mono tracking-[0.2em] text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  placeholder="请输入6位验证码"
                  disabled={!pendingPhoneChange}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (phoneVerifyCountdown > 0) return;
                    handleResendPhoneVerify();
                  }}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 disabled:opacity-50"
                  disabled={phoneVerifyCountdown > 0}
                >
                  {phoneVerifyCountdown > 0
                    ? `重新发送(${phoneVerifyCountdown}s)`
                    : pendingPhoneChange
                    ? '重新发送验证码'
                    : '发送验证码'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPhoneVerify}
                  className="flex-1 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
                  disabled={!pendingPhoneChange}
                >
                  确认更换
                </button>
              </div>

            </div>
          </div>
        )}

        <div className="text-center text-[10px] text-slate-400 pt-2 space-y-0.5">
          <p className="font-semibold">台中市网信办 · 个人基础信息服务</p>
          <p className="font-mono">更新时间：2026-08-13 09:15:00</p>
        </div>
      </div>
    );
  }

  if (isActivationDetailActive) {
    const activationPanel = (
      <DetailBottomSheet open onClose={() => setShowActivationDetail(false)} zIndexClassName="z-[70]">
        <div className="flex-1 min-h-0 p-3.5 space-y-4 overflow-y-auto bg-slate-50">
        {/* 可编辑表单卡片 */}
        <div className="bg-white rounded-2xl p-4 shadow-2xs border border-slate-200/90 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold text-slate-900">激活上报备案信息</h3>
            </div>
            <span className="text-[10px] text-emerald-600 font-medium bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/80">
              信息已备案
            </span>
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <label className="block text-slate-600 font-medium mb-1 text-[11px]">个人电话</label>
              <input
                type="text"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200/90 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-xs"
                placeholder="请输入个人电话"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-medium mb-1 text-[11px]">身份证号</label>
              <input
                type="text"
                value={editForm.idCard}
                onChange={(e) => setEditForm({ ...editForm, idCard: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200/90 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-xs"
                placeholder="请输入18位身份证号"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-medium mb-1 text-[11px]">银行卡号</label>
              <input
                type="text"
                value={editForm.bankCard}
                onChange={(e) => setEditForm({ ...editForm, bankCard: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200/90 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-xs"
                placeholder="请输入银行卡号"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-medium mb-1 text-[11px]">开户银行</label>
              <input
                type="text"
                value={editForm.bankName}
                onChange={(e) => setEditForm({ ...editForm, bankName: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200/90 rounded-xl text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-xs"
                placeholder="请输入开户银行名称"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={() => {
                setActivationData({ ...editForm });
                onToast('激活上报信息修改成功');
              }}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white rounded-xl font-bold transition-all flex items-center justify-center space-x-1.5 text-xs shadow-2xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>保存修改</span>
            </button>
          </div>
        </div>

        <div className="text-center text-[10px] text-slate-400 pt-2 space-y-0.5">
          <p className="font-semibold">台中市网信办 · 激活上报直连通道服务</p>
          <p className="font-mono">更新时间：2026-08-13 09:15:00</p>
        </div>
        </div>
      </DetailBottomSheet>
    );

    return (
      <>
        <div className="flex-1 bg-slate-50" aria-hidden />
        {phoneScreenEl ? createPortal(activationPanel, phoneScreenEl) : activationPanel}
      </>
    );
  }

  return (
    <div className="relative flex-1 p-3 space-y-3 overflow-y-auto">
      {orgSwitcherSheet}
      {identitySwitcherSheet}

      {/* 个人信息 + 当前身份（合并为一张卡片） */}
      <div className="rounded-2xl bg-gradient-to-br from-blue-600 via-sky-600 to-cyan-500 p-4 text-white shadow-md shadow-blue-500/20">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => {
              setShowUserDetail(true);
              onToast('进入个人基础信息详情');
            }}
            className="w-14 h-14 rounded-full border-2 border-white/50 overflow-hidden shrink-0 bg-white/95 flex items-center justify-center text-xl font-black text-blue-600 shadow-inner"
            title="查看个人详情"
          >
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              user.name[0]
            )}
          </button>
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserDetail(true);
                    onToast('进入个人基础信息详情');
                  }}
                  className="text-left min-w-0"
                >
                  <h2 className="text-[17px] font-extrabold text-white tracking-wide truncate">
                    {user.name}
                  </h2>
                </button>
                {onChangePortalUserKind ? (
                  <div className="mt-1.5 text-[13px] font-extrabold text-white">
                    {currentIdentity.title}
                  </div>
                ) : (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {roleTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-semibold border border-white/25"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {onChangePortalUserKind && (
                <button
                  type="button"
                  onClick={openIdentitySwitcher}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/95 pl-2 pr-1.5 py-1.5 shadow-sm border border-white/60 active:scale-[0.98] transition-transform"
                  title="切换身份"
                >
                  <User className="w-3.5 h-3.5 text-blue-600" />
                  <span className="text-[11px] font-bold text-slate-800">
                    {currentIdentity.scopeTag}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="my-3 border-t border-dashed border-white/35" />

        <div className="space-y-2 text-[12px]">
          <div className="flex items-center gap-2 min-w-0">
            <Phone className="w-3.5 h-3.5 text-sky-100 shrink-0" />
            <span className="font-mono font-semibold text-white/95 tracking-wide">{user.phone}</span>
            <button
              type="button"
              onClick={openPhoneVerifyModal}
              className="ml-0.5 p-1 rounded-md text-sky-100 hover:bg-white/15 hover:text-white"
              title="更换手机号"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
          {!isV8OrgUser && (
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-3.5 h-3.5 text-sky-100 shrink-0" />
              <span className="font-semibold text-white/95 truncate" title={orgNodeLabel}>
                {orgNodeLabel}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 所属机构（列表式切换，与身份卡片区分） */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="px-3.5 py-3 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
            <Building2 className="w-5 h-5 text-slate-600" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-400">所属机构</div>
            <div className="text-[14px] font-bold text-slate-800 truncate mt-0.5">
              {user.department}
            </div>
          </div>
          {!isV8OrgUser && canSwitchOrg ? (
            <button
              type="button"
              onClick={openOrgSwitcher}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 active:bg-slate-100"
            >
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              切换机构
            </button>
          ) : !isV8OrgUser ? (
            <span className="shrink-0 text-[11px] text-slate-400">单机构</span>
          ) : null}
        </div>
      </div>

      {/* 统计数据模块 */}
      <div className="bg-white rounded-2xl p-3.5 shadow-2xs border border-slate-200/90 space-y-3">
        <div className="space-y-2 rounded-xl bg-slate-50/90 border border-slate-200/80 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>统计周期</span>
            </div>
            <button
              type="button"
              onClick={handleResetStatsPeriod}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 active:bg-slate-50"
              title="重置统计周期"
            >
              <RotateCcw className="w-3 h-3" />
              <span>重置</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center space-x-1 overflow-x-auto scrollbar-none py-0.5">
              {timeOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    if (opt === '自定义' && draftTimeFilter === '自定义') {
                      setDraftTimeFilter('近7日');
                      return;
                    }
                    setDraftTimeFilter(opt);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                    draftTimeFilter === opt
                      ? 'bg-blue-600 text-white font-bold shadow-2xs'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleQueryStatsPeriod}
              className="shrink-0 inline-flex items-center justify-center rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs active:bg-blue-700"
            >
              查询
            </button>
          </div>

          {draftTimeFilter === '自定义' && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center space-x-2 text-xs">
                <div className="flex-1 flex items-center bg-white border border-slate-200/90 rounded-xl px-2.5 py-1.5 focus-within:border-blue-500 transition-all">
                  <input
                    type="date"
                    value={draftCustomStartDate}
                    min={customStartMin}
                    max={customStartMax}
                    onChange={(e) => applyCustomStart(e.target.value)}
                    className="w-full bg-transparent text-xs text-slate-800 font-mono font-medium outline-none cursor-pointer"
                  />
                </div>
                <span className="text-slate-400 font-bold text-xs shrink-0">至</span>
                <div className="flex-1 flex items-center bg-white border border-slate-200/90 rounded-xl px-2.5 py-1.5 focus-within:border-blue-500 transition-all">
                  <input
                    type="date"
                    value={draftCustomEndDate}
                    min={customEndMin}
                    max={customEndMax}
                    onChange={(e) => applyCustomEnd(e.target.value)}
                    className="w-full bg-transparent text-xs text-slate-800 font-mono font-medium outline-none cursor-pointer"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 px-0.5">
                {draftCustomStartDate
                  ? `可选结束日：${customEndMin || draftCustomStartDate} ~ ${customEndMax}（最多 ${CUSTOM_MAX_DAYS} 天）`
                  : `自定义区间最多 ${CUSTOM_MAX_DAYS} 天`}
              </p>
            </div>
          )}
        </div>

        {!hideReportStats && (
          <div className="bg-slate-50/90 border border-slate-200/90 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">报送统计</span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className="relative w-28 h-28 rounded-full shrink-0 shadow-2xs"
                style={{ background: reportDonutGradient }}
              >
                <div className="absolute inset-3 rounded-full bg-white border border-slate-100 shadow-inner flex flex-col items-center justify-center">
                  <span className="text-[10px] font-bold text-slate-400">累计采纳量</span>
                  <span className="text-2xl font-black font-mono text-slate-900 leading-none mt-1">
                    {reporterApproved}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 mt-0.5">件</span>
                </div>
              </div>

              <div className="flex-1 grid grid-cols-1 gap-1.5 min-w-0">
                {reportSideItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg bg-white border border-slate-100 px-2 py-1.5 flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-[10px] font-bold text-slate-600 truncate">{item.label}</span>
                    </div>
                    <div className={`text-xs font-black font-mono shrink-0 ${item.textClass}`}>
                      {item.value}
                      <span className="ml-0.5 text-[9px] font-bold font-sans">件</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-white border border-slate-100 p-2.5 grid grid-cols-2 gap-x-2 gap-y-2.5 shadow-2xs">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[10px] font-medium text-slate-500 truncate">累计报送量</p>
                <p className="text-sm font-black font-mono text-[#1D58C9] tabular-nums">
                  {reporterSubmittedTotal}
                  <span className="ml-0.5 text-[10px] font-normal text-slate-400">件</span>
                </p>
              </div>
              <div className="min-w-0 space-y-0.5 border-l border-slate-100 pl-2">
                <p className="text-[10px] font-medium text-slate-500 truncate">整体采纳率（%）</p>
                <p className="text-sm font-black font-mono text-emerald-600 tabular-nums">
                  {reporterOverallPassRate}%
                </p>
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-[10px] font-medium text-slate-500 truncate">首审直通率（%）</p>
                <p className="text-sm font-black font-mono text-blue-600 tabular-nums">
                  {reporterFirstPassRate}%
                </p>
              </div>
              <div className="min-w-0 space-y-0.5 border-l border-slate-100 pl-2">
                <p className="text-[10px] font-medium text-slate-500 truncate">综合得分</p>
                <p className="text-sm font-black font-mono text-amber-600 tabular-nums truncate">
                  {reporterComprehensiveScore > 0
                    ? reporterComprehensiveScore.toLocaleString('zh-CN', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })
                    : '--'}
                  <span className="ml-0.5 text-[10px] font-normal text-slate-400">分</span>
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="bg-slate-50/90 border border-slate-200/90 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">审核统计</span>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="relative w-28 h-28 rounded-full shrink-0 shadow-2xs"
              style={{ background: auditDonutGradient }}
            >
              <div className="absolute inset-3 rounded-full bg-white border border-slate-100 shadow-inner flex flex-col items-center justify-center">
                <span className="text-[10px] font-bold text-slate-400">累计处理</span>
                <span className="text-2xl font-black font-mono text-slate-900 leading-none mt-1">
                  {auditorTotal}
                </span>
                <span className="text-[10px] font-bold text-slate-400 mt-0.5">次</span>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-1 gap-1.5 min-w-0">
              {auditSideItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg bg-white border border-slate-100 px-2 py-1.5 flex items-center justify-between"
                >
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-[10px] font-bold text-slate-600 truncate">{item.label}</span>
                  </div>
                  <div className={`text-xs font-black font-mono shrink-0 ${item.textClass}`}>
                    {item.value}
                    <span className="ml-0.5 text-[9px] font-bold font-sans">次</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white border border-slate-100 p-2.5 grid grid-cols-2 gap-2 shadow-2xs">
            <div className="min-w-0 flex items-center justify-between gap-1">
              <span className="text-[10px] font-medium text-slate-500 truncate">平均审核耗时</span>
              <span className="text-sm font-black font-mono text-emerald-600 whitespace-nowrap shrink-0">
                {auditorAvgResponseTimeStr}
              </span>
            </div>
            <div className="min-w-0 flex items-center justify-between gap-1 border-l border-slate-100 pl-2">
              <span className="text-[10px] font-medium text-slate-500 truncate">审核处理率（%）</span>
              <span className="text-sm font-black font-mono text-blue-600 whitespace-nowrap shrink-0">
                {auditorProcessRate}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 激活模板信息修改弹窗 */}
      {isActivationModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-4 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-900">修改激活上报模板信息</h3>
              </div>
              <button
                onClick={() => setIsActivationModalOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-medium mb-1">个人电话</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-500"
                  placeholder="请输入个人电话"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">身份证号</label>
                <input
                  type="text"
                  value={editForm.idCard}
                  onChange={(e) => setEditForm({ ...editForm, idCard: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-500"
                  placeholder="请输入18位身份证号"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">银行卡号</label>
                <input
                  type="text"
                  value={editForm.bankCard}
                  onChange={(e) => setEditForm({ ...editForm, bankCard: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:border-blue-500"
                  placeholder="请输入银行卡号"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">开户银行</label>
                <input
                  type="text"
                  value={editForm.bankName}
                  onChange={(e) => setEditForm({ ...editForm, bankName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:border-blue-500"
                  placeholder="请输入开户银行名称"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsActivationModalOpen(false)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition-colors text-xs"
              >
                取消
              </button>
              <button
                onClick={() => {
                  setActivationData({ ...editForm });
                  setIsActivationModalOpen(false);
                  onToast('激活模板信息保存成功');
                }}
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-colors flex items-center justify-center space-x-1 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>保存</span>
              </button>
            </div>
          </div>
        </div>
      )}



      {/* System info */}
      <div className="text-center text-[10px] text-slate-400 pt-2 space-y-0.5">
        <p className="font-semibold">台中市网信办 · 移动网格速报审核端 V8.5</p>
        <p className="font-mono text-slate-400">系统票据：{user.ticketNo}</p>
      </div>
    </div>
  );
};
