# 🎯 Element Inspector Pro

**Otimize seu fluxo de UI/UX com o poder da IA.**

O **Element Inspector Pro** é uma extensão para Chrome projetada especificamente para o fluxo de trabalho "Vibe Coding". Ela elimina a barreira entre a inspeção de elementos e a iteração rápida assistida por IA (LLMs), permitindo que você capture, modifique e visualize mudanças em qualquer site em segundos.

## 🚀 O Fluxo "Vibe Coding"

A extensão foi construída para potencializar um ciclo de feedback ultra-rápido:

1.  **Capture o Contexto:** Use o seletor para clicar em qualquer elemento de qualquer site. A extensão captura instantaneamente o HTML estrutural e o CSS computado.
2.  **Gere o Prompt:** Vá até a aba **🤖 IA**. Escreva o que deseja mudar (ex: *"Deixe este card com um estilo futurista, bordas neon azul e efeito de vidro"*) e a extensão gera um prompt completo contendo o código real do elemento.
3.  **Consulte o LLM:** Copie o prompt gerado com um clique e cole no seu LLM favorito (ChatGPT, Claude, Gemini).
4.  **Aplique e Visualize:** Copie o CSS gerado pela IA, cole na área de resposta da extensão e clique em **⚡ Aplicar**. A extensão injeta o código via `<style>` tag, suportando inclusive estados como `:hover` e `:focus`.

## 📸 Demonstração: Transformando a Web

Veja um exemplo de como a extensão pode transformar completamente a interface de um site (como o próprio ChatGPT) usando apenas um prompt e alguns segundos:

| Antes (Padrão) | Depois (Vibe Medieval) |
| :---: | :---: |
| ![ChatGPT Normal](images/gpt%20normal.png) | ![ChatGPT Medieval](images/gpt%20medieval.png) |

*Exemplo de transformação visual aplicada em tempo real sobre a interface original.*


## ✨ Funcionalidades Principais

-   **Selector Inteligente:** Identifica tags, IDs, classes e caminhos completos do DOM.
-   **Multi-Seleção:** Segure `Shift` para selecionar vários elementos e gerar prompts de layout complexos.
-   **CSS Injector Avançado:** Dois modos de aplicação:
    -   **Style Tag:** Permite aplicar regras complexas, pseudo-classes e media queries.
    -   **Inline:** Aplica estilos diretamente no atributo `style` para sobrescrever regras rígidas.
-   **Biblioteca de Regras:** Salve suas edições favoritas localmente ou exporte para usar em outros projetos.
-   **Estética Cyberpunk:** Interface dark mode premium projetada para desenvolvedores.

## 🛠️ Tecnologias Utilizadas

-   **Chrome Extensions API (Manifest v3):** Service workers e content scripts para manipulação de abas.
-   **JavaScript (ES6+):** Arquitetura baseada em classes e manipulação assíncrona.
-   **DOM & CSS API:** Injeção dinâmica de estilos e extração de propriedades computadas.
-   **Vite/Vibe Workflow:** Foco total em produtividade e iteração rápida.

## 📦 Como Instalar

1.  Faça o download ou clone este repositório.
2.  Abra o Chrome e acesse `chrome://extensions/`.
3.  Ative o **"Modo do desenvolvedor"** no canto superior direito.
4.  Clique em **"Carregar sem compactação"** e selecione a pasta deste projeto.

---

Desenvolvido para transformar a forma como você prototipa e aprende web design. 💡💻
