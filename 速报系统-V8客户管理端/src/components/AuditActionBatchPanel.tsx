import React from 'react';
import { ReportItem } from '../types';
import { MatchedClusterPanel } from './MatchedClusterPanel';
import { AuditDecisionConsole } from './AuditDecisionConsole';

interface AuditActionBatchPanelProps {
  report: ReportItem;
  allCluster: ReportItem[];
  matchUrl: string;
  selectedBatchIds: number[];
  setSelectedBatchIds: React.Dispatch<React.SetStateAction<number[]>>;
  scoreMap: Record<number, number>;
  handleSetScore: (reportId: number, score: number) => void;
  identMap: Record<number, '首发' | '重复'>;
  selectedScore: number;
  toggleBatchSelect: (id: number) => void;
  handleSmartMatchDetermine: () => void;
  smartMatchNotice: string | null;
  setSmartMatchNotice: (val: string | null) => void;
  applyScorePreset: (preset: 'stepped' | 'all5' | 'all3') => void;
  handleOneClickApproveAll?: () => void;
  handleSubmitAudit: () => void;
  auditMode: 'pass' | 'reject';
  setAuditMode: (mode: 'pass' | 'reject') => void;
  rejectReason: string;
  setRejectReason: (reason: string) => void;
  rejectDetail: string;
  setRejectDetail: (detail: string) => void;
  passComment?: string;
  setPassComment?: (comment: string) => void;
  onInspectReport: (report: ReportItem) => void;
}

export const AuditActionBatchPanel: React.FC<AuditActionBatchPanelProps> = ({
  report,
  allCluster,
  matchUrl,
  selectedBatchIds,
  setSelectedBatchIds,
  scoreMap,
  handleSetScore,
  identMap,
  selectedScore,
  toggleBatchSelect,
  handleSmartMatchDetermine,
  smartMatchNotice,
  setSmartMatchNotice,
  applyScorePreset,
  handleSubmitAudit,
  auditMode,
  setAuditMode,
  rejectReason,
  setRejectReason,
  rejectDetail,
  setRejectDetail,
  passComment,
  setPassComment,
  onInspectReport,
}) => {
  return (
    <div className="space-y-4">
      <MatchedClusterPanel
        report={report}
        allCluster={allCluster}
        matchUrl={matchUrl}
        selectedBatchIds={selectedBatchIds}
        setSelectedBatchIds={setSelectedBatchIds}
        scoreMap={scoreMap}
        handleSetScore={handleSetScore}
        selectedScore={selectedScore}
        toggleBatchSelect={toggleBatchSelect}
        handleSmartMatchDetermine={handleSmartMatchDetermine}
        smartMatchNotice={smartMatchNotice}
        setSmartMatchNotice={setSmartMatchNotice}
        applyScorePreset={applyScorePreset}
        onInspectReport={onInspectReport}
      />

      <AuditDecisionConsole
        report={report}
        allCluster={allCluster}
        selectedBatchIds={selectedBatchIds}
        scoreMap={scoreMap}
        identMap={identMap}
        auditMode={auditMode}
        setAuditMode={setAuditMode}
        rejectReason={rejectReason}
        setRejectReason={setRejectReason}
        rejectDetail={rejectDetail}
        setRejectDetail={setRejectDetail}
        passComment={passComment}
        setPassComment={setPassComment}
        handleSubmitAudit={handleSubmitAudit}
      />
    </div>
  );
};
