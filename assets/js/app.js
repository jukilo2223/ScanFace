/* Interfaces locales. Todo texto proveniente del QR se inserta con textContent. */
const $ = (id) => document.getElementById(id);
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const levelNames = { low: "Bajo", medium: "Medio", high: "Alto" };
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function badge(level) {
  const b = el("span", "risk " + level);
  b.append(el("span", "dot"), el("span", "", levelNames[level]));
  return b;
}
const navNames = {
  inicio: "Inicio",
  qr: "Verificador de QR",
  test: "Detecta la estafa",
  fraudes: "Tipos de fraude",
  aml: "Control antilavado",
  guia: "Guía de seguridad",
  victima: "¿Fuiste víctima?",
};
function closeMenu() {
  $("sidebar").classList.remove("open");
  $("overlay").classList.remove("open");
  $("menu").setAttribute("aria-expanded", "false");
}
function navigate() {
  const raw = location.hash.slice(1),
    name = Object.hasOwn(navNames, raw) ? raw : "inicio";
  document.querySelectorAll(".page").forEach((p) => {
    p.hidden = p.id !== name;
  });
  document.querySelectorAll(".nav a").forEach((a) => {
    const active = a.hash === "#" + name;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("breadcrumb").textContent = navNames[name];
  document.title = navNames[name] + " · ScanFace FICCT";
  closeMenu();
  if (name !== "qr") stopCamera();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => {
  navigate();
  document.querySelector(".page:not([hidden]) h1")?.focus();
});
document.querySelectorAll(".page h1").forEach((h) => h.setAttribute("tabindex", "-1"));
$("menu").onclick = () => {
  const open = $("sidebar").classList.toggle("open");
  $("overlay").classList.toggle("open", open);
  $("menu").setAttribute("aria-expanded", String(open));
  if (open) document.querySelector(".nav a.active")?.focus();
};
$("overlay").onclick = closeMenu;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeMenu();
    $("menu").focus();
  }
});
document.querySelector(".skip").onclick = (e) => {
  e.preventDefault();
  $("contenido").focus();
};
function renderFrauds() {
  FRAUDS.forEach((f, index) => {
    const card = el("article", "fraud-card");
    card.innerHTML = `<div class="card-top"><span class="icon-tile ${f.color}">${icon(f.icon)}</span><span class="risk high">${index === 3 ? "Verifica siempre" : "Alerta de fraude"}</span></div><h3>${f.title}</h3><p>${f.text}</p><div class="fraud-tip">${f.tip}</div>`;
    $("all-frauds").append(card);
    if (index < 4) {
      const a = el("a", "fraud-card");
      a.href = "#fraudes";
      a.innerHTML = `<div class="card-top"><span class="icon-tile ${f.color}">${icon(f.icon)}</span><span class="risk ${index === 3 ? "medium" : "high"}">${index === 3 ? "Precaución" : "Alto riesgo"}</span></div><h3>${f.title}</h3><p>${f.text}</p><div class="card-bottom">Conocer las señales ${icon("arrow")}</div>`;
      $("home-frauds").append(a);
    }
  });
  [
    "Ganancias garantizadas",
    "Presión para decidir rápido",
    "Pedir frase semilla o códigos",
    "Entidad sin autorización verificable",
    "Pago por invitar a otras personas",
    "No te permiten retirar",
  ].forEach((text) => {
    const d = el("div");
    d.innerHTML = icon("alert");
    d.append(el("span", "", text));
    $("signals").append(d);
  });
}
let quizIndex = 0,
  quizScore = 0,
  quizAnswered = false;
