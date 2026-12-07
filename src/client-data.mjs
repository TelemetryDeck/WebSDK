// Values that only the browser knows. The ingest server derives some of these
// parameters from the User-Agent header too, and keeps the values sent here.

const hints = {};

// Chromium only, and only on HTTPS pages: the User-Agent header carries fixed
// values for the OS version and the device model, the client hints do not.
const request = navigator.userAgentData
  ?.getHighEntropyValues?.(['platformVersion', 'model', 'architecture', 'bitness'])
  .then(({ platform, platformVersion, model, architecture, bitness }) => {
    let version = platformVersion;

    // Windows has its own numbering: 13 and later is Windows 11.
    if (platform === 'Windows') {
      const major = Number.parseInt(platformVersion, 10);
      version = major >= 13 ? '11' : major > 0 ? '10' : '';
    }

    if (version) {
      const parts = version.split('.');
      hints['TelemetryDeck.Device.systemVersion'] = version;
      hints['TelemetryDeck.Device.systemMajorVersion'] = parts[0];
      if (parts.length > 1) {
        hints['TelemetryDeck.Device.systemMajorMinorVersion'] = `${parts[0]}.${parts[1]}`;
      }
    }

    if (model) {
      hints['TelemetryDeck.Device.modelName'] = model;
    }

    if (architecture) {
      hints['TelemetryDeck.Device.architecture'] =
        { arm64: 'arm64', x8664: 'x86_64' }[architecture + bitness] ?? architecture;
    }
  })
  .catch(() => {});

// Resolves when the client hints are in, or after 300 ms, so that a browser
// that never answers cannot hold back the pageview.
export const clientHints = Promise.race([
  request,
  new Promise((resolve) => setTimeout(resolve, 300)),
]);

export function clientData() {
  const touchPoints = navigator.maxTouchPoints || 0;
  const width = window.innerWidth;
  // Minutes east of UTC.
  const offset = -new Date().getTimezoneOffset();
  const offsetMinutes = Math.abs(offset % 60);
  const orientation =
    screen.orientation?.type ??
    (matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape');
  const navigation = performance.getEntriesByType?.('navigation')[0];
  const language = document.documentElement.lang;

  const data = {
    'TelemetryDeck.Device.isTouchCapable': touchPoints > 0,
    'TelemetryDeck.Device.screenResolutionWidth': screen.width,
    'TelemetryDeck.Device.screenResolutionHeight': screen.height,
    'TelemetryDeck.Device.screenScaleFactor': Math.round(window.devicePixelRatio * 100) / 100,
    'TelemetryDeck.Device.orientation': orientation.startsWith('portrait')
      ? 'Portrait'
      : 'Landscape',
    // Same format as the other SDKs: `UTC+1`, `UTC-3:30`.
    'TelemetryDeck.Device.timeZone':
      `UTC${offset < 0 ? '-' : '+'}${Math.trunc(Math.abs(offset) / 60)}` +
      (offsetMinutes ? `:${offsetMinutes}` : ''),
    'TelemetryDeck.Web.Viewport.widthClass':
      width < 640 ? '0-639' : width < 1024 ? '640-1023' : width < 1440 ? '1024-1439' : '1440+',
    'TelemetryDeck.UserPreference.colorScheme': matchMedia('(prefers-color-scheme: dark)').matches
      ? 'Dark'
      : 'Light',
    'TelemetryDeck.Accessibility.isReduceMotionEnabled': matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches,
    'TelemetryDeck.Web.App.displayMode':
      matchMedia('(display-mode: standalone)').matches || navigator.standalone
        ? 'standalone'
        : 'browser',
    ...hints,
  };

  // An iPad in desktop mode sends the User-Agent of a Mac. A Mac has no touch screen.
  if (touchPoints > 1 && navigator.userAgent.includes('Macintosh')) {
    data['TelemetryDeck.Device.formFactor'] = 'tablet';
  }

  if (language) {
    data['TelemetryDeck.RunContext.language'] = language;
  }

  if (navigation) {
    data['TelemetryDeck.Web.Navigation.type'] = navigation.type;
  }

  return data;
}
