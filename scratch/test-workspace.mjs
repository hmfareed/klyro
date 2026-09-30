import { spawn } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';

const token = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI2YWJiODVhMzU5MzM3NzBhYjI2ODg5Y2IiLCJlbWFpbCI6Imhtb2hhbW1lZGZhcmVlZG1hbmRlZXlhQGdtYWlsLmNvbSIsIm5hbWUiOiJNb2hhbW1lZCBGYXJlZWQgSGFydW5hIiwidXNlcm5hbWUiOiJobWZhcmVlZCIsInBsYXRmb3JtUm9sZSI6InVzZXIiLCJvbmJvYXJkaW5nQ29tcGxldGVkIjp0cnVlLCJpYXQiOjE3OTA3NTg5MTksImV4cCI6MTc5MTM2MzcxOX0.QsAtsPryuv7T1RoshMfbeC80_GxIUFk-DeZPmmsVKIk';

async function run() {
  const edge = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', [
    '--headless=new',
    '--remote-debugging-port=9222',
    '--user-data-dir=' + os.tmpdir() + '\\edge_diag_' + Date.now(),
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  const list = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9222/json/list', (res) => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => resolve(JSON.parse(b)));
    }).on('error', reject);
  });

  const page = list.find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);

  let id = 1;
  const send = (method, params = {}) => {
    const msgId = id++;
    ws.send(JSON.stringify({ id: msgId, method, params }));
    return msgId;
  };

  await new Promise(resolve => { ws.onopen = resolve; });

  ws.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.method === 'Runtime.consoleAPICalled') {
      const text = data.params.args.map(a => a.value ?? a.description ?? JSON.stringify(a)).join(' ');
      console.log('BROWSER CONSOLE [' + data.params.type + ']:', text);
    }
    if (data.method === 'Runtime.exceptionThrown') {
      console.error('BROWSER EXCEPTION:', data.params.exceptionDetails?.exception?.description || JSON.stringify(data.params.exceptionDetails));
    }
    if (data.method === 'Log.entryAdded') {
      console.log('BROWSER LOG:', data.params.entry?.text);
    }
  });

  send('Network.enable');
  send('Page.enable');
  send('Runtime.enable');
  send('Log.enable');

  send('Network.setCookie', {
    name: 'klyro_session',
    value: token,
    domain: 'localhost',
    path: '/'
  });

  console.log('Navigating to http://localhost:3000/workspace...');
  send('Page.navigate', { url: 'http://localhost:3000/workspace' });

  // Wait 6 seconds for compilation & full hydration
  await new Promise(r => setTimeout(r, 6000));

  console.log('Checking page status and buttons...');
  const res1 = await new Promise(resolve => {
    const handler = (event) => {
      const d = JSON.parse(event.data);
      if (d.id === mid) {
        ws.removeEventListener('message', handler);
        resolve(d.result?.result?.value);
      }
    };
    ws.addEventListener('message', handler);
    const mid = send('Runtime.evaluate', {
      expression: 'document.title + " | body buttons: " + document.querySelectorAll("button").length',
      returnByValue: true
    });
  });
  console.log('Page title & buttons:', res1);

  // Click Tasks button
  console.log('Clicking "Tasks" button...');
  const res2 = await new Promise(resolve => {
    const handler = (event) => {
      const d = JSON.parse(event.data);
      if (d.id === mid) {
        ws.removeEventListener('message', handler);
        resolve(d.result?.result?.value);
      }
    };
    ws.addEventListener('message', handler);
    const mid = send('Runtime.evaluate', {
      expression: `
        (() => {
          const btns = Array.from(document.querySelectorAll('button'));
          const t = btns.find(b => b.innerText && b.innerText.includes('Tasks'));
          if (!t) return 'Tasks button not found. Total buttons: ' + btns.length;
          t.click();
          return 'Clicked: ' + t.innerText;
        })()
      `,
      returnByValue: true
    });
  });
  console.log('Click result:', res2);

  await new Promise(r => setTimeout(r, 2000));

  // Check what h2 is rendered
  const res3 = await new Promise(resolve => {
    const handler = (event) => {
      const d = JSON.parse(event.data);
      if (d.id === mid) {
        ws.removeEventListener('message', handler);
        resolve(d.result?.result?.value);
      }
    };
    ws.addEventListener('message', handler);
    const mid = send('Runtime.evaluate', {
      expression: 'document.querySelector("h2") ? document.querySelector("h2").innerText : "No h2 found"',
      returnByValue: true
    });
  });
  console.log('H2 after click:', res3);

  // Click Projects button
  console.log('Clicking "Projects" button...');
  const resProjects = await new Promise(resolve => {
    const handler = (event) => {
      const d = JSON.parse(event.data);
      if (d.id === mid) {
        ws.removeEventListener('message', handler);
        resolve(d.result?.result?.value);
      }
    };
    ws.addEventListener('message', handler);
    const mid = send('Runtime.evaluate', {
      expression: `
        (() => {
          const btns = Array.from(document.querySelectorAll('button'));
          const t = btns.find(b => b.innerText && b.innerText.includes('Projects'));
          if (!t) return 'Projects button not found';
          t.click();
          return 'Clicked: ' + t.innerText;
        })()
      `,
      returnByValue: true
    });
  });
  console.log('Click projects result:', resProjects);

  await new Promise(r => setTimeout(r, 2000));

  const resProjectsH2 = await new Promise(resolve => {
    const handler = (event) => {
      const d = JSON.parse(event.data);
      if (d.id === mid) {
        ws.removeEventListener('message', handler);
        resolve(d.result?.result?.value);
      }
    };
    ws.addEventListener('message', handler);
    const mid = send('Runtime.evaluate', {
      expression: 'document.querySelector("h2") ? document.querySelector("h2").innerText : "No h2 found"',
      returnByValue: true
    });
  });
  console.log('H2 after clicking Projects:', resProjectsH2);

  // Also check OrganizationSwitcher text
  const res4 = await new Promise(resolve => {
    const mid = send('Runtime.evaluate', {
      expression: 'document.querySelector("[data-org-switcher]") ? document.querySelector("[data-org-switcher]").innerText : "No org switcher"',
      returnByValue: true
    });
    const handler = (event) => {
      const d = JSON.parse(event.data);
      if (d.id === mid) {
        ws.removeEventListener('message', handler);
        resolve(d.result?.result?.value);
      }
    };
    ws.addEventListener('message', handler);
  });
  console.log('Org switcher content:', JSON.stringify(res4));

  ws.close();
  edge.kill();
}

run().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
