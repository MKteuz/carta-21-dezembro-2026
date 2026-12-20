/**
 * The letter — kept verbatim. Do not edit wording, punctuation or casing.
 * It is a sequence of blocks: the three section titles, the paragraphs and the signature,
 * in the original order. Pages are distributed automatically by the layout engine.
 */
export type BlockKind = 'heading' | 'p' | 'signature'
export interface LetterBlock {
  kind: BlockKind
  text: string
  /** 0, 1, 2: the three parts of the letter (each part opens a new page) */
  section: number
}

export const LETTER: LetterBlock[] = [
  { kind: 'heading', section: 0, text: "Antes de falar sobre qualquer outra coisa, Bia..." },
  { kind: 'p', section: 0, text: "Acho que existe uma dificuldade muito grande em descrever alguém sem acabar recorrendo àquelas mesmas palavras que todo mundo costuma usar. Inteligente, bonita, educada, responsável... Todas essas características podem até fazer parte de uma pessoa, mas, sozinhas, não dizem muita coisa sobre quem ela realmente é." },
  { kind: 'p', section: 0, text: "E, quando penso em você, percebo que não é tão simples assim." },
  { kind: 'p', section: 0, text: "Você tem uma maneira muito própria de ser. Não necessariamente porque faça algo extraordinário ou porque esteja sempre tentando demonstrar alguma qualidade, mas justamente porque não parece precisar disso. Existem características suas que aparecem naturalmente, até nas situações mais comuns, e que, quando paro para observar, me fazem perceber o quanto sua personalidade é particular." },
  { kind: 'p', section: 0, text: "E você é linda, Bia. Não existe necessidade de suavizar isso ou transformar em uma frase cheia de rodeios. Você é uma garota muito bonita, e sua beleza merece ser reconhecida com a mesma naturalidade com que se reconhecem as outras características que fazem parte de você. Mas seria pouco falar somente daquilo que é óbvio quando existe tanta coisa interessante na sua personalidade e na sua essência" },
  { kind: 'p', section: 0, text: "Uma das coisas que mais admiro em você é a maneira como consegue sustentar suas próprias opiniões sem precisar transformar isso em uma disputa com as outras pessoas. Você sabe o que pensa, tem seus posicionamentos e não parece ter dificuldade em discordar quando alguma coisa não faz sentido para você. Ao mesmo tempo, consegue reconhecer que outras pessoas podem enxergar determinada situação de uma maneira diferente. Existe uma diferença muito grande entre respeitar uma opinião e simplesmente concordar com ela, e vejo essa diferença na sua maneira de se posicionar." },
  { kind: 'p', section: 0, text: "Acredito que isso também esteja bastante relacionado à sua independência. Você não parece ser alguém que aceita determinadas coisas apenas porque outras pessoas esperam que aceite. Tem sua própria maneira de interpretar as situações, de tomar decisões e de estabelecer seus limites. E gosto dessa característica porque ela demonstra que você não precisa abandonar aquilo em que acredita para manter uma relação tranquila com as pessoas ao seu redor. Você consegue ser educada sem ser passiva, respeitosa sem deixar de ser firme e ouvir alguém sem necessariamente mudar de opinião." },
  { kind: 'p', section: 0, text: "Também existe seu jeito mais reservado, que é uma das características que considero mais interessantes em você. Você não costuma ser aquela pessoa que fala sobre tudo o que pensa ou demonstra imediatamente o que está sentindo. Muitas vezes, fica mais quietinha, observa as coisas e parece preferir não transformar cada pensamento em uma conversa. E acho importante destacar que existe uma diferença enorme entre ser uma pessoa quieta e não ter muito a dizer." },
  { kind: 'p', section: 0, text: "No seu caso, tenho a impressão de que o silêncio faz parte da sua maneira de se comportar, e não diminui em nada a personalidade que você tem. Aliás, é interessante perceber como você pode passar determinado momento mais na sua e, quando surge um assunto ou quando está confortável, desenvolver uma conversa inteira, apresentar opiniões, contar experiências e mostrar tantos outros lados seus. Você não precisa estar falando constantemente para demonstrar presença. Sua personalidade aparece de outras maneiras, inclusive nas pequenas atitudes e na forma como reage às situações." },
  { kind: 'p', section: 0, text: "E existe algo que admiro especialmente nisso: você não parece sentir a necessidade de preencher todos os espaços com palavras. Não precisa estar no centro de uma conversa ou chamar a atenção para participar de um ambiente. Às vezes, simplesmente está ali, acompanhando as coisas à sua maneira. E, quando decide falar, existe conteúdo naquilo que diz. Gosto de observar essa característica porque ela mostra que comunicação não depende apenas da quantidade de coisas que alguém fala, mas também da maneira como pensa e escolhe se expressar." },
  { kind: 'p', section: 0, text: "Sua maturidade é outra coisa que realmente chama minha atenção. Não falo apenas da responsabilidade que você demonstra ou da maneira como parece compreender suas obrigações. É algo que percebo também na sua postura, na maneira como se posiciona e na forma como conduz determinadas situações. Você transmite a impressão de alguém que entende que existem compromissos, escolhas e consequências, e que não precisa tratar tudo com desinteresse ou superficialidade." },
  { kind: 'p', section: 0, text: "O que considero interessante é que essa maturidade não parece depender de você ficar demonstrando o tempo inteiro que é uma pessoa responsável. Ela aparece naturalmente. Está na maneira como você se comporta, na seriedade que demonstra quando alguma coisa exige atenção e na forma como consegue ter uma postura própria diante das situações. Não é necessariamente sobre falar como alguém mais velho ou tentar parecer madura. É sobre a maneira como você conduz as coisas." },
  { kind: 'p', section: 0, text: "Mas também gosto de perceber que essa maturidade convive com um lado seu muito mais espontâneo. Afinal, você também tem seus planos, suas curiosidades, sua vontade de conhecer lugares, viajar, experimentar coisas e aproveitar tudo aquilo que ainda pretende viver. E acho importante que essas duas características possam existir juntas. Você pode ser responsável com aquilo que precisa fazer e, ao mesmo tempo, permitir-se aproveitar as experiências que a vida oferece. Espero que nunca deixe de encontrar esse equilíbrio." },
  { kind: 'p', section: 0, text: "Às vezes, quando percebo você mais quietinha ou um pouco distante, fico pensando em como cada pessoa tem sua própria maneira de lidar com o que acontece ao redor. Não tenho como saber o que está passando pela sua cabeça nesses momentos, e nem pretendo interpretar cada silêncio como se ele necessariamente escondesse alguma coisa. Mas acho interessante reconhecer que nem sempre uma pessoa precisa explicar o que está sentindo ou encontrar palavras para tudo. Você tem seu próprio espaço, seu tempo e sua maneira de lidar com as coisas, e considero importante que possa preservar isso." },
  { kind: 'p', section: 0, text: "Também espero que você nunca sinta que precisa estar sempre disponível, sempre disposta a conversar ou sempre demonstrando alguma coisa para as outras pessoas. Seu jeito reservado não precisa ser corrigido. Sua tranquilidade não precisa ser confundida com falta de interesse, e sua maneira de agir não precisa seguir o ritmo de ninguém. Existe algo muito particular na forma como você ocupa os ambientes, e acredito que seja justamente isso que torna sua presença tão característica." },
  { kind: 'p', section: 0, text: "Outra coisa de que gosto bastante é ouvir você falar sobre sua vida. Principalmente quando começa a contar coisas da infância, experiências que já teve, lembranças e situações que fizeram parte da sua história. Também gosto quando fala sobre seus planos, sobre as viagens que pretende fazer e os lugares que deseja conhecer. Nesses momentos, consigo perceber um lado seu que talvez não apareça tanto nas situações mais comuns: uma pessoa curiosa, cheia de possibilidades e com muita vontade de descobrir o que ainda existe para viver." },
  { kind: 'p', section: 0, text: "E não é apenas o assunto que me interessa. É a maneira como você conversa. Gosto de acompanhar como desenvolve um pensamento, como relaciona determinadas experiências e como chega às próprias conclusões. Muitas vezes, fico mais interessado em entender o caminho que você percorreu para chegar a uma opinião do que simplesmente conhecer a resposta final. Existe uma maneira muito particular de organizar suas ideias, apresentar argumentos e enxergar determinadas situações que realmente me chama a atenção." },
  { kind: 'p', section: 0, text: "Acredito que inteligência também esteja muito relacionada a isso. Não apenas ao conhecimento que alguém possui, mas à capacidade de interpretar, questionar, relacionar informações e construir uma perspectiva própria. E vejo essas características em você. Gosto quando apresenta seus pontos de vista, quando explica por que pensa de determinada maneira e até quando encontra algum detalhe que eu não tinha considerado. São essas coisas que fazem uma conversa ser interessante para mim." },
  { kind: 'p', section: 0, text: "E talvez seja justamente por isso que nossas conversas tenham uma dinâmica tão engraçada KKKKKK. Você não precisa concordar comigo, muito pelo contrário. Às vezes, parece que qualquer coisa que eu falo já é motivo suficiente para você encontrar uma maneira de discordar. E, para completar, ainda tem esse seu jeito meio bruto, os xingamentos e essa facilidade para me contrariar. Mas, sinceramente, muitas vezes me pego rindo dessas situações. Já entendi que faz parte da sua maneira de se expressar, e gosto dessa espontaneidade que aparece até nas nossas pequenas discussões." },
  { kind: 'p', section: 0, text: "O que acho interessante é que você consegue demonstrar respeito sem precisar controlar cada palavra que diz. Tem esse jeito direto, às vezes imperativo, outras vezes um pouco bruto, mas que também faz parte da sua personalidade. Você não parece ter muita necessidade de transformar tudo em uma fala cuidadosamente elaborada. Quando quer discordar, discorda. Quando alguma coisa não agrada, deixa isso claro. E existe uma autenticidade nessa maneira de se expressar que considero muito particular." },
  { kind: 'p', section: 0, text: "Outra coisa que gosto de observar é a diferença entre seu comportamento mais reservado e a maneira como age quando está realmente confortável. Quando está tranquila, parece existir muito mais liberdade na forma como conversa. Você brinca, fala sobre suas coisas, desenvolve assuntos e demonstra uma espontaneidade que talvez não apareça tanto em outros momentos. E gosto de perceber essas mudanças porque elas mostram diferentes aspectos da mesma pessoa." },
  { kind: 'p', section: 0, text: "É interessante ver como alguém pode ser mais quietinha em determinadas situações e, em outras, conversar por horas sem parecer se preocupar tanto com o tempo. Como pode transmitir tanta maturidade e, ao mesmo tempo, ter um jeito descontraído, brincar, rir e falar coisas que, em alguns momentos, deveriam passar por uma fiscalização antes de serem ditas KKKKKK." },
  { kind: 'p', section: 0, text: "Não considero essas características contraditórias. Pelo contrário, acredito que elas se complementam. Sua personalidade não se resume à primeira impressão que alguém tem de você. Existe a menina mais reservada, que prefere ficar na sua; existe a pessoa de opiniões fortes, que sabe se posicionar; existe alguém responsável, que transmite maturidade; e existe também esse lado espontâneo que aparece nas conversas, nas brincadeiras e nas situações em que você se sente à vontade." },
  { kind: 'p', section: 0, text: "E uma das coisas que mais admiro é justamente não precisar enxergar essas características como algo que você tenta demonstrar. Elas aparecem naturalmente. Não parece que você esteja constantemente tentando provar que é inteligente, madura, independente ou interessante. Essas qualidades são percebidas na maneira como age, nas coisas que diz e até na maneira como reage quando alguém pensa diferente." },
  { kind: 'p', section: 0, text: "Talvez você nem pare para observar tudo isso em si mesma. Algumas características são tão naturais para quem as possui que acabam passando despercebidas. A pessoa simplesmente age daquela maneira, sem imaginar que alguém possa reparar em detalhes que, para ela, fazem parte da rotina. Mas esses detalhes também fazem parte do que torna sua personalidade tão particular." },
  { kind: 'p', section: 0, text: "Você não precisa ser a pessoa mais comunicativa de um ambiente, não precisa estar sempre disponível e muito menos modificar sua maneira de agir para corresponder às expectativas de outras pessoas. Gosto da ideia de que você possa continuar construindo sua própria trajetória, mantendo suas opiniões, descobrindo coisas novas, aproveitando suas experiências e sendo espontânea da maneira que lhe faz bem." },
  { kind: 'p', section: 0, text: "E, entre tantas características que poderia mencionar, acredito que uma das mais importantes seja essa sua essência tão própria. Você reúne maturidade, independência, inteligência, firmeza, educação e espontaneidade de uma maneira que considero muito interessante. Não é uma característica isolada que me faz pensar assim, mas a forma como todas elas aparecem em conjunto, inclusive nas situações mais simples." },
  { kind: 'p', section: 0, text: "Talvez seja por isso que seja tão interessante conhecer cada vez mais sobre a maneira como você pensa. Não apenas saber o que aconteceu no seu dia ou conhecer suas respostas para determinadas perguntas, mas entender suas perspectivas, ouvir suas histórias e descobrir como você enxerga as coisas. Existem tantos detalhes que formam sua personalidade, inclusive aqueles que talvez você nunca tenha considerado algo digno de ser mencionado." },
  { kind: 'p', section: 0, text: "No fim, sua beleza chama atenção, mas sua personalidade faz com que exista muito mais a descobrir além da primeira impressão. E isso é algo que merece ser reconhecido. Você é uma pessoa admirável pela maneira como pensa, pelas suas atitudes, pela sua firmeza e por todas essas particularidades que fazem parte de quem você é." },
  { kind: 'heading', section: 1, text: "Quando eu enxerguei aquilo que fingia não enxergar" },
  { kind: 'p', section: 1, text: "Agora, acho justo contar como tudo isso começou a fazer sentido para mim." },
  { kind: 'p', section: 1, text: "Sempre reparei em você como uma pessoa bem complexa de entender. Lembro que, na primeira vez que tentei puxar assunto contigo, levei um fecho legal KKKKKK." },
  { kind: 'p', section: 1, text: "\"Ainda não tenho intimidade com você pra falar da minha vida.\"" },
  { kind: 'p', section: 1, text: "Isso foi logo no começo, quando comecei a me entrosar com vocês. Na mesma hora que você falou isso, pensei: \"Vai, trouxa KKKKKK\". Eu, com minha mente fechada, simplesmente desisti de puxar conversa ou até mesmo tentar qualquer coisa." },
  { kind: 'p', section: 1, text: "Mas não parei de reparar em você, óbvio." },
  { kind: 'p', section: 1, text: "Passou bastante tempo e BOOM, chegou uma pessoa que me incomodou muito: Leonardo KKKKKK. É até engraçado eu falando isso, mas acho que é necessário." },
  { kind: 'p', section: 1, text: "Ele, todo inconveniente, começou a conversar com todo mundo, até começar a conversar contigo. E eu, com toda a minha idiotice, não soube nem entender o que estava sentindo naquela hora. Sei lá, era uma mistura de ciúmes com uma vontade de dar um soco na cara dele, sabe? KKKKKKK." },
  { kind: 'p', section: 1, text: "Mas simplesmente fingi que aquilo nem existia, até porque fingir que não era nada já era algo comum pra mim." },
  { kind: 'p', section: 1, text: "Até que chegou um dia em que todo mundo queria que vocês tivessem um tempo a sós. E eu, pra deixar bem claro até pra mim mesmo que aquilo não significava nada, simplesmente AJUDEI A DISTRAIR O BRUNO E OS PROFESSORES QUE ESTAVAM NA QUADRA PRA VOCÊS TEREM UM TEMPO A SÓS." },
  { kind: 'p', section: 1, text: "E enquanto eu ajudava, tinha algo dentro de mim pegando fogo de tanta raiva KKKKKKK. Mas eu queria fingir que não era nada, né? Sim, concordo com você, bem IDIOTA." },
  { kind: 'p', section: 1, text: "Até que vocês terminam de conversar, e você sai com uma cara fechada, meio avoada. Eu, sem entender nada, pergunto: \"E aí, Bia, como foi?\". Você me fala que ele mal conversou contigo direito e deixa meio claro que ficou um clima ruim entre vocês." },
  { kind: 'p', section: 1, text: "E eu sei que, pra ti, aquilo foi horrível, mas, naquele momento, pra mim foi um alívio tão grande KKKKKKK. Mas pera aí, por que caralhos eu queria tanto que vocês tivessem um tempo a sós se eu claramente estava gostando de você e, mesmo assim, queria simplesmente fingir que não? Pois é, era exatamente isso. Mas demorei bastante pra entender." },
  { kind: 'p', section: 1, text: "Até que chega o dia 18 de dezembro de 2025. Quem eu tiro no amigo secreto? Você." },
  { kind: 'p', section: 1, text: "E, pelo pouco que já tinha conseguido te conhecer, quando vi aquela camiseta da Alice tomando chá com a Coraline, nossa... Pra mim, era simplesmente o presente perfeito. Mas, claro, era só um presente de amigo secreto, né? KKKKKKK." },
  { kind: 'p', section: 1, text: "Naquela época, eu estava trabalhando tanto, praticamente no automático, que acabei simplesmente te entregando o presente sem demonstrar nem metade do entusiasmo que estava sentindo. Lembro disso porque, por mais que a escolha tivesse me deixado animado, eu não consegui transmitir isso na hora." },
  { kind: 'p', section: 1, text: "Depois vieram as férias. Finalmente consegui me desprender um pouco do trabalho e tive mais tempo para pensar nas coisas." },
  { kind: 'p', section: 1, text: "Só que tinha uma coisa que não mudava muito: você continuava aparecendo nos meus pensamentos. Às vezes por alguma lembrança, alguma situação que tinha acontecido ou simplesmente do nada KKKKKK. E, quando percebi, boa parte das minhas férias acabou sendo assim, lembrando de algumas coisas e tentando entender como alguém que eu ainda estava conhecendo tinha conseguido ocupar tanto espaço nos meus pensamentos." },
  { kind: 'p', section: 1, text: "Então combinamos de sair no dia 24 de janeiro. Não iria quase ninguém, só a Lah, o Rafa, o Arthur, eu e você. Naquele dia, foi tudo bem tranquilo. A gente conversou, assim como todo mundo, e foi bem legal." },
  { kind: 'p', section: 1, text: "Mas aí chegou o segundo dia em que saímos: 08 de fevereiro. Justamente o dia em que finalmente consegui pegar o Garfield naquela máquina de pelúcia, coisa que eu nunca tinha conseguido KKKKKKK. E, pra mim, aquilo foi a deixa perfeita para tentar conversar contigo de verdade." },
  { kind: 'p', section: 1, text: "E foi incrível. Passei a noite conversando contigo e, sinceramente, foi uma sensação difícil de explicar. O jeito que você falava, as vezes em que ria e olhava para o lado meio que disfarçando, mas, ao mesmo tempo, não parava de falar KKKKKK. Eram pequenos detalhes, mas que acabaram me chamando muito a atenção." },
  { kind: 'p', section: 1, text: "E sabe o que mais me deixou feliz? Perceber que aquela pessoa que, no começo, mal falava comigo e que, como você mesma disse, \"não tinha intimidade comigo pra falar da minha vida\", agora estava ali, conversando comigo por horas." },
  { kind: 'p', section: 1, text: "Não interpretei aquilo como uma confirmação de algo que você sentia, mas como uma oportunidade de conhecer melhor alguém que já despertava minha curiosidade havia bastante tempo. E gostei muito de perceber que nossa proximidade tinha mudado." },
  { kind: 'p', section: 1, text: "Acho que foi ali que comecei a entender que talvez estivesse tentando ignorar algo que já fazia parte de mim havia algum tempo. E, por mais que eu ainda não soubesse muito bem o que fazer com aquilo, já não conseguia fingir que não existia." },
  { kind: 'heading', section: 2, text: "Para finalizar..." },
  { kind: 'p', section: 2, text: "E, bom, nossas interações tiveram seus altos e baixos, né? KKKKKK. Acho que nem tudo aconteceu da maneira mais simples ou da forma como eu gostaria, mas posso garantir uma coisa: você marcou minha vida e me ensinou muitas coisas, talvez até mais do que imagine." },
  { kind: 'p', section: 2, text: "E tudo isso que escrevi não foi simplesmente para falar por falar ou preencher algumas páginas. Queria que você pudesse entender um pouco de como eu te enxerguei durante esse tempo, das características que percebi em você e do quanto considero você uma pessoa espetacular. Mesmo que talvez já saiba de tudo isso, acho que algumas coisas merecem ser ditas, principalmente quando são tão sinceras." },
  { kind: 'p', section: 2, text: "De coração, desejo toda a felicidade do mundo para você. Que consiga realizar cada um dos seus sonhos, alcançar tudo aquilo que deseja e nunca perca essa vontade de conhecer, viver e descobrir coisas novas. Que a vida seja generosa contigo e que nunca faltem motivos para sorrir, pessoas que te façam bem e momentos que façam tudo valer a pena." },
  { kind: 'p', section: 2, text: "E, independentemente de como as coisas sejam daqui pra frente, quero que saiba que, sempre que precisar, pode contar comigo." },
  { kind: 'p', section: 2, text: "Enfim, feliz aniversário, Bi! Que esse novo ciclo seja tão especial quanto você merece." },
  { kind: 'signature', section: 2, text: "Ass: MK, sempre..." },
]

