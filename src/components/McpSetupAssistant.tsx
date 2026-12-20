import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { COLOPHON_MCP_GUIDE } from '../data/colophonData';

type McpClientTarget = 'claude_desktop' | 'cursor' | 'custom';
type TokenMode = 'env_placeholder' | 'inline_memory';
type OutputTab = 'json' | 'env';

interface McpSetupAssistantProps {
  defaultEndpoint: string;
  onOpenKeyVault: () => void;
}

const CLIENT_TARGETS: ReadonlyArray<{
  id: McpClientTarget;
  label: string;
  fileName: string;
  pathHint: string;
  note: string;
}> = [
  {
    id: 'claude_desktop',
    label: 'Claude Desktop',
    fileName: 'claude_desktop_config.json',
    pathHint: 'macOS: ~/Library/Application Support/Claude/claude_desktop_config.json · Windows: %APPDATA%\\Claude\\claude_desktop_config.json',
    note: 'Uses a remote Streamable HTTP server entry under mcpServers. Restart Claude Desktop after saving.',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    fileName: '.cursor/mcp.json',
    pathHint: 'Project root: .cursor/mcp.json · Global: ~/.cursor/mcp.json',
    note: 'Cursor supports environment variable interpolation in .cursor/mcp.json so you never commit a raw token to Git.',
  },
  {
    id: 'custom',
    label: 'Windsurf / Generic',
    fileName: 'mcp.json',
    pathHint: 'Remote Streamable HTTP MCP client config',
    note: 'Compatible with any MCP client that accepts a URL and custom Authorization Bearer header.',
  },
];

const STEP_LABELS = ['Client', 'Scopes', 'Endpoint & Key', 'Export'] as const;

function sanitizeServerName(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
  return cleaned || 'mimi';
}

