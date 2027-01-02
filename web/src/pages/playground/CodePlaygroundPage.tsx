import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  Play,
  RotateCcw,
  Copy,
  Check,
  Trash2,
  Terminal,
  ChevronDown,
  ChevronUp,
  Clock,
  AlertCircle,
  CheckCircle2,
  Lock,
  Loader2,
} from 'lucide-react'
import { AppShell } from '../../components/layout'
import { api } from '../../services/api'
import { useAuthStore } from '../../store'
import { cn } from '../../lib/utils'

interface PlaygroundLanguage {
  id: string
  name: string
  category?: string
  version?: string
  starter?: string
  available?: boolean
}

interface ExecutionResult {
  ok?: boolean
  language?: string
  version?: string
  status?: string
  stdout?: string
  stderr?: string
  compile_stderr?: string
  compile_output?: string
  exit_code?: number
  compile_time_ms?: number
  run_time_ms?: number
  cached?: boolean
  compile_cache_hit?: boolean
  truncated?: boolean
  error?: string
}

const STARTER_CODE: Record<string, string> = {
  python: `def greet(name: str) -> str:\n    return f"Hello, {name}! Welcome to MadhuTechSkills."\n\nprint(greet("Learner"))\nprint("Squares:", [x * x for x in range(1, 6)])\n`,
  javascript: `const nums = [1, 2, 3, 4, 5];\nconst sum = nums.reduce((acc, n) => acc + n, 0);\n\nconsole.log("Hello from MadhuTechSkills Playground!");\nconsole.log("Sum 1..5 =", sum);\n`,
  typescript: `function greet(name: string): string {\n  return \`Hello, \${name}!\`;\n}\n\nconst scores: number[] = [85, 92, 98];\nconsole.log(greet("TypeScript Developer"));\nconsole.log("Average:", scores.reduce((a, b) => a + b, 0) / scores.length);\n`,
  c: `#include <stdio.h>\n\nint main(void) {\n    int sum = 0;\n    for (int i = 1; i <= 5; i++) {\n        sum += i;\n    }\n    printf("Hello from C! Sum 1..5 = %d\\n", sum);\n    return 0;\n}\n`,
  cpp: `#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> nums = {1, 2, 3, 4, 5};\n    int sum = 0;\n    for (int n : nums) sum += n;\n    std::cout << "Hello from C++! Sum = " << sum << std::endl;\n    return 0;\n}\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Java on MadhuTechSkills!");\n        int sum = 0;\n        for (int i = 1; i <= 5; i++) sum += i;\n        System.out.println("Sum 1..5 = " + sum);\n    }\n}\n`,
  go: `package main\n\nimport "fmt"\n\nfunc main() {\n    sum := 0\n    for i := 1; i <= 5; i++ {\n        sum += i\n    }\n    fmt.Printf("Hello from Go! Sum 1..5 = %d\\n", sum)\n}\n`,
  rust: `fn main() {\n    let sum: i32 = (1..=5).sum();\n    println!("Hello from Rust! Sum 1..5 = {}", sum);\n}\n`,
  sql: `CREATE TABLE learners (id INTEGER PRIMARY KEY, name TEXT, score INTEGER);\nINSERT INTO learners (name, score) VALUES ('Aarav', 94), ('Diya', 89), ('Kabir', 97);\n\nSELECT name, score FROM learners ORDER BY score DESC;\n`,
  bash: `#!/usr/bin/env bash\necho "Hello from Bash!"\nfor i in 1 2 3 4 5; do\n  echo "Step $i"\ndone\n`,
}

const FALLBACK_LANGUAGES: PlaygroundLanguage[] = [
  { id: 'python', name: 'Python 3', category: 'General' },
  { id: 'javascript', name: 'JavaScript (Node)', category: 'Web' },
  { id: 'typescript', name: 'TypeScript', category: 'Web' },
  { id: 'c', name: 'C (GCC)', category: 'Systems' },
  { id: 'cpp', name: 'C++ (G++)', category: 'Systems' },
  { id: 'java', name: 'Java', category: 'General' },
  { id: 'go', name: 'Go', category: 'Systems' },
  { id: 'rust', name: 'Rust', category: 'Systems' },
  { id: 'sql', name: 'SQL (SQLite)', category: 'Database' },
  { id: 'bash', name: 'Bash', category: 'Scripting' },
]

function getStarter(lang: PlaygroundLanguage | undefined, id: string): string {
  return lang?.starter || STARTER_CODE[id] || '// Write your code here\n'
}