function renderQuiz() {
  const root = $("quiz");
  root.replaceChildren();
  if (quizIndex >= SCENARIOS.length) {
    root.innerHTML = `<div class="eyebrow">Test completado</div><h2>Tu criterio es tu mejor defensa.</h2><div class="quiz-score">${quizScore}<span class="subtle"> / ${SCENARIOS.length}</span></div><p class="intro">${quizScore === SCENARIOS.length ? "Reconociste todas las señales. Sigue verificando, incluso cuando una situación parezca segura." : "Cada señal que reconoces cuenta. Repasa las explicaciones y vuelve a practicar."}</p><div class="button-row"><button class="btn" id="quiz-restart">Volver a intentar</button><a class="btn btn-outline" href="#guia">Ver guía de seguridad</a></div>`;
    $("quiz-restart").onclick = () => {
      quizIndex = 0;
      quizScore = 0;
      renderQuiz();
    };
    return;
  }
  quizAnswered = false;
  const s = SCENARIOS[quizIndex];
  root.innerHTML = `<div class="heading-row"><span class="eyebrow">Escenario ${quizIndex + 1} de ${SCENARIOS.length}</span><span class="subtle">${quizScore} aciertos</span></div><div class="progress" role="progressbar" aria-label="Progreso del test" aria-valuenow="${quizIndex}" aria-valuemin="0" aria-valuemax="${SCENARIOS.length}"><div class="progress-bar"></div></div><div class="quiz-context">${icon("quiz")}${s.context}</div><div class="scenario">${s.text}</div><p class="subtle">¿Qué decisión tomarías?</p><button class="btn btn-outline answer" data-safe="false">${icon("alert")}Detenerme: hay señales de estafa</button><button class="btn btn-outline answer" data-safe="true">${icon("check")}Continuar con cautela: las comprobaciones son adecuadas</button><div id="quiz-feedback" aria-live="polite"></div><div class="button-row"><button class="btn" id="quiz-next" hidden>${quizIndex === SCENARIOS.length - 1 ? "Ver resultado" : "Siguiente escenario"}${icon("arrow")}</button></div>`;
  root.querySelector(".progress-bar").style.setProperty("--progress", (quizIndex / SCENARIOS.length) * 100 + "%");
  root.querySelectorAll("[data-safe]").forEach(
    (button) =>
      (button.onclick = () => {
        if (quizAnswered) return;
        quizAnswered = true;
        const correct = (button.dataset.safe === "true") === s.safe;
        if (correct) quizScore++;
        root.querySelectorAll("[data-safe]").forEach((b) => (b.disabled = true));
        const feedback = el("div", "notice " + (correct ? "" : "warning"));
        feedback.append(el("strong", "", correct ? "¡Buena decisión!" : "Revisa esta señal."), el("p", "", s.explanation));
        $("quiz-feedback").append(feedback);
        $("quiz-next").hidden = false;
        $("quiz-next").focus();
      }),
  );
  $("quiz-next").onclick = () => {
    quizIndex++;
    renderQuiz();
  };
}
function showQR(text) {
  try {
    const result = analyzeQR(text, { amount: $("expected-amount").value, recipient: $("expected-recipient").value });
    const box = el("div", "result");
    box.append(badge(result.level), el("h3", "", "Revisión orientativa"));
    const ul = el("ul");
    result.reasons.forEach((r) => ul.append(el("li", "", r)));
    box.append(ul);
    if (result.amount !== null) box.append(el("p", "subtle", "Monto leído: " + String(result.amount).slice(0, 100)));
    if (result.recipient !== null) box.append(el("p", "subtle", "Receptor leído: " + String(result.recipient).slice(0, 100)));
    box.append(
      el("p", "result-code", "Contenido: " + String(text).slice(0, 1500)),
      el("p", "subtle", "No es una garantía. Confirma receptor, monto y origen del QR en tu app antes de pagar."),
    );
    $("qr-result").replaceChildren(box);
  } catch (error) {
    $("qr-status").textContent = error.message;
  }
}
$("qr-form").onsubmit = (e) => {
  e.preventDefault();
  showQR($("qr-content").value);
};
$("qr-example").onclick = () => {
  $("qr-content").value = "http://binanse.com/pago?amount=200&recipient=DESCONOCIDO-DEMO";
  $("expected-amount").value = "100";
  $("expected-recipient").value = "COMERCIO-DEMO";
  showQR($("qr-content").value);
};
let qrLibraryPromise = null;
function loadQRLibrary() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (qrLibraryPromise) return qrLibraryPromise;
  // jsQR 1.4.0 (Apache-2.0) va incluido en el repositorio: sin CDN y funciona sin conexión.
  qrLibraryPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "assets/js/vendor/jsQR.js";
    script.onload = () => (window.jsQR ? resolve(window.jsQR) : reject(new Error("No se pudo cargar el lector QR.")));
    script.onerror = () => {
      script.remove();
      qrLibraryPromise = null;
      reject(new Error("No se pudo cargar el lector de QR. Recarga la página o analiza el contenido de ejemplo."));
    };
    document.head.append(script);
  });
  return qrLibraryPromise;
}
let stream = null,
  cameraFrame = 0,
  cameraStarting = false,
  cameraEpoch = 0;
