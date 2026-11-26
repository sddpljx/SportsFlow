const server = Bun.spawn(['bun', '--watch', 'server/index.ts'], {
  stdout: 'inherit',
  stderr: 'inherit',
});

const client = Bun.spawn(['bunx', 'vite', '--port', '5173', '--host', '127.0.0.1'], {
  stdout: 'inherit',
  stderr: 'inherit',
});

const shutdown = () => {
  server.kill();
  client.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await Promise.all([server.exited, client.exited]);
