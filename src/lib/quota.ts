export type Plan = "free" | "premium";

// Demo numbers. Final numbers come from the cost report, priced so that
// a premium user who uses every allowance still leaves a profit.
export const LIMITS: Record<Plan, { messages: number; voices: number }> = {
  free: { messages: 15, voices: 0 },
  premium: { messages: 200, voices: 25 },
};

export type Usage = { day: string; messages: number; voices: number };

const KEY = "demo-usage";
const PLAN_KEY = "demo-plan";

const today = () => new Date().toISOString().slice(0, 10);

export function loadUsage(): Usage {
  try {
    const u = JSON.parse(localStorage.getItem(KEY) ?? "null") as Usage | null;
    if (u && u.day === today()) return u;
  } catch {}
  return { day: today(), messages: 0, voices: 0 };
}

export function saveUsage(u: Usage) {
  localStorage.setItem(KEY, JSON.stringify(u));
}

export function loadPlan(): Plan {
  return localStorage.getItem(PLAN_KEY) === "premium" ? "premium" : "free";
}

export function savePlan(p: Plan) {
  localStorage.setItem(PLAN_KEY, p);
}

export function resetUsage(): Usage {
  const u = { day: today(), messages: 0, voices: 0 };
  saveUsage(u);
  return u;
}
