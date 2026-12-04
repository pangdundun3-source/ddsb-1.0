import React, { useState } from 'react';
import { SpeedReport, UserRole } from '../types';
import { DEPARTMENT_OPTIONS } from '../data/mockData';
import { IdentificationBadge } from './IdentificationBadge';
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  Edit3,
  Building2,
  MessageSquare,
  AlertTriangle,
  Layers,
  MapPin,
  Clock,
  UserCheck,
  History,
  FileCheck2,
  Link2,
  Trash2,
} from 'lucide-react';
import { DetailBottomSheet } from './DetailBottomSheet';
import { RecallConfirmDialog } from './RecallConfirmDialog';
import {
  REJECT_TYPE_OPTIONS,
  RejectTypeValue,
  buildRejectDetail,
  getRejectTemplate,
} from '../utils/rejectReasonOptions';

/** 与审核上报 PC「流转状态」人员头像展示对齐 */
interface FlowPerson {
  name: string;
  org?: string;
  time?: string;
}

const AVATAR_COLORS = [
  'bg-blue-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-rose-500',
  'bg-cyan-600',
];

const isSpecialOperatorLabel = (name: string) =>
  /流程结束|等待|审核员$|未开始/.test(name) || name.includes('等待上报');

const parseSinglePerson = (chunk: string): FlowPerson => {
  const parts = chunk
    .split(/\s*·\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return { name: chunk };
  const name = parts[0];
  let org: string | undefined;
  let time: string | undefined;
  parts.slice(1).forEach((part) => {
    if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(part) || /^\d{1,2}:\d{2}/.test(part)) {
      time = part;
    } else {
      org = org ? `${org} · ${part}` : part;
    }
  });
  return { name, org, time };
};

