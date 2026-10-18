import type { QuestionCategory, TestContent, RenderType } from "../src/lib/tests/types";

/*
 * Focus drills: short IELTS-difficulty texts with 5–6 questions of ONE type,
 * each with a worked explanation. Offered automatically when the analysis finds
 * a student losing marks on that question type. More can be added from the admin bank
 * (any test tagged "drill").
 */

type DQ = { text: string; answer: string | string[]; explanation: string; alternatives?: string[]; options?: { id: string; text: string }[] };
type DrillSeed = {
  slug: string;
  title: string;
  category: QuestionCategory;
  render: RenderType;
  instruction: string;
  passageTitle: string;
  passage: string;
  options?: { id: string; text: string }[];
  questions: DQ[];
  tip: string;
};

const TFNG_INS =
  "Do the following statements agree with the information given in the text?\n\n**TRUE** if the statement agrees with the information\n**FALSE** if the statement contradicts the information\n**NOT GIVEN** if there is no information on this";
const YNNG_INS =
  "Do the following statements agree with the views of the writer?\n\n**YES** if the statement agrees with the views of the writer\n**NO** if the statement contradicts the views of the writer\n**NOT GIVEN** if it is impossible to say what the writer thinks about this";

export const DRILLS: DrillSeed[] = [
  {
    slug: "drill-tfng-1",
    title: "T/F/NG Focus 1 — The Lighthouse Keepers",
    category: "TRUE_FALSE_NOT_GIVEN",
    render: "TFNG",
    instruction: TFNG_INS,
    tip: "FALSE needs a direct contradiction in the text. If the text simply doesn't say, it is NOT GIVEN — even if the statement sounds likely.",
    passageTitle: "The Lighthouse Keepers",
    passage:
      "For almost two centuries, lighthouses around the British coast were operated by resident keepers. Each station was normally staffed by three men, who worked in rotating shifts so that the lamp was never left unattended between sunset and sunrise. Their duties went far beyond lighting the lamp: they polished the enormous glass lenses, wound the clockwork that turned the light, and recorded the weather every three hours.\n\nLife at the more remote stations was isolated. On rock lighthouses far out at sea, keepers might spend two months on duty before a relief boat arrived, and bad weather could delay that boat for weeks. Supplies were therefore stored carefully, and keepers were expected to be competent cooks.\n\nAutomation began in the 1960s, when reliable electric lamps and remote monitoring made resident staff unnecessary. The last manned lighthouse in England, North Foreland in Kent, was automated in 1998. Today the lights are monitored from a control centre in Harwich, although engineers still visit each station regularly for maintenance.",
    questions: [
      { text: "Lighthouse stations were usually operated by three keepers.", answer: "TRUE", explanation: "“Each station was normally staffed by three men” — ‘usually’ = ‘normally’." },
      { text: "Keepers were only responsible for lighting the lamp.", answer: "FALSE", explanation: "The text says their duties “went far beyond lighting the lamp” — a direct contradiction of ‘only’." },
      { text: "Keepers on rock lighthouses were paid more than those on land.", answer: "NOT GIVEN", explanation: "Pay is never mentioned. Remote stations are described as isolated, but nothing compares salaries." },
      { text: "Relief boats always arrived on schedule.", answer: "FALSE", explanation: "“Bad weather could delay that boat for weeks” contradicts ‘always on schedule’." },
      { text: "North Foreland was the last English lighthouse to have resident keepers.", answer: "TRUE", explanation: "“The last manned lighthouse in England, North Foreland… was automated in 1998.” ‘Manned’ = ‘with resident keepers’." },
      { text: "Engineers no longer need to visit automated lighthouses.", answer: "FALSE", explanation: "“Engineers still visit each station regularly for maintenance.”" },
    ],
  },
  {
    slug: "drill-tfng-2",
    title: "T/F/NG Focus 2 — Honey and Ancient Medicine",
    category: "TRUE_FALSE_NOT_GIVEN",
    render: "TFNG",
    instruction: TFNG_INS,
    tip: "Watch qualifiers: some / all / only / always / never / most. A statement with ‘all’ is FALSE if the text says ‘most’.",
    passageTitle: "Honey and Ancient Medicine",
    passage:
      "Honey has been used to treat wounds for at least four thousand years. Egyptian medical texts describe dressings made from honey, grease and plant fibres, and similar remedies appear in Greek and Chinese writings. For centuries, the treatment was dismissed by modern doctors as folklore.\n\nResearch in the late twentieth century, however, showed that most types of honey have genuine antibacterial properties. Honey is acidic and contains very little water, which makes it difficult for bacteria to survive. Some varieties also release small amounts of hydrogen peroxide when diluted by fluid from a wound.\n\nManuka honey, produced in New Zealand from the flowers of a single shrub, has attracted particular attention because its antibacterial effect remains strong even when the hydrogen peroxide is removed. Medical-grade manuka dressings are now used in some hospitals to treat burns and ulcers. Doctors stress, though, that ordinary supermarket honey should not be applied to wounds, as it has not been sterilised.",
    questions: [
      { text: "The use of honey for wounds is mentioned in Egyptian, Greek and Chinese sources.", answer: "TRUE", explanation: "Egyptian texts are described, and “similar remedies appear in Greek and Chinese writings”." },
      { text: "All types of honey can kill bacteria.", answer: "FALSE", explanation: "The text says “most types of honey” — ‘all’ contradicts ‘most’." },
      { text: "Bacteria struggle to survive in honey partly because it contains little water.", answer: "TRUE", explanation: "“Honey is acidic and contains very little water, which makes it difficult for bacteria to survive.”" },
      { text: "Manuka honey is the most expensive honey in the world.", answer: "NOT GIVEN", explanation: "Price is never discussed — only its ‘particular attention’ and antibacterial effect." },
      { text: "Manuka dressings heal burns faster than conventional treatments.", answer: "NOT GIVEN", explanation: "The text says manuka dressings are used to treat burns, but never compares their speed with other treatments." },
      { text: "Doctors recommend using supermarket honey on minor cuts.", answer: "FALSE", explanation: "“Ordinary supermarket honey should not be applied to wounds.”" },
    ],
  },
  {
    slug: "drill-ynng-1",
    title: "Y/N/NG Focus — The Value of Boredom",
    category: "YES_NO_NOT_GIVEN",
    render: "YNNG",
    instruction: YNNG_INS,
    tip: "Y/N/NG tests the writer’s OPINION, not facts. Look for evaluative language: ‘I would argue’, ‘mistakenly’, ‘it is hard to see why’, ‘rightly’.",
    passageTitle: "The Value of Boredom",
    passage:
      "Parents today go to remarkable lengths to keep children entertained. Every car journey comes with a tablet, and every free afternoon is filled with clubs and lessons. This is understandable, but I believe it is a mistake. Boredom, far from being something to eliminate, is a valuable experience.\n\nWhen children have nothing to do, they are forced to invent their own activities. Psychologists have found that adults who were allowed unstructured time as children tend to score higher on tests of creativity. It seems that the mind, left without stimulation, begins to generate ideas of its own.\n\nSchools are not blameless either. The modern timetable leaves pupils almost no time for reflection, and teachers are under pressure to make every minute ‘productive’. Some educators claim that daydreaming is simply a waste of time; in my view, they are wrong. Of course, prolonged boredom can be harmful, particularly for teenagers, but a short period of having nothing to do is unlikely to damage anyone.",
    questions: [
      { text: "It is easy to understand why parents keep children busy.", answer: "YES", explanation: "“This is understandable” — the writer agrees it is easy to understand." },
      { text: "Parents are right to fill children's free time with activities.", answer: "NO", explanation: "“I believe it is a mistake” — the writer disagrees." },
      { text: "Children who are bored become more creative than their parents.", answer: "NOT GIVEN", explanation: "The writer links boredom to creativity but never compares children with their parents." },
      { text: "Schools share responsibility for the lack of free time.", answer: "YES", explanation: "“Schools are not blameless either” = schools share some of the blame." },
      { text: "Educators who think daydreaming is a waste of time are mistaken.", answer: "YES", explanation: "“In my view, they are wrong.”" },
      { text: "Any amount of boredom is good for teenagers.", answer: "NO", explanation: "“Prolonged boredom can be harmful, particularly for teenagers.”" },
    ],
  },
  {
    slug: "drill-ynng-2",
    title: "Y/N/NG Focus 2 — City Cycling",
    category: "YES_NO_NOT_GIVEN",
    render: "YNNG",
    instruction: YNNG_INS,
    tip: "If the writer only reports what OTHERS think (‘critics argue…’) without agreeing or disagreeing, the answer is often NOT GIVEN.",
    passageTitle: "City Cycling",
    passage:
      "Over the past decade, many European cities have built networks of protected cycle lanes. Critics argue that these lanes take space away from cars and harm local shops. The evidence, I would suggest, points the other way. Several studies have found that cyclists visit shops more often than drivers and spend more in total over a month.\n\nIt would be naive, however, to imagine that painting a white line on the road will persuade people to cycle. Only physically separated lanes make inexperienced riders feel safe, and cities that have tried cheaper alternatives have seen disappointing results.\n\nThe health benefits of cycling are widely recognised, and I see no reason to doubt them. What is less often discussed is the effect on noise. Some residents report that streets have become noticeably quieter, although no detailed measurements have yet been published. Ultimately, the success of a cycling policy depends less on engineering than on whether local people are consulted early.",
    questions: [
      { text: "Cycle lanes damage the business of local shops.", answer: "NO", explanation: "The writer reports critics’ view, then says “The evidence, I would suggest, points the other way.”" },
      { text: "Painted lines alone are unlikely to encourage new cyclists.", answer: "YES", explanation: "“It would be naive… to imagine that painting a white line… will persuade people to cycle.”" },
      { text: "Separated cycle lanes are too expensive for most cities.", answer: "NOT GIVEN", explanation: "Cost of separated lanes is not evaluated; only ‘cheaper alternatives’ are mentioned." },
      { text: "The health benefits of cycling are doubtful.", answer: "NO", explanation: "“I see no reason to doubt them.”" },
      { text: "Cycle lanes have definitely reduced noise levels.", answer: "NOT GIVEN", explanation: "Residents report quieter streets, but “no detailed measurements have yet been published” — the writer gives no view either way." },
      { text: "Consulting residents is more important than the design of the lanes.", answer: "YES", explanation: "“Success… depends less on engineering than on whether local people are consulted early.”" },
    ],
  },
  {
    slug: "drill-headings-1",
    title: "Matching Headings Focus — The Story of Tea",
    category: "MATCHING_HEADINGS",
    render: "MATCHING",
    instruction: "The text has five paragraphs, **A–E**.\nChoose the correct heading for each paragraph from the list of headings below.",
    tip: "Read the first and last sentences of each paragraph to find the MAIN idea. Distractor headings usually match a detail, not the whole paragraph.",
    passageTitle: "The Story of Tea",
    options: [
      { id: "i", text: "A drink becomes a symbol of national identity" },
      { id: "ii", text: "Legendary beginnings" },
      { id: "iii", text: "The health risks of tea" },
      { id: "iv", text: "Smuggling and taxation" },
      { id: "v", text: "From medicine to everyday pleasure" },
      { id: "vi", text: "A new technology changes the trade" },
      { id: "vii", text: "The first tea plantations in Europe" },
    ],
    passage:
      "A According to Chinese tradition, tea was discovered in 2737 BC when leaves from a wild bush blew into the emperor’s boiling water. Whether or not the story is true, it shows how deeply the drink is woven into Chinese culture, and many regions still claim to be its original home.\n\nB For centuries, tea was valued mainly for its supposed healing powers and was drunk by monks to stay awake during meditation. Only during the Tang dynasty did it become a popular drink enjoyed for its taste, served in teahouses and celebrated by poets.\n\nC When tea reached Britain in the seventeenth century, the government taxed it so heavily that a vast illegal trade developed. By some estimates, more than half the tea consumed in the country had been brought in secretly, until taxes were finally reduced in 1784.\n\nD In the nineteenth century, fast sailing ships known as tea clippers cut the voyage from China to London from over a year to around a hundred days. Fresh tea could now reach customers quickly, and merchants competed fiercely to deliver the first cargo of each season.\n\nE By the Victorian era, afternoon tea had become an established ritual, and the drink was regarded as quintessentially British. Today the British drink around a hundred million cups a day, and tea remains closely associated with the national character.",
    questions: [
      { text: "Paragraph A", answer: "ii", explanation: "The paragraph is about the traditional story (legend) of how tea was discovered." },
      { text: "Paragraph B", answer: "v", explanation: "Tea moves from ‘healing powers’ to ‘a popular drink enjoyed for its taste’." },
      { text: "Paragraph C", answer: "iv", explanation: "Heavy taxation led to a ‘vast illegal trade’ (smuggling)." },
      { text: "Paragraph D", answer: "vi", explanation: "Tea clippers (a new technology) cut the voyage time and changed the trade. Heading vii is a distractor — no plantations are mentioned." },
      { text: "Paragraph E", answer: "i", explanation: "‘Quintessentially British’ and ‘national character’ = symbol of national identity." },
    ],
  },
  {
    slug: "drill-matchinfo-1",
    title: "Matching Information Focus — Sleep and Memory",
    category: "MATCHING_INFORMATION",
    render: "MATCHING",
    instruction: "The text has five paragraphs, **A–E**.\nWhich paragraph contains the following information?\n\nYou may use any letter more than once.",
    tip: "These questions are not in passage order. Underline the type of information you need (a comparison, an example, a reason, a warning) and scan for it.",
    passageTitle: "Sleep and Memory",
    options: [
      { id: "A", text: "Paragraph A" },
      { id: "B", text: "Paragraph B" },
      { id: "C", text: "Paragraph C" },
      { id: "D", text: "Paragraph D" },
      { id: "E", text: "Paragraph E" },
    ],
    passage:
      "A Scientists have long suspected that sleep plays a role in memory, but only recently have they understood how. During deep sleep, the brain appears to replay the events of the day, transferring them from short-term to long-term storage.\n\nB In one experiment, rats learned to run through a maze while researchers recorded their brain activity. When the animals slept afterwards, the same pattern of activity reappeared, as if they were running the maze again in their dreams.\n\nC Similar effects have been found in people. Students who slept after learning a list of words remembered around twenty per cent more the next day than students who stayed awake for the same period of time.\n\nD The findings have practical implications. Teenagers, whose natural sleep cycle shifts later in the evening, are often forced to wake early for school. Some researchers argue that this damages their ability to learn and that the school day should start later.\n\nE However, sleep is not a cure-all. People who sleep for ten hours do not remember more than those who sleep for eight, and sleeping immediately after learning appears to matter more than the total amount of sleep.",
    questions: [
      { text: "an experiment involving animals", answer: "B", explanation: "Rats running through a maze." },
      { text: "a suggestion for changing school routines", answer: "D", explanation: "“The school day should start later.”" },
      { text: "a comparison between two groups of learners", answer: "C", explanation: "Students who slept vs students who stayed awake." },
      { text: "a warning against exaggerating the benefits of sleep", answer: "E", explanation: "“Sleep is not a cure-all.”" },
      { text: "a description of what happens to memories during sleep", answer: "A", explanation: "Memories are transferred “from short-term to long-term storage”." },
      { text: "a reference to the timing of sleep being important", answer: "E", explanation: "“Sleeping immediately after learning appears to matter more…” — letters can be used twice." },
    ],
  },
  {
    slug: "drill-mcq-1",
    title: "Multiple Choice Focus — The Great Stink",
    category: "MULTIPLE_CHOICE",
    render: "MCQ_SINGLE",
    instruction: "Choose the correct letter, **A, B, C or D**.",
    tip: "Every wrong option usually contains words from the text. Check that the WHOLE option matches the meaning, not just the vocabulary.",
    passageTitle: "The Great Stink",
    passage:
      "In the hot summer of 1858, the smell from the River Thames became so unbearable that it was nicknamed ‘the Great Stink’. For decades, London’s sewage had flowed directly into the river, which was also a major source of drinking water. Parliament, whose building stands on the riverbank, could hardly work; curtains soaked in chemicals were hung in the windows in a desperate attempt to block the odour.\n\nThe crisis finally persuaded politicians to fund a plan proposed by the engineer Joseph Bazalgette. His scheme involved 132 kilometres of large brick sewers that intercepted waste before it reached the river and carried it east, beyond the city. Bazalgette deliberately made the pipes far wider than calculations required, reasoning that the city’s population would grow.\n\nAt the time, most doctors believed that diseases such as cholera were spread by bad air. The new sewers were therefore built to remove the smell. In fact, cholera is carried by contaminated water, so the system succeeded for a reason its designers did not understand: outbreaks in the city largely disappeared.",
    questions: [
      { text: "What finally made Parliament take action?", answer: "C", options: [{ id: "A", text: "a cholera outbreak in the city" }, { id: "B", text: "a report from medical experts" }, { id: "C", text: "the smell affecting the politicians themselves" }, { id: "D", text: "complaints from the owners of riverside businesses" }], explanation: "Parliament ‘could hardly work’ because of the smell; ‘the crisis finally persuaded politicians’." },
      { text: "Why did Bazalgette make the sewers wider than necessary?", answer: "B", options: [{ id: "A", text: "to make them easier to clean" }, { id: "B", text: "because he expected more people to live in London" }, { id: "C", text: "because brick pipes were cheaper in larger sizes" }, { id: "D", text: "to carry rainwater as well as sewage" }], explanation: "“Reasoning that the city’s population would grow.”" },
      { text: "At the time, doctors thought cholera was caused by", answer: "D", options: [{ id: "A", text: "drinking water from the Thames." }, { id: "B", text: "overcrowded housing." }, { id: "C", text: "hot weather." }, { id: "D", text: "unpleasant air." }], explanation: "“Most doctors believed that diseases such as cholera were spread by bad air.” Option A is the TRUE cause, but not what doctors thought." },
      { text: "What does the writer say about the success of the sewers?", answer: "A", options: [{ id: "A", text: "It happened for an unexpected reason." }, { id: "B", text: "It was limited to the city centre." }, { id: "C", text: "It was exaggerated by politicians." }, { id: "D", text: "It took many years to become clear." }], explanation: "“Succeeded for a reason its designers did not understand.”" },
      { text: "The sewers carried waste", answer: "B", options: [{ id: "A", text: "directly into the Thames." }, { id: "B", text: "to an area east of the city." }, { id: "C", text: "to treatment works on the riverbank." }, { id: "D", text: "into underground storage tanks." }], explanation: "“Carried it east, beyond the city.”" },
    ],
  },
  {
    slug: "drill-summary-1",
    title: "Summary Completion Focus — Desert Locusts",
    category: "SUMMARY_COMPLETION",
    render: "COMPLETION",
    instruction: "Complete the summary below.\n\nChoose **NO MORE THAN TWO WORDS** from the text for each answer.",
    tip: "Predict the word type (noun? verb? number?) before scanning. Your answer must fit the grammar of the gap AND come from the text spelled exactly.",
    passageTitle: "Desert Locusts",
    passage:
      "Desert locusts usually live alone and avoid one another. When heavy rains produce a sudden growth of vegetation, however, their numbers rise rapidly, and the crowded insects undergo a remarkable transformation. They change colour from green to yellow and black, become more active and begin to seek each other out.\n\nThis change is triggered by touch. Experiments have shown that repeatedly stroking the hind legs of a solitary locust is enough to make it adopt the behaviour of a swarming insect within a few hours. Researchers have identified the chemical serotonin as the signal that sets off the process.\n\nOnce formed, swarms can contain billions of insects and travel up to 150 kilometres a day with the wind. Because a single swarm can eat as much food in a day as several million people, outbreaks pose a serious threat to food security across Africa and Asia. Today, satellites are used to monitor rainfall and vegetation so that teams can spray young locusts before they are able to fly.",
    questions: [
      { text: "Normally, desert locusts live a [BLANK] life and keep away from each other.", answer: "solitary", explanation: "Careful: the text says they ‘live alone’, but the summary needs an adjective before ‘life’. ‘Solitary’ appears in paragraph 2 (‘a solitary locust’)." },
      { text: "After [BLANK], plants grow quickly and locust numbers increase.", answer: "heavy rains", explanation: "“When heavy rains produce a sudden growth of vegetation…”" },
      { text: "The transformation is started when the locusts' [BLANK] are touched repeatedly.", answer: "hind legs", explanation: "“Repeatedly stroking the hind legs of a solitary locust…”" },
      { text: "A chemical called [BLANK] acts as the signal for this change.", answer: "serotonin", explanation: "“Researchers have identified the chemical serotonin as the signal.”" },
      { text: "Swarms are carried by the [BLANK] and can cover long distances each day.", answer: "wind", explanation: "“Travel up to 150 kilometres a day with the wind.”" },
      { text: "Scientists use [BLANK] to watch for conditions that favour outbreaks.", answer: "satellites", explanation: "“Satellites are used to monitor rainfall and vegetation.”" },
    ],
  },
  {
    slug: "drill-sentence-1",
    title: "Sentence Completion Focus — The Antikythera Mechanism",
    category: "SENTENCE_COMPLETION",
    render: "COMPLETION",
    instruction: "Complete the sentences below.\n\nChoose **ONE WORD ONLY** from the text for each answer.",
    tip: "Sentence-completion questions follow the order of the text. Paraphrase is everywhere — find the sentence with the same meaning, then copy the missing word exactly.",
    passageTitle: "The Antikythera Mechanism",
    passage:
      "In 1901, sponge divers exploring a shipwreck off the Greek island of Antikythera recovered a lump of corroded bronze. Only later did archaeologists notice that it contained gear wheels, and for decades its purpose remained a mystery.\n\nModern X-ray scanning has revealed that the device, built around the second century BC, was an astronomical calculator. By turning a handle, its user could predict the positions of the sun and moon, the phases of the moon and even the dates of eclipses. Tiny inscriptions on its surface served as a kind of instruction manual.\n\nNothing of comparable complexity is known from the following thousand years. Historians remain uncertain who designed it, although some have linked it to the astronomer Hipparchus. What is clear is that its makers possessed a level of mechanical skill that was not seen again in Europe until the appearance of astronomical clocks in the fourteenth century.",
    questions: [
      { text: "The object was first found by [BLANK] who were working near the island.", answer: "divers", explanation: "“Sponge divers exploring a shipwreck… recovered a lump of corroded bronze.”" },
      { text: "Archaeologists eventually realised that the object contained gear [BLANK].", answer: "wheels", explanation: "“Only later did archaeologists notice that it contained gear wheels.” The word ‘gear’ is already in the sentence, so only ‘wheels’ is needed." },
      { text: "[BLANK] technology was used to discover what the device was for.", answer: "X-ray", explanation: "“Modern X-ray scanning has revealed…” (a hyphenated word counts as one word)." },
      { text: "Users could predict [BLANK] by turning a handle.", answer: "eclipses", explanation: "“…even the dates of eclipses.”" },
      { text: "Small [BLANK] on the device explained how to use it.", answer: "inscriptions", explanation: "“Tiny inscriptions… served as a kind of instruction manual.”" },
      { text: "Similar mechanical skill did not appear again until astronomical [BLANK] were built.", answer: "clocks", explanation: "“…until the appearance of astronomical clocks in the fourteenth century.”" },
    ],
  },
  {
    slug: "drill-shortanswer-1",
    title: "Short Answer Focus — The Panama Canal",
    category: "SHORT_ANSWER",
    render: "COMPLETION",
    instruction: "Answer the questions below.\n\nChoose **NO MORE THAN THREE WORDS AND/OR A NUMBER** from the text for each answer.",
    tip: "Answer the exact question: a ‘when’ question needs a time, a ‘what’ question usually a noun phrase. Never go over the word limit — extra words make a correct answer wrong.",
    passageTitle: "The Panama Canal",
    passage:
      "The first attempt to build a canal across Panama was led by the French engineer Ferdinand de Lesseps, who had already completed the Suez Canal. Work began in 1881, but the project was defeated by landslides, heavy rain and, above all, disease. Around 22,000 workers died, most of them from malaria and yellow fever.\n\nThe United States took over the project in 1904. Before digging resumed, the chief medical officer, William Gorgas, launched a campaign against mosquitoes, draining swamps and covering water tanks. Deaths from yellow fever fell to zero within two years.\n\nRather than cutting a canal at sea level, as the French had tried, American engineers built a series of locks that raise ships 26 metres to an artificial lake and lower them again on the other side. The canal opened in 1914 and shortened the voyage between New York and San Francisco by around 13,000 kilometres.",
    questions: [
      { text: "Which canal had de Lesseps built before the Panama project?", answer: "the Suez Canal", alternatives: ["Suez Canal", "Suez"], explanation: "“…who had already completed the Suez Canal.”" },
      { text: "What was the main cause of the French failure?", answer: "disease", explanation: "“…and, above all, disease.” ‘Above all’ signals the main cause." },
      { text: "In which year did the Americans take control of the project?", answer: "1904", explanation: "“The United States took over the project in 1904.”" },
      { text: "Which insects did Gorgas's campaign target?", answer: "mosquitoes", explanation: "“…launched a campaign against mosquitoes.”" },
      { text: "How high do the locks lift ships?", answer: "26 metres", alternatives: ["26m", "26"], explanation: "“…raise ships 26 metres to an artificial lake.”" },
      { text: "By what distance did the canal shorten the New York–San Francisco journey?", answer: "13,000 kilometres", alternatives: ["13000 kilometres", "13,000 km", "around 13,000 kilometres"], explanation: "“…by around 13,000 kilometres.” (‘around 13,000 kilometres’ = 3 words, also acceptable)." },
    ],
  },
  {
    slug: "drill-features-1",
    title: "Matching Features Focus — Who Said What About Cities?",
    category: "MATCHING_FEATURES",
    render: "MATCHING",
    instruction: "Look at the following statements and the list of researchers below.\nMatch each statement with the correct researcher, **A–D**.\n\nYou may use any letter more than once.",
    tip: "Scan for the NAMES first and underline them in the text. Then read around each name carefully — opinions are usually paraphrased.",
    passageTitle: "Who Plans the City?",
    options: [
      { id: "A", text: "Jane Jacobs" },
      { id: "B", text: "Jan Gehl" },
      { id: "C", text: "Edward Glaeser" },
      { id: "D", text: "Kate Raworth" },
    ],
    passage:
      "Few writers have influenced urban planning as much as Jane Jacobs. In the 1960s she argued that busy streets, with shops and homes mixed together, are safer than quiet ones, because many people are always watching. She opposed large motorway projects that cut through neighbourhoods.\n\nThe Danish architect Jan Gehl spent decades counting how people actually use public spaces. His research persuaded Copenhagen to turn its main shopping street into a pedestrian zone, and he insists that cities should be designed at the speed of walking rather than driving.\n\nThe economist Edward Glaeser takes a different view of density. Tall buildings, he argues, make housing more affordable by allowing more homes on the same land, and strict limits on height push prices up. Cities, in his view, are humanity’s greatest invention.\n\nKate Raworth, also an economist, is less concerned with growth. Her ‘doughnut’ model suggests that a city should meet everyone’s basic needs without exceeding the planet’s environmental limits — an approach that Amsterdam formally adopted in 2020.",
    questions: [
      { text: "Restrictions on building height make homes more expensive.", answer: "C", explanation: "Glaeser: “strict limits on height push prices up.”" },
      { text: "Streets with many people in them are less dangerous.", answer: "A", explanation: "Jacobs: busy streets “are safer than quiet ones”." },
      { text: "A city government officially took up this person's model.", answer: "D", explanation: "“An approach that Amsterdam formally adopted in 2020.”" },
      { text: "Urban design should be based on how fast people walk.", answer: "B", explanation: "Gehl: cities “designed at the speed of walking”." },
      { text: "Large roads can damage communities.", answer: "A", explanation: "Jacobs “opposed large motorway projects that cut through neighbourhoods”." },
    ],
  },
  {
    slug: "drill-endings-1",
    title: "Sentence Endings Focus — Coffee Science",
    category: "MATCHING_SENTENCE_ENDINGS",
    render: "MATCHING",
    instruction: "Complete each sentence with the correct ending, **A–G**, below.",
    tip: "Check grammar first — some endings cannot follow the beginning grammatically. Then check meaning against the text. There are always extra endings.",
    passageTitle: "Coffee Science",
    options: [
      { id: "A", text: "because it blocks a chemical that makes us feel tired." },
      { id: "B", text: "than most people realise." },
      { id: "C", text: "unless it is consumed late in the day." },
      { id: "D", text: "depending on their genes." },
      { id: "E", text: "is lost during the roasting process." },
      { id: "F", text: "may reduce the risk of some diseases." },
      { id: "G", text: "was first discovered in Ethiopia." },
    ],
    passage:
      "Caffeine keeps us awake by interfering with adenosine, a substance that builds up in the brain during the day and creates the feeling of sleepiness. By occupying the same receptors, caffeine prevents adenosine from having its usual effect.\n\nPeople react to coffee in very different ways. Some can drink an espresso after dinner and sleep soundly, while others lie awake after a single morning cup. Researchers have traced much of this variation to a gene that controls how quickly the liver breaks caffeine down.\n\nCoffee has often been described as unhealthy, but large studies suggest that moderate drinkers are less likely to develop type 2 diabetes and certain liver conditions. However, caffeine stays in the body far longer than many drinkers assume: half of it may still be present six hours after drinking.",
    questions: [
      { text: "Caffeine keeps people alert", answer: "A", explanation: "It blocks adenosine, which creates sleepiness." },
      { text: "People's reactions to caffeine vary", answer: "D", explanation: "Variation is traced “to a gene”." },
      { text: "Drinking a moderate amount of coffee", answer: "F", explanation: "Moderate drinkers are “less likely to develop type 2 diabetes”." },
      { text: "Caffeine remains in the body longer", answer: "B", explanation: "“Far longer than many drinkers assume.” Endings E and G are not supported by the text." },
    ],
  },
];

