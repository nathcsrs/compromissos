const fs = require('fs')
const path = require('path')

const pastaDist = path.join(__dirname, '..', 'dist')
const arquivoIndex = path.join(pastaDist, 'index.html')

let html = fs.readFileSync(arquivoIndex, 'utf8')

html = html.replace(
  /<link rel="stylesheet" crossorigin href="(.+?)">/,
  (_, caminhoCss) => {
    const conteudoCss = fs.readFileSync(path.join(pastaDist, caminhoCss), 'utf8')
    return `<style>${conteudoCss}</style>`
  },
)

html = html.replace(
  /<script type="module" crossorigin src="(.+?)"><\/script>/,
  (_, caminhoJs) => {
    const conteudoJs = fs.readFileSync(path.join(pastaDist, caminhoJs), 'utf8')
    return `<script type="module">${conteudoJs}</script>`
  },
)

fs.writeFileSync(arquivoIndex, html, 'utf8')
