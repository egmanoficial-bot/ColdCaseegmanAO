import { CaseGameConfig } from '../types/game';
import { ColdCaseItem } from '../types/case';

export const DEFAULT_MASCOT_IMAGE_URL = '/assets/aistudio/98ea1f95-2ca5-4523-a37f-ebc1248ad91d_cd1aaaf5.png';
export const DEFAULT_MASCOT_OBJECT_POSITION = '50% 15%';

const BASE_IMG_DIR = '/assets/cases/pagina-virada';

/**
 * Checks strictly whether a ColdCaseItem corresponds to "A Página Virada" (CASO 000B).
 * Ensures the interactive game is enabled ONLY on this case unless the admin explicitly
 * enables another case game in Firestore.
 */
export function isPaginaViradaCase(caseItem: Pick<ColdCaseItem, 'id' | 'caseNumber' | 'title'>): boolean {
  const num = (caseItem.caseNumber || '').toUpperCase().replace(/\s+/g, '');
  const titleNorm = (caseItem.title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return num.includes('000B') || titleNorm.includes('pagina virada');
}

export function createPaginaViradaDefaultGame(caseId: string): CaseGameConfig {
  return {
    caseId,
    enabled: true,
    caseNumber: 'CASO Nº 000B',
    caseTitle: 'A Página Virada',
    mascotImageUrl: DEFAULT_MASCOT_IMAGE_URL,
    mascotObjectPosition: DEFAULT_MASCOT_OBJECT_POSITION,
    mascotName: 'Inspetor-Chefe',
    mascotTitle: 'Divisão de Homicídios · Ravensberg',
    estimatedDurationLabel: '60 a 120 min · Sem cronómetro',
    lineupImageUrl: `${BASE_IMG_DIR}/suspeitos_a_e.jpg`,
    steps: [
      {
        id: 'pv-step-01-memo',
        order: 0,
        kind: 'cover_memo',
        docCode: 'MEMO · 000B',
        title: 'Memorando ao Detetive Responsável',
        subtitle: 'Homicídio qualificado — Livraria "O Bandoleiro" · Ravensberg, 14 de junho de 2025',
        paperStyle: 'cream',
        mascotSpeech:
          'Boa noite, colega. Puxe uma cadeira. O Caso 000B caiu na minha mesa depois de a equipa local esgotar todas as linhas óbvias. Entrego-lhe agora a pasta original — sem informantes externos. Tudo o que precisa para fechar este homicídio está aqui dentro.',
        mascotNote:
          'Regra de ouro: todo suspeito mente sobre alguma coisa. Cabe-lhe distinguir a mentira do assassino das mentiras de quem apenas tem vergonha ou medo.',
        bodyParagraphs: [
          'Parabéns pela nomeação. O Caso 000B chegou à sua mesa porque a equipa local esgotou as linhas óbvias. Todo o material original — laudos, fotografias, recortes de imprensa, entrevistas e intercetações — está reunido nas próximas etapas.',
          'Leia cada documento pela ordem apresentada. O Envelope Selado final (Doc. A10) permanecerá lacrado até que registe as suas deduções no Doc. A9.',
          'Em dupla, um lê em voz alta enquanto o outro aponta contradições no Caderno de Notas. Sozinho, compare três colunas: o que cada suspeito disse, o que os documentos provam e o que falta explicar.'
        ],
        metaRows: [
          { label: 'De', value: 'Superintendência da Polícia Judiciária de Ravensberg' },
          { label: 'Para', value: 'Detetive Titular (Você)' },
          { label: 'Local', value: 'Livraria "O Bandoleiro", Rua dos Césticos, 17' },
          { label: 'Data do Crime', value: '14 de junho de 2025' },
          { label: 'Duração', value: '60 a 120 min · Sem cronómetro' }
        ],
        images: [
          {
            id: 'pv-img-capa',
            url: `${BASE_IMG_DIR}/capa_pasta_000b.jpg`,
            label: 'Pasta Confidencial 000B',
            caption: 'Arquivo original da Divisão de Homicídios — "A Página Virada".'
          }
        ],
        footerNote:
          'Todos os nomes, lugares, documentos e fotografias deste arquivo são inteiramente fictícios, produzidos para fins de entretenimento investigativo.'
      },
      {
        id: 'pv-step-02-a1',
        order: 1,
        kind: 'timeline',
        docCode: 'DOC. A1',
        title: 'Relato Inicial da Ocorrência',
        subtitle: 'Linha do tempo reconstruída — 14/06/2025',
        paperStyle: 'cream',
        mascotSpeech:
          'Comecemos pelo básico: às 22h03 chegou a chamada do vigia noturno Felipe Arruda. Luz acesa fora de hora, porta da frente destrancada e o proprietário morto junto à prensa de ferro. Preste muita atenção à nota da unidade no fundo da página — há uma porta que nenhuma câmara vê.',
        mascotNote: 'Repare bem na janela da chuva: entre 21h05 e 21h12.',
        bodyParagraphs: [
          'Às 22h03, a central recebeu a chamada de Felipe Arruda, 38 anos, vigia noturno da praça. Durante a ronda verificou que a luz interior da livraria permanecia acesa "fora do horário habitual" e que a porta da frente estava destrancada.',
          'Ao entrar, encontrou o proprietário, Marcos Aurélio Fontes, 54 anos, caído no corredor central, próximo à grande prensa-livros de ferro fundido, já sem sinais de vida. Arruda não tocou em nada, retirou-se e aguardou as autoridades.',
          'O corpo foi examinado às 22h31 pela primeira equipa. Não havia indícios de roubo: caixa registadora intacta (€ 312,00) e vitrine de mapas intacta.'
        ],
        metaRows: [
          { label: 'Data / Hora', value: '14/06/2025 · Chamada às 22h03' },
          { label: 'Local', value: 'Livraria "O Bandoleiro", Rua dos Césticos, 17 — Bairro do Mosteiro' },
          { label: 'Comunicante', value: 'Felipe Arruda, 38 anos (vigia noturno da praça)' },
          { label: 'Indícios de Roubo', value: 'Nenhum (caixa com € 312,00 intacta)' }
        ],
        timeline: [
          { time: '20h52', event: 'Marcos fecha a porta da frente ao público ("cartaz de encerrado"); costuma ficar a arrumar até tarde.', source: 'Rotina / D. Fontes' },
          { time: '20h58', event: 'Jovem de mochila entra pela porta da frente (fotografia CAM 03, Doc. A7-b).', source: 'Câmara CAM 03' },
          { time: '21h05', event: 'Vizinho do 2.º andar ouve uma voz masculina jovem, tom elevado, discussão sobre "dinheiro".', source: 'Entrevista 05' },
          { time: '21h10', event: 'O mesmo jovem sai caminhando depressa pela porta da frente.', source: 'Câmara CAM 03' },
          { time: '21h05–21h12', event: 'Começa a chover (precipitação confirmada pelo instituto meteorológico).', source: 'INMET / Ravensberg', highlight: true },
          { time: '21h20', event: 'Vizinho ouve uma voz feminina, contida, no sentido da entrada dos fundos.', source: 'Entrevista 05', highlight: true },
          { time: '21h25', event: '"Ruído metálico pesado" — único ruído seco — seguido de silêncio.', source: 'Entrevista 05', highlight: true },
          { time: '21h40–21h47', event: 'Homem de casaco preto entra e sai pela porta da frente, de chapéu e bengala (Doc. A7-a).', source: 'Câmara CAM 03', highlight: true },
          { time: '21h52', event: 'Felipe Arruda inicia a ronda da praça; nota a luz acesa mas presume atraso normal.', source: 'Entrevista 01' },
          { time: '22h03', event: 'Chamada para a polícia.', source: 'Central 112' }
        ],
        images: [],
        footerNote:
          'Nota da unidade: entre 20h58 e 21h10 a porta da frente só aparece uma vez aberta na câmara; quem usa a entrada dos fundos (beco do Sino) não é registado por nenhuma câmara.'
      },
      {
        id: 'pv-step-03-victim',
        order: 2,
        kind: 'victim',
        docCode: 'DOC. A2 · VÍTIMA',
        title: 'Perfil da Vítima — Marcos Aurélio Fontes',
        subtitle: 'Proprietário da livraria antiquária "O Bandoleiro"',
        paperStyle: 'cream',
        mascotSpeech:
          'Este é Marcos Aurélio Fontes. Um homem respeitado pela cidade, mas difícil nos negócios. Repare nos três fios soltos da vida dele: uma sociedade tensa, um colecionador irritado e um seguro recém-renovado. Não se deixe levar pelo primeiro brilho.',
        bodyParagraphs: [
          'Conhecido na cidade por nunca recusar um cliente a livro antigo nem um café a quem quisesse falar de tipografia. Geriu a livraria fundada pelo pai em 1968 com rigor quase obstinado.',
          'Tinha fama de complicado nos negócios: nos últimos meses discutia o futuro da loja com a sócia e recebia, segundo o círculo íntimo, "duas visitas desagradáveis" de um colecionador.',
          'Não usava segurança privada, não tinha dívidas pessoais conhecidas e tinha acabado de renovar o seguro da loja e a apólice de vida.'
        ],
        metaRows: [
          { label: 'Nome Completo', value: 'Marcos Aurélio Fontes' },
          { label: 'Nascimento / Idade', value: '02/03/1971 (54 anos) · Ravensberg' },
          { label: 'Ocupação', value: 'Proprietário da livraria antiquária "O Bandoleiro"' },
          { label: 'Estado Civil', value: 'Casado com Beatriz Fontes (2.º casamento)' },
          { label: 'Filho', value: 'Caio Fontes, 28 anos (1.º casamento)' }
        ],
        images: [
          {
            id: 'pv-img-vitima',
            url: `${BASE_IMG_DIR}/vitima_marcos_fontes.jpg`,
            label: 'M. A. Fontes — foto de família, 2024',
            caption: 'Marcos Aurélio Fontes, 54 anos, fotografado no interior da livraria.',
            objectPosition: '50% 25%'
          }
        ]
      },
      {
        id: 'pv-step-04-scene',
        order: 3,
        kind: 'crime_scene',
        docCode: 'DOC. A2 · LOCAL',
        title: 'Registo Fotográfico da Cena do Crime',
        subtitle: 'Álbum pericial — foto 04 (14/06/2025, 22h58)',
        paperStyle: 'dark',
        mascotSpeech:
          'Observe esta fotografia com calma. Clique nela para ampliar. Veja o marcador 1 junto à prensa tombada e o marcador 2 no soalho. Nenhum objeto de valor foi levado. Isto não cheira a assalto — cheira a execução planeada ou oportunidade fria.',
        bodyParagraphs: [
          'Interior da livraria "O Bandoleiro" à chegada da equipa pericial, às 22h58 de 14 de junho de 2025.',
          'Marcador 1: prensa-livros de ferro deslocada do seu trilho. Marcador 2: ocorrência no soalho sob pilha de livros tombados.',
          'Nenhum objeto de valor retirado. Caixa registadora e vitrine de mapas intactas.'
        ],
        images: [
          {
            id: 'pv-img-cena',
            url: `${BASE_IMG_DIR}/cena_crime_livraria.jpg`,
            label: 'Álbum Pericial — Foto 04',
            caption: 'Corredor central da livraria: Marcador 1 (prensa deslocada) e Marcador 2 (mancha e vestígios no soalho).'
          }
        ]
      },
      {
        id: 'pv-step-05-suspects',
        order: 4,
        kind: 'suspects',
        docCode: 'DOC. A3',
        title: 'Dossiês dos 5 Suspeitos & Mapa das Mentiras',
        subtitle: 'Quadro de identificação (A a E) e primeiras inconsistências',
        paperStyle: 'dark',
        mascotSpeech:
          'Aqui estão os cinco rostos que nos interessam. Selecione cada ficha para ler o motivo aparente e o álibi. E grave isto na memória: duas das mentiras no quadro abaixo pertencem a pessoas que NÃO mataram.',
        mascotNote: 'Clique nos cartões A, B, C, D e E para inspecionar cada dossiê.',
        bodyParagraphs: [
          'Quadro de identificação reproduzido do arquivo da Polícia Judiciária de Ravensberg. Abaixo segue o resumo individual dos cinco ocupantes de interesse e o mapa comparativo das primeiras declarações.'
        ],
        images: [
          {
            id: 'pv-img-lineup',
            url: `${BASE_IMG_DIR}/suspeitos_a_e.jpg`,
            label: 'Quadro de Identificação (A a E)',
            caption: 'Retratos de arquivo em escala: A (Beatriz), B (Caio), C (Daniele), D (Ernesto), E (Felipe).'
          }
        ],
        footerNote:
          'Nota metodológica: este quadro não é a solução. É apenas o que consta nesta fase. Duas das mentiras registadas são de pessoas inocentes.'
      },
      {
        id: 'pv-step-06-autopsy',
        order: 5,
        kind: 'autopsy',
        docCode: 'DOC. A4',
        title: 'Laudo de Autópsia — Medicina Legal',
        subtitle: 'Serviço de Patologia Forense · LAUDO Nº 2025/000B-M',
        paperStyle: 'cream',
        mascotSpeech:
          'A Dra. Voss raramente se engana. Leia a conclusão dela duas vezes: golpe único, precisão cirúrgica e zero sinais de defesa. O Marcos estava de costas — confiou na pessoa que estava atrás dele. Agora risca quem não teria essa confiança.',
        bodyParagraphs: [
          'Exame necroscópico realizado em 16/06/2025 sobre o corpo de Marcos Aurélio Fontes, masc., 54 anos. Data do óbito comunicada: 14/06/2025, ± 22h03. Legista: Dra. H. Voss, patóloga-chefe.'
        ],
        sections: [
          {
            heading: 'I — Causa da Morte',
            content:
              'Trauma cranioencefálico contuso por impacto de objeto pesado, contuso, de bordo retilíneo e superfície metálica com pátina oxidada — compatível com a base da prensa-livros de ferro fundido da própria livraria (amostras de aderência colhidas e confrontadas: correspondência de composição da liga e de resíduo de tinta tipográfica antiga).'
          },
          {
            heading: 'II — Hora Provável do Óbito',
            content:
              'Pela dupla fórmula (rigidez + temperatura central) e pelo conteúdo gástrico (chá de ervas e uma fatia de bolo, ingestão compatível com as 20h30–20h45), a morte ocorreu entre as 21h15 e as 21h50. Concordância de três critérios: elevada.'
          },
          {
            heading: 'III — Lesões e Circunstâncias',
            content:
              '• Lesão única, de precisão e de dimensão restrita — compatível com corpo já prostrado ou momentaneamente voltado no momento do impacto; sem lesões de defesa nas mãos e antebraços.\n• Nenhum sinal de luta generalizada; unhas limpas; sem fibras de terceiros sob as unhas.\n• Não há lesões sexuais nem ferimentos por arma branca.\n• Microaspirantes de tinta tipográfica e pó de papel no punho direito — coerente com atividade rotineira na loja.'
          },
          {
            heading: 'IV — Toxicologia',
            content:
              'Alcoolemia nula. Benzodiazepinas: negativo. Cafeína em dose fisiológica. Nada que deponha para preparação química prévia.'
          },
          {
            heading: 'V — Conclusão da Legista',
            content:
              '"O quadro é de um golpe único, aplicado por pessoa que não temia encontrar resistência — a vítima não se defendeu nem tentou fugir. A posição das lesões é mais compatível com a vítima de costas voltada, dobrada sobre a bancada de trabalho ou junto à prensa. Trata-se de alguém a quem a vítima virou as costas com naturalidade."'
          }
        ],
        images: [],
        footerNote: 'Assinado: Dra. H. Voss, 16/06/2025 — Instituto de Medicina Legal de Ravensberg'
      },
      {
        id: 'pv-step-07-forensics',
        order: 6,
        kind: 'forensics',
        docCode: 'DOC. A5',
        title: 'Laudo Pericial do Local & Relatório Psicológico',
        subtitle: 'Pontos 1 a 6, vestígios materiais e perfil da Dra. I. Serrão',
        paperStyle: 'cream',
        mascotSpeech:
          'Chegámos à parte que separa amadores de detetives. Veja as duas fotografias: a bota n.º 43 tem halo de água de chuva — feita DEPOIS das 21h12. E o bilhete rasgado? Olhe para a letra e para a impressão palmar encontrada nele. Não se distraia com o que o papel diz — pense em quem o escreveu.',
        bodyParagraphs: [
          'Relatório técnico da cena do crime compilado com o parecer psicológico forense da Dra. I. Serrão.'
        ],
        sections: [
          {
            heading: '1. Porta da frente',
            content: 'Destrancada por dentro; fechadura sem violência. Aberta por quem tinha a chave ou por quem saía.'
          },
          {
            heading: '2. Porta dos fundos (beco do Sino)',
            content: 'Encontrada entreaberta, sem violências na fechadura. Óleo de fechadura fresco — aberta com chave própria nos minutos finais.'
          },
          {
            heading: '3. Prensa-livros (Marcador 1)',
            content: 'Deslocada 34 cm do seu trilho; o travão de fixação estava solto desde antes (oxidado, sem marcas recentes) — quem a usou não precisou de força invulgar, precisava de saber operá-la.'
          },
          {
            heading: '4. Ocorrência no soalho (Marcador 2)',
            content: 'Hemorragia compatível com a lesão descrita no IML; contorno parcial de sola de bota de trabalho, n.º 43, marca "Adler", padrão de corte transversal; halo de água de chuva na sua orla externa → impressão feita após as 21h12.'
          },
          {
            heading: '5. Bilhete rasgado (Marcador 3)',
            content: 'Papel de bloco comum da loja; tinta azul; letra de mulher, inclinada: "encontro às 22h — deixo a porta dos fundos aberta — não conte a ninguém". Fragmento com impressão palmar parcial de C. Duarte, Daniele (afixada ao laudo dactiloscópico).'
          },
          {
            heading: '6. Caderno de contabilidade da vítima',
            content: 'Não localizado. As buscas nas outras dependências prosseguem.'
          },
          {
            heading: 'Relatório Psicológico (Dra. I. Serrão)',
            content:
              'Perfil de autor provável: organizado, com conhecimento do interior e dos hábitos da vítima; planeamento mínimo mas eficiente (horário de encerrado, porta dos fundos, ausência de testemunhas no beco). O golpe único e a ausência total de lesões de defesa apontam para alguém cuja presença não disparou qualquer alarme. A opção por instrumento pesado do próprio local e a ausência de roubo afastam autor oportunista externo. Não é possível excluir autor do sexo feminino; a letra do bilhete e a localização silenciosa dos fundos são compatíveis.'
          }
        ],
        images: [
          {
            id: 'pv-img-pegada',
            url: `${BASE_IMG_DIR}/evidencia_pegada_bota43.jpg`,
            label: 'Foto Pericial 07 — Marcador 2',
            caption: 'Molde no solo junto ao beco com escala métrica: sola de bota n.º 43, marca "Adler", halo de chuva pós-21h12.'
          },
          {
            id: 'pv-img-bilhete',
            url: `${BASE_IMG_DIR}/evidencia_bilhete_rasgado.jpg`,
            label: 'Foto Pericial 11 — Marcador 3',
            caption: 'Bilhete rasgado com letra feminina e impressão palmar parcial de Daniele Duarte (e chave antiga).'
          }
        ]
      },
      {
        id: 'pv-step-08-press',
        order: 7,
        kind: 'press',
        docCode: 'DOC. A6',
        title: 'Recortes de Imprensa — O Correio de Ravensberg',
        subtitle: 'Cobertura mediática e ângulos explorados (15/06, 17/06 e 21/06)',
        paperStyle: 'cream',
        mascotSpeech:
          'Os jornais adoram um vilão fácil. Veja como apontaram logo para o colecionador, para o filho e para a "crise na sociedade" — e nenhum repórter se deu ao trabalho de olhar para o beco nas traseiras da loja.',
        bodyParagraphs: [
          '"O Correio de Ravensberg", edição de 15/06/2025 — manchete de capa (arquivo visual abaixo).',
          'As edições seguintes do dossier em anexo registam:\n• 17/06/2025: "SÓCIA DA LIVRARIA SUSPENDE ATIVIDADE \'POR LUTO\'"\n• 21/06/2025: "COLECIONADOR OFERECE RECOMPENSA DE € 10.000 POR INFORMAÇÕES"'
        ],
        images: [
          {
            id: 'pv-img-jornal',
            url: `${BASE_IMG_DIR}/recorte_jornal_ravensberg.jpg`,
            label: 'O Correio de Ravensberg',
            caption: 'Recorte de arquivo ilustrativo da repercussão local sobre o crime na livraria.'
          }
        ],
        footerNote:
          'Nota da unidade: a imprensa local destacou três ângulos: o colecionador estrangeiro, o filho deserdado e "a crise na sociedade da livraria". Nenhum jornalista olhou para a porta dos fundos.'
      },
      {
        id: 'pv-step-09-cctv',
        order: 8,
        kind: 'cctv',
        docCode: 'DOC. A7',
        title: 'Videovigilância — Câmara CAM 03',
        subtitle: 'Praça do Mosteiro · 14 de junho de 2025',
        paperStyle: 'cctv',
        mascotSpeech:
          'Estas duas imagens da CAM 03 enganaram metade da esquadra. Caio entra às 20:58 e sai às 21:10 — ANTES da janela da morte. Já Ernesto sai às 21:47… mas a câmara falhou onze minutos entre 21h33 e 21h44. E não esqueça: o beco do Sino está completamente às escuras para a câmara.',
        bodyParagraphs: [
          'Leitura técnica da unidade de imagem: o registo A7-b (20:58:33) mostra a entrada do sujeito B (Caio Fontes); a saída (21:10:04) segue no suporte original.',
          'O registo A7-a (21:47:12) mostra a saída do sujeito D (Ernesto Leal); não existe registo da sua entrada — a câmara sofreu 11 minutos de falha intermitente entre as 21h33 e as 21h44 (avaria registada no diário da empresa). Não existe cobertura de imagem sobre o beco do Sino.'
        ],
        images: [
          {
            id: 'pv-img-cctv-b',
            url: `${BASE_IMG_DIR}/cctv_cam03_entrada_2058.jpg`,
            label: 'A7-b · 14/06/2025 · 20:58:33',
            caption: 'Sujeito jovem com mochila (B — Caio Fontes) entra pela porta da frente.'
          },
          {
            id: 'pv-img-cctv-a',
            url: `${BASE_IMG_DIR}/cctv_cam03_saida_2147.jpg`,
            label: 'A7-a · 14/06/2025 · 21:47:12',
            caption: 'Homem de casaco comprido e bengala (D — Ernesto Leal) sai pela porta da frente.'
          }
        ],
        footerNote:
          'Nota: entre 21h15 e 21h50 — a janela forense da morte — duas pessoas estiveram ou entraram na loja: uma pela frente (D, entrada não registada) e, ao que tudo indica, outra pela porta dos fundos.'
      },
      {
        id: 'pv-step-10-interviews',
        order: 9,
        kind: 'interviews',
        docCode: 'DOC. A8',
        title: 'Entrevistas Formais & Antenas Móveis',
        subtitle: 'Extratos dos depoimentos 01 a 06 + registo técnico de localização',
        paperStyle: 'cream',
        mascotSpeech:
          'Antes de abrir o envelope das deduções, ouça com atenção as seis vozes desta noite — e depois leia o anexo técnico das antenas móveis no fundo. Há uma só frase ali que derruba um álibi inteiro em segundos.',
        mascotNote: 'Compare o que Daniele disse na Entrevista 04 com a antena 7 no anexo técnico.',
        bodyParagraphs: [
          'Extratos literais das entrevistas conduzidas pela Polícia Judiciária de Ravensberg.'
        ],
        interviews: [
          {
            id: 'int-01',
            number: '01',
            name: 'Felipe Arruda',
            role: 'Vigia noturno da praça',
            transcript:
              '"Faço a ronda sempre no mesmo sentido. Às 21h48 marquei o ponto do lado norte. Às 22h vi a luz acesa e a porta destrancada... entrei só até ao tapete, gritei, não houve resposta, e chamei vocês. Eu não devia nem ter posto os pés lá dentro, eu sei."'
          },
          {
            id: 'int-02',
            number: '02',
            name: 'Beatriz Fontes',
            role: 'Esposa da vítima',
            transcript:
              '"Jantei cedo, subi a ler. O Marco chegava sempre depois das onze da noite, era a nossa rotina. Sim, estávamos distantes. Não, eu não ia descer à livraria a essa hora, ele não gostava que eu visse as contas da loja. ...Quem é que vai entrar numa loja fechada às dez da noite?"'
          },
          {
            id: 'int-03',
            number: '03',
            name: 'Caio Fontes',
            role: 'Filho da vítima',
            transcript:
              '"Naquela noite? Eu estava em casa. ...Está bem. Fui lá. Fui pedir dinheiro outra vez, deu tudo errado, gritei, saí. Eu não toquei nele, senhor agente. Eu juro que ia resolver aquilo com ele no domingo."'
          },
          {
            id: 'int-04',
            number: '04',
            name: 'Daniele Duarte',
            role: 'Sócia-gerente da livraria',
            transcript:
              '"Saí às oito, como sempre, fechei a frente e fui para casa. A conta que o senhor procura? O Marco tinha a teimosia de escrever tudo num caderno, eu nunca o vi. E esse bilhete... um bilhete daqueles a loja tinha centenas. ...A porta dos fundos aberta? Isso nunca esteve no meu relato porque eu não sei nada sobre isso."',
            highlight: true
          },
          {
            id: 'int-05',
            number: '05',
            name: 'Gustavo Lindt',
            role: 'Vizinho do 2.º andar',
            transcript:
              '"Umas vinte e uma e cinco, um jovem a gritar por dinheiro, palavra por palavra. Depois, umas vinte e uma e vinte, uma mulher — passos baixos, do lado do beco. E à uma e vinte e cinco, um estrondo de ferro, seco, e mais nada. Eu estava com os fones no filme, se não tivesse parado para a pipoca ouvia mais."',
            highlight: true
          },
          {
            id: 'int-06',
            number: '06',
            name: 'Ernesto Leal',
            role: 'Colecionador de primeiras edições',
            transcript:
              '"Fui deixar uma carta na caixa do correio. A loja estava escura, não entrei. ...O senhor disse que a câmara me mostra a sair às 21h47? Então a minha memória falhou onze minutos, senhor agente, e a caixa do correio está em frente à porta. Chama-se a isso uma noite má de um homem de 60 anos."'
          }
        ],
        images: [],
        footerNote:
          'REGISTOS DE ANTENA MÓVEL (anexo técnico): B. Fontes — em casa · C. Fontes — deslocamento casa → praça → casa · C. Duarte — antena 7 (praça) até 21h58, depois antena 3 (casa) · E. Leal — antena 7 a partir das 21h38 · F. Arruda — ponto eletrónico. C. Duarte declara não ter saído de casa depois das 20h; o seu telemóvel permaneceu na praça até às 21h58.'
      },
      {
        id: 'pv-step-11-quiz',
        order: 10,
        kind: 'quiz',
        docCode: 'DOC. A9 · LACRADO',
        title: 'Envelope Selado — Parte 1: As Suas Deduções',
        subtitle: 'Abrir apenas quando tiver um nome, um motivo e uma sequência',
        paperStyle: 'sealed',
        mascotSpeech:
          'Chegou a hora da verdade. Antes de quebrar o selo de cera 000B, comprometa-se com as seis perguntas oficiais do relatório. Pode rever qualquer pista já aberta no botão "Dossiê" lá em cima. Quando estiver seguro, assine a sua acusação.',
        bodyParagraphs: [
          'Responda às seis perguntas oficiais de encerramento do caso. Assim que confirmar as suas escolhas, a pontuação oficial (0 a 6) será calculada e o Envelope Selado A10 será aberto.'
        ],
        images: [
          {
            id: 'pv-img-envelope',
            url: `${BASE_IMG_DIR}/envelope_selado_000b.jpg`,
            label: 'Envelope Selado — 000B',
            caption: 'Abrir apenas no final — o único documento que só se abre uma vez na investigação.'
          }
        ]
      },
      {
        id: 'pv-step-12-solution',
        order: 11,
        kind: 'solution',
        docCode: 'DOC. A10 · SOLUÇÃO',
        title: 'Envelope Selado — Solução Oficial',
        subtitle: 'Encerramento do Processo Nº 000B',
        paperStyle: 'sealed',
        mascotSpeech:
          'O selo está quebrado. A verdade nem sempre entra pela porta da frente onde a câmara está apontada — às vezes entra silenciosa pelo beco, com uma chave própria e um caderno debaixo do braço. Eis o encerramento oficial.',
        bodyParagraphs: [],
        images: [
          {
            id: 'pv-img-envelope-sol',
            url: `${BASE_IMG_DIR}/envelope_selado_000b.jpg`,
            label: 'Selo 000B Quebrado',
            caption: 'Dossiê oficialmente encerrado pela Divisão de Homicídios de Ravensberg.'
          }
        ]
      }
    ],
    suspects: [
      {
        id: 'susp-a',
        code: 'A',
        name: 'Beatriz Fontes',
        ageLabel: '50 anos',
        role: 'A esposa',
        description:
          'Professora de piano, casada com a vítima há 11 anos (2.º casamento de ambos). Elegante, medida, responde em frases curtas.',
        apparentMotive:
          'O casal renovou em janeiro apólice de seguro de vida de € 250.000 com mutualidade total; os irmãos da vítima diziam que o casamento "passava por fase fria".',
        alibi: 'Diz que entre 20h e 23h esteve em casa, só, a ler; nenhuma testemunha a confirma.',
        lieClaim: '"Estive em casa a ler."',
        documentFact: 'Sem testemunhas; telefone em casa (antena 3). Nada a contradiz — nem a confirma.',
        photoUrl: `${BASE_IMG_DIR}/suspeito_a_beatriz.jpg`,
        lineupIndex: 0
      },
      {
        id: 'susp-b',
        code: 'B',
        name: 'Caio Fontes',
        ageLabel: '28 anos',
        role: 'O filho',
        description:
          'Filho do 1.º casamento da vítima, auditivo trainee, mora a 20 minutos a pé da livraria. O jovem da mochila da câmara é-lhe consistentemente semelhante.',
        apparentMotive:
          'Dívidas de jogo online (~€ 18.000, comprovadas por extratos); o pai tinha-lhe retirado da herança após uma discussão em 2023 e recusava-lhe dinheiro desde então.',
        alibi: 'À primeira entrevista negou ter posto os pés na livraria naquela noite.',
        lieClaim: '"Não estive na livraria nessa noite."',
        documentFact: 'Câmara CAM 03: entra 20h58, sai 21h10. Um jovem que discute dinheiro com o pai.',
        photoUrl: `${BASE_IMG_DIR}/suspeito_b_caio.jpg`,
        lineupIndex: 1
      },
      {
        id: 'susp-c',
        code: 'C',
        name: 'Daniele Duarte',
        ageLabel: '45 anos',
        role: 'A sócia',
        description:
          'Sócia-gerente da livraria há 6 anos, ruiva, engraçada, adorada pelos clientes. Tem as chaves de ambas as portas (frente e fundos) e conhece o interior ao milímetro — incluindo o peso e o travão da grande prensa-livros.',
        apparentMotive:
          'Nos últimos meses, a contabilidade da loja apresenta furos que Marcos anotava à mão num caderno (o caderno desapareceu). Um comprador de Frankfurt dizia-se pronto a comprar o prédio e o fundo de comércio.',
        alibi: 'Declara que saiu da loja às 20h e foi direta para casa.',
        lieClaim: '"Saí da loja às 20h e fui direta para casa."',
        documentFact: 'Vizinho ouviu voz feminina junto aos fundos às 21h20; digital palmar dela no bilhete; antena 7 (praça) até 21h58.',
        photoUrl: `${BASE_IMG_DIR}/suspeito_c_daniele.jpg`,
        lineupIndex: 2
      },
      {
        id: 'susp-d',
        code: 'D',
        name: 'Ernesto Leal',
        ageLabel: '~60 anos',
        role: 'O colecionador',
        description:
          'Colecionador de primeiras edições, alto, magro, cabelo prateado, usa chapéu, bengala e casaco preto comprido mesmo no verão.',
        apparentMotive:
          'Em março, um raro "Céstico de 1911" comprado a "O Bandoleiro" revelou-se uma falsificação competente. Leal exigiu dinheiro de volta e "garantias"; a troca de cartas subiu de tom durante o ano.',
        alibi: 'Diz que passou pela livraria "depois da hora do jantar" para deixar uma carta, encontrou-a escura e seguiu para casa.',
        lieClaim: '"A loja estava escura; não entrei."',
        documentFact: 'Câmara CAM 03: sai às 21h47 (entrada na falha 21h33–21h44). Calçado 43, compatível com o molde.',
        photoUrl: `${BASE_IMG_DIR}/suspeito_d_ernesto.jpg`,
        lineupIndex: 3
      },
      {
        id: 'susp-e',
        code: 'E',
        name: 'Felipe Arruda',
        ageLabel: '38 anos',
        role: 'O vigia',
        description:
          'Vigilante da praça do Mosteiro há 9 anos; robusto, calçado 41, é ele quem comunica o corpo.',
        apparentMotive:
          'Foi contratado nos últimos tempos a fazer rondas mais curtas por decisão da gerência (Daniele assinou o memorando); a vítima, descobrindo isso, ameaçou cancelar o contrato da praça.',
        alibi: 'Ronda registada no ponto eletrónico de 21h48 (lado norte da praça) e de 22h01 (kiosco).',
        lieClaim: '"Fiz a ronda normal."',
        documentFact: 'Ponto eletrónico confirma; calçado 41 (não corresponde ao molde 43); sem mentiras detetadas.',
        photoUrl: `${BASE_IMG_DIR}/suspeito_e_felipe.jpg`,
        lineupIndex: 4
      }
    ],
    questions: [
      {
        id: 'q1',
        number: 1,
        question: 'Quem matou Marcos Aurélio Fontes?',
        options: [
          { id: 'a', label: 'A — Beatriz Fontes (esposa)' },
          { id: 'b', label: 'B — Caio Fontes (filho)' },
          { id: 'c', label: 'C — Daniele Duarte (sócia)' },
          { id: 'd', label: 'D — Ernesto Leal (colecionador)' },
          { id: 'e', label: 'E — Felipe Arruda (vigia)' }
        ],
        correctOptionId: 'c',
        explanation:
          'Daniele Duarte (45, sócia) foi a única em posição de entrar pelos fundos com chave própria entre 21h15 e 21h50, confirmada pela voz feminina às 21h20, pelo ruído metálico às 21h25 e pela antena 7 (praça) até 21h58.'
      },
      {
        id: 'q2',
        number: 2,
        question: 'Com o quê, exatamente — e o que isso revela sobre quem atacou?',
        options: [
          { id: 'a', label: 'Uma barra de ferro trazida do exterior, deixando vestígios de arrombamento e luta no corredor.' },
          { id: 'b', label: 'A bengala reforçada de Ernesto Leal, usada após uma discussão sobre o livro falsificado.' },
          { id: 'c', label: 'A prensa-livros de ferro da loja, solta sem esforço por quem conhecia o travão oxidado.' },
          { id: 'd', label: 'Substância química diluída no chá da vítima, aplicada momentos antes da chegada do vigia.' }
        ],
        correctOptionId: 'c',
        explanation:
          'O laudo da Dra. Voss identificou ferro fundido com tinta tipográfica antiga (a prensa-livros), e a perícia confirmou o travão oxidado e solto — não exigia força invulgar, mas sim saber onde empurrar.'
      },
      {
        id: 'q3',
        number: 3,
        question: 'Qual foi o motivo mais sólido sustentado pelos documentos?',
        options: [
          { id: 'a', label: 'A apólice de seguro de vida de € 250.000 renovada em janeiro após uma fase fria no casamento.' },
          { id: 'b', label: 'O caderno de contabilidade sumido, que registava furos e desvios recorrentes na sociedade.' },
          { id: 'c', label: 'As dívidas de jogo online de € 18.000 que levaram o filho a exigir dinheiro naquela noite.' },
          { id: 'd', label: 'A fraude do raro livro "Céstico de 1911", cuja devolução fora recusada por Marcos em carta.' }
        ],
        correctOptionId: 'b',
        explanation:
          'O caderno desaparecido documentava desvios na sociedade. Em 16 de junho dataria uma carta de rescisão e acusação que nunca chegou a ser enviada. Daniele levou o caderno: era a única prova e também o motivo.'
      },
      {
        id: 'q4',
        number: 4,
        question: 'Como entrou e saiu o verdadeiro responsável pelo crime?',
        options: [
          { id: 'a', label: 'Pela porta da frente durante a falha de 11 minutos registada na câmara CAM 03 (21h33–21h44).' },
          { id: 'b', label: 'Pela janela do piso superior, aproveitando o barulho da chuva e os fones do vizinho do 2.º.' },
          { id: 'c', label: 'Pela porta dos fundos no beco do Sino, sem câmara, aberta com chave própria e óleo fresco.' },
          { id: 'd', label: 'Escondeu-se no depósito antes das 20h52 e saiu apenas quando o vigia deixou a loja aberta.' }
        ],
        correctOptionId: 'c',
        explanation:
          'A porta dos fundos não tinha sinais de arrombamento, apresentava óleo de fechadura fresco e ficava no ponto cego da CAM 03. A voz feminina foi ouvida no beco às 21h20.'
      },
      {
        id: 'q5',
        number: 5,
        question: 'Quem são as duas pessoas que mentiram sem ter cometido o homicídio?',
        options: [
          { id: 'a', label: 'Beatriz Fontes (por medo da investigação do seguro) e Felipe Arruda (para esconder rondas curtas).' },
          { id: 'b', label: 'Caio Fontes (vergonha por pedir dinheiro ao pai) e Ernesto Leal (pânico pela cena e pela ficha).' },
          { id: 'c', label: 'Caio Fontes (por tentar encobrir as dívidas) e Beatriz Fontes (para ocultar a rotina do casal).' },
          { id: 'd', label: 'Felipe Arruda (por entrar sem autorização na loja) e Daniele Duarte (para proteger a sociedade).' }
        ],
        correctOptionId: 'b',
        explanation:
          'Caio mentiu por vergonha: gritou e saiu às 21h10, antes da janela da morte. Ernesto mentiu por pânico: entrou mais tarde, encontrou o corpo e fugiu temendo a própria ficha pendente sobre as falsificações.'
      },
      {
        id: 'q6',
        number: 6,
        question: 'Qual foi o papel do homem de casaco preto às 21h47?',
        options: [
          { id: 'a', label: 'Atuou como cúmplice na cena para limpar a prensa-livros e ocultar o caderno de contabilidade.' },
          { id: 'b', label: 'Entrou após o crime buscando a caixa do correio, pisou na cena com bota 43 e fugiu em pânico.' },
          { id: 'c', label: 'Entrou pela frente para forçar a caixa registadora, mas desistiu ao ouvir passos na praça.' },
          { id: 'd', label: 'Chegou logo após a saída do jovem de mochila, discutiu sobre o livro falso e atacou a vítima.' }
        ],
        correctOptionId: 'b',
        explanation:
          'A bota 43 com halo de chuva (pós-21h12) é de Ernesto, que entrou durante a falha da câmara (21h33–21h44) após o estrondo metálico das 21h25. Saiu às 21h47 — a sua mentira envergonhada explica a bota sem o tornar assassino.'
      }
    ],
    solution: {
      culpritName: 'Daniele Duarte',
      culpritRole: '45 anos — A sócia-gerente',
      summary:
        'Entre as 21h15 e as 21h50, na janela forense, Daniele Duarte foi a única pessoa em posição de entrar pela porta dos fundos com chave própria: a fechadura não foi forçada, tinha óleo fresco, e a sua antena móvel manteve-a na praça até às 21h58 — não em casa, como declarou. A voz feminina no beco às 21h20 e o estrondo seco de ferro às 21h25 fecham o seu minuto exato.',
      howItHappened:
        'Daniele sabia — era dela a manutenção — que o travão de fixação da grande prensa-livros estava solto. O bilhete rasgado ("deixo a porta dos fundos aberta"), da sua letra e com a sua impressão palmar, não era para a vítima: era a sua própria nota de encenação, pensada para sugerir um encontro misterioso de terceiros. Marcos virou-lhe as costas com um chá na mão — sem defesa, como exigia o laudo — e ela soltou a prensa sobre ele com o peso do corpo, sabendo exatamente onde empurrar. A bota 43 do beco é de Ernesto Leal, que entrou depois: impressão pós-chuva (depois das 21h12), quando ele já procurava a caixa do correio e descobriu a cena.',
      motive:
        'O caderno de contabilidade da vítima — que desapareceu — documentava os desvios de meses na sociedade. No dia 16 de junho datava uma carta de rescisão e de acusação, que nunca foi enviada: quem a escreveu morreu antes. Daniele levou o caderno. Era a única prova contra ela, e era também o motivo.',
      nonCulpritLies:
        'Caio mentiu por vergonha: foi pedir dinheiro ao pai, gritou e saiu às 21h10 — antes da morte — e a antena móvel levou-o direto a casa. Ernesto mentiu por pânico: entrou por engano numa cena de crime, com a ficha criminal das falsificações pendente sobre ele, e fugiu. Beatriz nunca precisou de mentir — mas também nunca precisou de aparecer.',
      closingMessage:
        'A última página desta história era, de facto, a de Daniele virar a página de Marcos. Bem-vindo ao clube dos que sabem por que é que um detetive nunca confia na porta da frente.',
      scoreBands: [
        {
          min: 6,
          max: 6,
          title: '6/6 — Investigação Exemplar',
          message:
            'Trabalho irrepreensível. Separou cada mentira envergonhada da única verdade que matou Marcos Aurélio Fontes.'
        },
        {
          min: 4,
          max: 5,
          title: '4–5/6 — Caso Fechado com Ressalvas',
          message:
            'Acertou no essencial da investigação. Rever a cronologia das 21h20–21h25 e as antenas móveis fecha as pontas soltas.'
        },
        {
          min: 2,
          max: 3,
          title: '2–3/6 — O Advogado Agradece',
          message:
            'Algumas pistas falsas ainda o desviaram da porta dos fundos. Reveja a nota metodológica e o laudo da prensa.'
        },
        {
          min: 0,
          max: 1,
          title: '0–1/6 — Reabra o Dossiê',
          message:
            'A câmara da porta da frente pregou-lhe uma partida. Volte ao início e compare sempre quem disse o quê com o que os documentos provam.'
        }
      ]
    }
  };
}
