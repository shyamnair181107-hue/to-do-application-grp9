const http = require('http');
const app = require('./src/app');

function request(server, method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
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
  console.log('   TaskFlow AI Prioritizer & Daily Planner Tests');
  console.log('====================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const results = [];

  function record(step, name, passed, details) {
    console.log(`${passed ? '✅ PASS' : '❌ FAIL'} [AI-${step}] ${name}: ${details}`);
    results.push({ step, name, passed, details });
  }

  try {
    // 1. Reject unauthenticated AI requests
    const unauthRes = await request(server, 'POST', '/api/ai/prioritize', {}, {});
    record(1, 'AI Endpoint Auth Protection', unauthRes.status === 401, `Status ${unauthRes.status}`);

    // 2. Register user and create tasks
    const email = `ai_tester_${Date.now()}@taskflow.dev`;
    const regRes = await request(server, 'POST', '/api/auth/register', {}, {
      fullName: 'AI Tester',
      email,
      password: 'StrongPassword123!',
    });
    const token = regRes.body.token;
    const authHeader = { Authorization: `Bearer ${token}` };

    const t1 = await request(server, 'POST', '/api/tasks', authHeader, {
      title: 'Submit overdue compliance report',
      description: 'Urgent 60 minute report',
      priority: 'Low', // Intentionally low to test AI mismatch suggestion
      category: 'Work',
      dueDate: '2020-01-01',
      status: 'Pending',
    });

    const t2 = await request(server, 'POST', '/api/tasks', authHeader, {
      title: 'Quick 15 min inbox cleanup',
      description: 'Reply to short emails',
      priority: 'Low',
      category: 'Personal',
      dueDate: '2099-12-31',
      status: 'Pending',
    });

    const createdOk = t1.status === 201 && t2.status === 201;
    record(2, 'Create Sample Tasks for AI Analysis', createdOk, `Created 2 tasks`);

    // 3. Run AI Prioritizer
    const prioRes = await request(server, 'POST', '/api/ai/prioritize', authHeader, {
      focusMode: 'balanced',
    });

    const topTask = prioRes.body?.prioritizedTasks?.[0];
    const prioOk =
      prioRes.status === 200 &&
      prioRes.body.success === true &&
      prioRes.body.prioritizedTasks.length === 2 &&
      topTask.id === t1.body.task.id &&
      topTask.aiScore > prioRes.body.prioritizedTasks[1].aiScore &&
      topTask.urgencyTag === 'Overdue' &&
      topTask.priorityMismatch === true &&
      topTask.recommendedPriority === 'High';

    record(
      3,
      'AI Smart Task Prioritizer Ranking & Mismatch Detection',
      prioOk,
      `Top task: "${topTask?.title}" (Score ${topTask?.aiScore}, Urgency ${topTask?.urgencyTag}, Recommended ${topTask?.recommendedPriority})`
    );

    // 4. Run AI Daily Planner
    const planRes = await request(server, 'POST', '/api/ai/daily-plan', authHeader, {
      startHour: 9,
      endHour: 17,
      breakMinutes: 15,
      energyPeak: 'morning',
      focusMode: 'balanced',
    });

    const taskBlocks = (planRes.body?.schedule || []).filter((b) => b.type === 'task');
    const planOk =
      planRes.status === 200 &&
      planRes.body.success === true &&
      taskBlocks.length === 2 &&
      Boolean(planRes.body.dailyInsights?.coachingNote);

    record(
      4,
      'AI Daily Planner Time-Blocking',
      planOk,
      `Scheduled ${taskBlocks.length} task blocks, ${planRes.body?.schedule?.length} total blocks`
    );

    // 5. Apply AI Priority Recommendation
    const applyRes = await request(server, 'POST', '/api/ai/apply-priorities', authHeader, {
      updates: [{ id: t1.body.task.id, priority: 'High' }],
    });
    const applyOk =
      applyRes.status === 200 &&
      applyRes.body.success === true &&
      applyRes.body.updatedTasks?.[0]?.priority === 'High';

    record(
      5,
      'Apply AI Recommended Priority to Task',
      applyOk,
      `Updated priority to "${applyRes.body?.updatedTasks?.[0]?.priority}"`
    );

    // 6. Cross-User Isolation on AI Endpoints
    const user2Res = await request(server, 'POST', '/api/auth/register', {}, {
      fullName: 'Other User',
      email: `other_${Date.now()}@taskflow.dev`,
      password: 'StrongPassword123!',
    });
    const user2Prio = await request(server, 'POST', '/api/ai/prioritize', {
      Authorization: `Bearer ${user2Res.body.token}`,
    }, {});

    const isolationOk = user2Prio.status === 200 && user2Prio.body.prioritizedTasks.length === 0;
    record(6, 'Cross-User Isolation in AI Endpoints', isolationOk, `User 2 sees ${user2Prio.body?.prioritizedTasks?.length} tasks`);
  } finally {
    server.close();
  }

  const allPassed = results.every((r) => r.passed);
  console.log(`\nSummary: ${results.filter((r) => r.passed).length}/${results.length} AI Tests Passed\n`);
  process.exit(allPassed ? 0 : 1);
}

runAiTests().catch((err) => {
  console.error('Fatal AI Test Error:', err);
  process.exit(1);
});
