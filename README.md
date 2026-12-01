# Bem Cuidar — Projeto Final

**Instituição:** Instituto de Ciências Matemáticas e de Computação (ICMC-USP)  
**Disciplina:** SCC0580 — Acessibilidade em Sistemas Computacionais  
**Semestre:** 2026/2  

**Acesse a aplicação:** [pyerryxavier0308.github.io/bem-cuidar-projeto-final](https://pyerryxavier0308.github.io/bem-cuidar-projeto-final/)

**Integrantes:**

- Pyerry Klyzlow Xavier
- Guilherme Motta Tranche

## Sobre o projeto

O Bem Cuidar é um protótipo de aplicação web para agendamento e gerenciamento de consultas médicas, desenvolvido com foco na acessibilidade, na autonomia e na facilidade de uso por pessoas idosas. O projeto também considera diretrizes de acessibilidade para pessoas autistas.

Esta versão final amplia a implementação anterior do protótipo, preservando sua identidade visual e incorporando recursos de acessibilidade.

## Funcionalidades

- Agendamento de consultas em três etapas: especialidade, data e horário, e revisão dos dados.
- Campo opcional de celular para lembrete por SMS, com placeholder e máscara `(16) 99123-4567`.
- Visualização e cancelamento de consultas, com confirmação antes do cancelamento.
- Prevenção de agendamentos duplicados e mensagens de confirmação.
- Seção de exames com estado informativo e seção de ajuda com orientações de uso.
- Armazenamento local das consultas fictícias e das preferências de acessibilidade, quando permitido pelo navegador.

## Recursos de acessibilidade

- Controles de aumento e diminuição da fonte, com ampliação de até 200%.
- Modo de alto contraste e restauração das configurações originais.
- Integração com o VLibras.
- Navegação por teclado com Tab, Shift + Tab, Enter, Espaço e setas, conforme o tipo de controle.
- Mensagens de erro próprias em cada campo, ligadas por `aria-invalid` e `aria-describedby`, com foco levado ao campo com problema.
- Indicadores visuais de foco e gerenciamento de foco entre telas.
- HTML semântico e atributos WAI-ARIA, incluindo `role="radiogroup"` com `aria-required`, `aria-invalid`, `aria-describedby`, `aria-pressed`, `aria-current` e regiões de mensagens de status.
- Textos alternativos em imagens e identificação da origem da fotografia utilizada.
- Layout responsivo: uma coluna no celular e grade de duas colunas em tablet e desktop, com botões amplos, linguagem simples e navegação consistente.

A implementação foi orientada pelas diretrizes da WCAG 2.2, pela ABNT NBR 17225:2025 e pelos materiais da disciplina.

## Tecnologias

HTML5, CSS3, JavaScript e VLibras. O projeto não necessita de backend e pode ser hospedado no GitHub Pages.

## Como executar

Abra o arquivo `index.html` em um navegador ou utilize a extensão Live Server do VS Code. Outra opção é iniciar um servidor local na pasta do projeto:

```bash
python -m http.server 8000
```

Acesse `http://localhost:8000` no navegador. O VLibras depende de conexão com a internet.

## Estrutura dos arquivos

| Arquivo | Descrição |
| --- | --- |
| `index.html` | Estrutura da aplicação |
| `styles.css` | Estilos, responsividade e alto contraste |
| `app.js` | Funcionalidades, navegação e estados |
| `assets/` | Fotografia usada no fluxo de agendamento |
| `tests/` | Testes automatizados de acessibilidade (axe-core + Playwright) |
| `README.md` | Apresentação e instruções do projeto |

## Testes e limitações

A pasta `tests/` contém 55 testes automatizados organizados pelos itens do checklist da disciplina: axe-core (WCAG 2.2 A/AA) em todas as telas, nos modos padrão, alto contraste e fonte 200%, caminho feliz só com teclado, responsividade de 320 a 1440 px, VLibras, máscara, mensagens de erro e o que é entregue ao leitor de tela (nome, papel, estado, descrição e avisos de status). Para executar (requer Node.js e Google Chrome):

```bash
cd tests
npm install
npx playwright test
```

Para testar o site publicado em vez da cópia local:

```bash
BASE_URL=https://pyerryxavier0308.github.io/bem-cuidar-projeto-final/ npx playwright test
```

Em `tests/audit/` ficam duas auditorias complementares:

- `contrast-audit.mjs`: mede todos os pares de cor de texto e de elementos não textuais (ícones, bordas, foco) nos modos padrão e alto contraste, analisa a fotografia e gera prints com simulação de daltonismo e visão borrada.
- `orca-isolated.sh`: percorre o caminho feliz com o leitor de tela Orca numa sessão gráfica isolada (Xvfb), sem voz, e `transcript.py` gera a transcrição do que o Orca falou em cada passo.

Também foram realizados testes manuais de agendamento, cancelamento, navegação por teclado, ampliação de fonte, alto contraste e carregamento do VLibras e da fotografia. A responsividade foi verificada preliminarmente em diferentes larguras de tela, assim como o uso do Narrador do Windows.

Esses testes não constituem uma auditoria integral de conformidade com as normas de acessibilidade. A avaliação com o público-alvo é uma etapa posterior do projeto.

O Bem Cuidar utiliza dados fictícios e não possui integração com serviços reais de saúde.

## Créditos e referências

- Fotografia: Bill Branson / National Cancer Institute, em domínio público, disponível no [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Front_desk_at_doctors_office.jpg).
- Ícones: protótipo original do projeto.
- [WCAG 2.2 — W3C](https://www.w3.org/TR/WCAG22/).
- [VLibras](https://www.gov.br/governodigital/pt-br/acessibilidade-e-usuario/vlibras).
- ABNT NBR 17225:2025 — Acessibilidade em conteúdo e aplicações web.