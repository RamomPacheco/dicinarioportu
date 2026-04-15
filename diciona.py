import re
import sys
import unicodedata

from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from webdriver_manager.chrome import ChromeDriverManager

BASE_URL = "https://www.dicio.com.br/"
SEARCH_BOX_XPATH = '//*[@id="q"]'
FIRST_PARAGRAPH_XPATH = '//*[@id="content"]/div[1]/div[1]/p'


def slugify_word(word: str) -> str:
    """
    Converte uma palavra selecionada em um “slug” compatível com as URLs do Dicio.
    Ex: "coração" -> "coracao"
    """
    if not word:
        return ""

    # Mantém apenas a primeira sequência “palavra” (para casos de seleção com múltiplas palavras).
    m = word.strip().match(r"[\wÀ-ÿ]+", re.UNICODE)
    first = m.group(0) if m else word.strip()

    # Remove acentos via normalização Unicode.
    without_diacritics = "".join(
        ch for ch in unicodedata.normalize("NFD", first) if unicodedata.category(ch) != "Mn"
    )
    return without_diacritics.lower()


def dicio_url(word: str) -> str:
    """Gera a URL do significado completo no Dicio para a palavra informada."""
    slug = slugify_word(word)
    if not slug:
        raise ValueError("Palavra inválida para gerar URL.")
    return f"{BASE_URL}{slug}/"


def buscar_significado_completo(word: str, headless: bool = True) -> str:
    """
    Abre o Dicio via Selenium e retorna o texto do primeiro parágrafo do resultado.

    Observação: a extensão do navegador pode abrir a página completa (melhor/mais leve)
    usando apenas `dicio_url(word)`. Este método é útil se você quiser capturar texto.
    """
    from selenium.webdriver.chrome.options import Options

    options = Options()
    if headless:
        # Preferimos o modo headless “novo” quando disponível.
        options.add_argument("--headless=new")

    servico = Service(ChromeDriverManager().install())
    driver = webdriver.Chrome(service=servico, options=options)

    try:
        driver.get(BASE_URL)
        escrever = driver.find_element(By.XPATH, SEARCH_BOX_XPATH)
        escrever.clear()
        escrever.send_keys(word)
        escrever.send_keys(Keys.ENTER)

        # Pega o texto gerado (primeiro parágrafo da página de significado).
        return driver.find_element(By.XPATH, FIRST_PARAGRAPH_XPATH).text
    finally:
        driver.quit()


if __name__ == "__main__":
    palavra = sys.argv[1].strip() if len(sys.argv) > 1 else input("Digite a palavra: ").strip()
    print(buscar_significado_completo(palavra))


