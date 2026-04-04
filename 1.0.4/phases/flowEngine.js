function buildGlobalMap(traces) {
  const globalMap = {
    functions: {},
    paramFlow: {}
  };

  (traces || []).forEach(trace => {
    (trace.functions || []).forEach(fn => {
      globalMap.functions[fn.name] = fn;
    });
  });

  return globalMap;
}

module.exports = { buildGlobalMap };
