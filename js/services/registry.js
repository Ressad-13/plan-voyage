// Registre de services : chaque service (météo, change, visa, séjours, cartes) est un fournisseur
// remplaçable. Pour brancher une vraie API : Services.register("fx", { rate(){ ... } }).
window.Services = (function () {
  const providers = {};
  return {
    register(name, provider) { providers[name] = provider; },
    has(name) { return !!providers[name]; },
    call(name, method, ...args) {
      const p = providers[name];
      if (!p || typeof p[method] !== "function") return Promise.reject(new Error("Service indisponible : " + name + "." + method));
      try { return Promise.resolve(p[method](...args)); } catch (e) { return Promise.reject(e); }
    }
  };
})();
