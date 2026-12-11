export type ProtocolMode = 'strategist' | 'wingman' | 'scanner' | 'sandbox' | 'recon';

export type HudViewMode = 'command' | 'maps' | 'tools' | 'device' | 'archive';

export interface MapsPlaceItem {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  googleMapsUri?: string;
}

export interface MapsRouteStep {
  instructions: string;
  maneuver: string;
  distanceText: string;
  durationText: string;
}

export interface MapsRouteResult {
  originLabel: string;
  destinationLabel: string;
  travelMode: string;
  distanceMeters: number;
  durationMillis: number;
  steps: MapsRouteStep[];
}

export interface MapsGroundingLink {
  title: string;
  uri: string;
  reviewSnippets?: string[];
}

export interface GeoReconAgentData {
  query: string;
  summaryMarkdown: string;
  groundingLinks: MapsGroundingLink[];
  voiceSummary: string;
}

export interface IntelLogEntry {
  id: string;
  timestamp: string;
  protocol: ProtocolMode | 'command' | 'device';
  title: string;
  summary: string;
}

export interface MissionArchiveRecord {
  id: string;
  savedAt: string;
  protocol: ProtocolMode;
  title: string;
  summary: string;
  payload: {
    strategist?: StrategistResponse | null;
    wingman?: WingmanResponse | null;
    scanner?: ScannerResponse | null;
    sandboxQuest?: SandboxQuest | null;
    sandboxCode?: string;
    sandboxVerify?: SandboxVerifyResponse | null;
    reconAgent?: GeoReconAgentData | null;
    reconPlaces?: MapsPlaceItem[];
    reconRoute?: MapsRouteResult | null;
  };
}

export interface BattlePlanItem {
  priority: 'P1' | 'P2' | 'P3';
  directive: string;
  rationale: string;
  timeframe: string;
  impact: string;
}

export interface BlindSpotItem {
  risk: string;
  severity: 'CRITICAL' | 'ELEVATED' | 'MODERATE';
  mitigation: string;
}

export interface StrategistResponse {
  missionCode: string;
  voiceSummary: string;
  executiveBrief: string;
  readinessScore: number;
  battlePlan: BattlePlanItem[];
  blindSpots: BlindSpotItem[];
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
}

export interface WingmanPowerLine {
  label: string;
  line: string;
}

export interface WingmanPhrasingUpgrade {
  weak: string;
  upgraded: string;
  why: string;
}

export interface WingmanResponse {
  voiceSummary: string;
  situationRead: string;
  clarityIndex: number;
  leverageStatus: string;
  powerLines: WingmanPowerLine[];
  talkingPoints: string[];
  phrasingUpgrades: WingmanPhrasingUpgrade[];
  tacticalCaution: string;
}

export interface ScannerColorItem {
  hex: string;
  role: string;
  harmonyNote: string;
}

export interface ScannerUpgradeItem {
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  target: string;
  directive: string;
  expectedGain: string;
}

export interface ScannerResponse {
  subjectType: string;
  voiceSummary: string;
  overallRating: number;
  subMetrics: {
    aesthetics: number;
    efficiency: number;
    clarity: number;
  };
  verdict: string;
  colorPalette: ScannerColorItem[];
  upgrades: ScannerUpgradeItem[];
  strengthsObserved: string[];
}

export interface SandboxQuest {
  questId: string;
  title: string;
  domain: string;
  difficulty: string;
  voiceSummary: string;
  briefing: string;
  constraints: string[];
  starterCode: string;
  hint: string;
}

export interface SandboxVerifyResponse {
  passed: boolean;
  score: number;
  voiceSummary: string;
  verdict: string;
  analysis: string;
  complexity: string;
  edgeCases: string[];
  optimizationDirective: string;
}

export type JarvisToolName =
  | 'locate_place_on_map'
  | 'get_directions_route'
  | 'switch_protocol'
  | 'switch_hud_view'
  | 'run_strategist_plan'
  | 'run_wingman_coach'
  | 'generate_sandbox_quest'
  | 'sandbox_operation'
  | 'save_mission_archive'
  | 'archive_operation'
  | 'device_control'
  | 'set_timer_reminder';

export interface JarvisToolCallPayload {
  id?: string;
  name: JarvisToolName;
  args: Record<string, unknown>;
}

export interface ReconPendingAction {
  id: string;
  type: 'places' | 'route';
  query?: string;
  origin?: string;
  destination?: string;
  travelMode?: 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT';
}

export interface WebSourceLink {
  title: string;
  uri: string;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  title?: string;
  bullets?: string[];
  webSources?: WebSourceLink[];
  actionNote?: string;
  externalUrl?: { label: string; url: string };
}

export interface DirectCommandResponse {
  voiceSummary: string;
  directiveTitle: string;
  statusTag: string;
  summary: string;
  fullAnswer?: string;
  bulletDirectives: string[];
  webSources?: WebSourceLink[];
  recommendedProtocol?: ProtocolMode;
  action?: JarvisToolCallPayload;
}

export interface LocalWorkspaceFile {
  id: string;
  name: string;
  path: string;
  size: number;
  type: string;
  lastModified: number;
  fileRef?: File;
  cachedContent?: string;
}

export interface DeviceDiagnosticsSnapshot {
  platform: string;
  userAgentSummary: string;
  cpuCores: number | null;
  memoryGb: number | null;
  screenResolution: string;
  isFullscreen: boolean;
  online: boolean;
  networkType: string | null;
  downlinkMbps: number | null;
  batteryLevelPct: number | null;
  batteryCharging: boolean | null;
  storageUsedMb: number | null;
  storageQuotaMb: number | null;
  notificationPermission: NotificationPermission | 'unsupported';
  geolocation: {
    status: 'idle' | 'granted' | 'denied' | 'unsupported';
    lat?: number;
    lng?: number;
    accuracyMeters?: number;
  };
  mediaDevices: {
    cameras: number;
    microphones: number;
    speakers: number;
    labels: string[];
  };
  cameraActive: boolean;
  screenShareActive: boolean;
  workspaceFolderName: string | null;
  workspaceFileCount: number;
  activeTimersCount: number;
}

export interface JarvisTimerItem {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  completed: boolean;
  createdAt: string;
}
