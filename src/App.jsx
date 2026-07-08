import { useEffect, useState } from 'react'

const chaveLocalStorage = 'compromissosCalendarioApple'
const duracaoPadraoEmMinutos = 30

const dadosIniciaisFormulario = {
  tipo: '',
  compromisso: '',
  data: '',
  dataFim: '',
  hora: '',
  local: '',
}

const tiposDeCompromisso = [
  { valor: 'consulta', nome: 'Consulta', icone: '🩺' },
  { valor: 'estudo', nome: 'Estudo', icone: '📚' },
  { valor: 'treino', nome: 'Treino', icone: '🏋️' },
  { valor: 'ferias', nome: 'Férias', icone: '✈️' },
]

function buscarTipoDoCompromisso(valorDoTipo) {
  return tiposDeCompromisso.find((tipo) => tipo.valor === valorDoTipo)
}

function textoParaIcs(texto) {
  // O formato ICS precisa escapar alguns caracteres especiais.
  return texto
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n')
}

function numeroComDoisDigitos(numero) {
  return String(numero).padStart(2, '0')
}

function dataParaFormatoIcs(data) {
  // O Calendário da Apple entende bem datas no formato YYYYMMDDTHHMMSS.
  const ano = data.getFullYear()
  const mes = numeroComDoisDigitos(data.getMonth() + 1)
  const dia = numeroComDoisDigitos(data.getDate())
  const hora = numeroComDoisDigitos(data.getHours())
  const minuto = numeroComDoisDigitos(data.getMinutes())
  const segundo = numeroComDoisDigitos(data.getSeconds())

  return `${ano}${mes}${dia}T${hora}${minuto}${segundo}`
}

function dataParaFormatoIcsDia(data) {
  // Eventos de férias ficam como dia inteiro, então usam apenas YYYYMMDD.
  const ano = data.getFullYear()
  const mes = numeroComDoisDigitos(data.getMonth() + 1)
  const dia = numeroComDoisDigitos(data.getDate())

  return `${ano}${mes}${dia}`
}

function adicionarDias(data, quantidadeDeDias) {
  const novaData = new Date(data)
  novaData.setDate(novaData.getDate() + quantidadeDeDias)
  return novaData
}

