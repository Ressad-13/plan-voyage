// Change : DONNÉES D'EXEMPLE (le dinar algérien n'est pas couvert par les API gratuites courantes).
// Brancher une source officielle ou une API de change : Services.register("fx", { rate({from,to}){...} }).
(function () {
  const SAMPLE_DZD = { EUR: 150, MAD: 14, TRY: 4, USD: 135 }; // valeurs d'exemple, NON officielles
  Services.register("fx", {
    rate({ to }) { return { rate: SAMPLE_DZD[to] || null, from: "DZD", to, source: "sample" }; }
  });
})();
