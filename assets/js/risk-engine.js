/* Motor pedagógico: funciones puras, sin solicitudes de red ni almacenamiento. */
const AML_CONFIG = {
  baseline: -3,
  thresholds: { structuring: 10000, smallAmount: 2000, dailyCount: 10, fastMinutes: 60, newDays: 30, highAmount: 5000 },
  rules: [
    {
      key: "structuring",
      label: "Fraccionamiento",
      weight: 1.8,
      test: (t, c) => t.repeated && t.operations >= 2 && t.amount >= c.structuring * 0.9 && t.amount < c.structuring,
    },
    { key: "smurfing", label: "Pitufeo", weight: 1.6, test: (t, c) => t.operations >= c.dailyCount && t.amount <= c.smallAmount },
    { key: "rapid", label: "Paso rápido", weight: 1.3, test: (t, c) => t.exitMinutes < c.fastMinutes },
    {
      key: "newHigh",
      label: "Cuenta nueva y monto alto",
      weight: 1.2,
      test: (t, c) => t.accountAge < c.newDays && t.amount >= c.highAmount,
    },
    { key: "destination", label: "Destino cripto o marcado", weight: 1.1, test: (t) => ["crypto", "flagged"].includes(t.destination) },
  ],
};
function riskLevel(score) {
  return score >= 70 ? "high" : score >= 30 ? "medium" : "low";
}
function evaluateAML(t) {
  const invalid =
    !Number.isFinite(t.amount) ||
    t.amount <= 0 ||
    !Number.isInteger(t.operations) ||
    t.operations < 1 ||
    !Number.isInteger(t.accountAge) ||
    t.accountAge < 0 ||
    !Number.isInteger(t.exitMinutes) ||
    t.exitMinutes < 0 ||
    !["normal", "crypto", "flagged"].includes(t.destination);
  if (invalid) throw new Error("Revisa los valores: monto positivo y cantidades enteras no negativas.");
  const rules = AML_CONFIG.rules.filter((rule) => rule.test(t, AML_CONFIG.thresholds));
  const z = AML_CONFIG.baseline + rules.reduce((sum, rule) => sum + rule.weight, 0);
  const score = Math.round(100 / (1 + Math.exp(-z)));
  return { score, z, rules: rules.map((rule) => ({ key: rule.key, label: rule.label, weight: rule.weight })), level: riskLevel(score) };
}
function levenshtein(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++)
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length];
}
function analyzeQR(raw, expected = {}) {
  const text = String(raw).trim();
  if (!text) throw new Error("Ingresa contenido de ejemplo o selecciona un QR.");
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  let score = 0,
    reasons = [],
    amount = null,
    recipient = null,
    recognized = false;
  const add = (weight, message) => {
    score += weight;
    reasons.push(message);
  };
  if (/frase\s*semilla|seed\s*phrase|private\s*key|clave|contrasena|codigo\s*(de\s*)?verificacion|verificacion\s*urgente/.test(normalized))
    add(75, "Solicita o menciona credenciales, frase semilla o verificación urgente. No compartas esos datos.");
  let url;
  try {
    url = new URL(text);
  } catch {
    /* Puede ser un formato de pago, no un enlace. */
  }
  if (url) {
    const host = url.hostname.toLowerCase();
    if (url.protocol === "http:") add(35, "El enlace usa HTTP sin cifrado.");
    if (!["http:", "https:"].includes(url.protocol)) add(35, "Protocolo no reconocido como enlace web seguro; verifica su propósito.");
    if (
      ["bit.ly", "tinyurl.com", "t.co", "cutt.ly", "shorturl.at", "rb.gy", "is.gd", "goo.gl"].some(
        (d) => host === d || host.endsWith("." + d),
      )
    )
      add(40, "Enlace acortado: no permite conocer el destino final sin abrirlo.");
    if (url.username || url.password) add(65, "El enlace incluye un usuario antes de @; puede ocultar el dominio real.");
    if (host.includes("xn--") || /[^\x00-\x7F]/.test(host))
      add(65, "El dominio contiene caracteres internacionales que podrían imitar otras letras.");
    const trusted = ["binance.com", "coinbase.com", "asfi.gob.bo", "bancounion.com.bo", "bcp.com.bo", "bnb.com.bo", "bancobisa.com"];
    if (
      trusted.some(
        (d) => host !== d && !host.endsWith("." + d) && (levenshtein(host, d) <= 2 || host.includes(d + ".") || host.includes(d + "-")),
      )
    )
      add(70, "El dominio se parece al de una entidad conocida, pero no coincide. Posible suplantación.");
    if (/(?:^|\.)(?:\d{1,3}\.){3}\d{1,3}$/.test(host)) add(35, "Usa una dirección IP en lugar de un dominio identificable.");
    amount = url.searchParams.get("amount") ?? url.searchParams.get("monto");
    recipient = url.searchParams.get("recipient") ?? url.searchParams.get("receptor") ?? url.searchParams.get("destinatario");
    recognized = ["http:", "https:"].includes(url.protocol);
  } else {
    try {
      const obj = JSON.parse(text);
      if (obj && typeof obj === "object") {
        amount = obj.amount ?? obj.monto ?? null;
        recipient = obj.recipient ?? obj.receptor ?? obj.destinatario ?? null;
        recognized = amount !== null || recipient !== null;
      }
    } catch {
      /* No abrir ni ejecutar contenido del QR. */
    }
  }
  if (expected.amount !== undefined && expected.amount !== "") {
    if (amount === null || !Number.isFinite(Number(amount))) add(30, "No se pudo extraer el monto: compruébalo manualmente en tu app.");
    else if (Math.abs(Number(amount) - Number(expected.amount)) > 0.009) add(70, "El monto del QR no coincide con el monto esperado.");
  }
  if (expected.recipient && String(expected.recipient).trim()) {
    if (recipient === null) add(30, "No se pudo extraer el destinatario: verifica su nombre en tu app.");
    else if (String(recipient).trim().toLowerCase() !== String(expected.recipient).trim().toLowerCase())
      add(70, "El destinatario del QR no coincide con el receptor esperado.");
  }
  if (!recognized) add(30, "Formato no reconocido o QR bancario propietario: este verificador no puede validarlo.");
  score = Math.min(score, 100);
  if (!reasons.length) reasons.push("No se detectaron señales en las reglas locales. Esto no valida el comercio, el enlace ni el pago.");
  return { score, level: riskLevel(score), reasons, amount, recipient };
}
const FRAUDS = [
  {
    title: "Ponzi y pirámides",
    icon: "pyramid",
    color: "amber",
    text: "Prometen ganancias con el dinero de quienes ingresan después.",
    tip: "Si te pagan por invitar y garantizan rentabilidad, aléjate.",
  },
  {
    title: "Phishing",
    icon: "hook",
    color: "red",
    text: "Enlaces y mensajes falsos que buscan tus claves o códigos.",
    tip: "Abre la app oficial por tu cuenta. Nunca uses el enlace del mensaje.",
  },
  {
    title: "Suplantación",
    icon: "user",
    color: "blue",
    text: "Se hacen pasar por tu banco, soporte o alguien de confianza.",
    tip: "Confirma su identidad por un canal conocido, no por el que te envían.",
  },
  {
    title: "Fraude P2P",
    icon: "exchange",
    color: "",
    text: "Comprobantes falsos o pagos de terceros para que liberes cripto.",
    tip: "Libera solo al ver el dinero disponible en tu propia cuenta.",
  },
  {
    title: "Pig butchering",
    icon: "help",
    color: "red",
    text: "Una relación de confianza o romántica que termina en una falsa inversión.",
    tip: "Desconfía de nuevos contactos que te guían a invertir en su plataforma.",
  },
  {
    title: "Rug pull",
    icon: "chart",
    color: "amber",
    text: "Los creadores de un token retiran la liquidez y abandonan el proyecto.",
    tip: "Revisa quién controla los fondos y si puedes vender; una auditoría no garantiza seguridad.",
  },
  {
    title: "Malware y SIM swap",
    icon: "lock",
    color: "blue",
    text: "Software malicioso o duplicación de tu línea para tomar tus cuentas.",
    tip: "No instales archivos desconocidos; usa una app autenticadora y protege tu línea.",
  },
  {
    title: "Falsos asesores",
    icon: "book",
    color: "",
    text: "Supuestos expertos exigen pagos o acceso a tu billetera para invertir por ti.",
    tip: "Verifica credenciales y autorización cuando corresponda. No entregues tus accesos.",
  },
  {
    title: "Fraudes con IA",
    icon: "spark",
    color: "red",
    text: "Videos, voces o perfiles fabricados para fingir respaldo de una persona famosa.",
    tip: "Un video no prueba una recomendación. Confirma en fuentes originales y oficiales.",
  },
];
const SCENARIOS = [
  {
    context: "Mensaje de inversión · USDT",
    text: "«Invierte 100 USDT y recibe 200 en 24 horas. Rentabilidad garantizada. ¡Solo hoy!»",
    safe: false,
    explanation: "Duplicar tu dinero en un día y garantizar ganancias son señales de fraude. La urgencia intenta impedir que verifiques.",
  },
  {
    context: "Supuesto soporte técnico",
    text: "Una cuenta de «soporte» te escribe primero y pide tu frase semilla para desbloquear tu billetera.",
    safe: false,
    explanation: "El soporte legítimo nunca necesita tu frase semilla. Quien la obtiene puede controlar todos tus fondos.",
  },
  {
    context: "Intercambio P2P",
    text: "El comprador envía una captura de un comprobante y te pide liberar USDT. No ves el dinero en tu cuenta.",
    safe: false,
    explanation: "Los comprobantes se pueden falsificar. No liberes USDT hasta confirmar el pago disponible en tu propia cuenta.",
  },
  {
    context: "Video en redes sociales",
    text: "Un famoso recomienda una inversión «sin riesgo» en un video y el enlace solo aparece en un anuncio.",
    safe: false,
    explanation: "El video puede estar manipulado con IA. Ninguna inversión está libre de riesgo y un anuncio no prueba un respaldo.",
  },
  {
    context: "Pago con QR en un comercio",
    text: "El receptor y el monto coinciden en tu app, verificaste el QR con el comercio y no hay una etiqueta encima.",
    safe: true,
    explanation: "Estas comprobaciones reducen el riesgo. Puedes continuar con cautela; no son una garantía absoluta.",
  },
  {
    context: "Grupo de inversiones",
    text: "Te prometen un ingreso semanal si invitas a cinco personas. No explican cómo se generan las ganancias.",
    safe: false,
    explanation:
      "Pagar por reclutar, sin una actividad económica verificable, es una señal de pirámide. Puede colapsar al dejar de entrar personas.",
  },
  {
    context: "Compra P2P verificada",
    text: "El comprador verificado pagó desde una cuenta a su nombre. Abriste tu banco y el dinero está disponible; todo sigue dentro de la plataforma.",
    safe: true,
    explanation: "Confirmar el pago real, el titular y mantener la garantía de la plataforma reduce el riesgo. Sigue atento a sus reglas.",
  },
  {
    context: "Un nuevo contacto en redes",
    text: "Alguien que conociste hace poco te invita a invertir. Al retirar, la plataforma exige pagar un «impuesto» por adelantado a otra billetera.",
    safe: false,
    explanation:
      "Es una señal habitual de pig butchering y bloqueo de retiros. No envíes más dinero; conserva pruebas y busca ayuda oficial.",
  },
];
const DEMO_TRANSACTIONS = [
  {
    id: "SIM-001",
    account: "CUENTA-DEMO-A",
    amount: 9900,
    operations: 4,
    accountAge: 5,
    exitMinutes: 25,
    destination: "crypto",
    repeated: true,
  },
  {
    id: "SIM-002",
    account: "CUENTA-DEMO-B",
    amount: 450,
    operations: 18,
    accountAge: 100,
    exitMinutes: 20,
    destination: "flagged",
    repeated: false,
  },
  {
    id: "SIM-003",
    account: "CUENTA-DEMO-C",
    amount: 8500,
    operations: 1,
    accountAge: 7,
    exitMinutes: 120,
    destination: "crypto",
    repeated: false,
  },
  {
    id: "SIM-004",
    account: "CUENTA-DEMO-D",
    amount: 9500,
    operations: 3,
    accountAge: 300,
    exitMinutes: 180,
    destination: "normal",
    repeated: true,
  },
  {
    id: "SIM-005",
    account: "CUENTA-DEMO-E",
    amount: 300,
    operations: 2,
    accountAge: 180,
    exitMinutes: 240,
    destination: "normal",
    repeated: false,
  },
];
