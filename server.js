// Import the Node.js core HTTP module used to create the server
const http = require('http');
// Resolve the bind host from the environment, defaulting to the original loopback address
const hostname = process.env.HOST || '127.0.0.1';
// Resolve the listen port from the environment, defaulting to the original port 3000
const port = Number(process.env.PORT) || 3000;
// Track whether a shutdown is already in progress so shutdown is idempotent
let shuttingDown = false;

// Create the HTTP server with a handler hardened against errors and invalid input
const server = http.createServer((req, res) => {
  // Attach a listener so a request-stream error (aborted/reset socket) cannot crash the process (RC-4)
  req.on('error', (err) => {
    // Log the request-level error for observability
    console.error('Request stream error:', err.message);
    // Respond 400 only if headers have not already been sent
    if (!res.headersSent) {
      // Set the status code to 400 Bad Request
      res.statusCode = 400;
      // End the response so the socket is released
      res.end('Bad Request\n');
    }
  });
  // Wrap handling in try/catch so a synchronous throw returns 500 instead of crashing (RC-4)
  try {
    // Treat any path other than root as an unknown route (route validation, RC-5)
    if (req.url !== '/') {
      // Set 404 status for unknown routes
      res.statusCode = 404;
      // Declare the response content type
      res.setHeader('Content-Type', 'text/plain');
      // Send the not-found body and end the response
      res.end('Not Found\n');
      // Stop processing this request
      return;
    }
    // Permit only GET and HEAD on the root route (method validation, RC-5)
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      // Set 405 status for disallowed methods
      res.statusCode = 405;
      // Advertise the allowed methods via the Allow header per the HTTP spec
      res.setHeader('Allow', 'GET, HEAD');
      // Declare the response content type
      res.setHeader('Content-Type', 'text/plain');
      // Send the method-not-allowed body and end the response
      res.end('Method Not Allowed\n');
      // Stop processing this request
      return;
    }
    // Preserve original behavior: respond 200 OK for valid GET/HEAD on '/'
    res.statusCode = 200;
    // Declare the original content type
    res.setHeader('Content-Type', 'text/plain');
    // End the response with the original greeting (HEAD omits the body automatically)
    res.end('Hello, World!\n');
  } catch (err) {
    // Log any unexpected synchronous handler error
    console.error('Unhandled request error:', err);
    // Respond 500 only if the response has not already started
    if (!res.headersSent) {
      // Set the status code to 500 Internal Server Error
      res.statusCode = 500;
      // End the response so the client and socket are released
      res.end('Internal Server Error\n');
    }
  }
});

// Bound the time to receive the FULL request to mitigate slow-client attacks (RC-6)
server.requestTimeout = 300000;
// Bound the time to receive request HEADERS to mitigate slow-client attacks (RC-6)
server.headersTimeout = 60000;
// Bound how long an idle keep-alive socket stays open before being closed (RC-6)
server.keepAliveTimeout = 5000;

// Handle server-level errors (e.g., EADDRINUSE) so they cannot crash the process unhandled (RC-1)
server.on('error', (err) => {
  // Log the server error with its code for diagnosis
  console.error('Server error:', err.code || err.message);
  // Exit non-zero to signal a startup/runtime failure to the supervisor
  process.exit(1);
});

// Start listening on the configured host/port, preserving the original startup log
server.listen(port, hostname, () => {
  // Log the listening address exactly as the original implementation did
  console.log(`Server running at http://${hostname}:${port}/`);
});

// Define a single graceful-shutdown routine reused by every termination trigger (RC-3)
function gracefulShutdown(signal) {
  // Ignore repeated triggers once shutdown has begun (idempotency)
  if (shuttingDown) return;
  // Mark that shutdown is now in progress
  shuttingDown = true;
  // Log which signal initiated the shutdown
  console.log(`Received ${signal}, shutting down gracefully...`);
  // Stop accepting new connections and wait for in-flight requests to finish
  server.close(() => {
    // Log that all connections drained successfully
    console.log('All connections closed. Exiting.');
    // Exit cleanly once the server has fully closed
    process.exit(0);
  });
  // Proactively close idle keep-alive sockets so close() can complete promptly (Node >=18.2)
  if (typeof server.closeIdleConnections === 'function') {
    // Close sockets that are currently idle (no in-flight request)
    server.closeIdleConnections();
  }
  // Force-exit if draining stalls beyond the grace period to avoid hanging forever
  setTimeout(() => {
    // Log that the grace period elapsed and we are forcing termination
    console.error('Shutdown timed out; forcing exit.');
    // Destroy any remaining active sockets if supported (Node >=18.2)
    if (typeof server.closeAllConnections === 'function') {
      // Forcibly close all remaining connections
      server.closeAllConnections();
    }
    // Exit non-zero to indicate a forced shutdown
    process.exit(1);
  }, 10000).unref(); // unref so this timer does not itself keep the process alive
}

// Trap SIGTERM (orchestrator/stop) to trigger graceful shutdown (RC-3)
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
// Trap SIGINT (Ctrl+C) to trigger graceful shutdown (RC-3)
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// Last-resort net for synchronous errors that escaped all other handlers (RC-2)
process.on('uncaughtException', (err) => {
  // Log the fatal uncaught exception
  console.error('Uncaught exception:', err);
  // Begin graceful shutdown then exit; process state may be unreliable
  gracefulShutdown('uncaughtException');
});
// Last-resort net for promise rejections without a catch handler (RC-2)
process.on('unhandledRejection', (reason) => {
  // Log the unhandled rejection reason
  console.error('Unhandled rejection:', reason);
  // Begin graceful shutdown then exit; process state may be unreliable
  gracefulShutdown('unhandledRejection');
});
