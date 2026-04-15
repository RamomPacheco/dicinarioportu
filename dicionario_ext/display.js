async function loadDisplay() {
  const { word, meaning, error } = await chrome.storage.session.get([
    "word",
    "meaning",
    "error",
  ]);

  const wordEl = document.getElementById("word");
  const meaningEl = document.getElementById("meaning");

  if (wordEl) wordEl.textContent = word ? `Significado de: ${word}` : "Significado";

  if (error) {
    meaningEl.textContent = `Erro: ${error}`;
    return;
  }

  meaningEl.textContent = meaning ? meaning : "Não foi possível carregar o significado.";
}

document.getElementById("close")?.addEventListener("click", () => window.close());

loadDisplay().catch((e) => {
  const meaningEl = document.getElementById("meaning");
  if (meaningEl) meaningEl.textContent = `Erro: ${e && e.message ? e.message : String(e)}`;
});

