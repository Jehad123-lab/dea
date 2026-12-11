export { classify as classifyAsset, gltfSummary, ktx2Summary, lottieSummary, parseGlb, riveSummary } from './assets/files.ts';
export {
  type AssetsDoc,
  type AssetsOptions,
  type AssetsResult,
  decodeAssets,
  drives,
  type NetworkAsset,
  renderAssetsMd,
  type TextureInfo,
} from './assets/index.ts';
export {
  type AssetCheck,
  type AssetRecord,
  type AssetStatus,
  inspectAndRecoverAssets,
  isUtf8,
  looksLikeHtmlError,
  type RecoverOptions,
  type RecoveryReport,
  recoveryBytes,
  recoveryLine,
  recoveryNeedsRebuild,
  relFile,
  renderRecoveryMd,
  safeJoin,
  sniffKind,
  validateBytes,
  validateFile,
} from './assets/recover.ts';
export { programName, samplerRole, samplerUse } from './assets/roles.ts';
export {
  type InvestigateOptions,
  type InvestigateResult,
  investigateInBackground,
  investigationStatus,
  prepareInvestigation,
  readCheckpoint,
  runInvestigation,
  writeReport,
} from './brain/investigate.ts';
export { brainFromEnv, checkCitations } from './brain/llm.ts';
export { goalTerms, matchedTerms, pageTerms, planInvestigation, rankLinks } from './brain/planner.ts';
export type { Brain, Checkpoint, Claim, EvidenceRef, InvestigationPlan, PlanStep, StepKind, StepState } from './brain/types.ts';
export {
  type BenchResult,
  type BenchTimings,
  bench,
  benchLabel,
  benchMd,
  classifyRenderer,
  type DoctorReport,
  doctor,
  doctorMd,
  type GpuKind,
  type GpuProbe,
  parseAngle,
  probeGpu,
  SOFTWARE_LABEL,
  softwareWarning,
} from './browser/gpu.ts';
export {
  browserPids,
  type CleanupOptions,
  closeTrackedBrowsers,
  forgetBrowser,
  installBrowserCleanup,
  killPid,
  shuttingDown,
  signalExitCode,
  trackBrowser,
  trackedBrowsers,
} from './browser/lifecycle.ts';
export {
  type BrowserChoice,
  browserInfo,
  installObservers,
  isShared,
  launchBrowser,
  normalizeUrl,
  type OpenOptions,
  openSite,
  releaseBrowser,
  type Session,
  settle,
  withSharedBrowser,
} from './browser/open.ts';
export { alignToReference, type PhaseInfo } from './browser/phase.ts';
export {
  ensureProfile,
  findBrowserExecutable,
  forgetProfile,
  isEverydayBrowserPath,
  launchProfile,
  listProfiles,
  loginArgs,
  loginSession,
  type ProfileInfo,
  type ProfileMarker,
  profilePath,
  profilesHome,
  validProfileName,
} from './browser/profile.ts';
export { type SettleOptions, type SettleResult, settleScene } from './browser/settle.ts';
export { BotProtectionError, type BotWall, classifyBotWall, type WallEvidence } from './browser/wall.ts';
export { type CacheOptions, type CacheStats, ContentCache, cacheKey, currentCache, fmtMb, withCache } from './cache.ts';
export { type ApiCall, buildOpenApi, inferSchema, isApiCall, isAssetUrl, isTelemetry, mergeSchema, templatePath } from './code/api.ts';
export { type CodeDoc, type CodeOptions, type CodeResult, decodeCode } from './code/decode.ts';
export { CodeIndex, type Excerpt } from './code/excerpt.ts';
export { linkData } from './code/explain.ts';
export { CODE_INIT_SCRIPT } from './code/hooks.ts';
export {
  apiGaps,
  type CdpInitiator,
  describeInitiator,
  endpointNeedles,
  findInScripts,
  flattenInitiator,
  framesToStack,
  type Initiator,
  initiatorText,
} from './code/initiator.ts';
export { parseStack } from './code/runtime.ts';
export { detectBundler, type ScriptRecord, safeSourcePath, sourceMapRef } from './code/scripts.ts';
export {
  type BundleTeardown,
  classInventoryText,
  detectLibraryBoundaries,
  type InventoryClass,
  type InventoryMethod,
  LIBRARY_SIGNATURES,
  type LibrarySpan,
  type ShaderSource as TeardownShaderSource,
  type TeardownFiles,
  type TeardownModule,
  type TeardownOptions,
  teardownBundle,
  teardownSummary,
  writeTeardown,
} from './code/teardown.ts';
export type { ApiEndpoint, ScriptSource } from './code/types.ts';
export { explainPrograms, uniformMeaning } from './code/uniforms.ts';
export { unpack } from './code/unpack.ts';
export { checkScripts, cmpVersion } from './code/vulns.ts';
export {
  classifyDriver,
  type Driver,
  driverText,
  fit as fitLine,
  renderTraceMd,
  TRACE_INIT_SCRIPT,
  type TraceDoc,
  type TraceOptions,
  traceGaps,
  traceWebGL,
  type UniformTrace,
} from './debug/trace.ts';
export { colorName, contrast, groupColors } from './design/colors.ts';
export { easingName } from './design/css.ts';
export { type DesignDoc, type DesignOptions, type DesignResult, decodeDesign, designSummary } from './design/index.ts';
export { parseShader, summarizeShaders } from './design/shaders.ts';
export {
  type Answer,
  answer,
  canonical,
  canonicalJson,
  ledgerAnswer,
  RESULT_SCHEMA,
  readAnswer,
  researchAnswer,
  roundDeep,
  searchAnswer,
  splitMeta,
  VOLATILE_KEYS,
  variance,
} from './determinism.ts';
export { streamRun } from './events.ts';
export {
  buildLedger,
  type EvidenceLedger,
  type Finding as EvidenceFinding,
  type LedgerInput,
  type LedgerQuery,
  queryLedger,
  readLedger,
  renderLedgerMd,
} from './evidence/ledger.ts';
export {
  deaHome,
  type ImportResult,
  importRun,
  isRunId,
  listRuns,
  newRunId,
  type PruneResult,
  pruneRuns,
  type RunSummary,
  RunWriter,
  readRun,
  resolveRun,
  runsDir,
  withRunsRoot,
} from './evidence/run.ts';
export { isSecretHeader, isSecretParam, redactBody, redactText, redactUrl, stripHar } from './evidence/secrets.ts';
export {
  type ArchitectureReport,
  analyzeArchitecture,
  classifyPass,
  classifyPassRole,
  type DomSyncEvidence,
  detectDomSync,
  glslTokens,
  matchPassOwnerHits,
  matchPassOwners,
  matchProgramShaders,
  type OrderedPass,
  type OwnerHit,
  ownerOfShaderMatch,
  type PassClassification,
  type PassEvidence,
  type PassRole,
  type PassSignals,
  renderArchitectureMd,
  researchArchitecture,
  type ScrollArchitecture,
  type ShaderGroup,
  type ShaderMatch,
  type TeardownHint,
  type TechniqueSignal,
} from './extract/architecture.ts';
export {
  checkL4,
  L4_MAX_LINES,
  L4_SCHEMA,
  type L4Finding,
  type L4Options,
  type L4Report,
  type L4RuleId,
  type L4RuleResult,
  type L4ToolResult,
  l4Line,
  renderL4Md,
  tokenNumbers,
  tokensFromCss,
} from './extract/codegen/l4.ts';
export { findBin, runL4Tools } from './extract/codegen/l4tools.ts';
export {
  type CodegenInputs,
  engineFingerprint,
  type HeroEvidence,
  type RegenOptions,
  type RegenResult,
  type RegenStage,
  readCodegenInputs,
  readTree,
  regenerate,
  resolveIn,
  siteFingerprint,
  verifySiteFolder,
  writeCodegenInputs,
} from './extract/codegen/regen.ts';
export {
  CODEGEN_VERSIONS,
  type CodegenStage,
  codegenKey,
  hashFiles,
  hashJson,
  hashTree,
  runCodegenStage,
  type StageOutput,
  type StageRun,
  stableJson,
} from './extract/codegen/stages.ts';
export {
  checkFrames,
  type FrameCheckOptions,
  type FrameCheckReport,
  type FrameFinding,
  type FrameIssueCode,
  type FrameObservation,
  frameStats,
  type RebuildDecision,
  renderFrameCheckMd,
  shouldRebuild,
} from './extract/framecheck.ts';
export {
  type FramerControl,
  type FramerExport,
  type FramerWriteResult,
  framerComponent,
  framerControls,
  framerName,
  framerRunner,
  writeFramerExport,
} from './extract/framer.ts';
export {
  driversCode,
  guessDriver,
  type HeroLayout,
  heroHtml,
  heroJsx,
  heroStyles,
  keyframesCss,
  type Observed,
  observedLiteral,
  type PipelinePass,
  type ProgramSource,
  particlesStandin,
  pickPrograms,
  pipelineModule,
  projectFiles,
  type ShaderModule,
  type Standin,
  sceneCss,
  shaderModule,
  shaderName,
  type Target,
  tokenFiles,
} from './extract/generate.ts';
export {
  type ExtractOptions,
  type ExtractResult,
  extract,
  extractGaps,
  filterTree,
  loadTeardownHint,
  observedFrom,
  type RecordResult,
  rebuildErrorText,
  recordReference,
} from './extract/index.ts';
export {
  type KitManifest,
  kitDir,
  type LibraryEntry,
  libraryAdd,
  libraryHome,
  libraryList,
  libraryRemove,
  librarySearch,
  libraryUse,
  scoreEntry,
} from './extract/library.ts';
export {
  type CaptureOptions,
  captureFrames,
  captureKitFrames,
  captureSiteFrames,
  decodeFrames,
  type PlaybackFrame,
  type PlaybackOptions,
  type PlaybackPair,
  type PlaybackReport,
  type PlaybackVerdict,
  playbackLine,
  renderPlaybackMd,
  scorePlayback,
} from './extract/motion.ts';
export { fluidClamp, groupLayoutSections, type LayoutSection, nextjsFiles, type ResponsiveItem } from './extract/nextjs.ts';
export { mergeStops, type PageLayer, pageIsWorthKeeping } from './extract/pagelayer.ts';
export { type DecodedPng, decodePng, encodePng } from './extract/png.ts';
export {
  analyse,
  detectTechniques,
  duckDuckGo,
  type Finding,
  githubCode,
  type Hint,
  type Knob,
  type Params,
  providersFromEnv,
  type ResearchResult,
  rateLimited,
  researchLoop,
  researchTechniques,
  type SearchProvider,
  searxng,
  type Technique,
} from './extract/research.ts';
export { type CanvasScore, canvasLine, canvasScore, type ScoreFilesResult, scoreFiles } from './extract/score.ts';
export {
  heldCells,
  judgeSite,
  type MotionModeScore,
  metricValue,
  motionCell,
  parseScoreboardFile,
  type RunScores,
  readRunScores,
  type ScoreboardFile,
  type ScoreboardRow,
  type ScoreboardSite,
  type ScoreTargets,
  scoreboardMd,
} from './extract/scoreboard.ts';
export { measureStability, type StabilityOptions, type StabilityResult, stabilityMd } from './extract/stability.ts';
export { COVERS, type Gap, type ProbeStep, renderGaps } from './gaps.ts';
export { dispatch, SESSION_METHODS, SessionClient, type SessionInfo, type SessionMethod, serveSession, sessionFile } from './hands/daemon.ts';
export { type ActionResult, type ElementInfo, type HandsOptions, HandsSession, type LoggedAction, redactArgs, renderSessionReport } from './hands/session.ts';
export {
  APPROVAL_TTL_MS,
  type ApprovalRecord,
  approvalIdOf,
  consumeApproval,
  decideApproval,
  listApprovals,
  readApproval,
  requestApproval,
} from './hub/approvals.ts';
export { type AuditLine, auditPath, readAudit, writeAudit } from './hub/audit.ts';
export { CONNECTORS, type Connector, findConnector } from './hub/builtin/index.ts';
export { type Capability, capabilities } from './hub/capabilities.ts';
export { CATALOG, type CatalogEntry, findCatalog } from './hub/catalog.ts';
export { connectServer, DEFAULT_CALLBACK_PORT, expandEnv, HubOAuth, listAllTools, type ToolInfo, waitForCallback } from './hub/client.ts';
export { type CallResult, Hub, type HubOptions, qualify, SEP, unqualify } from './hub/hub.ts';
export { type ApprovalRequest, type Approve, decideCall, hubMode } from './hub/modes.ts';
export { grantFor, type HistoryLine, isDestructive, isReadOnly, logCall, mayCall, overLimit, readHistory, summarizeArgs, visibleTools } from './hub/policy.ts';
export { isEnvVarName, Redactor } from './hub/redact.ts';
export { type Check, selftest, selftestFailed, TOKEN_CHECKS } from './hub/selftest.ts';
export {
  type AppGrant,
  type ClientDef,
  checkName,
  DEFAULT_CONFIG,
  type HubConfig,
  hubHome,
  LEVELS,
  type Level,
  loadHub,
  parseServersConfig,
  SecretStore,
  type ServerDef,
  saveHub,
  updateHub,
} from './hub/store.ts';
export { describeFit, easeNames, type Fit, fitSeries, gsapFor, nameEase, unwrapDegrees } from './motion/fit.ts';
export {
  decodeMotion,
  decomposeTransform,
  type GsapNode,
  gsapModule,
  type MotionDoc,
  type MotionOptions,
  type MotionResult,
  renderMotionMd,
} from './motion/index.ts';
export { renderReport } from './report.ts';
export {
  type ActionKind,
  type ActionRequest,
  checkAction,
  DEFAULT_POLICY,
  type Decision,
  decide,
  domainAllowed,
  isSecretField,
  loadPolicy,
  looksLikeSubmit,
  MODES,
  type Mode,
  type Policy,
  type PolicyFile,
  parsePolicy,
  sensitiveForm,
  type Verdict,
} from './safety/policy.ts';
export { collect, type InspectOptions, type InspectResult, inspectSite, type RunDoc, stackSite, summarize } from './see/inspect.ts';
export { classify, fmtBytes, type NetworkSummary, summarize as summarizeHar } from './see/network.ts';
export { detectStack, KNOWN_TECH, type StackHit, type StackSignals } from './see/stack.ts';
export {
  budgetLeftMs,
  currentTimings,
  overBudget,
  renderTimings,
  type StageTiming,
  startBudget,
  Timings,
  type TimingsDoc,
  timed,
  treeRss,
  withTimings,
} from './timings.ts';
export type { DeaEvent, EventSink, Evidence, Fact, Label, RunMeta } from './types.ts';
export { type MotionKernel, motionKernel, motionWasmBytes, resetMotionKernel } from './wasm/motion.ts';
export * as web from './web/index.ts';
export { read as readUrl, research as researchWeb, search as webSearch } from './web/index.ts';
