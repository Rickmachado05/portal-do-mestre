# Diagnóstico de clima no convidado

O efeito climático não é desativado automaticamente por memória, CPU ou GPU.
- A pausa local usa `portal-do-mestre:clima-visual-pausado:v1` e permanece após reconectar.
- `prefers-reduced-motion: reduce` mantém uma imagem estática em 2D e congela partículas em 3D. A camada 2D também usa opacidade 0.7.
- O canvas 2D só é montado quando o convidado pode ver o mapa e recebeu a imagem; a ausência do clima nesse intervalo não indica falha de rede.
- Canvas 2D não trata contextlost/contextrestored atualmente. A inicialização pode falhar silenciosamente se getContext('2d') retornar null.
- O 3D usa partículas WebGL, sem depender do canvas 2D de clima (mas usa texturas auxiliares de canvas). A chuva usa linhas finas; baixa resolução e zoom distante podem dificultar a percepção.
- O delta das partículas é limitado a 50 ms, por isso abaixo de 20 FPS o movimento fica mais lento.

## Reproduzir no computador afetado
1. Confirmar se é 2D, 3D ou ambos; abrir painel Clima, confirmar tipo/intensidade e pausa local.
2. Comparar chuva 100% e neve 100%, em mapa totalmente visível e individual, aproximando e afastando.
3. Testar em Chrome/Edge atualizado com perfil limpo, mantendo o mesmo mapa e o mesmo convite. Conferir chrome://gpu (Canvas, WebGL, WebGL2), aceleração gráfica e F12 Console.
4. Na aba Console, executar apenas as consultas abaixo (não alteram os dados):
```js
({reduzirMovimento: matchMedia('(prefers-reduced-motion: reduce)').matches,
  pausaClima: localStorage.getItem('portal-do-mestre:clima-visual-pausado:v1'),
  canvasClima: [...document.querySelectorAll('canvas.clima-camada')].map(c=>({
    largura:c.width, altura:c.height, visivel:c.getBoundingClientRect().width,
    contextoPerdido:c.getContext('2d')?.isContextLost?.()
  }))})
```
Não forçar flags experimentais de GPU nem ignorar preferências de acessibilidade. Não há evidência suficiente para diminuir a qualidade gráfica global. 
Referências: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion ; https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/isContextLost ; https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame .
