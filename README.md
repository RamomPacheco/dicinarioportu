# DicinarioPortu

Projeto em Python para buscar significados no Dicio com Selenium e gerar URL direta por palavra.

## Requisitos

- Python 3.10+
- Google Chrome instalado

## Instalação

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Uso

Executar com argumento:

```bash
python diciona.py amor
```

Ou sem argumento:

```bash
python diciona.py
```

## Arquivos principais

- `diciona.py`: script principal para busca do significado e geração de URL do Dicio.
- `main.ipynb`: notebook para experimentos e testes.
