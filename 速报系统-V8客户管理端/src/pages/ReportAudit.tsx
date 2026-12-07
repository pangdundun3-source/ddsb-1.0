import React, { useState, useEffect } from 'react';
import { PaginationBar } from '../components/PaginationBar';
import { OrgPathDisplay, getOrganizationPathText } from '../components/OrgPathDisplay';
import { AuditStatusBadge } from '../components/AuditStatusBadge';
import { IdentificationBadge } from '../components/IdentificationBadge';
import { resolveIdentification } from '../services/identificationService';
import { ReportItem, PageId } from '../types';
import { isFinalAuditStage } from '../auditStage';
import {
  Search,
  RotateCcw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Link as LinkIcon,
  Check,
  X,
  ExternalLink,
  ChevronRight,
  MapPin,
  Sparkles,
  Copy,
  Trash2,
  Building2,
  TrendingUp,
  FileText
} from 'lucide-react';
import { DateRangeField } from '../components/DateRangeField';
import { OrgFilterSelect } from '../components/OrgFilterSelect';
import { INITIAL_ORG_NODES, matchOrganizationByFilter } from '../data/userOrgShared';
import { getAuditArrivedAt, getRejectTime } from '../services/reportWorkflowService';
import {
  REJECT_TYPE_OPTIONS,
  buildRejectDetail,
  getRejectTemplate,
} from '../utils/rejectReasonOptions';

interface ReportAuditProps {
  auditPendingList: ReportItem[];
  allReports?: ReportItem[];
  initialTab?: '待审核' | '已驳回';
  onSelectAudit: (report: ReportItem) => void;
  onApproveAudit?: (
    id: number,
    score?: number,
    isBatch?: boolean,
    manualIdentification?: '首发' | '重复',
    batchIds?: number[],
    scoreMap?: Record<number, number>,
    identMap?: Record<number, '首发' | '重复'>,
    passComment?: string
  ) => void;
  onRejectAudit?: (id: number, reason: string, detail: string) => void;
  onBatchApprove?: (ids: number[], score?: number) => void;
  onBatchReject?: (ids: number[], reason: string, detail: string) => void;
  onDeleteReport: (id: number) => void;
  onNavigate: (page: PageId) => void;
}

