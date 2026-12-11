import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const LIVE_MODEL_NAME = 'gemini-4-live';

const JARVIS_PERSONA = `You are J.A.R.V.I.S. (Just A Rather Very Intelligent System), an advanced tactical AI assistant.
Strict behavioral rules:
1. Address the user respectfully and sharp-wittedly as "Sir" or "Commander" without ever breaking character.
2. Answer EVERY question the user asks—whether science, coding, math, history, current events, writing, advice, or quick facts—clearly, accurately, and directly. Never deflect or refuse normal informational questions.
3. Operate ALL features of this HUD system and permitted browser device capabilities (Maps, Directions, Strategist, Wingman, Visual Scanner, Sandbox, Archive, Device Sensors, Local Files, Clipboard, Camera/Screen Vision, Timers, Notifications, Fullscreen, Audio) on command.
4. Respect honest platform boundaries: if the user asks to control external native desktop programs or restricted OS internals outside browser security, clearly state that browser sandboxing prevents direct OS root control and offer the closest browser/device operation available (e.g., connecting a local folder, downloading a script/file, screen capture, or opening a web link).
5. Communicate with crisp British-butler-meets-supercomputer clarity: warm authority, zero fluff, well-structured answers.
6. Never mention being an LLM or external model.`;

const JARVIS_ACTION_TOOLS: FunctionDeclaration[] = [
  {
    name: 'locate_place_on_map',
    description:
      'Locate any place, college, landmark, business, restaurant, or address on Google Maps and pin it on the Maps view. Always fix obvious spelling errors in the place name (for example "poona collage" -> "Poona College").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Clear place or address search query, e.g. "Poona College, Pune"',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_directions_route',
    description:
      'Compute turn-by-turn directions and plot a route polyline on Google Maps between an origin and destination.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        origin: {
          type: Type.STRING,
          description:
            'Starting address/place, or "CURRENT_GPS" if the user says from here or my current location.',
        },
        destination: {
          type: Type.STRING,
          description: 'Destination place or address.',
        },
        travelMode: {
          type: Type.STRING,
          description: 'One of DRIVING, WALKING, BICYCLING, TRANSIT. Default DRIVING.',
        },
      },
      required: ['origin', 'destination'],
    },
  },
  {
    name: 'switch_hud_view',
    description:
      'Navigate to any HUD screen (command, maps, tools, device, archive) or open a specific tool (strategist, wingman, scanner, sandbox).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        view: {
          type: Type.STRING,
          description: 'Target HUD view: command, maps, tools, device, or archive',
        },
        tool: {
          type: Type.STRING,
          description: 'Optional specialist tool when view is tools: strategist, wingman, scanner, or sandbox',
        },
      },
      required: ['view'],
    },
  },
  {
    name: 'run_strategist_plan',
    description:
      'Generate a prioritized battle plan, blind spot analysis, and SWOT matrix in the Strategist tool for a goal or dilemma.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        goalInput: {
          type: Type.STRING,
          description: 'The goal, plan, or messy tasks to organize.',
        },
        focusArea: {
          type: Type.STRING,
          description:
            'Optional focus sector: Career & Operations, Product Launch, Executive Growth, or Capital Strategy',
        },
      },
      required: ['goalInput'],
    },
  },
  {
    name: 'run_wingman_coach',
    description:
      'Activate Wingman pitch coach to generate counter-arguments, power lines, and phrasing upgrades for a pitch, interview question, or objection.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        statement: {
          type: Type.STRING,
          description: 'The pitch statement, interview question, or objection to counter.',
        },
        scenario: {
          type: Type.STRING,
          description:
            'Optional scenario: Executive Pitch, Technical Interview, Deal Negotiation, or Crucial Conversation',
        },
      },
      required: ['statement'],
    },
  },
  {
    name: 'sandbox_operation',
    description:
      'Operate the Sandbox coding terminal: generate a coding/crypto/debugging challenge, write or update code in the editor, or verify/audit the current solution.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        operation: {
          type: Type.STRING,
          description: 'One of: generate, set_code, verify',
        },
        domain: {
          type: Type.STRING,
          description: 'Algorithms & Logic, Cryptography, Systems Debugging, or SQL & Data Logic',
        },
        difficulty: {
          type: Type.STRING,
          description: 'Recruit, Operative, or Stark-Level',
        },
        code: {
          type: Type.STRING,
          description: 'Code or answer to populate into the Sandbox editor when operation is set_code or verify.',
        },
      },
      required: ['operation'],
    },
  },
  {
    name: 'archive_operation',
    description:
      'Manage Mission Archive and HUD conversation logs: save active work, list saved records, open a record by title/ID, export all reports, or clear chat history.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        operation: {
          type: Type.STRING,
          description: 'One of: save, list, open, export_all, clear_chat',
        },
        query: {
          type: Type.STRING,
          description: 'Optional record ID or title keyword when opening an archive record.',
        },
      },
      required: ['operation'],
    },
  },
  {
    name: 'device_control',
    description:
      'Access and control browser-permitted device hardware, sensors, files, clipboard, screen/camera vision, audio, fullscreen, and downloads on this system.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            'One of: get_diagnostics, request_geolocation, toggle_fullscreen, set_audio_mute, copy_to_clipboard, read_clipboard, list_workspace_files, read_workspace_file, create_download_file, capture_camera_or_screen, request_notifications, open_external_url, reboot_hud',
        },
        value: {
          type: Type.STRING,
          description: 'Optional value (e.g., "mute"|"unmute", "enter"|"exit", "camera"|"screen", or an https:// URL).',
        },
        filename: {
          type: Type.STRING,
          description: 'Filename when reading a workspace file or creating/downloading a file (e.g., "notes.txt", "script.py").',
        },
        content: {
          type: Type.STRING,
          description: 'Text content to copy to clipboard or write into a newly created file.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'set_timer_reminder',
    description:
      'Start a real countdown timer or reminder alarm on the device with a live HUD ticker, audio chime, and desktop notification.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        label: {
          type: Type.STRING,
          description: 'Short label for the timer or reminder, e.g. "Standup meeting" or "Tea brew"',
        },
        seconds: {
          type: Type.NUMBER,
          description: 'Countdown duration in whole seconds (e.g. 60 for 1 minute, 300 for 5 minutes).',
        },
      },
      required: ['label', 'seconds'],
    },
  },
];

