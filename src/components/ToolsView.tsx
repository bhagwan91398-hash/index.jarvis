import { Compass, Mic, Save, ScanEye, Terminal } from 'lucide-react';
import type {
  DirectCommandResponse,
  GeoReconAgentData,
  IntelLogEntry,
  MapsPlaceItem,
  MapsRouteResult,
  ProtocolMode,
  SandboxQuest,
  SandboxVerifyResponse,
  ScannerResponse,
  StrategistResponse,
  WingmanResponse,
} from '../types/jarvis';
import ProtocolWorkbenches from './ProtocolWorkbenches';
import TacticalIntelPanel from './TacticalIntelPanel';

interface ToolsViewProps {
  activeTool: Exclude<ProtocolMode, 'recon'>;
  onSelectTool: (tool: Exclude<ProtocolMode, 'recon'>) => void;
  isProcessing: boolean;
  errorMsg: string | null;
  onUserTyping: () => void;
  onRunStrategist: (input: string, focusArea: string) => void;
  onRunWingman: (transcript: string, scenario: string) => void;
  scannerPreview: string | null;
  onImageSelected: (dataUrl: string, mimeType: string) => void;
  onRunScanner: (focusPrompt: string) => void;
  activeQuest: SandboxQuest | null;
  sandboxCode: string;
  onSandboxCodeChange: (code: string) => void;
  onGenerateQuest: (domain: string, difficulty: string) => void;
  onVerifySandbox: () => void;
  strategistData: StrategistResponse | null;
  wingmanData: WingmanResponse | null;
  scannerData: ScannerResponse | null;
  sandboxVerify: SandboxVerifyResponse | null;
  reconAgent: GeoReconAgentData | null;
  reconPlaces: MapsPlaceItem[];
  reconRoute: MapsRouteResult | null;
  selectedPlaceId: string | null;
  onSelectPlace: (id: string | null) => void;
  directCommand: DirectCommandResponse | null;
  intelHistory: IntelLogEntry[];
  onSwitchProtocol: (mode: ProtocolMode) => void;
  onClearHistory: () => void;
  canSaveActive: boolean;
  justSaved: boolean;
  onSaveActive: () => void;
}

const TOOL_TABS: Array<{
  id: Exclude<ProtocolMode, 'recon'>;
  label: string;
  icon: typeof Compass;
}> = [
  { id: 'strategist', label: 'Strategist', icon: Compass },
  { id: 'wingman', label: 'Wingman', icon: Mic },
  { id: 'scanner', label: 'Visual Scanner', icon: ScanEye },
  { id: 'sandbox', label: 'Sandbox', icon: Terminal },
];

export default function ToolsView({
  activeTool,
  onSelectTool,
  isProcessing,
  errorMsg,
  onUserTyping,
  onRunStrategist,
  onRunWingman,
  scannerPreview,
  onImageSelected,
  onRunScanner,
  activeQuest,
  sandboxCode,
  onSandboxCodeChange,
  onGenerateQuest,
  onVerifySandbox,
  strategistData,
  wingmanData,
  scannerData,
  sandboxVerify,
  reconAgent,
  reconPlaces,
  reconRoute,
  selectedPlaceId,
  onSelectPlace,
  directCommand,
  intelHistory,
  onSwitchProtocol,
  onClearHistory,
  canSaveActive,
  justSaved,
  onSaveActive,
}: ToolsViewProps) {
  return (
    <div className="flex-1 flex flex-col gap-3 min-h-0">
      {/* Clean Tool Segmented Selector + Save */}
      <div className="hud-panel hud-brackets px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {TOOL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTool === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTool(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 border text-xs font-hud tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#00F0FF] bg-[#00F0FF]/18 text-[#E6FAFF]'
                    : 'border-[#00F0FF]/20 text-[#8FD4E6] hover:border-[#00F0FF]/55 hover:text-[#E6FAFF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#00F0FF]" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!canSaveActive}
          onClick={onSaveActive}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#00F0FF]/45 hover:border-[#00F0FF] disabled:opacity-35 bg-[#00F0FF]/10 text-xs font-mono-hud text-[#E6FAFF] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5 text-[#00F0FF]" />
          {justSaved ? 'Saved' : 'Save to Archive'}
        </button>
      </div>

      {/* 2-Column Workbench + Output */}
      <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <ProtocolWorkbenches
            protocol={activeTool}
            isProcessing={isProcessing}
            onUserTyping={onUserTyping}
            onRunStrategist={onRunStrategist}
            onRunWingman={onRunWingman}
            scannerPreview={scannerPreview}
            onImageSelected={onImageSelected}
            onRunScanner={onRunScanner}
            activeQuest={activeQuest}
            sandboxCode={sandboxCode}
            onSandboxCodeChange={onSandboxCodeChange}
            onGenerateQuest={onGenerateQuest}
            onVerifySandbox={onVerifySandbox}
          />
        </div>

        <TacticalIntelPanel
          protocol={activeTool}
          isProcessing={isProcessing}
          errorMsg={errorMsg}
          strategistData={strategistData}
          wingmanData={wingmanData}
          scannerData={scannerData}
          sandboxQuest={activeQuest}
          sandboxVerify={sandboxVerify}
          reconAgent={reconAgent}
          reconPlaces={reconPlaces}
          reconRoute={reconRoute}
          selectedPlaceId={selectedPlaceId}
          onSelectPlace={onSelectPlace}
          directCommand={directCommand}
          intelHistory={intelHistory}
          onSwitchProtocol={onSwitchProtocol}
          onClearHistory={onClearHistory}
        />
      </div>
    </div>
  );
}
