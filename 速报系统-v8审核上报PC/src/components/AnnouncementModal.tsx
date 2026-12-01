import React, { useState } from 'react';
import { Download, Eye, FileText, Image as ImageIcon, Megaphone, Paperclip, X } from 'lucide-react';
import type { Attachment, NotificationItem } from '../types';
import { ANNOUNCEMENT_URGENCY_META } from '../data/notifications';
import { AttachmentPreviewModal } from './AttachmentPreviewModal';

interface AnnouncementModalProps {
  notice: NotificationItem | null;
  onClose: () => void;
}

export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({ notice, onClose }) => {
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);

  if (!notice) return null;

  const urgencyMeta = notice.urgency ? ANNOUNCEMENT_URGENCY_META[notice.urgency] : null;
  const attachments = notice.attachments || [];

  const downloadAtt = (att: Attachment) => {
    alert(`正在下载附件：${att.name}${att.size ? `（${att.size}）` : ''}`);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <div className="flex items-center space-x-2">
              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-[#F3E8FF] text-[#7E22CE] border border-[#E9D5FF]">
                <Megaphone className="w-3 h-3" />
                <span>平台公告</span>
              </span>
              {urgencyMeta && notice.urgency && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${urgencyMeta.tone}`}>
                  {notice.urgency}
                </span>
              )}
              <span className="text-xs text-slate-400 tabular-nums">{notice.time}</span>
            </div>
            <button
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-white transition-colors cursor-pointer"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
            <h3 className="font-bold text-base text-slate-900 leading-snug">{notice.title}</h3>
            <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100/80 text-xs text-slate-700 leading-relaxed space-y-4">
              <div className="whitespace-pre-line">{notice.announcementContent || notice.content}</div>
              <div className="text-right space-y-0.5 pt-1">
                <p className="text-xs font-medium text-slate-600">市委网信办 舆情速报协同指挥中心</p>
                <p className="text-[11px] text-slate-400 tabular-nums">{notice.time}</p>
              </div>
            </div>

            {attachments.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-[#1E5ABB]" />
                    <span>公告附件</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">共 {attachments.length} 个</span>
                </div>
                <div className="space-y-2">
                  {attachments.map((att) => {
                    const isImage = att.type === 'image';
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                            {isImage && att.thumbnailUrl ? (
                              <img
                                src={att.thumbnailUrl}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : isImage ? (
                              <ImageIcon className="w-4 h-4 text-sky-600" />
                            ) : (
                              <FileText className="w-4 h-4 text-rose-600" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-800 truncate" title={att.name}>
                              {att.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              {(att.type === 'pdf' ? 'PDF' : att.type === 'image' ? '图片' : '文件')}
                              {att.size ? ` · ${att.size}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isImage && (
                            <button
                              type="button"
                              onClick={() => setPreviewAttachment(att)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              预览
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadAtt(att)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-blue-200 bg-blue-50 text-[11px] font-semibold text-[#1E5ABB] hover:bg-blue-100 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            下载
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 bg-slate-50/60 border-t border-slate-100 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2 bg-[#1E5ABB] hover:bg-[#15386a] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-xs"
            >
              我知道了
            </button>
          </div>
        </div>
      </div>

      <AttachmentPreviewModal
        isOpen={Boolean(previewAttachment)}
        onClose={() => setPreviewAttachment(null)}
        attachment={previewAttachment}
        attachments={attachments}
        onSelectAttachment={setPreviewAttachment}
      />
    </>
  );
};
