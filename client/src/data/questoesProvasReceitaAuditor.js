import questoesComplementares from "./questoesComplementaresReceitaAuditor.js";

const provas = {
  fgv2023Manha: {
    banca: "FGV",
    ano: 2023,
    prova: "Receita Federal — Auditor-Fiscal — manhã, tipo 1",
    url: "https://conhecimento.fgv.br/sites/default/files/concursos/cns101-auditor-fiscal-da-receita-federal-do-brasil-afrfbcns101-tipo-1.pdf",
  },
  fgv2023Tarde: {
    banca: "FGV",
    ano: 2023,
    prova: "Receita Federal — Auditor-Fiscal — tarde, tipo 1",
    url: "https://conhecimento.fgv.br/sites/default/files/concursos/cns201-auditor-fiscal-da-receita-federal-do-brasil-afrfbcns201-tipo-1.pdf",
  },
  esaf2009Prova3: {
    banca: "ESAF",
    ano: 2009,
    prova: "Receita Federal — Auditor-Fiscal — prova 3, gabarito 2",
    url: "https://repositorio.enap.gov.br/jspui/bitstream/1/5545/11/prova3-gabarito2.pdf",
  },
};

function questaoDaProva(provaId, numeroOriginal, pagina, dados) {
  const { url, ...prova } = provas[provaId];
  return {
    id: `q_receita_${provaId}_${numeroOriginal}`,
    tipo: "multipla_escolha",
    ...prova,
    provaId,
    numeroOriginal,
    fonte: "Adaptação da prova oficial com gabarito definitivo",
    fonteUrl: `${url}#page=${pagina}`,
    ...dados,
  };
}

const administracaoPublica = "Administração Pública";
const modelosAdministrativos = "Modelos racional-legal, patrimonial, burocrático, bem-estar, regulador e pós-burocrático";
const contabilidade = "Contabilidade Geral e Pública";
const fundamentosContabeis = "Contabilidade: conceito, objeto, objetivos, campo e usuários";
const constitucional = "Direito Constitucional";
const teoriaDoEstado = "Teoria Geral do Estado e poderes do Estado";

function vincularAoEdital(itens, materia, assunto) {
  return itens.map((item) => ({ ...item, materia, assunto, adaptada: true }));
}

