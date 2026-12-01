import React, { useEffect, useMemo, useState } from 'react';
import {
  PageId,
  NoticeItem,
  NoticeCategory,
  NoticePriority,
  NoticeStatus,
  NewNoticeFormData,
  Attachment
} from '../types';

import {
  getStoredNotices,
  saveStoredNotices,
  createNoticeItem
} from '../services/noticeService';
import { AttachmentPreviewModal } from '../components/AttachmentPreviewModal';
import { DateRangeField } from '../components/DateRangeField';
import { NoticeRecipientSelector } from '../components/NoticeRecipientSelector';
import { NoticeReadStatusTracker } from '../components/NoticeReadStatusTracker';
import { PaginationBar } from '../components/PaginationBar';
import {
  NOTICE_AVAILABLE_ORGS,
  getDefaultPersonnelForOrgs
} from '../data/noticeRecipients';
import {
  Megaphone,
  Plus,
  Search,
  Flame,
  AlertCircle,
  FileText,
  CheckCircle2,
  Clock,
  Send,
  Eye,
  Edit,
  Trash2,
  RotateCcw,
  Download,
  Users,
  Building2,
  ShieldAlert,
  ShieldCheck,
  Award,
  Layers,
  FileCheck,
  Check,
  X,
  Printer,
  ChevronRight,
  ChevronLeft,
  Filter,
  Share2,
  Paperclip,
  BellRing,
  HelpCircle,
  ArrowLeft,
  ExternalLink,
  ChevronDown,
  Info,
  CheckSquare,
  Square,
  Upload,
  FileSpreadsheet,
  Image as ImageIcon
} from 'lucide-react';

interface NoticeManagementProps {
  onNavigate: (page: PageId) => void;
  currentUser?: string;
  currentOrg?: string;
}

const AVAILABLE_ORGS = NOTICE_AVAILABLE_ORGS;

