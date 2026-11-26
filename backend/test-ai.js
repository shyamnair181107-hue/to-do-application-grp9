const http = require('http');
const buildApp = require('./src/app');
const geminiService = require('./src/services/geminiService');
const aiService = require('./src/services/aiService');

function request(app, method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const addr = app.server.address();
    const options = {
      hostname: '127.0.0.1',
      port: addr.port,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch {
          json = data;
        }
        resolve({ status: res.statusCode, body: json });
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runAiTests() {
  console.log('====================================================');
  console.log('   TaskFlow Fastify + Gemini AI Verification Suite');
  console.log('====================================================\n');

  const app = buildApp();
  await app.listen({ port: 0, host: '127.0.0.1' });
  const results = [];

  function record(step, name, passed, details) {
    console.log(`${passed ? '✅ PASS' : '❌ FAIL'} [AI-${step}] ${name}: ${details}`);
    results.push({ step, name, passed, details });
  }

  try {
    // 1. Reject unauthenticated AI requests across all AI endpoints
    const unauth1 = await request(app, 'POST', '/api/ai/prioritize-tasks', {}, {});
    const unauth2 = await request(app, 'POST', '/api/ai/daily-plan', {}, {});
    const unauth3 = await request(app, 'POST', '/api/ai/productivity-insights', {}, {});
    const authProtected = unauth1.status === 401 && unauth2.status === 401 && unauth3.status === 401;
    record(1, 'AI Endpoints Auth Protection', authProtected,
      `Statuses: prioritize=${unauth1.status}, plan=${unauth2.status}, insights=${unauth3.status}`);

    // 2. Register user and verify empty-task short-circuit
    const email = `ai_tester_${Date.now()}@taskflow.dev`;
    const regRes = await request(app, 'POST', '/api/auth/register', {}, {
      fullName: 'AI Tester',
      email,
      password: 'StrongPassword123!',
    });
    const authHeader = { Authorization: `Bearer ${regRes.body.token}` };

    const emptyPrioRes = await request(app, 'POST', '/api/ai/prioritize-tasks', authHeader, {});
    record(2, 'Empty Task List Short-Circuit',
      emptyPrioRes.status === 200 && emptyPrioRes.body.prioritizedTasks?.length === 0,
      `Status ${emptyPrioRes.status}, tasks=${emptyPrioRes.body.prioritizedTasks?.length}`);

    // 3. Create tasks & verify request validation
    const t1 = await request(app, 'POST', '/api/tasks', authHeader, {
      title: 'Submit overdue compliance report',
      description: 'Urgent compliance report',
      priority: 'Low',
      category: 'Work',
      dueDate: '2020-01-01',
      status: 'Pending',
    });
    const t2 = await request(app, 'POST', '/api/tasks', authHeader, {
      title: 'Quick inbox cleanup',
      description: 'Reply to short emails',
      priority: 'Low',
      category: 'Personal',
      dueDate: '2099-12-31',
      status: 'Pending',
    });

    const badFocusRes = await request(app, 'POST', '/api/ai/prioritize-tasks', authHeader, {
      focusMode: 'invalid_mode',
    });
    const badTimeRes = await request(app, 'POST', '/api/ai/daily-plan', authHeader, {
      planDate: '2026-11-26',
      startTime: '17:00',
      endTime: '09:00',
    });

    record(3, 'AI Request Validation',
      t1.status === 201 && t2.status === 201 && badFocusRes.status === 400 && badTimeRes.status === 400,
      `Invalid focusMode=${badFocusRes.status}, invalid time range=${badTimeRes.status}`);

    // 4. Explicit error when GEMINI_API_KEY is not configured (no fake fallback)
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const noKeyRes = await request(app, 'POST', '/api/ai/prioritize-tasks', authHeader, {
      focusMode: 'balanced',
    });
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;

    record(4, 'Missing GEMINI_API_KEY Explicit Error',
      noKeyRes.status === 503 && noKeyRes.body.success === false,
      `Status ${noKeyRes.status}: "${noKeyRes.body.message}"`);

    // 5. Gemini Service Schema & Validation Unit Tests (using mocked @google/genai client)
    const sampleTasks = [t1.body.task, t2.body.task];
    const mockClient = {
      models: {
        generateContent: async ({ contents }) => {
          if (contents.includes('prioritizedTasks')) {
            return {
              text: JSON.stringify({
                summary: 'Overdue compliance task ranked Critical first.',
                prioritizedTasks: [
                  {
                    taskId: String(t1.body.task.id),
                    recommendedPriority: 'Critical',
                    urgencyAssessment: 'Overdue',
                    explanation: 'Past due date 2020-01-01.',
                    recommendedAction: 'Submit immediately.',
                    completionOrder: 1,
                  },
                  {
                    taskId: String(t2.body.task.id),
                    recommendedPriority: 'Low',
                    urgencyAssessment: 'Flexible',
                    explanation: 'Far future due date.',
                    recommendedAction: 'Handle after critical work.',
                    completionOrder: 2,
                  },
                ],
              }),
            };
          }
          if (contents.includes('dailyProductivityGoal')) {
            return {
              text: JSON.stringify({
                dailyProductivityGoal: 'Clear overdue compliance report first.',
                durationAssumptionNote: 'Default 45 min estimate used.',
                warnings: [],
                breakRecommendations: ['Take a 15-minute walk after block 1.'],
                schedule: [
                  {
                    type: 'task',
                    taskId: String(t1.body.task.id),
                    taskName: t1.body.task.title,
                    suggestedStartTime: '09:00',
                    suggestedEndTime: '09:45',
                    estimatedDurationMinutes: 45,
                    recommendedPriority: 'Critical',
                    reason: 'Highest urgency.',
                  },
                  {
                    type: 'break',
                    taskId: null,
                    taskName: 'Rest Break',
                    suggestedStartTime: '09:45',
                    suggestedEndTime: '10:00',
                    estimatedDurationMinutes: 15,
                    recommendedPriority: 'Low',
                    reason: 'Recovery.',
                  },
                ],
                unscheduledTasks: [
                  {
                    taskId: String(t2.body.task.id),
                    taskName: t2.body.task.title,
                    reason: 'Deferred to tomorrow.',
                  },
                ],
              }),
            };
          }
          return {
            text: JSON.stringify({
              dailyGoal: 'Finish compliance report.',
              workloadLevel: 'Moderate',
              workloadAssessment: '2 active tasks, 1 overdue.',
              topThreeTasks: [
                {
                  taskId: String(t1.body.task.id),
                  title: t1.body.task.title,
                  recommendedPriority: 'Critical',
                  reason: 'Overdue deliverable.',
                },
              ],
              immediateAttention: [
                {
                  taskId: String(t1.body.task.id),
                  title: t1.body.task.title,
                  dueDate: '2020-01-01',
                  urgencyReason: 'Overdue.',
                },
              ],
              taskManagementSuggestions: ['Tackle overdue items first.'],
              productivityTips: ['Work in 45-minute focus blocks.'],
              motivationalMessage: 'One task at a time.',
            }),
          };
        },
      },
    };

    const prioOut = await aiService.prioritizeTasks(sampleTasks, { focusMode: 'balanced' }, { client: mockClient });
    const planOut = await aiService.generateDailyPlan(sampleTasks, {
      planDate: '2026-11-26',
      startTime: '09:00',
      endTime: '17:00',
      breakMinutes: 15,
    }, { client: mockClient });
    const insightsOut = await aiService.getProductivityInsights(sampleTasks, { client: mockClient });

    let invalidTaskRejected = false;
    try {
      geminiService.validatePrioritizationResponse({
        prioritizedTasks: [{
          taskId: '999999',
          recommendedPriority: 'High',
          urgencyAssessment: 'Now',
          explanation: 'Test',
          recommendedAction: 'Test',
          completionOrder: 1,
        }],
      }, sampleTasks);
    } catch {
      invalidTaskRejected = true;
    }

    const validationOk =
      prioOut.prioritizedTasks.length === 2 &&
      prioOut.prioritizedTasks[0].recommendedPriority === 'Critical' &&
      planOut.schedule.length === 2 &&
      insightsOut.topThreeTasks.length === 1 &&
      invalidTaskRejected;

    record(5, 'Gemini Output Parsing & Strict Validation', validationOk,
      `Prioritized=${prioOut.prioritizedTasks.length}, Schedule=${planOut.schedule.length}, UnknownTaskIdRejected=${invalidTaskRejected}`);

    // 6. Apply AI Priority Recommendation & Cross-User Isolation
    const applyRes = await request(app, 'POST', '/api/ai/apply-priorities', authHeader, {
      updates: [{ id: t1.body.task.id, priority: 'Critical' }],
    });
    const user2Res = await request(app, 'POST', '/api/auth/register', {}, {
      fullName: 'Other User',
      email: `other_${Date.now()}@taskflow.dev`,
      password: 'StrongPassword123!',
    });
    const crossApplyRes = await request(app, 'POST', '/api/ai/apply-priorities', {
      Authorization: `Bearer ${user2Res.body.token}`,
    }, {
      updates: [{ id: t1.body.task.id, priority: 'Low' }],
    });

    const applyOk =
      applyRes.status === 200 &&
      applyRes.body.updatedTasks?.[0]?.priority === 'High' &&
      crossApplyRes.status === 200 &&
      crossApplyRes.body.updatedTasks?.length === 0;

    record(6, 'Apply Priority & Cross-User Isolation', applyOk,
      `Critical mapped to "${applyRes.body?.updatedTasks?.[0]?.priority}", foreign update count=${crossApplyRes.body?.updatedTasks?.length}`);
  } finally {
    await app.close();
  }

  const allPassed = results.every((r) => r.passed);
  console.log(`\nSummary: ${results.filter((r) => r.passed).length}/${results.length} AI Tests Passed\n`);
  process.exit(allPassed ? 0 : 1);
}

runAiTests().catch((err) => {
  console.error('Fatal AI Test Error:', err);
  process.exit(1);
});
