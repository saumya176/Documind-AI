class ProgressManager {
  constructor() {
    this.jobs = new Map();
    this.clients = new Map(); // jobId -> Set<Response>
  }

  createJob(jobId, totalFiles = 1) {
    const job = {
      jobId,
      stage: 'uploading',
      percent: 5,
      currentFile: '',
      fileIndex: 0,
      totalFiles,
      chunksCompleted: 0,
      totalChunks: 0,
      message: 'Uploading files...',
      error: null,
      results: [],
      updatedAt: Date.now(),
    };
    this.jobs.set(jobId, job);
    return job;
  }

  getJob(jobId) {
    return this.jobs.get(jobId) || null;
  }

  updateProgress(jobId, updates = {}) {
    if (!jobId) return;
    const existing = this.jobs.get(jobId) || this.createJob(jobId);
    const updated = {
      ...existing,
      ...updates,
      updatedAt: Date.now(),
    };
    this.jobs.set(jobId, updated);
    this.broadcast(jobId, updated);
    return updated;
  }

  registerClient(jobId, res) {
    if (!this.clients.has(jobId)) {
      this.clients.set(jobId, new Set());
    }
    this.clients.get(jobId).add(res);

    // Initial event
    const current = this.jobs.get(jobId) || {
      jobId,
      stage: 'uploading',
      percent: 5,
      message: 'Connected to progress stream',
    };
    res.write(`data: ${JSON.stringify(current)}\n\n`);
    if (typeof res.flush === 'function') res.flush();

    // Keep SSE connections alive behind reverse proxies (e.g. Render/Cloudflare)
    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
        if (typeof res.flush === 'function') res.flush();
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);
    if (heartbeat.unref) heartbeat.unref();

    res.on('close', () => {
      clearInterval(heartbeat);
      const set = this.clients.get(jobId);
      if (set) {
        set.delete(res);
        if (set.size === 0) {
          this.clients.delete(jobId);
        }
      }
    });
  }

  broadcast(jobId, data) {
    const set = this.clients.get(jobId);
    if (!set || set.size === 0) return;

    const payload = `data: ${JSON.stringify(data)}\n\n`;
    for (const res of set) {
      try {
        res.write(payload);
        if (typeof res.flush === 'function') res.flush();
      } catch (err) {
        set.delete(res);
      }
    }
  }

  cleanup(jobId) {
    setTimeout(() => {
      this.jobs.delete(jobId);
      this.clients.delete(jobId);
    }, 15 * 60 * 1000); // Retain for 15 minutes then cleanup
  }
}

export const progressManager = new ProgressManager();
