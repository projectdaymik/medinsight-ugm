/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RiskRegisterItem } from '../types/medinsight';
import { RiskRegisterTable } from './RiskRegisterTable';

interface StarkesRiskViewProps {
  risks: RiskRegisterItem[];
  onAddRisk: (risk: Omit<RiskRegisterItem, 'id'>) => void;
  onUpdateRiskStatus: (
    id: string,
    newStatus: 'Open' | 'In Progress' | 'Resolved'
  ) => void;
  onViewRisk?: (risk: RiskRegisterItem) => void;
  canEdit?: boolean;
}

export const StarkesRiskView: React.FC<StarkesRiskViewProps> = ({
  risks,
  onAddRisk,
  onUpdateRiskStatus,
  onViewRisk,
  canEdit = true,
}) => {
  const totalCount = risks.length;
  const activeCount = risks.filter((r) => r.status !== 'Resolved').length;
  const resolvedCount = risks.filter((r) => r.status === 'Resolved').length;

  return (
    <div className="space-y-4">
      {/* 3 Live Summary Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-600 font-medium">Total Risiko</div>
          <div className="text-2xl font-bold text-slate-900 font-mono-numbers mt-1">
            {totalCount}
          </div>
        </div>
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-600 font-medium">
            Belum Selesai
          </div>
          <div className="text-2xl font-bold text-amber-700 font-mono-numbers mt-1">
            {activeCount}
          </div>
        </div>
        <div className="glass-panel p-4">
          <div className="text-xs text-slate-600 font-medium">Sudah Selesai</div>
          <div className="text-2xl font-bold text-emerald-700 font-mono-numbers mt-1">
            {resolvedCount}
          </div>
        </div>
      </div>

      {/* Risk Register Table */}
      <RiskRegisterTable
        risks={risks}
        onAddRisk={onAddRisk}
        onUpdateRiskStatus={onUpdateRiskStatus}
        onViewRisk={onViewRisk}
        canEdit={canEdit}
      />
    </div>
  );
};