const parseOperatorPeople = (operator: string): FlowPerson[] => {
  if (!operator.trim()) return [];
  return operator
    .split(/[、；;]/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map(parseSinglePerson);
};

const PersonAvatar: React.FC<{ name: string }> = ({ name }) => {
  const color = AVATAR_COLORS[Math.abs(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
  return (
    <span
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white ${color}`}
      title={name}
    >
      {name.slice(0, 1)}
    </span>
  );
};

const PersonListDisplay: React.FC<{
  people: FlowPerson[];
  mode: 'pending' | 'done';
}> = ({ people, mode }) => {
  if (people.length === 0) return <span className="text-slate-400">—</span>;
  return (
    <div
      className={`flex min-w-0 flex-1 ${
        mode === 'pending' ? 'flex-wrap items-center gap-x-2.5 gap-y-1' : 'flex-col gap-1'
      }`}
    >
      {people.map((person, index) => {
        if (isSpecialOperatorLabel(person.name)) {
          return (
            <span key={`${person.name}-${index}`} className="truncate text-slate-700 font-medium text-[11px]">
              {[person.name, person.org, person.time].filter(Boolean).join(' · ')}
            </span>
          );
        }
        if (mode === 'pending') {
          return (
            <span key={`${person.name}-${index}`} className="inline-flex items-center gap-1 max-w-full">
              <PersonAvatar name={person.name} />
              <span className="truncate text-slate-800 font-medium text-[11px]">{person.name}</span>
            </span>
          );
        }
        return (
          <span key={`${person.name}-${index}`} className="inline-flex items-center gap-1 min-w-0 max-w-full">
            <PersonAvatar name={person.name} />
            <span className="truncate text-[11px] text-slate-600 leading-snug">
              <span className="font-medium text-slate-800">{person.name}</span>
              {person.org ? <span className="text-slate-500"> · {person.org}</span> : null}
              {person.time ? <span className="text-slate-400"> · {person.time}</span> : null}
            </span>
          </span>
        );
      })}
    </div>
  );
};

const resolveFlowPeople = (actor: string, people?: FlowPerson[]): FlowPerson[] =>
  people?.length ? people : parseOperatorPeople(actor);

const isPendingLikeFlowState = (state?: string, status?: string) =>
  state === 'waiting' ||
  state === 'active' ||
  status === '等待处理' ||
  status === '待审核' ||
  status === '审核中';

interface DetailModalProps {
  report: SpeedReport | null;
  allReports?: SpeedReport[];
  onClose: () => void;
  userRole: UserRole;
  allowAuditActions?: boolean;
  auditOnlyPreview?: boolean;
  /** 是否终审环节：终审才展示评分并采纳定标；前置审核仅通过到下一节点 */
  isFinalAudit?: boolean;
  /** 外部身份：沿用原先简单「确认通过」面板，不做评分/评语改造 */
  legacyAuditPass?: boolean;
  onApprove: (id: string, score?: number, passComment?: string, isFinal?: boolean) => void;
  onReject: (id: string, reason: string) => void;
  onTransfer: (id: string, dept: string) => void;
  onBatchApprove?: (
    ids: string[],
    score?: number,
    passComment?: string,
    isFinal?: boolean,
    scoreById?: Record<string, number>
  ) => void;
  onBatchReject?: (ids: string[], reason: string) => void;
  onEditDraft: (report: SpeedReport) => void;
  onDeleteReport?: (id: string) => void;
  onSelectRelatedReport?: (report: SpeedReport) => void;
  onToast: (msg: string) => void;
  rejectStatusLabel?: '已驳回' | '被驳回';
}

export const DetailModal: React.FC<DetailModalProps> = ({
  report,
  allReports = [],
  onClose,
  userRole,
  allowAuditActions = false,
  auditOnlyPreview = false,
  isFinalAudit = true,
  legacyAuditPass = false,
  onApprove,
  onReject,
  onTransfer,
  onBatchApprove,
  onBatchReject,
  onEditDraft,
  onDeleteReport,
  onSelectRelatedReport,
  onToast,
  rejectStatusLabel = '被驳回',
}) => {
  const [showRejectInput, setShowRejectInput] = useState<boolean>(false);
  const [rejectReason, setRejectReason] = useState<string>('信息不完整。请补充政策原文链接和群众反馈截图后重新提交。');

  const [showTransferPicker, setShowTransferPicker] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [selectedDept, setSelectedDept] = useState<string>(DEPARTMENT_OPTIONS[0]);

  // Mobile Audit Operations State（对齐客户管理端审核结论：评分 + 可选评语）
  const AUDIT_SCORE_OPTIONS = [5, 3.5, 3, 1, 0] as const;
  const [matchLinkInput, setMatchLinkInput] = useState<string>('');
  const [hasMatched, setHasMatched] = useState<boolean>(false);
  const [auditSheetMode, setAuditSheetMode] = useState<'pass' | 'reject' | null>(null);
  const [auditPassScore, setAuditPassScore] = useState<number>(5);
  const [auditPassComment, setAuditPassComment] = useState('');
  /** 同源各条独立评分（终审）；主单默认与底部评分同步 */
  const [scoreById, setScoreById] = useState<Record<string, number>>({});
  const [rejectReasonCategory, setRejectReasonCategory] = useState<RejectTypeValue | ''>('');
  /** 仅补充说明，类型前缀只读 */
  const [rejectSupplement, setRejectSupplement] = useState('');
  const [previewDetailReport, setPreviewDetailReport] = useState<SpeedReport | null>(null);
  const canAudit = allowAuditActions && !auditOnlyPreview && report?.status === 'pending_audit';
  const canEdit = !auditOnlyPreview && report?.status === 'rejected';
  const showPerItemScore = canAudit && isFinalAudit && !legacyAuditPass;

  // Selected matched reports for batch audit
  const [selectedMatchedIds, setSelectedMatchedIds] = useState<string[]>([]);
  const [batchAuditTogether, setBatchAuditTogether] = useState<boolean>(true);

  // Tab state: 'audit_details' (审核详情) vs 'flow_status' (流转状态)
  const [activeTab, setActiveTab] = useState<'audit_details' | 'flow_status'>('audit_details');

  React.useEffect(() => {
    if (report) {
      const initialMatchLink = report.matchedLink?.trim() || '';
      setMatchLinkInput(initialMatchLink);
      setHasMatched(Boolean(initialMatchLink));
      setAuditSheetMode(null);
      setAuditPassScore(5);
      setAuditPassComment('');
      setPreviewDetailReport(null);
      setActiveTab('audit_details');

      // Pre-select pending reports that match by link or address
      const initialPendingIds = allReports
        .filter((r) => {
          if (!initialMatchLink || r.id === report.id || r.status !== 'pending_audit') return false;
          const rLink = (r.matchedLink || '').trim().toLowerCase();
          const targetLink = initialMatchLink.toLowerCase();
          const isLinkMatch =
            Boolean(rLink) &&
            (rLink === targetLink || rLink.includes(targetLink) || targetLink.includes(rLink));
          const isAddressMatch =
            Boolean(r.address) &&
            Boolean(report.address) &&
            r.address.trim().toLowerCase() === report.address.trim().toLowerCase();
          return isLinkMatch || isAddressMatch;
        })
        .map((r) => r.id);

      const initialScores: Record<string, number> = { [report.id]: 5 };
      initialPendingIds.forEach((id) => {
        initialScores[id] = 5;
      });
      setScoreById(initialScores);
      setSelectedMatchedIds(initialPendingIds);
      setBatchAuditTogether(true);
    }
  }, [report?.id, report?.matchedLink, allReports]);

  if (!report) return null;

  // Link precision matching reports
  const normalizedMatchLink = matchLinkInput.trim().toLowerCase();
  const matchedReports = allReports.filter((r) => {
    if (!normalizedMatchLink) return false;
    const rLink = (r.matchedLink || '').trim().toLowerCase();
    const isLinkMatch =
      Boolean(rLink) &&
      (rLink === normalizedMatchLink ||
        rLink.includes(normalizedMatchLink) ||
        normalizedMatchLink.includes(rLink));
    const isAddressMatch =
      Boolean(r.address) &&
      Boolean(report.address) &&
      r.address.trim().toLowerCase() === report.address.trim().toLowerCase();
    return isLinkMatch || isAddressMatch;
  });

  const visibleMatchReports = Array.from(
    new Map(
      matchedReports
        .filter((item) => item.id !== report.id)
        .map((item) => [item.id, item])
    ).values()
  );
  const matchedPendingReports = visibleMatchReports.filter((r) => r.status === 'pending_audit');
  const matchedCount = matchedPendingReports.length;

  const sourceLink = (matchLinkInput || report.matchedLink || '').trim();
  const formattedSourceUrl = sourceLink
    ? sourceLink.startsWith('http://') || sourceLink.startsWith('https://')
      ? sourceLink
      : `https://${sourceLink}`
    : '';

  const activeSelectedIds = selectedMatchedIds.filter((id) =>
    matchedPendingReports.some((r) => r.id === id)
  );
  const isBatchMode = Boolean(canAudit && batchAuditTogether && activeSelectedIds.length > 0);
  const targetBatchIds = isBatchMode ? [report.id, ...activeSelectedIds] : [report.id];
  const totalAuditCount = targetBatchIds.length;
  const showMatchedResults = hasMatched && Boolean(normalizedMatchLink);
  /** 底部/批量评分：同步到主单 + 上方全部待审同源（单条改分不回写） */
  const batchScoreSyncIds = [report.id, ...matchedPendingReports.map((r) => r.id)];
  const applyBatchScore = (score: number) => {
    setAuditPassScore(score);
    setScoreById((prev) => {
      const next = { ...prev };
      batchScoreSyncIds.forEach((id) => {
        next[id] = score;
      });
      return next;
    });
  };
  const applyRejectType = (nextType: string) => {
    const matched = REJECT_TYPE_OPTIONS.find((item) => item.value === nextType);
    if (!matched) return;
    if (matched.value === rejectReasonCategory) {
      setRejectReasonCategory('');
      setRejectSupplement('');
      return;
    }
    setRejectReasonCategory(matched.value);
  };

  const handleSubmitAudit = (conclusion: 'pass' | 'reject') => {
    if (!canAudit) return;
    if (conclusion === 'pass') {
      if (legacyAuditPass) {
        const legacyScore = report.score ?? 92;
        if (isBatchMode && onBatchApprove) {
          onBatchApprove(targetBatchIds, legacyScore, undefined, true);
        } else {
          onApprove(report.id, legacyScore, undefined, true);
        }
        onToast(`已提交审核通过${isBatchMode ? ` (共${totalAuditCount}条)` : ''}`);
        setAuditSheetMode(null);
        onClose();
        return;
      }
      const passComment = auditPassComment.trim().slice(0, 100) || undefined;
      const score = isFinalAudit ? auditPassScore : undefined;
      if (isBatchMode && onBatchApprove) {
        const batchScores: Record<string, number> = { ...scoreById, [report.id]: score ?? 5 };
        targetBatchIds.forEach((id) => {
          if (batchScores[id] == null) batchScores[id] = score ?? 5;
        });
        onBatchApprove(targetBatchIds, score, passComment, isFinalAudit, batchScores);
      } else {
        onApprove(report.id, score, passComment, isFinalAudit);
      }
      onToast(
        isFinalAudit
          ? `已提交审核通过${isBatchMode ? ` (共${totalAuditCount}条)` : ''}`
          : `已通过，进入下一审核节点${isBatchMode ? ` (共${totalAuditCount}条)` : ''}`
      );
      setAuditSheetMode(null);
      onClose();
    } else {
      if (!rejectReasonCategory) {
        onToast('请选择驳回原因');
        return;
      }
      const fullReason = buildRejectDetail(rejectReasonCategory, rejectSupplement);
      if (isBatchMode && onBatchReject) {
        onBatchReject(targetBatchIds, fullReason);
      } else {
        onReject(report.id, fullReason);
      }
      onToast(`已提交驳回${isBatchMode ? ` (共${totalAuditCount}条)` : ''}`);
      setAuditSheetMode(null);
      onClose();
    }
  };

  const handleConfirmReject = () => {
    if (!rejectReason.trim()) {
      onToast('请输入驳回修改的原因');
      return;
    }
    onReject(report.id, rejectReason);
    setShowRejectInput(false);
    onClose();
  };

  const handleConfirmTransfer = () => {
    onTransfer(report.id, selectedDept);
    setShowTransferPicker(false);
    onClose();
  };

  const getStatusBadge = () => {
    switch (report.status) {
      case 'pending_audit':
        return <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-xs font-bold shadow-xs">待审核</span>;
      case 'auditing':
        return <span className="px-2.5 py-1 rounded-lg bg-sky-500 text-white text-xs font-bold shadow-xs">审核中</span>;
      case 'approved':
        return <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-xs font-bold shadow-xs">已采纳</span>;
      case 'rejected':
        return <span className="px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs font-bold shadow-xs">{rejectStatusLabel}</span>;
      case 'pending_transfer':
        return <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-xs font-bold shadow-xs">待转办</span>;
      case 'transferred':
        return <span className="px-2.5 py-1 rounded-lg bg-blue-500 text-white text-xs font-bold shadow-xs">已转办</span>;
    }
  };

  const currentRejectReason = report.rejectReason?.replace(/^驳回原因[:：]\s*/, '');
  const fallbackRejectReason = currentRejectReason || '信息不完整。请补充政策原文链接和群众反馈截图后重新提交。';
  const shiftTime = (time: string, minutes: number) => {
    const matched = time.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/);
    if (!matched) return time;

    const [, year, month, day, hour, minute] = matched;
    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute) + minutes
    );
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };
  const finalReviewScore = report.score ?? (report.status === 'approved' ? 92 : undefined);
  const showNodeConclusion =
    allowAuditActions && report.status !== 'pending_audit' && report.status !== 'draft';
  const nodeRejected = report.status === 'rejected';
  const nodeAuditorText = '王主任 · 市委宣传部舆情科';

  const DEMO_PASS_COMMENT =
    '您好！您通过平台举报的相关线索我们已收悉。按照管理权限，请您向相关网络平台举报该类视频信息。感谢您对网络不良信息的举报！';
  const finalPassComment = (report.auditRemarks || '').trim() || DEMO_PASS_COMMENT;

  type FlowNodeItem = {
    title: string;
    actor: string;
    people?: FlowPerson[];
    status: string;
    state: string;
    time?: string;
    rejectReason?: string;
    scoreText?: string;
    /** 终审通过评语（展示在评分下方，无标题） */
    passComment?: string;
    records?: Array<{
      label: string;
      actor: string;
      people?: FlowPerson[];
      time?: string;
      status?: string;
      state?: string;
      reason?: string;
      scoreText?: string;
      passComment?: string;
    }>;
  };

  const reporterPeople = (time?: string): FlowPerson[] => [
    { name: report.author, org: report.authorDept, time },
  ];

  /** 按时间先后构建完整流转：上报→驳回→上报→通过→驳回→上报→通过→通过→通过→终审结束 */
  const buildApprovedTimeline = (): FlowNodeItem[] => {
    const t0 = report.createTime;
    const t1 = shiftTime(report.createTime, 40);
    const t2 = shiftTime(report.createTime, 80);
    const t3 = shiftTime(report.createTime, 120);
    const t4 = shiftTime(report.createTime, 160);
    const t5 = shiftTime(report.createTime, 200);
    const t6 = shiftTime(report.updateTime, -90);
    const t7 = shiftTime(report.updateTime, -45);
    const t8 = report.updateTime;
    return [
      {
        title: '提交上报',
        actor: `${report.author} · ${report.authorDept}`,
        people: reporterPeople(t0),
        status: '已提交',
        state: 'done',
        time: t0,
      },
      {
        title: '审核处理',
        actor: `王主任 · 市委宣传部舆情科 · ${t1}`,
        people: [{ name: '王主任', org: '市委宣传部舆情科', time: t1 }],
        status: rejectStatusLabel,
        state: 'rejected',
        time: t1,
        rejectReason: fallbackRejectReason,
      },
      {
        title: '提交上报',
        actor: `${report.author} · ${report.authorDept}`,
        people: reporterPeople(t2),
        status: '已提交',
        state: 'done',
        time: t2,
      },
      {
        title: '审核处理',
        actor: `王主任 · 市委宣传部舆情科 · ${t3}`,
        people: [{ name: '王主任', org: '市委宣传部舆情科', time: t3 }],
        status: '已通过',
        state: 'done',
        time: t3,
      },
      {
        title: '审核处理',
        actor: `李明 · 市网信办复核组 · ${t4}`,
        people: [{ name: '李明', org: '市网信办复核组', time: t4 }],
        status: rejectStatusLabel,
        state: 'rejected',
        time: t4,
        rejectReason: '复核未通过，请补充现场处置佐证材料后重新提交。',
      },
      {
        title: '提交上报',
        actor: `${report.author} · ${report.authorDept}`,
        people: reporterPeople(t5),
        status: '已提交',
        state: 'done',
        time: t5,
      },
      {
        title: '审核处理',
        actor: `王主任 · 市委宣传部舆情科 · ${t6}`,
        people: [{ name: '王主任', org: '市委宣传部舆情科', time: t6 }],
        status: '已通过',
        state: 'done',
        time: t6,
      },
      {
        title: '审核处理',
        actor: `李明 · 市网信办复核组 · ${t7}`,
        people: [{ name: '李明', org: '市网信办复核组', time: t7 }],
        status: '已通过',
        state: 'done',
        time: t7,
      },
      {
        title: '审核处理',
        actor: `赵宁 · 市网信办终审组 · ${t8}`,
        people: [{ name: '赵宁', org: '市网信办终审组', time: t8 }],
        status: '已通过',
        state: 'done',
        time: t8,
        scoreText: `评分：${finalReviewScore}分`,
        passComment: finalPassComment,
      },
      {
        title: '结束',
        actor: '流程结束',
        people: [{ name: '流程结束' }],
        status: '已采纳',
        state: 'done',
        time: t8,
      },
    ];
  };

  const buildSimpleTimeline = (): FlowNodeItem[] => {
    const firstAuditHandled = report.status !== 'pending_audit';

    // 待审核：只展示已提交 + 下一步待审核处理环节
    if (report.status === 'pending_audit') {
      return [
        {
          title: '提交上报',
          actor: `${report.author} · ${report.authorDept}`,
          people: reporterPeople(report.createTime),
          status: '已提交',
          state: 'done',
          time: report.createTime,
        },
        {
          title: '审核处理',
          actor: '王主任 · 市委宣传部舆情科、李审核 · 市委宣传部舆情科',
          people: [
            { name: '王主任', org: '市委宣传部舆情科' },
            { name: '李审核', org: '市委宣传部舆情科' },
          ],
          status: '待审核',
          state: 'active',
        },
      ];
    }

    const nodes: FlowNodeItem[] = [
      {
        title: '提交上报',
        actor: `${report.author} · ${report.authorDept}`,
        people: reporterPeople(report.createTime),
        status: '已提交',
        state: 'done',
        time: report.createTime,
      },
      {
        title: '审核处理',
        actor: firstAuditHandled
          ? `王主任 · 市委宣传部舆情科 · ${report.updateTime}`
          : '王主任 · 市委宣传部舆情科、李审核 · 市委宣传部舆情科',
        people: firstAuditHandled
          ? [{ name: '王主任', org: '市委宣传部舆情科', time: report.updateTime }]
          : [
              { name: '王主任', org: '市委宣传部舆情科' },
              { name: '李审核', org: '市委宣传部舆情科' },
            ],
        status: report.status === 'rejected' ? rejectStatusLabel : '已通过',
        state: report.status === 'rejected' ? 'rejected' : 'done',
        time: report.updateTime,
        rejectReason: report.status === 'rejected' ? currentRejectReason : undefined,
      },
    ];

    if (report.status === 'auditing') {
      // 审核中：已完成的环节 + 下一步待审核，不展示更后面的等待节点
      nodes.push({
        title: '审核处理',
        actor: '李明 · 市网信办复核组、周复核 · 市网信办复核组',
        people: [
          { name: '李明', org: '市网信办复核组' },
          { name: '周复核', org: '市网信办复核组' },
        ],
        status: '待审核',
        state: 'active',
      });
      return nodes;
    }

    if (report.status === 'rejected') {
      return nodes;
    }

    nodes.push(
      {
        title: '审核处理',
        actor: `李明 · 市网信办复核组 · ${report.updateTime}`,
        people: [{ name: '李明', org: '市网信办复核组', time: report.updateTime }],
        status: '已通过',
        state: 'done',
        time: report.updateTime,
      },
      {
        title: '审核处理',
        actor: `赵宁 · 市网信办终审组 · ${report.updateTime}`,
        people: [{ name: '赵宁', org: '市网信办终审组', time: report.updateTime }],
        status: '已通过',
        state: 'done',
        time: report.updateTime,
        scoreText: `评分：${finalReviewScore}分`,
        passComment: finalPassComment,
      },
      {
        title: '结束',
        actor: '流程结束',
        people: [{ name: '流程结束' }],
        status: '已采纳',
        state: 'done',
      }
    );
    return nodes;
  };

  // 时间正序节点；展示时倒序，最早节点在页面下方
  const flowNodes =
    report.status === 'approved' ? buildApprovedTimeline() : buildSimpleTimeline();
  const displayFlowNodes = [...flowNodes].reverse();

  const getFlowStatusClass = (state: string) => {
    if (state === 'done') return 'text-emerald-600 font-bold';
    if (state === 'rejected') return 'text-red-600 font-bold';
    if (state === 'active') return 'text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 font-bold';
    return 'text-slate-400 font-bold';
  };

  const renderFlowIcon = (state: string) => {
    if (state === 'done') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 z-10 bg-white" />;
    if (state === 'rejected') return <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0 z-10 bg-white" />;
    if (state === 'active') return <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0 z-10 bg-white" />;
    return (
      <span className="w-3.5 h-3.5 shrink-0 z-10 bg-white flex items-center justify-center">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
      </span>
    );
  };
  return (
    <DetailBottomSheet open={Boolean(report)} onClose={onClose}>
      {/* Scrollable Modal Content Body */}
      <div className="p-3 overflow-y-auto space-y-3 flex-1 min-h-0 text-xs">

        {/* Two Tabs Switcher: 详情信息 & 流转状态 (放在上面) */}
        <div className="grid grid-cols-2 gap-1 bg-slate-200/90 p-1 rounded-xl border border-slate-200/80 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('audit_details')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
              activeTab === 'audit_details'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>详情信息</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('flow_status')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
              activeTab === 'flow_status'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>流转状态</span>
          </button>
        </div>

        {/* Tab 1: 详情信息 */}
        {activeTab === 'audit_details' && (
          <div className="space-y-3">
            {/* Header Banner Card (移动到详情信息下面) */}
            <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-2xl p-3.5 shadow-md space-y-2">
              <h2 className="text-sm font-bold leading-snug text-slate-100 flex flex-wrap items-center gap-1.5">
                <span>{report.title}</span>
                {report.status !== 'draft' && report.identificationTag && (
                  <IdentificationBadge tag={report.identificationTag} size="sm" />
                )}
                {getStatusBadge()}
              </h2>

              <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px] text-sky-200/90">
                <span>{report.authorDept} · {report.author}</span>
                <span className="font-mono text-[10px] text-slate-400">{report.createTime}</span>
              </div>

              {/* 审核列表已驳回详情：不在标题/人名下展示驳回原因；报送侧被驳回仍展示 */}
              {rejectStatusLabel !== '已驳回' && report.status === 'rejected' && currentRejectReason && (
                <div className="rounded-xl border border-red-200 bg-red-50/95 p-2 text-red-700">
                  <div className="flex items-start space-x-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                    <p className="text-[11px] leading-relaxed">
                      <span className="font-bold">驳回原因：</span>
                      <span>{currentRejectReason}</span>
                    </p>
                  </div>
                </div>
              )}
            </div>

            {showNodeConclusion && (
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs space-y-2.5">
                <div className="flex items-center">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center space-x-1">
                    <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>本节点审核结论</span>
                  </h3>
                </div>

                {nodeRejected ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 space-y-1.5">
                    <p className="flex items-center space-x-1 text-xs font-bold text-rose-900">
                      <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>已驳回</span>
                    </p>
                    <p className="text-[11px] text-rose-700">审核人：{nodeAuditorText} · {report.updateTime}</p>
                    <p className="rounded-lg border border-rose-200/80 bg-white/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-rose-800">
                      <strong>驳回原因：</strong>{fallbackRejectReason}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 space-y-1.5">
                    <p className="flex items-center space-x-1 text-xs font-bold text-emerald-900">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>已通过</span>
                    </p>
                    <p className="text-[11px] text-emerald-700">审核人：{nodeAuditorText} · {report.updateTime}</p>
                  </div>
                )}
              </div>
            )}

            {/* Detail Information */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-slate-800 flex items-center space-x-1">
              <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
              <span>详情信息</span>
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-slate-600">
            <div className="bg-slate-50/70 p-2 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 block">事件来源</span>
              <span className="font-semibold text-slate-800 text-xs">{report.source}</span>
            </div>
            <div className="bg-slate-50/70 p-2 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 block">所属区域</span>
              <span className="font-semibold text-slate-800 text-xs">{report.district}</span>
            </div>
            <div className="bg-slate-50/70 p-2 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 block">信息类型</span>
              <span className="font-semibold text-slate-800 text-xs">{report.type}</span>
            </div>
            <div className="bg-slate-50/70 p-2 rounded-xl border border-slate-100">
              <span className="text-[10px] text-slate-400 block">发生地址</span>
              <span className="font-semibold text-slate-800 text-xs truncate block">{report.address}</span>
            </div>
          </div>

          {report.matchedLink && (
            <div className="bg-blue-50/60 p-2 rounded-xl border border-blue-100 flex items-center justify-between">
              <div className="flex items-center space-x-1.5 truncate pr-2">
                <Link2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="text-[11px] text-slate-600 font-mono truncate">{report.matchedLink}</span>
              </div>
              <a
                href={report.matchedLink}
                target="_blank"
                rel="noreferrer"
                className="px-2 py-0.5 bg-blue-600 text-white rounded-lg text-[10px] font-bold shrink-0 flex items-center shadow-2xs"
              >
                访问 <ExternalLink className="w-2.5 h-2.5 ml-0.5" />
              </a>
            </div>
          )}

          <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
            <h3 className="text-xs font-bold text-slate-800">内容摘要</h3>
            <p className="text-slate-700 leading-relaxed text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              {report.summary}
            </p>
          </div>

          <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
            <h3 className="text-xs font-bold text-slate-800">核心诉求</h3>
            <p className="text-slate-700 leading-relaxed text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              {report.coreDemand}
            </p>
          </div>

          {report.sentimentTrend && (
            <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
              <h3 className="text-xs font-bold text-slate-800">舆情态势</h3>
              <p className="text-slate-700 leading-relaxed text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                {report.sentimentTrend}
              </p>
            </div>
          )}

          <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
            <h3 className="text-xs font-bold text-slate-800">处置建议</h3>
            <p className="text-slate-700 leading-relaxed text-[11px] whitespace-pre-line bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              {report.disposalAdvice}
            </p>
          </div>
        </div>

        {/* Transferred notice if transferred */}
        {report.status === 'transferred' && report.transferredDept && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 text-blue-800 space-y-1">
            <div className="font-bold flex items-center space-x-1">
              <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>已成功转办至专班部门处置</span>
            </div>
            <p className="text-[11px] text-blue-700">接收部门：<span className="font-bold">{report.transferredDept}</span></p>
          </div>
        )}

        {/* ========================================================= */}
        {/* Mobile Audit Operations Card (审核操作) - Derived from PC layout */}
        {/* ========================================================= */}
        {canAudit && (
          <div className="bg-blue-50/50 rounded-2xl p-3.5 border border-blue-100 shadow-2xs space-y-3">
            {/* Header: Title and clickable source link */}
            <div className="flex items-center space-x-1.5 min-w-0">
              <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-slate-800 shrink-0">同源数据</span>
              {sourceLink ? (
                <a
                  href={formattedSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 bg-blue-100/70 hover:bg-blue-200/70 px-2 py-0.5 rounded-md font-mono text-xs font-semibold truncate min-w-0 flex-1 inline-flex items-center space-x-1 cursor-pointer transition-colors border border-blue-200/80 shadow-2xs group"
                  title={`点击跳转原文地址：${sourceLink}`}
                >
                  <span className="truncate">{sourceLink}</span>
                  <ExternalLink className="w-3 h-3 text-blue-500 group-hover:text-blue-700 shrink-0 ml-0.5" />
                </a>
              ) : (
                <span className="text-slate-400 text-xs italic">暂无链接</span>
              )}
            </div>

            {/* Batch Audit Checkbox Controller Bar */}
            {matchedPendingReports.length > 0 && (
              <div className="flex items-center justify-between bg-blue-100/70 border border-blue-200 rounded-xl px-3 py-2 shadow-2xs">
                <label className="flex items-center space-x-2 cursor-pointer select-none text-xs font-bold text-blue-950">
                  <input
                    type="checkbox"
                    checked={
                      batchAuditTogether &&
                      activeSelectedIds.length > 0 &&
                      activeSelectedIds.length === matchedPendingReports.length
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setBatchAuditTogether(true);
                        const ids = matchedPendingReports.map((r) => r.id);
                        setSelectedMatchedIds(ids);
                        if (showPerItemScore) {
                          setScoreById((prev) => {
                            const next = { ...prev };
                            ids.forEach((id) => {
                              if (next[id] == null) next[id] = auditPassScore;
                            });
                            return next;
                          });
                        }
                      } else {
                        setBatchAuditTogether(false);
                        setSelectedMatchedIds([]);
                      }
                    }}
                    className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-600"
                  />
                  <span>勾选是否一起批量审核</span>
                </label>
                <div className="flex items-center space-x-2 text-[11px]">
                  <span
                    className={
                      activeSelectedIds.length > 0 && batchAuditTogether
                        ? 'text-blue-700 font-bold'
                        : 'text-slate-500'
                    }
                  >
                    已勾选 {batchAuditTogether ? activeSelectedIds.length : 0}/{matchedPendingReports.length} 条待审
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        activeSelectedIds.length === matchedPendingReports.length &&
                        batchAuditTogether
                      ) {
                        setSelectedMatchedIds([]);
                        setBatchAuditTogether(false);
                      } else {
                        const ids = matchedPendingReports.map((r) => r.id);
                        setSelectedMatchedIds(ids);
                        setBatchAuditTogether(true);
                        if (showPerItemScore) {
                          setScoreById((prev) => {
                            const next = { ...prev };
                            ids.forEach((id) => {
                              if (next[id] == null) next[id] = auditPassScore;
                            });
                            return next;
                          });
                        }
                      }
                    }}
                    className="text-blue-600 hover:text-blue-700 underline text-[11px] font-medium cursor-pointer"
                  >
                    {activeSelectedIds.length === matchedPendingReports.length && batchAuditTogether
                      ? '取消全选'
                      : '全选'}
                  </button>
                </div>
              </div>
            )}

            {/* Matched Reports List */}
            <div className="space-y-2 pt-0.5">
              {visibleMatchReports.length > 0 ? (
                visibleMatchReports.map((item) => {
                  const isPending = item.status === 'pending_audit';
                  const isChecked =
                    isPending && batchAuditTogether && activeSelectedIds.includes(item.id);

                  return (
                    <div
                      key={item.id}
                      className={`bg-white rounded-xl p-2.5 sm:p-3 border transition-all space-y-1.5 shadow-2xs ${
                        isChecked
                          ? 'border-blue-400 bg-blue-50/30 ring-1 ring-blue-400/30'
                          : 'border-slate-200/80 hover:border-blue-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {/* Checkbox for selecting this item for batch audit */}
                        {canAudit && (
                          <div className="pt-0.5 shrink-0">
                            {isPending ? (
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setSelectedMatchedIds((prev) => {
                                    const next = checked
                                      ? [...new Set([...prev, item.id])]
                                      : prev.filter((id) => id !== item.id);
                                    if (checked && !batchAuditTogether) {
                                      setBatchAuditTogether(true);
                                    }
                                    return next;
                                  });
                                  if (checked && showPerItemScore) {
                                    setScoreById((prev) =>
                                      prev[item.id] != null
                                        ? prev
                                        : { ...prev, [item.id]: auditPassScore }
                                    );
                                  }
                                }}
                                className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-600"
                                title="勾选是否一起批量审核该条同源数据"
                              />
                            ) : (
                              <span
                                className="w-4 h-4 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-[9px] text-slate-400 font-bold"
                                title="该数据非待审核状态，无需批量合并"
                              >
                                -
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            {/* 1. 标题设置为高亮可点击状态 */}
                            <button
                              type="button"
                              onClick={() => setPreviewDetailReport(item)}
                              className="text-left font-bold text-xs sm:text-[13px] text-blue-600 hover:text-blue-700 hover:underline active:opacity-75 transition-colors line-clamp-1 flex-1 cursor-pointer"
                              title="点击查看该条数据详情"
                            >
                              {item.title}
                            </button>

                            <div className="flex items-center space-x-1 shrink-0">
                              {item.status === 'pending_audit' ? (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                    isChecked
                                      ? 'bg-blue-100 text-blue-700 border-blue-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                  }`}
                                >
                                  {isChecked ? '同步审核' : '待审核'}
                                </span>
                              ) : item.status === 'approved' ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  已采纳
                                </span>
                              ) : item.status === 'rejected' ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                                  {rejectStatusLabel}
                                </span>
                              ) : null}

                              {/* 研判标签 */}
                              <div className="shrink-0">
                                <IdentificationBadge
                                  tag={item.identificationTag || 'suspected_first'}
                                  size="xs"
                                />
                              </div>
                            </div>
                          </div>

                          {/* 机构与时间副信息 */}
                          <div className="flex items-center justify-between text-[11px] text-slate-400 font-normal">
                            <div className="flex items-center space-x-1.5 truncate">
                              <span>{item.authorDept || '台中市网信办'}</span>
                              <span>·</span>
                              <span>{item.author || '网格员'}</span>
                              <span>·</span>
                              <span className="font-mono">{item.createTime}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewDetailReport(item)}
                              className="text-[10px] text-slate-400 hover:text-blue-600 shrink-0 ml-1 underline cursor-pointer"
                            >
                              查看详情
                            </button>
                          </div>

                          {/* 仅微调：默认跟底部评分，点选后只改本条 */}
                          {showPerItemScore && isPending && (
                            <div className="flex items-center gap-1.5 pt-0.5">
                              <span className="text-[10px] text-slate-400 shrink-0">分</span>
                              <div className="flex flex-wrap items-center gap-1">
                                {AUDIT_SCORE_OPTIONS.map((sc) => {
                                  const itemScore = scoreById[item.id] ?? auditPassScore;
                                  return (
                                    <button
                                      key={sc}
                                      type="button"
                                      onClick={() =>
                                        setScoreById((prev) => ({ ...prev, [item.id]: sc }))
                                      }
                                      className={`min-w-7 px-1 py-0.5 rounded text-[10px] font-bold border transition-all ${
                                        itemScore === sc
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : 'bg-slate-50 text-slate-600 border-slate-200'
                                      }`}
                                    >
                                      {sc}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-3 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-100">
                  暂未检索到该链接关联的匹配速报
                </div>
              )}
            </div>
          </div>
        )}
          </div>
        )}

        {/* Tab 2: 流转状态 */}
        {activeTab === 'flow_status' && (
          <div className="space-y-3">
            {/* Flow Status Timeline Card (流转状态) - Matching PC layout */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-slate-800 flex items-center space-x-1">
              <History className="w-3.5 h-3.5 text-blue-600" />
              <span>流转状态</span>
            </h3>
          </div>

          <div className="space-y-3 pl-2 pt-1 relative">
            {displayFlowNodes.map((node, index) => (
              <div
                key={`${node.title}-${index}`}
                className={`flex items-start space-x-2.5 relative ${
                  index < displayFlowNodes.length - 1
                    ? "after:absolute after:left-[7px] after:top-4 after:bottom-[-12px] after:w-0.5 after:bg-slate-200"
                    : ''
                }`}
              >
                <div className="mt-0.5">
                  {renderFlowIcon(node.state)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
                    <span>{node.title}</span>
                    {node.status && node.records && (
                      <span className={`text-[10px] shrink-0 ${getFlowStatusClass(node.state)}`}>
                        {node.status}
                      </span>
                    )}
                  </div>
                  {node.records ? (
                    <div className="mt-1.5 space-y-1.5">
                      {node.records.map((record, recordIndex) => {
                        const recordPeople = resolveFlowPeople(record.actor, record.people);
                        const recordMode: 'pending' | 'done' =
                          isPendingLikeFlowState(record.state || node.state, record.status) &&
                          record.state !== 'rejected' &&
                          record.state !== 'done'
                            ? 'pending'
                            : 'done';
                        return (
                          <div
                            key={`${node.title}-${record.label}-${recordIndex}`}
                            className="rounded-xl border border-slate-100 bg-slate-50/80 p-2 space-y-1.5"
                          >
                            {record.label ? (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-slate-700">{record.label}</span>
                                {record.status && (
                                  <span
                                    className={`text-[10px] shrink-0 ${getFlowStatusClass(
                                      record.state || node.state
                                    )}`}
                                  >
                                    {record.status}
                                  </span>
                                )}
                              </div>
                            ) : null}
                            <div className="flex items-start justify-between gap-2">
                              <PersonListDisplay people={recordPeople} mode={recordMode} />
                              {record.status && !record.label && (
                                <span
                                  className={`text-[10px] shrink-0 ${getFlowStatusClass(
                                    record.state || node.state
                                  )}`}
                                >
                                  {record.status}
                                </span>
                              )}
                            </div>
                            {record.reason && (
                              <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-[10px] leading-relaxed text-red-700">
                                <span className="font-bold">驳回原因：</span>
                                <span>{record.reason}</span>
                              </div>
                            )}
                            {record.scoreText && (
                              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-[10px] leading-relaxed text-emerald-700">
                                <span className="font-bold">{record.scoreText}</span>
                              </div>
                            )}
                            {record.passComment && (
                              <div className="rounded-lg border border-slate-200 bg-white p-2 text-[10px] leading-relaxed text-slate-600 whitespace-pre-wrap break-words">
                                {record.passComment}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    (() => {
                      const nodePeople = resolveFlowPeople(node.actor, node.people);
                      const nodeMode: 'pending' | 'done' =
                        isPendingLikeFlowState(node.state, node.status) &&
                        node.state !== 'rejected' &&
                        node.state !== 'done'
                          ? 'pending'
                          : 'done';
                      const hideEndWaiting =
                        node.title === '结束' && (!node.status || node.status === '等待结论');
                      return (
                        <div className="mt-1.5 rounded-xl border border-slate-100 bg-slate-50/80 p-2 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <PersonListDisplay people={nodePeople} mode={nodeMode} />
                            {node.status && !hideEndWaiting && (
                              <span className={`text-[10px] shrink-0 ${getFlowStatusClass(node.state)}`}>
                                {node.status}
                              </span>
                            )}
                          </div>
                          {node.rejectReason && (
                            <div className="rounded-xl border border-red-200 bg-red-50 p-2 text-[11px] leading-relaxed text-red-700">
                              <span className="font-bold">驳回原因：</span>
                              <span>{node.rejectReason}</span>
                            </div>
                          )}
                          {node.scoreText && (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-[11px] leading-relaxed text-emerald-700">
                              <span className="font-bold">{node.scoreText}</span>
                            </div>
                          )}
                          {node.passComment && (
                            <div className="rounded-xl border border-slate-200 bg-white p-2 text-[11px] leading-relaxed text-slate-600 whitespace-pre-wrap break-words">
                              {node.passComment}
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}
                </div>
              </div>
            ))}
          </div>

        </div>
          </div>
        )}

      </div>

      {/* Bottom Actions Bar：终审评分/评语/操作同一区，改分同步上方同源 */}
      {(canAudit || canEdit || (report.status === 'pending_audit' && onDeleteReport)) && (
        <div className="bg-white p-3 border-t border-slate-200 shrink-0 shadow-lg space-y-2.5">
          {canAudit ? (
            <>
              {showPerItemScore && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-amber-900">审核评分</span>
                      {matchedPendingReports.length > 0 && (
                        <span className="ml-1.5 text-[10px] text-slate-500">
                          同步上方 {matchedPendingReports.length} 条同源
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {AUDIT_SCORE_OPTIONS.map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() => applyBatchScore(score)}
                          className={`min-w-8 px-1.5 py-1 rounded-md text-[11px] font-bold border transition-all ${
                            auditPassScore === score
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {score}分
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white overflow-hidden focus-within:border-emerald-500 transition-colors">
                    <textarea
                      rows={2}
                      value={auditPassComment}
                      maxLength={100}
                      onChange={(e) => setAuditPassComment(e.target.value.slice(0, 100))}
                      placeholder="评语（可选）"
                      aria-label="审核评语"
                      className="w-full px-2.5 pt-2 pb-1 border-0 bg-transparent text-xs text-slate-700 focus:outline-none resize-none placeholder:text-slate-400"
                    />
                    <div className="px-2.5 pb-1 text-right text-[10px] tabular-nums text-slate-400 leading-none">
                      {auditPassComment.length}/100
                    </div>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRejectReasonCategory('');
                    setRejectSupplement('');
                    setAuditSheetMode('reject');
                  }}
                  className="py-3 px-4 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center space-x-1.5 transition-all active:scale-[0.99]"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{isBatchMode ? `批量驳回 (${totalAuditCount}条)` : '驳回'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (showPerItemScore) {
                      // 内部终审：底部已含评分与评语，直接提交
                      handleSubmitAudit('pass');
                      return;
                    }
                    // 外部/前置：保留通过确认弹层
                    setAuditPassComment('');
                    setAuditSheetMode('pass');
                  }}
                  className="py-3 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center space-x-1.5 transition-all active:scale-[0.99]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isBatchMode ? `批量通过 (${totalAuditCount}条)` : '通过'}</span>
                </button>
              </div>
            </>
          ) : canEdit ? (
            <div className="flex items-center space-x-2">
              {onDeleteReport && (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex-1 py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs rounded-xl flex items-center justify-center space-x-1.5 transition-colors border border-red-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>删除</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onEditDraft(report);
                  onClose();
                }}
                className={`${onDeleteReport ? 'flex-[1.4]' : 'w-full'} py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 shadow-sm transition-colors cursor-pointer`}
              >
                <Edit3 className="w-4 h-4" />
                <span>修改补充</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs rounded-xl flex items-center justify-center space-x-1 transition-colors border border-red-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" />
              <span>删除</span>
            </button>
          )}
        </div>
      )}

      {showDeleteConfirm && onDeleteReport && (
        <RecallConfirmDialog
          title={canEdit ? '确认删除这条被驳回速报？' : '确认删除这条待审核速报？'}
          message="删除后不可恢复，请谨慎操作。"
          cancelLabel="取消"
          confirmLabel="确认删除"
          variant="danger"
          onCancel={() => setShowDeleteConfirm(false)}
          onConfirm={() => {
            onDeleteReport(report.id);
            setShowDeleteConfirm(false);
            onClose();
          }}
        />
      )}

      {auditSheetMode && (
        <div
          className="absolute inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuditSheetMode(null);
          }}
        >
          <div className="bg-white w-full rounded-t-3xl p-3.5 border-t border-slate-200 shadow-2xl space-y-3 animate-in slide-in-from-bottom duration-200">
            <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto" />

            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-1.5">
                {auditSheetMode === 'pass' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600" />
                )}
                <span className="text-xs font-bold text-slate-900">
                  {auditSheetMode === 'pass' ? '审核通过' : '驳回重修'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAuditSheetMode(null)}
                className="px-2 py-1 text-[11px] font-semibold text-slate-500 rounded-lg hover:bg-slate-100"
              >
                取消
              </button>
            </div>

            {auditSheetMode === 'pass' ? (
              legacyAuditPass ? (
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3 text-[11px] leading-relaxed text-emerald-800">
                  确认后将审核通过并进入下一处理节点。
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-blue-100 bg-blue-50/80 p-3 text-[11px] leading-relaxed text-blue-700">
                    当前为前置审核，通过后进入下一审核节点。
                  </div>
                  <div className="rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:border-emerald-500 transition-colors">
                    <textarea
                      rows={2}
                      value={auditPassComment}
                      maxLength={100}
                      onChange={(e) => setAuditPassComment(e.target.value.slice(0, 100))}
                      placeholder="请输入评语（可选）"
                      aria-label="审核评语"
                      className="w-full px-3 pt-2.5 pb-1 border-0 bg-transparent text-xs text-slate-700 focus:outline-none resize-none placeholder:text-slate-400"
                    />
                    <div className="px-3 pb-1.5 text-right text-[10px] tabular-nums text-slate-400 leading-none">
                      {auditPassComment.length}/100
                    </div>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-700 block">驳回原因</label>
                <div className="rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:border-red-500 transition-colors">
                  {rejectReasonCategory ? (
                    <div className="px-3 pt-2.5 pb-2 space-y-1.5">
                      <div className="text-xs font-semibold text-rose-700 leading-relaxed select-none">
                        {getRejectTemplate(rejectReasonCategory)}
                      </div>
                      <textarea
                        rows={3}
                        value={rejectSupplement}
                        onChange={(e) => setRejectSupplement(e.target.value)}
                        placeholder="请补充详细原因与整改要求…"
                        className="w-full p-0 border-0 bg-transparent text-xs text-slate-800 focus:outline-none resize-none placeholder:text-slate-400"
                      />
                    </div>
                  ) : (
                    <div className="px-3 py-3 text-xs text-slate-400 select-none">请选择驳回原因</div>
                  )}
                  <div className="flex flex-wrap gap-1.5 px-2.5 py-2 border-t border-slate-100 bg-slate-50/80">
                    {REJECT_TYPE_OPTIONS.map((item) => {
                      const active = rejectReasonCategory === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => applyRejectType(item.value)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all ${
                            active
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-600 border-slate-200'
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

            <button
              type="button"
              onClick={() => handleSubmitAudit(auditSheetMode)}
              disabled={auditSheetMode === 'reject' && !rejectReasonCategory}
              className={`w-full py-3 px-4 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center space-x-1.5 transition-all active:scale-[0.99] ${
                auditSheetMode === 'pass'
                  ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                  : rejectReasonCategory
                    ? 'bg-red-600 hover:bg-red-700 active:bg-red-800'
                    : 'bg-red-300/80 cursor-not-allowed'
              }`}
            >
              {auditSheetMode === 'pass' ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isBatchMode ? `确认批量审核通过 (共${totalAuditCount}条)` : '确认审核通过'}</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4" />
                  <span>{isBatchMode ? `确认批量驳回重修 (共${totalAuditCount}条)` : '确认驳回重修'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. 点击匹配项标题后弹出的速报详情弹窗 (限制在模拟器内) */}
      {/* ========================================================= */}
      {previewDetailReport && (
        <DetailBottomSheet
          open
          onClose={() => setPreviewDetailReport(null)}
          zIndexClassName="z-[60]"
          panelClassName="bg-white"
        >
          <div className="flex flex-col overflow-hidden min-h-0 flex-1">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 via-sky-600 to-cyan-600 text-white px-3.5 py-3 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold truncate">速报详情</h3>
                <p className="text-[10px] text-white/80 font-mono truncate">
                  编号: {previewDetailReport.id}
                </p>
              </div>

              <div className="flex items-center space-x-1.5 shrink-0">
                {previewDetailReport.identificationTag && (
                  <IdentificationBadge
                    tag={previewDetailReport.identificationTag}
                    size="xs"
                  />
                )}
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs text-slate-700">
              {/* Title & Tag */}
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold border border-blue-200/60">
                    {previewDetailReport.category || '舆情速报'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    网格: {previewDetailReport.gridCode || 'WH-02-14'}
                  </span>
                </div>
                <h4 className="text-xs sm:text-[13px] font-extrabold text-slate-900 leading-snug">
                  {previewDetailReport.title}
                </h4>
              </div>

              {/* Basic Meta Grid */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">上报人 / 部门</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                    {previewDetailReport.author} ({previewDetailReport.authorDept || '台中市网信办'})
                  </span>
                </div>
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">上报时间</span>
                  <span className="font-mono font-semibold text-slate-800 mt-0.5 block truncate">
                    {previewDetailReport.createTime}
                  </span>
                </div>
              </div>

              {/* Address */}
              {previewDetailReport.address && (
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-100 flex items-start space-x-1.5 text-[11px]">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <span className="text-slate-400 text-[10px] block">发生地址</span>
                    <span className="font-medium text-slate-800 break-words">{previewDetailReport.address}</span>
                  </div>
                </div>
              )}

              {/* Matched Link */}
              {previewDetailReport.matchedLink && (
                <div className="bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-blue-700 font-bold text-[10px] flex items-center space-x-1">
                      <Link2 className="w-3 h-3 text-blue-600" />
                      <span>关联存证链接</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText?.(previewDetailReport.matchedLink || '');
                        onToast('已复制关联链接');
                      }}
                      className="text-blue-600 hover:text-blue-800 text-[10px] font-medium flex items-center gap-0.5"
                    >
                      <span>复制</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="font-mono text-slate-700 text-[10.5px] break-all bg-white p-2 rounded-lg border border-blue-100">
                    {previewDetailReport.matchedLink}
                  </p>
                </div>
              )}

              {/* Summary / Content */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-800 flex items-center space-x-1">
                  <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>速报内容及事件摘要</span>
                </label>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-xs text-slate-700 leading-relaxed">
                  {previewDetailReport.summary || '暂无详细摘要内容'}
                </div>
              </div>

              {/* Core Demand */}
              {previewDetailReport.coreDemand && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-800 flex items-center space-x-1">
                    <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                    <span>核心诉求</span>
                  </label>
                  <div className="bg-amber-50/50 p-2 rounded-xl border border-amber-100 text-xs text-amber-900 leading-relaxed">
                    {previewDetailReport.coreDemand}
                  </div>
                </div>
              )}

              {/* Disposal Advice */}
              {previewDetailReport.disposalAdvice && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-800 flex items-center space-x-1">
                    <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>处置建议</span>
                  </label>
                  <div className="bg-emerald-50/50 p-2 rounded-xl border border-emerald-100 text-xs text-emerald-900 leading-relaxed">
                    {previewDetailReport.disposalAdvice}
                  </div>
                </div>
              )}

              {/* Identification Reason */}
              {previewDetailReport.identificationReason && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-800 flex items-center space-x-1">
                    <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                    <span>智能识别研判说明</span>
                  </label>
                  <div className="bg-indigo-50/50 p-2 rounded-xl border border-indigo-100 text-xs text-indigo-900 leading-relaxed">
                    {previewDetailReport.identificationReason}
                  </div>
                </div>
              )}
            </div>
          </div>
        </DetailBottomSheet>
      )}

    </DetailBottomSheet>
  );
};
