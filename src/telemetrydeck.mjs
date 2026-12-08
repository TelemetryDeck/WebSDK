import { appId, pageEngagement } from './config.mjs';
import { assert } from './utils/assert.mjs';
import { buildEvent, send } from './send.mjs';
import { clientHints } from './client-data.mjs';
import { trackPageEngagement } from './page-engagement.mjs';

assert(appId, '"data-app-id" missing');

// The client hints arrive after a few milliseconds. The pageview waits for them.
clientHints.then(() => send(buildEvent()));

if (pageEngagement) {
  trackPageEngagement();
}