function sanitizeEndpointUrl(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to default endpoint when input is incomplete
  }
  return fallback;
}

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const McpSetupAssistant: React.FC<McpSetupAssistantProps> = ({
  defaultEndpoint,
  onOpenKeyVault,
}) => {
  const [step, setStep] = useState<number>(0);
  const [client, setClient] = useState<McpClientTarget>('claude_desktop');
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    'mcp:account:read',
    'mcp:zines:read',
    'mcp:tailor:read',
    'mcp:dossier:read',
    'mcp:scribe:write',
  ]);
  const [endpointInput, setEndpointInput] = useState<string>(defaultEndpoint);
  const [serverAlias, setServerAlias] = useState<string>('mimi');
  const [tokenMode, setTokenMode] = useState<TokenMode>('env_placeholder');
  // Intentionally kept strictly in React memory — never persisted to storage or URL.
  const [memoryToken, setMemoryToken] = useState<string>('');
  const [showMemoryToken, setShowMemoryToken] = useState<boolean>(false);
  const [outputTab, setOutputTab] = useState<OutputTab>('json');
  const [copiedTarget, setCopiedTarget] = useState<'json' | 'env' | null>(null);
  const [isEditingJson, setIsEditingJson] = useState<boolean>(false);
  const [customJsonDraft, setCustomJsonDraft] = useState<string>('');

  const activeClientMeta = useMemo(
    () => CLIENT_TARGETS.find((item) => item.id === client) || CLIENT_TARGETS[0],
    [client]
  );

  const resolvedAlias = useMemo(() => sanitizeServerName(serverAlias), [serverAlias]);
  const resolvedEndpoint = useMemo(
    () => sanitizeEndpointUrl(endpointInput, defaultEndpoint),
    [endpointInput, defaultEndpoint]
  );

  const isEndpointValid = useMemo(() => {
    try {
      const parsed = new URL(endpointInput.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, [endpointInput]);

  const unlockedTools = useMemo(
    () =>
      COLOPHON_MCP_GUIDE.scopes
        .filter((s) => selectedScopes.includes(s.scope))
        .map((s) => s.tools)
        .join(', '),
    [selectedScopes]
  );

  const authHeaderValue = useMemo(() => {
    if (tokenMode === 'inline_memory' && memoryToken.trim()) {
      return `Bearer ${memoryToken.trim()}`;
    }
    if (client === 'cursor') {
      return 'Bearer ${env:MIMI_MCP_KEY}';
    }
    return 'Bearer ${MIMI_MCP_KEY}';
  }, [tokenMode, memoryToken, client]);

  const generatedJson = useMemo(() => {
    const serverEntry =
      client === 'cursor'
        ? {
            url: resolvedEndpoint,
            headers: {
              Authorization: authHeaderValue,
            },
          }
        : {
            url: resolvedEndpoint,
            transport: 'streamable-http',
            headers: {
              Authorization: authHeaderValue,
            },
          };
    return JSON.stringify(
      {
        mcpServers: {
          [resolvedAlias]: serverEntry,
        },
      },
      null,
      2
    );
  }, [client, resolvedAlias, resolvedEndpoint, authHeaderValue]);

  const generatedEnv = useMemo(() => {
    const scopeList = selectedScopes.join(',');
    const tokenLine =
      tokenMode === 'inline_memory' && memoryToken.trim()
        ? `MIMI_MCP_KEY=${memoryToken.trim()}`
        : 'MIMI_MCP_KEY=mimi_sov_REPLACE_WITH_YOUR_ACCOUNT_LINKING_KEY';
    return [
      '# Mimi Studio MCP — Account Linking Environment Template',
      '# Store locally (never commit real keys to version control).',
      `MIMI_MCP_URL=${resolvedEndpoint}`,
      `MIMI_MCP_SERVER_NAME=${resolvedAlias}`,
      `MIMI_MCP_SCOPES=${scopeList || 'mcp:account:read'}`,
      tokenLine,
      '',
    ].join('\n');
  }, [resolvedEndpoint, resolvedAlias, selectedScopes, tokenMode, memoryToken]);

  const activeJsonText = isEditingJson ? customJsonDraft : generatedJson;

  const jsonValidation = useMemo(() => {
    const raw = activeJsonText;
    const byteLength = new TextEncoder().encode(raw).length;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          valid: false,
          schemaValid: false,
          error: 'Root value must be a JSON object ({ ... }).',
          summary: 'Invalid root type',
          byteLength,
        };
      }
      const servers = parsed.mcpServers;
      if (!servers || typeof servers !== 'object' || Array.isArray(servers)) {
        return {
          valid: true,
          schemaValid: false,
          error: 'Missing "mcpServers" object required by MCP clients.',
          summary: 'Valid JSON · missing mcpServers',
          byteLength,
        };
      }
      const serverKeys = Object.keys(servers as Record<string, unknown>);
      if (serverKeys.length === 0) {
        return {
          valid: true,
          schemaValid: false,
          error: '"mcpServers" must contain at least one server entry.',
          summary: 'Valid JSON · no server entry',
          byteLength,
        };
      }
      const firstEntry = (servers as Record<string, unknown>)[serverKeys[0]] as
        | Record<string, unknown>
        | undefined;
      const entryUrl = typeof firstEntry?.url === 'string' ? firstEntry.url : '';
      let hasValidUrl = false;
      try {
        const u = new URL(entryUrl);
        hasValidUrl = u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        hasValidUrl = false;
      }
      const headers = firstEntry?.headers as Record<string, unknown> | undefined;
      const hasAuthHeader =
        typeof headers?.Authorization === 'string' &&
        headers.Authorization.trim().toLowerCase().startsWith('bearer ');

      if (!hasValidUrl) {
        return {
          valid: true,
          schemaValid: false,
          error: `Server "${serverKeys[0]}" needs a valid http(s) "url".`,
          summary: 'Valid JSON · invalid URL',
          byteLength,
        };
      }
      if (!hasAuthHeader) {
        return {
          valid: true,
          schemaValid: false,
          error: `Server "${serverKeys[0]}" should include a "Bearer ..." Authorization header.`,
          summary: 'Valid JSON · missing Bearer header',
          byteLength,
        };
      }
      return {
        valid: true,
        schemaValid: true,
        error: null,
        summary: `Valid JSON · ${serverKeys.length} server · ${byteLength} bytes`,
        byteLength,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to parse JSON syntax.';
      return {
        valid: false,
        schemaValid: false,
        error: message,
        summary: 'Syntax error',
        byteLength,
      };
    }
  }, [activeJsonText]);

  const envValidation = useMemo(() => {
    const lines = generatedEnv
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'));
    const validPairs = lines.filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line));
    return {
      valid: validPairs.length > 0 && validPairs.length === lines.length,
      varCount: validPairs.length,
    };
  }, [generatedEnv]);

  const toggleScope = (scopeId: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((item) => item !== scopeId) : [...prev, scopeId]
    );
  };

  const applyPreset = (preset: 'read_only' | 'full') => {
    if (preset === 'read_only') {
      setSelectedScopes(
        COLOPHON_MCP_GUIDE.scopes
          .filter((s) => s.accessMode === 'Read-Only')
          .map((s) => s.scope)
      );
    } else {
      setSelectedScopes(COLOPHON_MCP_GUIDE.scopes.map((s) => s.scope));
    }
  };

  const handleCopy = (target: OutputTab) => {
    if (target === 'json' && !jsonValidation.valid) return;
    const text = target === 'json' ? activeJsonText : generatedEnv;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedTarget(target);
    window.setTimeout(() => setCopiedTarget(null), 2200);
  };

  const handleToggleEditJson = () => {
    if (!isEditingJson) {
      setCustomJsonDraft(generatedJson);
      setIsEditingJson(true);
    } else {
      setIsEditingJson(false);
    }
  };

  const handleReset = () => {
    setStep(0);
    setClient('claude_desktop');
    setSelectedScopes(COLOPHON_MCP_GUIDE.scopes.map((s) => s.scope));
    setEndpointInput(defaultEndpoint);
    setServerAlias('mimi');
    setTokenMode('env_placeholder');
    setMemoryToken('');
    setShowMemoryToken(false);
    setOutputTab('json');
    setIsEditingJson(false);
    setCustomJsonDraft('');
  };

  return (
    <div
      data-testid="colophon-mcp-assistant"
      className="rounded-2xl border border-nous-border/80 bg-nous-base/45 p-5 sm:p-6 space-y-6"
    >
      {/* Header & Step Progress */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-nous-border/60 pb-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
            Interactive Setup Assistant
          </p>
          <h3 className="font-serif italic text-2xl text-nous-text leading-snug">
            Generate Your MCP Config &amp; Environment Template
          </h3>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="self-start md:self-auto px-2.5 py-1 border border-nous-border/80 hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw size={11} aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Stepper Bar */}
      <ol
        aria-label="MCP setup steps"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
      >
        {STEP_LABELS.map((label, idx) => {
          const isCurrent = step === idx;
          const isComplete = idx < step;
          return (
            <li key={label}>
              <button
                type="button"
                data-testid={`mcp-assistant-step-${idx + 1}`}
                onClick={() => setStep(idx)}
                className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer flex items-center gap-2 ${
                  isCurrent
                    ? 'border-[#0D7A53] bg-[#0D7A53]/10 text-nous-text'
                    : isComplete
                      ? 'border-nous-border bg-nous-surface text-nous-text hover:border-nous-text/50'
                      : 'border-nous-border/60 text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span className="font-mono text-[10px] tabular-nums font-semibold shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider truncate">
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Step Body */}
      <div className="min-h-[200px]">
        {step === 0 && (
          <div className="space-y-4">
            <p className="font-sans text-xs sm:text-sm text-nous-subtle">
              Choose the AI client you want to connect to your Mimi account.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {CLIENT_TARGETS.map((target) => {
                const active = client === target.id;
                return (
                  <button
                    key={target.id}
                    type="button"
                    data-testid={`mcp-client-${target.id}`}
                    onClick={() => setClient(target.id)}
                    className={`text-left p-4 border rounded-xl transition-colors cursor-pointer space-y-2 ${
                      active
                        ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                        : 'border-nous-border/70 bg-nous-surface hover:border-nous-text/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif italic text-lg text-nous-text">
                        {target.label}
                      </span>
                      <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                        {active ? 'Selected' : 'Select'}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400 break-all">
                      {target.fileName}
                    </p>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {target.note}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="font-mono text-[10.5px] text-nous-subtle pt-1 break-words">
              Config path: <span className="text-nous-text">{activeClientMeta.pathHint}</span>
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-sans text-xs sm:text-sm text-nous-subtle">
                Match the scopes you will check when issuing your Mimi Key in Account Vault.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('read_only')}
                  className="px-2.5 py-1 border border-nous-border hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer"
                >
                  Read-Only
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('full')}
                  className="px-2.5 py-1 border border-nous-border hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer"
                >
                  All Scopes
                </button>
              </div>
            </div>

            <div className="divide-y divide-nous-border/60 border border-nous-border/70 rounded-xl bg-nous-surface">
              {COLOPHON_MCP_GUIDE.scopes.map((entry) => {
                const checked = selectedScopes.includes(entry.scope);
                return (
                  <label
                    key={entry.scope}
                    className="flex items-start gap-3 p-3.5 cursor-pointer hover:bg-nous-base/40 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleScope(entry.scope)}
                      className="mt-1 accent-[#0D7A53] cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-medium text-nous-text">
                          {entry.scope}
                        </span>
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                          {entry.accessMode}
                        </span>
                      </div>
                      <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                        {entry.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <p className="font-mono text-[10.5px] text-nous-subtle">
              Unlocked tools:{' '}
              <span className="text-nous-text">
                {unlockedTools || 'Select at least one scope above.'}
              </span>
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="md:col-span-2 block space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                  MCP Endpoint URL
                </span>
                <input
                  type="url"
                  data-testid="mcp-assistant-endpoint-input"
                  value={endpointInput}
                  onChange={(e) => setEndpointInput(e.target.value)}
                  placeholder="https://mimi.you/mcp"
                  className="w-full px-3 py-2 border border-nous-border bg-nous-surface text-nous-text font-mono text-xs focus:outline-none focus:border-[#0D7A53]"
                />
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setEndpointInput(defaultEndpoint)}
                    className="font-mono text-[10px] text-nous-subtle hover:text-nous-text underline underline-offset-2 cursor-pointer"
                  >
                    Use current origin
                  </button>
                  <span aria-hidden="true" className="text-nous-subtle/60">·</span>
                  <button
                    type="button"
                    onClick={() => setEndpointInput('https://mimi.you/mcp')}
                    className="font-mono text-[10px] text-nous-subtle hover:text-nous-text underline underline-offset-2 cursor-pointer"
                  >
                    Use https://mimi.you/mcp
                  </button>
                  {!isEndpointValid && (
                    <span className="font-mono text-[10px] text-amber-700 dark:text-amber-400">
                      Enter a valid http(s) URL (defaulting preview until valid)
                    </span>
                  )}
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                  Server Alias
                </span>
                <input
                  type="text"
                  value={serverAlias}
                  onChange={(e) => setServerAlias(e.target.value)}
                  placeholder="mimi"
                  maxLength={32}
                  className="w-full px-3 py-2 border border-nous-border bg-nous-surface text-nous-text font-mono text-xs focus:outline-none focus:border-[#0D7A53]"
                />
                <span className="font-mono text-[10px] text-nous-subtle block">
                  Key name: <span className="text-nous-text">{resolvedAlias}</span>
                </span>
              </label>
            </div>

            <div className="pt-2 border-t border-nous-border/60 space-y-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                Token Insertion Mode
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTokenMode('env_placeholder')}
                  className={`text-left p-3.5 border rounded-xl cursor-pointer transition-colors space-y-1 ${
                    tokenMode === 'env_placeholder'
                      ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                      : 'border-nous-border/70 bg-nous-surface hover:border-nous-text/50'
                  }`}
                >
                  <div className="font-sans text-xs font-semibold text-nous-text">
                    Environment variable placeholder (Recommended)
                  </div>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    Keeps raw keys out of config files using <code className="font-mono text-[10.5px]">MIMI_MCP_KEY</code>.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTokenMode('inline_memory')}
                  className={`text-left p-3.5 border rounded-xl cursor-pointer transition-colors space-y-1 ${
                    tokenMode === 'inline_memory'
                      ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                      : 'border-nous-border/70 bg-nous-surface hover:border-nous-text/50'
                  }`}
                >
                  <div className="font-sans text-xs font-semibold text-nous-text">
                    Fill key in memory only
                  </div>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    Temporarily formats your token into the preview without saving it anywhere.
                  </p>
                </button>
              </div>

              {tokenMode === 'inline_memory' && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      type={showMemoryToken ? 'text' : 'password'}
                      data-testid="mcp-assistant-memory-token"
                      value={memoryToken}
                      onChange={(e) => setMemoryToken(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="mimi_sov_..."
                      className="flex-1 px-3 py-2 border border-nous-border bg-nous-surface text-nous-text font-mono text-xs focus:outline-none focus:border-[#0D7A53]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMemoryToken((prev) => !prev)}
                      aria-label={showMemoryToken ? 'Hide key' : 'Show key'}
                      className="px-2.5 py-2 border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      {showMemoryToken ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    {memoryToken && (
                      <button
                        type="button"
                        onClick={() => setMemoryToken('')}
                        className="px-2.5 py-2 border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <p className="font-sans text-[11px] text-nous-subtle">
                    Stays strictly in this tab&apos;s memory and clears when you refresh or leave Colophon.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex border border-nous-border bg-nous-surface">
                <button
                  type="button"
                  data-testid="mcp-assistant-tab-json"
                  onClick={() => setOutputTab('json')}
                  className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
                    outputTab === 'json'
                      ? 'bg-[#141413] text-[#FAF8F5] dark:bg-stone-100 dark:text-stone-950'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {activeClientMeta.fileName}
                </button>
                <button
                  type="button"
                  data-testid="mcp-assistant-tab-env"
                  onClick={() => setOutputTab('env')}
                  className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
                    outputTab === 'env'
                      ? 'bg-[#141413] text-[#FAF8F5] dark:bg-stone-100 dark:text-stone-950'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  .env template
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {outputTab === 'json' && (
                  <button
                    type="button"
                    data-testid="mcp-assistant-edit-json"
                    onClick={handleToggleEditJson}
                    className="px-3 py-1.5 border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil size={11} aria-hidden="true" />
                    <span>{isEditingJson ? 'Use Generated' : 'Edit & Validate'}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="mcp-assistant-copy-output"
                  onClick={() => handleCopy(outputTab)}
                  disabled={outputTab === 'json' && !jsonValidation.valid}
                  className="px-3 py-1.5 border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-mono text-[10px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {copiedTarget === outputTab ? (
                    <Check size={12} className="text-[#0D7A53]" />
                  ) : (
                    <Copy size={12} />
                  )}
                  <span>
                    {copiedTarget === outputTab
                      ? 'Copied'
                      : outputTab === 'json'
                        ? 'Copy JSON'
                        : 'Copy .env'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="mcp-assistant-download-output"
                  disabled={outputTab === 'json' && !jsonValidation.valid}
                  onClick={() =>
                    outputTab === 'json'
                      ? triggerTextDownload(
                          client === 'cursor' ? 'mcp.json' : 'claude_desktop_config.snippet.json',
                          activeJsonText + '\n',
                          'application/json'
                        )
                      : triggerTextDownload(
                          'mimi-mcp.env.example',
                          generatedEnv,
                          'text/plain'
                        )
                  }
                  className="px-3 py-1.5 border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-mono text-[10px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Download size={12} />
                  <span>{outputTab === 'json' ? 'Download JSON' : 'Download .env'}</span>
                </button>
              </div>
            </div>

            {/* Real-Time Validation Indicator Strip */}
            <div
              role="status"
              aria-live="polite"
              data-testid="mcp-assistant-validation-status"
              className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border font-mono text-[10.5px] ${
                outputTab === 'json'
                  ? jsonValidation.valid && jsonValidation.schemaValid
                    ? 'border-[#0D7A53]/40 bg-[#0D7A53]/8 text-[#0A6242] dark:text-emerald-300'
                    : jsonValidation.valid
                      ? 'border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                      : 'border-rose-500/45 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  : envValidation.valid
                    ? 'border-[#0D7A53]/40 bg-[#0D7A53]/8 text-[#0A6242] dark:text-emerald-300'
                    : 'border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {outputTab === 'json' ? (
                  jsonValidation.valid && jsonValidation.schemaValid ? (
                    <CheckCircle2 size={13} className="shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={13} className="shrink-0" aria-hidden="true" />
                  )
                ) : envValidation.valid ? (
                  <CheckCircle2 size={13} className="shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={13} className="shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {outputTab === 'json'
                    ? jsonValidation.error
                      ? `${jsonValidation.summary} — ${jsonValidation.error}`
                      : jsonValidation.summary
                    : envValidation.valid
                      ? `Valid .env · ${envValidation.varCount} variables ready`
                      : 'Check environment variable formatting'}
                </span>
              </div>

              <span className="uppercase tracking-[0.14em] text-[9.5px] shrink-0">
                {outputTab === 'json'
                  ? jsonValidation.valid && jsonValidation.schemaValid
                    ? 'Ready to copy'
                    : jsonValidation.valid
                      ? 'Review schema'
                      : 'Copy blocked'
                  : envValidation.valid
                    ? 'Ready to copy'
                    : 'Review template'}
              </span>
            </div>

            {outputTab === 'json' && isEditingJson ? (
              <textarea
                data-testid="mcp-assistant-json-editor"
                value={customJsonDraft}
                onChange={(e) => setCustomJsonDraft(e.target.value)}
                spellCheck={false}
                rows={12}
                aria-label="Editable MCP JSON configuration"
                className={`w-full rounded-xl border bg-[#141413] text-[#FAF8F5] p-4 font-mono text-[11.5px] leading-relaxed focus:outline-none ${
                  jsonValidation.valid
                    ? 'border-[#0D7A53]/60 focus:border-[#109E6C]'
                    : 'border-rose-500/80 focus:border-rose-400'
                }`}
              />
            ) : (
              <pre
                data-testid="mcp-assistant-output"
                className="rounded-xl border border-nous-border/80 bg-[#141413] text-[#FAF8F5] p-4 overflow-x-auto font-mono text-[11.5px] leading-relaxed"
              >
                <code>{outputTab === 'json' ? activeJsonText : generatedEnv}</code>
              </pre>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-nous-subtle">
              <span>
                Target: <span className="font-mono text-nous-text">{activeClientMeta.fileName}</span>{' '}
                · {selectedScopes.length} scope{selectedScopes.length === 1 ? '' : 's'} selected
              </span>
              <button
                type="button"
                onClick={onOpenKeyVault}
                className="font-sans text-xs font-medium text-nous-text hover:text-[#0D7A53] underline underline-offset-4 cursor-pointer"
              >
                Issue or sync your Mimi Key in Account Vault
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="pt-4 border-t border-nous-border/60 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStep((prev) => Math.max(0, prev - 1))}
          disabled={step === 0}
          className="px-3.5 py-2 border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ArrowLeft size={12} aria-hidden="true" />
          <span>Back</span>
        </button>
        <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle tabular-nums">
          Step {step + 1} of {STEP_LABELS.length}
        </span>
        {step < STEP_LABELS.length - 1 ? (
          <button
            type="button"
            data-testid="mcp-assistant-next-btn"
            onClick={() => setStep((prev) => Math.min(STEP_LABELS.length - 1, prev + 1))}
            disabled={step === 1 && selectedScopes.length === 0}
            className="px-4 py-2 bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>Next</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenKeyVault}
            className="px-4 py-2 bg-[#0D7A53] text-white hover:opacity-90 font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-opacity cursor-pointer"
          >
            <span>Open Key Vault</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
