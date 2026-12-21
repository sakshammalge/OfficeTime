// Companion provider, model and bounds. Gemini (default) is called only by the dev/preview server with a
// GEMINI_API_KEY from .env.local; 'local' uses the loopback runtime below. Providers never fall back to each other.
export const companionConfig = {
  provider: 'gemini' as 'gemini' | 'local',
  geminiModel: 'gemini-3.5-flash-lite',
  // Gemini 3 cannot disable thinking; thought tokens can count against max_tokens, so Gemini gets this extra room.
  thinkingHeadroomTokens: 512,
  runtimeUrl: 'http://127.0.0.1:5272',
  modelId: 'phi-4-mini-instruct-openvino-gpu:2',
  inputChars: 1000,
  historyExchanges: 6,
  historyChars: 6000,
  chatTokens: 120,
  chatChars: 600,
  reactionTokens: 120,
  reactionChars: 240,
  commentaryTokens: 60,
  commentaryChars: 160,
  commentaryIntervalMs: 2_500,
  decisionChars: 512,
  thoughtTokens: 80,
  thoughtChars: 160,
  thoughtFailureCooldownMs: 30_000,
  thoughtRetryMs: 30 * 60_000,
  bodyBytes: 32_000,
  responseBytes: 131_072,
  requestTimeoutMs: 60_000,
  statusTimeoutMs: 5_000,
  manualIntervalMs: 3_000,
  reviewIntervalMs: 60_000,
  speechIntervalMs: 60_000,
  activityEntries: 200,
  reviewActivities: 24,
  activityMaxAgeMs: 120_000,
  recentReactions: 3,
  bubbleMinMs: 5_000,
  bubbleMaxMs: 15_000,
  packingMs: 15 * 60_000,
  leavingMs: 5 * 60_000,
} as const

export const activeModel: string = companionConfig.provider === 'gemini' ? companionConfig.geminiModel : companionConfig.modelId
export const providerLabel: string = companionConfig.provider === 'gemini' ? 'Gemini' : 'Local AI'
