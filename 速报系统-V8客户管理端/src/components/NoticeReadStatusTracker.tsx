import React, { useState, useMemo } from 'react';
import { NoticeItem, NoticePerson } from '../types';
import {
  Users,
  CheckCircle2,
  Check,
  Clock,
  X,
  FileCheck,
  AlertCircle,
  Maximize2,
  Minimize2,
  ShieldCheck,
  UserCheck,
  Phone,
  Sparkles
} from 'lucide-react';
import {
  NOTICE_PERSONNEL,
  getPersonnelByIds,
  getDefaultPersonnelForOrgs
} from '../data/noticeRecipients';

interface NoticeReadStatusTrackerProps {
  notice: NoticeItem;
  currentUser: string;
  currentOrg: string;
  onConfirmRead: (notice: NoticeItem) => void;
  showToast: (msg: string) => void;
}

export interface ResolvedRecipientPerson extends NoticePerson {
  isRead: boolean;
  readTime?: string;
  isConfirmed: boolean;
  confirmedTime?: string;
  reminded?: boolean;
}

export const NoticeReadStatusTracker: React.FC<NoticeReadStatusTrackerProps> = ({
  notice,
  currentUser,
  currentOrg,
  onConfirmRead,
  showToast
}) => {
  // Filter tab: 'read' | 'unread' | 'all'
  const [filterTab, setFilterTab] = useState<'all' | 'read' | 'unread'>('read');
  // Expanded fullscreen modal state
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 1. Resolve full recipient personnel roster with coherent read/sign statuses
  const allRecipients = useMemo<ResolvedRecipientPerson[]>(() => {
    // 1.1 Obtain base personnel roster for this notice
    let baseList: NoticePerson[] = [];
    if (notice.targetPersonnelIds && notice.targetPersonnelIds.length > 0) {
      baseList = getPersonnelByIds(notice.targetPersonnelIds);
    }
    if (baseList.length === 0 && notice.targetOrgs && notice.targetOrgs.length > 0) {
      const defaultIds = getDefaultPersonnelForOrgs(notice.targetOrgs);
      baseList = getPersonnelByIds(defaultIds);
      if (baseList.length === 0) {
        baseList = NOTICE_PERSONNEL.filter((p) => notice.targetOrgs.includes(p.org));
      }
    }
    if (baseList.length === 0) {
      baseList = NOTICE_PERSONNEL.slice(0, 16);
    }

    const readers = notice.readers || [];
    const totalTarget = notice.totalTargetCount || baseList.length;
    const targetReadCount = notice.readCount !== undefined ? notice.readCount : readers.length;
    const targetConfirmCount = notice.confirmCount !== undefined ? notice.confirmCount : 0;

    // Calculate how many items from baseList should be marked read
    const isDraft = notice.status === '草稿';
    const readRatio = isDraft || totalTarget === 0 ? 0 : targetReadCount / totalTarget;
    const countToMarkRead = isDraft
      ? 0
      : Math.min(baseList.length, Math.max(readers.length, Math.round(baseList.length * readRatio)));

    const confirmRatio = isDraft || totalTarget === 0 ? 0 : targetConfirmCount / totalTarget;
    const countToMarkConfirmed = notice.requireConfirm && !isDraft
      ? Math.min(countToMarkRead, Math.round(baseList.length * confirmRatio))
      : 0;

    return baseList.map((person, index) => {
      // Check if explicit reader record exists
      const explicitReader = readers.find(
        (r) => r.name === person.name || (r.name.includes(person.name) && r.org === person.org)
      );

      let isRead = false;
      let readTime: string | undefined = undefined;
      let isConfirmed = false;
      let confirmedTime: string | undefined = undefined;

      if (explicitReader) {
        isRead = true;
        readTime = explicitReader.readTime;
        isConfirmed = !!explicitReader.confirmed;
        confirmedTime = explicitReader.confirmed ? explicitReader.readTime : undefined;
      } else if (!isDraft && index < countToMarkRead) {
        // Deterministic simulated read status
        isRead = true;
        const baseDate = notice.publishTime || '2026-09-04 09:30';
        const minuteOffset = ((index * 7 + 4) % 180) + 5;
        const [datePart, timePart] = baseDate.split(' ');
        const [hourStr, minStr] = (timePart || '09:30').split(':');
        let totalMinutes = parseInt(hourStr || '9', 10) * 60 + parseInt(minStr || '30', 10) + minuteOffset;
        const readHour = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
        const readMin = String(totalMinutes % 60).padStart(2, '0');
        readTime = `${datePart} ${readHour}:${readMin}`;

        if (notice.requireConfirm && index < countToMarkConfirmed) {
          isConfirmed = true;
          confirmedTime = readTime;
        }
      }

      return {
        ...person,
        isRead,
        readTime,
        isConfirmed,
        confirmedTime
      };
    });
  }, [notice]);

  // Overall read rate & metrics
  const stats = useMemo(() => {
    const total = allRecipients.length;
    const read = allRecipients.filter((r) => r.isRead).length;
    const unread = total - read;
    const readRate = total > 0 ? Math.round((read / total) * 100) : 0;
    const confirmed = allRecipients.filter((r) => r.isConfirmed).length;
    const unconfirmed = total - confirmed;
    const confirmRate = total > 0 ? Math.round((confirmed / total) * 100) : 0;
    return { total, read, unread, readRate, confirmed, unconfirmed, confirmRate };
  }, [allRecipients]);

  // Filtered roster based on tab
  const filteredRecipients = useMemo(() => {
    let list = allRecipients;

    // Status Tab Filter
    if (filterTab === 'read') {
      list = list.filter((p) => p.isRead);
    } else if (filterTab === 'unread') {
      list = list.filter((p) => !p.isRead);
    }

    return list;
  }, [allRecipients, filterTab]);

  // RENDER CONTENT BODY (Used both in sidebar card and expanded fullscreen dialog)
  const renderTrackerContent = (isModal = false) => {
    return (
      <div className={`space-y-3 ${isModal ? '' : 'flex-1 min-h-0 flex flex-col'}`}>
        {/* 进度 + 已阅/待查阅筛选（统计与筛选合一） */}
        <div className="space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-1.5 overflow-x-auto text-xs no-scrollbar min-w-0">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                  filterTab === 'all'
                    ? 'bg-slate-800 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                全部 {stats.total}
              </button>
              <button
                type="button"
                onClick={() => setFilterTab((prev) => (prev === 'read' ? 'all' : 'read'))}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap transition-colors cursor-pointer flex items-center space-x-1 ${
                  filterTab === 'read'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60'
                }`}
              >
                <Check className="w-2.5 h-2.5" />
                <span>已阅 {stats.read}</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterTab((prev) => (prev === 'unread' ? 'all' : 'unread'))}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap transition-colors cursor-pointer flex items-center space-x-1 ${
                  filterTab === 'unread'
                    ? 'bg-amber-500 text-white shadow-2xs'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/60'
                }`}
              >
                <Clock className="w-2.5 h-2.5" />
                <span>待查阅 {stats.unread}</span>
              </button>
            </div>
            <span className="text-[11px] font-mono font-bold text-slate-600 shrink-0">
              {stats.read}/{stats.total}
              <span className="text-slate-400 font-normal ml-1">({stats.readRate}%)</span>
            </span>
          </div>

          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                stats.readRate >= 80
                  ? 'bg-emerald-500'
                  : stats.readRate >= 50
                  ? 'bg-[#1E5ABB]'
                  : 'bg-amber-500'
              }`}
              style={{ width: `${stats.readRate}%` }}
            />
          </div>
        </div>

        {/* 人员明细列表 */}
        <div
          className={`${
            isModal ? 'max-h-[560px]' : 'flex-1 min-h-0'
          } overflow-y-auto space-y-2 pr-1`}
        >
          {filteredRecipients.length === 0 ? (
            <div className="py-10 text-center text-slate-400 space-y-2 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
              <Users className="w-6 h-6 text-slate-300 mx-auto" />
              <p className="text-xs font-medium text-slate-600">未检索到匹配的受送达责任人</p>
              <p className="text-[11px] text-slate-400">可尝试调整上方筛选标签</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredRecipients.map((person) => {
                const isUserCurrent = person.name === currentUser;

                return (
                  <div
                    key={person.id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                      person.isRead
                        ? 'bg-slate-50/60 hover:bg-white border-slate-200/80 hover:shadow-2xs'
                        : 'bg-amber-50/30 hover:bg-amber-50/60 border-amber-200/80 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                      <div
                        className={`w-7 h-7 rounded-full font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs ${
                          person.isRead
                            ? 'bg-blue-100 text-[#1E5ABB]'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {person.name.slice(0, 1)}
                      </div>

                      <div className="truncate min-w-0 flex-1">
                        <div className="flex items-center space-x-1.5 truncate">
                          <span className="font-bold text-xs text-slate-900 truncate">
                            {person.name}
                          </span>
                          {isUserCurrent && (
                            <span className="text-[10px] bg-blue-100 text-blue-700 px-1 py-0.2 rounded font-bold shrink-0">
                              我
                            </span>
                          )}
                          <span className="text-slate-300 shrink-0">·</span>
                          <span className="text-[11px] text-slate-500 truncate">
                            {person.org}
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                          {person.phone}
                        </div>
                        {person.groups.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap mt-1">
                            {person.groups.map((g) => (
                              <span
                                key={g}
                                className="text-[10px] text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100"
                              >
                                {g}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0 ml-2">
                      {person.isRead ? (
                        <div className="flex flex-col items-end">
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[11px] font-bold rounded-md border border-emerald-200 flex items-center space-x-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>已读</span>
                          </span>
                          {person.readTime && (
                            <span className="text-[9px] text-slate-400 font-mono mt-0.5 whitespace-nowrap">
                              {person.readTime}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center space-x-1.5">
                          <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-[11px] font-bold rounded-md border border-amber-200 flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-amber-500" />
                            <span>待查阅</span>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Default Sidebar Container in Detail View (Matching NoticeRecipientSelector aesthetic) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs h-full flex flex-col min-h-0 space-y-4">
        {/* Module Master Header */}
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 shrink-0">
          <UserCheck className="w-4 h-4 text-[#1E5ABB]" />
          <h3 className="text-xs font-bold text-slate-900">查阅状态</h3>
          <span className="text-[11px] text-slate-500">
            人员明细 <strong className="text-[#1E5ABB] font-bold">{stats.total}</strong> 人
          </span>
        </div>

        {renderTrackerContent(false)}
      </div>

      {/* Fullscreen Panoramic Modal (When user clicks Maximize button) */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#1E5ABB] text-white flex items-center justify-center shadow-xs shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    公文受送达人员查阅与签收全景明细看板
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    公文编号：{notice.id} · 标题：{notice.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 overflow-y-auto">
              {renderTrackerContent(true)}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>共覆盖 {stats.total} 名具体责任人员，当前查阅达成率 {stats.readRate}%</span>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="px-4 py-1.5 bg-[#1E5ABB] hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer transition-colors"
              >
                完成浏览
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
