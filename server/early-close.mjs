// Early error responses (408 slow upload, 413, 400 …) are sent by the API route before the request
// body has been read. Node then keeps the connection alive and silently drains the rest of the body
// for as long as the client keeps trickling (measured: socket still open after 90 s, response said
// "Connection: keep-alive"). This frees the socket right after such a response:
//  1. "Connection: close" on the response, so clients do not reuse the connection,
//  2. after the response is flushed: half-close (FIN, the client still receives the full response),
//  3. after a short grace period the socket is destroyed, even if the client keeps sending.
// The grace period avoids a TCP reset that could swallow the response at a legitimate slow client.

export const EARLY_CLOSE_GRACE_MS = 1_000;

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ graceMs?: number }} [opts]
 */
export function closeAfterEarlyResponse(req, res, { graceMs = EARLY_CLOSE_GRACE_MS } = {}) {
  let early = false;
  const writeHead = res.writeHead;
  // Astro's Node adapter calls writeHead(status, headersObject); headers set here are merged.
  res.writeHead = /** @type {typeof res.writeHead} */ (
    function (/** @type {number} */ status, /** @type {any[]} */ ...rest) {
      if (status >= 400 && !req.complete && !res.headersSent) {
        early = true;
        res.setHeader('Connection', 'close');
      }
      return writeHead.call(this, status, ...rest);
    }
  );
  res.on('finish', () => {
    if (!early && (req.complete || res.statusCode < 400)) return;
    const socket = req.socket;
    if (!socket || socket.destroyed) return;
    socket.end();
    setTimeout(() => socket.destroy(), graceMs).unref();
  });
}
