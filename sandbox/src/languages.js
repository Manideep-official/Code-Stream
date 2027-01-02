'use strict';

const { execFile } = require('node:child_process');
const path = require('node:path');

const IS_WIN = process.platform === 'win32';
const EXE = IS_WIN ? '.exe' : '';

/**
 * Helper to validate that a probed version output isn't a Windows Store stub
 * or empty error.
 */
function probeBinary(cmd, args = ['--version'], timeoutMs = 4000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    try {
      const child = execFile(
        cmd,
        args,
        {
          timeout: timeoutMs,
          windowsHide: true,
          maxBuffer: 64 * 1024,
        },
        (err, stdout, stderr) => {
          const combined = `${stdout || ''}\n${stderr || ''}`.trim();
          if (err && !combined) return finish(null);
          // Filter WindowsApps Microsoft Store redirect stubs
          if (
            /Python was not found|run without arguments to install from the Microsoft Store/i.test(
              combined
            )
          ) {
            return finish(null);
          }
          if (err && err.code !== 0) {
            // Some tools (like `lua -v` or `java -version`) exit 0, others may return non-zero on unknown flag
            return finish(null);
          }
          const firstLine =
            combined
              .split(/\r?\n/)
              .map((l) => l.trim())
              .find(Boolean) || 'available';
          finish(firstLine.slice(0, 120));
        }
      );
      child.on('error', () => finish(null));
    } catch {
      finish(null);
    }
  });
}

/**
 * Complete declarative registry of supported programming languages.
 * Each entry defines:
 *   - id: canonical URL-safe language identifier (/api/v1/run/{id})
 *   - name: human-readable display name
 *   - category: grouping for dashboards
 *   - aliases: alternate names accepted in URL or JSON body
 *   - ext: source file extension
 *   - filename: default source filename
 *   - compiled: whether binary caching applies
 *   - memoryMode: 'strict' (RLIMIT_AS OK) | 'managed' (skip strict RLIMIT_AS; rely on runtime heap flags)
 *   - extraPids: extra thread/PID allowance for runtimes (JVM/Go/.NET/Node)
 *   - detect: array of candidate probes [{ cmd, args, key }]
 *   - starter: clean default Hello World code for the test harness & docs
 *   - buildCompile / buildRun: command builders returning { cmd, args, env?, artifact? }
 *   - allowedFlags: safe whitelist patterns for student-passed compiler flags
 */
