// Extensão Manifest V3: cria opção no menu de contexto para abrir o
// “significado completo” no Dicio para a palavra selecionada.

const MENU_ID_DICIO = "ir_para_site_dicio";
const MENU_ID_POPUP = "mostrar_popup";
const DICIO_BASE_URL = "https://www.dicio.com.br/";

function createContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID_DICIO,
      title: "Ir para o site do Dicio",
      contexts: ["selection", "image"],
    });

    chrome.contextMenus.create({
      id: MENU_ID_POPUP,
      title: "Popup (mostrar significado)",
      contexts: ["selection", "image"],
    });
  });
}

function slugify(word) {
  if (!word) return "";

  // Mantém apenas a primeira “palavra” (caso o usuário selecione mais de uma).
  const m = word.trim().match(/[\p{L}\p{N}]+/u);
  const first = m ? m[0] : word.trim();

  // Remove acentos/diaerese usando decomposição Unicode.
  const withoutDiacritics = first.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // Dicio costuma funcionar com lowercase e sem espaços.
  return withoutDiacritics.toLowerCase();
}

function buildDicioUrlFromSelection(selectionText) {
  const slug = slugify(selectionText);
  if (!slug) return null;
  // Exemplo: https://www.dicio.com.br/desejo/
  return `${DICIO_BASE_URL}${encodeURIComponent(slug)}/`;
}

chrome.runtime.onInstalled.addListener(() => {
  createContextMenus();
});

chrome.runtime.onStartup.addListener(() => {
  createContextMenus();
});

function getFirstWord(text) {
  const m = (text || "").trim().match(/[\p{L}\p{N}]+/u);
  return m ? m[0] : (text || "").trim();
}

function getWordFromInfo(info) {
  if (!info) return "";

  // Para seleção de texto
  if (info.selectionText) {
    return getFirstWord(info.selectionText);
  }

  // Para seleção de imagem (fallback: usa o nome do arquivo da imagem)
  // Ex: https://.../amor-cao.png -> "amor cao"
  const srcUrl = info.srcUrl || "";
  if (!srcUrl) return "";

  const last = String(srcUrl).split("/").pop().split("?")[0];
  const base = last.replace(/\.[a-z0-9]+$/i, "");
  const normalized = base.replace(/[_-]+/g, " ").trim();
  return getFirstWord(normalized);
}

function decodeHtmlEntities(s) {
  if (!s) return "";
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) =>
      String.fromCharCode(parseInt(n, 16))
    );
}

function extractFirstParagraphMeaningFromHtml(html) {
  const source = String(html || "");

  // Tenta pegar o primeiro <p> dentro de #content.
  const match = source.match(/id=["']content["'][\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i);
  const rawInner = match && match[1] ? match[1] : "";

  // Remove tags internas (se houver).
  const noTags = rawInner.replace(/<[^>]*>/g, "");
  const decoded = decodeHtmlEntities(noTags);

  return decoded.replace(/\s+/g, " ").trim();
}

function formatMeaningTopics(text) {
  const raw = String(text || "").trim();
  if (!raw) return "";

  const parts = raw
    .split(/(?:\s*;\s*|\s*(?:•)\s*|\s*\n\s*)/u)
    .map((s) => String(s).trim())
    .filter(Boolean);

  if (parts.length <= 1) return raw;

  return parts
    .map((part) => {
      const m = part.match(/^([\p{L}\p{N}]+)\b\s*(.*)$/u);
      if (!m) return part;
      const word = m[1];
      const rest = (m[2] || "").trim();
      return rest ? `[${word}] ${rest}` : `[${word}]`;
    })
    .join("\n\n");
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!info) return;

  const firstWord = getWordFromInfo(info);
  const url = buildDicioUrlFromSelection(firstWord);

  const tabId = tab && tab.id ? tab.id : null;
  if (!tabId) return;

  if (!url || !firstWord) return;

  if (info.menuItemId === MENU_ID_DICIO) {
    chrome.tabs.create({ url, active: true });
    return;
  }

  if (info.menuItemId === MENU_ID_POPUP) {
    let html = "";
    let error = "";

    try {
      const resp = await fetch(url, { method: "GET" });
      if (!resp.ok) throw new Error(`Falha ao buscar (${resp.status})`);
      html = await resp.text();
    } catch (e) {
      error = e && e.message ? String(e.message) : String(e);
    }

    const meaning = !error
      ? extractFirstParagraphMeaningFromHtml(html)
      : "";
    if (!error && !meaning) error = "Não foi possível extrair o significado.";

    // Envia para o content script da aba atual, que vai renderizar o pop-up.
    try {
      await chrome.tabs.sendMessage(tabId, {
        type: "SHOW_DICIO_MEANING",
        word: firstWord,
        url,
        meaning,
        error,
      });
    } catch {
      // Fallback: se não der para renderizar overlay na página,
      // abre a página de exibição do significado (`display.html`).
      try {
        const formattedMeaning =
          !error && meaning ? formatMeaningTopics(meaning) : meaning;
        await chrome.storage.session.set({
          word: firstWord,
          meaning: formattedMeaning,
          error,
        });
      } catch {
        // ignora falhas de storage
      }

      const displayUrl = chrome.runtime.getURL("display.html");
      chrome.tabs.create({ url: displayUrl, active: true });
    }
  }
});

