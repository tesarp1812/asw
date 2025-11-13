const os = require('os');

if (typeof os.availableParallelism !== 'function') {
  const fallback = () => {
    const cpuCount = Array.isArray(os.cpus()) ? os.cpus().length : 1;
    return cpuCount > 0 ? cpuCount : 1;
  };

  Object.defineProperty(os, 'availableParallelism', {
    value: fallback,
    configurable: false,
    enumerable: false,
    writable: false,
  });
}

