// Loaded only in the smoke-test child process. Incoming API requests still work.
function blockOutbound() {
  throw new Error('Outbound network access is disabled in API smoke tests');
}
require('node:http').request = blockOutbound;
require('node:http').get = blockOutbound;
require('node:https').request = blockOutbound;
require('node:https').get = blockOutbound;
globalThis.fetch = blockOutbound;
