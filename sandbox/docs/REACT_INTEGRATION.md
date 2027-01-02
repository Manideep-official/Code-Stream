# React Integration Guide

Every coding language class in your React app can connect cleanly to its own dedicated endpoint link (`POST /api/v1/run/{language}` via Django proxy OR directly to CompileBox with CORS enabled).

## 1. Reusable Hook (`useSandbox.js`)

```jsx
import { useState, useCallback } from 'react';

const API_BASE = import.meta.env.VITE_SANDBOX_URL || 'http://localhost:8080';

export function useSandbox(language) {
  const [output, setOutput] = useState(null);
  const [loading, setLoading] = useState(false);

  const endpoint = `${API_BASE}/api/v1/run/${language}`;

  const run = useCallback(async ({ code, stdin = '', testCases = null }) => {
    setLoading(true);
    try {
      const payload = { code, stdin };
      if (testCases) payload.test_cases = testCases;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setOutput(data);
      return data;
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  return { run, output, loading, endpoint };
}
```

## 2. Linking Different Class Dashboards

```jsx
// Python Class Dashboard -> /api/v1/run/python
export function PythonPractice() {
  const { run, output, loading } = useSandbox('python');
  return <PracticeWidget defaultCode='print("Hello Python!")' onRun={run} output={output} loading={loading} />;
}

// C++ Class Dashboard -> /api/v1/run/cpp
export function CppPractice() {
  const { run, output, loading } = useSandbox('cpp');
  return <PracticeWidget defaultCode='#include <iostream>\nint main(){ std::cout << "Hi"; }' onRun={run} output={output} loading={loading} />;
}

// SQL Class Dashboard -> /api/v1/run/sql
export function SqlPractice() {
  const { run, output, loading } = useSandbox('sql');
  return <PracticeWidget defaultCode='SELECT 1 + 1 AS answer;' onRun={run} output={output} loading={loading} />;
}
```

> Tip: For production security, set `API_BASE` to your Django proxy (e.g. `https://api.yourapp.com/api/practice`) so your CompileBox `API_KEYS` stays hidden on the backend and student rate limits are tracked per logged-in user.