export default {
  [administracaoPublica]: [
    questaoDaProva("fgv2023Manha", 50, 12, {
      materia: administracaoPublica,
      assunto: modelosAdministrativos,
      enunciado: "No debate sobre a superação da burocracia tradicional, julgue as proposições pela perspectiva do Novo Serviço Público.\n\nI. A legitimidade democrática e a liderança compartilhada integram os objetivos da gestão pública, que incluem ainda desempenho e eficiência.\nII. A reforma deve ter como eixo o empreendedorismo e o uso de mecanismos de mercado nas decisões coletivas.\nIII. O Estado incentiva a participação cívica e divide com a sociedade a responsabilidade pela produção dos serviços públicos.\n\nQual é a sequência, da primeira à terceira proposição?",
      alternativas: ["V – F – V", "F – V – V", "F – F – V", "V – V – F", "V – F – F"],
      correta: 0,
      explicacao: "A FGV considerou verdadeiras I e III. O Novo Serviço Público valoriza a cidadania, a deliberação e a coprodução. A proposição II descreve a orientação de mercado mais ligada à Nova Gestão Pública.",
    }),
    questaoDaProva("esaf2009Prova3", 42, 12, {
      materia: administracaoPublica,
      assunto: modelosAdministrativos,
      enunciado: "Nas reformas da Administração Pública brasileira, qual afirmação sobre os modelos patrimonial, burocrático e gerencial é incorreta?",
      alternativas: [
        "O gerencialismo se inspirou em teorias contemporâneas de administração e aproveitou instrumentos de gestão empresarial.",
        "Práticas como o nepotismo e as indicações baseadas em fidelidade política mostram a persistência do patrimonialismo.",
        "No núcleo estratégico do Estado, a segurança dos procedimentos justifica a presença de práticas burocráticas.",
        "A principal realização do gerencialismo consistiu em inserir eficiência, eficácia e competitividade no próprio modelo burocrático.",
        "O controle é uma preocupação presente tanto na burocracia quanto na gestão gerencial.",
      ],
      correta: 3,
      explicacao: "A ESAF marcou a alternativa D. O gerencialismo adotou uma lógica voltada a desempenho e resultados. A mudança no objeto do controle ajuda a distinguir a abordagem gerencial da ênfase burocrática nos procedimentos.",
    }),
    questaoDaProva("esaf2009Prova3", 43, 12, {
      materia: administracaoPublica,
      assunto: modelosAdministrativos,
      enunciado: "Qual leitura da evolução da Administração Pública brasileira foi considerada correta pela ESAF na prova de 2009?",
      alternativas: [
        "O Brasil nunca consolidou plenamente uma burocracia pública no sentido estrito do modelo de Weber.",
        "As reformas dos anos 1960 privilegiaram a administração direta e diminuíram a importância da administração indireta.",
        "A gestão gerencial dos anos 1990 buscou consolidar a orientação keynesiana e o Estado de bem-estar.",
        "A reforma gerencial brasileira dos anos 1990 se desenvolveu sem influência das experiências dos Estados Unidos e do Reino Unido.",
        "A reforma dos anos 1930 se orientou por participação popular, controle social e prestação de contas.",
      ],
      correta: 0,
      explicacao: "A ESAF marcou a alternativa A, que adota como referência o tipo ideal weberiano. A presença de práticas burocráticas na administração brasileira é compatível com a coexistência de práticas patrimonialistas e gerenciais.",
    }),
    ...vincularAoEdital(questoesComplementares.admin, administracaoPublica, modelosAdministrativos),
  ],
  [contabilidade]: [
    questaoDaProva("esaf2009Prova3", 1, 2, {
      materia: contabilidade,
      assunto: fundamentosContabeis,
      enunciado: "Questão histórica. Considere a redação original da Resolução CFC nº 750/1993, conforme cobrada no concurso de 2009. Qual afirmação sobre o patrimônio e os princípios contábeis é falsa nesse contexto?",
      alternativas: [
        "O princípio da entidade reconhecia a autonomia do patrimônio, mas dispensava a sua distinção dos demais patrimônios.",
        "Na concepção adotada pela norma, a Contabilidade é uma ciência social cujo objeto é o patrimônio das entidades.",
        "A relação original de princípios contemplava entidade, continuidade, oportunidade, registro pelo valor original, atualização monetária, competência e prudência.",
        "A agregação de patrimônios autônomos representa uma unidade econômico-contábil e não cria, por si só, uma nova entidade.",
        "A observância dos princípios era obrigatória no exercício profissional e fundamentava a legitimidade das normas contábeis.",
      ],
      correta: 0,
      explicacao: "A ESAF marcou a alternativa A. O princípio da entidade exigia distinguir o patrimônio da entidade dos demais, inclusive do patrimônio dos sócios. Para a revisão conceitual, guarde que o patrimônio é o objeto da Contabilidade. A lista de princípios reflete a norma histórica cobrada em 2009.",
    }),
    ...vincularAoEdital(questoesComplementares.contabil, contabilidade, fundamentosContabeis),
  ],
  [constitucional]: [
    questaoDaProva("fgv2023Tarde", 10, 5, {
      materia: constitucional,
      assunto: teoriaDoEstado,
      enunciado: "Uma emenda à Constituição estadual estabeleceu três mecanismos de fiscalização do Executivo pela Assembleia Legislativa.\n\nI. Exigir aval prévio da Assembleia para que o Executivo firme convênios.\nII. Julgar, no Legislativo, recurso hierárquico contra a negativa de licença ambiental pelo Executivo.\nIII. Sustar regulamentos do Executivo que contrariem a lei, sem depender de decisão judicial anterior.\n\nQuais medidas desrespeitam a Constituição Federal?",
      alternativas: ["Apenas II e III.", "Apenas I e II.", "Apenas III.", "Apenas I.", "I, II e III."],
      correta: 1,
      explicacao: "O gabarito da FGV aponta I e II. A aprovação geral de convênios e a revisão hierárquica de decisões administrativas interferem nas atribuições do Executivo. A sustação de atos normativos que excedam o poder regulamentar é compatível com o art. 49, V, da Constituição.",
    }),
    questaoDaProva("esaf2009Prova3", 49, 13, {
      materia: constitucional,
      assunto: teoriaDoEstado,
      enunciado: "Na esfera federal, a quem cabe o controle externo da Administração Pública?",
      alternativas: [
        "À Câmara dos Deputados, isoladamente.",
        "Ao Congresso Nacional, auxiliado pelo Tribunal de Contas da União.",
        "Ao Tribunal de Contas da União, isoladamente.",
        "Ao Senado Federal, isoladamente.",
        "Ao Tribunal de Contas da União, auxiliado pelos órgãos de controle interno de cada Poder.",
      ],
      correta: 1,
      explicacao: "A ESAF marcou a alternativa B. O art. 71 da Constituição atribui a titularidade do controle externo ao Congresso Nacional, com auxílio do Tribunal de Contas da União.",
    }),
    ...vincularAoEdital(questoesComplementares.constitucional, constitucional, teoriaDoEstado),
  ],
};