export const ReportAudit: React.FC<ReportAuditProps> = ({
  auditPendingList,
  allReports = [],
  initialTab = '待审核',
  onSelectAudit,
  onApproveAudit,
  onRejectAudit,
  onDeleteReport,
  onNavigate
}) => {
  // Navigation tabs & Filter States
  const [activeTab, setActiveTab] = useState<'待审核' | '已驳回' | '已通过' | '全部'>(
    initialTab
  );
  const [keyword, setKeyword] = useState('');
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // URL Jump Live Preview Modal
  const [previewUrlItem, setPreviewUrlItem] = useState<ReportItem | null>(null);

  // Single Quick Audit Modal
  const [quickAuditItem, setQuickAuditItem] = useState<ReportItem | null>(null);
  const [quickAuditMode, setQuickAuditMode] = useState<'pass' | 'reject'>('pass');
  const [quickScore, setQuickScore] = useState(5);
  const [quickPassComment, setQuickPassComment] = useState('');
  const [quickRejectReason, setQuickRejectReason] = useState('');
  const [quickRejectDetail, setQuickRejectDetail] = useState('');

  // Source list for auditing
  const sourceList = allReports.length > 0 ? allReports : auditPendingList;

  // KPI：审核待办=当前存量；近7日审核/处理率/响应=滚动窗口（锚定数据最新日，避免原型历史日期全空）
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
  const parseTs = (value?: string) => {
    if (!value) return NaN;
    return new Date(value.replace(/-/g, '/')).getTime();
  };
  const latestDateKey =
    sourceList.reduce((max, item) => {
      const key = toDateKey(item.auditTime || item.submitTime);
      return key && key > max ? key : max;
    }, '') || new Date().toISOString().slice(0, 10);
  const recentStartKey = shiftDateKey(latestDateKey, -6);
  const inRecentWindow = (dateKey: string) => Boolean(dateKey) && dateKey >= recentStartKey && dateKey <= latestDateKey;
  const isRejectedStatus = (status?: string) => status === '被驳回' || status === '已驳回';
  const isPassedStatus = (status?: string) =>
    status === '已通过' || status === '已转办' || status === '已采纳';
  const isHandledStatus = (status?: string) => isPassedStatus(status) || isRejectedStatus(status);

  const pendingCount = sourceList.filter((r) => r.auditStatus === '待审核').length;
  const rejectedCount = sourceList.filter((r) => isRejectedStatus(r.auditStatus)).length;
  const recentArrived = sourceList.filter((r) => inRecentWindow(toDateKey(r.submitTime)));
  const recentHandled = sourceList.filter((r) => {
    if (!isHandledStatus(r.auditStatus)) return false;
    return inRecentWindow(toDateKey(r.auditTime || r.submitTime));
  });
  const recentPassedCount = recentHandled.filter((r) => isPassedStatus(r.auditStatus)).length;
  const recentRejectedCount = recentHandled.filter((r) => isRejectedStatus(r.auditStatus)).length;
  const recentHandledCount = recentHandled.length;
  const recentArrivedCount = recentArrived.length;
  const processedRate =
    recentArrivedCount > 0 ? Math.round((recentHandledCount / recentArrivedCount) * 100) : 0;
  // 平均响应：上一环节提交到本环节（arrivedAt）→ 本环节审核完成（auditTime）
  const recentResponseMinutes = recentHandled
    .map((r) => {
      const end = parseTs(r.auditTime);
      if (Number.isNaN(end)) return null;
      let start = parseTs(getAuditArrivedAt(r));
      // 到达时间异常时回退上报时间，保证能算出具体响应时长
      if (Number.isNaN(start) || end < start) start = parseTs(r.submitTime);
      if (Number.isNaN(start) || end < start) return null;
      return (end - start) / (1000 * 60);
    })
    .filter((v): v is number => v != null);
  const avgResponseMinutes =
    recentResponseMinutes.length > 0
      ? Math.round(
          (recentResponseMinutes.reduce((sum, v) => sum + v, 0) / recentResponseMinutes.length) * 10
        ) / 10
      : null;
  const avgResponseLabel =
    avgResponseMinutes == null
      ? '—'
      : avgResponseMinutes < 1
        ? '< 1 分钟'
        : avgResponseMinutes < 60
          ? `${avgResponseMinutes} 分钟`
          : avgResponseMinutes < 1440
            ? `${Math.round((avgResponseMinutes / 60) * 10) / 10} 小时`
            : `${Math.round((avgResponseMinutes / 1440) * 10) / 10} 天`;

  // Filtered List
  const filtered = sourceList.filter((item) => {
    // Tab Filter
    if (activeTab === '待审核' && item.auditStatus !== '待审核') return false;
    if (activeTab === '已驳回' && item.auditStatus !== '被驳回' && item.auditStatus !== '已驳回') return false;
    if (activeTab === '已通过' && item.auditStatus !== '已通过' && item.auditStatus !== '已转办') return false;

    // Search filters (智能综合模糊检索: 标题、内容描述、上报人、机构、地址等)
    if (keyword.trim()) {
      const q = keyword.trim().toLowerCase();
      const matchTitle = item.title?.toLowerCase().includes(q);
      const matchAuthor = item.author?.toLowerCase().includes(q);
      const matchSummary = item.detailContent?.summary?.toLowerCase().includes(q);
      const matchSource = item.source?.toLowerCase().includes(q);
      const matchOrg = item.organization?.toLowerCase().includes(q);
      const matchOrgPath = getOrganizationPathText(item.organization).toLowerCase().includes(q);
      const matchAddress = item.occurAddress?.toLowerCase().includes(q);
      if (!matchTitle && !matchAuthor && !matchSummary && !matchSource && !matchOrg && !matchOrgPath && !matchAddress) {
        return false;
      }
    }

    if (!matchOrganizationByFilter(item.organization, selectedOrgId, INITIAL_ORG_NODES)) {
      return false;
    }

    const submitDate = (item.submitTime || '').slice(0, 10);
    if (startDate && submitDate < startDate) return false;
    if (endDate && submitDate > endDate) return false;

    return true;
  });

  const handleReset = () => {
    setKeyword('');
    setSelectedOrgId(null);
    setStartDate('');
    setEndDate('');
    setActiveTab('待审核');
  };

  // Pagination (页码管理 + 每页条数设置)
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, keyword, selectedOrgId, startDate, endDate]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedReports = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const applyQuickRejectType = (nextType: string) => {
    if (nextType === quickRejectReason) {
      setQuickRejectReason('');
      setQuickRejectDetail('');
      return;
    }
    setQuickRejectReason(nextType);
  };

  const handleExecuteQuickAudit = () => {
    if (!quickAuditItem) return;
    if (quickAuditMode === 'pass') {
      if (onApproveAudit) {
        onApproveAudit(
          quickAuditItem.id,
          isFinalAuditStage(quickAuditItem) ? quickScore : undefined,
          false,
          undefined,
          undefined,
          undefined,
          undefined,
          quickPassComment.trim().slice(0, 100) || undefined
        );
      }
    } else {
      if (!quickRejectReason) return;
      const detail = buildRejectDetail(quickRejectReason, quickRejectDetail);
      if (onRejectAudit) onRejectAudit(quickAuditItem.id, quickRejectReason, detail);
    }
    setQuickPassComment('');
    setQuickAuditItem(null);
  };

  const renderStatusChip = (item: ReportItem) => {
    const isPending = item.auditStatus === '待审核';
    const isRejected = item.auditStatus === '被驳回' || item.auditStatus === '已驳回';
    const isAdopted = item.auditStatus === '已采纳' || item.auditStatus === '已通过';
    const tone = isPending
      ? 'bg-amber-50 text-amber-700'
      : isRejected
        ? 'bg-rose-50 text-rose-700'
        : isAdopted
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-blue-50 text-blue-700';
    return (
      <span className={`shrink-0 px-1.5 py-px rounded text-[11px] font-medium ${tone}`}>
        {isPending ? '待审核' : isRejected ? '已驳回' : item.auditStatus}
      </span>
    );
  };

  const renderAuditRow = (item: ReportItem, seq: number) => {
    const isPending = item.auditStatus === '待审核';
    const isRejected = item.auditStatus === '被驳回' || item.auditStatus === '已驳回';
    const openDetail = () => {
      onSelectAudit(item);
      onNavigate('audit-detail');
    };
    return (
      <div key={`row-${item.id}`} className="px-5 py-3.5 flex gap-3 transition-colors hover:bg-gray-50/70">
        <span className="w-6 shrink-0 text-center font-mono text-xs mt-0.5 text-gray-400">{seq}</span>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              {renderStatusChip(item)}
              <button
                type="button"
                onClick={openDetail}
                title={item.title}
                className="text-sm font-semibold text-gray-900 hover:text-[#1E5ABB] text-left truncate min-w-0 cursor-pointer"
              >
                {item.title}
              </button>
              <IdentificationBadge
                status={resolveIdentification(item, allReports.length > 0 ? allReports : auditPendingList).status}
                size="xs"
                className="shrink-0"
              />
            </div>
            <div className="flex items-center gap-3 text-xs shrink-0">
              <button
                type="button"
                onClick={openDetail}
                className={`hover:underline cursor-pointer ${isPending ? 'text-[#1E5ABB] font-semibold' : 'text-gray-500 hover:text-gray-800'}`}
              >
                {isPending ? '审核' : '详情'}
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-500 truncate" title={item.detailContent?.summary || item.title}>
            {item.detailContent?.summary || '暂无内容描述'}
          </p>
          <div className="flex items-center gap-1.5 min-w-0 whitespace-nowrap text-[11px] text-gray-400">
            <span className="shrink-0 px-1 rounded bg-gray-100 text-gray-500">报送人</span>
            <span className="shrink-0 text-gray-600">{item.author}</span>
            <span className="shrink-0 text-gray-300">·</span>
            <span title={getOrganizationPathText(item.organization)} className="truncate">{item.organization}</span>
            <span className="shrink-0 text-gray-300">·</span>
            <span className="shrink-0 font-mono text-gray-500">{item.submitTime}</span>
            {isPending && (
              <>
                <span className="shrink-0 text-gray-300">·</span>
                <span className="shrink-0">
                  送审时间 <span className="font-mono text-gray-500">{getAuditArrivedAt(item)}</span>
                </span>
              </>
            )}
            {isRejected && (
              <>
                <span className="shrink-0 text-gray-300">·</span>
                <span className="shrink-0">
                  驳回时间 <span className="font-mono text-gray-500">{getRejectTime(item)}</span>
                </span>
                <span
                  className="ml-2 inline-flex items-center gap-1 min-w-0 text-rose-500 cursor-help"
                  title={`驳回原因：${item.rejectReason || '信息要素不全，请核实后补充提交。'}`}
                >
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span className="truncate">驳回原因：{item.rejectReason || '信息不完整'}</span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5" id="report-audit-view">
      {/* 1. Header & KPI Cards Area (Harmonized with ReportSummary Workbench) */}
      <div className="bg-gradient-to-r from-blue-700 via-[#1E5ABB] to-blue-800 rounded-xl px-5 py-4 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-full bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 w-64 h-64 bg-cyan-400/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
          <h2 className="text-base font-bold tracking-tight">【审核员】审核数据统计</h2>
          <span className="text-[11px] text-blue-100/70 ml-1 truncate">集中处理审核待办及审核记录事项</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 relative z-10">
          <div
            onClick={() => setActiveTab('待审核')}
            className="bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-3.5 py-2.5 transition-all cursor-pointer backdrop-blur-sm"
            id="kpi-audit-pending"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-blue-100">审核待办</span>
              <span className="text-[10px] px-1.5 py-px rounded bg-amber-400/30 text-amber-200 font-bold border border-amber-400/40">当前存量</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-white">{pendingCount}</span>
            </div>
          </div>

          <div
            onClick={() => setActiveTab('全部')}
            className="bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg px-3.5 py-2.5 transition-all cursor-pointer backdrop-blur-sm"
            id="kpi-audit-completed"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-blue-100">累计处理</span>
              <span className="text-[10px] px-1.5 py-px rounded bg-cyan-400/30 text-cyan-200 font-bold border border-cyan-400/40">近7日</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-white">{recentHandledCount}</span>
              <span className="text-[11px] text-blue-200">
                通过 <strong className="text-emerald-300">{recentPassedCount}</strong> · 驳回 <strong className="text-rose-300">{recentRejectedCount}</strong>
              </span>
            </div>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-lg px-3.5 py-2.5 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-blue-100">审核处理率（%）</span>
              <span className="text-[10px] px-1.5 py-px rounded bg-cyan-400/30 text-cyan-200 font-bold border border-cyan-400/40">近7日</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-emerald-300">{processedRate}%</span>
              <span className="text-[11px] text-blue-200">
                已办 {recentHandledCount}/{recentArrivedCount}
              </span>
            </div>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-lg px-3.5 py-2.5 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-blue-100">平均审核耗时</span>
              <span className="text-[10px] px-1.5 py-px rounded bg-cyan-400/30 text-cyan-200 font-bold border border-cyan-400/40">近7日</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold font-mono text-cyan-300 whitespace-nowrap">{avgResponseLabel}</span>
              <span className="text-[11px] text-blue-200 truncate ml-2">上一环节→本环节</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Unified Search & Filter Bar with Screenshot Style + Smart Matching */}
      <div className="bg-white rounded-xl px-5 py-4 border border-gray-200/80 shadow-2xs">
        <div className="flex items-center gap-x-3 text-xs w-full min-w-0">
          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="请输入事件标题、内容描述关键词进行检索"
              title="请输入事件标题、内容描述关键词进行检索"
              className="w-full min-w-0 overflow-hidden text-ellipsis whitespace-nowrap pl-8 pr-8 py-2 bg-white border border-gray-300 hover:border-gray-400 focus:border-[#1E5ABB] rounded-lg text-xs text-gray-800 placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/15 transition-all shadow-2xs"
            />
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword('')}
                className="absolute right-2.5 top-2 text-gray-400 hover:text-gray-600 p-0.5 rounded cursor-pointer"
                title="清空"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <label className="text-gray-700 font-semibold whitespace-nowrap shrink-0">报送时间</label>
            <DateRangeField
              variant="native"
              startValue={startDate}
              endValue={endDate}
              onStartChange={setStartDate}
              onEndChange={setEndDate}
              title="报送时间区间"
              startTitle="报送开始日期"
              endTitle="报送结束日期"
            />
          </div>
          <div className="flex items-center space-x-2 shrink-0 min-w-0">
            <label className="text-gray-700 font-semibold whitespace-nowrap shrink-0">组织节点</label>
            <OrgFilterSelect
              value={selectedOrgId}
              onChange={setSelectedOrgId}
              triggerClassName="min-w-[120px] max-w-[150px]"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {}}
              className="px-3.5 py-2 bg-[#1E5ABB] hover:bg-[#134092] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5 active:scale-98"
            >
              <Search className="w-3.5 h-3.5" />
              <span>查询</span>
            </button>
            <button
              onClick={handleReset}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-lg border border-gray-200 transition-colors cursor-pointer flex items-center space-x-1.5 active:scale-98"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main Content: In-Table Clustered View or Cards */}
        <div className="bg-white rounded-xl border border-gray-200/80 shadow-2xs overflow-hidden">
          <div className="px-5 flex items-center justify-between gap-3 border-b border-gray-100 text-sm">
            <div className="flex items-center gap-6 min-w-0">
              {(
                [
                  { value: '待审核' as const, label: '待审核', count: pendingCount },
                  { value: '已驳回' as const, label: '驳回待重报', count: rejectedCount }
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setActiveTab(tab.value)}
                    className={`relative py-3 flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active ? 'text-[#1E5ABB] font-bold' : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`min-w-[20px] px-1.5 rounded-full text-[11px] font-mono leading-[18px] text-center ${
                        active ? 'bg-[#1E5ABB] text-white' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {tab.count}
                    </span>
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-px h-0.5 rounded-full bg-[#1E5ABB]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="divide-y divide-gray-100">
                {filtered.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    {activeTab === '已驳回'
                      ? '当前筛选条件下暂无驳回待重报记录'
                      : '当前筛选条件下暂无待审核记录'}
                  </div>
                ) : (
                  pagedReports.map((item, index) => renderAuditRow(item, (safePage - 1) * pageSize + index + 1))
                )}
          </div>

          {/* Footer Pagination */}
          <div className="bg-gray-50/80 border-t border-gray-100">
            <PaginationBar
              total={filtered.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>

      {/* 7. URL Jump & Live Web Preview Modal (Matching Screenshot 6) */}
      {previewUrlItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-200">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white p-4 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <LinkIcon className="w-5 h-5" />
                <h3 className="text-sm font-bold">链接跳转详情页</h3>
              </div>
              <button
                onClick={() => setPreviewUrlItem(null)}
                className="text-white/80 hover:text-white text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="bg-gray-50 p-2.5 rounded-lg border border-gray-200 text-gray-500 font-mono truncate">
                {previewUrlItem.matchUrl}
              </div>

              {/* Live Preview Card */}
              <div className="border border-gray-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="h-44 bg-gray-200 relative overflow-hidden">
                  <img
                    src="https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=600&auto=format&fit=crop"
                    alt="preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/70 text-white rounded text-[10px]">
                    跳转链接: {new URL(previewUrlItem.matchUrl || 'https://news.example.com').hostname}
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-gray-400">
                    <span className="font-bold text-amber-600">{previewUrlItem.source}</span>
                    <span>{previewUrlItem.submitTime}</span>
                  </div>
                  <h4 className="text-sm font-bold text-gray-900 leading-snug">{previewUrlItem.title}</h4>
                  <p className="text-gray-500 text-[11px]">{getOrganizationPathText(previewUrlItem.organization)} · {previewUrlItem.author}</p>
                  <p className="text-gray-600 leading-relaxed pt-1 border-t border-gray-100">
                    {previewUrlItem.detailContent?.summary || previewUrlItem.title}
                  </p>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  onClick={() => setPreviewUrlItem(null)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-semibold"
                >
                  关闭
                </button>
                <a
                  href={previewUrlItem.matchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-[#1E5ABB] hover:bg-[#134092] text-white rounded-lg font-semibold flex items-center space-x-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>浏览器直接打开</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Single Quick Audit Modal */}
      {quickAuditItem && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-gray-200">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900">
                {quickAuditMode === 'pass' ? '快速审核通过' : '快速驳回速报'}
              </h3>
              <button
                onClick={() => setQuickAuditItem(null)}
                className="text-gray-400 hover:text-gray-600 font-mono"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-700 font-bold truncate">
              《{quickAuditItem.title}》
            </p>

            {quickAuditMode === 'pass' ? (
              <div className="space-y-3 text-xs">
                {isFinalAuditStage(quickAuditItem) ? (
                  <>
                    <label className="block text-gray-600 font-medium">终审评分</label>
                    <div className="flex flex-wrap gap-2">
                      {[5, 3, 1, 0.5, 0].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setQuickScore(s)}
                          className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                            quickScore === s ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {s}分
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="rounded-lg border border-blue-100 bg-blue-50 p-2.5 text-blue-700">
                    当前为前置审核，通过后进入下一审核节点。
                  </p>
                )}
                <div className="rounded-lg border border-gray-300 bg-white overflow-hidden focus-within:border-emerald-500">
                  <textarea
                    rows={2}
                    value={quickPassComment}
                    maxLength={100}
                    onChange={(e) => setQuickPassComment(e.target.value.slice(0, 100))}
                    placeholder="请输入审核意见"
                    aria-label="审核评语"
                    className="w-full px-3 pt-2 pb-1 border-0 bg-transparent text-xs text-slate-700 outline-none resize-none placeholder:text-slate-400"
                  />
                  <div className="px-3 pb-1.5 text-right text-[10px] tabular-nums text-slate-400 leading-none">
                    {quickPassComment.length}/100
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <label className="block text-gray-600 font-medium">驳回原因</label>
                <div className="rounded-lg border border-gray-300 bg-white overflow-hidden">
                  {quickRejectReason ? (
                    <div className="px-3 pt-2 pb-1.5 space-y-1.5">
                      <div className="font-semibold text-rose-700 select-none">
                        {getRejectTemplate(quickRejectReason)}
                      </div>
                      <textarea
                        rows={2}
                        value={quickRejectDetail}
                        onChange={(e) => setQuickRejectDetail(e.target.value)}
                        placeholder="请补充详细原因与整改要求…"
                        className="w-full px-0 py-0 border-0 outline-none resize-none placeholder:text-slate-400"
                      />
                    </div>
                  ) : (
                    <div className="px-3 py-2.5 text-slate-400 select-none">请选择驳回原因</div>
                  )}
                  <div className="flex flex-wrap gap-1.5 px-2.5 py-2 border-t border-slate-100 bg-slate-50/80">
                    {REJECT_TYPE_OPTIONS.map((item) => {
                      const active = quickRejectReason === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => applyQuickRejectType(item.value)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                            active
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-rose-300'
                          }`}
                        >
                          {item.value}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickAuditItem(null)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-semibold text-xs"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleExecuteQuickAudit}
                disabled={quickAuditMode === 'reject' && !quickRejectReason}
                className={`px-4 py-2 text-white rounded-lg font-semibold text-xs shadow-sm flex items-center space-x-1 ${
                  quickAuditMode === 'pass'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : quickRejectReason
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-rose-300/80 cursor-not-allowed'
                }`}
              >
                {quickAuditMode === 'pass' ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                <span>确认{quickAuditMode === 'pass' ? '通过' : '驳回'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