/** plain text of the letter, in order (screen readers, the no-WebGL version, checks) */
export const LETTER_TEXT: string[] = LETTER.map((b) => b.text)

export const DEDICATION = "Feliz aniversário, fico 'Lisonjeado' por ter te conhecido."

export const INTRO_LINES = [
  'Algumas histórias não precisam ser grandes para serem inesquecíveis.',
  'Existe algo que eu gostaria que você lesse...',
]
/** accessible name of the in-scene control that opens the notebook (not shown as text) */
export const INTRO_HINT = 'Abrir o caderno'

/**
 * Small pieces that live inside the notebook, anchored to the paragraph they follow
 * (found by a short, unique piece of its text). They never sit on top of the writing:
 *  - tail  : after the paragraph's last line, when there is room on that line
 *  - drop  : like a tail, but taller: it also uses the empty line under the paragraph
 *  - block : a few ruled lines of its own, right after the paragraph
 */
export type DoodleKind = 'block' | 'tail' | 'drop'
export type DoodleStyle = 'pasted' | 'ink' | 'drawn' | 'sewn'
export interface DoodleSpec {
  id: string
  after: string
  kind: DoodleKind
  lines: number // height in ruled lines (blocks)
  rot?: number // degrees
}

/**
 * Optional: a real picture (ideally a transparent PNG/WebP) of the plush from the
 * claw-machine memory. Put the file in public/assets/custom/ and set its path here,
 * e.g. './assets/custom/plush.png'. While null, an original hand-drawn plush is used.
 */
export const PLUSH_IMAGE: string | null = null

/** few and deliberate: most pages are only writing */
export const DOODLES: DoodleSpec[] = [
  { id: 'button', after: 'levei um fecho', kind: 'tail', lines: 1, rot: 10 },
  { id: 'key', after: 'Mas simplesmente fingi que aquilo nem existia', kind: 'tail', lines: 1, rot: -8 },
  { id: 'card', after: 'Quem eu tiro no amigo', kind: 'drop', lines: 2, rot: 7 },
  { id: 'tea', after: 'camiseta da Alice tomando chá', kind: 'block', lines: 4, rot: 0 },
  { id: 'plush', after: 'pegar o Garfield', kind: 'block', lines: 3, rot: 4 },
  { id: 'watch', after: 'Ass: MK', kind: 'block', lines: 3, rot: -4 },
]