export function CodePlaygroundPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const location = useLocation()

  const { data: healthData } = useQuery({
    queryKey: ['playground', 'health'],
    queryFn: () => api.getPlaygroundHealth(),
    staleTime: 30_000,
    retry: false,
  })

  const { data: langRes } = useQuery({
    queryKey: ['playground', 'languages'],
    queryFn: () => api.getPlaygroundLanguages(),
    staleTime: 60_000,
    retry: false,
  })

  const languages: PlaygroundLanguage[] = useMemo(() => {
    const items = langRes?.data?.languages
    if (Array.isArray(items) && items.length > 0) return items
    return FALLBACK_LANGUAGES
  }, [langRes])

  const sandboxOnline = Boolean(healthData?.success)
  const [selectedLang, setSelectedLang] = useState<string>('python')
  const [codeByLang, setCodeByLang] = useState<Record<string, string>>({})
  const [stdin, setStdin] = useState<string>('')
  const [showStdin, setShowStdin] = useState<boolean>(false)
  const [isRunning, setIsRunning] = useState<boolean>(false)
  const [result, setResult] = useState<ExecutionResult | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<boolean>(false)
  const [copiedOut, setCopiedOut] = useState<boolean>(false)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (languages.length > 0 && !languages.some((l) => l.id === selectedLang)) {
      setSelectedLang(languages[0].id)
    }
  }, [languages, selectedLang])

  const activeLanguage = useMemo(
    () => languages.find((l) => l.id === selectedLang),
    [languages, selectedLang]
  )

  const code = codeByLang[selectedLang] ?? getStarter(activeLanguage, selectedLang)
  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code])

  const updateCode = (next: string) => {
    setCodeByLang((prev) => ({ ...prev, [selectedLang]: next }))
  }

  const handleRun = async () => {
    if (!isAuthenticated) {
      toast.error('Please sign in to run code in the playground.')
      return
    }
    if (!code.trim()) {
      toast.error('Write some code before running.')
      return
    }
    setIsRunning(true)
    setErrorMessage(null)
    setResult(null)
    try {
      const response = await api.runPlaygroundCode({
        language: selectedLang,
        code,
        stdin,
        timeout_ms: 4000,
      })
      if (response?.success && response?.data) {
        setResult(response.data as ExecutionResult)
      } else {
        setErrorMessage(response?.error?.message || 'Execution failed.')
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.detail ||
        (err?.response?.status === 429
          ? 'Too many runs in a short time. Please wait a moment and try again.'
          : 'Unable to reach the code execution sandbox right now.')
      setErrorMessage(msg)
    } finally {
      setIsRunning(false)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      void handleRun()
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      const el = e.currentTarget
      const start = el.selectionStart
      const end = el.selectionEnd
      const indent = selectedLang === 'python' ? '    ' : '  '
      const next = code.slice(0, start) + indent + code.slice(end)
      updateCode(next)
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + indent.length
          textareaRef.current.selectionEnd = start + indent.length
        }
      })
    }
  }

  const handleReset = () => {
    setCodeByLang((prev) => ({
      ...prev,
      [selectedLang]: getStarter(activeLanguage, selectedLang),
    }))
    setErrorMessage(null)
    setResult(null)
    toast.success('Reset to starter snippet')
  }

  const handleCopy = async (text: string, which: 'code' | 'out') => {
    try {
      await navigator.clipboard.writeText(text)
      if (which === 'code') {
        setCopiedCode(true)
        setTimeout(() => setCopiedCode(false), 1800)
      } else {
        setCopiedOut(true)
        setTimeout(() => setCopiedOut(false), 1800)
      }
    } catch {
      toast.error('Copy failed. Please copy manually.')
    }
  }

  const statusInfo = useMemo(() => {
    if (!result) return null
    const st = (result.status || '').toLowerCase()
    if (st === 'ok' || (result.ok && result.exit_code === 0)) {
      return {
        label: 'Success',
        className: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30',
        Icon: CheckCircle2,
      }
    }
    if (st === 'compile_error') {
      return {
        label: 'Compile Error',
        className: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
        Icon: AlertCircle,
      }
    }
    if (st === 'timeout') {
      return {
        label: 'Time Limit Exceeded',
        className: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
        Icon: Clock,
      }
    }
    return {
      label: st ? st.replace(/_/g, ' ') : `Exit ${result.exit_code ?? -1}`,
      className: 'bg-error-500/10 text-error-600 dark:text-error-400 border-error-500/30',
      Icon: AlertCircle,
    }
  }, [result])

  const totalTimeMs = (result?.compile_time_ms || 0) + (result?.run_time_ms || 0)
  const combinedStderr = [result?.compile_stderr || result?.compile_output, result?.stderr]
    .filter(Boolean)
    .join('\n')
  const callbackUrl = encodeURIComponent(`${location.pathname}${location.search}`)

  return (
    <AppShell showFooter={false}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-0 py-6 sm:py-8 lg:py-0 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="size-9 rounded-xl bg-primary-100 border border-primary-300/60 flex items-center justify-center text-teal-800 shrink-0">
                <Terminal className="size-4.5" aria-hidden="true" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-text-primary">
                Code Playground
              </h1>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                  sandboxOnline
                    ? 'bg-teal-500/10 border-teal-500/30 text-teal-700 dark:text-teal-300'
                    : 'bg-bg-tertiary border-border-primary text-text-muted'
                )}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    sandboxOnline ? 'bg-teal-600' : 'bg-text-muted'
                  )}
                  aria-hidden="true"
                />
                {sandboxOnline ? 'Sandbox Online' : 'Sandbox Offline'}
              </span>
            </div>
            <p className="text-sm text-text-secondary">
              Practice code snippets safely inside an isolated execution environment.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label htmlFor="playground-language" className="sr-only">
              Select language
            </label>
            <select
              id="playground-language"
              value={selectedLang}
              onChange={(e) => {
                setSelectedLang(e.target.value)
                setErrorMessage(null)
                setResult(null)
              }}
              className="h-10 rounded-xl border border-border-primary bg-bg-card px-3 pr-8 text-sm font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/40"
            >
              {languages.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.name}
                  {lang.version ? ` (${lang.version})` : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-border-primary bg-bg-card text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors cursor-pointer"
              title="Reset to starter code"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => void handleRun()}
              disabled={isRunning || !isAuthenticated}
              className={cn(
                'inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer',
                isAuthenticated
                  ? 'bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-60'
                  : 'bg-bg-tertiary text-text-muted border border-border-primary cursor-not-allowed'
              )}
              title={isAuthenticated ? 'Run code (Ctrl/Cmd + Enter)' : 'Sign in to execute code'}
            >
              {isRunning ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="size-4 fill-current" aria-hidden="true" />
              )}
              {isRunning ? 'Running...' : 'Run Code'}
            </button>
          </div>
        </div>

        {/* Auth banner for guests */}
        {!isAuthenticated && (
          <div className="rounded-2xl border border-border-primary bg-bg-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="size-9 rounded-xl bg-bg-tertiary flex items-center justify-center text-text-secondary shrink-0">
                <Lock className="size-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Sign in to execute code
                </p>
                <p className="text-xs text-text-secondary">
                  You can write and explore starter snippets right away. Running code requires a free MadhuTechSkills learner account.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to={`/login?callbackUrl=${callbackUrl}`}
                className="inline-flex items-center justify-center h-9 px-4 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to={`/register?callbackUrl=${callbackUrl}`}
                className="inline-flex items-center justify-center h-9 px-4 rounded-xl border border-border-primary bg-bg-card text-text-primary text-xs font-semibold hover:bg-bg-tertiary transition-colors"
              >
                Create Account
              </Link>
            </div>
          </div>
        )}

        {/* Split Editor + Output */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Code Editor Panel */}
          <div className="lg:col-span-7 flex flex-col rounded-2xl border border-border-primary bg-bg-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border-primary bg-bg-secondary/60">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-text-primary truncate">
                  {activeLanguage?.name || selectedLang}
                </span>
                <span className="text-[11px] text-text-muted hidden sm:inline">
                  Ctrl / ⌘ + Enter to run
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(code, 'code')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="size-3.5 text-teal-600" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                {copiedCode ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="relative flex flex-1 min-h-[340px] sm:min-h-[420px] bg-slate-950 text-slate-100 font-mono text-[13px] leading-6">
              <div
                aria-hidden="true"
                className="hidden sm:block select-none py-4 px-3 text-right text-slate-500 border-r border-slate-800/80 min-w-[3rem] bg-slate-950"
              >
                {Array.from({ length: lineCount }, (_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                ))}
              </div>
              <textarea
                ref={textareaRef}
                value={code}
                onChange={(e) => updateCode(e.target.value)}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                aria-label="Source code editor"
                className="flex-1 w-full resize-none bg-transparent p-4 text-slate-100 placeholder:text-slate-500 focus:outline-none overflow-x-auto whitespace-pre"
              />
            </div>

            {/* Collapsible stdin */}
            <div className="border-t border-border-primary bg-bg-secondary/50">
              <button
                type="button"
                onClick={() => setShowStdin((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
              >
                <span>Standard Input (stdin){stdin.trim() ? ' • provided' : ''}</span>
                {showStdin ? (
                  <ChevronUp className="size-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="size-4" aria-hidden="true" />
                )}
              </button>
              {showStdin && (
                <div className="px-4 pb-3">
                  <textarea
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    rows={3}
                    placeholder="Optional input passed to your program via stdin..."
                    className="w-full rounded-xl border border-border-primary bg-bg-card px-3 py-2 font-mono text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary-500/40 resize-y"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Output Console Panel */}
          <div className="lg:col-span-5 flex flex-col rounded-2xl border border-border-primary bg-bg-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border-primary bg-bg-secondary/60">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-xs font-semibold text-text-primary">Output</span>
                {statusInfo && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize',
                      statusInfo.className
                    )}
                  >
                    <statusInfo.Icon className="size-3" aria-hidden="true" />
                    {statusInfo.label}
                  </span>
                )}
                {result?.cached && (
                  <span className="rounded-full border border-border-primary bg-bg-tertiary px-2 py-0.5 text-[10.5px] font-medium text-text-muted">
                    Cached
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {(result?.stdout || combinedStderr) && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        [result?.stdout, combinedStderr].filter(Boolean).join('\n'),
                        'out'
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors cursor-pointer"
                    title="Copy output"
                  >
                    {copiedOut ? (
                      <Check className="size-3.5 text-teal-600" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setResult(null)
                    setErrorMessage(null)
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors cursor-pointer"
                  title="Clear output"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[260px] lg:min-h-[420px] p-4 bg-slate-950 text-slate-100 font-mono text-[13px] leading-relaxed overflow-auto space-y-4">
              {isRunning && (
                <div className="flex items-center gap-2.5 text-slate-300 text-xs">
                  <Loader2 className="size-4 animate-spin text-teal-400" aria-hidden="true" />
                  Executing in isolated sandbox...
                </div>
              )}

              {!isRunning && errorMessage && (
                <div className="rounded-xl border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-200 whitespace-pre-wrap break-words">
                  {errorMessage}
                </div>
              )}

              {!isRunning && !errorMessage && !result && (
                <p className="text-slate-400 text-xs">
                  {sandboxOnline
                    ? 'Click "Run Code" (or press Ctrl / ⌘ + Enter) to see program output here.'
                    : 'Sandbox server is currently offline. Once the isolated CompileBox EC2 is connected via COMPILEBOX_URL, output will appear here.'}
                </p>
              )}

              {!isRunning && result && (
                <>
                  {result.stdout ? (
                    <div>
                      <div className="text-[10.5px] uppercase tracking-wider text-slate-400 mb-1.5">
                        stdout
                      </div>
                      <pre className="whitespace-pre-wrap break-words text-slate-100">
                        {result.stdout}
                      </pre>
                    </div>
                  ) : (
                    !combinedStderr && (
                      <p className="text-slate-400 text-xs italic">
                        Program finished with no output.
                      </p>
                    )
                  )}

                  {combinedStderr && (
                    <div>
                      <div className="text-[10.5px] uppercase tracking-wider text-red-300 mb-1.5">
                        {result.status === 'compile_error' ? 'compiler output' : 'stderr'}
                      </div>
                      <pre className="whitespace-pre-wrap break-words text-red-200">
                        {combinedStderr}
                      </pre>
                    </div>
                  )}

                  {result.truncated && (
                    <p className="text-xs text-amber-300">
                      Output was truncated because it exceeded the sandbox output limit.
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Footer telemetry */}
            <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-border-primary bg-bg-secondary/50 text-[11px] text-text-muted">
              <div className="flex items-center gap-3 flex-wrap">
                <span>
                  Exit code:{' '}
                  <span className="font-mono font-semibold text-text-primary">
                    {result?.exit_code ?? '—'}
                  </span>
                </span>
                <span>
                  Time:{' '}
                  <span className="font-mono font-semibold text-text-primary">
                    {result ? `${totalTimeMs} ms` : '—'}
                  </span>
                </span>
              </div>
              <span className="hidden sm:inline">Isolated EC2 Sandbox</span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
