const { io } = require('socket.io-client');

const socket = io('http://localhost:3000', {
  transports: ['websocket']
});

socket.on('connect', () => {
  console.log('Connected to server');
  
  // Send a test message
  const message = {
    id: Date.now().toString(),
    type: 'message',
    content: 'Test message',
    sender: 'test',
    timestamp: Date.now()
  };
  
  socket.emit('message', message);
  console.log('Sent message:', message);
});

socket.on('message', (response) => {
  console.log('Received response:', response);
});

socket.on('error', (error) => {
  console.error('Error:', error);
});

// Keep the script running for a few seconds to handle the response
setTimeout(() => {
  socket.disconnect();
  process.exit(0);
}, 5000);