function stopCamera() {
  cameraEpoch++;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  cancelAnimationFrame(cameraFrame);
  $("camera-video").srcObject = null;
  $("camera-video").hidden = true;
  $("camera-stop").hidden = true;
  $("camera-start").disabled = false;
  cameraStarting = false;
}
window.addEventListener("pagehide", stopCamera);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopCamera();
});
$("camera-stop").onclick = () => {
  stopCamera();
  $("qr-status").textContent = "Cámara detenida.";
};
$("camera-start").onclick = async () => {
  if (cameraStarting || stream) return;
  cameraStarting = true;
  $("camera-start").disabled = true;
  const epoch = ++cameraEpoch;
  try {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error("La cámara no está disponible en este navegador o contexto. Usa una imagen del QR.");
    const decode = await loadQRLibrary();
    if (epoch !== cameraEpoch) return;
    const incoming = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    if (epoch !== cameraEpoch) {
      incoming.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = incoming;
    const video = $("camera-video");
    video.srcObject = stream;
    video.hidden = false;
    $("camera-stop").hidden = false;
    await video.play();
    $("qr-status").textContent = "Apunta al QR. No se guardan imágenes ni video.";
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    function scan() {
      if (!stream || !ctx) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const scale = Math.min(1, 720 / video.videoWidth);
        canvas.width = Math.floor(video.videoWidth * scale);
        canvas.height = Math.floor(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = decode(pixels.data, pixels.width, pixels.height, { inversionAttempts: "attemptBoth" });
        if (code) {
          $("qr-content").value = code.data;
          stopCamera();
          $("qr-status").textContent = "QR detectado. Revisa el análisis y confirma en tu app.";
          showQR(code.data);
          return;
        }
      }
      cameraFrame = requestAnimationFrame(scan);
    }
    scan();
  } catch (error) {
    stopCamera();
    $("qr-status").textContent =
      error.name === "NotAllowedError" ? "Permiso de cámara denegado. Puedes subir una imagen del QR." : error.message;
  }
};
$("upload-button").onclick = () => {
  $("qr-file").value = "";
  $("qr-file").click();
};
$("qr-file").onchange = async () => {
  stopCamera();
  const file = $("qr-file").files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $("qr-status").textContent = "Selecciona una imagen PNG, JPG o WebP.";
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    $("qr-status").textContent = "La imagen es demasiado grande. Usa una de menos de 20 MB.";
    return;
  }
  $("qr-status").textContent = "Leyendo la imagen en tu dispositivo…";
  let objectURL;
  try {
    const decode = await loadQRLibrary();
    objectURL = URL.createObjectURL(file);
    const img = new Image();
    img.src = objectURL;
    await img.decode();
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("No se pudo procesar la imagen.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height),
      code = decode(pixels.data, pixels.width, pixels.height, { inversionAttempts: "attemptBoth" });
    if (!code) throw new Error("No se encontró un QR legible. Usa una imagen más nítida y completa.");
    $("qr-content").value = code.data;
    $("qr-status").textContent = "QR leído. La imagen no se guardó ni se envió.";
    showQR(code.data);
  } catch (error) {
    $("qr-status").textContent = error.message;
  } finally {
    if (objectURL) URL.revokeObjectURL(objectURL);
    $("qr-file").value = "";
  }
};
function renderAlerts() {
  DEMO_TRANSACTIONS.forEach((t) => {
    const result = evaluateAML(t);
    const row = el("tr");
    row.append(el("td"));
    row.cells[0].append(el("strong", "", t.id), el("div", "subtle", t.account + " · simulación"));
    row.append(el("td", "", t.amount.toLocaleString("es-BO", { minimumFractionDigits: 2 })));
    const riskCell = el("td");
    riskCell.append(el("span", "score " + result.level, result.score), el("span", "subtle", " / 100"), el("div"));
    riskCell.lastChild.append(badge(result.level));
    row.append(riskCell, el("td", "table-rules", result.rules.map((r) => r.label).join(" · ") || "Sin reglas activadas"));
    const decision = el("td"),
      buttons = el("div", "button-row");
    buttons.classList.add("table-buttons");
    ["Sospechosa", "Falso positivo"].forEach((label, j) => {
      const b = el("button", "btn " + (j ? "btn-outline" : "btn-danger"), label);
      b.type = "button";
      b.setAttribute("aria-label", label + " " + t.id);
      b.onclick = () => {
        state.textContent = "Marcada: " + label.toLowerCase();
        buttons.querySelectorAll("button").forEach((btn) => btn.setAttribute("aria-pressed", String(btn === b)));
      };
      b.setAttribute("aria-pressed", "false");
      buttons.append(b);
    });
    const state = el("div", "state", "Pendiente de revisión");
    state.setAttribute("aria-live", "polite");
    decision.append(buttons, state);
    row.append(decision);
    $("alert-table").append(row);
  });
}
$("aml-form").onsubmit = (e) => {
  e.preventDefault();
  try {
    const result = evaluateAML({
      amount: Number($("amount").value),
      operations: Number($("operations").value),
      accountAge: Number($("account-age").value),
      exitMinutes: Number($("exit-minutes").value),
      destination: $("destination").value,
      repeated: $("repeated").checked,
    });
    const box = el("div", "result");
    box.append(
      el("div", "eyebrow", "RESULTADO · SIMULACIÓN"),
      el("span", "quiz-score", result.score),
      el("span", "subtle", " / 100 "),
      badge(result.level),
    );
    const list = el("ul");
    result.rules.forEach((r) => list.append(el("li", "", r.label + " (peso " + r.weight + ")")));
    if (!result.rules.length) list.append(el("li", "", "Sin reglas activadas."));
    box.append(
      list,
      el(
        "p",
        "subtle",
        "z = " + result.z.toFixed(2) + " · Riesgo = 100 / (1 + e⁻ᶻ). Una alerta exige revisión humana, no prueba un delito.",
      ),
    );
    $("aml-result").replaceChildren(box);
  } catch (error) {
    $("aml-result").replaceChildren(el("p", "notice warning", error.message));
  }
};
renderFrauds();
renderQuiz();
renderAlerts();
navigate();
