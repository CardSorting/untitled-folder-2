import { spawn } from 'child_process';
import { createInterface } from 'readline';
import { createWriteStream } from 'fs';

const logFile = createWriteStream('.server.log');
let clientStarted = false;

// Start the server
const server = spawn('npm', ['run', 'dev:server'], {
  stdio: ['inherit', 'pipe', 'inherit']
});

const rl = createInterface({
  input: server.stdout,
  crlfDelay: Infinity
});

rl.on('line', (line) => {
  // Write to log file
  logFile.write(line + '\n');

  // Check for server ready message
  const match = line.match(/SERVER_READY:(\d+)/);
  if (match && !clientStarted) {
    const port = match[1];
    console.log(`Server is ready on port ${port}, starting client...`);
    clientStarted = true;

    // Start the client with the correct port
    const client = spawn('npm', ['run', 'dev:client'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        VITE_API_URL: `http://localhost:${port}/api`,
        VITE_WS_URL: `ws://localhost:${port}`
      }
    });

    client.on('error', (error) => {
      console.error('Failed to start client:', error);
      process.exit(1);
    });
  }

  // Echo server output
  console.log(line);
});

// Handle server errors
server.on('error', (error) => {
  console.error('Server error:', error);
  process.exit(1);
});

// Handle process termination
process.on('SIGINT', () => {
  server.kill();
  process.exit();
});