export const NoticeManagement: React.FC<NoticeManagementProps> = ({
  onNavigate,
  currentUser = '张三',
  currentOrg = '台中市网信办'
}) => {
  // Master data
  const [notices, setNotices] = useState<NoticeItem[]>(() => getStoredNotices());

  // Page View state: 'list' (列表) | 'detail' (详情查看) | 'form' (新增/编辑操作)
  const [pageView, setPageView] = useState<'list' | 'detail' | 'form'>('list');
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [formTab, setFormTab] = useState<'edit' | 'preview'>('edit');
  /** 新增/编辑向导：1 起草公文 → 2 选择接收人 */
  const [formStep, setFormStep] = useState<1 | 2>(1);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);
  const [sourceBeforeEdit, setSourceBeforeEdit] = useState<'list' | 'detail'>('list');

  // List filters & view states
  const [activeTab, setActiveTab] = useState<'all' | 'mine' | 'draft'>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [publishStartDate, setPublishStartDate] = useState('');
  const [publishEndDate, setPublishEndDate] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Attachment preview & deletion modal
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);
  const [deleteConfirmNotice, setDeleteConfirmNotice] = useState<NoticeItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // File upload ref & drag-drop state
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const contentTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Form State with Linked Personnel
  const initialDefaultOrgs = ['台中市网信办', '西屯区宣传部', '北屯区宣传部', '南屯区宣传部'];
  const [formData, setFormData] = useState<NewNoticeFormData>({
    title: '',
    category: '工作提示',
    priority: '普通',
    scope: '全网信系统',
    targetOrgs: initialDefaultOrgs,
    targetPersonnelIds: getDefaultPersonnelForOrgs(initialDefaultOrgs),
    primaryPersonnelIds: [],
    isPinned: false,
    requireConfirm: false,
    expireTime: '',
    summary: '',
    content: '',
    attachments: []
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Sync to localStorage
  const updateNoticesState = (newNotices: NoticeItem[]) => {
    setNotices(newNotices);
    saveStoredNotices(newNotices);
  };

  const handleResetFilters = () => {
    setSearchKeyword('');
    setSelectedPriority('all');
    setSelectedStatus('all');
    setPublishStartDate('');
    setPublishEndDate('');
  };

  // Stat metrics calculation
  const stats = useMemo(() => {
    const total = notices.length;
    const published = notices.filter((n) => n.status === '已发布').length;
    const urgent = notices.filter(
      (n) => (n.priority === '紧急' || n.priority === '特急') && n.status === '已发布'
    ).length;
    const drafts = notices.filter((n) => n.status === '草稿').length;
    const confirmNeeded = notices.filter((n) => n.requireConfirm && n.status === '已发布').length;

    let totalRead = 0;
    let totalTarget = 0;
    notices
      .filter((n) => n.status === '已发布')
      .forEach((n) => {
        totalRead += n.readCount;
        totalTarget += n.totalTargetCount;
      });
    const avgReadRate =
      totalTarget > 0 ? ((totalRead / totalTarget) * 100).toFixed(1) : '92.4';

    return { total, published, urgent, drafts, confirmNeeded, avgReadRate };
  }, [notices]);

  /** 发布后可撤回时限（小时） */
  const RECALL_WINDOW_HOURS = 24;

  /** 拆分发布人姓名与角色（支持「姓名 (角色)」；无角色时默认管理员） */
  const resolvePublisherDisplay = (publisher: string) => {
    const raw = (publisher || '').trim();
    const matched = raw.match(/^(.*?)(?:\s*[（(]([^）)]+)[）)])\s*$/);
    if (matched) {
      return { name: matched[1].trim() || raw, role: matched[2].trim() };
    }
    return { name: raw || '—', role: '管理员' };
  };

  /** 是否为我发布的公告（撤回仅针对此类数据） */
  const isMyNotice = (item: NoticeItem) =>
    item.publisher.includes(currentUser) || item.publishOrg.includes(currentOrg);

  const parseNoticeTime = (value: string) => {
    const parsed = new Date(value.trim().replace(/-/g, '/'));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  /** 是否仍在发布后 24 小时撤回窗口内 */
  const isWithinRecallWindow = (item: NoticeItem) => {
    const publishedAt = parseNoticeTime(item.publishTime);
    if (!publishedAt) return false;
    return Date.now() - publishedAt.getTime() <= RECALL_WINDOW_HOURS * 60 * 60 * 1000;
  };

  /** 可撤回：本人发布 + 已发布 + 未超 24 小时 */
  const canRecallNotice = (item: NoticeItem) =>
    item.status === '已发布' && isMyNotice(item) && isWithinRecallWindow(item);

  const recallWindowHint = (item: NoticeItem) => {
    const publishedAt = parseNoticeTime(item.publishTime);
    if (!publishedAt) return `仅发布后 ${RECALL_WINDOW_HOURS} 小时内可撤回`;
    const remainMs = RECALL_WINDOW_HOURS * 60 * 60 * 1000 - (Date.now() - publishedAt.getTime());
    if (remainMs <= 0) return `已超过 ${RECALL_WINDOW_HOURS} 小时，不可撤回`;
    const remainH = Math.max(1, Math.ceil(remainMs / (60 * 60 * 1000)));
    return `发布后 ${RECALL_WINDOW_HOURS} 小时内可撤回（剩余约 ${remainH} 小时）`;
  };

  // Filtered notice items
  const filteredNotices = useMemo(() => {
    return notices
      .filter((item) => {
        // Tab Filter
        if (activeTab === 'mine') {
          if (!isMyNotice(item)) return false;
          // 草稿只在草稿箱；「我发布的」展示已发布/已撤回
          if (item.status === '草稿') return false;
        }
        if (activeTab === 'draft' && item.status !== '草稿') return false;
        if (activeTab === 'all' && item.status === '草稿') return false;

        // Priority Filter
        if (selectedPriority !== 'all' && item.priority !== selectedPriority) return false;

        // Status Filter
        if (selectedStatus !== 'all' && item.status !== selectedStatus) return false;

        // Publish time range (compare YYYY-MM-DD)
        const publishDate = (item.publishTime || '').slice(0, 10);
        if (publishStartDate && (!publishDate || publishDate < publishStartDate)) return false;
        if (publishEndDate && (!publishDate || publishDate > publishEndDate)) return false;

        // Keyword search
        if (searchKeyword.trim()) {
          const kw = searchKeyword.trim().toLowerCase();
          const matchTitle = item.title.toLowerCase().includes(kw);
          const matchContent = item.content.toLowerCase().includes(kw);
          const matchPublisher = item.publisher.toLowerCase().includes(kw);
          const matchOrg = item.publishOrg.toLowerCase().includes(kw);
          const matchCategory = item.category.toLowerCase().includes(kw);
          return matchTitle || matchContent || matchPublisher || matchOrg || matchCategory;
        }

        return true;
      })
      .sort((a, b) => {
        return new Date(b.publishTime).getTime() - new Date(a.publishTime).getTime();
      });
  }, [
    notices,
    activeTab,
    selectedPriority,
    selectedStatus,
    publishStartDate,
    publishEndDate,
    searchKeyword,
    currentUser,
    currentOrg
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredNotices.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedNotices = filteredNotices.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeTab,
    selectedPriority,
    selectedStatus,
    publishStartDate,
    publishEndDate,
    searchKeyword
  ]);

  // Navigation handlers
  const handleOpenDetail = (notice: NoticeItem) => {
    setSelectedNotice(notice);
    setPageView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCreate = () => {
    setFormMode('create');
    setSourceBeforeEdit('list');
    setFormTab('edit');
    setFormStep(1);
    setSelectedNotice(null);
    const defaultCreateOrgs = ['台中市网信办', '西屯区宣传部', '北屯区宣传部', '南屯区宣传部', '市公安局网安支队', '市应急管理局'];
    setFormData({
      title: '',
      category: '工作提示',
      priority: '普通',
      scope: '全网信系统',
      targetOrgs: defaultCreateOrgs,
      targetPersonnelIds: getDefaultPersonnelForOrgs(defaultCreateOrgs),
      primaryPersonnelIds: [],
      isPinned: false,
      requireConfirm: false,
      expireTime: '',
      summary: '',
      content: '',
      attachments: []
    });
    setPageView('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartEdit = (notice: NoticeItem, from: 'list' | 'detail' = 'list') => {
    if (notice.status === '已发布') {
      showToast('已发布的公告不支持直接编辑，如需修改请先撤回公文');
      return;
    }
    setSelectedNotice(notice);
    setFormMode('edit');
    setSourceBeforeEdit(from);
    setFormTab('edit');
    setFormStep(1);
    const orgs = notice.targetOrgs || [];
    setFormData({
      title: notice.title,
      category: notice.category,
      priority: notice.priority,
      scope: notice.scope,
      targetOrgs: orgs,
      targetPersonnelIds: notice.targetPersonnelIds || getDefaultPersonnelForOrgs(orgs),
      primaryPersonnelIds: notice.primaryPersonnelIds || [],
      isPinned: notice.isPinned,
      requireConfirm: notice.requireConfirm || false,
      expireTime: notice.expireTime || '',
      summary: notice.summary || '',
      content: notice.content,
      attachments: notice.attachments || []
    });
    setPageView('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const validateDraftContent = () => {
    if (!formData.title.trim()) {
      showToast('请输入公文或公告标题');
      return false;
    }
    if (!formData.content.trim()) {
      showToast('请输入正文内容');
      return false;
    }
    return true;
  };

  const goToFormStep = (step: 1 | 2) => {
    if (step === 2 && !validateDraftContent()) return;
    setFormTab('edit');
    setFormStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToList = () => {
    setPageView('list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromForm = () => {
    if (sourceBeforeEdit === 'detail' && selectedNotice) {
      setPageView('detail');
    } else {
      setPageView('list');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Next / Previous notice switcher in Detail View
  const { prevNotice, nextNotice } = useMemo(() => {
    if (!selectedNotice) return { prevNotice: null, nextNotice: null };
    const currentIndex = filteredNotices.findIndex((n) => n.id === selectedNotice.id);
    if (currentIndex === -1) return { prevNotice: null, nextNotice: null };
    return {
      prevNotice: currentIndex > 0 ? filteredNotices[currentIndex - 1] : null,
      nextNotice: currentIndex < filteredNotices.length - 1 ? filteredNotices[currentIndex + 1] : null
    };
  }, [selectedNotice, filteredNotices]);



  // Save / Submit Notice (Form Detail View)
  const handleSaveNotice = (isDraft: boolean = false) => {
    if (!validateDraftContent()) return;

    if (!isDraft) {
      const hasOrgs = (formData.targetOrgs || []).length > 0;
      const hasPeople = (formData.targetPersonnelIds || []).length > 0;
      if (!hasOrgs && !hasPeople) {
        showToast('请先选择接收单位或人员后再正式发布');
        setFormStep(2);
        return;
      }
    }

    if (formMode === 'edit' && selectedNotice) {
      const updatedItem: NoticeItem = {
        ...selectedNotice,
        title: formData.title.trim(),
        category: formData.category,
        priority: formData.priority,
        scope: formData.scope,
        targetOrgs: formData.targetOrgs.length > 0 ? formData.targetOrgs : ['全网信系统各单位'],
        targetPersonnelIds: formData.targetPersonnelIds || [],
        primaryPersonnelIds: formData.primaryPersonnelIds || [],
        isPinned: formData.isPinned,
        requireConfirm: formData.requireConfirm,
        expireTime: formData.expireTime,
        summary: formData.summary || formData.content.slice(0, 90) + '...',
        content: formData.content.trim(),
        attachments: formData.attachments || [],
        status: isDraft ? '草稿' : '已发布'
      };

      const updatedList = notices.map((item) =>
        item.id === selectedNotice.id ? updatedItem : item
      );
      updateNoticesState(updatedList);
      setSelectedNotice(updatedItem);
      if (isDraft) {
        showToast('草稿已保存');
        setActiveTab('draft');
        setPageView('list');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      showToast('公告已成功更新并同步发布');
      setPageView('detail');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const newNotice = createNoticeItem(
        formData,
        `${currentUser} (管理员)`,
        currentOrg,
        isDraft
      );
      updateNoticesState([newNotice, ...notices]);
      setSelectedNotice(newNotice);
      if (isDraft) {
        showToast('已存入草稿箱');
        setActiveTab('draft');
        setPageView('list');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      showToast('🎉 公告发布成功并已实时同步至全网各接入终端');
      setPageView('detail');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRecall = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const targetNotice = notices.find((n) => n.id === id);
    if (!targetNotice || !canRecallNotice(targetNotice)) {
      if (targetNotice && isMyNotice(targetNotice) && targetNotice.status === '已发布' && !isWithinRecallWindow(targetNotice)) {
        showToast(`发布已超过 ${RECALL_WINDOW_HOURS} 小时，不可撤回`);
      } else {
        showToast('仅可撤回本人已发布且未超 24 小时的公告');
      }
      return;
    }
    const updated = notices.map((n) =>
      n.id === id ? { ...n, status: '已撤回' as NoticeStatus } : n
    );
    updateNoticesState(updated);
    const target = updated.find((n) => n.id === id);
    if (selectedNotice && selectedNotice.id === id && target) {
      setSelectedNotice(target);
    }
    showToast('公文已撤回，各单位接收端将停止展示');
  };

  const handleDelete = (id: string) => {
    const updated = notices.filter((n) => n.id !== id);
    updateNoticesState(updated);
    setDeleteConfirmNotice(null);
    if (pageView === 'detail') {
      setPageView('list');
      setSelectedNotice(null);
    }
    showToast('公文公告已彻底删除');
  };

  const handleConfirmRead = (notice: NoticeItem) => {
    const updated = notices.map((n) => {
      if (n.id === notice.id) {
        const now = new Date();
        const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
          now.getDate()
        ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        const existingReaders = n.readers || [];
        const isAlreadyRead = existingReaders.some((r) => r.name === currentUser);
        const newReaders = isAlreadyRead
          ? existingReaders.map((r) =>
              r.name === currentUser ? { ...r, confirmed: true, readTime: timeStr } : r
            )
          : [...existingReaders, { name: currentUser, org: currentOrg, readTime: timeStr, confirmed: true }];

        return {
          ...n,
          readCount: isAlreadyRead ? n.readCount : n.readCount + 1,
          confirmCount: (n.confirmCount || 0) + 1,
          readers: newReaders
        };
      }
      return n;
    });
    updateNoticesState(updated);
    const updatedTarget = updated.find((n) => n.id === notice.id);
    if (updatedTarget) setSelectedNotice(updatedTarget);
    showToast('✓ 签收回执确认成功，已记录您的单位查阅日志');
  };

  // Helper metadata styling for Attachments (PDF, Word, Excel, Image)
  const getAttachmentMeta = (att: Attachment) => {
    const lowerName = att.name.toLowerCase();
    const type = att.type;

    if (type === 'pdf' || lowerName.endsWith('.pdf')) {
      return {
        icon: <FileText className="w-4 h-4 text-rose-600 shrink-0" />,
        badge: (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
            PDF
          </span>
        ),
        formatName: 'PDF文档',
        cardBg: 'bg-rose-50/20 border-rose-200/80 hover:border-rose-300'
      };
    }
    if (type === 'word' || lowerName.endsWith('.doc') || lowerName.endsWith('.docx')) {
      return {
        icon: <FileText className="w-4 h-4 text-blue-600 shrink-0" />,
        badge: (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
            Word
          </span>
        ),
        formatName: 'Word公文',
        cardBg: 'bg-blue-50/20 border-blue-200/80 hover:border-blue-300'
      };
    }
    if (type === 'excel' || lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx') || lowerName.endsWith('.csv')) {
      return {
        icon: <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />,
        badge: (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
            Excel
          </span>
        ),
        formatName: 'Excel表格',
        cardBg: 'bg-emerald-50/20 border-emerald-200/80 hover:border-emerald-300'
      };
    }
    if (type === 'image' || ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].some((ext) => lowerName.endsWith(ext))) {
      return {
        icon: <ImageIcon className="w-4 h-4 text-purple-600 shrink-0" />,
        badge: (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
            图片
          </span>
        ),
        formatName: '图表图片',
        cardBg: 'bg-purple-50/20 border-purple-200/80 hover:border-purple-300'
      };
    }
    return {
      icon: <FileText className="w-4 h-4 text-slate-600 shrink-0" />,
      badge: (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
          公文
        </span>
      ),
      formatName: '附件文件',
      cardBg: 'bg-slate-50 border-slate-200 hover:border-slate-300'
    };
  };

  // Upload handler for files (PDF, Word, Excel, Image)
  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newAttachments: Attachment[] = [];

    Array.from(files).forEach((file) => {
      const name = file.name;
      const lowerName = name.toLowerCase();
      let type: 'image' | 'pdf' | 'word' | 'excel' | 'link' | string = 'link';

      if (lowerName.endsWith('.pdf')) {
        type = 'pdf';
      } else if (lowerName.endsWith('.doc') || lowerName.endsWith('.docx')) {
        type = 'word';
      } else if (lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx') || lowerName.endsWith('.csv')) {
        type = 'excel';
      } else if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].some((ext) => lowerName.endsWith(ext))) {
        type = 'image';
      }

      const sizeStr =
        file.size > 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`;

      let url: string | undefined = undefined;
      try {
        url = URL.createObjectURL(file);
      } catch {
        // fallback
      }

      newAttachments.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        size: sizeStr,
        type,
        url,
        thumbnailUrl: type === 'image' ? url : undefined
      });
    });

    setFormData((prev) => ({
      ...prev,
      attachments: [...(prev.attachments || []), ...newAttachments]
    }));

    showToast(`✓ 已成功上传 ${newAttachments.length} 个附件（支持PDF/Excel/Word/图片）`);
  };

  const handleRemoveAttachment = (attId: string) => {
    setFormData((prev) => ({
      ...prev,
      attachments: (prev.attachments || []).filter((a) => a.id !== attId)
    }));
  };

  // Helper styles for Category & Priority badges
  const getCategoryBadge = (category: NoticeCategory) => {
    switch (category) {
      case '紧急通知':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center space-x-1">
            <Flame className="w-3 h-3 text-rose-600" />
            <span>紧急通知</span>
          </span>
        );
      case '业务通报':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center space-x-1">
            <FileText className="w-3 h-3 text-blue-600" />
            <span>业务通报</span>
          </span>
        );
      case '工作提示':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center space-x-1">
            <BellRing className="w-3 h-3 text-amber-600" />
            <span>工作提示</span>
          </span>
        );
      case '政策下达':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center space-x-1">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            <span>政策下达</span>
          </span>
        );
      case '系统通知':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center space-x-1">
            <Layers className="w-3 h-3 text-indigo-600" />
            <span>系统通知</span>
          </span>
        );
      case '考核公示':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 flex items-center space-x-1">
            <Award className="w-3 h-3 text-purple-600" />
            <span>考核公示</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {category}
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: NoticePriority) => {
    switch (priority) {
      case '特急':
        return <span className="px-2 py-0.5 bg-red-600 text-white text-[11px] font-extrabold rounded-md shadow-2xs">特急</span>;
      case '紧急':
        return <span className="px-2 py-0.5 bg-rose-500 text-white text-[11px] font-bold rounded-md">紧急</span>;
      case '重要':
        return <span className="px-2 py-0.5 bg-amber-500 text-white text-[11px] font-bold rounded-md">重要</span>;
      default:
        return <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[11px] font-medium rounded-md border border-slate-200">普通</span>;
    }
  };

  // =========================================================================
  // VIEW 1: NOTICE FORM OPERATION DETAIL PAGE (起草/编辑公告详情操作页)
  // =========================================================================
  if (pageView === 'form') {
    const isEdit = formMode === 'edit';
    return (
      <div className="space-y-5 animate-in fade-in duration-150">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-4 right-4 z-50 bg-[#1E5ABB] text-white px-4 py-2.5 rounded-lg shadow-xl text-xs font-bold flex items-center space-x-2 animate-in fade-in slide-in-from-top-2">
            <span>✓</span>
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Attachment preview */}
        {previewAttachment && (
          <AttachmentPreviewModal
            isOpen={true}
            onClose={() => setPreviewAttachment(null)}
            attachment={previewAttachment}
          />
        )}

        {/* Breadcrumb + 步骤条（同标题行） */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-col lg:flex-row items-start lg:items-center gap-3 lg:gap-4">
          <div className="flex items-center space-x-3 shrink-0">
            <button
              onClick={handleBackFromForm}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
              title="返回"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <button
                onClick={handleBackToList}
                className="text-slate-600 hover:text-[#1E5ABB] transition-colors cursor-pointer"
              >
                公告管理
              </button>
              <span>/</span>
              <span className="text-[#1E5ABB] font-bold">
                {isEdit ? '编辑公文公告详情' : '起草新公文公告'}
              </span>
            </div>
          </div>

          {formTab === 'edit' && (
            <div className="flex items-center justify-center gap-3 sm:gap-4 w-full lg:flex-1">
              {([
                { step: 1 as const, label: '起草公文' },
                { step: 2 as const, label: '选择接收人' }
              ]).map((item, index) => {
                const active = formStep === item.step;
                const done = formStep > item.step;
                return (
                  <React.Fragment key={item.step}>
                    {index > 0 && (
                      <div
                        className={`w-8 sm:w-12 h-px shrink-0 ${
                          done || active ? 'bg-[#1E5ABB]/40' : 'bg-slate-200'
                        }`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => goToFormStep(item.step)}
                      className={`shrink-0 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1E5ABB]/10 text-[#1E5ABB]'
                          : done
                            ? 'text-[#1E5ABB] hover:bg-blue-50'
                            : 'text-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] ${
                          active || done ? 'bg-[#1E5ABB] text-white' : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {done ? <Check className="w-3 h-3" /> : item.step}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* ==================== FORM MODE ==================== */}
        {formTab === 'edit' && formStep === 1 && (
          <div className="w-full space-y-5">
              {/* 基础信息 + 正文 + 附件：合并为一张卡片 */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-6">
                {/* 基础信息 */}
                <div className="space-y-4">
                  <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-2 border-b border-slate-100 pb-3">
                    <FileText className="w-4 h-4 text-[#1E5ABB]" />
                    <span>基础信息</span>
                  </h2>

                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
                    {/* Title */}
                    <div className="space-y-1.5 min-w-0">
                      <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                        <span className="flex items-center space-x-1">
                          <span className="text-rose-500">*</span>
                          <span>公告标题</span>
                        </span>
                        <span className="text-[11px] text-slate-400 font-normal">
                          {formData.title.length}/50 字
                        </span>
                      </label>
                      <input
                        type="text"
                        placeholder="请输入公告标题..."
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        maxLength={50}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/20 focus:border-[#1E5ABB] transition-all"
                      />
                    </div>

                    {/* Priority */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-800 flex items-center space-x-1">
                        <span className="text-rose-500">*</span>
                        <span>紧急程度</span>
                      </label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(['普通', '重要', '紧急', '特急'] as NoticePriority[]).map((prio) => (
                          <button
                            key={prio}
                            type="button"
                            onClick={() => setFormData({ ...formData, priority: prio })}
                            className={`py-2 text-center rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              formData.priority === prio
                                ? prio === '特急'
                                  ? 'bg-red-600 text-white border-red-600 shadow-2xs'
                                  : prio === '紧急'
                                  ? 'bg-rose-500 text-white border-rose-500 shadow-2xs'
                                  : prio === '重要'
                                  ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                                  : 'bg-[#1E5ABB] text-white border-[#1E5ABB] shadow-2xs'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {prio}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 正文内容 */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center pb-1">
                    <h2 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
                      <FileCheck className="w-4 h-4 text-[#1E5ABB]" />
                      <span>正文内容</span>
                      <span className="text-rose-500">*</span>
                    </h2>
                  </div>

                  <textarea
                    ref={contentTextareaRef}
                    rows={13}
                    maxLength={2000}
                    placeholder="请输入公文正文内容..."
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 leading-relaxed placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/20 focus:border-[#1E5ABB] font-sans"
                  />

                  <div className="flex items-center justify-end text-[11px] text-slate-400 pt-1">
                    <span>{formData.content.length}/2000 字</span>
                  </div>
                </div>

                {/* 公文附件 */}
                <div className="space-y-4 pt-2 border-t border-slate-100">
                {/* Hidden File Input for Real File Upload */}
                <input
                  type="file"
                  ref={fileInputRef}
                  multiple
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    handleFileUpload(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div className="flex items-center space-x-2">
                  <Paperclip className="w-4 h-4 text-[#1E5ABB]" />
                  <h2 className="text-sm font-bold text-slate-800">公文附件</h2>
                </div>

                {/* Attachment List / Drop Area */}
                {formData.attachments && formData.attachments.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {formData.attachments.map((att) => {
                        const meta = getAttachmentMeta(att);
                        return (
                          <div
                            key={att.id}
                            className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${meta.cardBg}`}
                          >
                            <div className="flex items-center space-x-2.5 truncate min-w-0 pr-2">
                              <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 shrink-0 flex items-center justify-center shadow-2xs overflow-hidden">
                                {att.type === 'image' && att.thumbnailUrl ? (
                                  <img src={att.thumbnailUrl} alt={att.name} className="w-full h-full object-cover" />
                                ) : (
                                  meta.icon
                                )}
                              </div>
                              <div className="truncate min-w-0">
                                <div className="flex items-center space-x-1.5">
                                  {meta.badge}
                                  <span className="font-bold text-xs text-slate-800 truncate" title={att.name}>
                                    {att.name}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                  {att.size} · {meta.formatName}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center space-x-1 shrink-0">
                              {att.type === 'image' && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewAttachment(att)}
                                  className="p-1.5 text-slate-400 hover:text-[#1E5ABB] hover:bg-white rounded-lg transition-colors cursor-pointer"
                                  title="预览图片"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveAttachment(att.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                                title="删除附件"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact secondary drop / click zone */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingOver(true);
                      }}
                      onDragLeave={() => setIsDraggingOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingOver(false);
                        handleFileUpload(e.dataTransfer.files);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className={`py-3 px-4 rounded-xl border border-dashed text-center text-xs transition-all cursor-pointer flex items-center justify-center space-x-2 ${
                        isDraggingOver
                          ? 'border-[#1E5ABB] bg-blue-50/70 text-[#1E5ABB] ring-2 ring-blue-500/20'
                          : 'border-slate-300 text-slate-500 hover:border-[#1E5ABB]/60 hover:bg-slate-50/70'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-[#1E5ABB]" />
                      <span>点击或将本地文件拖拽至此处继续上传附件</span>
                    </div>
                  </div>
                ) : (
                  /* Compact Drag-and-Drop Empty Zone */
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingOver(true);
                    }}
                    onDragLeave={() => setIsDraggingOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingOver(false);
                      handleFileUpload(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`py-3.5 px-4 border border-dashed rounded-xl transition-all cursor-pointer flex items-center gap-3 group ${
                      isDraggingOver
                        ? 'border-[#1E5ABB] bg-blue-50/80 ring-2 ring-[#1E5ABB]/20 text-[#1E5ABB]'
                        : 'border-slate-300 hover:border-[#1E5ABB] hover:bg-slate-50/80 text-slate-500'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 group-hover:bg-blue-50 group-hover:border-blue-100 group-hover:text-[#1E5ABB] shrink-0 transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-700 group-hover:text-[#1E5ABB] transition-colors">
                        点击或拖拽上传附件
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                        支持 PDF / Word / Excel / 图片
                      </p>
                    </div>
                  </div>
                )}
                </div>
              </div>

              {/* 底部操作：第 1 步 */}
              <div className="bg-white rounded-2xl px-4 sm:px-5 py-3.5 border border-slate-200/80 shadow-xs flex items-center justify-between gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={handleBackFromForm}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-colors cursor-pointer"
                >
                  取消返回
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSaveNotice(true)}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-colors cursor-pointer"
                  >
                    存为草稿
                  </button>
                  <button
                    type="button"
                    onClick={() => goToFormStep(2)}
                    className="px-4.5 py-2 bg-[#1E5ABB] hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center space-x-1.5 active:scale-98"
                  >
                    <span>下一步</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
          </div>
        )}

        {formTab === 'edit' && formStep === 2 && (
          <div className="w-full space-y-5">
            <NoticeRecipientSelector
              targetOrgs={formData.targetOrgs}
              targetPersonnelIds={formData.targetPersonnelIds || []}
              primaryPersonnelIds={formData.primaryPersonnelIds || []}
              onChange={(newOrgs, newPersonnelIds) => {
                setFormData((prev) => ({
                  ...prev,
                  targetOrgs: newOrgs,
                  targetPersonnelIds: newPersonnelIds
                }));
              }}
              onPrimaryChange={(newPrimaryIds) => {
                setFormData((prev) => ({
                  ...prev,
                  primaryPersonnelIds: newPrimaryIds
                }));
              }}
            />

            {/* 底部操作：第 2 步 */}
            <div className="bg-white rounded-2xl px-4 sm:px-5 py-3.5 border border-slate-200/80 shadow-xs flex items-center justify-between gap-2.5 flex-wrap">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleBackFromForm}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-colors cursor-pointer"
                >
                  取消返回
                </button>
                <button
                  type="button"
                  onClick={() => goToFormStep(1)}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>上一步</span>
                </button>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSaveNotice(true)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-colors cursor-pointer"
                >
                  存为草稿
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveNotice(false)}
                  className="px-4.5 py-2 bg-[#1E5ABB] hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center space-x-1.5 active:scale-98"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>立即正式发布</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== RED HEADER LIVE PREVIEW MODE ==================== */}
        {formTab === 'preview' && (
          <div className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-200/80 shadow-xs w-full space-y-6">
            {/* Top preview control banner */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-center justify-between text-xs text-amber-900">
              <div className="flex items-center space-x-2">
                <Eye className="w-4 h-4 text-amber-600 shrink-0" />
                <span>当前处于【红头公文排版实时预览模式】，展示受众端打开时的真实公文呈现效果。</span>
              </div>
              <button
                type="button"
                onClick={() => setFormTab('edit')}
                className="px-3 py-1 bg-white hover:bg-amber-100 text-amber-800 font-bold rounded-lg border border-amber-300 transition-colors cursor-pointer"
              >
                返回继续编辑表单
              </button>
            </div>

            {/* Red Header Official Document Container */}
            <div className="p-6 sm:p-10 border border-slate-200 rounded-2xl bg-white shadow-xs space-y-6">
              {/* Official Red Header Top */}
              <div className="border-b-2 border-red-600 pb-5 text-center relative">
                <h3 className="text-red-600 font-serif font-black text-xl sm:text-2xl tracking-[0.25em] uppercase">
                  中共台中市委网络安全和信息化委员会办公室
                </h3>
                <h4 className="text-red-600 font-serif font-bold text-lg sm:text-xl tracking-[0.2em] mt-1.5">
                  台 中 市 互 联 网 信 息 办 公 室
                </h4>
                <div className="mt-5 text-xs text-slate-500 font-serif flex items-center justify-between px-2">
                  <span>台中网信发〔2026〕第 {selectedNotice ? selectedNotice.id.slice(-3) : '预发'} 号</span>
                  <div className="flex items-center space-x-2">
                    {getPriorityBadge(formData.priority)}
                    {getCategoryBadge(formData.category)}
                  </div>
                  <span>签发人：张建国</span>
                </div>
              </div>

              {/* Title Section */}
              <div className="text-center py-2 space-y-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                  {formData.title || '（公文标题预览）'}
                </h1>
                <div className="text-xs text-slate-500 flex items-center justify-center space-x-3 pt-1 flex-wrap">
                  <span>发文单位：{currentOrg}</span>
                  <span>·</span>
                  <span>送达范围：{formData.scope}</span>
                  <span>·</span>
                  <span>受众单位：共 {formData.targetOrgs.length} 家</span>
                  <span>·</span>
                  <span className="text-[#1E5ABB] font-bold">联动人员：共 {formData.targetPersonnelIds?.length || 0} 人</span>
                </div>
              </div>

              {/* Target Orgs Callout */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1">
                <div>
                  <span className="font-bold text-slate-900">主送单位：</span>
                  <span>{formData.targetOrgs.length > 0 ? formData.targetOrgs.join('、') : '全网信系统各接入单位'}</span>
                </div>
                {formData.targetPersonnelIds && formData.targetPersonnelIds.length > 0 && (
                  <div className="text-slate-600 text-[11px] pt-0.5 flex items-center space-x-1">
                    <Users className="w-3.5 h-3.5 text-[#1E5ABB] shrink-0" />
                    <span>已联动指定接收责任人员共 <strong className="text-slate-900">{formData.targetPersonnelIds.length}</strong> 名</span>
                  </div>
                )}
              </div>

              {/* Document Content */}
              <div className="text-slate-800 text-sm leading-relaxed space-y-4 font-sans whitespace-pre-wrap px-1">
                {formData.content || '（此处为公文正文内容预览...）'}
              </div>

              {/* Official Seal Simulation */}
              <div className="flex justify-end pt-8 pr-6">
                <div className="text-right space-y-1 relative">
                  <div className="font-bold text-slate-900 text-sm">{currentOrg}</div>
                  <div className="text-xs text-slate-500 font-mono">
                    {new Date().toISOString().split('T')[0]}
                  </div>

                  {/* Simulated Official Seal Stamp */}
                  <div className="absolute -top-4 right-0 w-28 h-28 rounded-full border-2 border-red-500/70 text-red-500/70 flex flex-col items-center justify-center pointer-events-none rotate-[-12deg] select-none shadow-xs">
                    <span className="text-[10px] font-bold text-center px-2">台中市互联网信息办公室</span>
                    <span className="text-sm">★</span>
                    <span className="text-[9px] font-serif">电子公文专用章</span>
                  </div>
                </div>
              </div>

              {/* Attachments preview pill */}
              {formData.attachments && formData.attachments.length > 0 && (
                <div className="pt-6 border-t border-slate-200 space-y-2">
                  <h4 className="font-bold text-xs text-slate-800 flex items-center space-x-1.5">
                    <Paperclip className="w-4 h-4 text-[#1E5ABB]" />
                    <span>附件清单 ({formData.attachments.length} 个)</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {formData.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs"
                      >
                        <div className="flex items-center space-x-2 truncate">
                          <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="truncate">{att.name}</span>
                        </div>
                        <span className="text-slate-400 font-mono text-[11px] shrink-0 ml-2">
                          {att.size}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Actions in Preview — 预览不提供正式发布，需进入第 2 步选人后发布 */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setFormTab('edit');
                  setFormStep(1);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                ← 返回继续修改表单
              </button>

              <div className="flex items-center space-x-2.5">
                <button
                  type="button"
                  onClick={() => handleSaveNotice(true)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  存为草稿
                </button>
                <button
                  type="button"
                  onClick={() => goToFormStep(2)}
                  className="px-5 py-2 bg-[#1E5ABB] hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center space-x-1.5 active:scale-98"
                >
                  <span>下一步：选择接收人</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: NOTICE VIEW DETAIL PAGE (公告公文详情查看操作页)
  // =========================================================================
  if (pageView === 'detail' && selectedNotice) {
    const readPercentage =
      selectedNotice.totalTargetCount > 0
        ? Math.min(100, Math.round((selectedNotice.readCount / selectedNotice.totalTargetCount) * 100))
        : 0;

    const isCurrentConfirmed =
      selectedNotice.readers?.some((r) => r.name === currentUser && r.confirmed) || false;

    return (
      <div className="space-y-5 animate-in fade-in duration-150">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-4 right-4 z-50 bg-[#1E5ABB] text-white px-4 py-2.5 rounded-lg shadow-xl text-xs font-bold flex items-center space-x-2 animate-in fade-in slide-in-from-top-2">
            <span>✓</span>
            <span>{toastMessage}</span>
          </div>
        )}

        {/* 图片可预览；非图片附件仅下载 */}
        {previewAttachment && (
          <AttachmentPreviewModal
            isOpen={true}
            onClose={() => setPreviewAttachment(null)}
            attachment={previewAttachment}
          />
        )}

        {/* Top Breadcrumb & Action Toolbar */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          {/* Breadcrumb & Title */}
          <div className="flex items-center space-x-3">
            <button
              onClick={handleBackToList}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
              title="返回列表"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <button
                onClick={handleBackToList}
                className="text-slate-600 hover:text-[#1E5ABB] transition-colors cursor-pointer"
              >
                公告管理
              </button>
              <span>/</span>
              <span className="text-[#1E5ABB] font-bold">公告详情</span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center space-x-2 w-full md:w-auto justify-end flex-wrap gap-y-2">
            {/* Prev / Next Notice */}
            <div className="flex items-center space-x-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
              <button
                type="button"
                disabled={!prevNotice}
                onClick={() => prevNotice && handleOpenDetail(prevNotice)}
                className={`p-1.5 rounded-lg transition-colors flex items-center space-x-0.5 ${
                  prevNotice
                    ? 'hover:bg-white text-slate-700 cursor-pointer'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
                title="上一篇公文"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">上一篇</span>
              </button>
              <button
                type="button"
                disabled={!nextNotice}
                onClick={() => nextNotice && handleOpenDetail(nextNotice)}
                className={`p-1.5 rounded-lg transition-colors flex items-center space-x-0.5 ${
                  nextNotice
                    ? 'hover:bg-white text-slate-700 cursor-pointer'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
                title="下一篇公文"
              >
                <span className="hidden sm:inline">下一篇</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {selectedNotice.status === '草稿' && (
              <button
                onClick={() => handleStartEdit(selectedNotice, 'detail')}
                className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <Edit className="w-3.5 h-3.5 text-blue-600" />
                <span>编辑公文</span>
              </button>
            )}

            {selectedNotice.status === '已发布' && isMyNotice(selectedNotice) && canRecallNotice(selectedNotice) && (
              <button
                onClick={(e) => handleRecall(selectedNotice.id, e)}
                className="px-3.5 py-2 bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-700 border border-slate-200 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center space-x-1.5"
                title={recallWindowHint(selectedNotice)}
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                <span>撤回</span>
              </button>
            )}
            {selectedNotice.status === '已发布' &&
              isMyNotice(selectedNotice) &&
              !isWithinRecallWindow(selectedNotice) && (
                <span
                  className="px-3 py-2 text-[11px] font-medium text-slate-400 border border-dashed border-slate-200 rounded-xl"
                  title={recallWindowHint(selectedNotice)}
                >
                  已超 24 小时不可撤回
                </span>
              )}

            {selectedNotice.status === '草稿' && (
              <button
                onClick={() => setDeleteConfirmNotice(selectedNotice)}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                title="删除公文"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Main Content Layout: Left 7 Cols (Document) + Right 5 Cols (Read/Receipt tracking, matching selector layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Main Document Content Body */}
          <div className="lg:col-span-7 flex flex-col min-h-0">
            <div className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-200/80 shadow-xs space-y-6 h-full flex flex-col">
              {/* Title Section */}
              <div className="text-center py-2 space-y-2.5">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-relaxed text-center">
                  <span>{selectedNotice.title}</span>
                  <span className="inline-flex items-center space-x-1.5 ml-2.5 align-middle font-normal whitespace-nowrap">
                    {getCategoryBadge(selectedNotice.category)}
                    {getPriorityBadge(selectedNotice.priority)}
                    {selectedNotice.status === '草稿' && (
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[11px] font-bold rounded-md border border-slate-300">
                        草稿箱
                      </span>
                    )}
                    {selectedNotice.status === '已撤回' && (
                      <span className="px-2 py-0.5 bg-rose-50 text-rose-600 text-[11px] font-bold rounded-md border border-rose-200">
                        已撤回
                      </span>
                    )}
                  </span>
                </h1>

                <div className="text-xs text-slate-500 flex items-center justify-center space-x-4 pt-1 flex-wrap">
                  <span>发布单位：{selectedNotice.publishOrg}</span>
                  <span>·</span>
                  <span>发布时间：{selectedNotice.publishTime}</span>
                </div>
              </div>

              {/* Document Body & Right-aligned Signature */}
              {(() => {
                const content = selectedNotice.content;
                const signatureRegex = /\n\n([\u4e00-\u9fa5\w\s·（）()]+)\s*\n\s*(\d{4}年\d{1,2}月\d{1,2}日|\d{4}-\d{2}-\d{2})\s*$/;
                const match = content.match(signatureRegex);
                const bodyText = match ? content.slice(0, match.index).trim() : content;
                const signatureOrg = match
                  ? match[1].trim()
                  : selectedNotice.publishOrg === '台中市网信办'
                  ? '台中市互联网信息办公室'
                  : selectedNotice.publishOrg;

                return (
                  <>
                    <div className="text-slate-800 text-sm leading-relaxed space-y-4 font-sans whitespace-pre-wrap px-1">
                      {bodyText}
                    </div>

                    {/* Ending Publisher / Date Info (Right-Aligned, non-bold, time to minute) */}
                    <div className="flex justify-end pt-8 pr-4 sm:pr-6">
                      <div className="text-right space-y-1">
                        <div className="text-slate-800 text-sm">
                          {signatureOrg}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          {selectedNotice.publishTime}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* 附件：图片可预览+下载，其它文件仅下载 */}
              {selectedNotice.attachments && selectedNotice.attachments.length > 0 && (
                <div className="pt-6 border-t border-slate-200 space-y-3">
                  <h4 className="font-bold text-xs text-slate-800 flex items-center space-x-2">
                    <Paperclip className="w-4 h-4 text-[#1E5ABB]" />
                    <span>公文附件 ({selectedNotice.attachments.length})</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedNotice.attachments.map((att) => {
                      const meta = getAttachmentMeta(att);
                      const isImage = att.type === 'image';
                      return (
                        <div
                          key={att.id}
                          className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${meta.cardBg}`}
                        >
                          <div className="flex items-center space-x-2.5 truncate min-w-0 pr-2">
                            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 shrink-0 flex items-center justify-center shadow-2xs overflow-hidden">
                              {isImage && att.thumbnailUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewAttachment(att)}
                                  className="w-full h-full cursor-pointer"
                                  title="点击预览图片"
                                >
                                  <img src={att.thumbnailUrl} alt={att.name} className="w-full h-full object-cover" />
                                </button>
                              ) : (
                                meta.icon
                              )}
                            </div>
                            <div className="truncate min-w-0">
                              <div className="flex items-center space-x-1.5">
                                {meta.badge}
                                <span className="font-bold text-xs text-slate-800 truncate" title={att.name}>
                                  {att.name}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                {att.size} · {meta.formatName}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                            {isImage && (
                              <button
                                type="button"
                                onClick={() => setPreviewAttachment(att)}
                                className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium border border-slate-200 transition-colors shadow-2xs cursor-pointer flex items-center space-x-1"
                              >
                                <Eye className="w-3 h-3" />
                                <span>预览</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => showToast(`已开始下载附件：${att.name}`)}
                              className="px-2.5 py-1 bg-[#1E5ABB] hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors shadow-2xs cursor-pointer flex items-center space-x-1"
                            >
                              <Download className="w-3 h-3" />
                              <span>下载</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right 5 Cols: Redesigned Readers Tracking & Sign-off Operations (Matching NoticeRecipientSelector aesthetic) */}
          <div className="lg:col-span-5 flex flex-col min-h-0">
            <NoticeReadStatusTracker
              notice={selectedNotice}
              currentUser={currentUser}
              currentOrg={currentOrg}
              onConfirmRead={handleConfirmRead}
              showToast={showToast}
            />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: NOTICE MANAGEMENT MASTER LIST (公告管理列表主视图)
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 bg-[#1E5ABB] text-white px-4 py-2.5 rounded-lg shadow-xl text-xs font-bold flex items-center space-x-2 animate-in fade-in slide-in-from-top-2">
          <span>✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner & Header */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#1E5ABB] to-blue-500 text-white flex items-center justify-center shadow-md shrink-0">
            <Megaphone className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-800 tracking-tight">公告管理</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              起草、发布与管理公文公告，支持按组织节点与人员群组定向下发
            </p>
          </div>
        </div>

        {/* Right Actions: 发布新公告 Button leads to Form Detail View */}
        <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
          <button
            onClick={handleStartCreate}
            className="flex items-center space-x-2 px-4 py-2.5 bg-[#1E5ABB] hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer hover:shadow-lg active:scale-98"
          >
            <Plus className="w-4 h-4" />
            <span>起草发布新公告</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3.5">
        {/* Tabs Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-1.5 overflow-x-auto">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-[#1E5ABB] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              全部公告
            </button>
            <button
              onClick={() => setActiveTab('mine')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'mine'
                  ? 'bg-[#1E5ABB] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              我发布的
            </button>
            <button
              onClick={() => setActiveTab('draft')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'draft'
                  ? 'bg-slate-700 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              草稿箱 ({stats.drafts})
            </button>
          </div>
        </div>

        {/* Filter Controls: Merged in one row */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Keyword Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜索公告标题、正文、发布人、受众..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/20 focus:border-[#1E5ABB] transition-all"
            />
            {searchKeyword && (
              <button
                onClick={() => setSearchKeyword('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Priority Filter */}
          <div className="flex items-center space-x-2 shrink-0">
            <span className="text-xs text-slate-500 shrink-0 font-medium">级别：</span>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/20 focus:border-[#1E5ABB] transition-all min-w-[110px]"
            >
              <option value="all">全部优先级</option>
              <option value="特急">特急</option>
              <option value="紧急">紧急</option>
              <option value="重要">重要</option>
              <option value="普通">普通</option>
            </select>
          </div>

          {/* Publish time range */}
          <div className="flex items-center space-x-2 shrink-0">
            <span className="text-xs text-slate-500 shrink-0 font-medium">发布时间：</span>
            <DateRangeField
              variant="native"
              startValue={publishStartDate}
              endValue={publishEndDate}
              onStartChange={setPublishStartDate}
              onEndChange={setPublishEndDate}
              title="发布时间区间"
              startTitle="发布开始日期"
              endTitle="发布结束日期"
              className="!rounded-xl !border-slate-200 !bg-slate-50 !shadow-none hover:!border-slate-300 focus-within:!border-[#1E5ABB] focus-within:!ring-[#1E5ABB]/20"
            />
          </div>

          {/* Actions: 查询 和 重置 */}
          <div className="flex items-center space-x-2 shrink-0 justify-end">
            <button
              onClick={() => {}}
              className="px-4 py-2 bg-[#1E5ABB] hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer flex items-center space-x-1.5 active:scale-98"
            >
              <Search className="w-3.5 h-3.5" />
              <span>查询</span>
            </button>
            <button
              onClick={handleResetFilters}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-all cursor-pointer flex items-center space-x-1.5 active:scale-98"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notice List Section */}
      {filteredNotices.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <FileText className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-700">暂无匹配的公告记录</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            没有找到符合当前筛选条件的公文或通知，您可以尝试调整筛选条件或点击右上角起草发布新公告。
          </p>
          <button
            onClick={handleResetFilters}
            className="mt-4 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            重置筛选条件
          </button>
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 text-slate-600 text-xs font-bold border-b border-slate-200">
                  <th className="py-3.5 px-4 w-14 text-center">序号</th>
                  <th className="py-3.5 px-4">公告标题</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">受众范围</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">发布人/发布时间</th>
                  <th className="py-3.5 px-4 min-w-[220px] whitespace-nowrap text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {pagedNotices.map((notice, idx) => {
                  return (
                    <tr
                      key={notice.id}
                      onClick={() => handleOpenDetail(notice)}
                      className="hover:bg-blue-50/50 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-4 text-center text-slate-400 font-mono">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <span className="font-bold text-slate-900 group-hover:text-[#1E5ABB] transition-colors text-[13px] line-clamp-1 min-w-0">
                            {notice.title}
                          </span>
                          <span className="shrink-0">{getPriorityBadge(notice.priority)}</span>
                          {notice.attachments && notice.attachments.length > 0 && (
                            <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded flex items-center space-x-0.5 shrink-0 border border-slate-200">
                              <Paperclip className="w-2.5 h-2.5 text-slate-400" />
                              <span>{notice.attachments.length}个附件</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-1 leading-relaxed">
                          {notice.summary || notice.content}
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="text-[11px] font-mono font-medium text-slate-700">
                          {notice.totalTargetCount}人
                        </span>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          {(() => {
                            const { name, role } = resolvePublisherDisplay(notice.publisher);
                            return (
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-slate-800">{name}</span>
                                <span className="text-[11px] font-medium text-slate-500 shrink-0">
                                  （{role}）
                                </span>
                              </span>
                            );
                          })()}
                          <span className="text-[11px] text-slate-400 font-mono">{notice.publishTime}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1 flex-nowrap">
                          <button
                            onClick={() => handleOpenDetail(notice)}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-[#1E5ABB] text-[#1E5ABB] hover:text-white rounded text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            title="查看详情"
                          >
                            <Eye className="w-3 h-3 shrink-0" />
                            <span>详情</span>
                          </button>
                          {/* 草稿箱：详情 + 编辑 + 删除 */}
                          {activeTab === 'draft' && (
                            <>
                              <button
                                onClick={() => handleStartEdit(notice, 'list')}
                                className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-700 rounded text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                title="编辑公文详情"
                              >
                                <Edit className="w-3 h-3 shrink-0" />
                                <span>编辑</span>
                              </button>
                              <button
                                onClick={() => setDeleteConfirmNotice(notice)}
                                className="px-2.5 py-1 bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                title="删除公文"
                              >
                                <Trash2 className="w-3 h-3 shrink-0" />
                                <span>删除</span>
                              </button>
                            </>
                          )}
                          {/* 全部公告 / 我发布的：详情 + 撤回（本人发布且 24 小时内） */}
                          {activeTab !== 'draft' && canRecallNotice(notice) && (
                            <button
                              onClick={(e) => handleRecall(notice.id, e)}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              title={recallWindowHint(notice)}
                            >
                              <RotateCcw className="w-3 h-3 shrink-0" />
                              <span>撤回</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Summary Footer */}
          <div className="border-t border-slate-200 bg-slate-50/80">
            <PaginationBar
              total={filteredNotices.length}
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
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white max-w-sm w-full rounded-2xl p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">确认删除该公告？</h3>
              <p className="text-xs text-slate-500 mt-1">
                删除公文「{deleteConfirmNotice.title}」后信息将彻底移除，该操作不可撤销。
              </p>
            </div>
            <div className="flex items-center space-x-3 pt-2">
              <button
                onClick={() => setDeleteConfirmNotice(null)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                onClick={() => handleDelete(deleteConfirmNotice.id)}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
