# Testes

## Testes automatizados (Node, sem dependências)

```bash
node tests/v2-data.test.js
```

Cobrem a lógica pura de `js/v2-data.js` e o estado desligado de
`js/v2-cloud.js`, com fixtures sintéticas (nenhum dado pessoal):

- backup direto e envelope da nuvem reconhecidos e resumidos;
- variações de envelope (`state`, aninhado);
- JSON inválido, vazio e incompleto rejeitados com erro claro;
- limite de tamanho;
- prototype pollution neutralizada;
- cor/identificador perigosos normalizados (anti-XSS), dias/sessões/
  datas inválidos descartados;
- IDs repetidos sem duplicação, inclusive ao reimportar;
- importar duas vezes não duplica (conciliação antes/depois igual);
- imagens embutidas válidas extraídas e inválidas ignoradas;
- hash estável e sensível a mudança;
- decisão de sincronização: enviar, baixar, nada a fazer e conflito
  (nunca sobrescrever em silêncio);
- exportação reimportável com conciliação idêntica;
- chaves de dia preservadas como texto (sem deslocamento de fuso);
- banco online sem configuração permanece desligado (local-first);
- login por e-mail: validação do endereço, montagem do pedido do
  magic link (sem rede real), captura de sessão do retorno
  (`type=magiclink`) e tradução do erro de link expirado.

## Verificação de sintaxe

```bash
for f in js/*.js; do node --check "$f"; done
```

## Verificação de carregamento e importação (manual/automatizada)

Servir a pasta (`python3 -m http.server 8000`) e abrir o app:

1. A página inicial carrega sem erros no console e com o visual de
   sempre.
2. Em **Configurações**, o painel “Dados e sincronização (v2)” aparece
   com status de modo local (sem configuração de banco).
3. Importar um backup sintético direto e um envelope
   `corrente-save.json`: a prévia mostra formato, data e conciliação;
   confirmar aplica; cancelar não altera nada; o backup anterior fica
   disponível para restaurar.
4. Exportar o backup completo e reimportá-lo: contagens iguais.

Na construção desta entrega, essa verificação foi executada com
jsdom (DOM simulado) sobre o servidor local: carregamento sem erros,
painel presente, importação dos dois formatos com prévia, backup
anterior guardado e cancelamento sem alteração. jsdom não faz layout,
então a parte visual/responsiva foi verificada por inspeção do CSS
(regras de uma coluna, sem rolagem horizontal da página, alvos de
44px, diálogos dentro da tela e breakpoint de 320px) e deve ser
conferida em um navegador/celular real antes de publicar.

## O que não é testado aqui

- Login por e-mail e RLS do Supabase: exigem projeto real. O roteiro de
  verificação de isolamento está em
  [banco-de-dados.md](banco-de-dados.md) e **não** foi executado nesta
  entrega local.
- Os módulos herdados não têm testes próprios; a proteção deles é a
  preservação do código, a verificação de sintaxe e o carregamento
  completo do app após cada remoção da limpeza.
