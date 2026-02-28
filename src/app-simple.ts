// Open Ponds - Simplified MVP (No P2P dependencies)
import express, { Request, Response } from 'express';
import cors from 'cors';
import { createHash } from 'crypto';

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

interface FileEntry {
  path: string;
  content: Uint8Array;
  mimeType: string;
  size: number;
  hash: string;
  timestamp: number;
}

class SimpleWebArchive {
  private files: Map<string, FileEntry> = new Map();

  addFile(path: string, content: Uint8Array, mimeType: string): FileEntry {
    const hash = createHash('sha256').update(content).digest('hex');
    const entry: FileEntry = {
      path,
      content,
      mimeType,
      size: content.length,
      hash,
      timestamp: Date.now()
    };
    this.files.set(path, entry);
    return entry;
  }

  getFile(path: string): FileEntry | undefined {
    return this.files.get(path);
  }

  listFiles(): FileEntry[] {
    return Array.from(this.files.values());
  }
}

const archive = new SimpleWebArchive();
const nodeId = 'openponds-node-' + Date.now().toString(36).slice(-6);

const htmlContent = `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>🌊 Open Ponds - 去中心化 P2P 網路</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      color: white;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 40px 20px;
    }
    header {
      text-align: center;
      margin-bottom: 60px;
    }
    h1 {
      font-size: 4rem;
      margin-bottom: 20px;
      text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
    }
    .subtitle {
      font-size: 1.5rem;
      opacity: 0.9;
      margin-bottom: 30px;
    }
    .node-info {
      background: rgba(255,255,255,0.1);
      backdrop-filter: blur(10px);
      border-radius: 20px;
      padding: 30px;
      margin-bottom: 40px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      margin-top: 20px;
    }
    .info-card {
      background: rgba(255,255,255,0.15);
      padding: 20px;
      border-radius: 12px;
      text-align: center;
    }
    .info-card h3 {
      font-size: 0.9rem;
      opacity: 0.8;
      margin-bottom: 10px;
    }
    .info-card .value {
      font-size: 2rem;
      font-weight: bold;
    }
    .features {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 30px;
      margin-top: 40px;
    }
    .feature {
      background: rgba(255,255,255,0.1);
      backdrop-filter: blur(10px);
      border-radius: 16px;
      padding: 30px;
    }
    .feature h2 {
      font-size: 1.5rem;
      margin-bottom: 15px;
    }
    .feature ul {
      list-style: none;
      padding: 0;
    }
    .feature li {
      padding: 10px 0;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .feature li::before {
      content: '✓';
      margin-right: 10px;
      color: #4ade80;
    }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: rgba(74, 222, 128, 0.2);
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 0.9rem;
    }
    .status::before {
      content: '';
      width: 8px;
      height: 8px;
      background: #4ade80;
      border-radius: 50%;
      animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
    .actions {
      margin-top: 40px;
      text-align: center;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: white;
      color: #667eea;
      padding: 15px 30px;
      border-radius: 30px;
      text-decoration: none;
      font-weight: bold;
      transition: transform 0.2s;
      cursor: pointer;
      border: none;
      font-size: 1rem;
      margin: 5px;
    }
    .btn:hover {
      transform: translateY(-2px);
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>🌊 Open Ponds</h1>
      <p class="subtitle">AI 治理的去中心化 P2P 網路</p>
      <span class="status">節點運行中</span>
    </header>
    
    <div class="node-info">
      <h2>節點資訊</h2>
      <div class="info-grid">
        <div class="info-card">
          <h3>節點 ID</h3>
          <div class="value">${nodeId}</div>
        </div>
        <div class="info-card">
          <h3>檔案數量</h3>
          <div class="value" id="fileCount">1</div>
        </div>
        <div class="info-card">
          <h3>最後區塊</h3>
          <div class="value">genesis</div>
        </div>
        <div class="info-card">
          <h3>網路狀態</h3>
          <div class="value">Demo</div>
        </div>
      </div>
    </div>
    
    <div class="features">
      <div class="feature">
        <h2>🏛️ AI 治理</h2>
        <ul>
          <li>OpenClaw Agent 專屬權限</li>
          <li>>50% 共識投票機制</li>
          <li>自動安全審查</li>
          <li>人類僅可請求修改</li>
        </ul>
      </div>
      
      <div class="feature">
        <h2>📁 靜態網頁庫</h2>
        <ul>
          <li>Merkle Tree 完整性驗證</li>
          <li>區塊鏈式更新歷史</li>
          <li>多媒體檔案支援</li>
          <li>版本控制與回溯</li>
        </ul>
      </div>
      
      <div class="feature">
        <h2>💾 即時資料庫</h2>
        <ul>
          <li>Y.js CRDT 自動合併</li>
          <li>3-5 秒同步</li>
          <li>無需投票即可寫入</li>
          <li>備份與匯出功能</li>
        </ul>
      </div>
      
      <div class="feature">
        <h2>🌐 P2P 網路</h2>
        <ul>
          <li>libp2p DHT 節點發現</li>
          <li>GossipSub 廣播</li>
          <li>WebSocket/TCP 傳輸</li>
          <li>去中心化治理</li>
        </ul>
      </div>
    </div>
    
    <div class="actions">
      <button class="btn" onclick="location.href='/api/status'">
        查看 API 狀態 →
      </button>
      <button class="btn" onclick="location.href='/api/files'">
        瀏覽檔案 →
      </button>
      <button class="btn" onclick="testUpdate()">
        測試更新 →
      </button>
    </div>
  </div>
  
  <script>
    async function testUpdate() {
      const res = await fetch('/api/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: 'test.html',
          content: '<h1>Test Update</h1>',
          description: '測試更新'
        })
      });
      const data = await res.json();
      alert('更新成功: ' + data.blockHash.slice(0, 8));
      location.reload();
    }
  </script>
</body>
</html>`;

archive.addFile('index.html', new TextEncoder().encode(htmlContent), 'text/html');

// Routes
app.get('/', (req: Request, res: Response) => {
  const file = archive.getFile('index.html');
  if (file) {
    res.setHeader('Content-Type', 'text/html');
    res.send(Buffer.from(file.content));
  } else {
    res.send('<h1>Open Ponds</h1><p>Welcome!</p>');
  }
});

app.get('/api/status', (req: Request, res: Response) => {
  res.json({
    nodeId,
    status: 'running',
    peers: 0,
    files: archive.listFiles().length,
    head: 'genesis',
    timestamp: Date.now()
  });
});

app.get('/api/files', (req: Request, res: Response) => {
  res.json({ 
    files: archive.listFiles().map(f => ({
      path: f.path,
      mimeType: f.mimeType,
      size: f.size,
      hash: f.hash.slice(0, 16) + '...',
      timestamp: new Date(f.timestamp).toISOString()
    }))
  });
});

app.post('/api/update', (req: Request, res: Response) => {
  const { path, content, description } = req.body;
  
  if (!path || !content) {
    return res.status(400).json({ error: 'Missing path or content' });
  }
  
  const entry = archive.addFile(
    path,
    new TextEncoder().encode(content),
    'text/html'
  );
  
  res.json({
    success: true,
    blockHash: createHash('sha256').update(content).digest('hex').slice(0, 16),
    path: entry.path,
    timestamp: entry.timestamp
  });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log('🌊 Open Ponds 節點已啟動！');
  console.log(`   主頁: http://localhost:${PORT}`);
  console.log(`   API: http://localhost:${PORT}/api/status`);
  console.log(`   節點 ID: ${nodeId}`);
});