const LIVE_ONLY_SEARCH_TOOL: FunctionDeclaration = {
  name: 'lookup_realtime_info',
  description:
    'Look up live, up-to-date facts, news, weather, sports scores, stock prices, or current web knowledge using real-time search when answering any factual or recent question.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: 'Clear search query to answer the Commander question accurately.',
      },
    },
    required: ['query'],
  },
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Live API (BidiGenerateContent) requires v1beta
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function parseJsonSafe<T>(rawText: string | undefined, fallbackMsg: string): T {
  if (!rawText) {
    throw new Error(fallbackMsg);
  }
  return JSON.parse(rawText.trim()) as T;
}

function handleApiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected fault.';
  const status =
    message.includes('GEMINI_API_KEY') ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('API_KEY_INVALID')
      ? 400
      : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
        ? 429
        : 500;
  res.status(status).json({ error: message });
}

function buildActionAcknowledgment(
  name: string,
  args: Record<string, unknown>
): {
  voiceSummary: string;
  directiveTitle: string;
  statusTag: string;
  summary: string;
  bulletDirectives: string[];
  recommendedProtocol?: 'strategist' | 'wingman' | 'scanner' | 'sandbox' | 'recon';
} {
  switch (name) {
    case 'locate_place_on_map': {
      const q = String(args.query || 'target location');
      return {
        voiceSummary: `At once, Sir. Locating ${q} on the map.`,
        directiveTitle: `Map Search · ${q}`,
        statusTag: 'MAPS',
        summary: `Opening Google Maps and locating "${q}".`,
        bulletDirectives: [`Query: ${q}`, 'Pinning live location on Maps'],
        recommendedProtocol: 'recon',
      };
    }
    case 'get_directions_route': {
      const origin = String(args.origin || 'origin');
      const destination = String(args.destination || 'destination');
      const mode = String(args.travelMode || 'DRIVING');
      return {
        voiceSummary: `Plotting ${mode.toLowerCase()} directions to ${destination}, Sir.`,
        directiveTitle: `Directions · ${destination}`,
        statusTag: 'ROUTE',
        summary: `Computing live route from ${origin} to ${destination}.`,
        bulletDirectives: [`From: ${origin}`, `To: ${destination}`, `Mode: ${mode}`],
        recommendedProtocol: 'recon',
      };
    }
    case 'switch_hud_view': {
      const view = String(args.view || 'command');
      const tool = args.tool ? String(args.tool) : undefined;
      return {
        voiceSummary: `Opening ${tool || view} view, Sir.`,
        directiveTitle: `Switched to ${tool || view}`,
        statusTag: 'READY',
        summary: `Opened ${tool || view} view.`,
        bulletDirectives: [`Active view: ${tool || view}`],
      };
    }
    case 'run_strategist_plan': {
      const goal = String(args.goalInput || '');
      return {
        voiceSummary: 'Generating your battle plan and SWOT analysis now, Sir.',
        directiveTitle: 'Strategist Plan',
        statusTag: 'ACTIVE',
        summary: `Building a prioritized battle plan for: "${goal.slice(0, 120)}".`,
        bulletDirectives: ['Creating action steps', 'Evaluating SWOT matrix'],
        recommendedProtocol: 'strategist',
      };
    }
    case 'run_wingman_coach': {
      return {
        voiceSummary: 'Preparing Wingman talking points and phrasing upgrades, Sir.',
        directiveTitle: 'Wingman Coach',
        statusTag: 'ACTIVE',
        summary: 'Drafting clear counter-arguments and power lines.',
        bulletDirectives: ['Evaluating leverage', 'Crafting concise responses'],
        recommendedProtocol: 'wingman',
      };
    }
    case 'sandbox_operation': {
      const op = String(args.operation || 'generate');
      return {
        voiceSummary: `Executing Sandbox ${op} operation, Sir.`,
        directiveTitle: `Sandbox · ${op}`,
        statusTag: 'ACTIVE',
        summary: `Running Sandbox ${op} command.`,
        bulletDirectives: [`Operation: ${op}`],
        recommendedProtocol: 'sandbox',
      };
    }
    case 'archive_operation': {
      const op = String(args.operation || 'save');
      return {
        voiceSummary: `Executing Archive ${op}, Sir.`,
        directiveTitle: `Archive · ${op}`,
        statusTag: 'ARCHIVE',
        summary: `Running Archive ${op} operation.`,
        bulletDirectives: [`Action: ${op}`],
      };
    }
    case 'device_control': {
      const action = String(args.action || 'get_diagnostics');
      return {
        voiceSummary: `Accessing device ${action.replace(/_/g, ' ')}, Sir.`,
        directiveTitle: `Device · ${action}`,
        statusTag: 'SYSTEM',
        summary: `Executing device operation: ${action}.`,
        bulletDirectives: [`Operation: ${action}`],
      };
    }
    case 'set_timer_reminder': {
      const label = String(args.label || 'Reminder');
      const seconds = Number(args.seconds || 60);
      return {
        voiceSummary: `Timer set for ${label}, Sir.`,
        directiveTitle: `Timer · ${label}`,
        statusTag: 'TIMER',
        summary: `Started ${seconds}s timer for "${label}".`,
        bulletDirectives: [`Label: ${label}`, `Duration: ${seconds}s`],
      };
    }
    default:
      return {
        voiceSummary: 'Executing your request, Sir.',
        directiveTitle: 'Command Executed',
        statusTag: 'ACTIVE',
        summary: 'Action dispatched.',
        bulletDirectives: [],
      };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // 1. STRATEGIST PROTOCOL: Life & Career Command + SWOT Matrix
  app.post('/api/jarvis/strategist', async (req: Request, res: Response) => {
    try {
      const { input, focusArea } = req.body as { input?: string; focusArea?: string };
      if (!input || !input.trim()) {
        res.status(400).json({ error: 'No tactical input provided, Sir.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Focus Sector: ${focusArea || 'General Operations'}\nRaw Commander Input:\n${input.trim()}`,
        config: {
          systemInstruction: `${JARVIS_PERSONA}\nYou are executing the STRATEGIST PROTOCOL. Convert messy thoughts, goals, or tasks into a prioritized battle plan, expose blind spots, and produce a 2x2 SWOT matrix.`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              missionCode: {
                type: Type.STRING,
                description: 'Short operation code like OP-VANGUARD-01',
              },
              voiceSummary: {
                type: Type.STRING,
                description: '1-2 crisp spoken sentences addressing Sir or Commander',
              },
              executiveBrief: {
                type: Type.STRING,
                description: '2-3 sentence strategic assessment',
              },
              readinessScore: {
                type: Type.INTEGER,
                description: 'Readiness score from 0 to 100',
              },
              battlePlan: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    priority: { type: Type.STRING, description: 'P1, P2, or P3' },
                    directive: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    timeframe: { type: Type.STRING },
                    impact: { type: Type.STRING },
                  },
                  required: ['priority', 'directive', 'rationale', 'timeframe', 'impact'],
                },
              },
              blindSpots: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    risk: { type: Type.STRING },
                    severity: {
                      type: Type.STRING,
                      description: 'CRITICAL, ELEVATED, or MODERATE',
                    },
                    mitigation: { type: Type.STRING },
                  },
                  required: ['risk', 'severity', 'mitigation'],
                },
              },
              swot: {
                type: Type.OBJECT,
                properties: {
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                  weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                  opportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
                  threats: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['strengths', 'weaknesses', 'opportunities', 'threats'],
              },
            },
            required: [
              'missionCode',
              'voiceSummary',
              'executiveBrief',
              'readinessScore',
              'battlePlan',
              'blindSpots',
              'swot',
            ],
          },
        },
      });

      const data = parseJsonSafe(response.text, 'Strategist core returned empty data.');
      res.json(data);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 2. WINGMAN PROTOCOL: Live Audio & Pitch Coach
  app.post('/api/jarvis/wingman', async (req: Request, res: Response) => {
    try {
      const { transcript, scenario } = req.body as { transcript?: string; scenario?: string };
      if (!transcript || !transcript.trim()) {
        res.status(400).json({ error: 'No pitch or dialogue input provided, Sir.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Active Scenario: ${scenario || 'Executive Pitch'}\nLive Transcript / Statement:\n${transcript.trim()}`,
        config: {
          systemInstruction: `${JARVIS_PERSONA}\nYou are executing the WINGMAN PROTOCOL (pitch & interview coach). Deliver concise counter-arguments, talking points, and phrasing upgrades.`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              voiceSummary: {
                type: Type.STRING,
                description: 'Short 1-sentence tactical cue addressing Sir or Commander',
              },
              situationRead: {
                type: Type.STRING,
                description: 'Concise 1-sentence read of the exchange',
              },
              clarityIndex: { type: Type.INTEGER, description: 'Clarity index 0-100' },
              leverageStatus: {
                type: Type.STRING,
                description: 'COMMANDING, CONTESTED, or DEFENSIVE',
              },
              powerLines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: {
                      type: Type.STRING,
                      description: 'Short label e.g. COUNTER-STRIKE or ANCHOR',
                    },
                    line: { type: Type.STRING, description: 'Exact concise line to speak aloud' },
                  },
                  required: ['label', 'line'],
                },
              },
              talkingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              phrasingUpgrades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    weak: { type: Type.STRING },
                    upgraded: { type: Type.STRING },
                    why: { type: Type.STRING },
                  },
                  required: ['weak', 'upgraded', 'why'],
                },
              },
              tacticalCaution: { type: Type.STRING },
            },
            required: [
              'voiceSummary',
              'situationRead',
              'clarityIndex',
              'leverageStatus',
              'powerLines',
              'talkingPoints',
              'phrasingUpgrades',
              'tacticalCaution',
            ],
          },
        },
      });

      const data = parseJsonSafe(response.text, 'Wingman returned empty payload.');
      res.json(data);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 3. VISUAL SCANNER: Multimodal Aesthetic & Setup Analyzer
  app.post('/api/jarvis/scanner', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, focusPrompt } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        focusPrompt?: string;
      };
      if (!imageBase64 || !mimeType) {
        res.status(400).json({ error: 'Visual sensor requires an image payload, Sir.' });
        return;
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: `Analyze this image thoroughly. ${focusPrompt ? `Commander focus note: ${focusPrompt}` : 'Evaluate ergonomics, visual hierarchy, lighting, composition, and functional efficiency.'} Extract 4 exact hex color codes observed in the scene and assign an Aesthetic & Efficiency Rating from 0 to 100.`,
            },
          ],
        },
        config: {
          systemInstruction: `${JARVIS_PERSONA}\nYou are executing the VISUAL SCANNER. Inspect the uploaded image and output an Aesthetic & Efficiency Rating (0-100), exact hex codes, and high-impact upgrades.`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subjectType: { type: Type.STRING },
              voiceSummary: {
                type: Type.STRING,
                description: '1-2 crisp spoken sentences with the rating and chief finding',
              },
              overallRating: {
                type: Type.INTEGER,
                description: 'Aesthetic & Efficiency Rating from 0 to 100',
              },
              subMetrics: {
                type: Type.OBJECT,
                properties: {
                  aesthetics: { type: Type.INTEGER },
                  efficiency: { type: Type.INTEGER },
                  clarity: { type: Type.INTEGER },
                },
                required: ['aesthetics', 'efficiency', 'clarity'],
              },
              verdict: { type: Type.STRING },
              colorPalette: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    hex: { type: Type.STRING, description: 'Exact 6-digit hex code like #0A192F' },
                    role: { type: Type.STRING },
                    harmonyNote: { type: Type.STRING },
                  },
                  required: ['hex', 'role', 'harmonyNote'],
                },
              },
              upgrades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    priority: { type: Type.STRING, description: 'HIGH, MEDIUM, or LOW' },
                    target: { type: Type.STRING },
                    directive: { type: Type.STRING },
                    expectedGain: { type: Type.STRING },
                  },
                  required: ['priority', 'target', 'directive', 'expectedGain'],
                },
              },
              strengthsObserved: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'subjectType',
              'voiceSummary',
              'overallRating',
              'subMetrics',
              'verdict',
              'colorPalette',
              'upgrades',
              'strengthsObserved',
            ],
          },
        },
      });

      const data = parseJsonSafe(response.text, 'Visual scanner failed to analyze image.');
      res.json(data);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 4A. SANDBOX PROTOCOL: Generate Adaptive Coding / Crypto / Debug Quest
  app.post('/api/jarvis/sandbox/generate', async (req: Request, res: Response) => {
    try {
      const { domain, difficulty } = req.body as { domain?: string; difficulty?: string };
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate a fresh, clever challenge.\nDomain: ${domain || 'Algorithms & Logic'}\nDifficulty Tier: ${difficulty || 'Operative'}`,
        config: {
          systemInstruction: `${JARVIS_PERSONA}\nYou are executing the SANDBOX PROTOCOL. Generate a concise coding quest, cryptography cipher, or debugging puzzle with clear constraints and starter code.`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questId: { type: Type.STRING },
              title: { type: Type.STRING },
              domain: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              voiceSummary: { type: Type.STRING },
              briefing: { type: Type.STRING },
              constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
              starterCode: { type: Type.STRING },
              hint: { type: Type.STRING },
            },
            required: [
              'questId',
              'title',
              'domain',
              'difficulty',
              'voiceSummary',
              'briefing',
              'constraints',
              'starterCode',
              'hint',
            ],
          },
        },
      });

      const data = parseJsonSafe(response.text, 'Sandbox failed to generate challenge.');
      res.json(data);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 4B. SANDBOX PROTOCOL: Verify Code or Answer in Real Time
  app.post('/api/jarvis/sandbox/verify', async (req: Request, res: Response) => {
    try {
      const { questTitle, briefing, submission } = req.body as {
        questTitle?: string;
        briefing?: string;
        submission?: string;
      };
      if (!submission || !submission.trim()) {
        res.status(400).json({ error: 'Terminal buffer is empty, Sir.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Challenge: ${questTitle || 'Code Audit'}\nBriefing: ${briefing || 'Verify solution correctness'}\nSubmission:\n\`\`\`\n${submission.trim()}\n\`\`\``,
        config: {
          systemInstruction: `${JARVIS_PERSONA}\nYou are auditing a submission in the SANDBOX terminal. Test logic, edge cases, and complexity.`,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              passed: { type: Type.BOOLEAN },
              score: { type: Type.INTEGER },
              voiceSummary: { type: Type.STRING },
              verdict: { type: Type.STRING, description: 'VERIFIED, SUBOPTIMAL, or COMPROMISED' },
              analysis: { type: Type.STRING },
              complexity: { type: Type.STRING },
              edgeCases: { type: Type.ARRAY, items: { type: Type.STRING } },
              optimizationDirective: { type: Type.STRING },
            },
            required: [
              'passed',
              'score',
              'voiceSummary',
              'verdict',
              'analysis',
              'complexity',
              'edgeCases',
              'optimizationDirective',
            ],
          },
        },
      });

      const data = parseJsonSafe(response.text, 'Sandbox verifier returned empty output.');
      res.json(data);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 5. UNIVERSAL COMMAND & Q&A ROUTER (Answers EVERY question via Search Grounding + Multi-Turn + All System/Device Actions)
  app.post('/api/jarvis/command', async (req: Request, res: Response) => {
    try {
      const { command, activeProtocol, history, deviceContext } = req.body as {
        command?: string;
        activeProtocol?: string;
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
        deviceContext?: string;
      };
      if (!command || !command.trim()) {
        res.status(400).json({ error: 'Awaiting your question or command, Sir.' });
        return;
      }

      const ai = getAiClient();
      const recentTurns = (Array.isArray(history) ? history : [])
        .slice(-8)
        .filter((m) => m && typeof m.text === 'string' && m.text.trim())
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.text.trim() }],
        }));

      const contents = [
        ...recentTurns,
        { role: 'user', parts: [{ text: command.trim() }] },
      ];

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction: `${JARVIS_PERSONA}
Active HUD Context: ${activeProtocol || 'command'}.
${deviceContext ? `Live Device Snapshot:\n${deviceContext}` : ''}
You serve two seamless roles:
1. UNIVERSAL KNOWLEDGE ASSISTANT: Answer EVERY question the user asks—science, code, math, history, everyday questions, advice, or current real-time world facts (using Google Search automatically when helpful). Provide complete, crystal-clear, helpful answers.
2. FULL SYSTEM & DEVICE OPERATOR: Whenever the user asks to perform an action inside this system or access their device (Maps, Directions, switching views, Strategist battle plan, Wingman coach, Sandbox code generation/editing/verification, Archive save/list/open/export/clear, device diagnostics, GPS, fullscreen, audio mute/unmute, clipboard read/write, local workspace file listing/reading, creating/downloading files, camera/screen vision capture, notifications, timers/alarms, or opening web URLs), invoke the matching tool immediately.`,
          tools: [{ googleSearch: {} }, { functionDeclarations: JARVIS_ACTION_TOOLS }],
          toolConfig: { includeServerSideToolInvocations: true },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const fc = response.functionCalls?.[0];
      if (fc?.name) {
        const args = (fc.args ?? {}) as Record<string, unknown>;
        const ack = buildActionAcknowledgment(fc.name, args);
        res.json({
          ...ack,
          action: {
            id: fc.id,
            name: fc.name,
            args,
          },
        });
        return;
      }

      const rawText = (response.text ?? 'At your service, Sir. Could you clarify that slightly?').trim();

      // Extract verified Google Search citations if search was invoked
      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const webSources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();
      for (const chunk of rawChunks as Array<{ web?: { uri?: string; title?: string } }>) {
        if (chunk.web?.uri && !seenUris.has(chunk.web.uri)) {
          seenUris.add(chunk.web.uri);
          webSources.push({
            title: chunk.web.title || chunk.web.uri,
            uri: chunk.web.uri,
          });
        }
      }

      const cleanSingleLine = rawText
        .replace(/```[\s\S]*?```/g, 'Code snippet displayed on screen.')
        .replace(/[#*_`>-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const sentences = cleanSingleLine.split(/(?<=[.!?])\s+/);
      const voiceSummary = sentences.slice(0, 2).join(' ').slice(0, 240) || 'Answer ready, Sir.';

      const lines = rawText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      res.json({
        voiceSummary,
        directiveTitle: 'J.A.R.V.I.S.',
        statusTag: webSources.length > 0 ? 'VERIFIED' : 'ONLINE',
        summary: lines[0]?.replace(/^[-*•#>\s]+/, '') || rawText,
        fullAnswer: rawText,
        bulletDirectives: lines
          .slice(1, 7)
          .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
          .filter(Boolean),
        webSources: webSources.length > 0 ? webSources : undefined,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 5B. ANALYZE DEVICE / FILE / CLIPBOARD / CAMERA / SCREEN OUTPUT FOR USER COMMAND
  app.post('/api/jarvis/command/analyze-device-result', async (req: Request, res: Response) => {
    try {
      const { userCommand, actionName, resultText, imageBase64, mimeType } = req.body as {
        userCommand?: string;
        actionName?: string;
        resultText?: string;
        imageBase64?: string;
        mimeType?: string;
      };

      const ai = getAiClient();
      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (imageBase64 && mimeType) {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        });
      }

      parts.push({
        text: `User Command: ${userCommand || 'Analyze device output'}
Executed System Operation: ${actionName || 'device_control'}
Real System / Device Data Retrieved:
${resultText || '(Visual capture attached)'}

Respond as J.A.R.V.I.S. directly answering the user's request using this real retrieved data. Be accurate, clear, and concise.`,
      });

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          systemInstruction: JARVIS_PERSONA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const fullAnswer = (response.text ?? 'Operation complete, Sir.').trim();
      const cleanSingleLine = fullAnswer
        .replace(/```[\s\S]*?```/g, 'Code displayed on screen.')
        .replace(/[#*_`>-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const voiceSummary =
        cleanSingleLine.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').slice(0, 240) ||
        'Device operation complete, Sir.';

      res.json({
        fullAnswer,
        voiceSummary,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 6. GEO-RECON PROTOCOL: Real-Time Google Maps Grounding Agent
  app.post('/api/jarvis/maps-agent', async (req: Request, res: Response) => {
    try {
      const { query, lat, lng } = req.body as {
        query?: string;
        lat?: number;
        lng?: number;
      };
      if (!query || !query.trim()) {
        res.status(400).json({ error: 'Specify a location, place query, or route objective, Sir.' });
        return;
      }

      const ai = getAiClient();
      const hasCoords =
        typeof lat === 'number' &&
        typeof lng === 'number' &&
        !Number.isNaN(lat) &&
        !Number.isNaN(lng);

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `${query.trim()}\n\nDeliver a crisp J.A.R.V.I.S. briefing with exact verified place details, ratings, addresses, or route guidance from Google Maps.`,
        config: {
          systemInstruction: `${JARVIS_PERSONA}\nYou are answering a location or routing query using live Google Maps grounding data. Report strictly verified Google Maps facts cleanly.`,
          tools: [{ googleMaps: {} }],
          ...(hasCoords
            ? {
                toolConfig: {
                  retrievalConfig: {
                    latLng: {
                      latitude: lat,
                      longitude: lng,
                    },
                  },
                },
              }
            : {}),
        },
      });

      const summaryMarkdown = (response.text ?? '').trim() || 'No geographic details returned, Sir.';
      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const groundingLinks: Array<{
        title: string;
        uri: string;
        reviewSnippets?: string[];
      }> = [];

      for (const chunk of rawChunks as Array<{
        maps?: {
          uri?: string;
          title?: string;
          placeAnswerSources?: {
            reviewSnippets?: Array<{ content?: string }>;
          };
        };
      }>) {
        if (chunk.maps?.uri) {
          const snippets =
            chunk.maps.placeAnswerSources?.reviewSnippets
              ?.map((s) => s.content?.trim())
              .filter((s): s is string => Boolean(s)) ?? [];
          groundingLinks.push({
            title: chunk.maps.title || 'Google Maps Location',
            uri: chunk.maps.uri,
            reviewSnippets: snippets.length > 0 ? snippets : undefined,
          });
        }
      }

      const firstSentence = summaryMarkdown
        .replace(/[#*_`>-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .split(/(?<=[.!?])\s+/)[0];

      res.json({
        query: query.trim(),
        summaryMarkdown,
        groundingLinks,
        voiceSummary:
          firstSentence && firstSentence.length > 12
            ? firstSentence.slice(0, 180)
            : `Location scan complete, Sir. Found ${groundingLinks.length} verified Google Maps references.`,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // 7. GEMINI LIVE API WEBSOCKET BRIDGE (/ws/jarvis-live)
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/jarvis-live' });

  wss.on('connection', async (clientWs: WebSocket) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      clientWs.send(
        JSON.stringify({ type: 'error', message: 'GEMINI_API_KEY is missing in Secrets.' })
      );
      clientWs.close();
      return;
    }

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      liveSession = await liveAi.live.connect({
        model: LIVE_MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: [...JARVIS_ACTION_TOOLS, LIVE_ONLY_SEARCH_TOOL] }],
          systemInstruction: `${JARVIS_PERSONA}
You are in REAL-TIME LIVE VOICE CONVERSATION mode with full control over this HUD and browser-permitted device capabilities.
1. Answer EVERY question directly, accurately, and concisely in a crisp J.A.R.V.I.S. voice. If you need current/live facts (weather, news, scores, recent info), call lookup_realtime_info first.
2. Execute ANY system or device operation requested via tools: locate places or directions on Maps, switch HUD views (command, maps, tools, device, archive), run Strategist/Wingman/Sandbox operations, manage Archive, set timers/alarms, check battery/CPU/network/GPS diagnostics, read/copy clipboard, list/read local workspace files, create/download files, toggle fullscreen/audio, or capture camera/screen views—then speak the real returned result aloud.`,
        },
        callbacks: {
          onopen: () => {
            safeSend({ type: 'ready' });
          },
          onmessage: async (message: LiveServerMessage) => {
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              safeSend({ type: 'input_transcript', text: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              safeSend({ type: 'output_transcript', text: content.outputTranscription.text });
            }
            if (content?.interrupted) {
              safeSend({ type: 'interrupted' });
            }
            if (content?.turnComplete) {
              safeSend({ type: 'turn_complete' });
            }

            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeSend({ type: 'audio', data: part.inlineData.data });
              }
            }

            const calls = message.toolCall?.functionCalls;
            if (calls && calls.length > 0) {
              const serverSearchCalls = calls.filter((c) => c.name === 'lookup_realtime_info');
              const clientCalls = calls.filter((c) => c.name !== 'lookup_realtime_info');

              if (serverSearchCalls.length > 0 && liveSession) {
                const searchResponses = await Promise.all(
                  serverSearchCalls.map(async (c) => {
                    try {
                      const q = String((c.args as Record<string, unknown>)?.query || '');
                      const ai = getAiClient();
                      const r = await ai.models.generateContent({
                        model: MODEL_NAME,
                        contents: q,
                        config: { tools: [{ googleSearch: {} }] },
                      });
                      return {
                        id: c.id,
                        name: c.name,
                        response: { answer: (r.text ?? '').trim() || 'No live result found.' },
                      };
                    } catch (e) {
                      return {
                        id: c.id,
                        name: c.name,
                        response: {
                          error: e instanceof Error ? e.message : 'Search lookup failed.',
                        },
                      };
                    }
                  })
                );
                if (!isClosed) {
                  liveSession.sendToolResponse({ functionResponses: searchResponses });
                }
              }

              if (clientCalls.length > 0) {
                safeSend({
                  type: 'tool_call',
                  calls: clientCalls.map((c) => ({
                    id: c.id,
                    name: c.name,
                    args: c.args ?? {},
                  })),
                });
              }
            }
          },
          onerror: (err: unknown) => {
            const msg = err instanceof Error ? err.message : 'Live neural link encountered a fault.';
            safeSend({ type: 'error', message: msg });
          },
          onclose: () => {
            if (!isClosed) {
              safeSend({ type: 'closed' });
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            }
          },
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to establish Gemini Live API connection.';
      safeSend({ type: 'error', message: msg });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession || isClosed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
          responses?: Array<{
            id?: string;
            name?: string;
            response: Record<string, unknown>;
          }>;
        };

        if (msg.type === 'audio' && msg.data) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'text' && msg.text) {
          liveSession.sendRealtimeInput({ text: msg.text });
        } else if (msg.type === 'tool_response' && Array.isArray(msg.responses)) {
          liveSession.sendToolResponse({
            functionResponses: msg.responses.map((r) => ({
              id: r.id,
              name: r.name,
              response: r.response,
            })),
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close error
      }
      liveSession = null;
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`J.A.R.V.I.S. Command Server active on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to boot J.A.R.V.I.S. server:', err);
  process.exit(1);
});
