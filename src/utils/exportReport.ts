import type { MissionArchiveRecord } from '../types/jarvis';

export function formatTacticalReport(record: MissionArchiveRecord): string {
  const lines: string[] = [
    '================================================================',
    'STARK INDUSTRIES · J.A.R.V.I.S. TACTICAL DATA REPORT',
    '================================================================',
    `ARCHIVE ID   : ${record.id}`,
    `TIMESTAMP    : ${record.savedAt}`,
    `PROTOCOL     : ${record.protocol.toUpperCase()}`,
    `DESIGNATION  : ${record.title}`,
    '----------------------------------------------------------------',
    '',
  ];

  const {
    strategist,
    wingman,
    scanner,
    sandboxQuest,
    sandboxCode,
    sandboxVerify,
    reconAgent,
    reconPlaces,
    reconRoute,
  } = record.payload;

  if (reconAgent || (reconPlaces && reconPlaces.length > 0) || reconRoute) {
    if (reconAgent) {
      lines.push(`QUERY: ${reconAgent.query}`, '', 'J.A.R.V.I.S. GEO-RECON BRIEFING:');
      lines.push(reconAgent.summaryMarkdown, '');
      if (reconAgent.groundingLinks.length > 0) {
        lines.push('VERIFIED GOOGLE MAPS REFERENCES:');
        reconAgent.groundingLinks.forEach((l) => {
          lines.push(`  - ${l.title}: ${l.uri}`);
        });
        lines.push('');
      }
    }
    if (reconPlaces && reconPlaces.length > 0) {
      lines.push('DETECTED PLACES:');
      reconPlaces.forEach((p, idx) => {
        lines.push(
          `  ${idx + 1}. ${p.name}${p.rating ? ` (★ ${p.rating})` : ''} — ${p.address}`,
          p.googleMapsUri ? `     Maps URI: ${p.googleMapsUri}` : ''
        );
      });
      lines.push('');
    }
    if (reconRoute) {
      lines.push(
        `ROUTE: ${reconRoute.originLabel} -> ${reconRoute.destinationLabel} (${reconRoute.travelMode})`,
        `DISTANCE: ${(reconRoute.distanceMeters / 1000).toFixed(2)} km`,
        `DURATION: ${Math.round(reconRoute.durationMillis / 60000)} mins`,
        'TURN-BY-TURN MANEUVERS:'
      );
      reconRoute.steps.forEach((s, i) => {
        lines.push(`  ${i + 1}. ${s.instructions} (${s.distanceText} · ${s.durationText})`);
      });
      lines.push('');
    }
  }

  if (strategist) {
    lines.push(`READINESS SCORE: ${strategist.readinessScore}/100`);
    lines.push(`EXECUTIVE BRIEF: ${strategist.executiveBrief}`, '');
    lines.push('PRIORITIZED BATTLE PLAN:');
    strategist.battlePlan.forEach((b, i) => {
      lines.push(
        `  ${i + 1}. [${b.priority}] ${b.directive} (${b.timeframe} · ${b.impact})`,
        `     Rationale: ${b.rationale}`
      );
    });
    lines.push('', 'SWOT MATRIX:');
    lines.push('  STRENGTHS:');
    strategist.swot.strengths.forEach((s) => lines.push(`    - ${s}`));
    lines.push('  WEAKNESSES:');
    strategist.swot.weaknesses.forEach((w) => lines.push(`    - ${w}`));
    lines.push('  OPPORTUNITIES:');
    strategist.swot.opportunities.forEach((o) => lines.push(`    - ${o}`));
    lines.push('  THREATS:');
    strategist.swot.threats.forEach((t) => lines.push(`    - ${t}`));
    lines.push('', 'BLIND SPOTS & MITIGATIONS:');
    strategist.blindSpots.forEach((bs, i) => {
      lines.push(
        `  ${i + 1}. [${bs.severity}] ${bs.risk}`,
        `     Mitigation: ${bs.mitigation}`
      );
    });
  }

  if (wingman) {
    lines.push(`CLARITY INDEX   : ${wingman.clarityIndex}/100`);
    lines.push(`LEVERAGE STATUS : ${wingman.leverageStatus}`);
    lines.push(`SITUATION READ  : ${wingman.situationRead}`, '');
    lines.push('TELEPROMPTER POWER LINES:');
    wingman.powerLines.forEach((p) => {
      lines.push(`  [${p.label}] "${p.line}"`);
    });
    lines.push('', 'KEY TALKING POINTS:');
    wingman.talkingPoints.forEach((t) => lines.push(`  - ${t}`));
    lines.push('', 'PHRASING UPGRADES:');
    wingman.phrasingUpgrades.forEach((u) => {
      lines.push(`  - Replace: "${u.weak}"`);
      lines.push(`    Upgrade: "${u.upgraded}" (${u.why})`);
    });
    lines.push('', `TACTICAL CAUTION: ${wingman.tacticalCaution}`);
  }

  if (scanner) {
    lines.push(`SUBJECT TYPE      : ${scanner.subjectType}`);
    lines.push(`AESTHETIC RATING  : ${scanner.overallRating}/100`);
    lines.push(
      `SUB-METRICS       : Aesthetics ${scanner.subMetrics.aesthetics} · Efficiency ${scanner.subMetrics.efficiency} · Clarity ${scanner.subMetrics.clarity}`
    );
    lines.push(`VERDICT           : ${scanner.verdict}`, '');
    lines.push('EXTRACTED CHROMATIC PALETTE:');
    scanner.colorPalette.forEach((c) => {
      lines.push(`  - ${c.hex.toUpperCase()} (${c.role}): ${c.harmonyNote}`);
    });
    lines.push('', 'PRECISION UPGRADES:');
    scanner.upgrades.forEach((u, i) => {
      lines.push(`  ${i + 1}. [${u.priority}] ${u.target}: ${u.directive} (${u.expectedGain})`);
    });
  }

  if (sandboxQuest || sandboxCode || sandboxVerify) {
    if (sandboxQuest) {
      lines.push(`QUEST ID    : ${sandboxQuest.questId}`);
      lines.push(`DIFFICULTY  : ${sandboxQuest.difficulty}`);
      lines.push(`BRIEFING    : ${sandboxQuest.briefing}`, '');
      lines.push('CONSTRAINTS:');
      sandboxQuest.constraints.forEach((c) => lines.push(`  - ${c}`));
    }
    if (sandboxCode) {
      lines.push('', 'SUBMITTED SOLUTION / PROGRESS:', '```', sandboxCode, '```');
    }
    if (sandboxVerify) {
      lines.push(
        '',
        `AUDIT VERDICT : ${sandboxVerify.verdict} (${sandboxVerify.score}/100)`,
        `COMPLEXITY    : ${sandboxVerify.complexity}`,
        `ANALYSIS      : ${sandboxVerify.analysis}`,
        `OPTIMIZATION  : ${sandboxVerify.optimizationDirective}`
      );
    }
  }

  lines.push('', '================================================================');
  lines.push('END OF J.A.R.V.I.S. TACTICAL REPORT');
  return lines.join('\n');
}

export function downloadTacticalReport(record: MissionArchiveRecord): void {
  const content = formatTacticalReport(record);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeSlug = record.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jarvis-report-${record.protocol}-${safeSlug || 'dossier'}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadAllArchiveReports(records: MissionArchiveRecord[]): void {
  if (records.length === 0) return;
  const combined = records.map((r) => formatTacticalReport(r)).join('\n\n\n');
  const blob = new Blob([combined], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jarvis-mission-archive-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