const LANGUAGE_DEFS = [
  {
    id: 'python',
    name: 'Python 3',
    category: 'general',
    aliases: ['py', 'python3', 'py3'],
    ext: '.py',
    filename: 'main.py',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [
      { cmd: 'python3', args: ['--version'] },
      { cmd: 'python', args: ['--version'] },
    ],
    buildRun: ({ cmd, file, args }) => ({
      cmd,
      // -u unbuffered, -s no user site-packages, -E ignore PYTHON* env vars, -B no .pyc
      // (Keeps script's own ephemeral workDir on sys.path so multi-file student imports work.)
      args: ['-u', '-s', '-E', '-B', file, ...args],
      env: { PYTHONDONTWRITEBYTECODE: '1', PYTHONIOENCODING: 'utf-8' },
    }),
    starter: 'name = input().strip() if False else "Student"\nprint(f"Hello, {name}! Python is ready.")\nprint("Sum 1..5 =", sum(range(1, 6)))\n',
  },
  {
    id: 'javascript',
    name: 'JavaScript (Node.js)',
    category: 'web',
    aliases: ['js', 'node', 'nodejs', 'mjs'],
    ext: '.js',
    filename: 'main.js',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [{ cmd: process.execPath, args: ['--version'], displayCmd: 'node' }, { cmd: 'node', args: ['--version'] }],
    buildRun: ({ cmd, file, args, memoryMb }) => ({
      cmd,
      args: [`--max-old-space-size=${Math.max(64, Math.min(memoryMb, 512))}`, file, ...args],
    }),
    starter: 'const nums = [1, 2, 3, 4, 5];\nconst sum = nums.reduce((a, b) => a + b, 0);\nconsole.log("Hello from JavaScript!");\nconsole.log("Sum =", sum);\n',
  },
  {
    id: 'typescript',
    name: 'TypeScript',
    category: 'web',
    aliases: ['ts'],
    ext: '.ts',
    filename: 'main.ts',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [
      // Node 22.6+/24+ natively executes TypeScript!
      { cmd: process.execPath, args: ['-e', 'const major=Number(process.versions.node.split(".")[0]); if(major<23) process.exit(1); console.log("node-ts "+process.version);'], key: 'node-ts' },
      { cmd: 'tsx', args: ['--version'], key: 'tsx' },
      { cmd: 'deno', args: ['--version'], key: 'deno' },
    ],
    buildRun: ({ cmd, key, file, args, memoryMb }) => {
      if (key === 'deno') {
        return { cmd, args: ['run', '--no-prompt', '--quiet', file, ...args] };
      }
      if (key === 'tsx') {
        return { cmd, args: [file, ...args] };
      }
      return {
        cmd,
        args: [
          `--max-old-space-size=${Math.max(64, Math.min(memoryMb, 512))}`,
          '--no-warnings',
          file,
          ...args,
        ],
      };
    },
    starter: 'interface Student {\n  name: string;\n  score: number;\n}\nconst s: Student = { name: "Ada", score: 100 };\nconsole.log(`Hello, ${s.name}! Score: ${s.score}`);\n',
  },
  {
    id: 'c',
    name: 'C (GCC)',
    category: 'systems',
    aliases: ['gcc', 'c11', 'c17', 'clang-c'],
    ext: '.c',
    filename: 'main.c',
    compiled: true,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [
      { cmd: 'gcc', args: ['--version'] },
      { cmd: 'clang', args: ['--version'] },
    ],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return {
        cmd,
        args: [file, '-std=c17', '-O1', '-Wall', ...flags, '-o', bin, ...(IS_WIN ? [] : ['-lm'])],
        artifact: bin,
      };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello from C!\\n");\n    return 0;\n}\n',
  },
  {
    id: 'cpp',
    name: 'C++ (G++)',
    category: 'systems',
    aliases: ['c++', 'g++', 'cpp17', 'cpp20', 'cxx'],
    ext: '.cpp',
    filename: 'main.cpp',
    compiled: true,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [
      { cmd: 'g++', args: ['--version'] },
      { cmd: 'clang++', args: ['--version'] },
    ],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return {
        cmd,
        args: [file, '-std=c++20', '-O1', '-Wall', ...flags, '-o', bin],
        artifact: bin,
      };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: '#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v{1, 2, 3, 4, 5};\n    int sum = 0;\n    for (int x : v) sum += x;\n    std::cout << "Hello from C++! Sum = " << sum << std::endl;\n    return 0;\n}\n',
  },
  {
    id: 'java',
    name: 'Java (OpenJDK)',
    category: 'jvm',
    aliases: ['jdk', 'openjdk'],
    ext: '.java',
    filename: 'Main.java',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 64,
    specialHandler: 'java',
    detect: [{ cmd: 'javac', args: ['-version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => ({
      cmd,
      args: ['-d', outDir, ...flags, file],
      artifact: outDir,
    }),
    buildRun: ({ outDir, mainClass, args, memoryMb }) => ({
      cmd: 'java',
      args: [
        `-Xmx${Math.max(64, Math.min(memoryMb, 512))}m`,
        '-XX:+UseSerialGC',
        '-XX:TieredStopAtLevel=1',
        '-cp',
        outDir,
        mainClass || 'Main',
        ...args,
      ],
    }),
    starter: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Java!");\n        int sum = 0;\n        for (int i = 1; i <= 5; i++) sum += i;\n        System.out.println("Sum = " + sum);\n    }\n}\n',
  },
  {
    id: 'csharp',
    name: 'C# (.NET)',
    category: 'systems',
    aliases: ['cs', 'c#', 'dotnet', 'mono'],
    ext: '.cs',
    filename: 'Program.cs',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 64,
    specialHandler: 'csharp',
    detect: [
      { cmd: 'mcs', args: ['--version'], key: 'mcs' },
      { cmd: 'dotnet', args: ['--version'], key: 'dotnet' },
    ],
    starter: 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello from C#!");\n    }\n}\n',
  },
  {
    id: 'go',
    name: 'Go',
    category: 'systems',
    aliases: ['golang'],
    ext: '.go',
    filename: 'main.go',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [{ cmd: 'go', args: ['version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return {
        cmd,
        args: ['build', ...flags, '-o', bin, file],
        artifact: bin,
        env: { CGO_ENABLED: '0', GOMAXPROCS: '1' },
      };
    },
    buildRun: ({ artifact, args }) => ({
      cmd: artifact,
      args,
      env: { GOMAXPROCS: '1' },
    }),
    starter: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello from Go!")\n}\n',
  },
  {
    id: 'rust',
    name: 'Rust',
    category: 'systems',
    aliases: ['rs'],
    ext: '.rs',
    filename: 'main.rs',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [{ cmd: 'rustc', args: ['--version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return {
        cmd,
        // opt-level=0 compiles 3x-5x faster for interactive classroom practice
        args: ['--edition', '2021', '-C', 'opt-level=0', ...flags, '-o', bin, file],
        artifact: bin,
      };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'fn main() {\n    let sum: i32 = (1..=5).sum();\n    println!("Hello from Rust! Sum = {}", sum);\n}\n',
  },
  {
    id: 'sql',
    name: 'SQL (SQLite)',
    category: 'data',
    aliases: ['sqlite', 'sqlite3'],
    ext: '.sql',
    filename: 'main.sql',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    specialHandler: 'sql',
    detect: [
      { cmd: 'sqlite3', args: ['--version'], key: 'sqlite3' },
      { cmd: 'python3', args: ['-c', 'import sqlite3; print("sqlite3", sqlite3.sqlite_version)'], key: 'py-sqlite3' },
      { cmd: 'python', args: ['-c', 'import sqlite3; print("sqlite3", sqlite3.sqlite_version)'], key: 'py-sqlite3' },
    ],
    starter: 'CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, score INTEGER);\nINSERT INTO students (name, score) VALUES (\'Aarav\', 95), (\'Maya\', 98), (\'Liam\', 91);\nSELECT name, score FROM students ORDER BY score DESC;\n',
  },
  {
    id: 'ruby',
    name: 'Ruby',
    category: 'scripting',
    aliases: ['rb'],
    ext: '.rb',
    filename: 'main.rb',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 16,
    detect: [{ cmd: 'ruby', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'puts "Hello from Ruby!"\nputs "Sum = #{(1..5).sum}"\n',
  },
  {
    id: 'php',
    name: 'PHP',
    category: 'web',
    aliases: ['php8'],
    ext: '.php',
    filename: 'main.php',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'php', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({
      cmd,
      args: ['-d', 'disable_functions=exec,shell_exec,system,passthru,proc_open,popen', '-f', file, '--', ...args],
    }),
    starter: '<?php\necho "Hello from PHP!\\n";\necho "Sum = " . array_sum(range(1, 5)) . "\\n";\n',
  },
  {
    id: 'perl',
    name: 'Perl',
    category: 'scripting',
    aliases: ['pl'],
    ext: '.pl',
    filename: 'main.pl',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'perl', args: ['-v'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'use strict;\nuse warnings;\nprint "Hello from Perl!\\n";\n',
  },
  {
    id: 'lua',
    name: 'Lua',
    category: 'scripting',
    aliases: ['lua5.4', 'luajit'],
    ext: '.lua',
    filename: 'main.lua',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [
      { cmd: 'lua', args: ['-v'] },
      { cmd: 'lua5.4', args: ['-v'] },
      { cmd: 'lua5.3', args: ['-v'] },
      { cmd: 'luajit', args: ['-v'] },
    ],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'print("Hello from Lua!")\nlocal sum = 0\nfor i = 1, 5 do sum = sum + i end\nprint("Sum = " .. sum)\n',
  },
  {
    id: 'bash',
    name: 'Bash / Shell',
    category: 'shell',
    aliases: ['sh', 'shell'],
    ext: '.sh',
    filename: 'main.sh',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 8,
    detect: IS_WIN ? [] : [{ cmd: 'bash', args: ['--version'] }, { cmd: 'sh', args: ['-c', 'echo POSIX sh'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: '#!/usr/bin/env bash\necho "Hello from Bash!"\nsum=0\nfor i in 1 2 3 4 5; do sum=$((sum + i)); done\necho "Sum = $sum"\n',
  },
  {
    id: 'powershell',
    name: 'PowerShell',
    category: 'shell',
    aliases: ['ps1', 'pwsh'],
    ext: '.ps1',
    filename: 'main.ps1',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [
      { cmd: 'pwsh', args: ['-NoLogo', '-NoProfile', '-Command', '$PSVersionTable.PSVersion.ToString()'] },
      ...(IS_WIN ? [{ cmd: 'powershell.exe', args: ['-NoLogo', '-NoProfile', '-Command', '$PSVersionTable.PSVersion.ToString()'] }] : []),
    ],
    buildRun: ({ cmd, file, args }) => ({
      cmd,
      args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file, ...args],
    }),
    starter: 'Write-Output "Hello from PowerShell!"\n$sum = (1..5 | Measure-Object -Sum).Sum\nWrite-Output "Sum = $sum"\n',
  },
  {
    id: 'r',
    name: 'R',
    category: 'data',
    aliases: ['rlang', 'rscript'],
    ext: '.R',
    filename: 'main.R',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 16,
    detect: [{ cmd: 'Rscript', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: ['--vanilla', file, ...args] }),
    starter: 'cat("Hello from R!\\n")\ncat("Sum =", sum(1:5), "\\n")\n',
  },
  {
    id: 'kotlin',
    name: 'Kotlin',
    category: 'jvm',
    aliases: ['kt', 'kts'],
    ext: '.kt',
    filename: 'Main.kt',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 64,
    detect: [{ cmd: 'kotlinc', args: ['-version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const jar = path.join(outDir, 'app.jar');
      return { cmd, args: [file, '-include-runtime', '-d', jar, ...flags], artifact: jar };
    },
    buildRun: ({ artifact, args, memoryMb }) => ({
      cmd: 'java',
      args: [`-Xmx${Math.max(64, Math.min(memoryMb, 512))}m`, '-XX:+UseSerialGC', '-jar', artifact, ...args],
    }),
    starter: 'fun main() {\n    println("Hello from Kotlin!")\n    println("Sum = ${(1..5).sum()}")\n}\n',
  },
  {
    id: 'swift',
    name: 'Swift',
    category: 'mobile',
    aliases: [],
    ext: '.swift',
    filename: 'main.swift',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [{ cmd: 'swiftc', args: ['--version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return { cmd, args: [file, ...flags, '-o', bin], artifact: bin };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'print("Hello from Swift!")\nprint("Sum = \\((1...5).reduce(0, +))")\n',
  },
  {
    id: 'scala',
    name: 'Scala',
    category: 'jvm',
    aliases: ['sc'],
    ext: '.scala',
    filename: 'Main.scala',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 64,
    detect: [{ cmd: 'scalac', args: ['-version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => ({ cmd, args: ['-d', outDir, ...flags, file], artifact: outDir }),
    buildRun: ({ artifact, args, memoryMb }) => ({
      cmd: 'scala',
      args: [`-J-Xmx${Math.max(64, Math.min(memoryMb, 512))}m`, '-cp', artifact, 'Main', ...args],
    }),
    starter: 'object Main extends App {\n  println("Hello from Scala!")\n}\n',
  },
  {
    id: 'dart',
    name: 'Dart',
    category: 'mobile',
    aliases: ['flutter-dart'],
    ext: '.dart',
    filename: 'main.dart',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [{ cmd: 'dart', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: ['run', file, ...args] }),
    starter: 'void main() {\n  print("Hello from Dart!");\n}\n',
  },
  {
    id: 'julia',
    name: 'Julia',
    category: 'data',
    aliases: ['jl'],
    ext: '.jl',
    filename: 'main.jl',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 32,
    detect: [{ cmd: 'julia', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: ['--startup-file=no', file, ...args] }),
    starter: 'println("Hello from Julia!")\nprintln("Sum = ", sum(1:5))\n',
  },
  {
    id: 'haskell',
    name: 'Haskell (GHC)',
    category: 'functional',
    aliases: ['hs', 'ghc'],
    ext: '.hs',
    filename: 'main.hs',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 16,
    detect: [{ cmd: 'ghc', args: ['--version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return { cmd, args: ['-O0', '-outputdir', outDir, '-o', bin, ...flags, file], artifact: bin };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'main :: IO ()\nmain = putStrLn "Hello from Haskell!"\n',
  },
  {
    id: 'elixir',
    name: 'Elixir',
    category: 'functional',
    aliases: ['ex', 'exs'],
    ext: '.exs',
    filename: 'main.exs',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 48,
    detect: [{ cmd: 'elixir', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'IO.puts("Hello from Elixir!")\nIO.puts("Sum = #{Enum.sum(1..5)}")\n',
  },
  {
    id: 'erlang',
    name: 'Erlang',
    category: 'functional',
    aliases: ['erl', 'escript'],
    ext: '.erl',
    filename: 'main.erl',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 48,
    detect: [{ cmd: 'escript', args: ['-h'] }, { cmd: 'erl', args: ['-version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'main(_) ->\n    io:format("Hello from Erlang!~n").\n',
  },
  {
    id: 'clojure',
    name: 'Clojure',
    category: 'functional',
    aliases: ['clj'],
    ext: '.clj',
    filename: 'main.clj',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 64,
    detect: [
      { cmd: 'bb', args: ['--version'], key: 'bb' },
      { cmd: 'clojure', args: ['--version'], key: 'clojure' },
    ],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: '(println "Hello from Clojure!")\n(println "Sum =" (reduce + (range 1 6)))\n',
  },
  {
    id: 'fsharp',
    name: 'F#',
    category: 'functional',
    aliases: ['fs', 'f#', 'fsx'],
    ext: '.fsx',
    filename: 'main.fsx',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 64,
    detect: [{ cmd: 'dotnet', args: ['--version'], key: 'dotnet-fsi' }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: ['fsi', '--nologo', file, ...args] }),
    starter: 'printfn "Hello from F#!"\nprintfn "Sum = %d" (List.sum [1..5])\n',
  },
  {
    id: 'ocaml',
    name: 'OCaml',
    category: 'functional',
    aliases: ['ml'],
    ext: '.ml',
    filename: 'main.ml',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'ocaml', args: ['-version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'let () = print_endline "Hello from OCaml!"\n',
  },
  {
    id: 'zig',
    name: 'Zig',
    category: 'systems',
    aliases: [],
    ext: '.zig',
    filename: 'main.zig',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 16,
    detect: [{ cmd: 'zig', args: ['version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return { cmd, args: ['build-exe', file, `-femit-bin=${bin}`, ...flags], artifact: bin };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'const std = @import("std");\npub fn main(init: std.process.Init) !void {\n    var buf: [256]u8 = undefined;\n    var w = std.Io.File.stdout().writer(init.io, &buf);\n    try w.interface.writeAll("Hello from Zig!\\n");\n    try w.interface.flush();\n}\n',
  },
  {
    id: 'nim',
    name: 'Nim',
    category: 'systems',
    aliases: [],
    ext: '.nim',
    filename: 'main.nim',
    compiled: true,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'nim', args: ['--version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return { cmd, args: ['c', '--hints:off', '--verbosity:0', `--nimcache:${path.join(outDir, 'nc')}`, `-o:${bin}`, ...flags, file], artifact: bin };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'echo "Hello from Nim!"\n',
  },
  {
    id: 'groovy',
    name: 'Groovy',
    category: 'jvm',
    aliases: [],
    ext: '.groovy',
    filename: 'main.groovy',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 64,
    detect: [{ cmd: 'groovy', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'println "Hello from Groovy!"\nprintln "Sum = ${(1..5).sum()}"\n',
  },
  {
    id: 'awk',
    name: 'AWK',
    category: 'data',
    aliases: ['gawk'],
    ext: '.awk',
    filename: 'main.awk',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'gawk', args: ['--version'] }, { cmd: 'awk', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: ['-f', file, ...args] }),
    starter: 'BEGIN {\n    print "Hello from AWK!"\n    s = 0; for (i = 1; i <= 5; i++) s += i\n    print "Sum =", s\n}\n',
  },
  {
    id: 'tcl',
    name: 'Tcl',
    category: 'scripting',
    aliases: [],
    ext: '.tcl',
    filename: 'main.tcl',
    compiled: false,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'tclsh', args: [] }],
    buildRun: ({ cmd, file, args }) => ({ cmd, args: [file, ...args] }),
    starter: 'puts "Hello from Tcl!"\n',
  },
  {
    id: 'pascal',
    name: 'Pascal (FreePascal)',
    category: 'systems',
    aliases: ['pas', 'fpc'],
    ext: '.pas',
    filename: 'main.pas',
    compiled: true,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'fpc', args: ['-iV'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return { cmd, args: ['-v0', `-FE${outDir}`, `-o${bin}`, ...flags, file], artifact: bin };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'program Hello;\nbegin\n  writeln(\'Hello from Pascal!\');\nend.\n',
  },
  {
    id: 'fortran',
    name: 'Fortran (GFortran)',
    category: 'data',
    aliases: ['f90', 'f95', 'gfortran'],
    ext: '.f90',
    filename: 'main.f90',
    compiled: true,
    memoryMode: 'strict',
    extraPids: 0,
    detect: [{ cmd: 'gfortran', args: ['--version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return { cmd, args: [file, ...flags, '-o', bin], artifact: bin };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'program hello\n    print *, "Hello from Fortran!"\nend program hello\n',
  },
  {
    id: 'objc',
    name: 'Objective-C',
    category: 'mobile',
    aliases: ['objective-c'],
    ext: '.m',
    filename: 'main.m',
    compiled: true,
    memoryMode: 'managed',
    extraPids: 16,
    detect: IS_WIN ? [] : [{ cmd: 'clang', args: ['--version'] }],
    buildCompile: ({ cmd, file, outDir, flags }) => {
      const bin = path.join(outDir, `prog${EXE}`);
      return { cmd, args: [file, ...flags, '-o', bin, '-lobjc'], artifact: bin };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: '#import <stdio.h>\nint main(void) { printf("Hello from Objective-C!\\n"); return 0; }\n',
  },
  {
    id: 'asm',
    name: 'Assembly (NASM x86_64)',
    category: 'systems',
    aliases: ['nasm', 'assembly'],
    ext: '.asm',
    filename: 'main.asm',
    compiled: true,
    memoryMode: 'strict',
    extraPids: 0,
    detect: IS_WIN ? [] : [{ cmd: 'nasm', args: ['-v'] }],
    buildCompile: ({ file, outDir }) => {
      const obj = path.join(outDir, 'main.o');
      const bin = path.join(outDir, 'prog');
      return {
        cmd: 'sh',
        args: ['-c', 'nasm -f elf64 "$1" -o "$2" && ld "$2" -o "$3"', '_', file, obj, bin],
        artifact: bin,
      };
    },
    buildRun: ({ artifact, args }) => ({ cmd: artifact, args }),
    starter: 'section .data\n    msg db "Hello from Assembly!", 10\n    len equ $ - msg\nsection .text\n    global _start\n_start:\n    mov rax, 1\n    mov rdi, 1\n    mov rsi, msg\n    mov rdx, len\n    syscall\n    mov rax, 60\n    xor rdi, rdi\n    syscall\n',
  },
  {
    id: 'prolog',
    name: 'Prolog (SWI-Prolog)',
    category: 'other',
    aliases: ['plg', 'swipl'],
    ext: '.pl',
    filename: 'main.pl',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 8,
    detect: [{ cmd: 'swipl', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({
      cmd,
      args: ['-q', '-g', 'main', '-t', 'halt', file, ...args],
    }),
    starter: 'main :-\n    write(\'Hello from Prolog!\'), nl.\n',
  },
  {
    id: 'lisp',
    name: 'Common Lisp (SBCL)',
    category: 'functional',
    aliases: ['common-lisp', 'cl', 'sbcl'],
    ext: '.lisp',
    filename: 'main.lisp',
    compiled: false,
    memoryMode: 'managed',
    extraPids: 8,
    detect: [{ cmd: 'sbcl', args: ['--version'] }],
    buildRun: ({ cmd, file, args }) => ({
      cmd,
      args: ['--script', file, ...args],
    }),
    starter: '(format t "Hello from Common Lisp!~%")\n',
  },
];

// Build fast lookup maps
const BY_ID = new Map();
const ALIAS_MAP = new Map();

for (const def of LANGUAGE_DEFS) {
  BY_ID.set(def.id, def);
  ALIAS_MAP.set(def.id, def.id);
  for (const alias of def.aliases || []) {
    ALIAS_MAP.set(alias.toLowerCase(), def.id);
  }
}

// Runtime availability state populated by detectLanguages()
const runtimeState = new Map();

/**
 * Probe all configured language runtimes in parallel.
 * Returns summary { total, available, unavailable }.
 */
async function detectLanguages() {
  await Promise.all(
    LANGUAGE_DEFS.map(async (def) => {
      let found = null;
      for (const candidate of def.detect || []) {
        if (!candidate.args || candidate.args.length === 0) {
          // Tools without a clean --version flag (e.g. tclsh)
          const version = await probeBinary('sh', ['-c', `command -v ${candidate.cmd}`], 2000);
          if (version) {
            found = { cmd: candidate.cmd, key: candidate.key || candidate.cmd, version: 'installed' };
            break;
          }
          continue;
        }
        const version = await probeBinary(candidate.cmd, candidate.args, 4000);
        if (version) {
          found = {
            cmd: candidate.cmd,
            key: candidate.key || candidate.displayCmd || candidate.cmd,
            version,
          };
          break;
        }
      }

      runtimeState.set(def.id, {
        available: Boolean(found),
        cmd: found?.cmd || null,
        key: found?.key || null,
        version: found?.version || null,
      });
    })
  );

  let available = 0;
  for (const st of runtimeState.values()) {
    if (st.available) available++;
  }
  return {
    total: LANGUAGE_DEFS.length,
    available,
    unavailable: LANGUAGE_DEFS.length - available,
  };
}

function resolveLanguage(input) {
  if (!input || typeof input !== 'string') return null;
  const key = decodeURIComponent(input).trim().toLowerCase();
  const id = ALIAS_MAP.get(key);
  if (!id) return null;
  const def = BY_ID.get(id);
  const state = runtimeState.get(id) || { available: false, cmd: null, key: null, version: null };
  return { def, state };
}

function serializeLanguage(def, basePath = '/api/v1') {
  const st = runtimeState.get(def.id) || { available: false, version: null };
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    aliases: def.aliases,
    extension: def.ext,
    filename: def.filename,
    compiled: Boolean(def.compiled),
    available: st.available,
    version: st.version,
    endpoint: `${basePath}/run/${def.id}`,
    alias_endpoints: (def.aliases || []).map((a) => `${basePath}/run/${encodeURIComponent(a)}`),
    starter: def.starter,
  };
}

function listLanguages(filters = {}) {
  let items = LANGUAGE_DEFS.map((d) => serializeLanguage(d));
  if (filters.available === true) items = items.filter((l) => l.available);
  if (filters.available === false) items = items.filter((l) => !l.available);
  if (filters.category) {
    const cat = String(filters.category).trim().toLowerCase();
    items = items.filter((l) => l.category === cat);
  }
  if (filters.search) {
    const q = String(filters.search).trim().toLowerCase();
    items = items.filter(
      (l) =>
        l.id.includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.aliases.some((a) => a.includes(q))
    );
  }
  return items;
}

/**
 * Only allow safe compiler flags (e.g. -O2, -Wall, -std=c11, -lm, -DNAME=VAL).
 * Blocks arbitrary output path injection or shell/response-file (@file) abuse.
 */
const SAFE_FLAG_RE = /^(-O[0-3s]?|-std=[a-z0-9+]+|-Wall|-Wextra|-Werror|-pedantic|-w|-lm|-lpthread|-pthread|-D[A-Za-z_][A-Za-z0-9_]*(=[A-Za-z0-9_.-]+)?|-f[a-z-]+)$/;

function sanitizeFlags(flags) {
  if (!Array.isArray(flags)) return [];
  const safe = [];
  for (const f of flags.slice(0, 12)) {
    if (typeof f === 'string' && SAFE_FLAG_RE.test(f.trim())) {
      safe.push(f.trim());
    }
  }
  return safe;
}

module.exports = {
  LANGUAGE_DEFS,
  detectLanguages,
  resolveLanguage,
  serializeLanguage,
  listLanguages,
  sanitizeFlags,
};
