function normalizeText(text) {
  return (text || "")
    .replace(/\s+/g, " ")
    .replace(/\u00A0/g, " ")
    .trim();
}

function extractFirstParagraphMeaning(html) {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  const p =
    doc.querySelector("#content > div > div > p") || doc.querySelector("#content p");
  return normalizeText(p && p.textContent ? p.textContent : "");
}

function formatMeaningTopics(text) {
  const raw = String(text || "").trim();
  if (!raw) return "";

  // Heuristica: divide tópicos por ponto-e-vírgula e bullets.
  // (O texto já vem "compactado" pelo normalizeText, então newline geralmente não existe.)
  const parts = raw
    .split(/(?:\s*;\s*|\s*(?:•)\s*|\s*\n\s*)/u)
    .map((s) => String(s).trim())
    .filter(Boolean);

  if (parts.length <= 1) return raw;

  return parts
    .map((part) => {
      // Pega a 1a "palavra" do tópico para colocar dentro de [ ].
      const m = part.match(/^([\p{L}\p{N}]+)\b\s*(.*)$/u);
      if (!m) return part;
      const word = m[1];
      const rest = (m[2] || "").trim();
      return rest ? `[${word}] ${rest}` : `[${word}]`;
    })
    .join("\n\n");
}

function removeExistingOverlay() {
  const existing = document.getElementById("dicio-meaning-overlay");
  existing?.remove();

  const backdrop = document.getElementById("dicio-meaning-backdrop");
  backdrop?.remove();
}

function showOverlay({ word, meaning, error }) {
  removeExistingOverlay();

  const backdrop = document.createElement("div");
  backdrop.id = "dicio-meaning-backdrop";
  backdrop.style.position = "fixed";
  backdrop.style.inset = "0";
  backdrop.style.background = "rgba(0, 0, 0, 0.18)";
  backdrop.style.zIndex = "2147483646";
  backdrop.style.cursor = "pointer";
  backdrop.addEventListener("click", () => removeExistingOverlay());

  const overlay = document.createElement("div");
  overlay.id = "dicio-meaning-overlay";
  overlay.style.position = "fixed";
  overlay.style.top = "12px";
  overlay.style.right = "12px";
  overlay.style.zIndex = "2147483647";
  overlay.style.width = "420px";
  overlay.style.maxWidth = "calc(100vw - 24px)";

  const shadow = document.createElement("div");
  shadow.style.background = "white";
  shadow.style.border = "1px solid rgba(0,0,0,0.15)";
  shadow.style.borderRadius = "12px";
  shadow.style.boxShadow = "0 8px 30px rgba(0,0,0,0.2)";
  shadow.style.padding = "12px";

  const header = document.createElement("div");
  header.style.display = "flex";
  header.style.alignItems = "center";
  header.style.justifyContent = "space-between";
  header.style.gap = "10px";

  const title = document.createElement("div");
  title.style.fontFamily = "Arial, Helvetica, sans-serif";
  title.style.fontSize = "14px";
  title.style.fontWeight = "bold";
  title.textContent = word ? `Significado de: ${word}` : "Significado";

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Fechar";
  closeBtn.style.border = "1px solid #ddd";
  closeBtn.style.background = "#fff";
  closeBtn.style.padding = "6px 10px";
  closeBtn.style.borderRadius = "8px";
  closeBtn.style.cursor = "pointer";
  closeBtn.style.fontFamily = "Arial, Helvetica, sans-serif";
  closeBtn.style.fontSize = "13px";
  closeBtn.addEventListener("click", () => overlay.remove());

  header.appendChild(title);
  header.appendChild(closeBtn);

  const content = document.createElement("div");
  content.style.marginTop = "10px";
  content.style.fontFamily = "Arial, Helvetica, sans-serif";
  content.style.fontSize = "13.5px";

  const pre = document.createElement("pre");
  pre.style.whiteSpace = "pre-wrap";
  pre.style.wordBreak = "break-word";
  pre.style.background = "#f5f5f5";
  pre.style.padding = "10px";
  pre.style.borderRadius = "10px";

  const textToShow = error
    ? `Erro: ${error}`
    : meaning
      ? meaning
      : "Não foi possível carregar o significado.";

  const formattedText =
    !error && textToShow ? formatMeaningTopics(textToShow) : textToShow;
  pre.textContent = formattedText;

  if (String(formattedText || "").length > 300) {
    pre.style.maxHeight = "65vh";
    pre.style.overflowY = "auto";
  }

  content.appendChild(pre);

  shadow.appendChild(header);
  shadow.appendChild(content);
  overlay.appendChild(shadow);
  document.documentElement.appendChild(backdrop);
  document.documentElement.appendChild(overlay);
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== "SHOW_DICIO_MEANING") return;

  const { word, meaning, html, error } = msg;

  if (error) {
    showOverlay({ word, meaning: "", error });
    return;
  }

  const finalMeaning =
    meaning && typeof meaning === "string" ? meaning : extractFirstParagraphMeaning(html);

  showOverlay({
    word,
    meaning: finalMeaning,
    error: finalMeaning ? "" : "Não foi possível extrair o significado.",
  });
});

