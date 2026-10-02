import React from 'react';
import { useApp } from '../context/AppContext';
import { Client, WORKFLOW_STAGES } from '../types';
import { Check, ChevronRight } from 'lucide-react';

interface WorkflowBarProps {
  client: Client;
  compact?: boolean;
}

export const WorkflowBar: React.FC<WorkflowBarProps> = ({ client, compact = false }) => {
  const { canEditWorkflow, updateWorkflowStage } = useApp();
  const currentStageIndex = WORKFLOW_STAGES.findIndex((s) => s.key === client.etapa_workflow);

  // Só a administração move a esteira (as regras do banco também barram a equipe).
  const isEditable = canEditWorkflow;

  const handleStageClick = (stageKey: Client['etapa_workflow']) => {
    if (isEditable) {
      updateWorkflowStage(client.id, stageKey);
    }
  };

  return (
    <div className="w-full bg-[#1d1d1b] text-white p-3 rounded-2xl shadow-sm border border-neutral-800">
      <div className="flex items-center justify-between mb-2 px-1">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#cfd53f]">
            Esteira de Workflow
          </span>
          {isEditable && (
            <span className="text-[11px] text-neutral-400 font-normal">
              (clique na etapa para avançar)
            </span>
          )}
        </div>
        <div className="text-xs font-semibold text-neutral-300">
          Etapa atual:{' '}
          <strong className="text-[#cfd53f]">
            {WORKFLOW_STAGES.find((s) => s.key === client.etapa_workflow)?.label}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 w-full">
        {WORKFLOW_STAGES.map((stage, idx) => {
          const isCurrent = stage.key === client.etapa_workflow;
          const isPassed = idx < currentStageIndex;

          let btnClass = 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700';
          if (isCurrent) {
            btnClass = 'bg-[#cfd53f] text-[#1d1d1b] font-black ring-2 ring-[#cfd53f]/40 shadow-sm';
          } else if (isPassed) {
            btnClass = 'bg-neutral-900 text-[#cfd53f] border border-[#cfd53f]/30';
          }

          return (
            <button
              key={stage.key}
              type="button"
              disabled={!isEditable}
              onClick={() => handleStageClick(stage.key as Client['etapa_workflow'])}
              className={`flex items-center justify-between px-2 py-2 rounded-xl text-left text-xs transition-all min-w-0 ${btnClass} ${
                isEditable ? 'cursor-pointer hover:scale-[1.01]' : 'cursor-default'
              }`}
              title={isEditable ? `Mudar status para: ${stage.label}` : stage.label}
            >
              <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    isCurrent
                      ? 'bg-[#1d1d1b] text-white'
                      : isPassed
                      ? 'bg-[#cfd53f] text-[#1d1d1b]'
                      : 'bg-neutral-700 text-neutral-300'
                  }`}
                >
                  {isPassed ? <Check className="w-2.5 h-2.5" /> : stage.num}
                </span>
                <span className="truncate font-semibold text-[10.5px] sm:text-[11px]">
                  {stage.label}
                </span>
              </div>
              {isCurrent && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#1d1d1b] animate-ping shrink-0 ml-1" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