/** Build TestContent for a drill so it runs in the same exam interface. */
export function drillToContent(d: DrillSeed): TestContent {
  return {
    schema: 1,
    skill: "reading",
    title: d.title,
    description: d.tip,
    durationMin: Math.max(8, d.questions.length * 2),
    parts: [
      {
        id: "p1",
        number: 1,
        title: "Focus drill",
        passage: { title: d.passageTitle, content: d.passage },
        groups: [
          {
            id: "g1",
            render: d.render,
            category: d.category,
            instruction: d.instruction,
            options: d.options,
            optionsLabel: d.category === "MATCHING_HEADINGS" ? "List of Headings" : d.category === "MATCHING_FEATURES" ? "List of Researchers" : d.options ? "Options" : undefined,
            questions: d.questions.map((q, i) => ({
              id: `${d.slug}-q${i + 1}`,
              number: i + 1,
              text: q.text,
              answer: q.answer,
              ...(q.alternatives?.length ? { alternatives: q.alternatives } : {}),
              explanation: q.explanation,
              ...(q.options ? { options: q.options } : {}),
              ...(d.render === "COMPLETION" ? { wordLimit: d.instruction.includes("ONE WORD") ? 1 : d.instruction.includes("TWO") ? 2 : 3 } : {}),
            })),
          },
        ],
      },
    ],
  };
}
