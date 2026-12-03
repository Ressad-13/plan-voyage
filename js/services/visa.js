// Visa : aucune donnée officielle embarquée. Le statut reste « à vérifier » tant qu'aucun fournisseur
// fiable n'est branché (API visa, base officielle, etc.).
Services.register("visa", {
  check(/* { nationality, cc } */) { return { status: "unknown", source: "sample" }; }
});