function criarConteudoIcs(compromisso) {
  const agora = new Date()
  const tipoDoCompromisso = buscarTipoDoCompromisso(compromisso.tipo)
  const tituloDoCompromisso = tipoDoCompromisso
    ? `${tipoDoCompromisso.icone} ${compromisso.compromisso}`
    : compromisso.compromisso
  const compromissoEhFerias = compromisso.tipo === 'ferias'
  const inicioDoCompromisso = compromissoEhFerias
    ? new Date(`${compromisso.data}T00:00`)
    : new Date(`${compromisso.data}T${compromisso.hora}`)
  const dataUsadaParaFim =
    compromissoEhFerias && compromisso.dataFim ? compromisso.dataFim : compromisso.data
  const baseDoFimDoCompromisso = compromissoEhFerias
    ? new Date(`${dataUsadaParaFim}T00:00`)
    : new Date(`${dataUsadaParaFim}T${compromisso.hora}`)
  const fimDoCompromisso = compromissoEhFerias
    ? adicionarDias(baseDoFimDoCompromisso, 1)
    : new Date(baseDoFimDoCompromisso.getTime() + duracaoPadraoEmMinutos * 60 * 1000)
  const linhaDeInicio = compromissoEhFerias
    ? `DTSTART;VALUE=DATE:${dataParaFormatoIcsDia(inicioDoCompromisso)}`
    : `DTSTART:${dataParaFormatoIcs(inicioDoCompromisso)}`
  const linhaDeFim = compromissoEhFerias
    ? `DTEND;VALUE=DATE:${dataParaFormatoIcsDia(fimDoCompromisso)}`
    : `DTEND:${dataParaFormatoIcs(fimDoCompromisso)}`

  // A duração existe apenas dentro do arquivo ICS. Ela não aparece na tela.
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//App Compromissos//Calendario Apple//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${compromisso.id}@calendario-apple-ics`,
    `DTSTAMP:${dataParaFormatoIcs(agora)}`,
    linhaDeInicio,
    linhaDeFim,
    `SUMMARY:${textoParaIcs(tituloDoCompromisso)}`,
    ...(compromisso.local ? [`LOCATION:${textoParaIcs(compromisso.local)}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Lembrete do compromisso',
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

function baixarArquivoIcs(compromisso) {
  const conteudoIcs = criarConteudoIcs(compromisso)
  const arquivo = new Blob([conteudoIcs], {
    type: 'text/calendar;charset=utf-8',
  })
  const linkTemporario = document.createElement('a')
  const urlDoArquivo = URL.createObjectURL(arquivo)
  const nomeBaseDoArquivo = compromisso.compromisso
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')

  linkTemporario.href = urlDoArquivo
  linkTemporario.download = `${nomeBaseDoArquivo || 'compromisso'}.ics`
  document.body.appendChild(linkTemporario)
  linkTemporario.click()
  document.body.removeChild(linkTemporario)
  URL.revokeObjectURL(urlDoArquivo)
}

function formatarDataParaExibir(data) {
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

export default function App() {
  const [dadosFormulario, setDadosFormulario] = useState(dadosIniciaisFormulario)
  const [compromissos, setCompromissos] = useState(() => {
    const compromissosSalvos = localStorage.getItem(chaveLocalStorage)
    return compromissosSalvos ? JSON.parse(compromissosSalvos) : []
  })
  const [mensagemErro, setMensagemErro] = useState('')

  useEffect(() => {
    // Sempre que a lista muda, ela fica salva no navegador.
    localStorage.setItem(chaveLocalStorage, JSON.stringify(compromissos))
  }, [compromissos])

  function atualizarCampo(evento) {
    const { name, value } = evento.target

    setDadosFormulario((dadosAtuais) => ({
      ...dadosAtuais,
      [name]: value,
      ...(name === 'tipo' && value === 'ferias' ? { hora: '' } : {}),
      ...(name === 'tipo' && value !== 'ferias' ? { dataFim: '' } : {}),
      ...(name === 'tipo' && (value === 'ferias' || value === 'estudo')
        ? { local: '' }
        : {}),
    }))
  }

  function adicionarAoCalendario(evento) {
    evento.preventDefault()

    const camposObrigatoriosForamPreenchidos =
      dadosFormulario.tipo.trim() !== '' &&
      dadosFormulario.compromisso.trim() !== '' &&
      dadosFormulario.data.trim() !== '' &&
      (dadosFormulario.tipo === 'ferias' || dadosFormulario.hora.trim() !== '') &&
      (dadosFormulario.tipo === 'ferias' ||
        dadosFormulario.tipo === 'estudo' ||
        dadosFormulario.local.trim() !== '')

    if (!camposObrigatoriosForamPreenchidos) {
      setMensagemErro('Preencha todos os campos antes de adicionar ao calendário.')
      return
    }

    if (
      dadosFormulario.tipo === 'ferias' &&
      dadosFormulario.dataFim &&
      dadosFormulario.dataFim < dadosFormulario.data
    ) {
      setMensagemErro('A data de fim não pode ser anterior à data do compromisso.')
      return
    }

    const novoCompromisso = {
      id: crypto.randomUUID(),
      ...dadosFormulario,
    }

    baixarArquivoIcs(novoCompromisso)
    setCompromissos((listaAtual) => [novoCompromisso, ...listaAtual])
    setDadosFormulario(dadosIniciaisFormulario)
    setMensagemErro('')
  }

  function excluirCompromisso(idDoCompromisso) {
    setCompromissos((listaAtual) =>
      listaAtual.filter((compromisso) => compromisso.id !== idDoCompromisso),
    )
  }

  return (
    <main className="pagina">
      <section className="conteudo-principal">
        <div className="cabecalho">
          <p className="etiqueta">Calendário da Apple</p>
          <h1>Cadastrar compromisso</h1>
        </div>

        <form className="formulario" onSubmit={adicionarAoCalendario}>
          <label>
            Tipo do compromisso
            <select
              name="tipo"
              value={dadosFormulario.tipo}
              onChange={atualizarCampo}
            >
              <option value="">Escolha uma opção</option>
              {tiposDeCompromisso.map((tipo) => (
                <option value={tipo.valor} key={tipo.valor}>
                  {tipo.icone} {tipo.nome}
                </option>
              ))}
            </select>
          </label>

          <label>
            Compromisso
            <input
              type="text"
              name="compromisso"
              value={dadosFormulario.compromisso}
              onChange={atualizarCampo}
              placeholder="Ex.: Consulta médica"
            />
          </label>

          <div className="linha-do-formulario">
            <label>
              Data
              <input
                type="date"
                name="data"
                value={dadosFormulario.data}
                onChange={atualizarCampo}
              />
            </label>

            {dadosFormulario.tipo === 'ferias' && (
              <label>
                Data de fim
                <input
                  type="date"
                  name="dataFim"
                  value={dadosFormulario.dataFim}
                  min={dadosFormulario.data}
                  onChange={atualizarCampo}
                />
              </label>
            )}

            {dadosFormulario.tipo !== 'ferias' && (
              <label>
                Hora do compromisso
                <input
                  type="time"
                  name="hora"
                  value={dadosFormulario.hora}
                  onChange={atualizarCampo}
                />
              </label>
            )}
          </div>

          {dadosFormulario.tipo !== 'ferias' && dadosFormulario.tipo !== 'estudo' && (
            <label>
              Local
              <input
                type="text"
                name="local"
                value={dadosFormulario.local}
                onChange={atualizarCampo}
                placeholder="Ex.: Rua das Flores, 123"
              />
            </label>
          )}

          {mensagemErro && <p className="mensagem-erro">{mensagemErro}</p>}

          <button type="submit">Adicionar ao Calendário da Apple</button>
        </form>

        <section className="lista" aria-labelledby="titulo-lista">
          <h2 id="titulo-lista">Compromissos cadastrados</h2>

          {compromissos.length === 0 ? (
            <p className="lista-vazia">Nenhum compromisso cadastrado ainda.</p>
          ) : (
            <div className="itens-da-lista">
              {compromissos.map((compromisso) => (
                <article className="item-compromisso" key={compromisso.id}>
                  <div>
                    {buscarTipoDoCompromisso(compromisso.tipo) && (
                      <span className="tipo-compromisso">
                        {buscarTipoDoCompromisso(compromisso.tipo).icone}{' '}
                        {buscarTipoDoCompromisso(compromisso.tipo).nome}
                      </span>
                    )}
                    <strong>{compromisso.compromisso}</strong>
                    <span>{formatarDataParaExibir(compromisso.data)}</span>
                    {compromisso.tipo === 'ferias' && compromisso.dataFim && (
                      <span>Fim: {formatarDataParaExibir(compromisso.dataFim)}</span>
                    )}
                    {compromisso.tipo !== 'ferias' && <span>{compromisso.hora}</span>}
                    {compromisso.tipo !== 'ferias' && compromisso.tipo !== 'estudo' && (
                      <span>{compromisso.local}</span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="botao-excluir"
                    onClick={() => excluirCompromisso(compromisso.id)}
                  >
                    Excluir
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  )
}
