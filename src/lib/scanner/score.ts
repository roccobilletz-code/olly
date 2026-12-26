import type { Finding, ModuleId } from "../types";

const WEIGHT: Record<Finding["status"], number> = {
  pass: 0,
  info: 0,
  warn: 6,
  fail: 14,
};

export function scoreFindings(findings: Finding[]): { score: number; moduleScores: Record<ModuleId, number> } {
  const modules: ModuleId[] = ["legal", "a11y", "links", "layout"];
  const moduleScores = {} as Record<ModuleId, number>;
  for (const module of modules) {
    const subset = findings.filter((f) => f.module === module);
    const penalty = subset.reduce((sum, f) => sum + WEIGHT[f.status], 0);
    moduleScores[module] = Math.max(0, Math.min(100, 100 - penalty * (module === "legal" ? 1 : 1.15)));
    moduleScores[module] = Math.round(moduleScores[module]);
  }
  const score = Math.round(
    moduleScores.legal * 0.4 + moduleScores.a11y * 0.25 + moduleScores.links * 0.2 + moduleScores.layout * 0.15,
  );
  return { score: Math.max(0, Math.min(100, score)), moduleScores };
}
